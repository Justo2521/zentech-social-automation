import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { createGBPMedia, uploadGBPMediaBytes } from '../gbp_client.mjs';

const BANK_PATH = path.resolve('social_ops/gbp_shop_media_bank.json');
const STATE_PATH = path.resolve('social_ops/state/gbp_media_state.json');

const args = process.argv.slice(2);
const isLive = args.includes('--live');
const isForce = args.includes('--force');
const typeArg = (args.find((a) => a.startsWith('--type=')) || '').split('=')[1]?.toUpperCase() || null;

function getEatDateStr() {
  const eat = new Date(Date.now() + 3 * 3600 * 1000);
  return eat.toISOString().slice(0, 10);
}

function loadState() {
  if (!fs.existsSync(STATE_PATH)) {
    return { uploadedIds: [], lastUploadDate: null, history: [] };
  }
  return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
}

function saveState(state) {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
}

async function main() {
  const bank = JSON.parse(fs.readFileSync(BANK_PATH, 'utf8'));
  const state = loadState();
  const today = getEatDateStr();
  const uploadedSet = new Set(state.uploadedIds || []);

  if (!isForce && state.lastUploadDate === today) {
    console.log(`Already uploaded GBP shop media today (${today}). Skipping.`);
    return;
  }

  const nextItem = bank.items.find(
    (it) => !uploadedSet.has(it.id) && (!typeArg || it.mediaFormat === typeArg)
  );
  if (!nextItem) {
    console.log('No remaining unuploaded GBP shop media items matching filter.');
    return;
  }

  console.log(`--- ZENTECH GBP SHOP MEDIA (${isLive ? 'LIVE' : 'DRY-RUN'}) ---`);
  console.log(`Date (EAT): ${today} | Item: ${nextItem.id} | Format: ${nextItem.mediaFormat} | Category: ${nextItem.category}`);

  if (!isLive) {
    console.log('Dry-run OK. Source:', nextItem.sourceUrl || nextItem.videoPath);
    return;
  }

  let res;
  if (nextItem.mediaFormat === 'PHOTO') {
    res = await createGBPMedia({
      mediaFormat: 'PHOTO',
      category: nextItem.category,
      sourceUrl: nextItem.sourceUrl,
      description: nextItem.description,
    });
  } else {
    const absVideo = path.resolve(nextItem.videoPath);
    if (!fs.existsSync(absVideo)) {
      throw new Error(`Video file missing: ${absVideo}`);
    }
    const buffer = fs.readFileSync(absVideo);
    res = await uploadGBPMediaBytes({
      mediaFormat: 'VIDEO',
      category: nextItem.category,
      buffer,
      contentType: 'video/mp4',
      description: nextItem.description,
    });
  }

  console.log('PUBLISHED GBP MEDIA:', res.name || JSON.stringify(res));
  state.uploadedIds.push(nextItem.id);
  state.lastUploadDate = today;
  state.history.push({
    date: today,
    id: nextItem.id,
    mediaFormat: nextItem.mediaFormat,
    category: nextItem.category,
    gbpName: res.name || null,
    googleUrl: res.googleUrl || null,
  });
  saveState(state);
}

main().catch((err) => {
  console.error('GBP Shop Media Error:', err.message || err);
  process.exit(1);
});
