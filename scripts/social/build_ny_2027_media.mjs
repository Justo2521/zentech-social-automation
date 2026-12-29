import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const OUT_DIR = path.resolve('social_ops/special_media');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Editorial minimalist New Year 2027 card (anti-ad, warm paper aesthetic)
function makeSvg(w, h) {
  const isPortrait = h > w;
  const pad = isPortrait ? 84 : 76;
  const titleY = isPortrait ? 310 : 215;
  const yearY = isPortrait ? 495 : 375;
  const ruleY = isPortrait ? 565 : 435;
  const listStartY = isPortrait ? 655 : 515;
  const lineGap = isPortrait ? 82 : 66;
  const footerY = h - 70;

  return `
<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FAF8F3"/>
      <stop offset="100%" stop-color="#F1ECE1"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <rect x="34" y="34" width="${w - 68}" height="${h - 68}" fill="none" stroke="#1E293B" stroke-width="2" opacity="0.16"/>

  <!-- Top kicker -->
  <text x="${pad}" y="${pad + 34}" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" letter-spacing="4" fill="#B45309">NAIROBI  •  JANUARY 1, 2027</text>

  <!-- Main Heading -->
  <text x="${pad}" y="${titleY}" font-family="Georgia, Times New Roman, serif" font-size="${isPortrait ? 78 : 66}" font-weight="700" fill="#0F172A">Happy New Year</text>
  <text x="${pad}" y="${yearY}" font-family="Segoe UI, Arial, sans-serif" font-size="${isPortrait ? 168 : 138}" font-weight="800" fill="#0F172A" letter-spacing="-4">2027</text>

  <!-- Accent bar -->
  <rect x="${pad}" y="${ruleY}" width="140" height="6" rx="3" fill="#D97706"/>

  <!-- Grounded 3-rule tech wish -->
  <text x="${pad}" y="${listStartY}" font-family="Segoe UI, Arial, sans-serif" font-size="${isPortrait ? 34 : 30}" font-weight="700" fill="#1E293B">Wishing every Kenyan builder, hustler &amp; buyer:</text>

  <text x="${pad}" y="${listStartY + lineGap}" font-family="Segoe UI, Arial, sans-serif" font-size="${isPortrait ? 30 : 27}" fill="#334155">1. Devices that last past the first rainy season.</text>
  <text x="${pad}" y="${listStartY + lineGap * 2}" font-family="Segoe UI, Arial, sans-serif" font-size="${isPortrait ? 30 : 27}" fill="#334155">2. Honest receipts, verified serials, zero surprises.</text>
  <text x="${pad}" y="${listStartY + lineGap * 3}" font-family="Segoe UI, Arial, sans-serif" font-size="${isPortrait ? 30 : 27}" fill="#334155">3. Less noise, better tools, stronger wins all year.</text>

  <!-- Footer -->
  <line x1="${pad}" y1="${footerY - 46}" x2="${w - pad}" y2="${footerY - 46}" stroke="#0F172A" stroke-width="1" opacity="0.15"/>
  <text x="${pad}" y="${footerY}" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600" fill="#475569">Thank you for trusting us in 2026.</text>
  <text x="${w - pad}" y="${footerY}" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" letter-spacing="2" fill="#0F172A">ZENTECHELECTRONICS.COM</text>
</svg>`;
}

await sharp(Buffer.from(makeSvg(1080, 1350)))
  .jpeg({ quality: 92 })
  .toFile(path.join(OUT_DIR, 'ny_2027_linkedin.jpg'));

await sharp(Buffer.from(makeSvg(1200, 900)))
  .jpeg({ quality: 92 })
  .toFile(path.join(OUT_DIR, 'ny_2027_x.jpg'));

console.log('Generated ny_2027_linkedin.jpg (1080x1350) and ny_2027_x.jpg (1200x900).');
