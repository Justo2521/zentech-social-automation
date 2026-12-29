import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

// Pinterest Gold Standard 2:3 Vertical Aspect Ratio
const W = 1000;
const H = 1500;
// Bottom 140px kept clean of critical copy so Pinterest's native link pill never clips text.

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

// 1. EDITORIAL PRODUCT SPOTLIGHT (Evergreen — Clean Magazine Light Theme)
export async function renderEditorialPin({
  kicker = 'NAIROBI TECH GUIDE',
  headline,
  subtitle,
  chips = [],
  ctaLabel = 'Tap link for live Nairobi price',
  imageUrl,
  outPath,
}) {
  const headLines = wrapText(headline, 20).slice(0, 3);
  const subLines = wrapText(subtitle, 42).slice(0, 2);

  const headY = 175;
  const headSvg = headLines
    .map(
      (l, i) =>
        `<text x="${W / 2}" y="${headY + i * 66}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="56" font-weight="900" fill="#0F172A">${esc(l)}</text>`
    )
    .join('');

  const subY = headY + headLines.length * 66 + 18;
  const subSvg = subLines
    .map(
      (l, i) =>
        `<text x="${W / 2}" y="${subY + i * 36}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="600" fill="#475569">${esc(l)}</text>`
    )
    .join('');

  const cardY = subY + subLines.length * 36 + 34;
  const cardH = 600;

  const chipY = cardY + cardH + 34;
  const chipList = chips.slice(0, 3);
  const chipW = Math.floor((W - 140 - (chipList.length - 1) * 16) / Math.max(1, chipList.length));
  const chipsSvg = chipList
    .map((c, i) => {
      const x = 70 + i * (chipW + 16);
      const lines = wrapText(c, 16).slice(0, 2);
      const ty = lines.length === 1 ? chipY + 46 : chipY + 34;
      return `
        <rect x="${x}" y="${chipY}" width="${chipW}" height="76" rx="18" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
        ${lines
          .map(
            (l, li) =>
              `<text x="${x + chipW / 2}" y="${ty + li * 26}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="800" fill="#0F172A">${esc(l)}</text>`
          )
          .join('')}
      `;
    })
    .join('');

  const ctaY = Math.min(chipY + 106, H - 230);

  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#F8FAFC"/>
        <stop offset="100%" stop-color="#EEF2F6"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    <rect x="0" y="0" width="${W}" height="14" fill="#F5B800"/>

    <rect x="${(W - 360) / 2}" y="66" width="360" height="46" rx="23" fill="#0F172A"/>
    <text x="${W / 2}" y="97" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="800" letter-spacing="2" fill="#F5B800">${esc(kicker)}</text>

    ${headSvg}
    ${subSvg}

    <rect x="70" y="${cardY}" width="${W - 140}" height="${cardH}" rx="32" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
    ${chipsSvg}

    <rect x="140" y="${ctaY}" width="${W - 280}" height="74" rx="37" fill="#0F172A"/>
    <text x="${W / 2}" y="${ctaY + 46}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="800" fill="#FFFFFF">${esc(ctaLabel)}</text>

    <text x="${W / 2}" y="${ctaY + 112}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#64748B">ZENTECH ELECTRONICS KENYA • ZENTECHELECTRONICS.COM</text>
  </svg>`;

  const layers = [];
  const buf = await fetchBuf(imageUrl);
  if (buf) {
    const fitted = await sharp(buf)
      .resize(W - 220, cardH - 64, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .png()
      .toBuffer();
    layers.push({ input: fitted, left: 110, top: cardY + 32 });
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(Buffer.from(svg)).composite(layers).jpeg({ quality: 92, mozjpeg: true }).toFile(outPath);
  return outPath;
}

// 2. SPEC & BUYER CHEAT SHEET PIN (High-Save Infographic Format)
export async function renderSpecSheetPin({
  kicker = 'BUYER SPEC CHEAT SHEET',
  headline,
  specs = [], // [{ label, value }] up to 4
  ctaLabel = 'Tap link for live Nairobi price',
  imageUrl,
  outPath,
}) {
  const headLines = wrapText(headline, 21).slice(0, 2);
  const headY = 165;
  const headSvg = headLines
    .map(
      (l, i) =>
        `<text x="${W / 2}" y="${headY + i * 64}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="52" font-weight="900" fill="#FFFFFF">${esc(l)}</text>`
    )
    .join('');

  const imgCardY = headY + headLines.length * 64 + 16;
  const imgCardH = 440;

  let rowY = imgCardY + imgCardH + 34;
  let rowsSvg = '';
  for (const s of specs.slice(0, 4)) {
    const valLines = wrapText(s.value, 32).slice(0, 2);
    const rowH = valLines.length === 1 ? 82 : 102;
    rowsSvg += `
      <rect x="64" y="${rowY}" width="${W - 128}" height="${rowH}" rx="18" fill="#162235" stroke="#24344D" stroke-width="2"/>
      <rect x="82" y="${rowY + 18}" width="170" height="46" rx="12" fill="rgba(245,184,0,0.16)"/>
      <text x="167" y="${rowY + 48}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#F5B800">${esc(s.label)}</text>
      ${valLines
        .map(
          (l, li) =>
            `<text x="274" y="${rowY + (valLines.length === 1 ? 49 : 42 + li * 30)}" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="700" fill="#F8FAFC">${esc(l)}</text>`
        )
        .join('')}
    `;
    rowY += rowH + 16;
  }

  const ctaY = Math.min(rowY + 18, H - 220);

  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#090E1A"/>
        <stop offset="100%" stop-color="#111C2E"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>

    <rect x="${(W - 380) / 2}" y="58" width="380" height="44" rx="22" fill="rgba(245,184,0,0.16)" stroke="#F5B800" stroke-width="2"/>
    <text x="${W / 2}" y="88" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" letter-spacing="2" fill="#F5B800">${esc(kicker)}</text>

    ${headSvg}

    <rect x="64" y="${imgCardY}" width="${W - 128}" height="${imgCardH}" rx="28" fill="#FFFFFF"/>
    ${rowsSvg}

    <rect x="130" y="${ctaY}" width="${W - 260}" height="70" rx="35" fill="#F5B800"/>
    <text x="${W / 2}" y="${ctaY + 44}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="900" fill="#090E1A">${esc(ctaLabel)}</text>

    <text x="${W / 2}" y="${ctaY + 106}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#94A3B8">ZENTECH ELECTRONICS KENYA • MOI AVENUE, NAIROBI CBD</text>
  </svg>`;

  const layers = [];
  const buf = await fetchBuf(imageUrl);
  if (buf) {
    const fitted = await sharp(buf)
      .resize(W - 200, imgCardH - 48, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .png()
      .toBuffer();
    layers.push({ input: fitted, left: 100, top: imgCardY + 24 });
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(Buffer.from(svg)).composite(layers).jpeg({ quality: 92, mozjpeg: true }).toFile(outPath);
  return outPath;
}

// 3. SAME-BUDGET FACE-OFF PIN (A vs B Comparison — High Saves & Clicks)
export async function renderBattlePin({
  kicker = 'NAIROBI PHONE COMPARISON',
  headline,
  budgetNote,
  itemA, // { name, points: [str, str, str], imageUrl }
  itemB, // { name, points: [str, str, str], imageUrl }
  ctaLabel = 'Tap to compare live Nairobi prices',
  outPath,
}) {
  const headLines = wrapText(headline, 26).slice(0, 2);
  const headY = 160;
  const headSvg = headLines
    .map(
      (l, i) =>
        `<text x="${W / 2}" y="${headY + i * 62}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="50" font-weight="900" fill="#FFFFFF">${esc(l)}</text>`
    )
    .join('');

  const subY = headY + headLines.length * 62 + 12;
  const cardTop = subY + 42;
  const colW = 424;
  const colH = 810;
  const leftX = 56;
  const rightX = W - 56 - colW;

  function renderColSvg(x, tag, tagBg, item) {
    const nameLines = wrapText(item.name, 19).slice(0, 2);
    const nameY = cardTop + 370;
    const ptsStart = nameY + nameLines.length * 36 + 26;
    const ptsSvg = (item.points || [])
      .slice(0, 3)
      .map((p, idx) => {
        const pLines = wrapText(p, 24).slice(0, 2);
        const py = ptsStart + idx * 96;
        return `
          <rect x="${x + 22}" y="${py}" width="${colW - 44}" height="80" rx="14" fill="#F1F5F9"/>
          ${pLines
            .map(
              (l, li) =>
                `<text x="${x + 38}" y="${py + (pLines.length === 1 ? 47 : 36 + li * 26)}" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="700" fill="#0F172A">${esc(l)}</text>`
            )
            .join('')}
        `;
      })
      .join('');

    return `
      <rect x="${x}" y="${cardTop}" width="${colW}" height="${colH}" rx="28" fill="#FFFFFF"/>
      <rect x="${x + 22}" y="${cardTop + 20}" width="110" height="40" rx="12" fill="${tagBg}"/>
      <text x="${x + 77}" y="${cardTop + 47}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="900" fill="#FFFFFF">${esc(tag)}</text>
      ${nameLines
        .map(
          (l, i) =>
            `<text x="${x + colW / 2}" y="${nameY + i * 36}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="900" fill="#0F172A">${esc(l)}</text>`
        )
        .join('')}
      ${ptsSvg}
    `;
  }

  const ctaY = Math.min(cardTop + colH + 40, H - 220);

  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0F172A"/>
        <stop offset="100%" stop-color="#1E293B"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>

    <rect x="${(W - 410) / 2}" y="56" width="410" height="44" rx="22" fill="rgba(56,189,248,0.16)" stroke="#38BDF8" stroke-width="2"/>
    <text x="${W / 2}" y="86" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" letter-spacing="2" fill="#38BDF8">${esc(kicker)}</text>

    ${headSvg}
    <text x="${W / 2}" y="${subY}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="700" fill="#CBD5E1">${esc(budgetNote)}</text>

    ${renderColSvg(leftX, 'OPTION A', '#0284C7', itemA)}
    ${renderColSvg(rightX, 'OPTION B', '#D97706', itemB)}

    <circle cx="${W / 2}" cy="${cardTop + 210}" r="36" fill="#F5B800" stroke="#0F172A" stroke-width="6"/>
    <text x="${W / 2}" y="${cardTop + 220}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="900" fill="#0F172A">VS</text>

    <rect x="130" y="${ctaY}" width="${W - 260}" height="72" rx="36" fill="#F5B800"/>
    <text x="${W / 2}" y="${ctaY + 45}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="900" fill="#0F172A">${esc(ctaLabel)}</text>

    <text x="${W / 2}" y="${ctaY + 108}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#94A3B8">ZENTECH ELECTRONICS KENYA • ZENTECHELECTRONICS.COM</text>
  </svg>`;

  const layers = [];
  const [bufA, bufB] = await Promise.all([fetchBuf(itemA.imageUrl), fetchBuf(itemB.imageUrl)]);
  if (bufA) {
    const fitA = await sharp(bufA)
      .resize(colW - 84, 250, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .png()
      .toBuffer();
    layers.push({ input: fitA, left: leftX + 42, top: cardTop + 76 });
  }
  if (bufB) {
    const fitB = await sharp(bufB)
      .resize(colW - 84, 250, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .png()
      .toBuffer();
    layers.push({ input: fitB, left: rightX + 42, top: cardTop + 76 });
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(Buffer.from(svg)).composite(layers).jpeg({ quality: 92, mozjpeg: true }).toFile(outPath);
  return outPath;
}

// 4. BUDGET / CATEGORY ROUNDUP PIN (3 Stocked Picks -> Collection Link)
export async function renderRoundupPin({
  kicker = 'NAIROBI BUYER SHORTLIST',
  headline,
  subtitle,
  items = [], // up to 3: [{ name, note, imageUrl }]
  ctaLabel = 'Tap link to see full Nairobi collection',
  outPath,
}) {
  const headLines = wrapText(headline, 21).slice(0, 2);
  const headY = 165;
  const headSvg = headLines
    .map(
      (l, i) =>
        `<text x="${W / 2}" y="${headY + i * 64}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="52" font-weight="900" fill="#0F172A">${esc(l)}</text>`
    )
    .join('');

  const subY = headY + headLines.length * 64 + 14;
  let rowY = subY + 46;
  const rowH = 248;
  let rowsSvg = '';
  const layers = [];

  for (let i = 0; i < Math.min(3, items.length); i++) {
    const it = items[i];
    const nameLines = wrapText(it.name, 22).slice(0, 2);
    const noteLines = wrapText(it.note, 30).slice(0, 2);
    rowsSvg += `
      <rect x="64" y="${rowY}" width="${W - 128}" height="${rowH}" rx="26" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
      <rect x="86" y="${rowY + 22}" width="204" height="204" rx="18" fill="#F8FAFC"/>
      <rect x="316" y="${rowY + 26}" width="52" height="36" rx="10" fill="#0F172A"/>
      <text x="342" y="${rowY + 51}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="900" fill="#F5B800">0${i + 1}</text>
      ${nameLines
        .map(
          (l, li) =>
            `<text x="316" y="${rowY + 102 + li * 38}" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="900" fill="#0F172A">${esc(l)}</text>`
        )
        .join('')}
      ${noteLines
        .map(
          (l, li) =>
            `<text x="316" y="${rowY + 102 + nameLines.length * 38 + 14 + li * 30}" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600" fill="#475569">${esc(l)}</text>`
        )
        .join('')}
    `;
    const buf = await fetchBuf(it.imageUrl);
    if (buf) {
      const fitted = await sharp(buf)
        .resize(184, 184, { fit: 'contain', background: { r: 248, g: 250, b: 252, alpha: 1 } })
        .png()
        .toBuffer();
      layers.push({ input: fitted, left: 96, top: rowY + 32 });
    }
    rowY += rowH + 22;
  }

  const ctaY = Math.min(rowY + 16, H - 220);

  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" fill="#F1F5F9"/>
    <rect x="0" y="0" width="${W}" height="14" fill="#0F172A"/>

    <rect x="${(W - 380) / 2}" y="58" width="380" height="44" rx="22" fill="#0F172A"/>
    <text x="${W / 2}" y="88" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" letter-spacing="2" fill="#F5B800">${esc(kicker)}</text>

    ${headSvg}
    <text x="${W / 2}" y="${subY}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="600" fill="#475569">${esc(subtitle)}</text>

    ${rowsSvg}

    <rect x="110" y="${ctaY}" width="${W - 220}" height="72" rx="36" fill="#0F172A"/>
    <text x="${W / 2}" y="${ctaY + 45}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="800" fill="#FFFFFF">${esc(ctaLabel)}</text>

    <text x="${W / 2}" y="${ctaY + 108}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#64748B">ZENTECH ELECTRONICS KENYA • ZENTECHELECTRONICS.COM</text>
  </svg>`;

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(Buffer.from(svg)).composite(layers).jpeg({ quality: 92, mozjpeg: true }).toFile(outPath);
  return outPath;
}
