import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { publishThreadToBluesky } from './publisher.mjs';

const BANK_PATH = path.resolve('social_ops/bluesky_60_bank.json');
const OVERRIDE_PATH = path.resolve('social_ops/bluesky_override.json');
const STATE_PATH = path.resolve('social_ops/state/bluesky_state.json');
const PAUSE_BSKY_PATH = path.resolve('social_ops/state/PAUSE_BLUESKY');

const DRY_RUN = !process.argv.includes('--live');
const forceSlotArg = (process.argv.find(a => a.startsWith('--slot=')) || '').split('=')[1]; // slot1 | slot2
const forceDateArg = (process.argv.find(a => a.startsWith('--date=')) || '').split('=')[1]; // YYYY-MM-DD (dry-run testing)
const ignoreSchedule = process.argv.includes('--ignore-schedule');
const ignorePause = process.argv.includes('--ignore-pause');

// 3-Week EAT Timing Experiment for Bluesky (UTC = EAT - 3)
// Week 1 (Days 0-6):   08:45 EAT (05:45 UTC) & 13:15 EAT (10:15 UTC)
// Week 2 (Days 7-13):  10:00 EAT (07:00 UTC) & 17:00 EAT (14:00 UTC)
// Week 3 (Days 14-20): 11:30 EAT (08:30 UTC) & 20:00 EAT (17:00 UTC)
// Week 4+ (Days 21+):  Winning pair (default Week 1, editable in bluesky_state.json)
const EXPERIMENT_WEEKS = [
  { week: 1, label: '08:45 & 13:15 EAT', slot1Utc: { h: 5, m: 45, eat: '08:45 EAT' }, slot2Utc: { h: 10, m: 15, eat: '13:15 EAT' } },
  { week: 2, label: '10:00 & 17:00 EAT', slot1Utc: { h: 7, m: 0, eat: '10:00 EAT' }, slot2Utc: { h: 14, m: 0, eat: '17:00 EAT' } },
  { week: 3, label: '11:30 & 20:00 EAT', slot1Utc: { h: 8, m: 30, eat: '11:30 EAT' }, slot2Utc: { h: 17, m: 0, eat: '20:00 EAT' } },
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
    winningWeekIndex: 0,
    publishedIds: [],
    publishedOverrideIds: [],
    publishedSlots: {},
    history: [],
  };
}

function saveState(state) {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
}

function matchActiveSlot(now, weekConfig) {
  const nowMin = now.getUTCHours() * 60 + now.getUTCMinutes();
  const s1Min = weekConfig.slot1Utc.h * 60 + weekConfig.slot1Utc.m;
  const s2Min = weekConfig.slot2Utc.h * 60 + weekConfig.slot2Utc.m;
  if (nowMin >= s1Min - 15 && nowMin <= s1Min + 75) return { slot: 'slot1', eatLabel: weekConfig.slot1Utc.eat };
  if (nowMin >= s2Min - 15 && nowMin <= s2Min + 75) return { slot: 'slot2', eatLabel: weekConfig.slot2Utc.eat };
  return null;
}

function pickNextPost(bank, overrides, state, slot, todayEat) {
  const usedOverrides = new Set(state.publishedOverrideIds || []);
  const pendingOverride = (overrides || []).find(o => {
    if (usedOverrides.has(o.id)) return false;
    if (o.scheduledDate && o.scheduledDate !== todayEat) return false;
    if (o.slot && o.slot !== slot) return false;
    return true;
  });
  if (pendingOverride) return { post: pendingOverride, isOverride: true };

  const used = new Set(state.publishedIds || []);
  const remaining = bank.filter(p => !used.has(p.id));
  if (!remaining.length) return null;

  const picked = remaining.find(p => p.slotHint === slot) || remaining[0];
  return picked ? { post: picked, isOverride: false } : null;
}

async function main() {
  if (!ignorePause && fs.existsSync(PAUSE_BSKY_PATH)) {
    console.log('=== BLUESKY ENGINE PAUSED (PAUSE_BLUESKY detected) — 0 posts sent ===');
    return;
  }
  if (!fs.existsSync(BANK_PATH)) {
    throw new Error(`Missing Bluesky bank: ${BANK_PATH}`);
  }

  const bank = JSON.parse(fs.readFileSync(BANK_PATH, 'utf8'));
  const overrides = fs.existsSync(OVERRIDE_PATH) ? JSON.parse(fs.readFileSync(OVERRIDE_PATH, 'utf8')) : [];
  const state = loadState();
  const now = new Date();
  const todayEat = (DRY_RUN && forceDateArg) ? forceDateArg : getEatDateStr(now);
  const daysElapsed = getDaysSince(state.experimentStartDate, todayEat);
  const weekIdx = daysElapsed < 21 ? Math.floor(daysElapsed / 7) : (state.winningWeekIndex || 0);
  const weekCfg = EXPERIMENT_WEEKS[weekIdx] || EXPERIMENT_WEEKS[0];

  let activeSlot = null;
  if (forceSlotArg === 'slot1' || forceSlotArg === 'slot2') {
    activeSlot = {
      slot: forceSlotArg,
      eatLabel: forceSlotArg === 'slot1' ? weekCfg.slot1Utc.eat : weekCfg.slot2Utc.eat,
    };
  } else if (ignoreSchedule) {
    activeSlot = { slot: 'slot1', eatLabel: weekCfg.slot1Utc.eat };
  } else {
    activeSlot = matchActiveSlot(now, weekCfg);
  }

  if (!activeSlot) {
    console.log(`Bluesky cron tick at ${now.toISOString()} — not in active Week ${weekCfg.week} (${weekCfg.label}) window. Skipping.`);
    return;
  }

  const slotKey = `${todayEat}_${activeSlot.slot}`;
  if (!DRY_RUN && state.publishedSlots?.[slotKey]) {
    console.log(`Bluesky slot ${slotKey} already published (${state.publishedSlots[slotKey]}). Skipping duplicate.`);
    return;
  }

  const selection = pickNextPost(bank, overrides, state, activeSlot.slot, todayEat);
  if (!selection) {
    console.log('All 60 Month-1 Bluesky posts have been published! Time to generate Month 2.');
    return;
  }

  const { post, isOverride } = selection;

  console.log(`\n=== BLUESKY DAILY RUN (${DRY_RUN ? 'DRY RUN' : 'LIVE'}) ===`);
  console.log(`Date (EAT): ${todayEat} | Week ${weekCfg.week} (${weekCfg.label}) | Slot: ${activeSlot.slot} (${activeSlot.eatLabel})`);
  console.log(`Post: ${post.id} | Format: ${post.format} | Pillar: ${post.pillar} | Parts: ${post.posts.length} | Images: ${post.localImages?.length || 0} | LinkCard: ${Boolean(post.linkCard)} | Override: ${isOverride}`);
  console.log(`Hook: ${post.posts[0].slice(0, 140)}`);

  const res = await publishThreadToBluesky(
    {
      posts: post.posts,
      localImages: post.localImages || null,
      linkCard: post.linkCard || null,
      refCode: post.id.toUpperCase(),
      trendAngle: post.pillar,
      format: post.format,
    },
    { dryRun: DRY_RUN }
  );

  if (!res.ok) {
    console.error(`BLUESKY PUBLISH FAILED:`, res.error);
    process.exit(1);
  }

  console.log(`SUCCESS | Root ID: ${res.rootId} | URL: ${res.rootUrl || 'dry-run'} | Parts posted: ${res.posted.length}`);

  if (!DRY_RUN) {
    if (isOverride) {
      state.publishedOverrideIds = state.publishedOverrideIds || [];
      state.publishedOverrideIds.push(post.id);
    } else {
      state.publishedIds = state.publishedIds || [];
      state.publishedIds.push(post.id);
    }
    state.publishedSlots = state.publishedSlots || {};
    state.publishedSlots[slotKey] = post.id;
    state.history = state.history || [];
    state.history.push({
      dateEat: todayEat,
      slot: activeSlot.slot,
      eatLabel: activeSlot.eatLabel,
      week: weekCfg.week,
      postId: post.id,
      format: post.format,
      pillar: post.pillar,
      rootId: res.rootId,
      url: res.rootUrl,
      parts: res.posted.length,
      publishedAt: new Date().toISOString(),
    });
    saveState(state);
    console.log(`State saved (${state.publishedIds.length}/60 bank posts completed).`);
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
