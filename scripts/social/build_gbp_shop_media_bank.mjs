import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import sharp from 'sharp';
import { uploadImagesToShopifyCdn } from './shopify_cdn_upload.mjs';

const SOURCE_DIR = 'C:\\Users\\admin\\Desktop\\zentech videos and photos';
const TMP_PHOTO_DIR = path.resolve('social_ops/state/_tmp_gbp_photos');
const VIDEO_OUT_DIR = path.resolve('social_ops/gbp_shop_videos');
const BANK_PATH = path.resolve('social_ops/gbp_shop_media_bank.json');

const TARGET_PHOTOS = 45;
const TARGET_VIDEOS = 15;

fs.mkdirSync(TMP_PHOTO_DIR, { recursive: true });
fs.mkdirSync(VIDEO_OUT_DIR, { recursive: true });

function listFilesRecursive(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFilesRecursive(full));
    else out.push(full);
  }
  return out;
}

const allFiles = listFilesRecursive(SOURCE_DIR).sort();
const allPhotos = allFiles.filter((f) => /\.(jpe?g|png)$/i.test(f));
const allVideos = allFiles.filter((f) => /\.(mp4|mov)$/i.test(f));

console.log(`Source scan: ${allPhotos.length} photos, ${allVideos.length} videos`);

// 1) Pick 45 evenly spaced high-res real shop photos (>= 720px on both sides)
const step = Math.max(1, Math.floor(allPhotos.length / (TARGET_PHOTOS + 10)));
const chosenPhotos = [];
for (let i = 0; i < allPhotos.length && chosenPhotos.length < TARGET_PHOTOS; i += step) {
  const src = allPhotos[i];
  try {
    const meta = await sharp(src).metadata();
    const w = meta.width || 0;
    const h = meta.height || 0;
    if (Math.min(w, h) < 720) continue;
    const idx = String(chosenPhotos.length + 1).padStart(2, '0');
    const outPath = path.join(TMP_PHOTO_DIR, `zentech-nairobi-shop-photo-${idx}.jpg`);
    await sharp(src)
      .rotate() // auto-orient EXIF
      .resize({ width: 1400, height: 1400, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 86, mozjpeg: true })
      .toFile(outPath);
    chosenPhotos.push({
      idx,
      srcName: path.basename(src),
      localPath: outPath,
    });
  } catch {
    // skip unreadable image
  }
}

console.log(`Prepared ${chosenPhotos.length} optimized shop photos. Uploading to Shopify CDN...`);
const photoItems = [];
const BATCH = 5;
for (let i = 0; i < chosenPhotos.length; i += BATCH) {
  const slice = chosenPhotos.slice(i, i + BATCH);
  const urls = await uploadImagesToShopifyCdn(
    slice.map((p) => p.localPath),
    'zentech-gbp-shop'
  );
  for (let j = 0; j < slice.length; j++) {
    const p = slice[j];
    const url = urls[j];
    if (!url) continue;
    const categories = ['PRODUCT', 'INTERIOR', 'AT_WORK', 'ADDITIONAL'];
    photoItems.push({
      id: `gbp-photo-${p.idx}`,
      mediaFormat: 'PHOTO',
      category: categories[photoItems.length % categories.length],
      sourceUrl: url,
      sourceFile: p.srcName,
      description: 'Zentech Electronics Kenya — The Bazaar Plaza, Moi Avenue, 10th Floor, Suite 1038, Nairobi CBD',
    });
  }
  console.log(`  Uploaded ${Math.min(i + BATCH, chosenPhotos.length)}/${chosenPhotos.length} photos`);
}

// Clean up temp photo dir
fs.rmSync(TMP_PHOTO_DIR, { recursive: true, force: true });

// 2) Transcode up to 15 real shop videos to <= 28.5s, 720p H.264 MP4 (< 8 MB)
const chosenVideos = allVideos.slice(0, TARGET_VIDEOS);
const videoItems = [];
for (let i = 0; i < chosenVideos.length; i++) {
  const src = chosenVideos[i];
  const idx = String(i + 1).padStart(2, '0');
  const outName = `gbp-shop-video-${idx}.mp4`;
  const outRel = `social_ops/gbp_shop_videos/${outName}`;
  const outAbs = path.resolve(outRel);

  if (!fs.existsSync(outAbs)) {
    console.log(`Transcoding video ${idx}/${chosenVideos.length}: ${path.basename(src)} -> ${outName}`);
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-i', src,
        '-t', '28.5',
        '-vf', "scale='min(720,iw)':-2",
        '-c:v', 'libx264',
        '-preset', 'fast',
        '-crf', '28',
        '-pix_fmt', 'yuv420p',
        '-c:a', 'aac',
        '-b:a', '96k',
        '-movflags', '+faststart',
        outAbs,
      ],
      { stdio: 'pipe' }
    );
  }
  const sizeMb = +(fs.statSync(outAbs).size / (1024 * 1024)).toFixed(2);
  console.log(`  Ready: ${outName} (${sizeMb} MB)`);
  videoItems.push({
    id: `gbp-video-${idx}`,
    mediaFormat: 'VIDEO',
    category: 'ADDITIONAL',
    videoPath: outRel,
    sizeMb,
    sourceFile: path.basename(src),
    description: 'Inside Zentech Electronics Kenya — The Bazaar Plaza, Moi Avenue, 10th Floor, Suite 1038, Nairobi CBD',
  });
}

// 3) Interleave: 2 photos -> 1 video (gives steady variety)
const items = [];
let pi = 0;
let vi = 0;
while (pi < photoItems.length || vi < videoItems.length) {
  if (pi < photoItems.length) items.push(photoItems[pi++]);
  if (pi < photoItems.length) items.push(photoItems[pi++]);
  if (vi < videoItems.length) items.push(videoItems[vi++]);
}

const bank = {
  generatedAt: new Date().toISOString(),
  sourceFolder: SOURCE_DIR,
  totalItems: items.length,
  photos: photoItems.length,
  videos: videoItems.length,
  items,
};

fs.writeFileSync(BANK_PATH, JSON.stringify(bank, null, 2));
console.log(`\nSaved ${BANK_PATH}: ${items.length} total items (${photoItems.length} photos, ${videoItems.length} videos).`);
