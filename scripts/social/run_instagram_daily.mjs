import 'dotenv/config';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { renderCarouselPost } from './ig_carousel_renderer.mjs';
import { uploadImagesToShopifyCdn } from './shopify_cdn_upload.mjs';
import { publishToInstagram } from './publisher.mjs';

const BANK_PATH = path.resolve('social_ops/instagram_60_bank.json');
const OVERRIDE_PATH = path.resolve('social_ops/instagram_override.json');
const STATE_PATH = path.resolve('social_ops/state/instagram_state.json');
const PAUSE_IG_PATH = path.resolve('social_ops/state/PAUSE_INSTAGRAM');

const LIVE = process.argv.includes('--live');
const FORCE = process.argv.includes('--force');
const IGNORE_SCHEDULE = process.argv.includes('--ignore-schedule') || FORCE;
const IGNORE_PAUSE = process.argv.includes('--ignore-pause');
const forceIdArg = (process.argv.find(a => a.startsWith('--id=')) || '').split('=')[1];

// 3-Week EAT Timing Experiment for Instagram Feed Carousels (UTC = EAT - 3)
// Week 1 (Days 0-6):   12:30 EAT (09:30 UTC)
// Week 2 (Days 7-13):  18:30 EAT (15:30 UTC)
// Week 3+ (Days 14+):  19:30 EAT (16:30 UTC)
const EXPERIMENT_WEEKS = [
  { week: 1, label: '12:30 EAT', utcH: 9, utcM: 30 },
  { week: 2, label: '18:30 EAT', utcH: 15, utcM: 30 },
  { week: 3, label: '19:30 EAT', utcH: 16, utcM: 30 },
];

function getEatDateStr(now = new Date()) {
  const eat = new Date(now.getTime() + 3 * 3600 * 1000);
  return eat.toISOString().slice(0, 10);
}

function getDaysSince(startDateStr, currentDateStr) {
  const a = new Date(`${startDateStr}T00:00:00Z`);
  const b = new Date(`${currentDateStr}T00:00:00Z`);
  return Math.max(0, Math.floor((b - a) / (24 * 3600 * 1000)));
}

function loadState() {
  if (fs.existsSync(STATE_PATH)) {
    return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
  }
  return {
    experimentStartDate: getEatDateStr(),
    winningWeekIndex: 2,
    publishedIds: [],
    publishedOverrideIds: [],
    publishedDates: {},
    history: [],
  };
}

function saveState(state) {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
}

function matchesScheduleWindow(now, weekConfig) {
  const nowMin = now.getUTCHours() * 60 + now.getUTCMinutes();
  const targetMin = weekConfig.utcH * 60 + weekConfig.utcM;
  return nowMin >= targetMin - 20 && nowMin <= targetMin + 75;
}

function pickNextPost(bank, overrides, state, todayEat) {
  if (forceIdArg) {
    const found = bank.find(p => p.id === forceIdArg) || (overrides || []).find(o => o.id === forceIdArg);
    return found ? { post: found, isOverride: false } : null;
  }
  const usedOverrides = new Set(state.publishedOverrideIds || []);
  const pendingOverride = (overrides || []).find(o => {
    if (usedOverrides.has(o.id)) return false;
    if (o.scheduledDate && o.scheduledDate !== todayEat) return false;
    return true;
  });
  if (pendingOverride) return { post: pendingOverride, isOverride: true };

  const used = new Set(state.publishedIds || []);
  const next = bank.find(p => !used.has(p.id));
  return next ? { post: next, isOverride: false } : null;
}

async function main() {
  if (!IGNORE_PAUSE && fs.existsSync(PAUSE_IG_PATH)) {
    console.log('=== INSTAGRAM ENGINE PAUSED (PAUSE_INSTAGRAM detected) — 0 posts sent ===');
    return;
  }
  if (!fs.existsSync(BANK_PATH)) {
    throw new Error(`Missing Instagram bank: ${BANK_PATH}`);
  }

  const bank = JSON.parse(fs.readFileSync(BANK_PATH, 'utf8'));
  const overrides = fs.existsSync(OVERRIDE_PATH) ? JSON.parse(fs.readFileSync(OVERRIDE_PATH, 'utf8')) : [];
  const state = loadState();
  const now = new Date();
  const todayEat = getEatDateStr(now);
  const daysElapsed = getDaysSince(state.experimentStartDate, todayEat);
  const weekIdx = daysElapsed < 7 ? 0 : daysElapsed < 14 ? 1 : (state.winningWeekIndex ?? 2);
  const weekConfig = EXPERIMENT_WEEKS[weekIdx] || EXPERIMENT_WEEKS[0];

  console.log(`=== INSTAGRAM DAILY RUNNER (${LIVE ? 'LIVE' : 'DRY RUN'}) ===`);
  console.log(`EAT Date: ${todayEat} | Day #${daysElapsed} | Target Slot: ${weekConfig.label}`);

  if (!IGNORE_SCHEDULE && !matchesScheduleWindow(now, weekConfig)) {
    console.log(`Outside target window (${weekConfig.label}). Skipping.`);
    return;
  }

  if (!FORCE && state.publishedDates?.[todayEat]) {
    console.log(`Already published today (${todayEat}: ${state.publishedDates[todayEat]}). Use --force to override.`);
    return;
  }

  const picked = pickNextPost(bank, overrides, state, todayEat);
  if (!picked) {
    console.log('All Instagram bank posts have been published! Time to generate a fresh batch.');
    return;
  }

  const { post, isOverride } = picked;
  console.log(`Selected: ${post.id} | Style: ${post.visualStyle} | Pillar: ${post.pillar} | Slides: ${post.slides.length}`);
  console.log(`Topic: ${post.topic}`);

  const tmpDir = path.join(os.tmpdir(), `zentech-ig-${post.id}-${Date.now()}`);
  try {
    const renderedPaths = await renderCarouselPost(post, tmpDir);
    console.log(`Rendered ${renderedPaths.length} slides to ${tmpDir}`);

    if (!LIVE) {
      console.log('DRY RUN OK — Caption preview:\n' + post.caption);
      console.log('First comment:', post.firstComment);
      return;
    }

    console.log(`Uploading ${renderedPaths.length} slides to Shopify CDN...`);
    const cdnUrls = await uploadImagesToShopifyCdn(renderedPaths, `ig-${post.id}`);
    console.log(`Uploaded ${cdnUrls.length} slides to Shopify CDN.`);

    const res = await publishToInstagram(
      {
        text: post.caption,
        imageUrls: cdnUrls,
        altTexts: post.altTexts,
        firstComment: post.firstComment,
        refCode: post.id,
        trendAngle: post.pillar,
        format: `carousel-${renderedPaths.length}-${post.visualStyle}`,
      },
      { dryRun: false }
    );

    if (!res.ok) {
      throw new Error(`Instagram publish failed for ${post.id}: ${res.error}`);
    }

    if (isOverride) {
      state.publishedOverrideIds = Array.from(new Set([...(state.publishedOverrideIds || []), post.id]));
    } else {
      state.publishedIds = Array.from(new Set([...(state.publishedIds || []), post.id]));
    }
    state.publishedDates = state.publishedDates || {};
    state.publishedDates[todayEat] = post.id;
    state.history = state.history || [];
    state.history.push({
      id: post.id,
      dateEat: todayEat,
      slotLabel: weekConfig.label,
      visualStyle: post.visualStyle,
      pillar: post.pillar,
      topic: post.topic,
      mediaId: res.entry.id,
      permalink: res.permalink,
      firstCommentId: res.firstCommentId,
      publishedAt: res.entry.publishedAt,
    });
    saveState(state);

    console.log(`SUCCESS! Live Instagram Carousel: ${res.permalink || res.entry.id}`);
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
