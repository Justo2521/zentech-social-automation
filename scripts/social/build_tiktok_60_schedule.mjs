import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { shopify } from '../apple_shared.mjs';

const ONLINE_STORE_PUB = 'gid://shopify/Publication/263014285611';
const OUT_PATH = path.resolve('social_ops/tiktok_60_schedule.json');

const COLLECTIONS = [
  { handle: 'iphones', cat: 'iphone' },
  { handle: 'smartphones', cat: 'smartphone' },
  { handle: 'laptops', cat: 'laptop' },
  { handle: 'smart-tvs', cat: 'tv' },
  { handle: 'bluetooth-speakers', cat: 'audio' },
  { handle: 'best-headphones-kenya', cat: 'audio' },
];

const THEMES = ['obsidian', 'editorialLight', 'cobalt', 'charcoalMint'];

function isExUk(p) {
  return /\bex[-\s]?uk\b|\brenewed\b/i.test(p.title || '') || (p.tags || []).some((t) => /ex[-\s]?uk|renewed/i.test(t));
}

function isLpp(p) {
  return (p.tags || []).some((t) => /lipa[-\s]?pole[-\s]?pole|lipa[-\s]?mdogo/i.test(t)) || /class=["'][^"']*zt-lpp/i.test(p.descriptionHtml || '');
}

function hasLppTable(p) {
  return /<table[^>]*zt-lpp/i.test(p.descriptionHtml || '');
}

function shortName(t = '') {
  return String(t)
    .split(/\s+[–—|]\s+|\s+-\s+/)[0]
    .replace(/\bprice in kenya\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isAccessory(t = '') {
  return /\b(case|cover|charger|cable|adapter|protector|screen guard|tempered|strap|pouch|stand|holder|battery replacement)\b/i.test(t);
}

async function fetchCollectionProducts(collectionHandle, cat) {
  const res = await shopify.throttledGraphql(
    `query($h: String!, $pub: ID!) {
      collectionByHandle(handle: $h) {
        products(first: 60, sortKey: BEST_SELLING) {
          edges {
            node {
              handle title status vendor tags descriptionHtml
              publishedOnPublication(publicationId: $pub)
              featuredImage { url }
              variants(first: 5) { edges { node { title price availableForSale } } }
            }
          }
        }
      }
    }`,
    { h: collectionHandle, pub: ONLINE_STORE_PUB }
  );
  const edges = res?.collectionByHandle?.products?.edges || [];
  const out = [];
  for (const e of edges) {
    const p = e.node;
    if (!p || p.status !== 'ACTIVE' || !p.publishedOnPublication || !p.featuredImage?.url) continue;
    if (isAccessory(p.title)) continue;
    const v = p.variants?.edges?.map((x) => x.node).find((x) => x.availableForSale && Number(x.price) >= 5000);
    if (!v) continue;
    out.push({
      handle: p.handle,
      title: p.title,
      short: shortName(p.title),
      cat,
      vendor: p.vendor || '',
      price: Math.round(Number(v.price)),
      variantTitle: v.title,
      tags: p.tags || [],
      exUk: isExUk(p),
      lpp: isLpp(p),
      hasLppTable: hasLppTable(p),
      imageUrl: p.featuredImage.url,
    });
  }
  return out;
}

const CHECKLIST_TOPICS = [
  {
    key: 'exuk-iphone-5pt',
    kicker: 'EX-UK IPHONE CHECKLIST NAIROBI',
    hook: 'Buying an Ex-UK iPhone in Nairobi? Check These 4 Things First',
    sub: 'Save this before sending M-Pesa on Moi Avenue.',
    cards: [
      { num: '01', title: 'True Tone & Original Display', body: 'Open Control Center brightness slider — missing True Tone often flags a swapped screen.' },
      { num: '02', title: 'Parts & Service History', body: 'Settings -> General -> About must show zero Unknown Part alerts on display or camera.' },
      { num: '03', title: 'Face ID & Camera 0.5x/3x', body: 'Register your own Face ID and test ultrawide + telephoto zoom live at our counter.' },
      { num: '04', title: 'Zero MDM & Clean iCloud', body: 'Confirm Settings shows Sign in to your iPhone and zero Remote Management profiles.' },
    ],
    catFilter: 'iphone',
    hashtags: '#iPhoneKenya #ExUKiPhoneNairobi #NairobiTech #MoiAvenue #PhonesInKenya',
  },
  {
    key: 'moi-avenue-brokers',
    kicker: 'MOI AVENUE PHONE SHOPPING GUIDE',
    hook: 'Stop Getting Hijacked by Moi Avenue Street Brokers',
    sub: '4 rules for buying safely around The Bazaar Plaza.',
    cards: [
      { num: '01', title: 'Walk Straight to the Suite', body: 'Never follow street touts claiming a shop moved — take the lift straight to 10th Flr Suite 1038.' },
      { num: '02', title: 'Verify Live Website Price', body: 'Cross-check zentechelectronics.com before paying so nobody adds a broker commission.' },
      { num: '03', title: 'Test Before M-Pesa Leaves', body: 'Sealed boxes: verify IMEI first. Ex-UK units: test SIM, Wi-Fi, cameras & speakers at the counter.' },
      { num: '04', title: 'Official Receipt & Serial', body: 'Always leave with a stamped receipt matching your exact device IMEI or serial number.' },
    ],
    catFilter: 'smartphone',
    hashtags: '#MoiAvenue #NairobiCBD #PhonesInKenya #BazaarPlaza #NairobiTech',
  },
  {
    key: 'esim-vs-physical-ke',
    kicker: 'ESIM VS PHYSICAL SIM KENYA',
    hook: 'eSIM iPhone in Kenya: Scam or Actually Easier?',
    sub: 'What Safaricom & Airtel buyers need to know before buying.',
    cards: [
      { num: '01', title: 'Safaricom & Airtel Both Work', body: 'Both networks issue official eSIM QR profiles at their shops with your National ID.' },
      { num: '02', title: 'Why eSIM iPhones Cost Less', body: 'US-spec eSIM models often cost KSh 5K–10K less than dual-SIM versions with identical hardware.' },
      { num: '03', title: 'Extra Theft Protection', body: 'A thief cannot eject an eSIM card — Find My iPhone stays reachable longer on mobile data.' },
      { num: '04', title: 'When to Pick Physical SIM', body: 'If you swap SIM cards weekly between phones, pick a Physical SIM iPhone or Samsung.' },
    ],
    catFilter: 'iphone',
    hashtags: '#eSIMKenya #Safaricom #iPhoneKenya #NairobiTech #PhonesInKenya',
  },
  {
    key: 'lpp-docs-nairobi',
    kicker: 'LIPA POLE POLE NAIROBI GUIDE',
    hook: 'What You Actually Need for Lipa Pole Pole in Nairobi',
    sub: 'Zero surprises before walking into Suite 1038.',
    cards: [
      { num: '01', title: 'Original National ID', body: 'Bring your physical Kenyan National ID for instant partner verification at our counter.' },
      { num: '02', title: 'Active M-Pesa Line', body: 'Your Safaricom line must be registered in your own ID name with active M-Pesa history.' },
      { num: '03', title: 'Upfront Deposit Ready', body: 'Have your chosen upfront Deposit + Today total ready via M-Pesa (no hidden broker fees).' },
      { num: '04', title: 'Qualifying Smartphone Models', body: 'Lipa Pole Pole applies to stocked qualifying smartphones — ask our desk for your exact model.' },
    ],
    catFilter: 'smartphone',
    hashtags: '#LipaPolePole #LipaMdogoMdogo #NairobiPhones #SamsungKenya #iPhoneKenya',
  },
  {
    key: 'battery-health-myth',
    kicker: 'IPHONE BATTERY HEALTH MYTH',
    hook: 'Why a "100% Battery" Ex-UK iPhone Can Be a Red Flag',
    sub: 'Read this before chasing the highest percentage.',
    cards: [
      { num: '01', title: 'Boosted BMS Chips Exist', body: 'Some shady stalls reprogram old batteries to display 100% while draining in 3 hours.' },
      { num: '02', title: 'Honest 85%–92% Original Wins', body: 'An untouched Apple factory cell at 87% outlasts a cheap aftermarket 100% replacement.' },
      { num: '03', title: 'Check Cycle Count & Heat', body: 'Test 5 minutes of 4K video recording at our counter — bad cells overheat and drop fast.' },
      { num: '04', title: 'Use a Real 20W USB-C Brick', body: 'Cheap KSh 300 chargers destroy charging ICs; pair your iPhone with a proper PD adapter.' },
    ],
    catFilter: 'iphone',
    hashtags: '#iPhoneBattery #ExUKiPhone #NairobiTech #PhonesInKenya #iPhoneTips',
  },
  {
    key: 'sealed-box-imei',
    kicker: 'SEALED PHONE IMEI CHECK KENYA',
    hook: 'How to Spot a Re-Sealed Phone Box in 60 Seconds',
    sub: '4 checks you run at our counter before paying.',
    cards: [
      { num: '01', title: 'Factory Pull-Tabs Not Shrink Wrap', body: 'Modern iPhones and Samsung Galaxy boxes use paper tear-strips, never loose plastic shrink wrap.' },
      { num: '02', title: 'Match Box IMEI to Phone IMEI', body: 'Dial *#06# right after opening and confirm the IMEI matches the box sticker digit for digit.' },
      { num: '03', title: 'Official Warranty Portal Check', body: 'Verify serial activation status on Apple Check Coverage or Samsung warranty lookup.' },
      { num: '04', title: 'Zero Pre-Installed Apps', body: 'A genuine sealed phone boots straight to the Hello / Welcome setup screen.' },
    ],
    catFilter: 'smartphone',
    hashtags: '#SamsungKenya #iPhoneKenya #PhonesInKenya #NairobiCBD #TechTipsKE',
  },
  {
    key: 'trade-in-prep-nairobi',
    kicker: 'NAIROBI PHONE TRADE-IN GUIDE',
    hook: 'Get Maximum Value on Your iPhone or Samsung Trade-In',
    sub: '4 quick steps before walking into Bazaar Plaza Suite 1038.',
    cards: [
      { num: '01', title: 'iPhone & Samsung Only', body: 'Zentech Trade-In accepts qualifying working iPhone and Samsung smartphones for counter valuation.' },
      { num: '02', title: 'Back Up & Know Your Password', body: 'Back up WhatsApp & photos first — Find My iPhone / Google FRP must be signed out cleanly.' },
      { num: '03', title: 'Clean Condition Boosts Quote', body: 'Intact screen, working Face ID/fingerprint, and original cameras give you the highest top-up value.' },
      { num: '04', title: 'Physical Valuation at Suite 1038', body: 'Final trade-in value is confirmed on the spot after a 5-minute physical check at our counter.' },
    ],
    catFilter: 'iphone',
    hashtags: '#TradeInNairobi #iPhoneTradeIn #SamsungTradeIn #NairobiTech #BazaarPlaza',
  },
  {
    key: 'laptop-buying-nairobi',
    kicker: 'LAPTOP BUYING CHECKLIST KENYA',
    hook: '4 Specs to Check Before Buying Any Laptop in Nairobi',
    sub: 'Avoid slow machines that lag on Chrome and Excel.',
    cards: [
      { num: '01', title: 'NVMe SSD Over Old HDD', body: 'Never buy a spinning hard drive in 2026 — an NVMe SSD boots Windows in under 12 seconds.' },
      { num: '02', title: '16GB RAM for Heavy Work', body: '8GB handles browsing and docs; 16GB RAM is the real sweet spot for coding, design & tabs.' },
      { num: '03', title: 'Check Battery Cycle & Charger', body: 'Test the original charger wattage and check battery wear report before leaving the counter.' },
      { num: '04', title: 'IPS / Retina Screen Test', body: 'Inspect white and black backgrounds for dead pixels, pressure spots, and hinge tightness.' },
    ],
    catFilter: 'laptop',
    hashtags: '#LaptopsInKenya #NairobiTech #CampusLaptopsKE #MacBookKenya #BazaarPlaza',
  },
  {
    key: 'smart-tv-nairobi',
    kicker: 'SMART TV BUYING GUIDE KENYA',
    hook: 'Buying a Smart TV in Nairobi? Don’t Miss These 4 Checks',
    sub: 'Protect your screen from KPLC power surges and bad panels.',
    cards: [
      { num: '01', title: 'Google TV / WebOS vs Generic', body: 'Official Google TV, Tizen, or WebOS gives smooth Netflix, YouTube & Showmax updates.' },
      { num: '02', title: 'Match Size to Room Distance', body: '43" fits bedrooms; 50"–55" is the sweet spot for standard Nairobi living rooms; 65"+ for wide lounges.' },
      { num: '03', title: 'Always Add a TV Guard', body: 'KPLC voltage spikes kill power boards — a simple surge protector saves a KSh 50K+ TV.' },
      { num: '04', title: 'Test Dead Pixels & HDMI Ports', body: 'Confirm crisp panel uniformity, Wi-Fi pairing, and remote response before sealing for delivery.' },
    ],
    catFilter: 'tv',
    hashtags: '#SmartTVKenya #TVPricesInKenya #NairobiHomes #HomeSetupKE #ZentechKenya',
  },
  {
    key: 'jbl-original-check',
    kicker: 'ORIGINAL JBL SPEAKER CHECK KE',
    hook: 'How to Tell Original JBL from Fake River Road Copies',
    sub: '4 instant checks before you pay for bass.',
    cards: [
      { num: '01', title: 'JBL Portable App Pairing', body: 'Genuine JBL Charge, Flip & Xtreme speakers pair instantly inside the official JBL Portable app.' },
      { num: '02', title: 'Weight & Passive Radiators', body: 'Real JBL units feel dense with firm rubber side radiators that flex cleanly on deep bass.' },
      { num: '03', title: 'Clean USB-C Port & Serial', body: 'Look for crisp laser-etched serial numbers and zero sloppy glue around the waterproof flap.' },
      { num: '04', title: 'Test at Low & High Volume', body: 'Fakes distort harshly above 70% volume — test clear vocals and bass at Suite 1038.' },
    ],
    catFilter: 'audio',
    hashtags: '#JBLKenya #BluetoothSpeakersKE #NairobiAudio #JBLPartyBox #ZentechKenya',
  },
  {
    key: 'storage-128-vs-256',
    kicker: '128GB VS 256GB PHONE GUIDE',
    hook: 'Is 128GB Enough in 2026 — Or Will You Regret Not Getting 256GB?',
    sub: 'Save this before picking your next iPhone or Samsung.',
    cards: [
      { num: '01', title: 'WhatsApp Media Eats 20GB+', body: 'Kenyan WhatsApp groups, voice notes, and HD videos quietly fill 20–35GB in year one.' },
      { num: '02', title: '4K60 Video & ProRAW', body: 'If you shoot TikToks, Reels, or 48MP photos weekly, 128GB fills up fast — pick 256GB.' },
      { num: '03', title: 'When 128GB Makes Sense', body: 'Light photo users who stream music and use cloud backup save KSh 6K–10K with 128GB.' },
      { num: '04', title: 'Higher Resale & Trade-In Value', body: '256GB Pro iPhones and Samsung Ultras hold noticeably stronger trade-in value in Nairobi.' },
    ],
    catFilter: 'iphone',
    hashtags: '#iPhoneKenya #SamsungKenya #PhonesInKenya #NairobiTech #TechTipsKE',
  },
  {
    key: '5g-kenya-reality',
    kicker: '5G PHONES IN KENYA REALITY',
    hook: 'Do You Really Need a 5G Phone in Nairobi Right Now?',
    sub: 'Honest 4G vs 5G breakdown before you spend.',
    cards: [
      { num: '01', title: 'Strong in CBD & Major Estates', body: 'Safaricom & Airtel 5G cover Nairobi CBD, Westlands, Kilimani, Karen & major Kenyan towns.' },
      { num: '02', title: '5G Usually Means Faster Chip', body: 'Beyond network speed, 5G versions (like Galaxy A17 5G / A56 5G) often pack faster processors.' },
      { num: '03', title: 'Battery Tip: Auto 5G Mode', body: 'Switch to 5G Auto in settings so your phone drops to 4G in weak signal areas to save battery.' },
      { num: '04', title: 'Under KSh 20K? 4G Still Wins', body: 'On strict sub-20K budgets, prioritize a better screen and RAM over forcing a weak 5G chip.' },
    ],
    catFilter: 'smartphone',
    hashtags: '#5GKenya #Safaricom5G #PhonesInKenya #NairobiTech #SamsungKenya',
  },
];

async function main() {
  const byHandle = new Map();
  for (const col of COLLECTIONS) {
    const items = await fetchCollectionProducts(col.handle, col.cat);
    for (const item of items) {
      if (!byHandle.has(item.handle)) byHandle.set(item.handle, item);
    }
  }
  const all = [...byHandle.values()];
  const iphones = all.filter((p) => p.cat === 'iphone').sort((a, b) => a.price - b.price);
  const samsungs = all.filter((p) => /samsung/i.test(p.title) && p.cat !== 'tv').sort((a, b) => a.price - b.price);
  const lppPhones = all.filter((p) => (p.cat === 'iphone' || p.cat === 'smartphone') && p.lpp).sort((a, b) => (b.hasLppTable ? 1 : 0) - (a.hasLppTable ? 1 : 0) || a.price - b.price);
  const smartphones = all.filter((p) => p.cat === 'smartphone' || p.cat === 'iphone').sort((a, b) => a.price - b.price);
  const laptops = all.filter((p) => p.cat === 'laptop').sort((a, b) => a.price - b.price);
  const tvs = all.filter((p) => p.cat === 'tv').sort((a, b) => a.price - b.price);
  const audio = all.filter((p) => p.cat === 'audio').sort((a, b) => a.price - b.price);

  console.log(`Live pool: total=${all.length} | iphones=${iphones.length} | samsungs=${samsungs.length} | lpp=${lppPhones.length} (withTable=${lppPhones.filter((x) => x.hasLppTable).length}) | laptops=${laptops.length} | tvs=${tvs.length} | audio=${audio.length}`);

  // 1. Build 14 Same-Budget Street Battle pairs (±25% price, prefer iPhone vs Samsung or Ex-UK vs Sealed)
  const battles = [];
  const usedPairs = new Set();
  const addPair = (a, b, label) => {
    if (!a || !b || a.handle === b.handle) return false;
    const key = [a.handle, b.handle].sort().join('||');
    if (usedPairs.has(key)) return false;
    const ratio = Math.max(a.price, b.price) / Math.min(a.price, b.price);
    if (ratio > 1.28) return false;
    usedPairs.add(key);
    battles.push({ handleA: a.handle, handleB: b.handle, label, approxK: Math.round((a.price + b.price) / 2000) });
    return true;
  };

  // Cross-brand iPhone vs Samsung same-budget battles first!
  for (const ip of iphones) {
    if (battles.length >= 6) break;
    const match = samsungs.find((s) => Math.max(s.price, ip.price) / Math.min(s.price, ip.price) <= 1.22 && !usedPairs.has([ip.handle, s.handle].sort().join('||')));
    if (match) addPair(ip, match, 'iPhone vs Samsung');
  }
  // Same-brand iPhone battles
  for (let i = 0; i < iphones.length - 1 && battles.length < 10; i++) {
    addPair(iphones[i], iphones[i + 1], 'iPhone Face-Off');
  }
  // Samsung & Smartphone battles
  for (let i = 0; i < samsungs.length - 1 && battles.length < 13; i++) {
    addPair(samsungs[i], samsungs[i + 1], 'Samsung Face-Off');
  }
  // Laptop / Audio battle
  if (laptops.length >= 2) addPair(laptops[0], laptops[1], 'Laptop Face-Off');
  while (battles.length < 14) {
    for (let i = 0; i < smartphones.length - 1 && battles.length < 14; i++) {
      addPair(smartphones[i], smartphones[i + 1], 'Smartphone Face-Off');
    }
    break;
  }

  // 2. Build 12 Budget Tier Drops (3 real in-stock models each)
  const tierDefs = [
    { label: '3 Smartphones Under KSh 20,000', min: 8000, max: 20000, pool: smartphones, tag: '#BudgetPhonesKenya #PhonesUnder20K' },
    { label: '3 Smartphones Under KSh 35,000', min: 20001, max: 35000, pool: smartphones, tag: '#PhonesUnder35K #SamsungKenya' },
    { label: '3 iPhones Under KSh 55,000', min: 25000, max: 55000, pool: iphones, tag: '#iPhoneKenya #ExUKiPhone' },
    { label: '3 Phones Between KSh 55K & 80K', min: 55000, max: 80000, pool: smartphones, tag: '#iPhone15Kenya #SamsungS24FE' },
    { label: '3 Flagship Phones Over KSh 80,000', min: 80000, max: 350000, pool: smartphones, tag: '#iPhone16ProMax #GalaxyS25Ultra' },
    { label: '3 Samsung Phones Worth Buying Now', min: 15000, max: 90000, pool: samsungs, tag: '#SamsungKenya #GalaxyA56' },
    { label: '3 Pro iPhones In Stock Today', min: 50000, max: 250000, pool: iphones.filter((p) => /pro/i.test(p.title)), tag: '#iPhoneProKenya #NairobiTech' },
    { label: '3 Laptops Ready for Campus & Work', min: 15000, max: 180000, pool: laptops, tag: '#LaptopsInKenya #NairobiTech' },
    { label: '3 Smart TVs for Nairobi Living Rooms', min: 15000, max: 200000, pool: tvs, tag: '#SmartTVKenya #TVPricesInKenya' },
    { label: '3 Speakers & Headphones In Stock', min: 5000, max: 120000, pool: audio, tag: '#JBLKenya #AudioKenya' },
    { label: '3 Lipa Pole Pole Phones In Stock', min: 12000, max: 120000, pool: lppPhones, tag: '#LipaPolePole #NairobiPhones' },
    { label: '3 Ex-UK iPhones Ready to Counter-Test', min: 28000, max: 120000, pool: iphones.filter((p) => p.exUk), tag: '#ExUKiPhone #iPhoneNairobi' },
  ];

  const tierDrops = tierDefs.map((td, idx) => {
    let cands = td.pool.filter((p) => p.price >= td.min && p.price <= td.max);
    if (cands.length < 3) cands = td.pool;
    // Spread across the range (low, mid, high)
    const picked = [];
    if (cands.length >= 3) {
      picked.push(cands[0], cands[Math.floor(cands.length / 2)], cands[cands.length - 1]);
    } else {
      picked.push(...cands);
    }
    const uniq = [...new Map(picked.map((x) => [x.handle, x])).values()];
    return {
      key: `tier-${idx + 1}`,
      label: td.label,
      handles: uniq.map((x) => x.handle),
      hashtags: `${td.tag} #PhonesInKenya #NairobiTech #ZentechKenya`,
    };
  });

  // 3. Build 10 Lipa Pole Pole Reality Breakdowns (prefer products with real <table class="zt-lpp">)
  const lppItems = lppPhones.slice(0, 10).map((p) => ({
    handle: p.handle,
    short: p.short,
    hasLppTable: p.hasLppTable,
  }));

  // 4. Build 12 Single Hero Search Deep-Dives (mix of iPhone, Samsung, Laptop, TV, Audio)
  const heroPool = [
    ...iphones.slice(-4),
    ...samsungs.slice(-3),
    ...laptops.slice(0, 2),
    ...tvs.slice(0, 2),
    ...audio.slice(0, 2),
  ];
  const heroItems = [...new Map(heroPool.map((x) => [x.handle, x])).values()].slice(0, 12).map((p) => ({
    handle: p.handle,
    short: p.short,
    cat: p.cat,
  }));

  // 5. Build 12 Checklists paired with 2 real live picks from matching category
  const checklists = CHECKLIST_TOPICS.map((c) => {
    const pool =
      c.catFilter === 'iphone' ? iphones :
      c.catFilter === 'laptop' ? laptops :
      c.catFilter === 'tv' ? tvs :
      c.catFilter === 'audio' ? audio :
      smartphones;
    const pickA = pool[Math.floor(pool.length / 3)] || smartphones[0];
    const pickB = pool[Math.floor((pool.length * 2) / 3)] || smartphones[1];
    return {
      ...c,
      pickHandles: [...new Set([pickA?.handle, pickB?.handle].filter(Boolean))],
    };
  });

  // Interleave across 30 days × 2 slots/day = 60 carousels
  // Pattern rotates formats so NO two consecutive slots ever share format or theme!
  const formatPlan = [];
  const queues = {
    battle: [...battles],
    checklist: [...checklists],
    tier_drop: [...tierDrops],
    lpp_reality: [...lppItems],
    hero_search: [...heroItems],
  };
  const order = ['battle', 'checklist', 'tier_drop', 'lpp_reality', 'hero_search'];
  let orderIdx = 0;
  while (formatPlan.length < 60) {
    let added = false;
    for (let tries = 0; tries < order.length; tries++) {
      const fmt = order[(orderIdx + tries) % order.length];
      if (queues[fmt].length > 0 && formatPlan[formatPlan.length - 1]?.format !== fmt) {
        formatPlan.push({ format: fmt, payload: queues[fmt].shift() });
        orderIdx = (orderIdx + tries + 1) % order.length;
        added = true;
        break;
      }
    }
    if (!added) {
      const fallbackFmt = order.find((f) => queues[f].length > 0);
      if (!fallbackFmt) break;
      formatPlan.push({ format: fallbackFmt, payload: queues[fallbackFmt].shift() });
    }
  }

  const items = formatPlan.map((entry, idx) => {
    const day = Math.floor(idx / 2) + 1;
    const slot = idx % 2 === 0 ? 'slot1' : 'slot2';
    const eat = slot === 'slot1' ? '12:30 EAT' : '19:30 EAT';
    const theme = THEMES[idx % THEMES.length];
    return {
      id: `tt-d${String(day).padStart(2, '0')}-${slot === 'slot1' ? 's1' : 's2'}`,
      day,
      slot,
      eat,
      format: entry.format,
      theme,
      ...entry.payload,
    };
  });

  const out = {
    generatedAt: new Date().toISOString(),
    totalCarousels: items.length,
    cadence: '2/day (12:30 EAT & 19:30 EAT) — 30 days autonomous via Buffer automatic',
    formatCounts: items.reduce((acc, x) => {
      acc[x.format] = (acc[x.format] || 0) + 1;
      return acc;
    }, {}),
    items,
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(out, null, 2));
  console.log('Saved 60-carousel schedule:', OUT_PATH);
  console.log('Format breakdown:', out.formatCounts);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
