import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { execFileSync } from 'child_process';

const cat = JSON.parse(fs.readFileSync(path.resolve('social_ops/state/catalog_state.json'), 'utf8'));
const phone = cat.products['samsung-galaxy-a56-8gb-256gb-50mp-5000mah-kenya'];
const outDir = path.resolve('social_ops/queue/2026-12-24-demo');
fs.mkdirSync(outDir, { recursive: true });

// Download real Shopify product image
const imgRes = await fetch(phone.imageUrl);
const rawImgBuf = Buffer.from(await imgRes.arrayBuffer());
const prodCard = await sharp(rawImgBuf)
  .resize(740, 740, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
  .png()
  .toBuffer();

// SCENE 1 (0-4s): Hook + Real Product Visual
const scene1Bg = `
<svg width="1080" height="1920" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0A101F"/>
      <stop offset="100%" stop-color="#0F2922"/>
    </linearGradient>
  </defs>
  <rect width="1080" height="1920" fill="url(#g1)"/>
  <rect x="140" y="540" width="800" height="800" rx="36" fill="#FFFFFF"/>
  <rect x="190" y="210" width="700" height="68" rx="34" fill="#F59E0B"/>
  <text x="540" y="256" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="32" font-weight="bold" fill="#0A101F">NAIROBI TECH PRICE CHECK</text>
  <text x="540" y="365" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="68" font-weight="bold" fill="#FFFFFF">UNDER KSh 45,000?</text>
  <text x="540" y="445" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="40" fill="#94A3B8">Meet the Samsung Galaxy A56 5G</text>
  <rect x="140" y="1400" width="800" height="130" rx="24" fill="#10B981"/>
  <text x="540" y="1482" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="62" font-weight="bold" fill="#062016">KSh 42,500 LIVE</text>
  <text x="540" y="1620" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="30" fill="#CBD5E1">ZENTECH ELECTRONICS KENYA</text>
</svg>`;

const s1Path = path.join(outDir, 'scene1.png');
await sharp(Buffer.from(scene1Bg))
  .composite([{ input: prodCard, top: 570, left: 170 }])
  .png()
  .toFile(s1Path);

// SCENE 2 (4-8s): Verified Specs + Lipa Pole Pole
const scene2Svg = `
<svg width="1080" height="1920" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g2" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0F172A"/>
      <stop offset="100%" stop-color="#1E293B"/>
    </linearGradient>
  </defs>
  <rect width="1080" height="1920" fill="url(#g2)"/>
  <text x="540" y="290" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="bold" letter-spacing="4" fill="#10B981">VERIFIED SPECS</text>
  <text x="540" y="380" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="60" font-weight="bold" fill="#FFFFFF">Samsung Galaxy A56 5G</text>

  <rect x="100" y="470" width="880" height="170" rx="24" fill="#1E293B" stroke="#334155" stroke-width="3"/>
  <text x="150" y="540" font-family="Segoe UI, Arial, sans-serif" font-size="28" fill="#94A3B8">PROCESSOR</text>
  <text x="150" y="600" font-family="Segoe UI, Arial, sans-serif" font-size="40" font-weight="bold" fill="#FFFFFF">Exynos 1580 (4nm) Octa-Core</text>

  <rect x="100" y="675" width="880" height="170" rx="24" fill="#1E293B" stroke="#334155" stroke-width="3"/>
  <text x="150" y="745" font-family="Segoe UI, Arial, sans-serif" font-size="28" fill="#94A3B8">MEMORY &amp; SPEED</text>
  <text x="150" y="805" font-family="Segoe UI, Arial, sans-serif" font-size="40" font-weight="bold" fill="#FFFFFF">8GB / 12GB RAM · UFS 3.1</text>

  <rect x="100" y="880" width="880" height="170" rx="24" fill="#1E293B" stroke="#334155" stroke-width="3"/>
  <text x="150" y="950" font-family="Segoe UI, Arial, sans-serif" font-size="28" fill="#94A3B8">BATTERY &amp; CHARGING</text>
  <text x="150" y="1010" font-family="Segoe UI, Arial, sans-serif" font-size="40" font-weight="bold" fill="#FFFFFF">5000mAh · 45W Fast Charge 2.0</text>

  <rect x="100" y="1085" width="880" height="170" rx="24" fill="#1E293B" stroke="#334155" stroke-width="3"/>
  <text x="150" y="1155" font-family="Segoe UI, Arial, sans-serif" font-size="28" fill="#94A3B8">SELFIE CAMERA</text>
  <text x="150" y="1215" font-family="Segoe UI, Arial, sans-serif" font-size="40" font-weight="bold" fill="#FFFFFF">12MP 10-Bit HDR · 4K@30fps</text>

  <rect x="100" y="1340" width="880" height="160" rx="24" fill="#F59E0B"/>
  <text x="540" y="1408" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="36" font-weight="bold" fill="#0F172A">CASH: KSh 42,500</text>
  <text x="540" y="1465" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="32" font-weight="bold" fill="#0F172A">LIPA POLE POLE AVAILABLE — ASK US</text>
</svg>`;

const s2Path = path.join(outDir, 'scene2.png');
await sharp(Buffer.from(scene2Svg)).png().toFile(s2Path);

// SCENE 3 (8-12s): Bazaar Plaza Proof & CTA
const scene3Svg = `
<svg width="1080" height="1920" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g3" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#062016"/>
      <stop offset="100%" stop-color="#0F172A"/>
    </linearGradient>
  </defs>
  <rect width="1080" height="1920" fill="url(#g3)"/>
  <rect x="90" y="340" width="900" height="1120" rx="36" fill="#0F172A" stroke="#10B981" stroke-width="4"/>

  <text x="540" y="480" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="bold" letter-spacing="4" fill="#10B981">NAIROBI CBD COUNTER</text>
  <text x="540" y="585" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="62" font-weight="bold" fill="#FFFFFF">INSPECT BEFORE</text>
  <text x="540" y="660" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="62" font-weight="bold" fill="#FFFFFF">YOU PAY</text>

  <text x="540" y="770" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="34" fill="#CBD5E1">Verify the sealed box &amp; IMEI</text>
  <text x="540" y="820" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="34" fill="#CBD5E1">right at our Moi Avenue counter.</text>

  <line x1="220" y1="900" x2="860" y2="900" stroke="#334155" stroke-width="2"/>

  <text x="540" y="990" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="38" font-weight="bold" fill="#FFFFFF">The Bazaar Plaza, Moi Avenue</text>
  <text x="540" y="1050" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="34" fill="#94A3B8">10th Floor, Wing A, Suite 1038</text>
  <text x="540" y="1140" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="42" font-weight="bold" fill="#F59E0B">WhatsApp: +254 739 238 917</text>

  <rect x="200" y="1230" width="680" height="120" rx="60" fill="#10B981"/>
  <text x="540" y="1305" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="44" font-weight="bold" fill="#062016">TAP LINK IN BIO</text>
</svg>`;

const s3Path = path.join(outDir, 'scene3.png');
await sharp(Buffer.from(scene3Svg)).png().toFile(s3Path);

// Render 12s 1080x1920 30fps MP4 with smooth Ken Burns zoom on each 4s scene + royalty-free beat
const bgMusic = path.resolve('social_ops/assets/zentech_bg_music.mp3');
const outMp4 = path.join(outDir, 'zentech_a56_motion_demo.mp4');

const filterComplex = [
  `[0:v]scale=1080:1920,zoompan=z='min(zoom+0.0012,1.12)':d=120:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1080x1920:fps=30,setsar=1[v0]`,
  `[1:v]scale=1080:1920,zoompan=z='min(zoom+0.0010,1.10)':d=120:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1080x1920:fps=30,setsar=1[v1]`,
  `[2:v]scale=1080:1920,zoompan=z='min(zoom+0.0010,1.10)':d=120:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1080x1920:fps=30,setsar=1[v2]`,
  `[v0][v1][v2]concat=n=3:v=1:a=0,format=yuv420p[vout]`,
].join(';');

execFileSync('ffmpeg', [
  '-y',
  '-i', s1Path,
  '-i', s2Path,
  '-i', s3Path,
  '-i', bgMusic,
  '-filter_complex', filterComplex,
  '-map', '[vout]',
  '-map', '3:a',
  '-t', '12',
  '-c:v', 'libx264',
  '-preset', 'fast',
  '-crf', '22',
  '-c:a', 'aac',
  '-b:a', '192k',
  '-movflags', '+faststart',
  outMp4,
], { stdio: 'inherit' });

const stat = fs.statSync(outMp4);
console.log('DEMO VIDEO READY:', outMp4, `(${(stat.size / 1024 / 1024).toFixed(2)} MB)`);
