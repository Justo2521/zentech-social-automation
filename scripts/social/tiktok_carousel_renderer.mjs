import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

// Native TikTok Full-Screen 9:16 Canvas
export const W = 1080;
export const H = 1920;

// Strict TikTok Photo Mode UI Safe Box:
// - Top 230px clear (status bar + Live / Following / For You / Search bar)
// - Bottom 470px clear (@handle, bold 90-char Photo Title, caption, music ticker)
// - Right 145px clear (Profile avatar, Like, Comment, Save/Bookmark, Share stack)
// - Left 55px breathing margin
const SL = 55;           // Safe Left
const SR = 935;          // Safe Right (1080 - 145)
const SW = SR - SL;      // Safe Width = 880px
const CX = SL + SW / 2;  // Visual Center inside Safe Zone = 495px
const ST = 230;          // Safe Top
const SB = 1450;         // Safe Bottom (1920 - 470)

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function wrapText(text, maxChars) {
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

const THEMES = {
  obsidian: {
    bg1: '#070B14',
    bg2: '#111827',
    bg3: '#0F172A',
    accent: '#F5B800',
    accent2: '#38BDF8',
    green: '#22C55E',
    card: '#161F33',
    card2: '#1E293B',
    border: '#334155',
    text: '#FFFFFF',
    sub: '#CBD5E1',
    muted: '#94A3B8',
    darkText: '#090D16',
  },
  cobalt: {
    bg1: '#081226',
    bg2: '#132347',
    bg3: '#0B1730',
    accent: '#38BDF8',
    accent2: '#F5B800',
    green: '#34D399',
    card: '#15284E',
    card2: '#1D3566',
    border: '#3B5998',
    text: '#FFFFFF',
    sub: '#E2E8F0',
    muted: '#94A3B8',
    darkText: '#081226',
  },
  editorialLight: {
    bg1: '#F8FAFC',
    bg2: '#EEF2F6',
    bg3: '#E2E8F0',
    accent: '#0F172A',
    accent2: '#D97706',
    green: '#059669',
    card: '#FFFFFF',
    card2: '#F1F5F9',
    border: '#CBD5E1',
    text: '#0F172A',
    sub: '#334155',
    muted: '#64748B',
    darkText: '#FFFFFF',
  },
  charcoalMint: {
    bg1: '#0B1210',
    bg2: '#111E1A',
    bg3: '#09110E',
    accent: '#34D399',
    accent2: '#FBBF24',
    green: '#10B981',
    card: '#162823',
    card2: '#1E352E',
    border: '#2D4F45',
    text: '#FFFFFF',
    sub: '#D1FAE5',
    muted: '#94A3B8',
    darkText: '#052E16',
  },
};

function getTheme(name = 'obsidian') {
  return THEMES[name] || THEMES.obsidian;
}

function progressHeaderSvg({ slideIndex, totalSlides, seoKicker, theme }) {
  const gap = 10;
  const segW = Math.floor((SW - gap * (totalSlides - 1)) / totalSlides);
  let bars = '';
  for (let i = 0; i < totalSlides; i++) {
    const x = SL + i * (segW + gap);
    const fill = i <= slideIndex ? theme.accent : 'rgba(148,163,184,0.28)';
    bars += `<rect x="${x}" y="${ST}" width="${segW}" height="8" rx="4" fill="${fill}"/>`;
  }
  const pillW = Math.min(SW, Math.max(360, seoKicker.length * 16 + 56));
  return `
    ${bars}
    <rect x="${CX - pillW / 2}" y="${ST + 26}" width="${pillW}" height="46" rx="23" fill="${theme.card2}" stroke="${theme.accent}" stroke-width="2"/>
    <text x="${CX}" y="${ST + 56}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="800" letter-spacing="1.2" fill="${theme.accent}">${esc(seoKicker.toUpperCase())}</text>
  `;
}

function bgDefsSvg(theme) {
  return `
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0.2" y2="1">
        <stop offset="0%" stop-color="${theme.bg1}"/>
        <stop offset="55%" stop-color="${theme.bg2}"/>
        <stop offset="100%" stop-color="${theme.bg3}"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    <circle cx="${CX}" cy="340" r="360" fill="${theme.accent}" opacity="0.06"/>
    <circle cx="160" cy="1280" r="280" fill="${theme.accent2}" opacity="0.05"/>
  `;
}

// SLIDE 1: SAME-BUDGET BATTLE HOOK (OCR Search Keyword + Split Cutouts + Open-Loop Swipe Prompt)
export async function renderBattleHookSlide({
  slideIndex = 0,
  totalSlides = 6,
  seoKicker,        // Primary OCR search keyword e.g. "IPHONE 14 PRO VS IPHONE 13 PRICE IN KENYA"
  hookHeadline,     // e.g. "You Have ~KSh 75K in Nairobi. Sealed 13 or Ex-UK 14 Pro?"
  subHook,          // e.g. "Same budget bracket. Very different daily trade-offs."
  labelA,
  badgeA,
  imageUrlA,
  labelB,
  badgeB,
  imageUrlB,
  swipeCta = 'SWIPE FOR LIVE PRICES & WINNER ->',
  themeName = 'obsidian',
  outPath,
}) {
  const t = getTheme(themeName);
  const headLines = wrapText(hookHeadline, 22).slice(0, 3);
  const headStartY = ST + 132;
  const headSvg = headLines
    .map(
      (line, idx) =>
        `<text x="${CX}" y="${headStartY + idx * 62}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="52" font-weight="900" fill="${t.text}">${esc(line)}</text>`
    )
    .join('');

  const subY = headStartY + headLines.length * 62 + 8;
  const cardTop = subY + 36;
  const cardW = Math.floor((SW - 24) / 2); // 428px each
  const cardH = 600;
  const leftX = SL;
  const rightX = SL + cardW + 24;

  const nameALines = wrapText(labelA, 18).slice(0, 2);
  const nameBLines = wrapText(labelB, 18).slice(0, 2);

  const ctaY = Math.min(cardTop + cardH + 34, SB - 86);

  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    ${bgDefsSvg(t)}
    ${progressHeaderSvg({ slideIndex, totalSlides, seoKicker, theme: t })}
    ${headSvg}
    <text x="${CX}" y="${subY}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="600" fill="${t.sub}">${esc(subHook)}</text>

    <!-- Card A -->
    <rect x="${leftX}" y="${cardTop}" width="${cardW}" height="${cardH}" rx="28" fill="${t.card}" stroke="#38BDF8" stroke-width="3"/>
    <rect x="${leftX + 20}" y="${cardTop + 18}" width="110" height="44" rx="14" fill="#38BDF8"/>
    <text x="${leftX + 75}" y="${cardTop + 48}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="900" fill="#070B14">PICK A</text>
    <rect x="${leftX + 142}" y="${cardTop + 18}" width="${cardW - 162}" height="44" rx="14" fill="${t.card2}"/>
    <text x="${leftX + 142 + (cardW - 162) / 2}" y="${cardTop + 47}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="19" font-weight="800" fill="#38BDF8">${esc(badgeA)}</text>
    <rect x="${leftX + 22}" y="${cardTop + 78}" width="${cardW - 44}" height="365" rx="22" fill="#FFFFFF"/>
    ${nameALines
      .map(
        (l, i) =>
          `<text x="${leftX + cardW / 2}" y="${cardTop + 490 + i * 36}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="900" fill="${t.text}">${esc(l)}</text>`
      )
      .join('')}
    <text x="${leftX + cardW / 2}" y="${cardTop + cardH - 22}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="700" fill="#38BDF8">See Slide 2 Specs -></text>

    <!-- Card B -->
    <rect x="${rightX}" y="${cardTop}" width="${cardW}" height="${cardH}" rx="28" fill="${t.card}" stroke="#F5B800" stroke-width="3"/>
    <rect x="${rightX + 20}" y="${cardTop + 18}" width="110" height="44" rx="14" fill="#F5B800"/>
    <text x="${rightX + 75}" y="${cardTop + 48}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="900" fill="#070B14">PICK B</text>
    <rect x="${rightX + 142}" y="${cardTop + 18}" width="${cardW - 162}" height="44" rx="14" fill="${t.card2}"/>
    <text x="${rightX + 142 + (cardW - 162) / 2}" y="${cardTop + 47}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="19" font-weight="800" fill="#F5B800">${esc(badgeB)}</text>
    <rect x="${rightX + 22}" y="${cardTop + 78}" width="${cardW - 44}" height="365" rx="22" fill="#FFFFFF"/>
    ${nameBLines
      .map(
        (l, i) =>
          `<text x="${rightX + cardW / 2}" y="${cardTop + 490 + i * 36}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="900" fill="${t.text}">${esc(l)}</text>`
      )
      .join('')}
    <text x="${rightX + cardW / 2}" y="${cardTop + cardH - 22}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="700" fill="#F5B800">See Slide 3 Specs -></text>

    <!-- VS Circle -->
    <circle cx="${CX}" cy="${cardTop + 260}" r="40" fill="#070B14" stroke="#FFFFFF" stroke-width="4"/>
    <text x="${CX}" y="${cardTop + 271}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="900" fill="#FFFFFF">VS</text>

    <!-- Bottom Swipe CTA inside Safe Zone -->
    <rect x="${SL + 30}" y="${ctaY}" width="${SW - 60}" height="74" rx="37" fill="${t.accent}"/>
    <text x="${CX}" y="${ctaY + 47}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="27" font-weight="900" fill="${t.darkText}">${esc(swipeCta)}</text>
  </svg>`;

  const layers = [];
  const [bufA, bufB] = await Promise.all([fetchBuf(imageUrlA), fetchBuf(imageUrlB)]);
  if (bufA) {
    const fitA = await sharp(bufA)
      .resize(cardW - 76, 335, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .png()
      .toBuffer();
    layers.push({ input: fitA, left: leftX + 38, top: cardTop + 93 });
  }
  if (bufB) {
    const fitB = await sharp(bufB)
      .resize(cardW - 76, 335, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .png()
      .toBuffer();
    layers.push({ input: fitB, left: rightX + 38, top: cardTop + 93 });
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(Buffer.from(svg)).composite(layers).jpeg({ quality: 92, mozjpeg: true }).toFile(outPath);
  return outPath;
}

// SLIDES 2 & 3: CONTENDER DEEP SPEC CARD (Live Shopify Price + Photo + 4 Key Specs)
export async function renderContenderSlide({
  slideIndex,
  totalSlides = 6,
  seoKicker,
  optionTag,        // "OPTION A" or "OPTION B"
  accentColor = '#38BDF8',
  modelName,
  conditionBadge,   // e.g. "EX-UK • COUNTER TESTED" or "SEALED BOX • VERIFY IMEI"
  priceFormatted,   // e.g. "KSh 74,000"
  paymentBadge,     // e.g. "Cash / M-Pesa / Trade-In" or "Cash & Lipa Pole Pole"
  imageUrl,
  specs = [],       // [{ label: 'Display', value: '6.1" 120Hz ProMotion OLED' }, ...] (4 items)
  footerHint = 'Swipe for Option B & Side-by-Side Matrix ->',
  themeName = 'obsidian',
  outPath,
}) {
  const t = getTheme(themeName);
  const titleLines = wrapText(modelName, 24).slice(0, 2);
  const titleY = ST + 128;

  const heroTop = titleY + titleLines.length * 54 + 18;
  const heroH = 420;
  const imgBoxW = 360;
  const rightColX = SL + imgBoxW + 26;
  const rightColW = SW - imgBoxW - 26;

  const specsTop = heroTop + heroH + 24;
  const rowH = 92;
  const specRows = specs.slice(0, 4).map((sp, i) => {
    const ry = specsTop + i * (rowH + 14);
    return `
      <rect x="${SL}" y="${ry}" width="${SW}" height="${rowH}" rx="20" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>
      <rect x="${SL}" y="${ry}" width="10" height="${rowH}" rx="5" fill="${accentColor}"/>
      <text x="${SL + 30}" y="${ry + 36}" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="700" fill="${t.muted}">${esc(sp.label.toUpperCase())}</text>
      <text x="${SL + 30}" y="${ry + 71}" font-family="Segoe UI, Arial, sans-serif" font-size="27" font-weight="800" fill="${t.text}">${esc(sp.value)}</text>
    `;
  }).join('');

  const footerY = Math.min(specsTop + 4 * (rowH + 14) + 14, SB - 54);

  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    ${bgDefsSvg(t)}
    ${progressHeaderSvg({ slideIndex, totalSlides, seoKicker, theme: t })}

    ${titleLines
      .map(
        (l, i) =>
          `<text x="${CX}" y="${titleY + i * 54}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="46" font-weight="900" fill="${t.text}">${esc(l)}</text>`
      )
      .join('')}

    <!-- Left White Product Frame -->
    <rect x="${SL}" y="${heroTop}" width="${imgBoxW}" height="${heroH}" rx="28" fill="#FFFFFF" stroke="${accentColor}" stroke-width="3"/>

    <!-- Right Live Price & Condition Stack -->
    <rect x="${rightColX}" y="${heroTop}" width="${rightColW}" height="${heroH}" rx="28" fill="${t.card}" stroke="${accentColor}" stroke-width="2"/>

    <rect x="${rightColX + 24}" y="${heroTop + 24}" width="170" height="44" rx="14" fill="${accentColor}"/>
    <text x="${rightColX + 109}" y="${heroTop + 54}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="23" font-weight="900" fill="#070B14">${esc(optionTag)}</text>

    <text x="${rightColX + 24}" y="${heroTop + 112}" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="700" fill="${t.muted}">LIVE NAIROBI PRICE</text>
    <text x="${rightColX + 24}" y="${heroTop + 172}" font-family="Segoe UI, Arial, sans-serif" font-size="54" font-weight="900" fill="${accentColor}">${esc(priceFormatted)}</text>

    <rect x="${rightColX + 24}" y="${heroTop + 204}" width="${rightColW - 48}" height="56" rx="14" fill="${t.card2}"/>
    <text x="${rightColX + 24 + (rightColW - 48) / 2}" y="${heroTop + 240}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="800" fill="${t.text}">${esc(conditionBadge)}</text>

    <text x="${rightColX + 24}" y="${heroTop + 308}" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="${t.muted}">PAYMENT OPTIONS</text>
    ${wrapText(paymentBadge, 28)
      .slice(0, 2)
      .map(
        (pl, pi) =>
          `<text x="${rightColX + 24}" y="${heroTop + 344 + pi * 32}" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="800" fill="#22C55E">${esc(pl)}</text>`
      )
      .join('')}

    ${specRows}

    <rect x="${SL + 40}" y="${footerY}" width="${SW - 80}" height="58" rx="29" fill="${t.card2}" stroke="${accentColor}" stroke-width="2"/>
    <text x="${CX}" y="${footerY + 38}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="23" font-weight="800" fill="${accentColor}">${esc(footerHint)}</text>
  </svg>`;

  const layers = [];
  const buf = await fetchBuf(imageUrl);
  if (buf) {
    const fitted = await sharp(buf)
      .resize(imgBoxW - 44, heroH - 44, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .png()
      .toBuffer();
    layers.push({ input: fitted, left: SL + 22, top: heroTop + 22 });
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(Buffer.from(svg)).composite(layers).jpeg({ quality: 92, mozjpeg: true }).toFile(outPath);
  return outPath;
}

// SLIDE 4: BACK-SWIPE COMPARISON MATRIX (Forces viewers to double-check Slides 2 & 3)
export async function renderMatrixSlide({
  slideIndex = 3,
  totalSlides = 6,
  seoKicker,
  headline = 'Head-to-Head Spec Scorecard',
  shortA,
  shortB,
  rows = [], // [{ category: 'Refresh Rate', valA: '120Hz ProMotion', valB: '60Hz OLED', winner: 'A' | 'B' | 'TIE' }] (5 rows)
  backSwipeNote = 'Swipe back to Slides 2 & 3 to compare prices ->',
  themeName = 'obsidian',
  outPath,
}) {
  const t = getTheme(themeName);
  const titleY = ST + 132;
  const headerY = titleY + 46;
  const colCatW = 210;
  const colValW = Math.floor((SW - colCatW - 20) / 2); // 325px each
  const colAX = SL + colCatW + 10;
  const colBX = colAX + colValW + 10;

  const rowStartY = headerY + 78;
  const rowH = 144;

  const rowsSvg = rows.slice(0, 5).map((r, i) => {
    const y = rowStartY + i * (rowH + 14);
    const aWin = r.winner === 'A';
    const bWin = r.winner === 'B';
    const fillA = aWin ? 'rgba(56,189,248,0.18)' : t.card;
    const strokeA = aWin ? '#38BDF8' : t.border;
    const fillB = bWin ? 'rgba(245,184,0,0.18)' : t.card;
    const strokeB = bWin ? '#F5B800' : t.border;

    const linesCat = wrapText(r.category, 13).slice(0, 2);
    const linesA = wrapText(r.valA, 19).slice(0, 2);
    const linesB = wrapText(r.valB, 19).slice(0, 2);

    return `
      <rect x="${SL}" y="${y}" width="${colCatW}" height="${rowH}" rx="18" fill="${t.card2}" stroke="${t.border}" stroke-width="2"/>
      ${linesCat
        .map(
          (l, li) =>
            `<text x="${SL + colCatW / 2}" y="${y + (linesCat.length === 1 ? 82 : 66) + li * 30}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="23" font-weight="800" fill="${t.sub}">${esc(l)}</text>`
        )
        .join('')}

      <rect x="${colAX}" y="${y}" width="${colValW}" height="${rowH}" rx="18" fill="${fillA}" stroke="${strokeA}" stroke-width="${aWin ? 3 : 2}"/>
      ${aWin ? `<text x="${colAX + colValW - 18}" y="${y + 30}" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="900" fill="#38BDF8">EDGE ✓</text>` : ''}
      ${linesA
        .map(
          (l, li) =>
            `<text x="${colAX + colValW / 2}" y="${y + (linesA.length === 1 ? 86 : 70) + li * 32}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="800" fill="${t.text}">${esc(l)}</text>`
        )
        .join('')}

      <rect x="${colBX}" y="${y}" width="${colValW}" height="${rowH}" rx="18" fill="${fillB}" stroke="${strokeB}" stroke-width="${bWin ? 3 : 2}"/>
      ${bWin ? `<text x="${colBX + colValW - 18}" y="${y + 30}" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="900" fill="#F5B800">EDGE ✓</text>` : ''}
      ${linesB
        .map(
          (l, li) =>
            `<text x="${colBX + colValW / 2}" y="${y + (linesB.length === 1 ? 86 : 70) + li * 32}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="800" fill="${t.text}">${esc(l)}</text>`
        )
        .join('')}
    `;
  }).join('');

  const noteY = Math.min(rowStartY + 5 * (rowH + 14) + 8, SB - 60);

  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    ${bgDefsSvg(t)}
    ${progressHeaderSvg({ slideIndex, totalSlides, seoKicker, theme: t })}

    <text x="${CX}" y="${titleY}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="45" font-weight="900" fill="${t.text}">${esc(headline)}</text>

    <!-- Table Headers -->
    <rect x="${SL}" y="${headerY}" width="${colCatW}" height="62" rx="16" fill="${t.card2}"/>
    <text x="${SL + colCatW / 2}" y="${headerY + 40}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="900" fill="${t.muted}">SPEC</text>

    <rect x="${colAX}" y="${headerY}" width="${colValW}" height="62" rx="16" fill="#38BDF8"/>
    <text x="${colAX + colValW / 2}" y="${headerY + 40}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="23" font-weight="900" fill="#070B14">${esc(shortA)}</text>

    <rect x="${colBX}" y="${headerY}" width="${colValW}" height="62" rx="16" fill="#F5B800"/>
    <text x="${colBX + colValW / 2}" y="${headerY + 40}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="23" font-weight="900" fill="#070B14">${esc(shortB)}</text>

    ${rowsSvg}

    <rect x="${SL + 20}" y="${noteY}" width="${SW - 40}" height="58" rx="29" fill="${t.card2}" stroke="${t.accent}" stroke-width="2"/>
    <text x="${CX}" y="${noteY + 38}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="23" font-weight="800" fill="${t.accent}">${esc(backSwipeNote)}</text>
  </svg>`;

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(Buffer.from(svg)).jpeg({ quality: 92, mozjpeg: true }).toFile(outPath);
  return outPath;
}

// SLIDE 5: HONEST VERDICT — THE SAVE MAGNET ("Bookmark This Before Walking Down Moi Avenue")
export async function renderVerdictSaveSlide({
  slideIndex = 4,
  totalSlides = 6,
  seoKicker = 'SAVE THIS BUYING CHEAT SHEET',
  headline = 'Honest Buyer Verdict',
  buyATitle,        // e.g. "PICK A: iPhone 14 Pro (Ex-UK) IF..."
  buyAPoints = [],  // 3 bullet strings
  buyBTitle,        // e.g. "PICK B: iPhone 13 (Sealed) IF..."
  buyBPoints = [],  // 3 bullet strings
  saveBanner = 'TAP BOOKMARK TO SAVE THIS FOR SHOPPING DAY',
  themeName = 'obsidian',
  outPath,
}) {
  const t = getTheme(themeName);
  const titleY = ST + 132;
  const boxH = 408;
  const boxAY = titleY + 38;
  const boxBY = boxAY + boxH + 26;

  function renderBullets(points, startX, startY, dotColor) {
    let curY = startY;
    let out = '';
    for (const pt of points.slice(0, 3)) {
      const lines = wrapText(pt, 39).slice(0, 2);
      out += `<circle cx="${startX + 12}" cy="${curY - 9}" r="8" fill="${dotColor}"/>`;
      lines.forEach((l, li) => {
        out += `<text x="${startX + 34}" y="${curY + li * 34}" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="700" fill="${t.text}">${esc(l)}</text>`;
      });
      curY += lines.length * 34 + 22;
    }
    return out;
  }

  const saveY = Math.min(boxBY + boxH + 26, SB - 72);

  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    ${bgDefsSvg(t)}
    ${progressHeaderSvg({ slideIndex, totalSlides, seoKicker, theme: t })}

    <text x="${CX}" y="${titleY}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="48" font-weight="900" fill="${t.text}">${esc(headline)}</text>

    <!-- Verdict A Box -->
    <rect x="${SL}" y="${boxAY}" width="${SW}" height="${boxH}" rx="28" fill="${t.card}" stroke="#38BDF8" stroke-width="3"/>
    <rect x="${SL + 26}" y="${boxAY + 22}" width="${SW - 52}" height="56" rx="16" fill="rgba(56,189,248,0.18)"/>
    <text x="${SL + 46}" y="${boxAY + 59}" font-family="Segoe UI, Arial, sans-serif" font-size="27" font-weight="900" fill="#38BDF8">${esc(buyATitle)}</text>
    ${renderBullets(buyAPoints, SL + 34, boxAY + 124, '#38BDF8')}

    <!-- Verdict B Box -->
    <rect x="${SL}" y="${boxBY}" width="${SW}" height="${boxH}" rx="28" fill="${t.card}" stroke="#F5B800" stroke-width="3"/>
    <rect x="${SL + 26}" y="${boxBY + 22}" width="${SW - 52}" height="56" rx="16" fill="rgba(245,184,0,0.18)"/>
    <text x="${SL + 46}" y="${boxBY + 59}" font-family="Segoe UI, Arial, sans-serif" font-size="27" font-weight="900" fill="#F5B800">${esc(buyBTitle)}</text>
    ${renderBullets(buyBPoints, SL + 34, boxBY + 124, '#F5B800')}

    <!-- Save Prompt Pill -->
    <rect x="${SL + 16}" y="${saveY}" width="${SW - 32}" height="68" rx="34" fill="#22C55E"/>
    <text x="${CX}" y="${saveY + 44}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="900" fill="#052E16">${esc(saveBanner)}</text>
  </svg>`;

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(Buffer.from(svg)).jpeg({ quality: 92, mozjpeg: true }).toFile(outPath);
  return outPath;
}

// SLIDE 6: ANTI-BROKER SUITE 1038 WALK-IN + COUNTER VERIFICATION + COMMENT DEBATE CTA
export async function renderCounterCtaSlide({
  slideIndex = 5,
  totalSlides = 6,
  seoKicker = 'ZENTECH ELECTRONICS KENYA • NAIROBI CBD',
  headline = 'Verify At Our Counter Before Paying',
  counterChecks = [], // 3 factual rules (Ex-UK vs Sealed, Trade-In rule, Avoid street brokers)
  commentPrompt = 'COMMENT "A" OR "B" — WHICH ONE TAKES YOUR CASH?',
  themeName = 'obsidian',
  outPath,
}) {
  const t = getTheme(themeName);
  const titleLines = wrapText(headline, 23).slice(0, 2);
  const titleY = ST + 130;

  const checkStartY = titleY + titleLines.length * 56 + 18;
  const checkH = 132;

  const checksSvg = counterChecks.slice(0, 3).map((item, idx) => {
    const y = checkStartY + idx * (checkH + 16);
    const lines = wrapText(item.body, 44).slice(0, 2);
    return `
      <rect x="${SL}" y="${y}" width="${SW}" height="${checkH}" rx="22" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>
      <circle cx="${SL + 46}" cy="${y + checkH / 2}" r="24" fill="${t.accent}"/>
      <text x="${SL + 46}" y="${y + checkH / 2 + 9}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="900" fill="${t.darkText}">${idx + 1}</text>
      <text x="${SL + 88}" y="${y + 42}" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="900" fill="${t.accent}">${esc(item.title)}</text>
      ${lines
        .map(
          (l, li) =>
            `<text x="${SL + 88}" y="${y + 78 + li * 30}" font-family="Segoe UI, Arial, sans-serif" font-size="23" font-weight="600" fill="${t.sub}">${esc(l)}</text>`
        )
        .join('')}
    `;
  }).join('');

  const napY = checkStartY + 3 * (checkH + 16) + 8;
  const napH = 265;
  const ctaY = Math.min(napY + napH + 22, SB - 76);

  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    ${bgDefsSvg(t)}
    ${progressHeaderSvg({ slideIndex, totalSlides, seoKicker, theme: t })}

    ${titleLines
      .map(
        (l, i) =>
          `<text x="${CX}" y="${titleY + i * 56}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="46" font-weight="900" fill="${t.text}">${esc(l)}</text>`
      )
      .join('')}

    ${checksSvg}

    <!-- Walk-In & Bio Link Card -->
    <rect x="${SL}" y="${napY}" width="${SW}" height="${napH}" rx="26" fill="${t.card2}" stroke="${t.accent}" stroke-width="3"/>
    <text x="${CX}" y="${napY + 46}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="23" font-weight="900" letter-spacing="1.5" fill="${t.accent}">WALK IN DIRECT (SKIP STREET BROKERS)</text>
    <text x="${CX}" y="${napY + 92}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="31" font-weight="900" fill="${t.text}">The Bazaar Plaza, Moi Avenue</text>
    <text x="${CX}" y="${napY + 132}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="800" fill="#38BDF8">10th Floor • Wing A • Suite 1038</text>
    <text x="${CX}" y="${napY + 182}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="27" font-weight="900" fill="#22C55E">WhatsApp / Call: +254 739 238 917</text>
    <text x="${CX}" y="${napY + 228}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="23" font-weight="700" fill="${t.sub}">Full catalog &amp; live prices -> Tap link in bio</text>

    <!-- Comment Debate Pill -->
    <rect x="${SL + 10}" y="${ctaY}" width="${SW - 20}" height="72" rx="36" fill="${t.accent}"/>
    <text x="${CX}" y="${ctaY + 46}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="900" fill="${t.darkText}">${esc(commentPrompt)}</text>
  </svg>`;

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(Buffer.from(svg)).jpeg({ quality: 92, mozjpeg: true }).toFile(outPath);
  return outPath;
}

// GENERIC HERO HOOK SLIDE (Formats B, C, D, E Slide 1: High-Contrast Search Hook + Product Visual)
export async function renderSingleHookSlide({
  slideIndex = 0,
  totalSlides = 5,
  seoKicker,
  hookHeadline,
  subHook,
  badgeText,
  imageUrl,
  swipeCta = 'SWIPE FOR LIVE BREAKDOWN ->',
  themeName = 'obsidian',
  outPath,
}) {
  const t = getTheme(themeName);
  const headLines = wrapText(hookHeadline, 20).slice(0, 3);
  const headY = ST + 132;
  const subY = headY + headLines.length * 64 + 10;
  const cardTop = subY + 34;
  const cardH = 580;
  const ctaY = Math.min(cardTop + cardH + 34, SB - 84);

  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    ${bgDefsSvg(t)}
    ${progressHeaderSvg({ slideIndex, totalSlides, seoKicker, theme: t })}

    ${headLines
      .map(
        (l, i) =>
          `<text x="${CX}" y="${headY + i * 64}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="54" font-weight="900" fill="${t.text}">${esc(l)}</text>`
      )
      .join('')}
    <text x="${CX}" y="${subY}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="600" fill="${t.sub}">${esc(subHook)}</text>

    <rect x="${SL + 40}" y="${cardTop}" width="${SW - 80}" height="${cardH}" rx="34" fill="#FFFFFF" stroke="${t.accent}" stroke-width="4"/>
    ${badgeText ? `
      <rect x="${CX - 230}" y="${cardTop - 22}" width="460" height="48" rx="24" fill="${t.accent2}"/>
      <text x="${CX}" y="${cardTop + 10}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="900" fill="#070B14">${esc(badgeText)}</text>
    ` : ''}

    <rect x="${SL + 30}" y="${ctaY}" width="${SW - 60}" height="74" rx="37" fill="${t.accent}"/>
    <text x="${CX}" y="${ctaY + 47}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="27" font-weight="900" fill="${t.darkText}">${esc(swipeCta)}</text>
  </svg>`;

  const layers = [];
  const buf = await fetchBuf(imageUrl);
  if (buf) {
    const fitted = await sharp(buf)
      .resize(SW - 160, cardH - 96, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .png()
      .toBuffer();
    layers.push({ input: fitted, left: SL + 80, top: cardTop + 48 });
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(Buffer.from(svg)).composite(layers).jpeg({ quality: 92, mozjpeg: true }).toFile(outPath);
  return outPath;
}

// CHECKLIST / LPP REALITY / HONEST TRADE-OFF CARDS SLIDE (4 High-Contrast Info Cards)
export async function renderInfoCardsSlide({
  slideIndex,
  totalSlides = 5,
  seoKicker,
  headline,
  subtitle = '',
  cards = [], // [{ num: '01', title: '...', body: '...' }] (3 or 4 cards)
  footerPill = 'SWIPE FOR LIVE STOCK PICKS ->',
  themeName = 'editorialLight',
  outPath,
}) {
  const t = getTheme(themeName);
  const headLines = wrapText(headline, 22).slice(0, 2);
  const headY = ST + 132;
  const subY = headY + headLines.length * 56 + 6;
  const listTop = subtitle ? subY + 34 : headY + headLines.length * 56 + 24;
  const count = Math.min(4, Math.max(1, cards.length));
  const gap = 18;
  const availH = SB - 96 - listTop;
  const cardH = Math.min(205, Math.floor((availH - gap * (count - 1)) / count));

  const cardsSvg = cards.slice(0, count).map((c, i) => {
    const y = listTop + i * (cardH + gap);
    const bodyLines = wrapText(c.body, 42).slice(0, 3);
    const titleY = y + 48;
    return `
      <rect x="${SL}" y="${y}" width="${SW}" height="${cardH}" rx="24" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>
      <rect x="${SL + 20}" y="${y + 22}" width="64" height="52" rx="14" fill="${t.accent}"/>
      <text x="${SL + 52}" y="${y + 57}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="900" fill="${t.darkText}">${esc(c.num || String(i + 1))}</text>
      <text x="${SL + 104}" y="${titleY}" font-family="Segoe UI, Arial, sans-serif" font-size="27" font-weight="900" fill="${t.text}">${esc(c.title)}</text>
      ${bodyLines
        .map(
          (l, li) =>
            `<text x="${SL + 104}" y="${titleY + 38 + li * 31}" font-family="Segoe UI, Arial, sans-serif" font-size="23" font-weight="600" fill="${t.sub}">${esc(l)}</text>`
        )
        .join('')}
    `;
  }).join('');

  const footerY = Math.min(listTop + count * (cardH + gap) + 12, SB - 72);

  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    ${bgDefsSvg(t)}
    ${progressHeaderSvg({ slideIndex, totalSlides, seoKicker, theme: t })}

    ${headLines
      .map(
        (l, i) =>
          `<text x="${CX}" y="${headY + i * 56}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="47" font-weight="900" fill="${t.text}">${esc(l)}</text>`
      )
      .join('')}
    ${subtitle ? `<text x="${CX}" y="${subY}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="600" fill="${t.sub}">${esc(subtitle)}</text>` : ''}

    ${cardsSvg}

    <rect x="${SL + 24}" y="${footerY}" width="${SW - 48}" height="64" rx="32" fill="${t.accent}"/>
    <text x="${CX}" y="${footerY + 41}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="900" fill="${t.darkText}">${esc(footerPill)}</text>
  </svg>`;

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(Buffer.from(svg)).jpeg({ quality: 92, mozjpeg: true }).toFile(outPath);
  return outPath;
}

// LIPA POLE POLE TABLE SLIDE (Strictly Real <table class="zt-lpp"> Deposit + Today Only — Never Invented Weekly/Monthly)
export async function renderLppTableSlide({
  slideIndex,
  totalSlides = 5,
  seoKicker = 'LIPA POLE POLE REAL NUMBERS • NAIROBI',
  modelName,
  cashPriceFormatted,
  lppRows = [], // [{ pct: '50%', deposit: 'KSh 36,750', today: 'KSh 39,323' }]
  noteLine = 'Official upfront Deposit & Today figures from zentechelectronics.com',
  footerPill = 'SWIPE FOR REQUIREMENTS & SUITE 1038 ->',
  themeName = 'cobalt',
  outPath,
}) {
  const t = getTheme(themeName);
  const nameLines = wrapText(modelName, 24).slice(0, 2);
  const titleY = ST + 128;
  const subY = titleY + nameLines.length * 54 + 8;

  const tableTop = subY + 36;
  const colW = Math.floor((SW - 24) / 3);
  const x0 = SL;
  const x1 = SL + colW + 12;
  const x2 = x1 + colW + 12;

  const rowH = 108;
  const rowsSvg = lppRows.slice(0, 5).map((r, i) => {
    const y = tableTop + 78 + i * (rowH + 14);
    const hl = i === 0;
    return `
      <rect x="${x0}" y="${y}" width="${colW}" height="${rowH}" rx="18" fill="${hl ? t.accent : t.card}" stroke="${t.border}" stroke-width="2"/>
      <text x="${x0 + colW / 2}" y="${y + 66}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="900" fill="${hl ? t.darkText : t.text}">${esc(r.pct)}</text>

      <rect x="${x1}" y="${y}" width="${colW}" height="${rowH}" rx="18" fill="${t.card}" stroke="${hl ? t.accent : t.border}" stroke-width="${hl ? 3 : 2}"/>
      <text x="${x1 + colW / 2}" y="${y + 66}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="900" fill="${t.text}">${esc(r.deposit)}</text>

      <rect x="${x2}" y="${y}" width="${colW}" height="${rowH}" rx="18" fill="${t.card}" stroke="${hl ? '#22C55E' : t.border}" stroke-width="${hl ? 3 : 2}"/>
      <text x="${x2 + colW / 2}" y="${y + 66}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="900" fill="#22C55E">${esc(r.today)}</text>
    `;
  }).join('');

  const noteY = tableTop + 78 + Math.min(5, lppRows.length) * (rowH + 14) + 22;
  const footerY = Math.min(noteY + 46, SB - 72);

  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    ${bgDefsSvg(t)}
    ${progressHeaderSvg({ slideIndex, totalSlides, seoKicker, theme: t })}

    ${nameLines
      .map(
        (l, i) =>
          `<text x="${CX}" y="${titleY + i * 54}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="45" font-weight="900" fill="${t.text}">${esc(l)}</text>`
      )
      .join('')}
    <text x="${CX}" y="${subY}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="27" font-weight="800" fill="${t.accent}">Cash Price: ${esc(cashPriceFormatted)} • Upfront Lipa Pole Pole Tiers</text>

    <rect x="${x0}" y="${tableTop}" width="${colW}" height="62" rx="16" fill="${t.card2}"/>
    <text x="${x0 + colW / 2}" y="${tableTop + 40}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="900" fill="${t.muted}">UPFRONT %</text>

    <rect x="${x1}" y="${tableTop}" width="${colW}" height="62" rx="16" fill="${t.card2}"/>
    <text x="${x1 + colW / 2}" y="${tableTop + 40}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="900" fill="${t.text}">DEPOSIT</text>

    <rect x="${x2}" y="${tableTop}" width="${colW}" height="62" rx="16" fill="${t.card2}"/>
    <text x="${x2 + colW / 2}" y="${tableTop + 40}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="900" fill="#22C55E">TOTAL TODAY</text>

    ${rowsSvg}

    <text x="${CX}" y="${noteY}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="600" fill="${t.sub}">${esc(noteLine)}</text>

    <rect x="${SL + 24}" y="${footerY}" width="${SW - 48}" height="64" rx="32" fill="${t.accent}"/>
    <text x="${CX}" y="${footerY + 41}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="900" fill="${t.darkText}">${esc(footerPill)}</text>
  </svg>`;

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(Buffer.from(svg)).jpeg({ quality: 92, mozjpeg: true }).toFile(outPath);
  return outPath;
}

