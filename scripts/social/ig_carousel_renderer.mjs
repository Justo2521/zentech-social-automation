import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const W = 1080;
const H = 1350;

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

const THEMES = {
  'dark-editorial': {
    bg1: '#090D16',
    bg2: '#111827',
    glow: 'rgba(245,184,0,0.18)',
    title: '#FFFFFF',
    accent: '#F5B800',
    accent2: '#10B981',
    sub: '#CBD5E1',
    muted: '#94A3B8',
    cardFill: 'rgba(255,255,255,0.05)',
    cardStroke: 'rgba(255,255,255,0.13)',
    tipFill: 'rgba(245,184,0,0.12)',
    tipText: '#FDE68A',
    track: 'rgba(255,255,255,0.14)',
    numText: '#090D16',
    bulletText: '#F1F5F9',
    isLight: false,
  },
  'clean-magazine': {
    bg1: '#F7F5F0',
    bg2: '#EFECE4',
    glow: 'rgba(5,150,105,0.08)',
    title: '#0F172A',
    accent: '#059669',
    accent2: '#D97706',
    sub: '#334155',
    muted: '#64748B',
    cardFill: '#FFFFFF',
    cardStroke: '#E2E8F0',
    tipFill: '#ECFDF5',
    tipText: '#065F46',
    track: '#CBD5E1',
    numText: '#FFFFFF',
    bulletText: '#0F172A',
    isLight: true,
  },
  'split-battle': {
    bg1: '#0B1120',
    bg2: '#172554',
    glow: 'rgba(56,189,248,0.16)',
    title: '#FFFFFF',
    accent: '#38BDF8',
    accent2: '#F59E0B',
    sub: '#CBD5E1',
    muted: '#94A3B8',
    cardFill: 'rgba(255,255,255,0.06)',
    cardStroke: 'rgba(56,189,248,0.28)',
    tipFill: 'rgba(245,158,11,0.14)',
    tipText: '#FDE68A',
    track: 'rgba(255,255,255,0.15)',
    numText: '#0B1120',
    bulletText: '#F8FAFC',
    isLight: false,
  },
  'photo-editorial': {
    bg1: '#111111',
    bg2: '#1C1917',
    glow: 'rgba(234,179,8,0.16)',
    title: '#FFFFFF',
    accent: '#EAB308',
    accent2: '#22C55E',
    sub: '#E7E5E4',
    muted: '#A8A29E',
    cardFill: 'rgba(255,255,255,0.07)',
    cardStroke: 'rgba(255,255,255,0.16)',
    tipFill: 'rgba(234,179,8,0.14)',
    tipText: '#FEF08A',
    track: 'rgba(255,255,255,0.16)',
    numText: '#111111',
    bulletText: '#FAFAF9',
    isLight: false,
  },
};

function getTheme(style) {
  return THEMES[style] || THEMES['dark-editorial'];
}

function progressBarSvg(index, total, t) {
  if (total <= 1) return '';
  const padX = 72;
  const gap = 10;
  const segW = Math.floor((W - padX * 2 - gap * (total - 1)) / total);
  let out = '';
  for (let i = 0; i < total; i++) {
    const x = padX + i * (segW + gap);
    const fill = i <= index ? t.accent : t.track;
    out += `<rect x="${x}" y="52" width="${segW}" height="6" rx="3" fill="${fill}"/>`;
  }
  return out;
}

function footerSvg(index, total, t) {
  const lineCol = t.isLight ? '#CBD5E1' : 'rgba(255,255,255,0.12)';
  const label = total === 1 ? 'SAVE &amp; COMMENT' : index < total - 1 ? 'SWIPE &#8594;' : 'SAVE &amp; SHARE';
  return `
    <line x1="72" y1="${H - 110}" x2="${W - 72}" y2="${H - 110}" stroke="${lineCol}" stroke-width="2"/>
    <text x="72" y="${H - 62}" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="700" fill="${t.muted}">@zentechelectronics_kenya</text>
    <text x="${W - 72}" y="${H - 62}" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="800" letter-spacing="2" fill="${t.accent}">${label}</text>
  `;
}

async function fetchImageBuffer(src) {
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

export async function renderCoverSlide({ style = 'dark-editorial', badge, headline, subline, imageUrl, imageUrl2 = null, totalSlides = 6, outPath }) {
  const t = getTheme(style);
  const headLines = wrapText(headline, 21);
  const subLines = wrapText(subline, 44);

  const y = 205;
  const headSvg = headLines
    .map((line, i) => {
      const ly = y + i * 74;
      const fill = i === headLines.length - 1 ? t.accent : t.title;
      return `<text x="72" y="${ly}" font-family="Segoe UI, Arial, sans-serif" font-size="62" font-weight="900" fill="${fill}">${esc(line)}</text>`;
    })
    .join('');

  const subStartY = y + headLines.length * 74 + 16;
  const subSvg = subLines
    .map((line, i) => `<text x="72" y="${subStartY + i * 38}" font-family="Segoe UI, Arial, sans-serif" font-size="27" font-weight="500" fill="${t.sub}">${esc(line)}</text>`)
    .join('');

  const cardY = Math.max(subStartY + subLines.length * 38 + 38, 600);
  const cardH = H - cardY - 140;
  const isSplit = style === 'split-battle' && imageUrl2;

  let mediaFrameSvg = '';
  if (isSplit) {
    const halfW = Math.floor((W - 144 - 24) / 2);
    mediaFrameSvg = `
      <rect x="72" y="${cardY}" width="${halfW}" height="${cardH}" rx="24" fill="#FFFFFF"/>
      <rect x="${72 + halfW + 24}" y="${cardY}" width="${halfW}" height="${cardH}" rx="24" fill="#FFFFFF"/>
      <circle cx="${W / 2}" cy="${cardY + Math.floor(cardH / 2)}" r="46" fill="${t.accent2}" stroke="${t.bg1}" stroke-width="6"/>
      <text x="${W / 2}" y="${cardY + Math.floor(cardH / 2) + 12}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="900" fill="#0B1120">VS</text>
    `;
  } else {
    mediaFrameSvg = `<rect x="72" y="${cardY}" width="${W - 144}" height="${cardH}" rx="28" fill="#FFFFFF" stroke="${t.cardStroke}" stroke-width="2"/>`;
  }

  const badgeW = Math.min(badge.length * 16 + 48, 600);
  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${t.bg1}"/>
        <stop offset="100%" stop-color="${t.bg2}"/>
      </linearGradient>
      <radialGradient id="glow" cx="82%" cy="16%" r="55%">
        <stop offset="0%" stop-color="${t.glow}"/>
        <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
      </radialGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    <rect width="${W}" height="${H}" fill="url(#glow)"/>
    ${progressBarSvg(0, totalSlides, t)}
    <rect x="72" y="92" width="${badgeW}" height="46" rx="23" fill="${t.tipFill}" stroke="${t.accent}" stroke-width="2"/>
    <text x="96" y="123" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" letter-spacing="2" fill="${t.accent}">${esc(badge)}</text>
    ${headSvg}
    ${subSvg}
    ${mediaFrameSvg}
    ${footerSvg(0, totalSlides, t)}
  </svg>`;

  const layers = [];
  if (isSplit) {
    const halfW = Math.floor((W - 144 - 24) / 2);
    const [b1, b2] = await Promise.all([fetchImageBuffer(imageUrl), fetchImageBuffer(imageUrl2)]);
    if (b1) {
      const f1 = await sharp(b1).resize(halfW - 36, cardH - 36, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } }).png().toBuffer();
      layers.push({ input: f1, left: 90, top: cardY + 18 });
    }
    if (b2) {
      const f2 = await sharp(b2).resize(halfW - 36, cardH - 36, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } }).png().toBuffer();
      layers.push({ input: f2, left: 72 + halfW + 24 + 18, top: cardY + 18 });
    }
    // Re-draw VS badge on top of images
    const vsOverlay = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <circle cx="${W / 2}" cy="${cardY + Math.floor(cardH / 2)}" r="46" fill="${t.accent2}" stroke="${t.bg1}" stroke-width="6"/>
      <text x="${W / 2}" y="${cardY + Math.floor(cardH / 2) + 12}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="900" fill="#0B1120">VS</text>
    </svg>`;
    layers.push({ input: Buffer.from(vsOverlay), left: 0, top: 0 });
  } else {
    const b1 = await fetchImageBuffer(imageUrl);
    if (b1) {
      const fitted = await sharp(b1).resize(W - 200, cardH - 44, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } }).png().toBuffer();
      layers.push({ input: fitted, left: 100, top: cardY + 22 });
    }
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(Buffer.from(svg)).composite(layers).jpeg({ quality: 92, mozjpeg: true }).toFile(outPath);
  return outPath;
}

export async function renderPointSlide({ style = 'dark-editorial', index, totalSlides = 6, numberLabel, eyebrow, title, subtitle, bullets = [], proTip = '', outPath }) {
  const t = getTheme(style);
  const titleLines = wrapText(title, 22);
  const subLines = wrapText(subtitle, 44);

  const titleY = 248;
  const titleSvg = titleLines
    .map((line, i) => `<text x="72" y="${titleY + i * 68}" font-family="Segoe UI, Arial, sans-serif" font-size="55" font-weight="900" fill="${t.title}">${esc(line)}</text>`)
    .join('');

  const subY = titleY + titleLines.length * 68 + 14;
  const subSvg = subLines
    .map((line, i) => `<text x="72" y="${subY + i * 38}" font-family="Segoe UI, Arial, sans-serif" font-size="27" font-weight="500" fill="${t.muted}">${esc(line)}</text>`)
    .join('');

  let curY = subY + subLines.length * 38 + 40;
  let cardsSvg = '';
  for (let i = 0; i < bullets.length; i++) {
    const bLines = wrapText(bullets[i], 38);
    const boxH = Math.max(96, bLines.length * 40 + 48);
    cardsSvg += `
      <rect x="72" y="${curY}" width="${W - 144}" height="${boxH}" rx="20" fill="${t.cardFill}" stroke="${t.cardStroke}" stroke-width="2"/>
      <circle cx="118" cy="${curY + Math.floor(boxH / 2)}" r="16" fill="${t.accent2}"/>
      <text x="118" y="${curY + Math.floor(boxH / 2) + 8}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="900" fill="${t.isLight ? '#FFFFFF' : '#090D16'}">&#10003;</text>
      ${bLines.map((l, li) => `<text x="156" y="${curY + 48 + li * 40}" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="600" fill="${t.bulletText}">${esc(l)}</text>`).join('')}
    `;
    curY += boxH + 20;
  }

  let tipSvg = '';
  if (proTip) {
    const tipLines = wrapText(proTip, 42);
    const tipH = tipLines.length * 36 + 52;
    const tipY = Math.min(curY + 18, H - 140 - tipH);
    tipSvg = `
      <rect x="72" y="${tipY}" width="${W - 144}" height="${tipH}" rx="18" fill="${t.tipFill}" stroke="${t.accent}" stroke-width="2"/>
      ${tipLines.map((l, li) => `<text x="104" y="${tipY + 46 + li * 36}" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="700" fill="${t.tipText}">${esc(l)}</text>`).join('')}
    `;
  }

  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${t.bg1}"/>
        <stop offset="100%" stop-color="${t.bg2}"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    ${progressBarSvg(index, totalSlides, t)}
    <rect x="72" y="100" width="110" height="72" rx="18" fill="${t.accent}"/>
    <text x="127" y="150" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="40" font-weight="900" fill="${t.numText}">${esc(numberLabel)}</text>
    <text x="206" y="146" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="800" letter-spacing="2.5" fill="${t.accent2}">${esc(eyebrow)}</text>
    ${titleSvg}
    ${subSvg}
    ${cardsSvg}
    ${tipSvg}
    ${footerSvg(index, totalSlides, t)}
  </svg>`;

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(Buffer.from(svg)).jpeg({ quality: 92, mozjpeg: true }).toFile(outPath);
  return outPath;
}

export async function renderCtaSlide({ style = 'dark-editorial', index, totalSlides = 6, badge, headline, subline, details = [], outPath }) {
  const t = getTheme(style);
  const headLines = wrapText(headline, 20);
  const subLines = wrapText(subline, 38);

  const headY = 285;
  const headSvg = headLines
    .map((line, i) => `<text x="${W / 2}" y="${headY + i * 74}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="62" font-weight="900" fill="${i === headLines.length - 1 ? t.accent : t.title}">${esc(line)}</text>`)
    .join('');

  const subY = headY + headLines.length * 74 + 22;
  const subSvg = subLines
    .map((line, i) => `<text x="${W / 2}" y="${subY + i * 42}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="29" font-weight="500" fill="${t.sub}">${esc(line)}</text>`)
    .join('');

  const boxY = subY + subLines.length * 42 + 52;
  const boxH = details.length * 78 + 64;
  const detSvg = details
    .map((d, i) => {
      const y = boxY + 60 + i * 78;
      return `
        <text x="120" y="${y}" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" letter-spacing="1.5" fill="${t.accent}">${esc(d.label)}</text>
        <text x="120" y="${y + 34}" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="700" fill="${t.title}">${esc(d.value)}</text>
      `;
    })
    .join('');

  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${t.bg1}"/>
        <stop offset="100%" stop-color="${t.bg2}"/>
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="22%" r="60%">
        <stop offset="0%" stop-color="${t.glow}"/>
        <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
      </radialGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    <rect width="${W}" height="${H}" fill="url(#glow)"/>
    ${progressBarSvg(index, totalSlides, t)}
    <rect x="${(W - 440) / 2}" y="136" width="440" height="50" rx="25" fill="${t.tipFill}" stroke="${t.accent2}" stroke-width="2"/>
    <text x="${W / 2}" y="169" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" letter-spacing="2" fill="${t.accent2}">${esc(badge)}</text>
    ${headSvg}
    ${subSvg}
    <rect x="72" y="${boxY}" width="${W - 144}" height="${boxH}" rx="28" fill="${t.cardFill}" stroke="${t.accent}" stroke-width="2"/>
    ${detSvg}
    ${footerSvg(index, totalSlides, t)}
  </svg>`;

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(Buffer.from(svg)).jpeg({ quality: 92, mozjpeg: true }).toFile(outPath);
  return outPath;
}

export async function renderCarouselPost(post, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const slides = post.slides || [];
  const totalSlides = slides.length;
  const renderedPaths = [];

  for (let i = 0; i < totalSlides; i++) {
    const s = slides[i];
    const outPath = path.join(outDir, `slide-${String(i + 1).padStart(2, '0')}.jpg`);
    if (s.type === 'cover') {
      await renderCoverSlide({
        style: post.visualStyle,
        badge: s.badge,
        headline: s.headline,
        subline: s.subline,
        imageUrl: s.imageUrl,
        imageUrl2: s.imageUrl2 || null,
        totalSlides,
        outPath,
      });
    } else if (s.type === 'cta') {
      await renderCtaSlide({
        style: post.visualStyle,
        index: i,
        totalSlides,
        badge: s.badge || 'SAVE & SEND TO A FRIEND',
        headline: s.headline,
        subline: s.subline,
        details: s.details || [
          { label: 'VISIT OUR SHOP', value: 'The Bazaar Plaza, Moi Ave, 10th Flr, Suite 1038' },
          { label: 'WHATSAPP / CALL', value: '+254 739 238 917' },
          { label: 'LIVE STOCK & PRICES', value: 'Tap Link in Bio (@zentechelectronics_kenya)' },
        ],
        outPath,
      });
    } else {
      await renderPointSlide({
        style: post.visualStyle,
        index: i,
        totalSlides,
        numberLabel: s.numberLabel || String(i).padStart(2, '0'),
        eyebrow: s.eyebrow || 'KEY DETAIL',
        title: s.title,
        subtitle: s.subtitle || '',
        bullets: s.bullets || [],
        proTip: s.proTip || '',
        outPath,
      });
    }
    renderedPaths.push(outPath);
  }
  return renderedPaths;
}
