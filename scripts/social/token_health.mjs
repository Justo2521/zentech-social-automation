import 'dotenv/config';
import fs from 'fs';
import path from 'path';

const LOGS_DIR = path.resolve('social_ops/logs');
fs.mkdirSync(LOGS_DIR, { recursive: true });
const PUBLISH_LOG = path.resolve('social_ops/state/publish_log.json');

export async function runTokenHealthCheck({ checkZeroPostToday = false } = {}) {
  const alerts = [];
  const status = {};

  // 1. Buffer Free API (Stage 1: IG, TikTok, LinkedIn)
  if (!process.env.BUFFER_API_KEY) {
    status.buffer = 'NOT_CONFIGURED';
    alerts.push('STAGE 1 PENDING: BUFFER_API_KEY missing in .env (connect IG, TikTok, LinkedIn at buffer.com)');
  } else {
    try {
      const r = await fetch('https://api.buffer.com/graphql', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.BUFFER_API_KEY}` },
        body: JSON.stringify({ query: '{ account { id } }' }),
        signal: AbortSignal.timeout(8000),
      });
      status.buffer = r.ok ? 'OK' : `HTTP_${r.status}`;
      if (!r.ok) alerts.push(`CRITICAL: Buffer API auth returned HTTP ${r.status} — regenerate BUFFER_API_KEY`);
    } catch (e) {
      status.buffer = `ERR:${e.message}`;
      alerts.push(`CRITICAL: Buffer API unreachable (${e.message})`);
    }
  }

  // 2. GBP (Stage 1 — already live via scripts/gbp_client.mjs)
  status.gbp = fs.existsSync(path.resolve('scripts/gbp_client.mjs')) ? 'CONFIGURED' : 'MISSING';

  // 3. YouTube Data API v3 (Stage 1)
  status.youtube = process.env.YOUTUBE_REFRESH_TOKEN ? 'CONFIGURED' : 'PENDING_TOKEN';

  // 4. Stage 2 Meta App (FB Page + Threads) — check expiry if configured
  const fbToken = process.env.META_SYSTEM_USER_TOKEN || process.env.FB_PAGE_TOKEN;
  if (fbToken) {
    try {
      const r = await fetch(`https://graph.facebook.com/v21.0/debug_token?input_token=${encodeURIComponent(fbToken)}&access_token=${encodeURIComponent(fbToken)}`);
      const j = await r.json();
      const exp = j?.data?.expires_at || 0;
      if (exp === 0) {
        status.facebook = 'PERMANENT_OK';
      } else {
        const daysLeft = Math.floor((exp * 1000 - Date.now()) / 86400e3);
        status.facebook = `EXPIRES_IN_${daysLeft}D`;
        if (daysLeft < 7) alerts.push(`WARNING: FB_PAGE_TOKEN expires in ${daysLeft} days — refresh or switch to System User token`);
      }
    } catch {
      status.facebook = 'CHECK_FAILED';
    }
  } else {
    status.facebook = 'STAGE_2_DEFERRED';
  }

  if (process.env.THREADS_TOKEN) {
    status.threads = 'CONFIGURED_60D_WATCH';
  } else {
    status.threads = 'STAGE_2_DEFERRED';
  }

  // 5. Stage 3 X Pay-Per-Use Credit Guard
  if (process.env.X_ACCESS_TOKEN) {
    const estBalance = Number(process.env.X_ESTIMATED_CREDITS_USD || 0);
    status.x = `CONFIGURED (est=$${estBalance.toFixed(2)})`;
    if (estBalance > 0 && estBalance < 1.5) {
      alerts.push(`WARNING: X pay-per-use balance ($${estBalance.toFixed(2)}) is below 30 days projected spend ($1.50) — top up in X Developer Console`);
    }
  } else {
    status.x = 'STAGE_3_DEFERRED';
  }

  // 5b. Substack suspension lock (v3.0)
  status.substack = 'SUSPENDED (SUBSTACK_PAUSED=true)';

  // 6. Daily Zero-Post Immediate Alert
  if (checkZeroPostToday) {
    const today = new Date().toISOString().slice(0, 10);
    const log = fs.existsSync(PUBLISH_LOG) ? JSON.parse(fs.readFileSync(PUBLISH_LOG, 'utf8')) : { posts: [] };
    const todays = (log.posts || []).filter(p => (p.publishedAt || '').startsWith(today));
    status.postsToday = todays.length;
    if (todays.length === 0) {
      alerts.push(`IMMEDIATE ALERT: 0 social posts published today (${today})! Check social_ops/queue/failed/ and token status.`);
    }
  }

  const report = { checkedAt: new Date().toISOString(), status, alerts };
  fs.writeFileSync(path.join(LOGS_DIR, 'token_health_latest.json'), JSON.stringify(report, null, 2));
  console.log('Token Health:', status);
  if (alerts.length) console.log('ALERTS:\n - ' + alerts.join('\n - '));
  return report;
}

if (process.argv[1]?.endsWith('token_health.mjs')) {
  runTokenHealthCheck({ checkZeroPostToday: process.argv.includes('--zero-post') }).catch(e => {
    console.error(e);
    process.exit(1);
  });
}
