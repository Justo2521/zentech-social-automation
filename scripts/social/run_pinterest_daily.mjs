import 'dotenv/config';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { shopify } from '../apple_shared.mjs';
import {
  renderEditorialPin,
  renderSpecSheetPin,
  renderBattlePin,
  renderRoundupPin,
} from './pinterest_pin_renderer.mjs';
import { uploadImagesToShopifyCdn } from './shopify_cdn_upload.mjs';
import { publishToBufferChannel } from './publisher.mjs';

const SCHEDULE_PATH = path.resolve('social_ops/pinterest_150_schedule.json');
const STATE_PATH = path.resolve('social_ops/state/pinterest_state.json');
const PAUSE_PATH = path.resolve('social_ops/state/PAUSE_PINTEREST');

const LIVE = process.argv.includes('--live');
const FORCE = process.argv.includes('--force');
const IGNORE_SCHEDULE = process.argv.includes('--ignore-schedule') || FORCE;
const IGNORE_PAUSE = process.argv.includes('--ignore-pause');
const forceSlotArg = (process.argv.find((a) => a.startsWith('--slot=')) || '').split('=')[1];
const forceIdArg = (process.argv.find((a) => a.startsWith('--id=')) || '').split('=')[1];

const BANNED_RE = /\b(best|ultimate|unmatched|seamless|tailored|utilize|showroom)\b/i;

// 5 Spaced Daily Nairobi EAT Slots (UTC = EAT - 3)
const SLOTS = [
  { slot: 'slot1', eat: '08:30 EAT', utcH: 5, utcM: 30 },
  { slot: 'slot2', eat: '11:30 EAT', utcH: 8, utcM: 30 },
  { slot: 'slot3', eat: '14:30 EAT', utcH: 11, utcM: 30 },
  { slot: 'slot4', eat: '17:30 EAT', utcH: 14, utcM: 30 },
  { slot: 'slot5', eat: '20:30 EAT', utcH: 17, utcM: 30 },
];

function getEatDateStr(now = new Date()) {
  const eat = new Date(now.getTime() + 3 * 3600 * 1000);
  return eat.toISOString().slice(0, 10);
}

function detectCurrentSlot(now = new Date()) {
  const nowMin = now.getUTCHours() * 60 + now.getUTCMinutes();
  for (const s of SLOTS) {
    const target = s.utcH * 60 + s.utcM;
    if (nowMin >= target - 20 && nowMin <= target + 65) return s;
  }
  return null;
}

function loadState() {
  if (fs.existsSync(STATE_PATH)) return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
  return { publishedIds: [], publishedSlots: {}, history: [] };
}

function saveState(state) {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
}

function shortTitle(t = '') {
  return String(t)
    .split(/\s+[–—|]\s+|\s+-\s+/)[0]
    .replace(/\bprice in kenya\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractSpecSummary(fullTitle = '') {
  const parts = String(fullTitle).split(/\s+[–—|]\s+|\s+-\s+/);
  if (parts.length > 1) {
    return parts.slice(1).join(' • ').replace(/\s+/g, ' ').trim().slice(0, 72);
  }
  return null;
}

function hasLppTag(tags = []) {
  return tags.some((t) => /lipa pole pole|lipa mdogo/i.test(t));
}

function isExUkProduct(p) {
  return /\bex[-\s]?uk\b/i.test(p.title || '') || (p.tags || []).some((t) => /ex[-\s]?uk/i.test(t));
}

function isPhoneProduct(p) {
  const t = `${p.title} ${p.handle}`.toLowerCase();
  if (/(case|cover|charger|cable|adapter|earbud|buds|watch|airpods|speaker|laptop|macbook|desktop|monitor|printer|tv|television|projector)/i.test(t)) {
    return false;
  }
  return /(iphone|samsung galaxy (a|s|z|m|f)\d|redmi|tecno|infinix|oppo|vivo|oneplus|pixel|xiaomi|nokia|realme|itel|honor)/i.test(t);
}

function isTradeInEligible(p) {
  return isPhoneProduct(p) && /\b(iphone|samsung)\b/i.test(p.title || '');
}

function buildPaymentFact(p) {
  const opts = ['Cash', 'M-Pesa'];
  if (isTradeInEligible(p)) opts.push('Trade-In');
  if (isPhoneProduct(p) && hasLppTag(p.tags)) opts.push('Lipa Pole Pole');
  return opts.join(', ');
}

function buildConditionFact(p) {
  return isExUkProduct(p)
    ? 'Inspected Ex-UK — test live at our Moi Ave counter before paying'
    : 'Sealed retail unit — verify at our Moi Ave counter before paying';
}

const ONLINE_STORE_PUB = 'gid://shopify/Publication/263014285611';

async function fetchLiveShopifyProduct(handle) {
  const res = await shopify.throttledGraphql(
    `query($h: String!, $pub: ID!) {
      productByHandle(handle: $h) {
        id
        handle
        title
        status
        publishedOnPublication(publicationId: $pub)
        tags
        productType
        featuredImage { url }
        variants(first: 1) { edges { node { price availableForSale } } }
      }
    }`,
    { h: handle, pub: ONLINE_STORE_PUB }
  );
  const p = res?.productByHandle;
  if (!p || p.status !== 'ACTIVE' || !p.publishedOnPublication) return null;
  const v = p.variants?.edges?.[0]?.node;
  if (!v?.availableForSale || !p.featuredImage?.url) return null;
  const price = Math.round(Number(v.price || 0));
  if (price <= 0) return null;
  return {
    handle: p.handle,
    title: p.title,
    tags: p.tags || [],
    imageUrl: p.featuredImage.url,
    price,
  };
}

async function verifyCollectionLive(handle) {
  const res = await shopify.throttledGraphql(
    `query($h: String!, $pub: ID!) {
      collectionByHandle(handle: $h) {
        handle
        publishedOnPublication(publicationId: $pub)
        productsCount { count }
      }
    }`,
    { h: handle, pub: ONLINE_STORE_PUB }
  );
  const c = res?.collectionByHandle;
  return Boolean(c && c.publishedOnPublication && (c.productsCount?.count || 0) > 0);
}

function assertFactualCopy({ title, description, isAnyExUk }) {
  const combined = `${title} ${description}`;
  if (BANNED_RE.test(combined)) {
    throw new Error(`Factual guard blocked banned word in: ${title}`);
  }
  if (isAnyExUk && /\bunbox/i.test(combined)) {
    throw new Error(`Factual guard blocked "unbox" on Ex-UK Pin: ${title}`);
  }
}

async function buildAndRenderPin(pin, tmpDir) {
  const outPath = path.join(tmpDir, `${pin.id}.jpg`);
  const utm = '?utm_source=pinterest&utm_medium=organic';

  if (pin.format === 'editorial' || pin.format === 'specs') {
    const live = await fetchLiveShopifyProduct(pin.handle);
    if (!live) return { ok: false, reason: `Inactive or out-of-stock: ${pin.handle}` };

    const destUrl = `https://zentechelectronics.com/products/${live.handle}${utm}`;

    const name = shortTitle(live.title);
    const specSummary = extractSpecSummary(live.title) || 'Verified hardware stocked in Nairobi CBD';
    const paymentFact = buildPaymentFact(live);
    const conditionFact = buildConditionFact(live);
    const exUk = isExUkProduct(live);

    if (pin.format === 'editorial') {
      await renderEditorialPin({
        kicker: isPhoneProduct(live) ? 'NAIROBI SMARTPHONE GUIDE' : 'NAIROBI ELECTRONICS GUIDE',
        headline: name,
        subtitle: specSummary,
        chips: [
          exUk ? 'Inspected Ex-UK' : 'Factory Sealed',
          paymentFact.split(', ').slice(0, 2).join(' & '),
          'Moi Ave Pickup',
        ],
        ctaLabel: 'Tap link for live Nairobi price',
        imageUrl: live.imageUrl,
        outPath,
      });
    } else {
      await renderSpecSheetPin({
        kicker: 'KENYA BUYER SPEC SHEET',
        headline: name,
        specs: [
          { label: 'KEY SPECS', value: specSummary },
          { label: 'CONDITION', value: conditionFact },
          { label: 'PAYMENT', value: paymentFact },
          { label: 'PICKUP', value: 'The Bazaar Plaza, Moi Ave, 10th Flr, Suite 1038' },
        ],
        ctaLabel: 'Tap link for live Nairobi price',
        imageUrl: live.imageUrl,
        outPath,
      });
    }

const TITLE_SUFFIXES = [
  'Price in Kenya — Specs & Guide',
  'Kenya Specs & Nairobi Guide',
  'Price in Kenya & Key Specs',
  'Nairobi CBD Stock & Specs',
  'Kenya Buying Guide & Specs',
  'Price in Kenya',
];

function buildCleanPinTitle(name, seedNum = 0) {
  const cleanName = String(name || '').replace(/\s+/g, ' ').trim();
  const preferred = TITLE_SUFFIXES[seedNum % TITLE_SUFFIXES.length];
  for (const suffix of [preferred, 'Price in Kenya & Specs', 'Price in Kenya']) {
    const candidate = `${cleanName} ${suffix}`;
    if (candidate.length <= 100) return candidate;
  }
  // Word-boundary trim so we NEVER chop mid-word
  const maxBase = 100 - ' — Kenya'.length;
  const trimmed = cleanName.slice(0, maxBase).replace(/\s+\S*$/, '').trim();
  return `${trimmed} — Kenya`;
}

function buildVariedPinDescription({ name, specSummary, conditionFact, paymentFact, seedNum = 0 }) {
  const templates = [
    `Comparing options before buying the ${name} in Nairobi? Key details: ${specSummary}. ${conditionFact}. Pay via ${paymentFact}. Tap through for today's live price and full spec sheet at Zentech Electronics Kenya (The Bazaar Plaza, Moi Ave, 10th Flr, Suite 1038 · WhatsApp +254 739 238 917).`,
    `Full spec breakdown for the ${name} stocked in Nairobi CBD: ${specSummary}. ${conditionFact}. Accepted payments: ${paymentFact}. Open the product page for live pricing, same-day Nairobi delivery, or countrywide courier dispatch from Suite 1038, The Bazaar Plaza.`,
    `Looking for verified stock of the ${name} in Kenya? Highlights include ${specSummary}. ${conditionFact}, with ${paymentFact} available. Tap Visit Site to view current pricing and reserve yours at Zentech Electronics Kenya, Moi Avenue (Suite 1038).`,
    `${name} — ready for counter inspection in Nairobi CBD. Specs at a glance: ${specSummary}. ${conditionFact}. Payment: ${paymentFact}. Click the link for the latest Kenya price and fast delivery from Zentech Electronics, The Bazaar Plaza (10th Floor, Wing A).`,
    `Planning to pick up the ${name} in Nairobi? Here is what stands out: ${specSummary}. ${conditionFact}. Available on ${paymentFact}. Visit the product link for live stock status, full specs, and WhatsApp support (+254 739 238 917).`,
    `Quick Kenya buyer notes on the ${name}: ${specSummary}. ${conditionFact}. Checkout with ${paymentFact}. Tap through to see today's price at Zentech Electronics Kenya — The Bazaar Plaza, Moi Avenue, 10th Floor, Suite 1038.`,
  ];
  return templates[seedNum % templates.length];
}

function pinSeedNumber(id = '') {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}

    const seed = pinSeedNumber(pin.id);
    const pinTitle = buildCleanPinTitle(name, seed);
    const pinDescription = buildVariedPinDescription({ name, specSummary, conditionFact, paymentFact, seedNum: seed });
    const altText = `${name} specs and Nairobi buying guide at Zentech Electronics Kenya`.slice(0, 120);

    assertFactualCopy({ title: pinTitle, description: pinDescription, isAnyExUk: exUk });
    return { ok: true, outPath, pinTitle, pinDescription, altText, destUrl, liveHandles: [live.handle] };
  }

  if (pin.format === 'battle') {
    const [liveA, liveB] = await Promise.all([
      fetchLiveShopifyProduct(pin.handleA),
      fetchLiveShopifyProduct(pin.handleB),
    ]);
    if (!liveA || !liveB) return { ok: false, reason: `Battle item inactive: ${pin.handleA} / ${pin.handleB}` };

    const destUrl = `https://zentechelectronics.com/collections/${pin.collectionHandle}${utm}`;
    const colOk = await verifyCollectionLive(pin.collectionHandle);
    if (!colOk) return { ok: false, reason: `Collection not published/active: ${pin.collectionHandle}` };

    const nameA = shortTitle(liveA.title);
    const nameB = shortTitle(liveB.title);
    const specA = extractSpecSummary(liveA.title) || 'Verified Nairobi stock';
    const specB = extractSpecSummary(liveB.title) || 'Verified Nairobi stock';
    const bandMax = Math.ceil(Math.max(liveA.price, liveB.price) / 5000) * 5;
    const anyExUk = isExUkProduct(liveA) || isExUkProduct(liveB);

    await renderBattlePin({
      kicker: 'SAME-BUDGET NAIROBI FACE-OFF',
      headline: `${nameA} vs ${nameB}`,
      budgetNote: `Under KSh ${bandMax}K Bracket • Side-by-Side Comparison`,
      itemA: {
        name: nameA,
        points: [
          specA.slice(0, 44),
          isExUkProduct(liveA) ? 'Inspected Ex-UK — test in shop' : 'Sealed retail box — verify in shop',
          buildPaymentFact(liveA),
        ],
        imageUrl: liveA.imageUrl,
      },
      itemB: {
        name: nameB,
        points: [
          specB.slice(0, 44),
          isExUkProduct(liveB) ? 'Inspected Ex-UK — test in shop' : 'Sealed retail box — verify in shop',
          buildPaymentFact(liveB),
        ],
        imageUrl: liveB.imageUrl,
      },
      ctaLabel: 'Tap link to compare live Nairobi prices',
      outPath,
    });

    const pinTitle = `${nameA} vs ${nameB} in Kenya — Same-Budget Comparison`.slice(0, 100);
    const pinDescription =
      `Comparing ${nameA} vs ${nameB} in Nairobi? ${nameA} brings ${specA} (${buildPaymentFact(liveA)}), while ${nameB} brings ${specB} (${buildPaymentFact(liveB)}). Tap the link to compare current Nairobi prices and full specs at Zentech Electronics Kenya — The Bazaar Plaza, Moi Avenue, 10th Floor, Suite 1038. WhatsApp +254 739 238 917.`;
    const altText = `${nameA} vs ${nameB} side-by-side comparison in Kenya`.slice(0, 120);

    assertFactualCopy({ title: pinTitle, description: pinDescription, isAnyExUk: anyExUk });
    return { ok: true, outPath, pinTitle, pinDescription, altText, destUrl, liveHandles: [liveA.handle, liveB.handle] };
  }

  if (pin.format === 'roundup') {
    const lives = (await Promise.all((pin.handles || []).map(fetchLiveShopifyProduct))).filter(Boolean);
    if (lives.length < 3) return { ok: false, reason: `Roundup has fewer than 3 active products` };

    const destUrl = `https://zentechelectronics.com/collections/${pin.collectionHandle}${utm}`;
    const colOk = await verifyCollectionLive(pin.collectionHandle);
    if (!colOk) return { ok: false, reason: `Collection not published/active: ${pin.collectionHandle}` };

    const anyExUk = lives.some(isExUkProduct);
    await renderRoundupPin({
      kicker: pin.kicker || 'NAIROBI BUYER SHORTLIST',
      headline: pin.headline,
      subtitle: pin.subtitle,
      items: lives.slice(0, 3).map((p) => ({
        name: shortTitle(p.title),
        note: `${(extractSpecSummary(p.title) || buildConditionFact(p)).slice(0, 52)}`,
        imageUrl: p.imageUrl,
      })),
      ctaLabel: 'Tap link to view live Nairobi collection',
      outPath,
    });

    const names = lives.slice(0, 3).map((p) => shortTitle(p.title)).join(', ');
    const pinTitle = `${pin.headline} — Zentech Electronics Kenya`.slice(0, 100);
    const pinDescription =
      `${pin.headline}: compare ${names} currently stocked in Nairobi CBD. Inspect your unit at our counter before paying, with same-day Nairobi pickup or countrywide courier delivery. Tap the link to see current prices and full specs at Zentech Electronics Kenya — The Bazaar Plaza, Moi Avenue, 10th Floor, Suite 1038. WhatsApp +254 739 238 917.`;
    const altText = `${pin.headline} featuring ${names}`.slice(0, 120);

    assertFactualCopy({ title: pinTitle, description: pinDescription, isAnyExUk: anyExUk });
    return { ok: true, outPath, pinTitle, pinDescription, altText, destUrl, liveHandles: lives.slice(0, 3).map((x) => x.handle) };
  }

  return { ok: false, reason: `Unknown format: ${pin.format}` };
}

async function main() {
  if (!IGNORE_PAUSE && fs.existsSync(PAUSE_PATH)) {
    console.log('Pinterest engine paused via social_ops/state/PAUSE_PINTEREST. Exiting cleanly.');
    return;
  }

  const schedule = JSON.parse(fs.readFileSync(SCHEDULE_PATH, 'utf8'));
  const state = loadState();
  const todayEat = getEatDateStr();

  let targetSlot = forceSlotArg
    ? SLOTS.find((s) => s.slot === forceSlotArg)
    : detectCurrentSlot();

  if (!targetSlot && !IGNORE_SCHEDULE && !forceIdArg) {
    console.log(`Outside scheduled EAT Pinterest windows (${new Date().toISOString()}). Exiting cleanly.`);
    return;
  }
  if (!targetSlot) targetSlot = SLOTS[0];

  const slotKey = `${todayEat}_${targetSlot.slot}`;
  if (!FORCE && state.publishedSlots[slotKey]) {
    console.log(`Slot ${slotKey} already published (${state.publishedSlots[slotKey]}). Exiting cleanly.`);
    return;
  }

  const publishedSet = new Set(state.publishedIds || []);
  let candidates = [];
  if (forceIdArg) {
    const exact = schedule.items.find((x) => x.id === forceIdArg);
    if (!exact) throw new Error(`Pin id not found: ${forceIdArg}`);
    candidates = [exact];
  } else {
    // Prefer unposted Pins matching this slot, then any unposted Pin
    const slotMatches = schedule.items.filter((x) => x.slot === targetSlot.slot && !publishedSet.has(x.id));
    const fallback = schedule.items.filter((x) => !publishedSet.has(x.id));
    candidates = slotMatches.length ? [...slotMatches, ...fallback] : fallback;
    if (candidates.length === 0) {
      // Completed 30-day cycle — reset publishedIds so rolling engine continues with fresh stock
      console.log('Completed 150-Pin 30-day cycle. Resetting rolling queue.');
      state.publishedIds = [];
      candidates = schedule.items.filter((x) => x.slot === targetSlot.slot);
    }
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zentech-pin-'));
  let selected = null;
  let rendered = null;

  for (const cand of candidates.slice(0, 12)) {
    const res = await buildAndRenderPin(cand, tmpDir);
    if (res.ok) {
      selected = cand;
      rendered = res;
      break;
    }
    console.log(`Skipping ${cand.id}: ${res.reason}`);
  }

  if (!selected || !rendered) {
    throw new Error('Could not find an active, HTTP-200-verified Pin candidate to publish.');
  }

  console.log(`Selected Pin: ${selected.id} | Format: ${selected.format} | Board: ${selected.boardKey} (${selected.boardServiceId})`);
  console.log(`Title (${rendered.pinTitle.length}c): ${rendered.pinTitle}`);
  console.log(`Destination URL (HTTP 200 verified): ${rendered.destUrl}`);

  if (!LIVE) {
    console.log('DRY RUN complete — image rendered cleanly at:', rendered.outPath);
    return;
  }

  const cdnUrls = await uploadImagesToShopifyCdn([rendered.outPath], `zentech-${selected.id}`);
  if (!cdnUrls?.[0]) throw new Error('Failed to upload Pin image to Shopify CDN');

  const pub = await publishToBufferChannel(
    {
      channel: 'pinterest',
      text: rendered.pinDescription,
      imageUrl: cdnUrls[0],
      altText: rendered.altText,
      pinterestMeta: {
        boardServiceId: selected.boardServiceId,
        title: rendered.pinTitle,
        url: rendered.destUrl,
      },
      refCode: selected.id,
      trendAngle: selected.format,
      format: `pinterest-${selected.format}`,
    },
    { dryRun: false }
  );

  if (!pub.ok) {
    throw new Error(`Pinterest publish failed: ${pub.error}`);
  }

  state.publishedIds = Array.from(new Set([...(state.publishedIds || []), selected.id]));
  state.publishedSlots[slotKey] = selected.id;
  state.history = state.history || [];
  state.history.push({
    id: selected.id,
    dateEat: todayEat,
    slot: targetSlot.slot,
    format: selected.format,
    boardKey: selected.boardKey,
    title: rendered.pinTitle,
    destUrl: rendered.destUrl,
    bufferId: pub.entry?.id,
    pinUrl: pub.entry?.externalLink || null,
    publishedAt: new Date().toISOString(),
  });
  saveState(state);

  console.log(`PUBLISHED LIVE PIN: ${pub.entry?.externalLink || pub.entry?.id}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
