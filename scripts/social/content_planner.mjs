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

// Ruben Hassid B2B LinkedIn 10-post bank (airy spacing, zero emojis, zero product spec dumps)
const LINKEDIN_B2B_TOPICS = [
  {
    id: 'LI-01',
    category: 'LAPTOPS',
    body: [
      'Most Nairobi offices buy laptops the wrong way.',
      '',
      'They spend KSh 60,000 on a brand-new plastic laptop.',
      'Eight months later, the hinge cracks and the fan sounds like a matatu.',
      '',
      'Here is the 4-point rule we give Kenyan teams before they buy:',
      '',
      '1. Chassis over shiny lid: Business-grade bodies (EliteBook, ThinkPad, Latitude) outlast consumer plastic by 3x.',
      '2. 16GB RAM + NVMe SSD minimum: Most "slow" office laptops are not old — they are starved of RAM.',
      '3. Counter test first: Never pay without checking battery wear, keyboard keys, and USB-C ports.',
      '4. Original charger wattage: Cheap adapters kill charging ICs faster than power surges.',
      '',
      'Buy once, buy right.',
      '',
      'What is the longest a work laptop has ever lasted you?',
    ].join('\n'),
  },
  {
    id: 'LI-02',
    category: 'ACCESSORIES',
    body: [
      'A KSh 2,500 "JBL" speaker on Moi Avenue is not a bargain.',
      '',
      'It is a KSh 2,500 lesson in buying twice.',
      '',
      'Fake electronics in Nairobi have gotten scary good at copying packaging.',
      'Here are 4 quick checks before you send M-Pesa:',
      '',
      '- Weight check: Original speakers and power banks feel noticeably denser.',
      '- Serial number check: Verify the serial on the box matches the unit itself.',
      '- Sealed factory packaging: Never accept a "display piece" sold at a new-item price.',
      '- Physical address: If the seller only meets at a stage and has no shop, walk away.',
      '',
      'Cheap tech is always the most expensive tech.',
      '',
      'Have you ever been burned by a fake gadget in Nairobi?',
    ].join('\n'),
  },
  {
    id: 'LI-03',
    category: 'ACCESSORIES',
    body: [
      'One KPLC blackout in Westlands just wiped out 4 hours of accounting work.',
      '',
      'And the router went down right in the middle of a client Zoom call.',
      '',
      'Every Nairobi SME office needs a simple 2-layer power plan:',
      '',
      '1. A dedicated UPS for every desktop and POS terminal (gives you 15-30 minutes to save and shut down cleanly).',
      '2. A mini DC UPS for your Safaricom or Zuku router (keeps Wi-Fi running for hours).',
      '3. Proper surge protection for boardroom TVs and printers.',
      '',
      'A small power backup costs less than one lost client afternoon.',
      '',
      'How does your team handle sudden KPLC outages?',
    ].join('\n'),
  },
  {
    id: 'LI-04',
    category: 'LAPTOPS',
    body: [
      'Never buy an Ex-UK laptop in Nairobi CBD just because the lid looks clean.',
      '',
      'A shiny lid can hide a 35-minute battery and a dead USB-C port.',
      '',
      'Save this 60-second counter checklist before you pay:',
      '',
      '1. Open Command Prompt and run powercfg /batteryreport to see real battery health.',
      '2. Open a blank Notepad and test every single key on the keyboard.',
      '3. Plug a flash drive or charger into every USB and Type-C port.',
      '4. Check the screen on a plain white background for bright spots or dead pixels.',
      '5. Confirm the charger wattage matches the bottom label of the laptop.',
      '',
      'If a seller rushes you past these 5 steps, walk out.',
      '',
      'Which check do most buyers forget to do?',
    ].join('\n'),
  },
  {
    id: 'LI-05',
    category: 'LIPA_POLE_POLE',
    body: [
      'Paying cash for 5 staff phones at once drains SME working capital.',
      '',
      'You end up stalling inventory or payroll just to equip your sales team.',
      '',
      'Here is when cash makes sense vs when Lipa Pole Pole makes sense:',
      '',
      '- Pay cash when you have surplus budget and want the lowest total cost immediately.',
      '- Use Lipa Pole Pole when preserving monthly cash flow matters more than paying upfront.',
      '- Always check the exact deposit and total upfront figure in writing before signing anything.',
      '',
      'Smart businesses protect their cash flow first.',
      '',
      'Does your team buy company phones cash or on installment plans?',
    ].join('\n'),
  },
  {
    id: 'LI-06',
    category: 'TVS',
    body: [
      'Most Nairobi boardrooms buy the cheapest 55-inch TV they can find.',
      '',
      'Then nobody in the back row can read a spreadsheet in daylight.',
      '',
      'Before buying a screen for your office or meeting room, check these 3 things:',
      '',
      '1. Brightness & viewing angle: Daylight conference rooms need clear panels, not washed-out screens.',
      '2. HDMI & wireless casting: Make sure staff can cast from both Windows laptops and MacBooks without dongles.',
      '3. Surge protection: One voltage spike after a blackout can fry a TV motherboard overnight.',
      '',
      'A boardroom screen is a daily work tool, not decoration.',
      '',
      'What size screen works best in your meeting room?',
    ].join('\n'),
  },
  {
    id: 'LI-07',
    category: 'LAPTOPS',
    body: [
      'Your staff laptop is probably not too old to work.',
      '',
      'It is just stuck on 8GB RAM and a spinning hard drive.',
      '',
      'Before spending KSh 70,000 on a replacement machine, check this:',
      '',
      '- Upgrading from HDD to an NVMe SSD cuts boot time from 2 minutes to 12 seconds.',
      '- Moving from 8GB to 16GB RAM stops Chrome, Excel, and Zoom from freezing together.',
      '- A quick fan clean and fresh thermal paste stops thermal throttling.',
      '',
      'Sometimes the smartest IT upgrade costs a fraction of a new laptop.',
      '',
      'Are you team "upgrade" or team "buy new"?',
    ].join('\n'),
  },
  {
    id: 'LI-08',
    category: 'ACCESSORIES',
    body: [
      'A KSh 1,200 generic laptop charger can destroy a KSh 80,000 motherboard.',
      '',
      'We see it every week at our Bazaar Plaza counter.',
      '',
      'Unregulated voltage spikes cook the laptop charging IC — and the repair costs 4x what an original adapter would have cost.',
      '',
      '3 simple rules for chargers and power banks:',
      '',
      '- Match the exact voltage and wattage printed on your laptop or phone spec sheet.',
      '- Avoid unbranded "fast chargers" that get hot to the touch within 10 minutes.',
      '- Stick to verified original adapters or reputable brands with built-in surge protection.',
      '',
      'Never save KSh 1,000 on the one thing plugged directly into your wall socket.',
      '',
      'Have you ever had a cheap charger fry a device?',
    ].join('\n'),
  },
  {
    id: 'LI-09',
    category: 'LIPA_POLE_POLE',
    body: [
      '"Can I open the sealed box and test the phone before I pay?"',
      '',
      'We get asked this almost every day — and here is the honest answer.',
      '',
      'On a brand-new sealed phone, once the factory seal is broken, it is no longer sealed for the next buyer.',
      '',
      'Here is how a trustworthy Nairobi shop handles it:',
      '',
      '1. You inspect the sealed box physically at the counter first.',
      '2. You verify the serial number / IMEI on the box online before paying.',
      '3. Once confirmed and paid, you unbox and set up the phone right at the counter with our team.',
      '',
      '(Only Ex-UK / pre-owned items are tested open before payment.)',
      '',
      'Transparency protects both the buyer and the shop.',
      '',
      'What gives you the most confidence when buying a phone in Nairobi?',
    ].join('\n'),
  },
  {
    id: 'LI-10',
    category: 'ACCESSORIES',
    body: [
      'The cheapest printer in the shop is almost always the most expensive one to own.',
      '',
      'Many Nairobi offices buy a KSh 8,000 cartridge printer, then spend KSh 4,500 every two weeks on tiny ink cartridges.',
      '',
      'If your office prints more than 50 pages a week:',
      '',
      '- Choose an EcoTank / InkTank printer (refillable ink bottles print thousands of pages for pennies).',
      '- Or choose a monochrome laser printer for sharp, fast text documents and invoices.',
      '- Always check the cost and local availability of replacement ink or toner in Nairobi before buying the printer.',
      '',
      'Look at the 12-month cost of ink, not the day-one price of the box.',
      '',
      'What printer has given your office the least headaches?',
    ].join('\n'),
  },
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
