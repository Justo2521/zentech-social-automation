import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { LINKEDIN_PART_1 } from './linkedin_60_part1.mjs';
import { LINKEDIN_PART_2 } from './linkedin_60_part2.mjs';
import { isR2Configured, putR2Object } from './r2_storage.mjs';

const PNG_DIR = path.resolve('social_ops/linkedin_60_media');
const JPG_DIR = path.resolve('social_ops/linkedin_60_jpg');
const BANK_OUT = path.resolve('social_ops/linkedin_60_bank.json');
fs.mkdirSync(JPG_DIR, { recursive: true });

const ALL_60 = [...LINKEDIN_PART_1, ...LINKEDIN_PART_2];
const hasR2 = isR2Configured();
console.log(`Packaging 60 LinkedIn visuals to crisp JPEGs... (local R2 configured: ${hasR2})`);

const bank = [];
let totalBytes = 0;

for (const p of ALL_60) {
  const num = p.id.replace('li-', '');
  let localPng;
  if (p.visualType === 'stat_chart') localPng = path.join(PNG_DIR, `post_${num}_stat.png`);
  else if (p.visualType === 'editorial_matrix') localPng = path.join(PNG_DIR, `post_${num}_matrix.png`);
  else localPng = path.join(PNG_DIR, `post_${num}_scrappy.png`);

  if (!fs.existsSync(localPng)) {
    throw new Error(`Missing visual for ${p.id}: ${localPng}`);
  }

  const jpgRel = `social_ops/linkedin_60_jpg/post_${num}.jpg`;
  const jpgAbs = path.resolve(jpgRel);
  const jpgBuf = await sharp(localPng).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
  fs.writeFileSync(jpgAbs, jpgBuf);
  totalBytes += jpgBuf.length;

  const r2Key = `linkedin_month1/post_${num}.jpg`;
  let r2Url = null;
  if (hasR2) {
    r2Url = await putR2Object(r2Key, jpgBuf, 'image/jpeg');
  }

  bank.push({
    id: p.id,
    pillar: p.pillar,
    visualType: p.visualType,
    altText: p.altText,
    body: p.body,
    firstComment: p.firstComment,
    localJpg: jpgRel,
    r2Key,
    r2Url,
  });
}

fs.writeFileSync(BANK_OUT, JSON.stringify(bank, null, 2));
console.log(`DONE: ${bank.length} posts written to ${BANK_OUT} | Total JPEG size: ${(totalBytes / (1024 * 1024)).toFixed(2)} MB | R2 pre-uploaded: ${hasR2}`);
