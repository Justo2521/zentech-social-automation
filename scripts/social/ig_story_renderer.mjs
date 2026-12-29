import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const W = 1080;
const H = 1920;

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapText(text, maxChars) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

async function fetchBuf(src) {
  if (!src) return null;
  try {
    if (!/^https?:\/\//i.test(src)) {
      const abs = path.resolve(src);
      return fs.existsSync(abs) ? fs.readFileSync(abs) : null;
    }
    const res = await fetch(src, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch {
    return null;
  }
}

// 1. SPOTLIGHT STORY (Slots 1 & 4 — Live Shopify Price + Real Product Photo)
export async function renderSpotlightStory({ badge, title, priceLabel, note, ctaText, imageUrl, outPath }) {
  const titleLines = wrapText(title, 20);
  const noteLines = wrapText(note, 38);

  const tY = 330;
  const titleSvg = titleLines
    .map((l, i) => `<text x="${W / 2}" y="${tY + i * 74}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="64" font-weight="900" fill="#FFFFFF">${esc(l)}</text>`)
    .join('');

  const priceY = tY + titleLines.length * 74 + 34;
  const cardY = priceY + 115;
  const cardH = 680;
  const noteY = cardY + cardH + 64;
  const noteSvg = noteLines
    .map((l, i) => `<text x="${W / 2}" y="${noteY + i * 42}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="600" fill="#CBD5E1">${esc(l)}</text>`)
    .join('');

  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#090D16"/>
        <stop offset="100%" stop-color="#111C2D"/>
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="20%" r="55%">
        <stop offset="0%" stop-color="rgba(245,184,0,0.22)"/>
        <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
      </radialGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    <rect width="${W}" height="${H}" fill="url(#glow)"/>
    <rect x="${(W - 460) / 2}" y="190" width="460" height="54" rx="27" fill="rgba(245,184,0,0.16)" stroke="#F5B800" stroke-width="2"/>
    <text x="${W / 2}" y="226" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="800" letter-spacing="2" fill="#F5B800">${esc(badge)}</text>
    ${titleSvg}
    <rect x="${(W - 440) / 2}" y="${priceY}" width="440" height="82" rx="41" fill="#F5B800"/>
    <text x="${W / 2}" y="${priceY + 55}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="44" font-weight="900" fill="#090D16">${esc(priceLabel)}</text>
    <rect x="84" y="${cardY}" width="${W - 168}" height="${cardH}" rx="34" fill="#FFFFFF"/>
    ${noteSvg}
    <rect x="84" y="${H - 250}" width="${W - 168}" height="96" rx="24" fill="rgba(16,185,129,0.16)" stroke="#10B981" stroke-width="2"/>
    <text x="${W / 2}" y="${H - 192}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="800" fill="#34D399">${esc(ctaText)}</text>
    <text x="${W / 2}" y="${H - 108}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="700" fill="#94A3B8">The Bazaar Plaza, Moi Ave • WhatsApp +254 739 238 917</text>
  </svg>`;

  const layers = [];
  const buf = await fetchBuf(imageUrl);
  if (buf) {
    const fitted = await sharp(buf).resize(W - 220, cardH - 56, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } }).png().toBuffer();
    layers.push({ input: fitted, left: 110, top: cardY + 28 });
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(Buffer.from(svg)).composite(layers).jpeg({ quality: 90, mozjpeg: true }).toFile(outPath);
  return outPath;
}

// 2. TIP / TAP-BACK STORY (Slot 2 — Clean Magazine Editorial)
export async function renderTipStory({ badge, headline, points = [], footerNote, outPath }) {
  const headLines = wrapText(headline, 20);
  const hY = 340;
  const headSvg = headLines
    .map((l, i) => `<text x="84" y="${hY + i * 76}" font-family="Segoe UI, Arial, sans-serif" font-size="64" font-weight="900" fill="#0F172A">${esc(l)}</text>`)
    .join('');

  let curY = hY + headLines.length * 76 + 54;
  let ptsSvg = '';
  for (let i = 0; i < points.length; i++) {
    const pLines = wrapText(points[i], 34);
    const boxH = Math.max(128, pLines.length * 46 + 64);
    ptsSvg += `
      <rect x="84" y="${curY}" width="${W - 168}" height="${boxH}" rx="26" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
      <rect x="114" y="${curY + 34}" width="54" height="54" rx="14" fill="#059669"/>
      <text x="141" y="${curY + 71}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="900" fill="#FFFFFF">${i + 1}</text>
      ${pLines.map((l, li) => `<text x="192" y="${curY + 62 + li * 46}" font-family="Segoe UI, Arial, sans-serif" font-size="32" font-weight="700" fill="#0F172A">${esc(l)}</text>`).join('')}
    `;
    curY += boxH + 28;
  }

  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" fill="#F7F5F0"/>
    <rect x="84" y="200" width="440" height="54" rx="27" fill="#ECFDF5" stroke="#059669" stroke-width="2"/>
    <text x="304" y="236" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="800" letter-spacing="2" fill="#059669">${esc(badge)}</text>
    ${headSvg}
    ${ptsSvg}
    <rect x="84" y="${H - 270}" width="${W - 168}" height="104" rx="24" fill="#0F172A"/>
    <text x="${W / 2}" y="${H - 208}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="29" font-weight="800" fill="#F5B800">${esc(footerNote)}</text>
    <text x="${W / 2}" y="${H - 110}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="700" fill="#475569">@zentechelectronics_kenya • The Bazaar Plaza, Moi Ave</text>
  </svg>`;

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(Buffer.from(svg)).jpeg({ quality: 90, mozjpeg: true }).toFile(outPath);
  return outPath;
}

// 3. REPLY A OR B BATTLE STORY (Slot 3 — DM Reply Trigger)
export async function renderBattleStory({ headline, aName, aPrice, aImg, bName, bPrice, bImg, outPath }) {
  const headLines = wrapText(headline, 20);
  const hY = 300;
  const headSvg = headLines
    .map((l, i) => `<text x="${W / 2}" y="${hY + i * 70}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="58" font-weight="900" fill="#FFFFFF">${esc(l)}</text>`)
    .join('');

  const topCardY = hY + headLines.length * 70 + 36;
  const cardH = 440;
  const botCardY = topCardY + cardH + 64;

  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0B1120"/>
        <stop offset="100%" stop-color="#1E1B4B"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    <rect x="${(W - 460) / 2}" y="176" width="460" height="52" rx="26" fill="rgba(56,189,248,0.16)" stroke="#38BDF8" stroke-width="2"/>
    <text x="${W / 2}" y="211" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="800" letter-spacing="2" fill="#38BDF8">NAIROBI TECH POLL</text>
    ${headSvg}
    <rect x="84" y="${topCardY}" width="${W - 168}" height="${cardH}" rx="30" fill="#FFFFFF"/>
    <rect x="112" y="${topCardY + 26}" width="84" height="62" rx="16" fill="#38BDF8"/>
    <text x="154" y="${topCardY + 70}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="38" font-weight="900" fill="#0B1120">A</text>
    <text x="216" y="${topCardY + 66}" font-family="Segoe UI, Arial, sans-serif" font-size="32" font-weight="900" fill="#0F172A">${esc(aName.slice(0, 28))}</text>
    <text x="216" y="${topCardY + 106}" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="800" fill="#059669">${esc(aPrice)}</text>

    <circle cx="${W / 2}" cy="${topCardY + cardH + 32}" r="42" fill="#F5B800" stroke="#0B1120" stroke-width="6"/>
    <text x="${W / 2}" y="${topCardY + cardH + 44}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="32" font-weight="900" fill="#0B1120">VS</text>

    <rect x="84" y="${botCardY}" width="${W - 168}" height="${cardH}" rx="30" fill="#FFFFFF"/>
    <rect x="112" y="${botCardY + 26}" width="84" height="62" rx="16" fill="#F5B800"/>
    <text x="154" y="${botCardY + 70}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="38" font-weight="900" fill="#0B1120">B</text>
    <text x="216" y="${botCardY + 66}" font-family="Segoe UI, Arial, sans-serif" font-size="32" font-weight="900" fill="#0F172A">${esc(bName.slice(0, 28))}</text>
    <text x="216" y="${botCardY + 106}" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="800" fill="#059669">${esc(bPrice)}</text>

    <rect x="84" y="${H - 255}" width="${W - 168}" height="98" rx="24" fill="#F5B800"/>
    <text x="${W / 2}" y="${H - 196}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="900" fill="#0B1120">REPLY "A" OR "B" IN DM NOW</text>
    <text x="${W / 2}" y="${H - 108}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="700" fill="#94A3B8">@zentechelectronics_kenya • WhatsApp +254 739 238 917</text>
  </svg>`;

  const layers = [];
  const [bufA, bufB] = await Promise.all([fetchBuf(aImg), fetchBuf(bImg)]);
  if (bufA) {
    const fA = await sharp(bufA).resize(W - 260, cardH - 145, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } }).png().toBuffer();
    layers.push({ input: fA, left: 130, top: topCardY + 125 });
  }
  if (bufB) {
    const fB = await sharp(bufB).resize(W - 260, cardH - 145, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } }).png().toBuffer();
    layers.push({ input: fB, left: 130, top: botCardY + 125 });
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(Buffer.from(svg)).composite(layers).jpeg({ quality: 90, mozjpeg: true }).toFile(outPath);
  return outPath;
}

// 4. NIGHT CLOSER STORY (Slot 5 — LPP / Trade-In / Counter Visit)
export async function renderCloserStory({ badge, headline, subline, lines = [], outPath }) {
  const headLines = wrapText(headline, 18);
  const subLines = wrapText(subline, 34);

  const hY = 440;
  const headSvg = headLines
    .map((l, i) => `<text x="${W / 2}" y="${hY + i * 82}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="68" font-weight="900" fill="${i === headLines.length - 1 ? '#F5B800' : '#FFFFFF'}">${esc(l)}</text>`)
    .join('');

  const sY = hY + headLines.length * 82 + 28;
  const subSvg = subLines
    .map((l, i) => `<text x="${W / 2}" y="${sY + i * 44}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="32" font-weight="500" fill="#CBD5E1">${esc(l)}</text>`)
    .join('');

  const boxY = sY + subLines.length * 44 + 70;
  const boxH = lines.length * 92 + 64;
  const linesSvg = lines
    .map((item, i) => {
      const y = boxY + 66 + i * 92;
      return `
        <text x="130" y="${y}" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="800" letter-spacing="1.5" fill="#F5B800">${esc(item.label)}</text>
        <text x="130" y="${y + 38}" font-family="Segoe UI, Arial, sans-serif" font-size="31" font-weight="700" fill="#FFFFFF">${esc(item.value)}</text>
      `;
    })
    .join('');

  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#06121A"/>
        <stop offset="100%" stop-color="#0F172A"/>
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="24%" r="60%">
        <stop offset="0%" stop-color="rgba(16,185,129,0.25)"/>
        <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
      </radialGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    <rect width="${W}" height="${H}" fill="url(#glow)"/>
    <rect x="${(W - 480) / 2}" y="290" width="480" height="54" rx="27" fill="rgba(16,185,129,0.16)" stroke="#10B981" stroke-width="2"/>
    <text x="${W / 2}" y="326" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="800" letter-spacing="2" fill="#34D399">${esc(badge)}</text>
    ${headSvg}
    ${subSvg}
    <rect x="84" y="${boxY}" width="${W - 168}" height="${boxH}" rx="30" fill="rgba(255,255,255,0.06)" stroke="rgba(245,184,0,0.45)" stroke-width="2"/>
    ${linesSvg}
    <text x="${W / 2}" y="${H - 120}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="700" fill="#94A3B8">@zentechelectronics_kenya • Tap Link in Bio</text>
  </svg>`;

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(Buffer.from(svg)).jpeg({ quality: 90, mozjpeg: true }).toFile(outPath);
  return outPath;
}
