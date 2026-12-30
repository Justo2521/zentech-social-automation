import { getBusinesses, getBusinessById } from './businesses.mjs';
import { isAuthEnabled, isAuthenticated, verifyPassword, makeSessionCookie, makeLogoutCookie } from './auth.mjs';

async function safeJson(res) {
  const text = await res.text();
  try { return JSON.parse(text); } catch { return { raw: text }; }
}

async function getGbpAccessToken(gbp) {
  if (!gbp?.clientId || !gbp?.clientSecret || !gbp?.refreshToken) return null;
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: gbp.clientId,
      client_secret: gbp.clientSecret,
      refresh_token: gbp.refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data.access_token || null;
}

async function getShopifyToken(shopify) {
  if (!shopify?.store || !shopify?.clientId || !shopify?.clientSecret) return null;
  const res = await fetch(`https://${shopify.store}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: shopify.clientId,
      client_secret: shopify.clientSecret,
    }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data.access_token || null;
}

async function getWorkflowsStatus(biz) {
  if (!biz.githubRepo || !biz.githubToken || biz.workflows.length === 0) {
    return { configured: false, repo: biz.githubRepo, workflows: [] };
  }
  const headers = {
    Authorization: `Bearer ${biz.githubToken}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'zentech-command-center',
  };
  const runsRes = await fetch(`https://api.github.com/repos/${biz.githubRepo}/actions/runs?per_page=50`, { headers });
  const runsData = runsRes.ok ? await runsRes.json() : { workflow_runs: [] };
  const allRuns = runsData.workflow_runs || [];

  const rows = biz.workflows.map((wf) => {
    const match = allRuns.find((r) => (r.path || '').endsWith(`/${wf.file}`));
    return {
      file: wf.file,
      label: wf.label,
      cadence: wf.cadence,
      dispatchInputs: wf.dispatchInputs,
      lastStatus: match ? (match.conclusion || match.status) : 'never',
      lastRunAt: match ? match.created_at : null,
      lastEvent: match ? match.event : null,
      htmlUrl: match ? match.html_url : `https://github.com/${biz.githubRepo}/actions/workflows/${wf.file}`,
    };
  });
  return { configured: true, repo: biz.githubRepo, workflows: rows };
}

async function dispatchWorkflow(biz, file, inputs) {
  if (!biz.githubRepo || !biz.githubToken) throw new Error('GitHub token not configured for this business');
  const url = `https://api.github.com/repos/${biz.githubRepo}/actions/workflows/${file}/dispatches`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${biz.githubToken}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
      'User-Agent': 'zentech-command-center',
    },
    body: JSON.stringify({ ref: 'main', inputs: inputs || {} }),
  });
  if (!res.ok) throw new Error(`GitHub dispatch failed (${res.status}): ${await res.text()}`);
  return { ok: true, status: res.status };
}

async function getInbox(biz) {
  const items = [];
  const errors = [];

  // 1) Meta: IG Comments + FB Comments + FB/IG DMs
  if (biz.metaToken) {
    const t = encodeURIComponent(biz.metaToken);
    // Get Page Access Token for Page messaging/comments if FB_PAGE_ID is set
    let pageToken = biz.metaToken;
    if (biz.fbPageId) {
      try {
        const ptRes = await fetch(`https://graph.facebook.com/v21.0/${biz.fbPageId}?fields=access_token&access_token=${t}`);
        const ptData = await safeJson(ptRes);
        if (ptData.access_token) pageToken = ptData.access_token;
      } catch {}
    }
    const pt = encodeURIComponent(pageToken);

    // IG Recent Comments
    if (biz.igUserId) {
      try {
        const mRes = await fetch(
          `https://graph.facebook.com/v21.0/${biz.igUserId}/media?fields=id,caption,permalink,comments.limit(5){id,text,username,timestamp}&limit=6&access_token=${t}`
        );
        const mData = await safeJson(mRes);
        for (const post of mData.data || []) {
          for (const c of post.comments?.data || []) {
            items.push({
              id: c.id,
              channel: 'ig_comment',
              platform: 'Instagram Comment',
              author: `@${c.username || 'user'}`,
              text: c.text || '',
              time: c.timestamp,
              context: (post.caption || '').slice(0, 80),
              link: post.permalink || null,
              canReply: true,
              replyTarget: c.id,
            });
          }
        }
      } catch (e) { errors.push(`IG comments: ${e.message}`); }

      // IG DMs via Page conversations?platform=instagram
      if (biz.fbPageId) {
        try {
          const dmRes = await fetch(
            `https://graph.facebook.com/v21.0/${biz.fbPageId}/conversations?platform=instagram&fields=id,updated_time,participants,messages.limit(2){id,message,from,created_time}&limit=8&access_token=${pt}`
          );
          const dmData = await safeJson(dmRes);
          for (const conv of dmData.data || []) {
            const latest = (conv.messages?.data || [])[0];
            if (!latest) continue;
            const sender = latest.from || {};
            items.push({
              id: conv.id,
              channel: 'ig_dm',
              platform: 'Instagram DM',
              author: sender.username || sender.name || 'IG User',
              text: latest.message || '(media / attachment)',
              time: latest.created_time || conv.updated_time,
              context: 'Direct Message',
              canReply: Boolean(sender.id),
              replyTarget: sender.id || conv.id,
            });
          }
        } catch (e) { errors.push(`IG DMs: ${e.message}`); }
      }
    }

    // FB Page DMs (Messenger)
    if (biz.fbPageId) {
      try {
        const fbDmRes = await fetch(
          `https://graph.facebook.com/v21.0/${biz.fbPageId}/conversations?fields=id,updated_time,participants,messages.limit(2){id,message,from,created_time}&limit=8&access_token=${pt}`
        );
        const fbDmData = await safeJson(fbDmRes);
        for (const conv of fbDmData.data || []) {
          const latest = (conv.messages?.data || [])[0];
          if (!latest) continue;
          const sender = latest.from || {};
          if (sender.id === biz.fbPageId) continue; // skip our own last reply
          items.push({
            id: conv.id,
            channel: 'fb_dm',
            platform: 'Facebook DM',
            author: sender.name || 'FB User',
            text: latest.message || '(media / attachment)',
            time: latest.created_time || conv.updated_time,
            context: 'Messenger',
            canReply: Boolean(sender.id),
            replyTarget: sender.id || conv.id,
          });
        }
      } catch (e) { errors.push(`FB DMs: ${e.message}`); }

      // FB Page Comments
      try {
        const fbComRes = await fetch(
          `https://graph.facebook.com/v21.0/${biz.fbPageId}/feed?fields=id,message,permalink_url,comments.limit(5){id,message,from,created_time}&limit=5&access_token=${pt}`
        );
        const fbComData = await safeJson(fbComRes);
        for (const post of fbComData.data || []) {
          for (const c of post.comments?.data || []) {
            if (c.from?.id === biz.fbPageId) continue;
            items.push({
              id: c.id,
              channel: 'fb_comment',
              platform: 'Facebook Comment',
              author: c.from?.name || 'FB User',
              text: c.message || '',
              time: c.created_time,
              context: (post.message || '').slice(0, 80),
              link: post.permalink_url || null,
              canReply: true,
              replyTarget: c.id,
            });
          }
        }
      } catch (e) { errors.push(`FB comments: ${e.message}`); }
    }
  }

  // 2) Google Business Profile Reviews
  try {
    const gbpToken = await getGbpAccessToken(biz.gbp);
    if (gbpToken && biz.gbp.accountId && biz.gbp.locationId) {
      const revRes = await fetch(
        `https://mybusiness.googleapis.com/v4/accounts/${biz.gbp.accountId}/locations/${biz.gbp.locationId}/reviews?pageSize=10`,
        { headers: { Authorization: `Bearer ${gbpToken}` } }
      );
      const revData = await safeJson(revRes);
      for (const r of revData.reviews || []) {
        items.push({
          id: r.reviewId,
          channel: 'gbp_review',
          platform: `GBP Review (${r.starRating || '5'})`,
          author: r.reviewer?.displayName || 'Google Customer',
          text: r.comment || '(Star rating only)',
          time: r.updateTime || r.createTime,
          context: r.reviewReply ? `Replied: ${r.reviewReply.comment.slice(0, 60)}` : 'Needs reply',
          canReply: true,
          replyTarget: r.reviewId,
        });
      }
    }
  } catch (e) { errors.push(`GBP reviews: ${e.message}`); }

  items.sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0));
  return { items, errors, quickLinks: biz.quickLinks || [] };
}

async function sendInboxReply(biz, { channel, replyTarget, message }) {
  if (!message || !replyTarget) throw new Error('Missing replyTarget or message');

  if (channel === 'ig_comment') {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${replyTarget}/replies`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ message, access_token: biz.metaToken }),
      }
    );
    const data = await safeJson(res);
    if (!res.ok) throw new Error(JSON.stringify(data));
    return { ok: true, id: data.id };
  }

  if (channel === 'fb_comment') {
    const ptRes = await fetch(`https://graph.facebook.com/v21.0/${biz.fbPageId}?fields=access_token&access_token=${encodeURIComponent(biz.metaToken)}`);
    const ptData = await safeJson(ptRes);
    const pageToken = ptData.access_token || biz.metaToken;
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${replyTarget}/comments`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ message, access_token: pageToken }),
      }
    );
    const data = await safeJson(res);
    if (!res.ok) throw new Error(JSON.stringify(data));
    return { ok: true, id: data.id };
  }

  if (channel === 'ig_dm' || channel === 'fb_dm') {
    const ptRes = await fetch(`https://graph.facebook.com/v21.0/${biz.fbPageId}?fields=access_token&access_token=${encodeURIComponent(biz.metaToken)}`);
    const ptData = await safeJson(ptRes);
    const pageToken = ptData.access_token || biz.metaToken;
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${biz.fbPageId}/messages?access_token=${encodeURIComponent(pageToken)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipient: { id: replyTarget },
          message: { text: message },
        }),
      }
    );
    const data = await safeJson(res);
    if (!res.ok) throw new Error(JSON.stringify(data));
    return { ok: true, id: data.message_id || data.id };
  }

  if (channel === 'gbp_review') {
    const gbpToken = await getGbpAccessToken(biz.gbp);
    if (!gbpToken) throw new Error('GBP OAuth token unavailable');
    const res = await fetch(
      `https://mybusiness.googleapis.com/v4/accounts/${biz.gbp.accountId}/locations/${biz.gbp.locationId}/reviews/${replyTarget}/reply`,
      {
        method: 'PUT',
        headers: { Authorization: `Bearer ${gbpToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ comment: message }),
      }
    );
    const data = await safeJson(res);
    if (!res.ok) throw new Error(JSON.stringify(data));
    return { ok: true };
  }

  throw new Error(`Unsupported reply channel: ${channel}`);
}

async function getOverview(biz) {
  const out = { social: {}, gbp: {}, shopify: {} };

  // 1) Meta IG + FB Profile Stats
  if (biz.metaToken && biz.igUserId) {
    try {
      const r = await fetch(
        `https://graph.facebook.com/v21.0/${biz.igUserId}?fields=username,followers_count,media_count&access_token=${encodeURIComponent(biz.metaToken)}`
      );
      const d = await safeJson(r);
      if (d.username) out.social.instagram = d;
    } catch {}
  }
  if (biz.metaToken && biz.fbPageId) {
    try {
      const r = await fetch(
        `https://graph.facebook.com/v21.0/${biz.fbPageId}?fields=name,followers_count,fan_count&access_token=${encodeURIComponent(biz.metaToken)}`
      );
      const d = await safeJson(r);
      if (d.name) out.social.facebook = d;
    } catch {}
  }

  // 2) GBP Reviews Summary + Recent Posts
  try {
    const gbpToken = await getGbpAccessToken(biz.gbp);
    if (gbpToken && biz.gbp.accountId && biz.gbp.locationId) {
      const [revRes, postRes] = await Promise.all([
        fetch(`https://mybusiness.googleapis.com/v4/accounts/${biz.gbp.accountId}/locations/${biz.gbp.locationId}/reviews?pageSize=5`, {
          headers: { Authorization: `Bearer ${gbpToken}` },
        }),
        fetch(`https://mybusiness.googleapis.com/v4/accounts/${biz.gbp.accountId}/locations/${biz.gbp.locationId}/localPosts?pageSize=5`, {
          headers: { Authorization: `Bearer ${gbpToken}` },
        }),
      ]);
      const rev = await safeJson(revRes);
      const posts = await safeJson(postRes);
      out.gbp = {
        averageRating: rev.averageRating || null,
        totalReviewCount: rev.totalReviewCount || 0,
        recentPosts: (posts.localPosts || []).slice(0, 4).map((p) => ({
          summary: (p.summary || '').slice(0, 120),
          state: p.state,
          createTime: p.createTime,
          searchUrl: p.searchUrl,
        })),
        mapsUrl: biz.gbp.mapsUrl,
      };
    }
  } catch {}

  // 3) Shopify Live Snapshot
  try {
    const shopToken = await getShopifyToken(biz.shopify);
    if (shopToken) {
      const since = new Date(Date.now() - 7 * 86400 * 1000).toISOString();
      const q = `{
        orders(first: 25, query: "created_at:>=${since}") {
          edges { node { id name createdAt totalPriceSet { shopMoney { amount currencyCode } } } }
        }
        productsCount { count }
      }`;
      const r = await fetch(`https://${biz.shopify.store}/admin/api/2025-01/graphql.json`, {
        method: 'POST',
        headers: { 'X-Shopify-Access-Token': shopToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
      });
      const d = await safeJson(r);
      const orders = (d.data?.orders?.edges || []).map((e) => e.node);
      const rev7d = orders.reduce((sum, o) => sum + parseFloat(o.totalPriceSet?.shopMoney?.amount || '0'), 0);
      out.shopify = {
        configured: true,
        orders7d: orders.length,
        revenue7d: Math.round(rev7d),
        currency: orders[0]?.totalPriceSet?.shopMoney?.currencyCode || 'KES',
        totalProducts: d.data?.productsCount?.count || 0,
      };
    }
  } catch {}

  return out;
}

export async function handleApiRequest(req, res, pathname, query, body) {
  const send = (status, data, extraHeaders = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...extraHeaders });
    res.end(JSON.stringify(data));
  };

  // Auth endpoints
  if (pathname === '/api/auth/status') {
    return send(200, { authEnabled: isAuthEnabled(), authenticated: isAuthenticated(req) });
  }
  if (pathname === '/api/auth/login' && req.method === 'POST') {
    if (!verifyPassword(body?.password)) return send(401, { error: 'Invalid password' });
    return send(200, { ok: true }, { 'Set-Cookie': makeSessionCookie() });
  }
  if (pathname === '/api/auth/logout' && req.method === 'POST') {
    return send(200, { ok: true }, { 'Set-Cookie': makeLogoutCookie() });
  }

  if (!isAuthenticated(req)) {
    return send(401, { error: 'Unauthorized' });
  }

  if (pathname === '/api/businesses') {
    const list = getBusinesses().map((b) => ({
      id: b.id,
      name: b.name,
      shortName: b.shortName,
      accent: b.accent,
      domain: b.domain,
      location: b.location,
      quickLinks: b.quickLinks,
      configured: Boolean(b.githubToken || b.metaToken || b.gbp.refreshToken),
    }));
    return send(200, { businesses: list });
  }

  const biz = getBusinessById(query.biz || body?.biz || 'zentech');

  try {
    if (pathname === '/api/workflows' && req.method === 'GET') {
      return send(200, await getWorkflowsStatus(biz));
    }
    if (pathname === '/api/workflows/dispatch' && req.method === 'POST') {
      return send(200, await dispatchWorkflow(biz, body.file, body.inputs));
    }
    if (pathname === '/api/inbox' && req.method === 'GET') {
      return send(200, await getInbox(biz));
    }
    if (pathname === '/api/inbox/reply' && req.method === 'POST') {
      return send(200, await sendInboxReply(biz, body));
    }
    if (pathname === '/api/overview' && req.method === 'GET') {
      return send(200, await getOverview(biz));
    }
    return send(404, { error: 'Not found' });
  } catch (err) {
    return send(500, { error: err.message || String(err) });
  }
}
