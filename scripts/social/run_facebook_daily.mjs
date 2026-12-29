// Zentech Facebook Daily Runner (3-Week Kenya EAT Timing Experiment + Date-Pinned Overrides)
// Usage:
//   node scripts/social/run_facebook_daily.mjs --slot=slot1 --dry-run
//   node scripts/social/run_facebook_daily.mjs --slot=slot1 --date=2027-01-01 --dry-run
//   node scripts/social/run_facebook_daily.mjs --slot=slot1 --live

import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { publishToFacebookPage } from './publisher.mjs';

const BANK_PATH = path.resolve('social_ops/facebook_60_bank.json');
const OVERRIDE_PATH = path.resolve('social_ops/facebook_override.json');
const STATE_PATH = path.resolve('social_ops/state/facebook_state.json');
const PAUSE_FILE = path.resolve('social_ops/state/PAUSE_FACEBOOK');

const args = process.argv.slice(2);
const isLive = args.includes('--live');
const isDryRun = !isLive;
const slotArg = (args.find(a => a.startsWith('--slot=')) || '').split('=')[1] || 'auto';
const dateArg = (args.find(a => a.startsWith('--date=')) || '').split('=')[1] || null;
const cronSlotArg = (args.find(a => a.startsWith('--cron-slot=')) || '').split('=')[1] || null;

// 3-week Kenya EAT timing experiment (UTC times)
// Week 1: 08:00 EAT (05:00 UTC) & 19:30 EAT (16:30 UTC)
// Week 2: 12:45 EAT (09:45 UTC) & 20:15 EAT (17:15 UTC)
// Week 3+: 07:30 EAT (04:30 UTC) & 18:30 EAT (15:30 UTC)
const EXPERIMENT_START = '2026-12-29';

function getEatDateStr(overrideDate) {
  if (overrideDate) return overrideDate;
  const now = new Date();
  const eat = new Date(now.getTime() + 3 * 3600 * 1000);
  return eat.toISOString().slice(0, 10);
}

function getExperimentWeek(eatDateStr) {
  const start = new Date(`${EXPERIMENT_START}T00:00:00Z`);
  const cur = new Date(`${eatDateStr}T00:00:00Z`);
  const diffDays = Math.max(0, Math.floor((cur - start) / 86400000));
  if (diffDays < 7) return 1;
  if (diffDays < 14) return 2;
  return 3;
}

function loadState() {
  if (fs.existsSync(STATE_PATH)) return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
  return { publishedIds: [], history: [] };
}

function saveState(state) {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
}

async function main() {
  if (fs.existsSync(PAUSE_FILE) && isLive) {
    console.log('PAUSE_FACEBOOK file present — skipping live Facebook run.');
    return;
  }

  const eatDate = getEatDateStr(dateArg);
  const week = getExperimentWeek(eatDate);

  // If triggered by cron, ensure this cron slot matches the active week
  if (cronSlotArg) {
    // Expected format: w1_slot1, w1_slot2, w2_slot1, w2_slot2, w3_slot1, w3_slot2
    const m = /^w(\d)_(slot[12])$/.exec(cronSlotArg);
    if (m) {
      const targetWeek = Number(m[1]);
      if (targetWeek !== week) {
        console.log(`Skipping cron ${cronSlotArg}: active experiment week is Week ${week} (${eatDate} EAT).`);
        return;
      }
    }
  }

  const activeSlot = cronSlotArg
    ? (cronSlotArg.endsWith('slot2') ? 'slot2' : 'slot1')
    : (slotArg === 'slot2' ? 'slot2' : 'slot1');

  const bank = JSON.parse(fs.readFileSync(BANK_PATH, 'utf8'));
  const state = loadState();
  const doneSet = new Set(state.publishedIds || []);

  // Check date-pinned or urgent overrides first
  let selected = null;
  let overrideData = null;
  let overrideIdx = -1;
  if (fs.existsSync(OVERRIDE_PATH)) {
    overrideData = JSON.parse(fs.readFileSync(OVERRIDE_PATH, 'utf8'));
    const list = overrideData.overrides || [];
    overrideIdx = list.findIndex(o => !o.consumed && o.scheduledDate === eatDate && (!o.slot || o.slot === activeSlot));
    if (overrideIdx >= 0) {
      selected = list[overrideIdx];
    }
  }

  if (!selected) {
    selected = (bank.posts || []).find(p => !doneSet.has(p.id));
  }

  if (!selected) {
    console.log('All 60 Facebook posts in Month-1 bank have been published.');
    return;
  }

  console.log(`=== FACEBOOK RUNNER (${isLive ? 'LIVE' : 'DRY-RUN'}) ===`);
  console.log(`Date (EAT): ${eatDate} | Week ${week} | Slot: ${activeSlot}`);
  console.log(`Selected: ${selected.id} [${selected.format}] — ${selected.topic}`);
  console.log(`Images (${(selected.imagePaths || []).length}): ${(selected.imagePaths || []).join(', ') || 'text-only'}`);
  console.log(`Has First Comment: ${Boolean(selected.firstComment)}`);

  const result = await publishToFacebookPage(
    {
      text: selected.caption,
      imagePaths: selected.imagePaths || [],
      firstComment: selected.firstComment || null,
      refCode: selected.id,
      trendAngle: selected.topic,
      format: selected.format,
    },
    { dryRun: isDryRun }
  );

  console.log('Result:', JSON.stringify(result, null, 2));
  if (!result.ok) process.exit(1);

  if (isLive) {
    if (overrideIdx >= 0 && overrideData) {
      overrideData.overrides[overrideIdx].consumed = true;
      overrideData.overrides[overrideIdx].publishedAt = new Date().toISOString();
      overrideData.overrides[overrideIdx].postId = result.entry?.id;
      fs.writeFileSync(OVERRIDE_PATH, JSON.stringify(overrideData, null, 2));
    } else {
      state.publishedIds.push(selected.id);
    }
    state.history.push({
      id: selected.id,
      dateEat: eatDate,
      week,
      slot: activeSlot,
      format: selected.format,
      postId: result.entry?.id,
      permalink: result.permalink,
      firstCommentId: result.firstCommentId,
      publishedAt: new Date().toISOString(),
    });
    saveState(state);
    console.log(`Saved facebook_state.json (${state.publishedIds.length}/${bank.posts.length} bank posts done).`);
  }
}

main().catch(err => {
  console.error('Facebook runner failed:', err);
  process.exit(1);
});
