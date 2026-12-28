import fs from 'fs';
import path from 'path';
import { checkFilmingGuardrail, buildUtmUrl } from './social_preflight.mjs';

const STATE_DIR = path.resolve('social_ops/state');
const CATALOG_FILE = path.join(STATE_DIR, 'catalog_state.json');
const TREND_FILE = path.join(STATE_DIR, 'trend_radar.json');
const WEIGHTS_FILE = path.join(STATE_DIR, 'angle_weights.json');
const CALENDAR_FILE = path.join(STATE_DIR, 'ke_calendar.json');
const ROTATION_FILE = path.join(STATE_DIR, 'rotation_state.json');

// Substack paused until Spam & Phishing appeal is approved
export const SUBSTACK_PAUSED = true;

// Priority order locked by owner: 1) Lipa Pole Pole -> 2) Laptops -> 3) TVs -> 4) Accessories
const PRIORITY_ORDER = ['LIPA_POLE_POLE', 'LAPTOPS', 'TVS', 'ACCESSORIES'];

// Ruben Hassid B2B LinkedIn 14-topic starter bank (rotates without repeat)
const LINKEDIN_B2B_TOPICS = [
  { id: 'LI-01', category: 'LAPTOPS', hook: 'A Nairobi office spent KSh 60,000 on a brand-new plastic laptop.\nEight months later, the hinge cracked and the fan sounded like a matatu.', takeaway: 'Business-class chassis (HP EliteBook, Lenovo ThinkPad, Dell Latitude) outlast consumer laptops by 3x.' },
  { id: 'LI-02', category: 'ACCESSORIES', hook: 'A KSh 2,500 "JBL" speaker on Moi Avenue is not a bargain.\nIt is a KSh 2,500 lesson in buying twice.', takeaway: 'Always verify serial numbers and sealed packaging before paying for branded audio.' },
  { id: 'LI-03', category: 'LAPTOPS', hook: 'Your staff laptop is not slow because it is old.\nIt is slow because it still has 8GB RAM and a spinning HDD.', takeaway: 'An NVMe SSD + 16GB RAM upgrade turns a KSh 35,000 business laptop into a 5-year workhorse.' },
  { id: 'LI-04', category: 'ACCESSORIES', hook: 'One KPLC blackout in Westlands just wiped out 4 hours of accounting work.\nA KSh 8,500 UPS would have saved the entire afternoon.', takeaway: 'Every desktop and Wi-Fi router in a Nairobi SME needs a dedicated UPS or backup battery.' },
  { id: 'LI-05', category: 'TVS', hook: 'Most Nairobi boardrooms buy the cheapest 55-inch TV they find.\nThen nobody in the back row can read a spreadsheet in daylight.', takeaway: 'Look at panel brightness, HDMI ports, and Google TV casting reliability before price.' },
  { id: 'LI-06', category: 'LIPA_POLE_POLE', hook: 'Paying cash for every staff phone drains SME working capital.\nSplitting payments over 3 to 6 months keeps cash in operations.', takeaway: 'Transparent Lipa Pole Pole terms let Kenyan teams equip staff without stalling payroll.' },
  { id: 'LI-07', category: 'LAPTOPS', hook: 'Never buy a business laptop in Nairobi CBD without checking battery health.\nA shiny lid hides a 40-minute battery.', takeaway: 'At our Bazaar Plaza counter, you test keyboard, ports, screen, and battery before paying.' },
  { id: 'LI-08', category: 'ACCESSORIES', hook: 'Cheap unbranded USB-C chargers kill laptop charging ICs faster than power surges.\nThe repair costs 4x the original adapter.', takeaway: 'Match exact wattage and voltage with an original or verified-spec adapter.' },
];

function classifyCategory(p) {
  const hay = `${p.title} ${p.productType || ''} ${(p.tags || []).join(' ')} ${(p.collections || []).join(' ')}`.toLowerCase();
  if (p.lpp?.hasTable || /lipa-pole-pole|lipa pole pole|iphone|galaxy s25|galaxy a06|galaxy a07|galaxy a08|galaxy a16|galaxy a17|galaxy a18|galaxy a26|galaxy a36|galaxy a56|galaxy f06|camon 50|hot 60|spark 40/i.test(hay)) return 'LIPA_POLE_POLE';
  if (/laptop|elitebook|probook|thinkpad|latitude|macbook|elitedesk/i.test(hay)) return 'LAPTOPS';
  if (/\btv\b|smart tv|qled|oled|hisense|tcl|vitron|skyworth|vision plus/i.test(hay)) return 'TVS';
  return 'ACCESSORIES';
}

function resolveLppNote(p, category) {
  if (p.lpp?.hasTable && p.lpp?.summary) return p.lpp.summary;
  const hay = `${p.title} ${(p.tags || []).join(' ')}`.toLowerCase();
  const isIphone20k = /\biphone\b/i.test(hay) && Number(p.price) >= 20000;
  const isSamsungS25 = /\bgalaxy\s*s25\b/i.test(hay);
  if (isIphone20k || isSamsungS25 || category === 'LIPA_POLE_POLE') {
    return 'Lipa Pole Pole available — ask us.';
  }
  return null;
}

function daysSince(iso) {
  if (!iso) return 9999;
  return (Date.now() - Date.parse(iso)) / 86400e3;
}

export function buildShortWhatsappLink(handle, fallbackCode = 'ZENTECH') {
  const shortCode = (handle || fallbackCode).split('-').slice(0, 3).join('-').toUpperCase().slice(0, 20);
  return `https://wa.me/254739238917?text=${encodeURIComponent(shortCode)}`;
}

function loadRotationState() {
  if (fs.existsSync(ROTATION_FILE)) return JSON.parse(fs.readFileSync(ROTATION_FILE, 'utf8'));
  return { lastCategory: null, lastFormat: null, usedLinkedinTopics: [] };
}

function scoreProduct(p, boostKeywords, angleWeights, targetCategory) {
  let score = 10;
  const hay = `${p.title} ${p.vendor || ''} ${p.productType || ''}`.toLowerCase();
  const cat = classifyCategory(p);

  if (cat === targetCategory) score += 30;
  const matched = boostKeywords.filter(k => hay.includes(k.toLowerCase()));
  if (matched.length) score += 20 + matched.length * 4;
  if (p.createdAt && p.createdAt >= '2026-10-01') score += 8;

  let primaryAngle = 'PRICE_SHOCK';
  if (/oraimo|ecoflow|ups|battery|power bank|inverter/i.test(hay)) primaryAngle = 'BLACKOUT_SURVIVAL';
  else if (/jbl|airpods|earbuds|charger|samsung/i.test(hay)) primaryAngle = 'SCAM_ANXIETY';
  else if (/laptop|ssd|ram|printer|monitor/i.test(hay)) primaryAngle = 'BUYER_PAIN_POINT';
  else if (/camon 50|a17|a26|a36|a56|s25|s26|iphone 16|iphone 17/i.test(hay)) primaryAngle = 'NEW_LAUNCH';

  score *= (angleWeights[primaryAngle] || 1.0);
  return { score, primaryAngle, category: cat, matchedKeywords: matched };
}

export function buildDailyPlan(dateObj = new Date()) {
  const dateTag = dateObj.toISOString().slice(0, 10);
  const compactDate = dateTag.replace(/-/g, '').slice(2);
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dayName = dayNames[dateObj.getDay()];

  // 1. Check Kenya Holiday Calendar first (e.g. Christmas / New Year GREETING_ONLY)
  if (fs.existsSync(CALENDAR_FILE)) {
    const cal = JSON.parse(fs.readFileSync(CALENDAR_FILE, 'utf8'));
    const holiday = (cal.dates || []).find(d => d.date === dateTag);
    if (holiday && holiday.mode === 'GREETING_ONLY') {
      const plan = {
        date: dateTag,
        day: dayName,
        mode: 'GREETING_ONLY',
        holidayName: holiday.name,
        greeting: holiday.greeting,
        linkedinGreeting: holiday.linkedinGreeting || holiday.greeting,
        approved: Boolean(holiday.approved),
        selectedProducts: [],
        substackPaused: SUBSTACK_PAUSED,
      };
      const outDir = path.resolve('social_ops/queue', dateTag);
      fs.mkdirSync(outDir, { recursive: true });
      const planPath = path.join(outDir, 'daily_plan.json');
      fs.writeFileSync(planPath, JSON.stringify(plan, null, 2));
      return { plan, planPath };
    }
  }

  const catalog = JSON.parse(fs.readFileSync(CATALOG_FILE, 'utf8'));
  const trends = fs.existsSync(TREND_FILE) ? JSON.parse(fs.readFileSync(TREND_FILE, 'utf8')) : { boostKeywords48h: [] };
  const weights = fs.existsSync(WEIGHTS_FILE) ? JSON.parse(fs.readFileSync(WEIGHTS_FILE, 'utf8')).weights || {} : {};
  const rotation = loadRotationState();
  const filming = checkFilmingGuardrail();

  // Never repeat the same category twice in a row
  const lastIdx = PRIORITY_ORDER.indexOf(rotation.lastCategory);
  const targetCategory = PRIORITY_ORDER[(lastIdx + 1) % PRIORITY_ORDER.length];

  // Alternate format so we never fire two price flyers in a row
  const nextFormat = rotation.lastFormat === 'PRICE_FLYER' ? 'BUYER_EDUCATION' : 'PRICE_FLYER';

  const eligible = Object.values(catalog.products).filter(p => p.verifiedSpecCount >= 3 && p.price > 0);
  const boostKw = trends.boostKeywords48h || [];

  // Pick 3 distinct-category products for the 3 daily waves (Wave 1, Wave 2, Wave 3)
  const pool = eligible
    .filter(p => daysSince(p.last_solo_posted_at) >= 90)
    .map(p => ({ p, ...scoreProduct(p, boostKw, weights, targetCategory) }))
    .sort((a, b) => b.score - a.score);

  const selected = [];
  const usedCats = new Set();
  for (const item of pool) {
    if (selected.length >= 3) break;
    if (usedCats.has(item.category) && selected.length < 3) continue;
    selected.push(item);
    usedCats.add(item.category);
  }
  while (selected.length < 3 && pool.length > selected.length) {
    const next = pool.find(x => !selected.includes(x));
    if (next) selected.push(next);
    else break;
  }

  // Pick next unused LinkedIn B2B topic (Ruben rules)
  const usedLi = new Set(rotation.usedLinkedinTopics || []);
  let liTopic = LINKEDIN_B2B_TOPICS.find(t => !usedLi.has(t.id));
  if (!liTopic) {
    liTopic = LINKEDIN_B2B_TOPICS[0];
  }

  const plan = {
    date: dateTag,
    day: dayName,
    mode: 'STANDARD_3_WAVE',
    format: nextFormat,
    targetCategory,
    substackPaused: SUBSTACK_PAUSED,
    filmingGuardrail: filming,
    linkedinTopic: liTopic,
    trendAngle: selected[0]?.primaryAngle || 'PRICE_SHOCK',
    selectedProducts: selected.map((it, idx) => {
      const refCode = `ZT-${compactDate}-W${idx + 1}`;
      return {
        wave: `wave${idx + 1}`,
        handle: it.p.handle,
        title: it.p.title,
        price: it.p.price,
        category: it.category,
        tier: it.p.tier,
        trendAngle: it.primaryAngle,
        specs: it.p.verifiedSpecs,
        lpp: it.p.lpp || { hasTable: false, rows: [], summary: null },
        lppNote: resolveLppNote(it.p, it.category),
        isIphoneOrSamsung: /\b(iphone|samsung|galaxy)\b/i.test(`${it.p.title} ${it.p.vendor || ''}`),
        refCode,
        whatsappLink: buildShortWhatsappLink(it.p.handle, refCode),
        utmUrl: buildUtmUrl(it.p.handle, 'social', it.primaryAngle.toLowerCase()),
      };
    }),
  };

  const outDir = path.resolve('social_ops/queue', dateTag);
  fs.mkdirSync(outDir, { recursive: true });
  const planPath = path.join(outDir, 'daily_plan.json');
  fs.writeFileSync(planPath, JSON.stringify(plan, null, 2));
  return { plan, planPath };
}

if (process.argv[1]?.endsWith('content_planner.mjs')) {
  const { plan, planPath } = buildDailyPlan();
  console.log(`Daily Plan v2 built for ${plan.date} (${plan.day}): mode=${plan.mode} | format=${plan.format} | targetCat=${plan.targetCategory || 'holiday'} | products=${plan.selectedProducts.length} | substackPaused=${plan.substackPaused}`);
  console.log('Saved:', planPath);
}
