import 'dotenv/config';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { shopify } from '../apple_shared.mjs';
import { renderFastCutReel } from './ig_reel_renderer.mjs';
import { uploadVideoToShopifyCdn } from './shopify_cdn_upload.mjs';
import { publishReelToInstagram } from './publisher.mjs';

const BANK_PATH = path.resolve('social_ops/reels_30_bank.json');
const STATE_PATH = path.resolve('social_ops/state/reels_state.json');
const PAUSE_PATH = path.resolve('social_ops/state/PAUSE_REELS');

const LIVE = process.argv.includes('--live');
const FORCE = process.argv.includes('--force');
const IGNORE_PAUSE = process.argv.includes('--ignore-pause');
const forceIdArg = (process.argv.find(a => a.startsWith('--id=')) || '').split('=')[1];

function getEatDateStr(now = new Date()) {
  const eat = new Date(now.getTime() + 3 * 3600 * 1000);
  return eat.toISOString().slice(0, 10);
}

function loadState() {
  if (fs.existsSync(STATE_PATH)) return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
  return { publishedIds: [], publishedDates: {}, history: [] };
}

function saveState(state) {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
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
        id handle title status tags productType
        featuredImage { url }
        variants(first: 1) { edges { node { price } } }
      }
    }`,
    { h: handle }
  );
  const p = res?.productByHandle;
  if (!p || p.status !== 'ACTIVE') return null;
  const price = Number(p.variants?.edges?.[0]?.node?.price || 0);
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
    console.log('=== REELS ENGINE PAUSED (PAUSE_REELS detected) — 0 reels sent ===');
    return;
  }

  const bank = JSON.parse(fs.readFileSync(BANK_PATH, 'utf8'));
  const state = loadState();
  const todayEat = getEatDateStr();

  console.log(`=== INSTAGRAM FAST-CUT REELS RUNNER (${LIVE ? 'LIVE' : 'DRY RUN'}) ===`);
  console.log(`EAT Date: ${todayEat}`);

  if (!FORCE && state.publishedDates?.[todayEat]) {
    console.log(`Already published Reel today (${todayEat}: ${state.publishedDates[todayEat]}). Use --force to override.`);
    return;
  }

  const used = new Set(state.publishedIds || []);
  const reel = forceIdArg ? bank.find(r => r.id === forceIdArg) : bank.find(r => !used.has(r.id));
  if (!reel) {
    console.log('All 30 Reels have been published! Time to generate a fresh batch.');
    return;
  }

  console.log(`Selected: ${reel.id} | Hook: ${reel.hookHeadline}`);
  const liveProducts = [];
  for (const h of reel.handles) {
    const prod = await fetchLiveShopifyProduct(h);
    if (prod) liveProducts.push(prod);
  }
  if (liveProducts.length < 2) {
    throw new Error(`Not enough live Shopify products for ${reel.id} (${liveProducts.length} found)`);
  }

  const tmpDir = path.join(os.tmpdir(), `zentech-reel-${reel.id}-${Date.now()}`);
  const outMp4 = path.join(tmpDir, `${reel.id}.mp4`);

  try {
    await renderFastCutReel({
      badge: reel.badge,
      hookHeadline: reel.hookHeadline,
      hookSubline: reel.hookSubline,
      products: liveProducts,
      ctaHeadline: reel.ctaHeadline,
      ctaSubline: reel.ctaSubline,
      outMp4Path: outMp4,
      workDir: tmpDir,
    });
    const sizeMb = (fs.statSync(outMp4).size / (1024 * 1024)).toFixed(2);
    console.log(`Rendered 9s Fast-Cut Reel: ${outMp4} (${sizeMb} MB)`);

    if (!LIVE) {
      console.log('DRY RUN OK — Caption:\n' + reel.caption);
      return;
    }

    console.log('Uploading MP4 to Shopify CDN...');
    const videoUrl = await uploadVideoToShopifyCdn(outMp4, `ig-${reel.id}`);
    console.log('Shopify CDN Video URL:', videoUrl);

    console.log('Publishing Reel to Instagram...');
    const res = await publishReelToInstagram(
      {
        videoUrl,
        text: reel.caption,
        shareToFeed: true,
        firstComment: reel.firstComment,
        refCode: reel.id,
        trendAngle: 'fast-cut-real-photo',
        format: 'ig-reel-9s-9x16',
      },
      { dryRun: false }
    );

    if (!res.ok) throw new Error(`IG Reel publish failed: ${res.error}`);

    state.publishedIds = Array.from(new Set([...(state.publishedIds || []), reel.id]));
    state.publishedDates = state.publishedDates || {};
    state.publishedDates[todayEat] = reel.id;
    state.history = state.history || [];
    state.history.push({
      id: reel.id,
      dateEat: todayEat,
      hook: reel.hookHeadline,
      products: liveProducts.map(p => `${p.shortTitle} (${p.priceLabel})`),
      mediaId: res.entry.id,
      permalink: res.permalink,
      firstCommentId: res.firstCommentId,
      publishedAt: res.entry.publishedAt,
    });
    saveState(state);
    console.log(`SUCCESS! Live Instagram Reel: ${res.permalink || res.entry.id}`);
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
