import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { publishThreadToX } from './publisher.mjs';

const BANK_PATH = path.resolve('social_ops/x_90_bank.json');
const OVERRIDE_PATH = path.resolve('social_ops/x_trend_override.json');
const STATE_PATH = path.resolve('social_ops/state/x_state.json');
const PAUSE_X_PATH = path.resolve('social_ops/state/PAUSE_X');

const DRY_RUN = !process.argv.includes('--live');
const forceSlotArg = (process.argv.find(a => a.startsWith('--slot=')) || '').split('=')[1]; // slot1 | slot2 | slot3
const forceDateArg = (process.argv.find(a => a.startsWith('--date=')) || '').split('=')[1]; // YYYY-MM-DD (dry-run testing)
const ignoreSchedule = process.argv.includes('--ignore-schedule');
const ignorePause = process.argv.includes('--ignore-pause');

// 3-Week EAT Timing Experiment for X (UTC hours: EAT = UTC + 3)
// Week 1 (Days 0-6):  08:00 (05:00 UTC), 13:00 (10:00 UTC), 18:30 (15:30 UTC)
// Week 2 (Days 7-13): 07:30 (04:30 UTC), 12:30 (09:30 UTC), 20:00 (17:00 UTC)
// Week 3 (Days 14-20):09:00 (06:00 UTC), 14:00 (11:00 UTC), 17:30 (14:30 UTC)
const EXPERIMENT_WEEKS = [
  {
    week: 1,
    label: '08:00 / 13:00 / 18:30 EAT',
    slots: {
      slot1: { h: 5, m: 0, eat: '08:00 EAT' },
      slot2: { h: 10, m: 0, eat: '13:00 EAT' },
      slot3: { h: 15, m: 30, eat: '18:30 EAT' },
    },
  },
  {
    week: 2,
    label: '07:30 / 12:30 / 20:00 EAT',
    slots: {
      slot1: { h: 4, m: 30, eat: '07:30 EAT' },
      slot2: { h: 9, m: 30, eat: '12:30 EAT' },
      slot3: { h: 17, m: 0, eat: '20:00 EAT' },
    },
  },
  {
    week: 3,
    label: '09:00 / 14:00 / 17:30 EAT',
    slots: {
      slot1: { h: 6, m: 0, eat: '09:00 EAT' },
      slot2: { h: 11, m: 0, eat: '14:00 EAT' },
      slot3: { h: 14, m: 30, eat: '17:30 EAT' },
    },
  },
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

function matchActiveSlot(now, weekCfg) {
  const nowMin = now.getUTCHours() * 60 + now.getUTCMinutes();
  for (const [slot, cfg] of Object.entries(weekCfg.slots)) {
    const target = cfg.h * 60 + cfg.m;
    // Allow -15 to +75 min window for GitHub Actions cron jitter
    if (nowMin >= target - 15 && nowMin <= target + 75) {
      return { slot, eatLabel: cfg.eat };
    }
  }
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
  const next = bank.find(p => p.slot === slot && !used.has(p.id)) || bank.find(p => !used.has(p.id));
  return next ? { post: next, isOverride: false } : null;
}

async function main() {
  if (fs.existsSync(PAUSE_X_PATH) && !ignorePause) {
    console.log('=== X ENGINE PAUSED (PAUSE_X detected) — 0 posts sent ===');
    return;
  }
  if (!fs.existsSync(BANK_PATH)) {
    throw new Error(`Missing X bank: ${BANK_PATH}`);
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
  if (['slot1', 'slot2', 'slot3'].includes(forceSlotArg)) {
    activeSlot = { slot: forceSlotArg, eatLabel: weekCfg.slots[forceSlotArg].eat };
  } else if (ignoreSchedule) {
    activeSlot = { slot: 'slot1', eatLabel: weekCfg.slots.slot1.eat };
  } else {
    activeSlot = matchActiveSlot(now, weekCfg);
  }

  console.log(`=== ZENTECH X AUTOMATION (${DRY_RUN ? 'DRY-RUN' : 'LIVE'}) ===`);
  console.log(`Date (EAT): ${todayEat} | Day #${daysElapsed + 1} | Experiment Week ${weekCfg.week} (${weekCfg.label}) | UTC: ${now.toISOString().slice(11, 16)}`);

  if (!activeSlot) {
    console.log(`Current UTC time is NOT an active X slot for Week ${weekCfg.week}. Exiting cleanly (0 posts).`);
    return;
  }

  const slotKey = `${todayEat}:${activeSlot.slot}`;
  if (state.publishedSlots?.[slotKey] && !DRY_RUN) {
    console.log(`Slot ${slotKey} already published (${state.publishedSlots[slotKey]}). Skipping duplicate.`);
    return;
  }

  const picked = pickNextPost(bank, overrides, state, activeSlot.slot, todayEat);
  if (!picked) {
    console.log('All 90 X Month-1 posts have been published! Time to load Month-2 bank.');
    return;
  }

  const { post, isOverride } = picked;
  const imgPath = post.image ? path.resolve(post.image) : null;
  console.log(`Selected: ${post.id} (${isOverride ? 'TREND OVERRIDE' : 'MONTH-1 BANK'}) | Type: ${post.type} | Tweets: ${post.tweets.length} | LinkReply: ${Boolean(post.linkReply)} | Image: ${post.image || 'none'}`);

  const res = await publishThreadToX(
    {
      tweets: post.tweets,
      localImagePath: imgPath,
      linkReply: post.linkReply || null,
      refCode: post.id.toUpperCase(),
      trendAngle: post.pillar || 'x-general',
      format: `X_W${weekCfg.week}_${(post.type || 'post').toUpperCase()}`,
    },
    { dryRun: DRY_RUN }
  );

  if (!res.ok) {
    console.error(`PUBLISH FAILED for ${post.id}:`, res.error);
    process.exit(1);
  }

  console.log(`SUCCESS (${DRY_RUN ? 'DRY-RUN' : 'LIVE'}): rootId=${res.rootId} | totalTweets=${res.postedIds.length} | linkReplyId=${res.linkReplyId || 'none'}`);

  if (!DRY_RUN) {
    if (isOverride) {
      state.publishedOverrideIds = state.publishedOverrideIds || [];
      state.publishedOverrideIds.push(post.id);
    } else {
      state.publishedIds.push(post.id);
    }
    state.publishedSlots[slotKey] = post.id;
    state.history.push({
      postId: post.id,
      isOverride,
      slot: activeSlot.slot,
      eatDate: todayEat,
      eatWindow: activeSlot.eatLabel,
      experimentWeek: weekCfg.week,
      type: post.type,
      pillar: post.pillar,
      tweetCount: res.postedIds.length,
      hasLinkReply: Boolean(res.linkReplyId),
      rootTweetId: res.rootId,
      publishedAt: new Date().toISOString(),
    });
    saveState(state);
    console.log(`Updated ${STATE_PATH} (${state.publishedIds.length}/${bank.length} bank posts published).`);
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
