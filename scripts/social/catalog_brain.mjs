import fs from 'fs';
import path from 'path';
import { shopify } from '../apple_shared.mjs';

const STATE_DIR = path.resolve('social_ops/state');
const INBOX_VIDEOS = path.resolve('social_ops/inbox/videos');
const INBOX_PHOTOS = path.resolve('social_ops/inbox/photos');
const FAILED_DIR = path.resolve('social_ops/queue/failed');
const LOGS_DIR = path.resolve('social_ops/logs');

for (const d of [STATE_DIR, INBOX_VIDEOS, INBOX_PHOTOS, FAILED_DIR, LOGS_DIR]) {
  fs.mkdirSync(d, { recursive: true });
}

const STATE_FILE = path.join(STATE_DIR, 'catalog_state.json');

// Strict Model-Year & Stale-Product Filter
// Excludes pre-2024 models, while keeping Ex-UK/refurbished laptops, iPhones, Samsung devices, and monitors exempt
function isFreshOrExempt(p) {
  const text = `${p.title} ${p.handle} ${p.productType || ''} ${(p.tags || []).join(' ')}`.toLowerCase();
  const isExUkLaptop = /ex-uk|ex uk|refurbished/i.test(text) && /laptop|thinkpad|elitebook|probook|latitude|macbook/i.test(text);
  const isExemptBrand = /\b(iphone|samsung|galaxy|monitor)\b/i.test(text);

  // Reject explicit pre-2024 years unless exempt
  const years = [...text.matchAll(/\b(201[5-9]|202[0-3])\b/g)].map(m => Number(m[1]));
  if (years.length && !isExUkLaptop && !isExemptBrand) return { ok: false, reason: `old_year:${years[0]}` };

  // Reject known legacy pre-2024 models (phones, consoles, older watches/iPads) unless exempt
  if (/\b(camon\s*(1[0-9]|20)|spark\s*(6|7|8|9|10)|hot\s*(1[0-2]|20|30)|redmi\s*(9|10|11|12)|infinix\s*note\s*(1[0-2]|30)|oppo\s*a(1[5-7]|5[3-7]|7[4-8])|poco\s*m3|pixel\s*[345]a?|ps4|playstation\s*4|xbox\s*one|ipad\s*[678]\b|watch\s*4\b|bdv-|dav-tz)\b/i.test(text)) {
    return { ok: false, reason: 'legacy_pre2024_model' };
  }

  // Reject ChatGPT / AI-named or placeholder images
  if (/chatgpt|dalle|midjourney|placeholder/i.test(p.featuredImage?.url || '')) {
    return { ok: false, reason: 'bad_image_filename' };
  }

  return { ok: true, isExUkLaptop };
}

function decodeEntities(s) {
  return String(s)
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

// Deterministic Spec Extractor: parses ONLY the FIRST <table> (Specs Table) from live Shopify HTML
function extractVerifiedSpecs(html = '') {
  const firstTable = html.match(/<table[\s\S]*?<\/table>/i)?.[0] || '';
  if (!firstTable) return [];
  const specs = [];
  const rowRe = /<tr[^>]*>\s*<th[^>]*>([\s\S]*?)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>\s*<\/tr>/gi;
  let m;
  while ((m = rowRe.exec(firstTable)) !== null && specs.length < 6) {
    const k = decodeEntities(m[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
    const v = decodeEntities(m[2].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
    if (!k || !v) continue;
    if (/warranty|price|model|sku|box|package|feature|pros|cons/i.test(k)) continue;
    if (v.length > 52) continue;
    specs.push([k.slice(0, 22), v]);
  }
  return specs;
}

// Deterministic LPP Extractor: parses ONLY <table class="zt-lpp"> (Deposit + Today / Total Upfront only)
// Never invents weekly/monthly installments.
function extractLppTable(html = '') {
  const lppTable = html.match(/<table[^>]*class=["'][^"']*\bzt-lpp\b[^"']*["'][^>]*>[\s\S]*?<\/table>/i)?.[0] || '';
  if (!lppTable) return { hasTable: false, rows: [], summary: null };

  const headerCells = [];
  const theadMatch = lppTable.match(/<thead[\s\S]*?<\/thead>/i)?.[0] || lppTable.match(/<tr[^>]*>[\s\S]*?<\/tr>/i)?.[0] || '';
  const thRe = /<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi;
  let hm;
  while ((hm = thRe.exec(theadMatch)) !== null) {
    headerCells.push(decodeEntities(hm[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim().toLowerCase());
  }

  let depositIdx = headerCells.findIndex(h => /deposit/i.test(h));
  let todayIdx = headerCells.findIndex(h => /today|total\s*upfront|upfront/i.test(h));
  if (depositIdx < 0) depositIdx = 0;
  if (todayIdx < 0) todayIdx = headerCells.length > 1 ? 1 : -1;

  const rows = [];
  const trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let trm;
  let rowIndex = 0;
  while ((trm = trRe.exec(lppTable)) !== null) {
    const rowHtml = trm[1];
    if (rowIndex === 0 && /<th\b/i.test(rowHtml)) {
      rowIndex++;
      continue;
    }
    rowIndex++;
    const cells = [];
    const tdRe = /<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi;
    let tdm;
    while ((tdm = tdRe.exec(rowHtml)) !== null) {
      cells.push(decodeEntities(tdm[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim());
    }
    const deposit = cells[depositIdx] || '';
    const today = todayIdx >= 0 ? (cells[todayIdx] || '') : '';
    if (deposit && today) {
      rows.push({ deposit, today });
    }
  }

  if (!rows.length) return { hasTable: true, rows: [], summary: null };
  const first = rows[0];
  const last = rows[rows.length - 1];
  const summary = rows.length === 1
    ? `Lipa Pole Pole: Deposit ${first.deposit} (Today: ${first.today}).`
    : `Lipa Pole Pole: Deposit ${first.deposit} (Today: ${first.today}) up to ${last.deposit} (Today: ${last.today}).`;

  return { hasTable: true, rows, summary };
}

function classifyTier(p, price) {
  const text = `${p.title} ${p.productType || ''} ${(p.tags || []).join(' ')}`.toLowerCase();
  if (price < 2500) return 'TIER_4_BUNDLED';

  const isSeasonalLaunch = /\b(camon 50|a26|a36|a56|s25|s26|iphone 16|iphone 17|ecoflow|powerjet|starlink)\b/i.test(text);
  if (isSeasonalLaunch && price >= 6000) return 'TIER_3_LAUNCH';

  const isTier1 =
    price >= 15000 &&
    /\b(phone|smartphone|iphone|samsung|tecno|infinix|redmi|oppo|vivo|oneplus|laptop|macbook|tv|smart tv|monitor|printer|projector|ecoflow|partybox|soundbar|speaker|playstation|ps5)\b/i.test(text);
  if (isTier1) return 'TIER_1_HERO';

  const isTier2 =
    price >= 2500 &&
    /\b(oraimo|power bank|powerbank|charger|router|switch|ups|battery|earbuds|headset|jbl|sony|webcam|keyboard|mouse|ssd|hard drive|flash|extension|surge)\b/i.test(text);
  if (isTier2) return 'TIER_2_STAPLE';

  return price >= 15000 ? 'TIER_1_HERO' : 'TIER_2_STAPLE';
}

async function main() {
  const prev = fs.existsSync(STATE_FILE) ? JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) : { products: {} };
  const prevMap = prev.products || {};

  let cursor = null;
  let hasNext = true;
  let scanned = 0;
  let excluded = 0;
  const products = {};
  const counts = { TIER_1_HERO: 0, TIER_2_STAPLE: 0, TIER_3_LAUNCH: 0, TIER_4_BUNDLED: 0 };

  while (hasNext) {
    const q = `query($cursor: String) {
      products(first: 100, after: $cursor, query: "status:active") {
        pageInfo { hasNextPage endCursor }
        nodes {
          id handle title vendor productType tags createdAt updatedAt descriptionHtml
          variants(first: 1) { nodes { price sku } }
          featuredImage { url width height }
        }
      }
    }`;
    const r = await shopify.throttledGraphql(q, { cursor });
    for (const p of r.products.nodes) {
      scanned++;
      const price = Math.round(Number(p.variants.nodes[0]?.price || 0));
      const img = p.featuredImage;
      if (!img?.url || Math.max(img.width || 0, img.height || 0) < 600 || price <= 0) {
        excluded++;
        continue;
      }

      const fresh = isFreshOrExempt(p);
      if (!fresh.ok) {
        excluded++;
        continue;
      }

      const tier = classifyTier(p, price);
      const verifiedSpecs = extractVerifiedSpecs(p.descriptionHtml || '');
      const lpp = extractLppTable(p.descriptionHtml || '');
      const existing = prevMap[p.handle] || {};

      products[p.handle] = {
        id: p.id,
        handle: p.handle,
        title: p.title,
        vendor: p.vendor,
        productType: p.productType,
        tags: p.tags || [],
        price,
        sku: p.variants.nodes[0]?.sku || '',
        imageUrl: img.url,
        imageW: img.width,
        imageH: img.height,
        tier,
        createdAt: p.createdAt,
        isExUkLaptop: fresh.isExUkLaptop,
        verifiedSpecs,
        verifiedSpecCount: verifiedSpecs.length,
        lpp,
        last_solo_posted_at: existing.last_solo_posted_at || null,
        last_carousel_posted_at: existing.last_carousel_posted_at || null,
      };
      counts[tier]++;
    }
    hasNext = r.products.pageInfo.hasNextPage;
    cursor = r.products.pageInfo.endCursor;
  }

  const out = {
    updatedAt: new Date().toISOString(),
    scanned,
    excluded,
    eligible: Object.keys(products).length,
    counts,
    products,
  };
  fs.writeFileSync(STATE_FILE, JSON.stringify(out, null, 2));

  const withSpecs = Object.values(products).filter(p => p.verifiedSpecCount >= 3).length;
  const withLppTable = Object.values(products).filter(p => p.lpp?.hasTable && p.lpp.rows.length > 0).length;
  console.log(`Catalog Brain synced (READ-ONLY): scanned=${scanned} | eligible=${out.eligible} | excluded=${excluded}`);
  console.log('Tier counts:', counts);
  console.log(`Products with >=3 verified HTML specs: ${withSpecs} | with zt-lpp table: ${withLppTable}`);
  console.log('Saved:', STATE_FILE);
}

main().catch(e => { console.error(e); process.exit(1); });
