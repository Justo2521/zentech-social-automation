import fs from 'fs';
import path from 'path';
import { google } from 'googleapis';

const STATE_DIR = path.resolve('social_ops/state');
fs.mkdirSync(STATE_DIR, { recursive: true });
const OUT_FILE = path.join(STATE_DIR, 'trend_radar.json');
const TIKTOK_FILE = path.join(STATE_DIR, 'trending_tiktok_ke.json');

// Hard 3-Rule Safety Filter: zero politics, health, tragedies, or unverified rumors
const BLOCKED_TOPICS = /\b(election|politics|ruto|raila|gachagua|parliament|protest|maandamano|covid|vaccine|disease|cancer|death|accident|murder|crash|scandal|court|arrest)\b/i;

// 2026-2027 Kenyan E-commerce Retail Calendar
const KENYA_MARKETING_CALENDAR = [
  { name: 'Back-to-School & Njaanuary Value (Jan)', months: [1], angle: 'SEASONAL_CALENDAR', series: 'LAPTOP_DOCTOR', boostKeywords: ['laptop', 'printer', 'ssd', 'ram', 'tablet', 'router', 'ups', 'lipa pole pole'] },
  { name: 'Mid-Year Campus & Office Upgrades (May-Jun)', months: [5, 6], angle: 'SEASONAL_CALENDAR', series: 'LAPTOP_DOCTOR', boostKeywords: ['laptop', 'monitor', 'headset', 'printer', 'router'] },
  { name: 'Back-to-School Term 3 (Aug-Sep)', months: [8, 9], angle: 'SEASONAL_CALENDAR', series: 'LAPTOP_DOCTOR', boostKeywords: ['laptop', 'tablet', 'printer', 'flash', 'hard drive', 'headset'] },
  { name: 'Mashujaa Day Deals (Oct)', months: [10], angle: 'PRICE_SHOCK', series: 'PRICE_CHECK', boostKeywords: ['phone', 'tv', 'speaker', 'jbl', 'power bank'] },
  { name: '11.11 & Black Friday Kenya (Nov)', months: [11], angle: 'PRICE_SHOCK', series: 'PRICE_CHECK', boostKeywords: ['samsung', 'tecno', 'iphone', 'tv', 'ecoflow', 'jbl', 'oraimo'] },
  { name: 'Jamhuri & Christmas Holiday Rush (Dec)', months: [12], angle: 'SEASONAL_CALENDAR', series: 'PRICE_CHECK', boostKeywords: ['oraimo', 'jbl', 'camon', 'samsung', 'ecoflow', 'tv', 'earbuds', 'lipa pole pole'] },
];

const SIGNAL_RULES = [
  { angle: 'BLACKOUT_SURVIVAL', series: 'STIMA_SURVIVAL', keywords: ['kplc', 'blackout', 'power outage', 'token', 'stima', 'ecoflow', 'ups', 'inverter', 'power bank', 'oraimo'] },
  { angle: 'SCAM_ANXIETY', series: 'USIGONGWE_CBD', keywords: ['fake', 'scam', 'original', 'genuine', 'jbl', 'airpods', 'charger', 'earbuds', 'cbd', 'moi avenue'] },
  { angle: 'BUYER_PAIN_POINT', series: 'LAPTOP_DOCTOR', keywords: ['laptop', 'hp', 'dell', 'lenovo', 'macbook', 'ex-uk', 'ram', 'ssd', 'slow', 'battery', 'printer'] },
  { angle: 'NEW_LAUNCH', series: 'PRICE_CHECK', keywords: ['camon 50', 'a17', 'a26', 'a36', 'a56', 's25', 's26', 'iphone 16', 'iphone 17', 'unboxing', 'new launch'] },
  { angle: 'PRICE_SHOCK', series: 'PRICE_CHECK', keywords: ['price drop', 'price in kenya', 'under 20k', 'under 30k', 'budget', 'lipa pole pole', 'lipa mdogo', 'trade in', 'smart tv', 'tcl', 'hisense'] },
];

function classifySignal(text) {
  const lower = text.toLowerCase();
  for (const rule of SIGNAL_RULES) {
    const matchedKw = rule.keywords.filter(k => lower.includes(k));
    if (matchedKw.length) return { angle: rule.angle, series: rule.series, matchedKeywords: matchedKw };
  }
  return null;
}

async function fetchKenyaTrendsRss() {
  try {
    const res = await fetch('https://trends.google.com/trending/rss?geo=KE', {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    return [...xml.matchAll(/<title>(?:<!\[CDATA\[)?([^<\]]+)(?:\]\]>)?<\/title>/gi)]
      .map(m => m[1].trim())
      .slice(1, 25);
  } catch {
    return [];
  }
}

async function fetchRedditPainPoints() {
  const results = [];
  const queries = [
    'https://www.reddit.com/r/Kenya/search.json?q=laptop+OR+phone+OR+jbl+OR+power+bank+OR+tv+OR+scam&restrict_sr=1&sort=new&t=month&limit=10',
    'https://www.reddit.com/r/nairobi/search.json?q=laptop+OR+phone+OR+jbl+OR+electronics+OR+cbd&restrict_sr=1&sort=new&t=month&limit=8',
  ];
  for (const url of queries) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'ZentechKenyaTrendResearch/2.0 (read-only)' },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) continue;
      const j = await res.json();
      for (const child of (j?.data?.children || [])) {
        const d = child.data;
        if (!d?.title || BLOCKED_TOPICS.test(d.title)) continue;
        const cls = classifySignal(`${d.title} ${(d.selftext || '').slice(0, 200)}`);
        if (cls) {
          results.push({
            subreddit: d.subreddit,
            topic: d.title.slice(0, 140),
            score: d.score || 0,
            comments: d.num_comments || 0,
            ...cls,
            source: 'reddit_readonly',
            observed_at: new Date().toISOString(),
            expires_at: new Date(Date.now() + 48 * 3600e3).toISOString(),
            allowed_platforms: ['linkedin', 'x', 'threads', 'facebook'],
          });
        }
      }
    } catch {}
  }
  return results.sort((a, b) => (b.comments + b.score) - (a.comments + a.score)).slice(0, 6);
}

// Daily GSC Search Demand (explicitly NOT real-time social trend — lags 2-3 days)
async function fetchGscSearchDemand() {
  try {
    const keyFile = path.resolve('secrets/zentech-seo-367ee925621c.json');
    if (!fs.existsSync(keyFile)) return [];
    const auth = new google.auth.GoogleAuth({
      keyFile,
      scopes: ['https://www.googleapis.com/auth/webmasters.readonly'],
    });
    const sc = google.searchconsole({ version: 'v1', auth });
    const end = new Date(Date.now() - 2 * 86400e3);
    const start = new Date(end.getTime() - 7 * 86400e3);
    const fmt = d => d.toISOString().slice(0, 10);

    const res = await sc.searchanalytics.query({
      siteUrl: 'sc-domain:zentechelectronics.com',
      requestBody: {
        startDate: fmt(start),
        endDate: fmt(end),
        dimensions: ['query'],
        rowLimit: 60,
      },
    });

    const out = [];
    for (const r of (res.data.rows || [])) {
      const q = r.keys[0];
      if (!q || BLOCKED_TOPICS.test(q) || /zentech/i.test(q)) continue;
      if (r.impressions < 15) continue;
      const cls = classifySignal(q);
      if (cls) {
        out.push({
          topic: q,
          clicks: r.clicks,
          impressions: r.impressions,
          position: Number(r.position.toFixed(1)),
          ...cls,
          source: 'gsc_search_demand_7d',
          observed_at: new Date().toISOString(),
          expires_at: new Date(Date.now() + 72 * 3600e3).toISOString(),
          allowed_platforms: ['instagram', 'facebook', 'x', 'tiktok', 'youtube', 'gbp'],
        });
      }
    }
    return out.sort((a, b) => b.impressions - a.impressions).slice(0, 15);
  } catch {
    return [];
  }
}

function loadTikTokCreativeCenterKe() {
  if (!fs.existsSync(TIKTOK_FILE)) {
    const starter = {
      updatedAt: new Date().toISOString(),
      source: 'TikTok Creative Center (Kenya · 7-day window — update weekly from ads.tiktok.com/business/creativecenter)',
      trendingHashtags: ['#kenyatech', '#nairobitech', '#kplc', '#usigongwe', '#lipapolepole'],
      trendingSounds: ['Commercial Afrobeats Instrumental', 'Clean Amapiano Tech Loop'],
      notes: 'Update top 10 KE hashtags/sounds weekly; any keyword matching Tier 1/2 products gets a 48h priority boost.',
    };
    fs.writeFileSync(TIKTOK_FILE, JSON.stringify(starter, null, 2));
  }
  return JSON.parse(fs.readFileSync(TIKTOK_FILE, 'utf8'));
}

async function main() {
  const [googleTrends, redditPainPoints, gscDemand] = await Promise.all([
    fetchKenyaTrendsRss(),
    fetchRedditPainPoints(),
    fetchGscSearchDemand(),
  ]);
  const tiktokKe = loadTikTokCreativeCenterKe();
  const nowIso = new Date().toISOString();
  const exp48Iso = new Date(Date.now() + 48 * 3600e3).toISOString();

  const matchedGoogle = [];
  let blockedCount = 0;
  for (const t of googleTrends) {
    if (BLOCKED_TOPICS.test(t)) { blockedCount++; continue; }
    const cls = classifySignal(t);
    if (cls) {
      matchedGoogle.push({
        topic: t,
        ...cls,
        source: 'google_trends_ke',
        observed_at: nowIso,
        expires_at: exp48Iso,
        allowed_platforms: ['x', 'threads', 'facebook', 'instagram'],
      });
    }
  }

  const matchedTikTok = [];
  for (const tag of (tiktokKe.trendingHashtags || [])) {
    if (BLOCKED_TOPICS.test(tag)) continue;
    const cls = classifySignal(tag);
    if (cls) {
      matchedTikTok.push({
        topic: tag,
        ...cls,
        source: 'tiktok_creative_center_ke',
        observed_at: nowIso,
        expires_at: exp48Iso,
        allowed_platforms: ['tiktok', 'instagram', 'youtube'],
      });
    }
  }

  const currentMonth = new Date().getMonth() + 1;
  const activeSeasons = KENYA_MARKETING_CALENDAR.filter(c => c.months.includes(currentMonth));

  // Separate per-platform trend lanes (never one global dump)
  const lanes = {
    x: [...matchedGoogle, ...redditPainPoints.filter(r => r.allowed_platforms.includes('x'))].slice(0, 6),
    tiktok: matchedTikTok.slice(0, 6),
    instagram: [...matchedTikTok, ...gscDemand.filter(g => /tv|samsung|tecno|infinix|jbl|lipa/i.test(g.topic))].slice(0, 6),
    linkedin: redditPainPoints.filter(r => /laptop|office|printer|ups|monitor|ex-uk|genuine|scam/i.test(r.topic)).slice(0, 5),
    facebook: [...matchedGoogle, ...gscDemand.slice(0, 5)].slice(0, 6),
    search_demand_gsc: gscDemand,
  };

  const out = {
    updatedAt: nowIso,
    googleTrendsChecked: googleTrends.length,
    blockedCount,
    lanes,
    activeSeasons,
    boostKeywords48h: [
      ...new Set([
        ...matchedGoogle.flatMap(x => x.matchedKeywords),
        ...redditPainPoints.flatMap(x => x.matchedKeywords),
        ...matchedTikTok.flatMap(x => x.matchedKeywords),
        ...gscDemand.slice(0, 8).flatMap(x => x.matchedKeywords),
        ...activeSeasons.flatMap(s => s.boostKeywords),
      ]),
    ],
  };

  fs.writeFileSync(OUT_FILE, JSON.stringify(out, null, 2));
  console.log(`Trend Radar v2 updated: GoogleTrends=${matchedGoogle.length} | Reddit=${redditPainPoints.length} | TikTok=${matchedTikTok.length} | GSC_Demand=${gscDemand.length} | Blocked=${blockedCount} | BoostKW=${out.boostKeywords48h.length}`);
}

main().catch(err => { console.error(err); process.exit(1); });
