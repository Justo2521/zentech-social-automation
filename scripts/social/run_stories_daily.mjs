import 'dotenv/config';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { shopify } from '../apple_shared.mjs';
import {
  renderSpotlightStory,
  renderTipStory,
  renderBattleStory,
  renderCloserStory,
} from './ig_story_renderer.mjs';
import { uploadImagesToShopifyCdn } from './shopify_cdn_upload.mjs';
import { publishToInstagram, publishToFacebookStory } from './publisher.mjs';

const SCHEDULE_PATH = path.resolve('social_ops/stories_30d_schedule.json');
const STATE_PATH = path.resolve('social_ops/state/stories_state.json');
const PAUSE_PATH = path.resolve('social_ops/state/PAUSE_STORIES');

const LIVE = process.argv.includes('--live');
const FORCE = process.argv.includes('--force');
const IGNORE_SCHEDULE = process.argv.includes('--ignore-schedule') || FORCE;
const IGNORE_PAUSE = process.argv.includes('--ignore-pause');
const forceSlotArg = (process.argv.find(a => a.startsWith('--slot=')) || '').split('=')[1];
const forceIdArg = (process.argv.find(a => a.startsWith('--id=')) || '').split('=')[1];

// 5 Spaced Daily Nairobi EAT Slots (UTC = EAT - 3)
const SLOTS = [
  { slot: 'slot1', eat: '08:30 EAT', utcH: 5, utcM: 30 },
  { slot: 'slot2', eat: '12:00 EAT', utcH: 9, utcM: 0 },
  { slot: 'slot3', eat: '15:30 EAT', utcH: 12, utcM: 30 },
  { slot: 'slot4', eat: '18:30 EAT', utcH: 15, utcM: 30 },
  { slot: 'slot5', eat: '21:00 EAT', utcH: 18, utcM: 0 },
];

function getEatDateStr(now = new Date()) {
  const eat = new Date(now.getTime() + 3 * 3600 * 1000);
  return eat.toISOString().slice(0, 10);
}

function loadState() {
  if (fs.existsSync(STATE_PATH)) return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
  return { publishedIds: [], publishedSlots: {}, history: [] };
}

function saveState(state) {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
}

function matchActiveSlot(now) {
  if (forceSlotArg) {
    const found = SLOTS.find(s => s.slot === forceSlotArg);
    if (found) return found;
  }
  const nowMin = now.getUTCHours() * 60 + now.getUTCMinutes();
  for (const s of SLOTS) {
    const target = s.utcH * 60 + s.utcM;
    if (nowMin >= target - 20 && nowMin <= target + 65) return s;
  }
  return null;
}

function fmtKsh(n) {
  return `KSh ${Math.round(Number(n)).toLocaleString('en-US')}`;
}

function shortTitle(t) {
  return String(t || '').split(/\s+[–—-]\s+/)[0].replace(/\s+/g, ' ').trim();
}

async function fetchLiveShopifyProduct(handle) {
  const res = await shopify.throttledGraphql(
    `query($h: String!) {
      productByHandle(handle: $h) {
        id
        handle
        title
        status
        tags
        productType
        featuredImage { url }
        variants(first: 1) { edges { node { price availableForSale } } }
      }
    }`,
    { h: handle }
  );
  const p = res?.productByHandle;
  if (!p || p.status !== 'ACTIVE') return null;
  const v = p.variants?.edges?.[0]?.node;
  const price = Number(v?.price || 0);
  const imageUrl = p.featuredImage?.url || null;
  if (!price || !imageUrl) return null;
  const tagStr = (p.tags || []).join(' ');
  const isExUk = /ex-?uk|renewed|refurbished/i.test(`${p.title} ${tagStr}`);
  const isPhone = /iphone|samsung|galaxy|redmi|infinix|tecno|oppo|vivo|smartphone|phone/i.test(`${p.title} ${p.productType || ''}`);
  return {
    handle: p.handle,
    title: p.title,
    shortTitle: shortTitle(p.title),
    price,
    priceLabel: fmtKsh(price),
    imageUrl,
    isExUk,
    isPhone,
  };
}

async function main() {
  if (!IGNORE_PAUSE && fs.existsSync(PAUSE_PATH)) {
    console.log('=== STORIES ENGINE PAUSED (PAUSE_STORIES detected) — 0 stories sent ===');
    return;
  }
  const schedule = JSON.parse(fs.readFileSync(SCHEDULE_PATH, 'utf8'));
  const state = loadState();
  const now = new Date();
  const todayEat = getEatDateStr(now);

  let activeSlot = matchActiveSlot(now);
  if (!activeSlot && IGNORE_SCHEDULE) activeSlot = SLOTS[0];
  if (!activeSlot) {
    console.log(`Outside all 5 daily Nairobi Story windows. Skipping.`);
    return;
  }

  const slotKey = `${todayEat}:${activeSlot.slot}`;
  console.log(`=== STORIES DAILY RUNNER (${LIVE ? 'LIVE' : 'DRY RUN'}) ===`);
  console.log(`EAT Date: ${todayEat} | Slot: ${activeSlot.slot} (${activeSlot.eat})`);

  if (!FORCE && state.publishedSlots?.[slotKey]) {
    console.log(`Already published ${slotKey} (${state.publishedSlots[slotKey]}). Use --force to override.`);
    return;
  }

  const used = new Set(state.publishedIds || []);
  let candidates = [];
  if (forceIdArg) {
    const f = schedule.find(s => s.id === forceIdArg);
    if (f) candidates = [f];
  } else {
    candidates = schedule.filter(s => s.slot === activeSlot.slot && !used.has(s.id));
  }

  if (!candidates.length) {
    console.log(`No remaining stories for ${activeSlot.slot}. Schedule complete.`);
    return;
  }

  const tmpDir = path.join(os.tmpdir(), `zentech-story-${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });
  const outPath = path.join(tmpDir, 'story.jpg');

  try {
    let chosen = null;
    let liveMeta = {};

    for (const cand of candidates.slice(0, 5)) {
      if (cand.type === 'spotlight') {
        const prod = await fetchLiveShopifyProduct(cand.handle);
        if (!prod) {
          console.log(`Skipping ${cand.id} (${cand.handle}) — inactive, out of stock, or missing image on live Shopify.`);
          continue;
        }
        const note = prod.isExUk
          ? 'Inspect & test live at our Moi Avenue counter before paying.'
          : prod.isPhone
            ? 'Live stock at our Nairobi CBD shop. Cash, M-Pesa, Card & eligible LPP.'
            : 'Live stock at our Nairobi CBD shop. Cash, M-Pesa, or Card.';
        await renderSpotlightStory({
          badge: cand.badge,
          title: prod.shortTitle.toUpperCase(),
          priceLabel: prod.priceLabel,
          note,
          ctaText: cand.ctaText,
          imageUrl: prod.imageUrl,
          outPath,
        });
        chosen = cand;
        liveMeta = { handle: prod.handle, livePrice: prod.priceLabel, title: prod.shortTitle };
        break;
      } else if (cand.type === 'battle') {
        const [pA, pB] = await Promise.all([
          fetchLiveShopifyProduct(cand.handleA),
          fetchLiveShopifyProduct(cand.handleB),
        ]);
        if (!pA || !pB) {
          console.log(`Skipping ${cand.id} — one of the battle handles is inactive on live Shopify.`);
          continue;
        }
        await renderBattleStory({
          headline: cand.headline,
          aName: pA.shortTitle,
          aPrice: pA.priceLabel,
          aImg: pA.imageUrl,
          bName: pB.shortTitle,
          bPrice: pB.priceLabel,
          bImg: pB.imageUrl,
          outPath,
        });
        chosen = cand;
        liveMeta = { a: `${pA.shortTitle} (${pA.priceLabel})`, b: `${pB.shortTitle} (${pB.priceLabel})` };
        break;
      } else if (cand.type === 'tip') {
        await renderTipStory({
          badge: cand.badge,
          headline: cand.headline,
          points: cand.points,
          footerNote: cand.footerNote,
          outPath,
        });
        chosen = cand;
        liveMeta = { headline: cand.headline };
        break;
      } else if (cand.type === 'closer') {
        await renderCloserStory({
          badge: cand.badge,
          headline: cand.headline,
          subline: cand.subline,
          lines: cand.lines,
          outPath,
        });
        chosen = cand;
        liveMeta = { headline: cand.headline };
        break;
      }
    }

    if (!chosen) {
      throw new Error(`No valid live Shopify story candidate found for ${activeSlot.slot}`);
    }

    console.log(`Rendered ${chosen.id} (${chosen.type}) -> ${outPath}`, JSON.stringify(liveMeta));

    if (!LIVE) {
      console.log('DRY RUN OK — skipping live IG + FB Story publish.');
      return;
    }

    // Upload to Shopify CDN for Instagram Stories
    const [cdnUrl] = await uploadImagesToShopifyCdn([outPath], `story-${chosen.id}`);
    console.log('Shopify CDN Story URL:', cdnUrl);

    // 1. Publish to Instagram Story
    const igRes = await publishToInstagram(
      {
        imageUrl: cdnUrl,
        mediaType: 'STORIES',
        refCode: chosen.id,
        trendAngle: chosen.type,
        format: 'ig-story-9x16',
      },
      { dryRun: false }
    );
    console.log('IG STORY RESULT:', JSON.stringify(igRes));

    // 2. Publish to Facebook Page Story (fresh local file -> brand-new unpublished photo_id)
    const fbRes = await publishToFacebookStory(
      {
        imagePath: outPath,
        refCode: chosen.id,
        trendAngle: chosen.type,
        format: 'fb-story-9x16',
      },
      { dryRun: false }
    );
    console.log('FB STORY RESULT:', JSON.stringify(fbRes));

    if (!igRes.ok && !fbRes.ok) {
      throw new Error(`Both IG and FB Story publishes failed: IG=${igRes.error} | FB=${fbRes.error}`);
    }

    state.publishedIds = Array.from(new Set([...(state.publishedIds || []), chosen.id]));
    state.publishedSlots = state.publishedSlots || {};
    state.publishedSlots[slotKey] = chosen.id;
    state.history = state.history || [];
    state.history.push({
      id: chosen.id,
      dateEat: todayEat,
      slot: activeSlot.slot,
      eatTime: activeSlot.eat,
      type: chosen.type,
      liveMeta,
      igStoryId: igRes.ok ? igRes.entry.id : null,
      igError: igRes.ok ? null : igRes.error,
      fbStoryId: fbRes.ok ? fbRes.entry.id : null,
      fbError: fbRes.ok ? null : fbRes.error,
      publishedAt: new Date().toISOString(),
    });
    saveState(state);
    console.log(`SUCCESS! Story ${chosen.id} published (IG: ${igRes.ok ? igRes.entry.id : 'ERR'}, FB: ${fbRes.ok ? fbRes.entry.id : 'ERR'}).`);
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
