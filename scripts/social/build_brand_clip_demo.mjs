import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { execFileSync } from 'child_process';

const outDir = path.resolve('social_ops/queue/2026-12-24-demo');
const rawClip = path.join(outDir, 'samsung_a56_official_raw.mp4');
const bgMusic = path.resolve('social_ops/assets/zentech_bg_music.mp3');
const overlayPath = path.join(outDir, 'zentech_commercial_overlay.png');
const outMp4 = path.join(outDir, 'zentech_a56_official_commercial.mp4');

// Transparent 1080x1920 commercial overlay (stays cleanly inside TikTok/Reels/Shorts safe zones)
const overlaySvg = `
<svg width="1080" height="1920" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="topFade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#000000" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="botFade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="45%" stop-color="#000000" stop-opacity="0.78"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.92"/>
    </linearGradient>
  </defs>

  <!-- Subtle cinematic top & bottom vignette -->
  <rect x="0" y="0" width="1080" height="360" fill="url(#topFade)"/>
  <rect x="0" y="1280" width="1080" height="640" fill="url(#botFade)"/>

  <!-- Top Brand + Hook Pill -->
  <rect x="110" y="135" width="860" height="84" rx="42" fill="#0F172A" fill-opacity="0.86" stroke="#F59E0B" stroke-width="3"/>
  <text x="540" y="190" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="bold" letter-spacing="2" fill="#FFFFFF">SAMSUNG GALAXY A56 5G · NAIROBI</text>

  <!-- Bottom Commercial Price & Trust Card -->
  <rect x="70" y="1365" width="940" height="295" rx="28" fill="#0B1324" fill-opacity="0.88" stroke="#10B981" stroke-width="3"/>

  <rect x="105" y="1395" width="410" height="82" rx="16" fill="#10B981"/>
  <text x="310" y="1450" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="44" font-weight="bold" fill="#062016">KSh 42,500</text>

  <rect x="535" y="1395" width="440" height="82" rx="16" fill="#F59E0B"/>
  <text x="755" y="1447" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="bold" fill="#0F172A">LIPA POLE POLE AVAILABLE</text>

  <text x="540" y="1542" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="bold" fill="#FFFFFF">Inspect Sealed Box &amp; IMEI Before Paying</text>
  <text x="540" y="1590" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="27" fill="#CBD5E1">The Bazaar Plaza, Moi Ave · 10th Flr, Suite 1038</text>
  <text x="540" y="1635" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="bold" fill="#F59E0B">WhatsApp +254 739 238 917 · Link in Bio</text>
</svg>`;

await sharp(Buffer.from(overlaySvg)).png().toFile(overlayPath);

// Composite: blurred full-bleed 9:16 background + sharp centered official Samsung 16:9 clip + transparent Zentech overlay + royalty-free beat
const filterComplex = [
  '[0:v]split=2[bg][fg]',
  '[bg]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=24:6[bgblur]',
  '[fg]scale=1080:-2:force_original_aspect_ratio=decrease[fgscaled]',
  '[bgblur][fgscaled]overlay=(W-w)/2:(H-h)/2[vid]',
  '[vid][1:v]overlay=0:0,format=yuv420p[vout]',
].join(';');

execFileSync('ffmpeg', [
  '-y',
  '-ss', '3',
  '-t', '15',
  '-i', rawClip,
  '-i', overlayPath,
  '-i', bgMusic,
  '-filter_complex', filterComplex,
  '-map', '[vout]',
  '-map', '2:a',
  '-t', '15',
  '-c:v', 'libx264',
  '-preset', 'fast',
  '-crf', '21',
  '-c:a', 'aac',
  '-b:a', '192k',
  '-movflags', '+faststart',
  outMp4,
], { stdio: 'inherit' });

const stat = fs.statSync(outMp4);
console.log('COMMERCIAL VIDEO READY:', outMp4, `(${(stat.size / 1024 / 1024).toFixed(2)} MB)`);
