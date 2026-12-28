import fs from 'fs';
import path from 'path';
import { runReport } from '../ga4_client.mjs';
import { SUBSTACK_PAUSED } from './content_planner.mjs';

const STATE_DIR = path.resolve('social_ops/state');
const DASH_DIR = path.resolve('social_ops/dashboard');
fs.mkdirSync(DASH_DIR, { recursive: true });

function readJson(file, fallback) {
  const p = path.join(STATE_DIR, file);
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : fallback;
}

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function fetchGa4Snapshot() {
  try {
    const [wa, soc] = await Promise.all([
      runReport({
        dateRanges: [{ startDate: '7daysAgo', endDate: 'today' }],
        dimensionFilter: { filter: { fieldName: 'eventName', stringFilter: { matchType: 'EXACT', value: 'whatsapp_click' } } },
        metrics: [{ name: 'eventCount' }, { name: 'totalUsers' }],
      }),
      runReport({
        dateRanges: [{ startDate: '7daysAgo', endDate: 'today' }],
        dimensions: [{ name: 'sessionSource' }],
        dimensionFilter: { filter: { fieldName: 'sessionDefaultChannelGroup', stringFilter: { matchType: 'CONTAINS', value: 'Social', caseSensitive: false } } },
        metrics: [{ name: 'sessions' }, { name: 'activeUsers' }],
        orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
      }),
    ]);
    return {
      waClicks: Number(wa.rows?.[0]?.metricValues?.[0]?.value || 0),
      waUsers: Number(wa.rows?.[0]?.metricValues?.[1]?.value || 0),
      socialSources: (soc.rows || []).map(r => ({ src: r.dimensionValues[0].value, s: Number(r.metricValues[0].value), u: Number(r.metricValues[1].value) })),
    };
  } catch {
    return { waClicks: 0, waUsers: 0, socialSources: [] };
  }
}

async function main() {
  const paused = fs.existsSync(path.join(STATE_DIR, 'PAUSE'));
  const pubLog = readJson('publish_log.json', { posts: [] });
  const trends = readJson('trend_radar.json', { lanes: {} });
  const calendar = readJson('ke_calendar.json', { dates: [] });
  const rotation = readJson('rotation_state.json', {});
  const xState = readJson('x_cadence_state.json', { lastLinkDate: null });
  const leadsRaw = fs.existsSync(path.join(STATE_DIR, 'ref_leads.csv'))
    ? fs.readFileSync(path.join(STATE_DIR, 'ref_leads.csv'), 'utf8').trim().split(/\r?\n/).slice(1).filter(Boolean)
    : [];

  const ga4 = await fetchGa4Snapshot();

  const countsByChannel = {};
  for (const p of (pubLog.posts || [])) {
    countsByChannel[p.channel] = (countsByChannel[p.channel] || 0) + 1;
  }

  const today = new Date().toISOString().slice(0, 10);
  const upcomingHolidays = (calendar.dates || []).filter(d => d.date >= today).slice(0, 6);
  const gscDemand = (trends.lanes?.search_demand_gsc || []).slice(0, 8);
  const xTrends = (trends.lanes?.x || []).slice(0, 5);
  const ttTrends = (trends.lanes?.tiktok || []).slice(0, 5);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Zentech Social Ops Dashboard</title>
<style>
  :root{--bg:#0b1220;--card:#111b2e;--border:#1f2e4a;--text:#e2e8f0;--muted:#94a3b8;--green:#22c55e;--amber:#f59e0b;--red:#ef4444;--blue:#38bdf8}
  *{box-sizing:border-box} body{margin:0;background:var(--bg);color:var(--text);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:24px;line-height:1.45}
  .wrap{max-width:1200px;margin:0 auto}
  header{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:22px;border-bottom:1px solid var(--border);padding-bottom:14px}
  h1{margin:0;font-size:22px} .sub{color:var(--muted);font-size:13px}
  .badge{display:inline-block;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700}
  .b-ok{background:rgba(34,197,94,.15);color:var(--green)} .b-warn{background:rgba(245,158,11,.15);color:var(--amber)} .b-err{background:rgba(239,68,68,.15);color:var(--red)}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin-bottom:20px}
  .card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:16px}
  .kpi{font-size:28px;font-weight:800;margin:6px 0 2px} .lbl{font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.5px}
  .cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(360px,1fr));gap:16px;margin-bottom:18px}
  h2{margin:0 0 12px;font-size:15px;color:var(--blue)}
  table{width:100%;border-collapse:collapse;font-size:13px}
  th,td{text-align:left;padding:7px 8px;border-bottom:1px solid var(--border)}
  th{color:var(--muted);font-weight:600}
  ul{margin:0;padding-left:18px;font-size:13px} li{margin-bottom:6px}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div>
      <h1>Zentech Electronics Kenya — Social Ops v2 Dashboard</h1>
      <div class="sub">Generated: ${new Date().toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' })} EAT · 3 Staggered Waves (08:30 / 12:30 / 19:30 EAT)</div>
    </div>
    <div>
      <span class="badge ${paused ? 'b-warn' : 'b-ok'}">${paused ? 'ENGINE PAUSED' : 'ENGINE ACTIVE'}</span>
      <span class="badge ${SUBSTACK_PAUSED ? 'b-err' : 'b-ok'}">${SUBSTACK_PAUSED ? 'SUBSTACK PAUSED (APPEAL)' : 'SUBSTACK ACTIVE'}</span>
    </div>
  </header>

  <div class="grid">
    <div class="card"><div class="lbl">Total Posts Logged</div><div class="kpi">${(pubLog.posts || []).length}</div><div class="sub">Across 10 wired channels</div></div>
    <div class="card"><div class="lbl">GA4 WhatsApp Clicks (7d)</div><div class="kpi">${ga4.waClicks}</div><div class="sub">${ga4.waUsers} unique people</div></div>
    <div class="card"><div class="lbl">GA4 Social Sessions (7d)</div><div class="kpi">${ga4.socialSources.reduce((a, b) => a + b.s, 0)}</div><div class="sub">${ga4.socialSources.map(x => `${x.src}: ${x.s}`).join(' · ') || 'No social sessions yet'}</div></div>
    <div class="card"><div class="lbl">Logged REF Leads (CSV)</div><div class="kpi">${leadsRaw.length}</div><div class="sub">social_ops/state/ref_leads.csv</div></div>
  </div>

  <div class="cols">
    <div class="card">
      <h2>Channel Publish Counts &amp; Status</h2>
      <table>
        <thead><tr><th>Channel</th><th>Posts Logged</th><th>Cadence (v2)</th></tr></thead>
        <tbody>
          <tr><td>Facebook Page</td><td>${countsByChannel.facebook || 0}</td><td>1–2/day (Wave 1 &amp; 2)</td></tr>
          <tr><td>Instagram</td><td>${countsByChannel.instagram || 0}</td><td>1 feed/day (Wave 1)</td></tr>
          <tr><td>Threads</td><td>${countsByChannel.threads || 0}</td><td>2/day (Wave 1 &amp; 2)</td></tr>
          <tr><td>Bluesky</td><td>${countsByChannel.bluesky || 0}</td><td>2/day (Wave 1 &amp; 2)</td></tr>
          <tr><td>X (@zentech_kenya)</td><td>${countsByChannel.x || 0}</td><td>3/day · 1 link/3d (Last link: ${esc(xState.lastLinkDate?.slice(0, 10) || 'never')})</td></tr>
          <tr><td>LinkedIn Personal</td><td>${countsByChannel.linkedin || 0}</td><td>Mon–Fri (Ruben B2B, Wave 1)</td></tr>
          <tr><td>TikTok</td><td>${countsByChannel.tiktok || 0}</td><td>1/day (Wave 3)</td></tr>
          <tr><td>YouTube Shorts</td><td>${countsByChannel.youtube || 0}</td><td>4/week (Wave 3)</td></tr>
          <tr><td>GBP SHOP</td><td>${countsByChannel.gbp || 0}</td><td>Mon/Wed/Fri (Wave 1)</td></tr>
          <tr><td>Substack</td><td>${countsByChannel.substack || 0}</td><td>PAUSED (appeal pending)</td></tr>
        </tbody>
      </table>
    </div>

    <div class="card">
      <h2>Daily GSC Search Demand (Not Social Trend)</h2>
      <table>
        <thead><tr><th>Query</th><th>Impr.</th><th>Clicks</th><th>Pos</th><th>Series</th></tr></thead>
        <tbody>
          ${gscDemand.map(g => `<tr><td>${esc(g.topic)}</td><td>${g.impressions}</td><td>${g.clicks}</td><td>${g.position}</td><td>${esc(g.series)}</td></tr>`).join('') || '<tr><td colspan="5">Run trend_radar.mjs to refresh</td></tr>'}
        </tbody>
      </table>
    </div>
  </div>

  <div class="cols">
    <div class="card">
      <h2>Per-Platform Trend Lanes</h2>
      <p class="sub"><strong>X / Kenya Trends:</strong> ${xTrends.map(x => esc(x.topic)).join(' · ') || 'None matched today'}</p>
      <p class="sub"><strong>TikTok KE:</strong> ${ttTrends.map(x => esc(x.topic)).join(' · ') || 'None matched today'}</p>
      <p class="sub"><strong>Last Rotation:</strong> Category=${esc(rotation.lastCategory || 'none')} · Format=${esc(rotation.lastFormat || 'none')}</p>
    </div>

    <div class="card">
      <h2>Upcoming Kenya Calendar &amp; Competitor Watchlist</h2>
      <ul>
        ${upcomingHolidays.map(h => `<li><strong>${esc(h.date)}</strong> — ${esc(h.name)} (${esc(h.mode)})</li>`).join('') || '<li>No upcoming holidays loaded</li>'}
      </ul>
      <p class="sub" style="margin-top:10px"><strong>Watchlist:</strong> Phone Place (Bazaar Plaza MZ1 Unit 5), Saruk, Esther Nduta, Jumia, Kilimall, SmartphonesStoreKenya.</p>
    </div>
  </div>
</div>
</body>
</html>`;

  const outPath = path.join(DASH_DIR, 'index.html');
  fs.writeFileSync(outPath, html, 'utf8');
  console.log('Dashboard generated:', outPath);
}

main().catch(err => { console.error(err); process.exit(1); });
