import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { execFileSync } from 'child_process';
import { OAuth2Client } from 'google-auth-library';
import { fetchWithAuth as fetchGbpWithAuth, GBP_CONFIG } from '../gbp_client.mjs';
import { isR2Configured, loadXTokensFromR2, saveXTokensToR2 } from './r2_storage.mjs';

const FAILED_DIR = path.resolve('social_ops/queue/failed');
const PUBLISH_LOG = path.resolve('social_ops/state/publish_log.json');
const X_CADENCE_STATE = path.resolve('social_ops/state/x_cadence_state.json');
fs.mkdirSync(FAILED_DIR, { recursive: true });
fs.mkdirSync(path.dirname(PUBLISH_LOG), { recursive: true });

export const BUFFER_CHANNELS = {
  linkedin: '6b2c398b01be4a856cd002ff', // LinkedIn Personal (Zentech Electronics Kenya)
  tiktok: '6b2bdf5801be4a856cc8e0de',   // TikTok (@zentechelectronicskenya)
  substack: '6b2c3c3001be4a856cd02986', // Substack (Zentech Electronics Kenya)
};

function appendPublishLog(entry) {
  const log = fs.existsSync(PUBLISH_LOG) ? JSON.parse(fs.readFileSync(PUBLISH_LOG, 'utf8')) : { posts: [] };
  log.posts.push(entry);
  fs.writeFileSync(PUBLISH_LOG, JSON.stringify(log, null, 2));
}

function recordFailure(channel, refCode, errorMsg, payload = {}) {
  const file = path.join(FAILED_DIR, `failed_${Date.now()}_${channel}.json`);
  fs.writeFileSync(file, JSON.stringify({ failedAt: new Date().toISOString(), channel, refCode, error: errorMsg, payload }, null, 2));
  return file;
}

// 1. BUFFER API (LinkedIn Personal, TikTok, Substack)
export async function publishToBufferChannel({ channel, text, imageUrl, altText, firstComment, refCode, trendAngle, format }, { dryRun = true } = {}) {
  const channelId = BUFFER_CHANNELS[channel];
  if (!channelId) return { ok: false, error: `Unknown Buffer channel: ${channel}` };
  if (dryRun) return { ok: true, dryRun: true, channel, id: `dry_${channel}`, hasFirstComment: Boolean(firstComment) };

  try {
    const token = process.env.BUFFER_API_KEY;
    if (!token) throw new Error('BUFFER_API_KEY missing in .env');

    const input = {
      channelId,
      text,
      schedulingType: 'automatic',
      mode: 'shareNow',
    };
    if (imageUrl) {
      input.assets = [{ image: { url: imageUrl, metadata: { altText: (altText || text).slice(0, 120) } } }];
    }
    if (channel === 'linkedin' && firstComment) {
      input.metadata = { linkedin: { firstComment } };
    }

    const mutation = `mutation CreatePost($input: CreatePostInput!) {
      createPost(input: $input) {
        ... on PostActionSuccess { post { id status schedulingType } }
        ... on MutationError { message }
      }
    }`;

    const res = await fetch('https://api.buffer.com', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ query: mutation, variables: { input } }),
      signal: AbortSignal.timeout(25000),
    });
    const json = await res.json();
    const post = json?.data?.createPost?.post;
    const errMsg = json?.data?.createPost?.message || json?.errors?.[0]?.message;
    if (!post?.id) throw new Error(errMsg || JSON.stringify(json));

    const entry = { publishedAt: new Date().toISOString(), channel, refCode, trendAngle, format, id: post.id, schedulingType: post.schedulingType };
    appendPublishLog(entry);
    return { ok: true, entry, needsPhoneTap: post.schedulingType === 'notification' };
  } catch (err) {
    const failedFile = recordFailure(channel, refCode, err.message, { text });
    return { ok: false, error: err.message, failedFile };
  }
}

// 2. FACEBOOK PAGE (Direct Permanent Meta System User Token)
export async function publishToFacebookPage({ text, imageUrl, refCode, trendAngle, format }, { dryRun = true } = {}) {
  if (dryRun) return { ok: true, dryRun: true, channel: 'facebook', id: 'dry_fb' };
  try {
    const token = process.env.META_SYSTEM_USER_TOKEN;
    const pageId = process.env.FB_PAGE_ID;
    if (!token || !pageId) throw new Error('META_SYSTEM_USER_TOKEN or FB_PAGE_ID missing');

    // Exchange System User Token for the Page Access Token
    const ptRes = await fetch(`https://graph.facebook.com/v22.0/${pageId}?fields=access_token&access_token=${encodeURIComponent(token)}`);
    const ptData = await ptRes.json();
    const pageToken = ptData.access_token || token;

    const endpoint = imageUrl
      ? `https://graph.facebook.com/v22.0/${pageId}/photos`
      : `https://graph.facebook.com/v22.0/${pageId}/feed`;
    const body = imageUrl
      ? { url: imageUrl, caption: text, access_token: pageToken }
      : { message: text, access_token: pageToken };

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!data.id) throw new Error(JSON.stringify(data));

    const entry = { publishedAt: new Date().toISOString(), channel: 'facebook', refCode, trendAngle, format, id: data.post_id || data.id };
    appendPublishLog(entry);
    return { ok: true, entry };
  } catch (err) {
    return { ok: false, error: err.message, failedFile: recordFailure('facebook', refCode, err.message) };
  }
}

// 3. INSTAGRAM BUSINESS (Direct Permanent Meta System User Token)
export async function publishToInstagram({ text, imageUrl, refCode, trendAngle, format }, { dryRun = true } = {}) {
  if (dryRun) return { ok: true, dryRun: true, channel: 'instagram', id: 'dry_ig' };
  try {
    const token = process.env.META_SYSTEM_USER_TOKEN;
    const igId = process.env.IG_USER_ID;
    if (!token || !igId) throw new Error('META_SYSTEM_USER_TOKEN or IG_USER_ID missing');
    if (!imageUrl) throw new Error('Instagram requires an imageUrl');

    const cRes = await fetch(`https://graph.facebook.com/v22.0/${igId}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image_url: imageUrl, caption: text, access_token: token }),
    });
    const cData = await cRes.json();
    if (!cData.id) throw new Error('IG container failed: ' + JSON.stringify(cData));

    await new Promise(r => setTimeout(r, 4000));
    const pRes = await fetch(`https://graph.facebook.com/v22.0/${igId}/media_publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ creation_id: cData.id, access_token: token }),
    });
    const pData = await pRes.json();
    if (!pData.id) throw new Error('IG publish failed: ' + JSON.stringify(pData));

    const entry = { publishedAt: new Date().toISOString(), channel: 'instagram', refCode, trendAngle, format, id: pData.id };
    appendPublishLog(entry);
    return { ok: true, entry };
  } catch (err) {
    return { ok: false, error: err.message, failedFile: recordFailure('instagram', refCode, err.message) };
  }
}

// 4. META THREADS (Direct Threads API — Text, Single Image, Carousel, Poll, Topic Tag, Replies)
function sanitizeThreadsTopicTag(tag) {
  if (!tag) return null;
  const clean = String(tag).replace(/[.&\\r\\n#]/g, '').trim().slice(0, 50);
  return clean || null;
}

async function waitForThreadsContainer(containerId, token, maxAttempts = 8) {
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise(r => setTimeout(r, 2500));
    try {
      const sRes = await fetch(`https://graph.threads.net/v1.0/${containerId}?fields=status,error_message&access_token=${encodeURIComponent(token)}`);
      const sData = await sRes.json();
      if (sData.status === 'FINISHED') return true;
      if (sData.status === 'ERROR') throw new Error(`Threads container error: ${sData.error_message || JSON.stringify(sData)}`);
    } catch (e) {
      if (String(e.message).startsWith('Threads container error:')) throw e;
    }
  }
  return true;
}

export async function publishToThreads(
  { text, imageUrl = null, imageUrls = null, pollOptions = null, topicTag = null, replyToId = null, refCode, trendAngle, format },
  { dryRun = true } = {}
) {
  const isCarousel = Array.isArray(imageUrls) && imageUrls.length >= 2;
  const isPoll = !imageUrl && !isCarousel && Array.isArray(pollOptions) && pollOptions.length >= 2;
  if (dryRun) {
    return {
      ok: true,
      dryRun: true,
      channel: 'threads',
      id: `dry_threads_${Date.now()}`,
      mediaType: isCarousel ? 'CAROUSEL' : (imageUrl ? 'IMAGE' : 'TEXT'),
      isPoll,
      topicTag: sanitizeThreadsTopicTag(topicTag),
      replyToId,
    };
  }
  try {
    const token = process.env.THREADS_TOKEN;
    const uid = process.env.THREADS_USER_ID;
    if (!token || !uid) throw new Error('THREADS_TOKEN or THREADS_USER_ID missing');

    const cleanTag = sanitizeThreadsTopicTag(topicTag);
    let containerId = null;

    if (isCarousel) {
      const childIds = [];
      for (const url of imageUrls.slice(0, 10)) {
        const childParams = new URLSearchParams({
          media_type: 'IMAGE',
          image_url: url,
          is_carousel_item: 'true',
          access_token: token,
        });
        const cr = await fetch(`https://graph.threads.net/v1.0/${uid}/threads`, { method: 'POST', body: childParams });
        const cd = await cr.json();
        if (!cd.id) throw new Error('Threads carousel child failed: ' + JSON.stringify(cd));
        childIds.push(cd.id);
      }
      await new Promise(r => setTimeout(r, 3000));
      const parentParams = new URLSearchParams({
        media_type: 'CAROUSEL',
        children: childIds.join(','),
        text: text.slice(0, 495),
        access_token: token,
      });
      if (cleanTag) parentParams.set('topic_tag', cleanTag);
      if (replyToId) parentParams.set('reply_to_id', replyToId);

      const cRes = await fetch(`https://graph.threads.net/v1.0/${uid}/threads`, { method: 'POST', body: parentParams });
      const cData = await cRes.json();
      if (!cData.id) throw new Error('Threads carousel parent failed: ' + JSON.stringify(cData));
      containerId = cData.id;
    } else {
      const params = new URLSearchParams({
        media_type: imageUrl ? 'IMAGE' : 'TEXT',
        text: text.slice(0, 495),
        access_token: token,
      });
      if (imageUrl) params.set('image_url', imageUrl);
      if (cleanTag) params.set('topic_tag', cleanTag);
      if (replyToId) params.set('reply_to_id', replyToId);
      if (isPoll) {
        const keys = ['option_a', 'option_b', 'option_c', 'option_d'];
        const pollObj = {};
        pollOptions.slice(0, 4).forEach((opt, idx) => {
          pollObj[keys[idx]] = String(opt).trim().slice(0, 25);
        });
        params.set('poll_attachment', JSON.stringify(pollObj));
      }

      const cRes = await fetch(`https://graph.threads.net/v1.0/${uid}/threads`, { method: 'POST', body: params });
      const cData = await cRes.json();
      if (!cData.id) throw new Error('Threads container failed: ' + JSON.stringify(cData));
      containerId = cData.id;
    }

    await waitForThreadsContainer(containerId, token, isCarousel ? 10 : 5);
    const pRes = await fetch(`https://graph.threads.net/v1.0/${uid}/threads_publish`, {
      method: 'POST',
      body: new URLSearchParams({ creation_id: containerId, access_token: token }),
    });
    const pData = await pRes.json();
    if (!pData.id) throw new Error('Threads publish failed: ' + JSON.stringify(pData));

    const entry = {
      publishedAt: new Date().toISOString(),
      channel: 'threads',
      refCode,
      trendAngle,
      format,
      id: pData.id,
      mediaType: isCarousel ? 'CAROUSEL' : (imageUrl ? 'IMAGE' : 'TEXT'),
      isPoll,
      topicTag: cleanTag,
      replyToId,
    };
    appendPublishLog(entry);
    return { ok: true, entry };
  } catch (err) {
    return { ok: false, error: err.message, failedFile: recordFailure('threads', refCode, err.message, { text }) };
  }
}

export async function publishThreadChainToThreads(
  { posts, imageUrl = null, imageUrls = null, pollOptions = null, topicTag = null, linkReply = null, refCode, trendAngle, format },
  { dryRun = true } = {}
) {
  if (!Array.isArray(posts) || posts.length === 0) {
    return { ok: false, error: 'publishThreadChainToThreads requires non-empty posts array' };
  }
  const postedIds = [];
  let prevId = null;

  for (let i = 0; i < posts.length; i++) {
    const res = await publishToThreads(
      {
        text: posts[i],
        imageUrl: i === 0 ? imageUrl : null,
        imageUrls: i === 0 ? imageUrls : null,
        pollOptions: i === 0 ? pollOptions : null,
        topicTag: i === 0 ? topicTag : null,
        replyToId: prevId,
        refCode: `${refCode}_P${i + 1}`,
        trendAngle,
        format,
      },
      { dryRun }
    );
    if (!res.ok) return { ok: false, error: `Threads post ${i + 1} failed: ${res.error}`, postedIds };
    prevId = res.entry?.id || res.id;
    postedIds.push(prevId);
    if (!dryRun && i < posts.length - 1) await new Promise(r => setTimeout(r, 2000));
  }

  let linkReplyId = null;
  if (linkReply) {
    if (!dryRun) await new Promise(r => setTimeout(r, 2000));
    const linkRes = await publishToThreads(
      {
        text: linkReply,
        replyToId: prevId,
        refCode: `${refCode}_LINK`,
        trendAngle,
        format: `${format}_LINK_REPLY`,
      },
      { dryRun }
    );
    if (linkRes.ok) {
      linkReplyId = linkRes.entry?.id || linkRes.id;
      postedIds.push(linkReplyId);
    } else {
      console.warn(`[Threads Link Reply Warning] ${linkRes.error}`);
    }
  }

  return { ok: true, dryRun, postedIds, rootId: postedIds[0], linkReplyId };
}

// 5. BLUESKY (Direct AT Protocol — clickable UTM link + flyer image)
export async function publishToBluesky({ text, linkDisplay, linkUrl, localImagePath, altText, refCode, trendAngle, format }, { dryRun = true } = {}) {
  if (dryRun) return { ok: true, dryRun: true, channel: 'bluesky', id: 'dry_bsky' };
  try {
    const handle = (process.env.BSKY_HANDLE || '').replace(/^https?:\/\/bsky\.app\/profile\//i, '').replace(/^@/, '').trim();
    const pass = (process.env.BSKY_APP_PASSWORD || '').trim();
    if (!handle || !pass) throw new Error('BSKY_HANDLE or BSKY_APP_PASSWORD missing');

    const sessRes = await fetch('https://bsky.social/xrpc/com.atproto.server.createSession', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: handle, password: pass }),
    });
    const sess = await sessRes.json();
    if (!sess.accessJwt) throw new Error('Bluesky login failed: ' + JSON.stringify(sess));

    let embed;
    if (localImagePath && fs.existsSync(localImagePath)) {
      const jpgBuf = await sharp(localImagePath).resize(900, 1125, { fit: 'inside' }).jpeg({ quality: 85 }).toBuffer();
      const bRes = await fetch('https://bsky.social/xrpc/com.atproto.repo.uploadBlob', {
        method: 'POST',
        headers: { Authorization: `Bearer ${sess.accessJwt}`, 'Content-Type': 'image/jpeg' },
        body: jpgBuf,
      });
      const bJson = await bRes.json();
      if (bJson.blob) {
        embed = {
          $type: 'app.bsky.embed.images',
          images: [{ alt: (altText || text).slice(0, 120), image: bJson.blob }],
        };
      }
    }

    const enc = new TextEncoder();
    const facets = [];
    if (linkDisplay && linkUrl && text.includes(linkDisplay)) {
      const idx = text.indexOf(linkDisplay);
      const start = enc.encode(text.slice(0, idx)).length;
      facets.push({
        index: { byteStart: start, byteEnd: start + enc.encode(linkDisplay).length },
        features: [{ $type: 'app.bsky.richtext.facet#link', uri: linkUrl }],
      });
    }

    const postRes = await fetch('https://bsky.social/xrpc/com.atproto.repo.createRecord', {
      method: 'POST',
      headers: { Authorization: `Bearer ${sess.accessJwt}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        repo: sess.did,
        collection: 'app.bsky.feed.post',
        record: { $type: 'app.bsky.feed.post', text: text.slice(0, 298), facets, createdAt: new Date().toISOString(), ...(embed ? { embed } : {}) },
      }),
    });
    const postJson = await postRes.json();
    if (!postJson.uri) throw new Error('Bluesky post failed: ' + JSON.stringify(postJson));

    const rkey = postJson.uri.split('/').pop();
    const entry = { publishedAt: new Date().toISOString(), channel: 'bluesky', refCode, trendAngle, format, id: rkey, url: `https://bsky.app/profile/${sess.handle}/post/${rkey}` };
    appendPublishLog(entry);
    return { ok: true, entry };
  } catch (err) {
    return { ok: false, error: err.message, failedFile: recordFailure('bluesky', refCode, err.message) };
  }
}

// 6. X / TWITTER (Direct OAuth 2.0 with auto-refresh + R2 token persistence for GitHub Actions)
async function getValidXAccessToken() {
  const tokenPath = path.resolve('secrets/x_oauth_token.json');
  let tok = null;

  if (isR2Configured()) {
    tok = await loadXTokensFromR2();
  }
  if (!tok && fs.existsSync(tokenPath)) {
    tok = JSON.parse(fs.readFileSync(tokenPath, 'utf8'));
  }
  if (!tok && process.env.X_ACCESS_TOKEN && process.env.X_REFRESH_TOKEN) {
    tok = {
      access_token: process.env.X_ACCESS_TOKEN,
      refresh_token: process.env.X_REFRESH_TOKEN,
      saved_at: new Date(0).toISOString(),
      expires_in: 7200,
    };
  }
  if (!tok) throw new Error('X OAuth token missing (neither R2, secrets/x_oauth_token.json, nor env found)');

  const savedAt = new Date(tok.saved_at || 0).getTime();
  const expiresMs = (tok.expires_in || 7200) * 1000;
  if (Date.now() - savedAt < expiresMs - 300000) return tok.access_token;

  const basic = Buffer.from(`${process.env.X_CLIENT_ID}:${process.env.X_CLIENT_SECRET}`).toString('base64');
  const res = await fetch('https://api.x.com/2/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: `Basic ${basic}` },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: tok.refresh_token }).toString(),
  });
  const fresh = await res.json();
  if (!fresh.access_token) throw new Error('X token refresh failed: ' + JSON.stringify(fresh));

  const updated = { ...fresh, saved_at: new Date().toISOString() };
  if (isR2Configured()) {
    await saveXTokensToR2(updated);
  }
  if (fs.existsSync(path.dirname(tokenPath))) {
    fs.writeFileSync(tokenPath, JSON.stringify(updated, null, 2));
  }
  return fresh.access_token;
}

export function shouldIncludeLinkOnXToday() {
  const state = fs.existsSync(X_CADENCE_STATE) ? JSON.parse(fs.readFileSync(X_CADENCE_STATE, 'utf8')) : { lastLinkDate: null };
  if (!state.lastLinkDate) return true;
  const daysSince = (Date.now() - new Date(state.lastLinkDate).getTime()) / (1000 * 60 * 60 * 24);
  return daysSince >= 2.9; // 1 link post every 3 days (3/day X cadence)
}

async function uploadXMediaV2(accessToken, localImagePath) {
  if (!localImagePath || !fs.existsSync(localImagePath)) return null;
  const buf = fs.readFileSync(localImagePath);
  const ext = path.extname(localImagePath).toLowerCase();
  const mediaType = ext === '.png' ? 'image/png' : 'image/jpeg';

  const initRes = await fetch('https://api.x.com/2/media/upload/initialize', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ media_type: mediaType, total_bytes: buf.length, media_category: 'tweet_image' }),
  });
  const initData = await initRes.json();
  const mediaId = initData?.data?.id || initData?.media_id_string;
  if (!initRes.ok || !mediaId) {
    throw new Error(`X media init HTTP ${initRes.status}: ${JSON.stringify(initData)}`);
  }

  const form = new FormData();
  form.append('segment_index', '0');
  form.append('media', new Blob([buf], { type: mediaType }), path.basename(localImagePath));
  const appRes = await fetch(`https://api.x.com/2/media/upload/${mediaId}/append`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: form,
  });
  if (!appRes.ok) {
    const errTxt = await appRes.text();
    throw new Error(`X media append HTTP ${appRes.status}: ${errTxt}`);
  }

  const finRes = await fetch(`https://api.x.com/2/media/upload/${mediaId}/finalize`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const finData = await finRes.json();
  if (!finRes.ok) {
    throw new Error(`X media finalize HTTP ${finRes.status}: ${JSON.stringify(finData)}`);
  }
  return mediaId;
}

export async function publishToX({ text, localImagePath = null, replyToId = null, hasLink = false, refCode, trendAngle, format }, { dryRun = true } = {}) {
  if (dryRun) return { ok: true, dryRun: true, channel: 'x', hasLink, hasImage: Boolean(localImagePath), replyToId, id: `dry_x_${Date.now()}` };
  try {
    const accessToken = await getValidXAccessToken();
    let mediaId = null;
    if (localImagePath && fs.existsSync(localImagePath)) {
      try {
        mediaId = await uploadXMediaV2(accessToken, localImagePath);
      } catch (mediaErr) {
        console.warn(`[X Media Warning] ${mediaErr.message} — continuing with text-only tweet.`);
      }
    }

    const payload = { text: text.slice(0, 278) };
    if (mediaId) payload.media = { media_ids: [mediaId] };
    if (replyToId) payload.reply = { in_reply_to_tweet_id: replyToId };

    const res = await fetch('https://api.x.com/2/tweets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!data?.data?.id) throw new Error(`X HTTP ${res.status}: ${JSON.stringify(data)}`);

    if (hasLink) {
      fs.writeFileSync(X_CADENCE_STATE, JSON.stringify({ lastLinkDate: new Date().toISOString() }, null, 2));
    }
    const entry = { publishedAt: new Date().toISOString(), channel: 'x', hasLink, hasImage: Boolean(mediaId), replyToId, refCode, trendAngle, format, id: data.data.id };
    appendPublishLog(entry);
    return { ok: true, entry, mediaId };
  } catch (err) {
    return { ok: false, error: err.message, failedFile: recordFailure('x', refCode, err.message) };
  }
}

export async function publishThreadToX({ tweets, localImagePath = null, linkReply = null, refCode, trendAngle, format }, { dryRun = true } = {}) {
  if (!Array.isArray(tweets) || tweets.length === 0) {
    return { ok: false, error: 'publishThreadToX requires non-empty tweets array' };
  }
  const postedIds = [];
  let prevId = null;

  for (let i = 0; i < tweets.length; i++) {
    const res = await publishToX(
      {
        text: tweets[i],
        localImagePath: i === 0 ? localImagePath : null,
        replyToId: prevId,
        hasLink: false,
        refCode: `${refCode}_T${i + 1}`,
        trendAngle,
        format,
      },
      { dryRun }
    );
    if (!res.ok) return { ok: false, error: `Tweet ${i + 1} failed: ${res.error}`, postedIds };
    prevId = res.entry?.id || res.id;
    postedIds.push(prevId);
    if (!dryRun && i < tweets.length - 1) await new Promise(r => setTimeout(r, 1800));
  }

  let linkReplyId = null;
  if (linkReply) {
    if (!dryRun) await new Promise(r => setTimeout(r, 1800));
    const linkRes = await publishToX(
      {
        text: linkReply,
        replyToId: prevId,
        hasLink: true,
        refCode: `${refCode}_LINK`,
        trendAngle,
        format: `${format}_LINK_REPLY`,
      },
      { dryRun }
    );
    if (linkRes.ok) {
      linkReplyId = linkRes.entry?.id || linkRes.id;
      postedIds.push(linkReplyId);
    } else {
      console.warn(`[X Link Reply Warning] ${linkRes.error}`);
    }
  }

  return { ok: true, dryRun, postedIds, rootId: postedIds[0], linkReplyId };
}

// 7. GOOGLE BUSINESS PROFILE (Direct GBP API — Mon/Wed/Fri)
export async function publishToGbp({ summary, actionUrl, imageUrl, refCode, trendAngle, format }, { dryRun = true } = {}) {
  if (dryRun) return { ok: true, dryRun: true, channel: 'gbp', id: 'dry_gbp' };
  try {
    const url = `https://mybusiness.googleapis.com/v4/accounts/${GBP_CONFIG.accountId}/locations/${GBP_CONFIG.locationId}/localPosts`;
    const body = {
      languageCode: 'en',
      summary: summary.slice(0, 1450),
      callToAction: { actionType: 'SHOP', url: actionUrl },
      topicType: 'STANDARD',
      ...(imageUrl ? { media: [{ mediaFormat: 'PHOTO', sourceUrl: imageUrl }] } : {}),
    };
    const res = await fetchGbpWithAuth(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok) throw new Error(`GBP HTTP ${res.status}: ${JSON.stringify(data)}`);

    const entry = { publishedAt: new Date().toISOString(), channel: 'gbp', refCode, trendAngle, format, id: data.name };
    appendPublishLog(entry);
    return { ok: true, entry };
  } catch (err) {
    return { ok: false, error: err.message, failedFile: recordFailure('gbp', refCode, err.message) };
  }
}

// 8. YOUTUBE SHORTS (Direct YouTube Data API v3 — 10s 9:16 ffmpeg Short from flyer)
export async function publishToYouTubeShorts({ title, description, localImagePath, refCode, trendAngle, format }, { dryRun = true } = {}) {
  if (dryRun) return { ok: true, dryRun: true, channel: 'youtube', id: 'dry_yt' };
  try {
    const secretPath = path.resolve('secrets/client_secret_563136987316-7o16u550bif34qlcgohg0ubm1a04ljdv.apps.googleusercontent.com.json');
    const tokenPath = path.resolve('secrets/youtube_oauth_token.json');
    if (!fs.existsSync(tokenPath)) throw new Error('secrets/youtube_oauth_token.json missing');

    const rawCreds = JSON.parse(fs.readFileSync(secretPath, 'utf8'));
    const creds = rawCreds.installed || rawCreds.web;
    const tokens = JSON.parse(fs.readFileSync(tokenPath, 'utf8'));
    const auth = new OAuth2Client(creds.client_id, creds.client_secret);
    auth.setCredentials(tokens);
    const accessToken = (await auth.getAccessToken()).token;

    // Render 10-second 1080x1920 vertical MP4 Short from the flyer with royalty-free background music
    const mp4Path = localImagePath.replace(/\.(png|jpg|jpeg|webp)$/i, '_short.mp4');
    // Rotate commercial-cleared MP3s from social_ops/assets/sounds/ (zero sine-wave synth)
    const soundsDir = path.resolve('social_ops/assets/sounds');
    const mp3s = fs.existsSync(soundsDir) ? fs.readdirSync(soundsDir).filter(f => /\.(mp3|m4a|wav)$/i.test(f)) : [];
    const bgMusicPath = mp3s.length ? path.join(soundsDir, mp3s[Math.floor(Date.now() / 86400e3) % mp3s.length]) : null;
    const audioArgs = bgMusicPath && fs.existsSync(bgMusicPath)
      ? ['-i', bgMusicPath]
      : ['-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100'];
    execFileSync('ffmpeg', [
      '-y', '-loop', '1', '-i', localImagePath,
      ...audioArgs,
      '-t', '10', '-vf', 'scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', mp4Path,
    ], { stdio: 'ignore' });

    const videoBuf = fs.readFileSync(mp4Path);
    const meta = {
      snippet: { title: `${title.slice(0, 88)} #Shorts`, description: description.slice(0, 4800), categoryId: '28' },
      status: { privacyStatus: 'public', selfDeclaredMadeForKids: false },
    };

    const initRes = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Length': String(videoBuf.length),
        'X-Upload-Content-Type': 'video/mp4',
      },
      body: JSON.stringify(meta),
    });
    const uploadUrl = initRes.headers.get('location');
    if (!uploadUrl) throw new Error('YouTube resumable init failed: ' + (await initRes.text()));

    const upRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(videoBuf.length) },
      body: videoBuf,
    });
    const upData = await upRes.json();
    if (!upData.id) throw new Error('YouTube upload failed: ' + JSON.stringify(upData));

    const entry = { publishedAt: new Date().toISOString(), channel: 'youtube', refCode, trendAngle, format, id: upData.id, url: `https://youtube.com/shorts/${upData.id}` };
    appendPublishLog(entry);
    return { ok: true, entry };
  } catch (err) {
    return { ok: false, error: err.message, failedFile: recordFailure('youtube', refCode, err.message) };
  }
}
