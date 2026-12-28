import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { execFileSync } from 'child_process';

const cat = JSON.parse(fs.readFileSync(path.resolve('social_ops/state/catalog_state.json'), 'utf8'));
const phone = cat.products['samsung-galaxy-a56-8gb-256gb-50mp-5000mah-kenya'];
const outDir = path.resolve('social_ops/queue/2026-12-24-demo');
fs.mkdirSync(outDir, { recursive: true });

// 1. Download real product photo and remove pure white background into a crisp floating cutout PNG
const imgRes = await fetch(phone.imageUrl);
const rawBuf = Buffer.from(await imgRes.arrayBuffer());
const { data, info } = await sharp(rawBuf)
  .resize(720, 720, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

// Soft chroma-key white background -> transparent so the phone floats cleanly over dark cinema bg
for (let i = 0; i < data.length; i += 4) {
  const r = data[i], g = data[i + 1], b = data[i + 2];
  if (r > 240 && g > 240 && b > 240) {
    data[i + 3] = 0;
  }
}
const cutoutPath = path.join(outDir, 'a56_cutout.png');
await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toFile(cutoutPath);

// 2. Cinema Studio Backdrop (1080x1920) with radial spotlight glow
const bgPath = path.join(outDir, 'motion_studio_bg.png');
await sharp(Buffer.from(`
<svg width="1080" height="1920" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="spot" cx="50%" cy="44%" r="55%">
      <stop offset="0%" stop-color="#14533D"/>
      <stop offset="55%" stop-color="#0B192C"/>
      <stop offset="100%" stop-color="#050811"/>
    </radialGradient>
  </defs>
  <rect width="1080" height="1920" fill="url(#spot)"/>
  <ellipse cx="540" cy="1160" rx="280" ry="38" fill="#000000" fill-opacity="0.55"/>
  <text x="540" y="180" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="bold" letter-spacing="6" fill="#10B981">ZENTECH ELECTRONICS NAIROBI</text>
  <text x="540" y="255" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="58" font-weight="bold" fill="#FFFFFF">Galaxy A56 5G</text>
</svg>`)).png().toFile(bgPath);

// 3. Kinetic Callout Badges (4 crisp transparent PNG banners that pop in on the beat)
async function makeBadge(file, line1, line2, accent = '#10B981', textCol = '#062016') {
  const svg = `
  <svg width="920" height="220" xmlns="http://www.w3.org/2000/svg">
    <rect x="10" y="10" width="900" height="200" rx="28" fill="#0B1324" fill-opacity="0.92" stroke="${accent}" stroke-width="4"/>
    <rect x="40" y="34" width="840" height="70" rx="16" fill="${accent}"/>
    <text x="460" y="82" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="38" font-weight="bold" fill="${textCol}">${line1}</text>
    <text x="460" y="168" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="bold" fill="#FFFFFF">${line2}</text>
  </svg>`;
  const p = path.join(outDir, file);
  await sharp(Buffer.from(svg)).png().toFile(p);
  return p;
}

const b1 = await makeBadge('b1.png', 'EXYNOS 1580 (4nm) · UFS 3.1', 'Flagship Speed Under KSh 45,000', '#10B981', '#062016');
const b2 = await makeBadge('b2.png', '5000mAh · 45W SUPER FAST CHARGE', '12MP 4K@30fps 10-Bit HDR Selfie', '#38BDF8', '#082F49');
const b3 = await makeBadge('b3.png', 'KSh 42,500 LIVE IN NAIROBI', 'Lipa Pole Pole Available — Ask Us', '#F59E0B', '#0F172A');
const b4 = await makeBadge('b4.png', 'INSPECT SEALED BOX &amp; IMEI', 'Bazaar Plaza, Moi Ave (Suite 1038) · Link in Bio', '#10B981', '#062016');

// 4. Composite 12s 30fps MP4: floating phone cutout (sine wave bobbing) + beat-synced sliding badges + royalty-free beat
const bgMusic = path.resolve('social_ops/assets/zentech_bg_music.mp3');
const outMp4 = path.join(outDir, 'zentech_a56_motion_cutout.mp4');

const filterComplex = [
  `[0:v][1:v]overlay=x=(W-w)/2:y='380+26*sin(2*PI*t/2.4)'[f1]`,
  `[f1][2:v]overlay=x='if(lt(t,0.35), W-(W-80)*(t/0.35), 80)':y=1340:enable='between(t,0,3)'[f2]`,
  `[f2][3:v]overlay=x='if(lt(t,3.35), W-(W-80)*((t-3)/0.35), 80)':y=1340:enable='between(t,3,6)'[f3]`,
  `[f3][4:v]overlay=x='if(lt(t,6.35), W-(W-80)*((t-6)/0.35), 80)':y=1340:enable='between(t,6,9)'[f4]`,
  `[f4][5:v]overlay=x='if(lt(t,9.35), W-(W-80)*((t-9)/0.35), 80)':y=1340:enable='between(t,9,12)',format=yuv420p[vout]`,
].join(';');

execFileSync('ffmpeg', [
  '-y',
  '-loop', '1', '-t', '12', '-r', '30', '-i', bgPath,
  '-loop', '1', '-t', '12', '-r', '30', '-i', cutoutPath,
  '-loop', '1', '-t', '12', '-r', '30', '-i', b1,
  '-loop', '1', '-t', '12', '-r', '30', '-i', b2,
  '-loop', '1', '-t', '12', '-r', '30', '-i', b3,
  '-loop', '1', '-t', '12', '-r', '30', '-i', b4,
  '-i', bgMusic,
  '-filter_complex', filterComplex,
  '-map', '[vout]',
  '-map', '6:a',
  '-t', '12',
  '-c:v', 'libx264',
  '-preset', 'fast',
  '-crf', '21',
  '-c:a', 'aac',
  '-b:a', '192k',
  '-movflags', '+faststart',
  outMp4,
], { stdio: 'inherit' });

const stat = fs.statSync(outMp4);
console.log('MOTION CUTOUT VIDEO READY:', outMp4, `(${(stat.size / 1024 / 1024).toFixed(2)} MB)`);
