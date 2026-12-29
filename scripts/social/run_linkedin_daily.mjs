import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { publishToBufferChannel } from './publisher.mjs';
import { isR2Configured, putR2Object } from './r2_storage.mjs';

const BANK_PATH = path.resolve('social_ops/linkedin_60_bank.json');
const OVERRIDE_PATH = path.resolve('social_ops/linkedin_override.json');
const STATE_PATH = path.resolve('social_ops/state/linkedin_state.json');
const PAUSE_LI_PATH = path.resolve('social_ops/state/PAUSE_LINKEDIN');

const DRY_RUN = !process.argv.includes('--live');
const forceSlotArg = (process.argv.find(a => a.startsWith('--slot=')) || '').split('=')[1]; // slot1 | slot2
const forceDateArg = (process.argv.find(a => a.startsWith('--date=')) || '').split('=')[1]; // YYYY-MM-DD (dry-run testing)
const ignoreSchedule = process.argv.includes('--ignore-schedule');

// 3-Week EAT Timing Experiment (UTC hours: EAT = UTC + 3)
// Week 1 (Days 0-6):  08:30 EAT (05:30 UTC) & 19:30 EAT (16:30 UTC)
// Week 2 (Days 7-13): 07:30 EAT (04:30 UTC) & 12:30 EAT (09:30 UTC)
// Week 3 (Days 14-20):09:30 EAT (06:30 UTC) & 17:30 EAT (14:30 UTC)
// Week 4+ (Days 21+): Winning pair (default 08:30 & 19:30 EAT, editable in linkedin_state.json)
const EXPERIMENT_WEEKS = [
  { week: 1, label: '08:30 & 19:30 EAT', slot1Utc: { h: 5, m: 30, eat: '08:30 EAT' }, slot2Utc: { h: 16, m: 30, eat: '19:30 EAT' } },
  { week: 2, label: '07:30 & 12:30 EAT', slot1Utc: { h: 4, m: 30, eat: '07:30 EAT' }, slot2Utc: { h: 9, m: 30, eat: '12:30 EAT' } },
  { week: 3, label: '09:30 & 17:30 EAT', slot1Utc: { h: 6, m: 30, eat: '09:30 EAT' }, slot2Utc: { h: 14, m: 30, eat: '17:30 EAT' } },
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
  // Allow -15 to +75 min window for GitHub Actions cron jitter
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

  // Alternate visual styles: Slot 1 = analytical (stat_chart / editorial_matrix), Slot 2 = scrappy handwritten
  const isAnalytical = (p) => p.visualType === 'stat_chart' || p.visualType === 'editorial_matrix';
  const isScrappy = (p) => p.visualType === 'scrappy_existing' || p.visualType === 'scrappy_new' || p.visualType === 'scrappy_fallback';

  const picked = slot === 'slot1'
    ? (remaining.find(isAnalytical) || remaining[0])
    : (remaining.find(isScrappy) || remaining[0]);
  return picked ? { post: picked, isOverride: false } : null;
}

async function main() {
  if (fs.existsSync(PAUSE_LI_PATH)) {
    console.log('=== LINKEDIN ENGINE PAUSED (PAUSE_LINKEDIN detected) — 0 posts sent ===');
    return;
  }
  if (!fs.existsSync(BANK_PATH)) {
    throw new Error(`Missing LinkedIn bank: ${BANK_PATH}`);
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

  console.log(`=== ZENTECH LINKEDIN AUTOMATION (${DRY_RUN ? 'DRY-RUN' : 'LIVE'}) ===`);
  console.log(`Date (EAT): ${todayEat} | Day #${daysElapsed + 1} | Experiment Week ${weekCfg.week} (${weekCfg.label}) | UTC: ${now.toISOString().slice(11, 16)}`);

  if (!activeSlot) {
    console.log(`Current UTC time is NOT an active slot for Experiment Week ${weekCfg.week}. Exiting cleanly (0 posts).`);
    return;
  }

  const slotKey = `${todayEat}:${activeSlot.slot}`;
  if (state.publishedSlots?.[slotKey] && !DRY_RUN) {
    console.log(`Slot ${slotKey} already published (${state.publishedSlots[slotKey]}). Skipping duplicate.`);
    return;
  }

  const picked = pickNextPost(bank, overrides, state, activeSlot.slot, todayEat);
  if (!picked) {
    console.log('All 60 LinkedIn Month-1 posts have been published! Time to load Month-2 bank.');
    return;
  }
  const { post, isOverride } = picked;

  console.log(`Selected Post: ${post.id} (${isOverride ? 'DATE OVERRIDE' : 'MONTH-1 BANK'}) | Type: ${post.visualType} | Pillar: ${post.pillar} | Slot: ${activeSlot.slot} (${activeSlot.eatLabel})`);
  console.log(`First Comment: ${post.firstComment}`);

  let imageUrl = post.r2Url || null;
  if (!imageUrl && post.localJpg && fs.existsSync(path.resolve(post.localJpg))) {
    if (!DRY_RUN) {
      if (!isR2Configured()) {
        throw new Error('Cloudflare R2 credentials missing in .env — cannot upload LinkedIn visual to public R2 URL.');
      }
      const buf = fs.readFileSync(path.resolve(post.localJpg));
      imageUrl = await putR2Object(post.r2Key || `linkedin_month1/${path.basename(post.localJpg)}`, buf, 'image/jpeg');
      console.log(`Uploaded to Cloudflare R2: ${imageUrl}`);
    } else {
      imageUrl = `https://r2-dry-run.local/${post.r2Key || path.basename(post.localJpg)}`;
    }
  }
  console.log(`Image URL: ${imageUrl || '(missing)'}`);

  if (!imageUrl) {
    throw new Error(`Post ${post.id} has no imageUrl or localJpg.`);
  }

  const res = await publishToBufferChannel(
    {
      channel: 'linkedin',
      text: post.body,
      imageUrl,
      altText: post.altText,
      firstComment: post.firstComment,
      refCode: post.id.toUpperCase(),
      trendAngle: post.pillar,
      format: `LI_W${weekCfg.week}_${post.visualType.toUpperCase()}`,
    },
    { dryRun: DRY_RUN }
  );

  if (!res.ok) {
    console.error(`PUBLISH FAILED for ${post.id}:`, res.error);
    process.exit(1);
  }

  console.log(`SUCCESS (${DRY_RUN ? 'DRY-RUN' : 'LIVE'}): id=${res.id || res.entry?.id} | firstComment=attached`);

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
      visualType: post.visualType,
      pillar: post.pillar,
      bufferPostId: res.entry?.id || null,
      publishedAt: new Date().toISOString(),
    });
    saveState(state);
    console.log(`Updated ${STATE_PATH} (${state.publishedIds.length}/${bank.length} published).`);
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
