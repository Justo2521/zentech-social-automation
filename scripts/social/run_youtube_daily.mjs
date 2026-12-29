// Zentech YouTube Shorts Daily Runner (1/Day · 3-Week Kenya EAT Timing Experiment)
// Usage:
//   node scripts/social/run_youtube_daily.mjs --dry-run
//   node scripts/social/run_youtube_daily.mjs --live
//   node scripts/social/run_youtube_daily.mjs --cron-slot=w1_slot1 --live

import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { publishToYouTubeShorts } from './publisher.mjs';

const BANK_PATH = path.resolve('social_ops/youtube_shorts_bank.json');
const OVERRIDE_PATH = path.resolve('social_ops/youtube_override.json');
const STATE_PATH = path.resolve('social_ops/state/youtube_state.json');
const PAUSE_FILE = path.resolve('social_ops/state/PAUSE_YOUTUBE');

const args = process.argv.slice(2);
const isLive = args.includes('--live');
const isForce = args.includes('--force');
const isDryRun = !isLive;
const dateArg = (args.find(a => a.startsWith('--date=')) || '').split('=')[1] || null;
const cronSlotArg = (args.find(a => a.startsWith('--cron-slot=')) || '').split('=')[1] || null;

// 3-week Kenya EAT timing experiment (1 Short/day)
// Week 1: 12:30 EAT (09:30 UTC)
// Week 2: 18:30 EAT (15:30 UTC)
// Week 3+: 19:30 EAT (16:30 UTC)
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
    console.log('PAUSE_YOUTUBE file present — skipping live YouTube Shorts run.');
    return;
  }

  const eatDate = getEatDateStr(dateArg);
  const week = getExperimentWeek(eatDate);

  if (cronSlotArg) {
    const m = /^w(\d)_slot1$/.exec(cronSlotArg);
    if (m && Number(m[1]) !== week) {
      console.log(`Skipping cron ${cronSlotArg}: active experiment week is Week ${week} (${eatDate} EAT).`);
      return;
    }
  }

  const bank = JSON.parse(fs.readFileSync(BANK_PATH, 'utf8'));
  const state = loadState();
  const doneSet = new Set(state.publishedIds || []);

  // Prevent double-posting on the same EAT date (unless --force)
  if (isLive && !isForce && (state.history || []).some(h => h.dateEat === eatDate)) {
    console.log(`Already published a YouTube Short for ${eatDate} EAT — skipping.`);
    return;
  }

  let selected = null;
  let overrideData = null;
  let overrideIdx = -1;
  if (fs.existsSync(OVERRIDE_PATH)) {
    overrideData = JSON.parse(fs.readFileSync(OVERRIDE_PATH, 'utf8'));
    const list = overrideData.overrides || [];
    overrideIdx = list.findIndex(o => !o.consumed && o.scheduledDate === eatDate);
    if (overrideIdx >= 0) selected = list[overrideIdx];
  }

  if (!selected) {
    selected = (bank.posts || []).find(p => !doneSet.has(p.id));
  }

  if (!selected) {
    console.log('All YouTube Shorts in bank have been published.');
    return;
  }

  let absVideo = path.resolve(selected.videoPath);
  if (!fs.existsSync(absVideo)) {
    const { getR2Buffer } = await import('./r2_storage.mjs');
    const r2Key = selected.r2Key || `yt_shorts_media/${path.basename(selected.videoPath)}`;
    console.log(`Downloading ${r2Key} from Cloudflare R2...`);
    const buf = await getR2Buffer(r2Key);
    if (!buf) {
      console.error(`Missing video file locally and in R2 (${r2Key})`);
      process.exit(1);
    }
    fs.mkdirSync(path.dirname(absVideo), { recursive: true });
    fs.writeFileSync(absVideo, buf);
    console.log(`Downloaded ${(buf.length / 1048576).toFixed(2)} MB to ${selected.videoPath}`);
  }

  console.log(`=== YOUTUBE SHORTS RUNNER (${isLive ? 'LIVE' : 'DRY-RUN'}) ===`);
  console.log(`Date (EAT): ${eatDate} | Week ${week}`);
  console.log(`Selected: ${selected.id} [${selected.pillar}] — ${selected.title}`);
  console.log(`Video: ${selected.videoPath} (${selected.durationSec || '?'}s)`);

  const result = await publishToYouTubeShorts(
    {
      title: selected.title,
      description: selected.description,
      tags: selected.tags || [],
      firstComment: selected.firstComment || null,
      localVideoPath: selected.videoPath,
      refCode: selected.id,
      trendAngle: selected.topic,
      format: 'SHORT_MP4',
    },
    { dryRun: isDryRun }
  );

  console.log('Result:', JSON.stringify(result, null, 2));
  if (!result.ok) process.exit(1);

  if (isLive) {
    if (overrideIdx >= 0 && overrideData) {
      overrideData.overrides[overrideIdx].consumed = true;
      overrideData.overrides[overrideIdx].publishedAt = new Date().toISOString();
      overrideData.overrides[overrideIdx].videoId = result.entry?.id;
      fs.writeFileSync(OVERRIDE_PATH, JSON.stringify(overrideData, null, 2));
    } else {
      state.publishedIds.push(selected.id);
    }
    state.history.push({
      id: selected.id,
      dateEat: eatDate,
      week,
      pillar: selected.pillar,
      videoId: result.entry?.id,
      url: result.entry?.url,
      publishedAt: new Date().toISOString(),
    });
    saveState(state);
    console.log(`Saved youtube_state.json (${state.publishedIds.length}/${bank.posts.length} Shorts done).`);
  }
}

main().catch(err => {
  console.error('YouTube Shorts runner failed:', err);
  process.exit(1);
});
