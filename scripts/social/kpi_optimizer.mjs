import fs from 'fs';
import path from 'path';

const STATE_DIR = path.resolve('social_ops/state');
fs.mkdirSync(STATE_DIR, { recursive: true });

const LEADS_CSV = path.join(STATE_DIR, 'ref_leads.csv');
const PUBLISH_LOG = path.join(STATE_DIR, 'publish_log.json');
const WEIGHTS_FILE = path.join(STATE_DIR, 'angle_weights.json');

const DEFAULT_ANGLES = [
  'BLACKOUT_SURVIVAL',
  'SCAM_ANXIETY',
  'PRICE_SHOCK',
  'BUYER_PAIN_POINT',
  'NEW_LAUNCH',
  'SEASONAL_CALENDAR',
];

function ensureLeadsCsv() {
  if (!fs.existsSync(LEADS_CSV)) {
    fs.writeFileSync(LEADS_CSV, 'date,ref_code,platform,trend_angle,format,product,whatsapp_inquiry,closed_kes\n');
  }
}

export function runKpiOptimizer() {
  ensureLeadsCsv();
  const lines = fs.readFileSync(LEADS_CSV, 'utf8').trim().split(/\r?\n/).slice(1).filter(Boolean);
  const pubLog = fs.existsSync(PUBLISH_LOG) ? JSON.parse(fs.readFileSync(PUBLISH_LOG, 'utf8')) : { posts: [] };

  const postsByAngle = {};
  for (const p of (pubLog.posts || [])) {
    const a = p.trendAngle || 'PRICE_SHOCK';
    postsByAngle[a] = (postsByAngle[a] || 0) + 1;
  }

  const leadsByAngle = {};
  const revByAngle = {};
  const leadsByPlatform = {};

  for (const line of lines) {
    const [date, ref, platform, angle, format, product, inq, kes] = line.split(',');
    const a = angle || 'PRICE_SHOCK';
    leadsByAngle[a] = (leadsByAngle[a] || 0) + (Number(inq) || 1);
    revByAngle[a] = (revByAngle[a] || 0) + (Number(kes) || 0);
    leadsByPlatform[platform || 'unknown'] = (leadsByPlatform[platform || 'unknown'] || 0) + 1;
  }

  // Compute conversion rate per post and auto-bias weights (0.75x to 1.6x)
  const weights = {};
  const ranking = [];
  for (const a of DEFAULT_ANGLES) {
    const posts = Math.max(1, postsByAngle[a] || 0);
    const leads = leadsByAngle[a] || 0;
    const rev = revByAngle[a] || 0;
    const rate = leads / posts;
    const weight = lines.length >= 5 ? Number(Math.min(1.6, Math.max(0.75, 0.9 + rate * 0.35)).toFixed(2)) : 1.0;
    weights[a] = weight;
    ranking.push({ angle: a, posts: postsByAngle[a] || 0, whatsappLeads: leads, closedKes: rev, leadsPerPost: Number(rate.toFixed(2)), nextWeight: weight });
  }
  ranking.sort((a, b) => b.leadsPerPost - a.leadsPerPost || b.closedKes - a.closedKes);

  const out = {
    updatedAt: new Date().toISOString(),
    totalLoggedLeads: lines.length,
    leadsByPlatform,
    ranking,
    weights,
  };
  fs.writeFileSync(WEIGHTS_FILE, JSON.stringify(out, null, 2));
  console.log(`KPI Optimizer updated: loggedLeads=${lines.length} | topAngle=${ranking[0]?.angle} (weight=${ranking[0]?.nextWeight})`);
  return out;
}

if (process.argv[1]?.endsWith('kpi_optimizer.mjs')) {
  runKpiOptimizer();
}
