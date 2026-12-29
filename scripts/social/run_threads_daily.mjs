import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { publishThreadChainToThreads } from './publisher.mjs';
import { isR2Configured, putR2Object } from './r2_storage.mjs';

const BANK_PATH = path.resolve('social_ops/threads_60_bank.json');
const OVERRIDE_PATH = path.resolve('social_ops/threads_override.json');
const STATE_PATH = path.resolve('social_ops/state/threads_state.json');
const PAUSE_TH_PATH = path.resolve('social_ops/state/PAUSE_THREADS');

const DRY_RUN = !process.argv.includes('--live');
const forceSlotArg = (process.argv.find(a => a.startsWith('--slot=')) || '').split('=')[1]; // slot1 | slot2
const forceDateArg = (process.argv.find(a => a.startsWith('--date=')) || '').split('=')[1]; // YYYY-MM-DD (dry-run testing)
const ignoreSchedule = process.argv.includes('--ignore-schedule');
const ignorePause = process.argv.includes('--ignore-pause');

// 3-Week EAT Timing Experiment for Threads (UTC = EAT - 3)
// Week 1 (Days 0-6):   08:30 EAT (05:30 UTC) & 13:00 EAT (10:00 UTC)
// Week 2 (Days 7-13):  09:30 EAT (06:30 UTC) & 16:30 EAT (13:30 UTC)
// Week 3 (Days 14-20): 10:30 EAT (07:30 UTC) & 19:00 EAT (16:00 UTC)
// Week 4+ (Days 21+):  Winning pair (default Week 1, editable in threads_state.json)
const EXPERIMENT_WEEKS = [
  { week: 1, label: '08:30 & 13:00 EAT', slot1Utc: { h: 5, m: 30, eat: '08:30 EAT' }, slot2Utc: { h: 10, m: 0, eat: '13:00 EAT' } },
  { week: 2, label: '09:30 & 16:30 EAT', slot1Utc: { h: 6, m: 30, eat: '09:30 EAT' }, slot2Utc: { h: 13, m: 30, eat: '16:30 EAT' } },
  { week: 3, label: '10:30 & 19:00 EAT', slot1Utc: { h: 7, m: 30, eat: '10:30 EAT' }, slot2Utc: { h: 16, m: 0, eat: '19:00 EAT' } },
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

async function uploadImagesToR2(localImages, postId) {
  if (!localImages?.length) return [];
  if (DRY_RUN) {
    return localImages.map((p, i) => `https://r2-dry-run.local/threads/${postId}_${i}_${path.basename(p)}`);
  }
  if (!isR2Configured()) {
    throw new Error('Cloudflare R2 is required to host public HTTPS image URLs for Threads API');
  }
  const urls = [];
  for (let i = 0; i < localImages.length; i++) {
    const abs = path.resolve(localImages[i]);
    if (!fs.existsSync(abs)) throw new Error(`Missing local image: ${abs}`);
    const buf = fs.readFileSync(abs);
    const key = `threads/${postId}_${i}_${path.basename(abs)}`;
    const url = await putR2Object(key, buf, 'image/jpeg');
    urls.push(url);
  }
  return urls;
}

async function main() {
  if (!ignorePause && fs.existsSync(PAUSE_TH_PATH)) {
    console.log('=== THREADS ENGINE PAUSED (PAUSE_THREADS detected) — 0 posts sent ===');
    return;
  }
  if (!fs.existsSync(BANK_PATH)) {
    throw new Error(`Missing Threads bank: ${BANK_PATH}`);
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
    console.log(`Threads cron tick at ${now.toISOString()} — not in active Week ${weekCfg.week} (${weekCfg.label}) window. Skipping.`);
    return;
  }

  const slotKey = `${todayEat}_${activeSlot.slot}`;
  if (!DRY_RUN && state.publishedSlots?.[slotKey]) {
    console.log(`Threads slot ${slotKey} already published (${state.publishedSlots[slotKey]}). Skipping duplicate.`);
    return;
  }

  const selection = pickNextPost(bank, overrides, state, activeSlot.slot, todayEat);
  if (!selection) {
    console.log('All 60 Month-1 Threads posts have been published! Time to generate Month 2.');
    return;
  }

  const { post, isOverride } = selection;
  const uploadedUrls = await uploadImagesToR2(post.localImages || [], post.id);
  const imageUrl = uploadedUrls.length === 1 ? uploadedUrls[0] : null;
  const imageUrls = uploadedUrls.length >= 2 ? uploadedUrls : null;

  console.log(`\n=== THREADS DAILY RUN (${DRY_RUN ? 'DRY RUN' : 'LIVE'}) ===`);
  console.log(`Date (EAT): ${todayEat} | Week ${weekCfg.week} (${weekCfg.label}) | Slot: ${activeSlot.slot} (${activeSlot.eatLabel})`);
  console.log(`Post: ${post.id} | Format: ${post.format} | TopicTag: ${post.topicTag || 'none'} | Override: ${isOverride}`);
  console.log(`Media: ${uploadedUrls.length} image(s) | Poll: ${post.pollOptions?.length || 0} opts | LinkReply: ${Boolean(post.linkReply)}`);
  console.log(`Preview:\n${post.posts[0]}\n`);

  const res = await publishThreadChainToThreads(
    {
      posts: post.posts,
      imageUrl,
      imageUrls,
      pollOptions: post.pollOptions || null,
      topicTag: post.topicTag || null,
      linkReply: post.linkReply || null,
      refCode: `THREADS_${post.id.toUpperCase()}`,
      trendAngle: post.topicTag || 'Kenya Tech',
      format: post.format,
    },
    { dryRun: DRY_RUN }
  );

  if (!res.ok) {
    throw new Error(`Threads publish failed: ${res.error}`);
  }

  console.log('RESULT:', JSON.stringify(res));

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
      id: post.id,
      dateEat: todayEat,
      slot: activeSlot.slot,
      eatLabel: activeSlot.eatLabel,
      week: weekCfg.week,
      format: post.format,
      topicTag: post.topicTag || null,
      rootId: res.rootId,
      postedIds: res.postedIds,
      linkReplyId: res.linkReplyId || null,
      publishedAt: new Date().toISOString(),
    });
    saveState(state);
    console.log(`Saved Threads state -> ${STATE_PATH} (${state.publishedIds.length}/${bank.length} bank posts done)`);
  }
}

main().catch(err => {
  console.error('THREADS RUNNER ERROR:', err.message);
  process.exit(1);
});
