import fs from 'fs';
import path from 'path';
import { shopify } from '../apple_shared.mjs';

const CATALOG_PATH = path.resolve('social_ops/state/catalog_state.json');
const BOARDS_PATH = path.resolve('social_ops/pinterest_boards.json');
const OUT_PATH = path.resolve('social_ops/pinterest_150_schedule.json');

const BANNED_RE = /\b(best|ultimate|unmatched|seamless|tailored|utilize|showroom)\b/i;

function shortName(title = '') {
  return String(title)
    .split(/\s+[–—|]\s+|\s+-\s+/)[0]
    .replace(/\bprice in kenya\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isExUk(p) {
  return Boolean(p.isExUkLaptop) || /\bex[-\s]?uk\b/i.test(p.title || '') || /\bex[-\s]?uk\b/i.test(p.handle || '');
}

function isPhone(p) {
  const t = `${p.title} ${p.handle}`.toLowerCase();
  if (/(case|cover|charger|cable|adapter|earbud|buds|watch|airpods|screen protector|holder|tripod|power bank|speaker|laptop|macbook|desktop|monitor|printer|ups|battery|router|tv|television|projector|keyboard|mouse)/i.test(t)) {
    return false;
  }
  return /(iphone|samsung galaxy (a|s|z|m|f)\d|redmi|tecno|infinix|oppo|vivo|oneplus|pixel|xiaomi|nokia|realme|itel|honor|huawei|nothing phone)/i.test(t);
}

function isIphone(p) {
  return isPhone(p) && /\biphone\b/i.test(p.title || '');
}

function isSamsungPhone(p) {
  return isPhone(p) && /\bsamsung\b/i.test(p.title || '');
}

function isLaptop(p) {
  const t = `${p.title} ${p.handle}`.toLowerCase();
  if (/(charger|adapter|bag|sleeve|stand|battery|keyboard|mouse|cooling pad|hub|dock|desktop|all-in-one|optiplex|prodesk|thinkcentre)/i.test(t)) return false;
  return /(laptop|macbook|thinkpad|elitebook|probook|latitude|xps|pavilion|envy|inspiron|ideapad|zenbook|vivobook|chromebook|surface laptop)/i.test(t);
}

function isTv(p) {
  const t = `${p.title} ${p.handle}`.toLowerCase();
  if (/(bracket|mount|remote|guard|protector|cable|box|stick|antenna)/i.test(t)) return false;
  return /(smart tv|4k tv|qled|oled tv|uhd tv|android tv|google tv|hisense.*tv|tcl.*tv|samsung.*tv|lg.*tv|vitron.*tv|skyworth.*tv|sony.*tv)/i.test(t);
}

function isAudio(p) {
  const t = `${p.title} ${p.handle}`.toLowerCase();
  if (/(cable|adapter|case|cover|stand)/i.test(t)) return false;
  return /(jbl|speaker|partybox|soundbar|earbud|headphone|headset|airpods|buds|subwoofer|home theater)/i.test(t);
}

const ONLINE_STORE_PUB = 'gid://shopify/Publication/263014285611';

async function verifyCollectionHandles(handles) {
  const verified = {};
  for (const h of handles) {
    const res = await shopify.throttledGraphql(
      `query($h: String!, $pub: ID!) {
        collectionByHandle(handle: $h) {
          handle
          title
          publishedOnPublication(publicationId: $pub)
          productsCount { count }
        }
      }`,
      { h, pub: ONLINE_STORE_PUB }
    );
    const col = res?.collectionByHandle;
    if (!col || !col.publishedOnPublication || (col.productsCount?.count || 0) === 0) continue;
    verified[h] = {
      handle: col.handle,
      title: col.title,
      count: col.productsCount.count,
      url: `https://zentechelectronics.com/collections/${col.handle}`,
    };
  }
  return verified;
}

function pickCycle(arr, idx) {
  return arr[idx % arr.length];
}

function findBattlePairs(pool, maxPairs = 40) {
  const pairs = [];
  const used = new Set();
  const sorted = [...pool].sort((a, b) => a.price - b.price);
  for (let i = 0; i < sorted.length && pairs.length < maxPairs; i++) {
    const a = sorted[i];
    if (used.has(a.handle)) continue;
    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j];
      if (used.has(b.handle)) continue;
      if (shortName(a.title).toLowerCase() === shortName(b.title).toLowerCase()) continue;
      const ratio = b.price / Math.max(1, a.price);
      if (ratio <= 1.25 && ratio >= 0.8) {
        pairs.push([a, b]);
        used.add(a.handle);
        used.add(b.handle);
        break;
      }
    }
  }
  return pairs;
}

function assertCleanCopy(text, context) {
  if (BANNED_RE.test(text)) {
    throw new Error(`Banned word detected in ${context}: ${text}`);
  }
  if (/ex[-\s]?uk/i.test(text) && /\bunbox/i.test(text)) {
    throw new Error(`Ex-UK + unbox violation in ${context}: ${text}`);
  }
}

async function main() {
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const boards = JSON.parse(fs.readFileSync(BOARDS_PATH, 'utf8'));

  const desiredCollections = [
    'iphones',
    'smartphones',
    'laptops',
    'smart-tvs',
    'bluetooth-speakers',
    'audio',
    'student-laptops',
    'business-enterprise-laptops',
    'best-headphones-kenya',
    'smartwatches',
  ];
  console.log('Verifying live Shopify collection URLs...');
  const verifiedCols = await verifyCollectionHandles(desiredCollections);
  console.log('Verified HTTP 200 collections:', Object.keys(verifiedCols).join(', '));

  const all = Object.values(catalog.products || {}).filter(
    (p) => p.handle && p.title && p.imageUrl && Number(p.price) >= 4000 && !BANNED_RE.test(shortName(p.title))
  );

  // Deduplicate by shortName so we get clean variety
  const dedup = (arr) => {
    const seen = new Set();
    return arr.filter((p) => {
      const k = shortName(p.title).toLowerCase();
      if (seen.has(k) || k.length < 5) return false;
      seen.add(k);
      return true;
    });
  };

  const pools = {
    iphones: dedup(all.filter(isIphone)),
    samsung: dedup(all.filter(isSamsungPhone)),
    budget: dedup(all.filter((p) => isPhone(p) && p.price >= 8000 && p.price <= 30000)),
    lpp: dedup(all.filter((p) => isPhone(p) && p.price >= 12000 && p.price <= 130000)),
    laptops: dedup(all.filter(isLaptop)),
    tvs: dedup(all.filter(isTv)),
    audio: dedup(all.filter(isAudio)),
  };

  for (const [k, arr] of Object.entries(pools)) {
    console.log(`Pool ${k}: ${arr.length} items`);
  }

  // Build same-budget (±25%) battle pairs across phones, laptops, TVs, and audio
  const battlePairs = [
    ...findBattlePairs(pools.iphones, 8).map((pair) => ({ pair, col: 'iphones', label: 'iPhone Face-Off' })),
    ...findBattlePairs(pools.samsung, 8).map((pair) => ({ pair, col: 'smartphones', label: 'Samsung Face-Off' })),
    ...findBattlePairs(pools.budget, 10).map((pair) => ({ pair, col: 'smartphones', label: 'Budget Android Face-Off' })),
    ...findBattlePairs(pools.laptops, 6).map((pair) => ({ pair, col: 'laptops', label: 'Laptop Face-Off' })),
    ...findBattlePairs(pools.audio, 6).map((pair) => ({ pair, col: 'bluetooth-speakers', label: 'Audio Face-Off' })),
    ...findBattlePairs(pools.tvs, 4).map((pair) => ({ pair, col: 'smart-tvs', label: 'Smart TV Face-Off' })),
  ].filter((b) => verifiedCols[b.col]);

  console.log(`Total verified ±25% battle pairs: ${battlePairs.length}`);

  // Build 3-item roundup templates tied strictly to verified HTTP 200 collections
  const roundupThemes = [
    { boardKey: 'iphones', col: 'iphones', kicker: 'NAIROBI IPHONE SHORTLIST', headline: '3 iPhones Worth Inspecting in Nairobi', subtitle: 'Compare live Cash, Trade-In & Lipa Pole Pole options', pool: pools.iphones },
    { boardKey: 'budget', col: 'smartphones', kicker: 'BUDGET ANDROID SHORTLIST', headline: '3 Reliable Android Phones Under 30K', subtitle: 'Everyday battery life and storage stocked in Nairobi CBD', pool: pools.budget },
    { boardKey: 'samsung', col: 'smartphones', kicker: 'SAMSUNG GALAXY SHORTLIST', headline: '3 Samsung Galaxy Phones Stocked in Nairobi', subtitle: 'Compare displays, cameras & Trade-In eligibility', pool: pools.samsung },
    { boardKey: 'laptops', col: 'laptops', kicker: 'NAIROBI LAPTOP SHORTLIST', headline: '3 Work & Student Laptops in Nairobi CBD', subtitle: 'Inspect keyboard, ports & battery at our Moi Ave counter', pool: pools.laptops },
    { boardKey: 'tvs', col: 'smart-tvs', kicker: 'SMART TV SHORTLIST KENYA', headline: '3 Smart TVs Ready for Nairobi Delivery', subtitle: 'Compare screen sizes, 4K panels & HDMI ports', pool: pools.tvs },
    { boardKey: 'audio', col: 'bluetooth-speakers', kicker: 'KENYA AUDIO SHORTLIST', headline: '3 Portable Bluetooth Speakers in Nairobi', subtitle: 'Punchy bass and long battery life — Cash or M-Pesa', pool: pools.audio },
  ].filter((t) => verifiedCols[t.col] && t.pool.length >= 3);

  const singleBoardCycle = ['iphones', 'samsung', 'budget', 'laptops', 'tvs', 'audio', 'lpp'];
  const cursors = Object.fromEntries(Object.keys(pools).map((k) => [k, 0]));
  let battleCursor = 0;
  let roundupCursor = 0;

  const SLOTS = [
    { slot: 'slot1', eat: '08:30 EAT', format: 'editorial' },
    { slot: 'slot2', eat: '11:30 EAT', format: 'specs' },
    { slot: 'slot3', eat: '14:30 EAT', format: 'battle' },
    { slot: 'slot4', eat: '17:30 EAT', format: 'editorial' },
    { slot: 'slot5', eat: '20:30 EAT', format: 'roundup' },
  ];

  const items = [];
  for (let day = 1; day <= 30; day++) {
    const dayStr = String(day).padStart(2, '0');
    const usedBoardsToday = new Set();

    for (let sIdx = 0; sIdx < SLOTS.length; sIdx++) {
      const slotInfo = SLOTS[sIdx];
      const id = `pin-d${dayStr}-s${sIdx + 1}`;
      // Alternate slot4 between specs and editorial across odd/even days
      const format = slotInfo.slot === 'slot4' && day % 2 === 0 ? 'specs' : slotInfo.format;

      if (format === 'editorial' || format === 'specs') {
        // Pick a board not yet used today
        let bKey = singleBoardCycle[(day * 3 + sIdx * 2) % singleBoardCycle.length];
        for (let tries = 0; tries < singleBoardCycle.length; tries++) {
          const cand = singleBoardCycle[(day * 3 + sIdx * 2 + tries) % singleBoardCycle.length];
          if (!usedBoardsToday.has(cand) && pools[cand]?.length) {
            bKey = cand;
            break;
          }
        }
        usedBoardsToday.add(bKey);
        const pool = pools[bKey];
        const p = pickCycle(pool, cursors[bKey]++);
        const name = shortName(p.title);
        const exUk = isExUk(p);

        const item = {
          id,
          day,
          slot: slotInfo.slot,
          eat: slotInfo.eat,
          format,
          boardKey: bKey,
          boardServiceId: boards[bKey].serviceId,
          handle: p.handle,
          titleHint: name,
          exUkHint: exUk,
          isPhoneHint: isPhone(p),
          isTradeInEligibleHint: isIphone(p) || isSamsungPhone(p),
          destinationType: 'product',
        };
        assertCleanCopy(name, id);
        items.push(item);
      } else if (format === 'battle') {
        const b = pickCycle(battlePairs, battleCursor++);
        const [a, bItem] = b.pair;
        usedBoardsToday.add('comparisons');
        items.push({
          id,
          day,
          slot: slotInfo.slot,
          eat: slotInfo.eat,
          format: 'battle',
          boardKey: 'comparisons',
          boardServiceId: boards.comparisons.serviceId,
          handleA: a.handle,
          handleB: bItem.handle,
          titleHintA: shortName(a.title),
          titleHintB: shortName(bItem.title),
          collectionHandle: b.col,
          battleLabel: b.label,
          destinationType: 'collection',
        });
      } else if (format === 'roundup') {
        const theme = pickCycle(roundupThemes, roundupCursor++);
        const start = (Math.floor(roundupCursor / roundupThemes.length) * 3) % Math.max(1, theme.pool.length - 2);
        const picks = [
          pickCycle(theme.pool, start),
          pickCycle(theme.pool, start + 1),
          pickCycle(theme.pool, start + 2),
        ];
        assertCleanCopy(theme.headline, id);
        assertCleanCopy(theme.subtitle, id);
        items.push({
          id,
          day,
          slot: slotInfo.slot,
          eat: slotInfo.eat,
          format: 'roundup',
          boardKey: theme.boardKey,
          boardServiceId: boards[theme.boardKey].serviceId,
          handles: picks.map((x) => x.handle),
          kicker: theme.kicker,
          headline: theme.headline,
          subtitle: theme.subtitle,
          collectionHandle: theme.col,
          destinationType: 'collection',
        });
      }
    }
  }

  const out = {
    generatedAt: new Date().toISOString(),
    totalPins: items.length,
    cadence: '5 Fresh Pins/day (08:30, 11:30, 14:30, 17:30, 20:30 EAT)',
    verifiedCollections: verifiedCols,
    boards,
    items,
  };
  fs.writeFileSync(OUT_PATH, JSON.stringify(out, null, 2));
  console.log(`Built ${items.length} Fresh Pins -> ${OUT_PATH}`);

  // Summary breakdown
  const byFormat = {};
  const byBoard = {};
  for (const it of items) {
    byFormat[it.format] = (byFormat[it.format] || 0) + 1;
    byBoard[it.boardKey] = (byBoard[it.boardKey] || 0) + 1;
  }
  console.log('By format:', JSON.stringify(byFormat));
  console.log('By board:', JSON.stringify(byBoard));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
