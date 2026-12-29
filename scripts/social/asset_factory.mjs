import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { validatePostCandidate, buildWhatsappRefLink } from './social_preflight.mjs';

const STATE_FILE = path.resolve('social_ops/state/catalog_state.json');
const LOGO_URL = 'https://zentechelectronics.com/cdn/shop/files/Website-logo-2.png?v=1738557443';
const QA_DIR = path.resolve('social_ops/qa_20_flyers');
const ARTIFACT_DIR = 'C:/Users/admin/.gemini/antigravity/brain/f3039567-51b9-4810-90df-f477073101dc';

let cachedLogo = null;
async function getLogo() {
  if (cachedLogo) return cachedLogo;
  const res = await fetch(LOGO_URL);
  if (!res.ok) throw new Error(`Logo fetch failed: ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const resized = await sharp(buf).resize({ width: 210, withoutEnlargement: true }).png().toBuffer();
  const meta = await sharp(resized).metadata();
  cachedLogo = { buf: resized, w: meta.width, h: meta.height };
  return cachedLogo;
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function fmtKsh(n) {
  return 'KSh ' + Math.round(Number(n)).toLocaleString('en-KE');
}

function cleanHeadline(title) {
  return title
    .replace(/\s*[-–|].*$/g, '')
    .replace(/\s*\(.*?\)/g, '')
    .trim()
    .slice(0, 32)
    .toUpperCase();
}

export async function renderSpecFlyer(prod, outPath, refCode) {
  const logo = await getLogo();
  const imgRes = await fetch(prod.imageUrl);
  if (!imgRes.ok) throw new Error(`Product image fetch failed (${imgRes.status}) for ${prod.handle}`);
  const prodRaw = Buffer.from(await imgRes.arrayBuffer());
  const prodImg = await sharp(prodRaw)
    .resize(420, 600, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
    .png()
    .toBuffer();

  const specs = prod.verifiedSpecs.slice(0, 6);
  const priceStr = fmtKsh(prod.price);
  const headline = cleanHeadline(prod.title);
  const badgeText = prod.isExUkLaptop ? 'LABELLED & TESTED EX-UK · NAIROBI CBD' : 'IN STOCK · NAIROBI CBD';
  const inspectShort = prod.isExUkLaptop
    ? 'Test at Counter Before Paying'
    : 'Inspect Sealed Box & Verify Serial/IMEI';
  const subText = `${prod.vendor || 'Zentech'} · Verified Live Price · ${inspectShort}`;

  const specRowsSvg = specs.map(([k, v], idx) => {
    const y = 470 + idx * 92;
    return `
      <rect x="520" y="${y}" width="500" height="76" rx="14" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="1.5"/>
      <rect x="520" y="${y}" width="6" height="76" rx="3" fill="#0F172A"/>
      <text x="544" y="${y + 30}" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="700" fill="#64748B" letter-spacing="1">${esc(k.toUpperCase())}</text>
      <text x="544" y="${y + 58}" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="700" fill="#0F172A">${esc(v.slice(0, 38))}</text>
    `;
  }).join('');

  const svg = `<svg width="1080" height="1350" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="100%" stop-color="#F1F5F9"/>
      </linearGradient>
    </defs>
    <rect width="1080" height="1350" fill="url(#bg)"/>
    <rect x="0" y="0" width="1080" height="14" fill="#F59E0B"/>
    <circle cx="1040" cy="110" r="170" fill="#F59E0B" fill-opacity="0.08"/>

    <rect x="60" y="52" width="420" height="44" rx="22" fill="#FEF3C7" stroke="#F59E0B" stroke-width="1.5"/>
    <text x="270" y="80" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="800" fill="#92400E" letter-spacing="1">${esc(badgeText)}</text>

    <text x="60" y="176" font-family="Segoe UI, Arial, sans-serif" font-size="48" font-weight="900" fill="#0F172A">${esc(headline)}</text>
    <text x="60" y="218" font-family="Segoe UI, Arial, sans-serif" font-size="23" font-weight="600" fill="#475569">${esc(subText)}</text>

    <rect x="60" y="252" width="370" height="82" rx="18" fill="#0F172A"/>
    <text x="90" y="284" font-family="Segoe UI, Arial, sans-serif" font-size="15" font-weight="700" fill="#94A3B8" letter-spacing="1.5">LIVE CASH PRICE</text>
    <text x="90" y="320" font-family="Segoe UI, Arial, sans-serif" font-size="36" font-weight="900" fill="#FBBF24">${esc(priceStr)}</text>

    <rect x="450" y="252" width="570" height="82" rx="18" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.5"/>
    <text x="480" y="286" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="800" fill="#0F172A">Same-Day Nairobi Delivery · Countrywide Courier</text>
    <text x="480" y="316" font-family="Segoe UI, Arial, sans-serif" font-size="17" font-weight="600" fill="#475569">M-Pesa · Card · Pay on Delivery in Nairobi</text>

    <rect x="60" y="380" width="430" height="710" rx="26" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
    <text x="275" y="424" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="15" font-weight="700" fill="#64748B" letter-spacing="1.5">VERIFIED STOCK PHOTO</text>

    <text x="520" y="424" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="800" fill="#0F172A">VERIFIED SPECIFICATIONS</text>
    <rect x="520" y="438" width="90" height="5" rx="2.5" fill="#F59E0B"/>
    ${specRowsSvg}

    <rect x="60" y="1145" width="960" height="150" rx="22" fill="#0F172A"/>
    <rect x="60" y="1145" width="960" height="56" rx="22" fill="#F59E0B"/>
    <rect x="60" y="1175" width="960" height="26" fill="#F59E0B"/>
    <text x="540" y="1183" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="900" fill="#0F172A">CALL / WHATSAPP: +254 739 238 917   ·   ZENTECHELECTRONICS.COM</text>
    <text x="540" y="1238" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="#FFFFFF">The Bazaar Plaza, Moi Avenue · 10th Floor, Wing A, Suite 1038</text>
    <text x="540" y="1272" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="600" fill="#94A3B8">Nairobi CBD  ·  Open Mon–Sat  ·  ${esc(inspectShort)}</text>
  </svg>`;

  await sharp(Buffer.from(svg))
    .composite([
      { input: logo.buf, left: 1020 - logo.w, top: 44 },
      { input: prodImg, left: 65, top: 455 },
    ])
    .png()
    .toFile(outPath);
}

// Photo Mode Carousel Generator (4 swipeable 1080x1350 slides for TikTok & Instagram)
export async function renderPhotoModeCarousel(prod, outDir, { lppNote = null } = {}) {
  fs.mkdirSync(outDir, { recursive: true });
  const logo = await getLogo();
  const imgRes = await fetch(prod.imageUrl);
  if (!imgRes.ok) throw new Error(`Product image fetch failed (${imgRes.status}) for ${prod.handle}`);
  const prodRaw = Buffer.from(await imgRes.arrayBuffer());
  const prodHero = await sharp(prodRaw)
    .resize(620, 620, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
    .png()
    .toBuffer();

  const priceStr = fmtKsh(prod.price);
  const headline = cleanHeadline(prod.title);
  const badgeText = prod.isExUkLaptop ? 'EX-UK · NAIROBI CBD' : 'IN STOCK · NAIROBI CBD';
  const inspectLine = prod.isExUkLaptop
    ? 'Test at our Bazaar Plaza counter before you pay'
    : 'Inspect sealed box & verify serial/IMEI before paying';
  const specs = (prod.verifiedSpecs || []).slice(0, 6);
  const lppRows = prod.lpp?.rows || [];
  const slidePaths = [];

  // Slide 1: Cover / Hero
  const s1Path = path.join(outDir, 'slide_1_cover.png');
  const s1Svg = `<svg width="1080" height="1350" xmlns="http://www.w3.org/2000/svg">
    <rect width="1080" height="1350" fill="#FFFFFF"/>
    <rect x="0" y="0" width="1080" height="16" fill="#F59E0B"/>
    <rect x="60" y="56" width="360" height="44" rx="22" fill="#FEF3C7" stroke="#F59E0B" stroke-width="1.5"/>
    <text x="240" y="84" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="800" fill="#92400E" letter-spacing="1">${esc(badgeText)}</text>
    <text x="60" y="176" font-family="Segoe UI, Arial, sans-serif" font-size="52" font-weight="900" fill="#0F172A">${esc(headline)}</text>
    <rect x="60" y="210" width="420" height="88" rx="20" fill="#0F172A"/>
    <text x="92" y="244" font-family="Segoe UI, Arial, sans-serif" font-size="15" font-weight="700" fill="#94A3B8" letter-spacing="1.5">LIVE CASH PRICE</text>
    <text x="92" y="282" font-family="Segoe UI, Arial, sans-serif" font-size="40" font-weight="900" fill="#FBBF24">${esc(priceStr)}</text>
    <rect x="190" y="340" width="700" height="700" rx="32" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
    <rect x="60" y="1110" width="960" height="170" rx="24" fill="#0F172A"/>
    <text x="540" y="1182" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="800" fill="#FFFFFF">SWIPE FOR VERIFIED SPECS &amp; BUYING INFO →</text>
    <text x="540" y="1234" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="600" fill="#FBBF24">1 / 4  ·  Zentech Electronics · Nairobi CBD</text>
  </svg>`;
  await sharp(Buffer.from(s1Svg))
    .composite([
      { input: logo.buf, left: 1020 - logo.w, top: 44 },
      { input: prodHero, left: 230, top: 380 },
    ])
    .png()
    .toFile(s1Path);
  slidePaths.push(s1Path);

  // Slide 2: Verified Specifications
  const s2Path = path.join(outDir, 'slide_2_specs.png');
  const specCards = specs.slice(0, 6).map(([k, v], i) => {
    const y = 260 + i * 145;
    return `
      <rect x="60" y="${y}" width="960" height="120" rx="20" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.5"/>
      <rect x="60" y="${y}" width="10" height="120" rx="5" fill="#F59E0B"/>
      <text x="96" y="${y + 44}" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="#64748B" letter-spacing="1">${esc(k.toUpperCase())}</text>
      <text x="96" y="${y + 88}" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="800" fill="#0F172A">${esc(v.slice(0, 44))}</text>
    `;
  }).join('');
  const s2Svg = `<svg width="1080" height="1350" xmlns="http://www.w3.org/2000/svg">
    <rect width="1080" height="1350" fill="#FFFFFF"/>
    <rect x="0" y="0" width="1080" height="16" fill="#F59E0B"/>
    <text x="60" y="120" font-family="Segoe UI, Arial, sans-serif" font-size="44" font-weight="900" fill="#0F172A">VERIFIED SPECIFICATIONS</text>
    <text x="60" y="170" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="600" fill="#475569">${esc(headline)} · ${esc(priceStr)}</text>
    <rect x="60" y="198" width="120" height="6" rx="3" fill="#F59E0B"/>
    ${specCards}
    <text x="540" y="1280" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#64748B">2 / 4  ·  Swipe for Payment &amp; Delivery Options →</text>
  </svg>`;
  await sharp(Buffer.from(s2Svg))
    .composite([{ input: logo.buf, left: 1020 - logo.w, top: 44 }])
    .png()
    .toFile(s2Path);
  slidePaths.push(s2Path);

  // Slide 3: Lipa Pole Pole / Payment & Delivery
  const s3Path = path.join(outDir, 'slide_3_buying.png');
  let s3Body = '';
  if (lppRows.length > 0) {
    const rowsSvg = lppRows.slice(0, 5).map((r, i) => {
      const y = 330 + i * 110;
      return `
        <rect x="60" y="${y}" width="960" height="90" rx="16" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.5"/>
        <text x="100" y="${y + 56}" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="800" fill="#0F172A">Deposit: ${esc(r.deposit)}</text>
        <text x="980" y="${y + 56}" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="900" fill="#B45309">Today: ${esc(r.today)}</text>
      `;
    }).join('');
    s3Body = `
      <text x="60" y="120" font-family="Segoe UI, Arial, sans-serif" font-size="44" font-weight="900" fill="#0F172A">LIPA POLE POLE OPTIONS</text>
      <text x="60" y="170" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="600" fill="#475569">${esc(headline)} · Cash: ${esc(priceStr)}</text>
      <rect x="60" y="200" width="120" height="6" rx="3" fill="#F59E0B"/>
      <text x="60" y="280" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="#475569">VERIFIED DEPOSIT &amp; TOTAL UPFRONT (TODAY)</text>
      ${rowsSvg}
    `;
  } else {
    const lppBanner = lppNote
      ? `<rect x="60" y="300" width="960" height="140" rx="22" fill="#FEF3C7" stroke="#F59E0B" stroke-width="2"/>
         <text x="540" y="362" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="900" fill="#92400E">${esc(lppNote)}</text>
         <text x="540" y="408" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600" fill="#78350F">Ask on WhatsApp +254 739 238 917 for current eligibility</text>`
      : `<rect x="60" y="300" width="960" height="140" rx="22" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/>
         <text x="540" y="362" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="900" fill="#0F172A">LIVE CASH PRICE: ${esc(priceStr)}</text>
         <text x="540" y="408" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600" fill="#475569">M-Pesa · Card · Cash on Pickup or Nairobi Delivery</text>`;
    s3Body = `
      <text x="60" y="120" font-family="Segoe UI, Arial, sans-serif" font-size="44" font-weight="900" fill="#0F172A">HOW TO BUY IN NAIROBI</text>
      <text x="60" y="170" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="600" fill="#475569">${esc(headline)}</text>
      <rect x="60" y="200" width="120" height="6" rx="3" fill="#F59E0B"/>
      ${lppBanner}
      <rect x="60" y="490" width="960" height="150" rx="22" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.5"/>
      <text x="100" y="550" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="800" fill="#0F172A">1. Same-Day Nairobi Delivery</text>
      <text x="100" y="596" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600" fill="#475569">Pay on delivery in Nairobi or pick up at Bazaar Plaza CBD.</text>
      <rect x="60" y="670" width="960" height="150" rx="22" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.5"/>
      <text x="100" y="730" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="800" fill="#0F172A">2. Countrywide Courier Dispatch</text>
      <text x="100" y="776" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600" fill="#475569">Tracked parcel dispatch to Mombasa, Kisumu, Nakuru, Eldoret &amp; more.</text>
      <rect x="60" y="850" width="960" height="150" rx="22" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.5"/>
      <text x="100" y="910" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="800" fill="#0F172A">3. Transparent Counter Policy</text>
      <text x="100" y="956" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600" fill="#475569">${esc(inspectLine)}</text>
    `;
  }
  const s3Svg = `<svg width="1080" height="1350" xmlns="http://www.w3.org/2000/svg">
    <rect width="1080" height="1350" fill="#FFFFFF"/>
    <rect x="0" y="0" width="1080" height="16" fill="#F59E0B"/>
    ${s3Body}
    <text x="540" y="1280" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#64748B">3 / 4  ·  Swipe for Shop Location &amp; Contact →</text>
  </svg>`;
  await sharp(Buffer.from(s3Svg))
    .composite([{ input: logo.buf, left: 1020 - logo.w, top: 44 }])
    .png()
    .toFile(s3Path);
  slidePaths.push(s3Path);

  // Slide 4: Shop CTA
  const s4Path = path.join(outDir, 'slide_4_cta.png');
  const s4Svg = `<svg width="1080" height="1350" xmlns="http://www.w3.org/2000/svg">
    <rect width="1080" height="1350" fill="#0F172A"/>
    <rect x="0" y="0" width="1080" height="16" fill="#F59E0B"/>
    <text x="540" y="250" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="50" font-weight="900" fill="#FFFFFF">VISIT ZENTECH IN NAIROBI CBD</text>
    <rect x="460" y="286" width="160" height="6" rx="3" fill="#F59E0B"/>
    <rect x="80" y="360" width="920" height="220" rx="28" fill="#1E293B" stroke="#334155" stroke-width="2"/>
    <text x="540" y="435" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="800" fill="#FBBF24">THE BAZAAR PLAZA, MOI AVENUE</text>
    <text x="540" y="485" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="700" fill="#FFFFFF">10th Floor, Wing A, Suite 1038 · Nairobi CBD</text>
    <text x="540" y="535" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600" fill="#94A3B8">Open Mon–Sat  ·  ${esc(inspectLine)}</text>
    <rect x="80" y="640" width="920" height="200" rx="28" fill="#F59E0B"/>
    <text x="540" y="720" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="900" fill="#0F172A">CALL / WHATSAPP: +254 739 238 917</text>
    <text x="540" y="778" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="800" fill="#0F172A">TAP THE LINK IN BIO TO ORDER ONLINE</text>
    <text x="540" y="1270" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#94A3B8">4 / 4  ·  Zentech Electronics Kenya</text>
  </svg>`;
  await sharp(Buffer.from(s4Svg))
    .composite([{ input: logo.buf, left: 435, top: 80 }])
    .png()
    .toFile(s4Path);
  slidePaths.push(s4Path);

  return slidePaths;
}

// Clean Real Photo Card (minimal overlay, alternates light/dark theme for visual variety on IG/FB/TikTok)
export async function renderCleanPhotoCard(prod, outPath, { localPhotoPath = null, darkTheme = false } = {}) {
  const logo = await getLogo();
  let imgBuf;
  if (localPhotoPath && fs.existsSync(localPhotoPath)) {
    imgBuf = fs.readFileSync(localPhotoPath);
  } else {
    const imgRes = await fetch(prod.imageUrl);
    if (!imgRes.ok) throw new Error(`Product image fetch failed (${imgRes.status}) for ${prod.handle}`);
    imgBuf = Buffer.from(await imgRes.arrayBuffer());
  }

  const photo = await sharp(imgBuf)
    .resize(1080, 1080, { fit: 'cover', position: 'centre' })
    .png()
    .toBuffer();

  const priceStr = fmtKsh(prod.price);
  const headline = cleanHeadline(prod.title);
  const bg = darkTheme ? '#0F172A' : '#FFFFFF';
  const fg = darkTheme ? '#FFFFFF' : '#0F172A';
  const sub = darkTheme ? '#94A3B8' : '#475569';
  const inspectShort = prod.isExUkLaptop ? 'Test at Counter Before Paying' : 'Inspect Sealed Box & Verify Serial/IMEI';

  const footerSvg = `<svg width="1080" height="1350" xmlns="http://www.w3.org/2000/svg">
    <rect width="1080" height="1350" fill="${bg}"/>
    <rect x="0" y="1080" width="1080" height="8" fill="#F59E0B"/>
    <text x="56" y="1148" font-family="Segoe UI, Arial, sans-serif" font-size="38" font-weight="900" fill="${fg}">${esc(headline)}</text>
    <text x="56" y="1192" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600" fill="${sub}">${esc(inspectShort)} · Nairobi CBD</text>
    <rect x="56" y="1220" width="360" height="72" rx="16" fill="#F59E0B"/>
    <text x="236" y="1267" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="900" fill="#0F172A">${esc(priceStr)}</text>
    <text x="1024" y="1266" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="${sub}">WhatsApp +254 739 238 917</text>
  </svg>`;

  await sharp(Buffer.from(footerSvg))
    .composite([
      { input: photo, left: 0, top: 0 },
      { input: logo.buf, left: 1030 - logo.w, top: 32 },
    ])
    .png()
    .toFile(outPath);
}

// Head-to-Head "A vs B" Comparison Card (drives comments & debates on IG/TikTok/X)
export async function renderVsComparisonCard(prodA, prodB, outPath) {
  const logo = await getLogo();
  const fetchProd = async (url) => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`Image fetch failed (${r.status})`);
    return sharp(Buffer.from(await r.arrayBuffer()))
      .resize(400, 440, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .png()
      .toBuffer();
  };
  const [imgA, imgB] = await Promise.all([fetchProd(prodA.imageUrl), fetchProd(prodB.imageUrl)]);

  const svg = `<svg width="1080" height="1350" xmlns="http://www.w3.org/2000/svg">
    <rect width="1080" height="1350" fill="#0F172A"/>
    <rect x="0" y="0" width="1080" height="14" fill="#F59E0B"/>
    <text x="540" y="110" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="44" font-weight="900" fill="#FFFFFF">WHICH ONE ARE YOU PICKING?</text>
    <text x="540" y="156" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600" fill="#94A3B8">Live Nairobi CBD Prices · Drop Your Pick Below</text>

    <rect x="44" y="210" width="470" height="860" rx="26" fill="#FFFFFF"/>
    <rect x="566" y="210" width="470" height="860" rx="26" fill="#FFFFFF"/>
    <circle cx="540" cy="520" r="46" fill="#F59E0B" stroke="#0F172A" stroke-width="6"/>
    <text x="540" y="534" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="900" fill="#0F172A">VS</text>

    <text x="279" y="740" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="900" fill="#0F172A">${esc(cleanHeadline(prodA.title).slice(0, 22))}</text>
    <rect x="104" y="772" width="350" height="66" rx="16" fill="#0F172A"/>
    <text x="279" y="816" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="32" font-weight="900" fill="#FBBF24">${esc(fmtKsh(prodA.price))}</text>
    <text x="279" y="890" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#475569">${esc((prodA.verifiedSpecs?.[0]?.[1] || '').slice(0, 32))}</text>
    <text x="279" y="930" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#475569">${esc((prodA.verifiedSpecs?.[1]?.[1] || '').slice(0, 32))}</text>

    <text x="801" y="740" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="900" fill="#0F172A">${esc(cleanHeadline(prodB.title).slice(0, 22))}</text>
    <rect x="626" y="772" width="350" height="66" rx="16" fill="#0F172A"/>
    <text x="801" y="816" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="32" font-weight="900" fill="#FBBF24">${esc(fmtKsh(prodB.price))}</text>
    <text x="801" y="890" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#475569">${esc((prodB.verifiedSpecs?.[0]?.[1] || '').slice(0, 32))}</text>
    <text x="801" y="930" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#475569">${esc((prodB.verifiedSpecs?.[1]?.[1] || '').slice(0, 32))}</text>

    <rect x="44" y="1120" width="992" height="160" rx="22" fill="#1E293B"/>
    <text x="540" y="1186" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="900" fill="#FBBF24">THE BAZAAR PLAZA, MOI AVENUE · SUITE 1038</text>
    <text x="540" y="1236" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="#FFFFFF">Call / WhatsApp +254 739 238 917  ·  Link in Bio</text>
  </svg>`;

  await sharp(Buffer.from(svg))
    .composite([
      { input: imgA, left: 79, top: 240 },
      { input: imgB, left: 601, top: 240 },
      { input: logo.buf, left: 540 - Math.round(logo.w / 2), top: 985 },
    ])
    .png()
    .toFile(outPath);
}

// Ruben Hassid-Style 4:5 (1080x1350) LinkedIn Infographic / Cheat Sheet (zero prices, zero ad clutter)
export async function renderLinkedinCheatSheet({ kicker, title, subtitle, steps, footerNote, theme = 'light' }, outPath) {
  const logo = await getLogo();
  const isDark = theme === 'dark';
  const bg = isDark ? '#0B1120' : '#F8FAFC';
  const cardBg = isDark ? '#1E293B' : '#FFFFFF';
  const cardBorder = isDark ? '#334155' : '#E2E8F0';
  const titleColor = isDark ? '#FFFFFF' : '#0F172A';
  const subColor = isDark ? '#94A3B8' : '#475569';
  const bodyColor = isDark ? '#E2E8F0' : '#1E293B';
  const accent = '#F59E0B';

  const count = Math.min(steps.length, 5);
  const startY = 330;
  const gap = count >= 5 ? 168 : 200;
  const cardH = count >= 5 ? 144 : 172;

  const cardsSvg = steps.slice(0, 5).map((st, idx) => {
    const y = startY + idx * gap;
    return `
      <rect x="64" y="${y}" width="952" height="${cardH}" rx="22" fill="${cardBg}" stroke="${cardBorder}" stroke-width="2"/>
      <circle cx="122" cy="${y + Math.round(cardH / 2)}" r="30" fill="${accent}"/>
      <text x="122" y="${y + Math.round(cardH / 2) + 11}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="900" fill="#0F172A">${idx + 1}</text>
      <text x="178" y="${y + 54}" font-family="Segoe UI, Arial, sans-serif" font-size="27" font-weight="900" fill="${titleColor}">${esc(st.heading)}</text>
      <text x="178" y="${y + 96}" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600" fill="${bodyColor}">${esc(st.detail)}</text>
      ${st.detail2 ? `<text x="178" y="${y + 128}" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600" fill="${bodyColor}">${esc(st.detail2)}</text>` : ''}
    `;
  }).join('');

  const svg = `<svg width="1080" height="1350" xmlns="http://www.w3.org/2000/svg">
    <rect width="1080" height="1350" fill="${bg}"/>
    <rect x="0" y="0" width="1080" height="14" fill="${accent}"/>
    <rect x="64" y="56" width="380" height="42" rx="21" fill="${isDark ? '#1E293B' : '#FEF3C7'}" stroke="${accent}" stroke-width="1.5"/>
    <text x="254" y="83" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="800" fill="${isDark ? '#FBBF24' : '#92400E'}" letter-spacing="1.5">${esc(kicker.toUpperCase())}</text>
    <text x="64" y="176" font-family="Segoe UI, Arial, sans-serif" font-size="48" font-weight="900" fill="${titleColor}">${esc(title)}</text>
    <text x="64" y="232" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="600" fill="${subColor}">${esc(subtitle)}</text>
    <rect x="64" y="264" width="120" height="6" rx="3" fill="${accent}"/>
    ${cardsSvg}
    <line x1="64" y1="1225" x2="1016" y2="1225" stroke="${cardBorder}" stroke-width="2"/>
    <text x="64" y="1280" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="700" fill="${subColor}">${esc(footerNote)}</text>
    <text x="1016" y="1280" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="800" fill="${accent}">SAVE FOR LATER</text>
  </svg>`;

  await sharp(Buffer.from(svg))
    .composite([{ input: logo.buf, left: 1016 - logo.w, top: 44 }])
    .png()
    .toFile(outPath);
}

// Statistical Horizontal Bar Chart Renderer (1080x1350, median line, green/red bars, source footnote, Zentech handle bar)
export async function renderStatBarChart({ title, titleAccent = '', subtitle, unit = '%', median = null, higherIsBetter = true, rows = [], sourceNote = '' }, outPath) {
  const maxVal = Math.max(...rows.map(r => Number(r.value) || 0), 1);
  const axisMax = Math.ceil(maxVal * 1.15);
  const chartLeft = 290;
  const chartWidth = 650;
  const startY = 275;
  const rowGap = Math.min(92, Math.floor(820 / Math.max(rows.length, 1)));
  const barH = Math.min(54, rowGap - 22);

  const medX = median !== null ? Math.round(chartLeft + (median / axisMax) * chartWidth) : null;
  const barsSvg = rows.map((r, i) => {
    const y = startY + i * rowGap;
    const w = Math.max(12, Math.round((Number(r.value) / axisMax) * chartWidth));
    let color = '#15803D';
    if (median !== null) {
      if (Math.abs(r.value - median) < 0.01) color = '#64748B';
      else if (higherIsBetter) color = r.value >= median ? '#15803D' : '#DC2626';
      else color = r.value <= median ? '#15803D' : '#DC2626';
    }
    return `
      <rect x="44" y="${y}" width="228" height="${barH}" rx="10" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1.5"/>
      <text x="158" y="${y + Math.round(barH / 2) + 8}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="800" fill="#0F172A">${esc(r.label)}</text>
      <rect x="${chartLeft}" y="${y}" width="${w}" height="${barH}" rx="8" fill="${color}"/>
      <text x="${chartLeft + w + 14}" y="${y + Math.round(barH / 2) + 9}" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="900" fill="#0F172A">${esc(String(r.value))}${esc(unit)}</text>
    `;
  }).join('');

  const medLineSvg = medX !== null ? `
    <line x1="${medX}" y1="${startY - 26}" x2="${medX}" y2="${startY + rows.length * rowGap}" stroke="#475569" stroke-width="2.5" stroke-dasharray="6,6"/>
    <rect x="${medX - 88}" y="${startY - 58}" width="176" height="32" rx="16" fill="#F1F5F9" stroke="#94A3B8" stroke-width="1.5"/>
    <text x="${medX}" y="${startY - 37}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="800" fill="#0F172A">Median ${esc(String(median))}${esc(unit)}</text>
  ` : '';

  const legendSvg = median !== null ? `
    <rect x="240" y="182" width="18" height="18" rx="4" fill="#15803D"/>
    <text x="266" y="197" font-family="Segoe UI, Arial, sans-serif" font-size="17" font-weight="700" fill="#334155">${higherIsBetter ? 'Above median (stronger)' : 'Below median (better)'}</text>
    <rect x="560" y="182" width="18" height="18" rx="4" fill="#DC2626"/>
    <text x="586" y="197" font-family="Segoe UI, Arial, sans-serif" font-size="17" font-weight="700" fill="#334155">${higherIsBetter ? 'Below median (weaker)' : 'Above median (costlier)'}</text>
  ` : '';

  const svg = `<svg width="1080" height="1350" xmlns="http://www.w3.org/2000/svg">
    <rect width="1080" height="1350" fill="#F8FAFC"/>
    <text x="540" y="90" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="40" font-weight="900" fill="#0F172A">${esc(title)} <tspan fill="#15803D">${esc(titleAccent)}</tspan></text>
    <line x1="140" y1="112" x2="940" y2="112" stroke="#15803D" stroke-width="4"/>
    <text x="540" y="152" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600" fill="#475569">${esc(subtitle)}</text>
    ${legendSvg}
    ${barsSvg}
    ${medLineSvg}
    <text x="540" y="1185" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="17" font-style="italic" fill="#64748B">${esc(sourceNote)}</text>
    <rect x="110" y="1220" width="860" height="48" rx="8" fill="#0F172A"/>
    <text x="540" y="1251" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#FBBF24">ZENTECHELECTRONICS.COM  ·  WhatsApp: +254 739 238 917</text>
    <text x="540" y="1308" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="19" font-weight="800" fill="#0F172A">Zentech Electronics Kenya  ·  The Bazaar Plaza, Nairobi CBD</text>
  </svg>`;

  await sharp(Buffer.from(svg)).png().toFile(outPath);
}

// Editorial 2-Column Decision Matrix / Framework Card (1080x1350, warm paper tone, crisp typography, subtle watermark)
export async function renderEditorialFrameworkCard({ kicker, title, subtitle, leftHeader, rightHeader, rows = [], takeaway = '', style = 'paper' }, outPath) {
  const isSlate = style === 'slate';
  const bg = isSlate ? '#F1F5F9' : '#FAF7F0';
  const leftBg = isSlate ? '#FEF2F2' : '#FFFFFF';
  const rightBg = isSlate ? '#F0FDF4' : '#FFFFFF';
  const leftAccent = '#B91C1C';
  const rightAccent = '#15803D';
  const borderCol = isSlate ? '#CBD5E1' : '#D6CFC2';

  const count = Math.min(rows.length, 6);
  const startY = 300;
  const rowGap = Math.min(132, Math.floor(780 / Math.max(count, 1)));
  const cardH = rowGap - 16;

  const rowsSvg = rows.slice(0, 6).map((r, i) => {
    const y = startY + i * rowGap;
    return `
      <rect x="52" y="${y}" width="474" height="${cardH}" rx="14" fill="${leftBg}" stroke="${borderCol}" stroke-width="1.5"/>
      <text x="74" y="${y + 42}" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="800" fill="#0F172A">${esc(r.leftTitle)}</text>
      <text x="74" y="${y + 76}" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="600" fill="#475569">${esc(r.leftSub || '')}</text>

      <rect x="554" y="${y}" width="474" height="${cardH}" rx="14" fill="${rightBg}" stroke="${borderCol}" stroke-width="1.5"/>
      <text x="576" y="${y + 42}" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="800" fill="#0F172A">${esc(r.rightTitle)}</text>
      <text x="576" y="${y + 76}" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="600" fill="#1E293B">${esc(r.rightSub || '')}</text>
    `;
  }).join('');

  const svg = `<svg width="1080" height="1350" xmlns="http://www.w3.org/2000/svg">
    <rect width="1080" height="1350" fill="${bg}"/>
    <rect x="0" y="0" width="1080" height="12" fill="#0F172A"/>
    <text x="52" y="68" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="800" fill="#B45309" letter-spacing="1.5">${esc(kicker.toUpperCase())}</text>
    <text x="52" y="130" font-family="Segoe UI, Arial, sans-serif" font-size="42" font-weight="900" fill="#0F172A">${esc(title)}</text>
    <text x="52" y="174" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600" fill="#475569">${esc(subtitle)}</text>

    <rect x="52" y="218" width="474" height="54" rx="12" fill="${leftAccent}"/>
    <text x="289" y="253" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="900" fill="#FFFFFF">${esc(leftHeader)}</text>

    <rect x="554" y="218" width="474" height="54" rx="12" fill="${rightAccent}"/>
    <text x="791" y="253" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="900" fill="#FFFFFF">${esc(rightHeader)}</text>

    ${rowsSvg}

    <rect x="52" y="1108" width="976" height="128" rx="16" fill="#0F172A"/>
    <text x="82" y="1146" font-family="Segoe UI, Arial, sans-serif" font-size="17" font-weight="800" fill="#FBBF24">BOTTOM LINE FOR NAIROBI BUYERS</text>
    ${(() => {
      const words = String(takeaway || '').split(/\s+/);
      let l1 = '', l2 = '';
      for (const w of words) {
        if ((l1 + ' ' + w).trim().length <= 68) l1 = (l1 + ' ' + w).trim();
        else l2 = (l2 + ' ' + w).trim();
      }
      return l2
        ? `<text x="82" y="1182" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#FFFFFF">${esc(l1)}</text>
           <text x="82" y="1212" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#FFFFFF">${esc(l2)}</text>`
        : `<text x="82" y="1192" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="700" fill="#FFFFFF">${esc(l1)}</text>`;
    })()}

    <text x="52" y="1306" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700" fill="#475569">The Bazaar Plaza, Moi Avenue · Suite 1038</text>
    <rect x="748" y="1276" width="280" height="38" rx="10" fill="#0F172A" fill-opacity="0.88"/>
    <text x="888" y="1301" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="800" fill="#FBBF24" letter-spacing="0.5">ZENTECHELECTRONICS.COM</text>
  </svg>`;

  await sharp(Buffer.from(svg)).png().toFile(outPath);
}

async function stitchContactSheet(imagePaths, outPath, title) {
  const cols = 5;
  const rows = Math.ceil(imagePaths.length / cols);
  const tw = 360;
  const th = 450;
  const pad = 16;
  const headerH = 64;
  const W = cols * tw + (cols + 1) * pad;
  const H = headerH + rows * th + (rows + 1) * pad;

  const headerSvg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" fill="#0F172A"/>
    <text x="${pad}" y="42" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="800" fill="#FBBF24">${esc(title)}</text>
  </svg>`;

  const composites = [];
  for (let i = 0; i < imagePaths.length; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const thumb = await sharp(imagePaths[i]).resize(tw, th).png().toBuffer();
    composites.push({ input: thumb, left: pad + c * (tw + pad), top: headerH + pad + r * (th + pad) });
  }

  await sharp(Buffer.from(headerSvg)).composite(composites).jpeg({ quality: 88 }).toFile(outPath);
}

async function runQa20() {
  fs.mkdirSync(QA_DIR, { recursive: true });
  const state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  const all = Object.values(state.products).filter(p => p.verifiedSpecCount >= 3);

  // Pick 10 diverse Tier 1/3 (high-ticket) + 10 diverse Tier 2 (staples)
  const pickDiverse = (pool, count) => {
    const picked = [];
    const usedVendors = new Map();
    for (const p of pool) {
      if (picked.length >= count) break;
      const v = (p.vendor || 'other').toLowerCase();
      if ((usedVendors.get(v) || 0) >= 2) continue;
      usedVendors.set(v, (usedVendors.get(v) || 0) + 1);
      picked.push(p);
    }
    for (const p of pool) {
      if (picked.length >= count) break;
      if (!picked.includes(p)) picked.push(p);
    }
    return picked;
  };

  const tier1Pool = all
    .filter(p => p.tier === 'TIER_1_HERO' || p.tier === 'TIER_3_LAUNCH')
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const tier2Pool = all
    .filter(p => p.tier === 'TIER_2_STAPLE')
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

  const t1 = pickDiverse(tier1Pool, 10);
  const t2 = pickDiverse(tier2Pool, 10);

  const t1Paths = [];
  const t2Paths = [];
  let passed = 0;

  for (let i = 0; i < t1.length; i++) {
    const p = t1[i];
    const ref = `QA-T1-${String(i + 1).padStart(2, '0')}`;
    const check = validatePostCandidate({ handle: p.handle, title: p.title, price: p.price, specs: p.verifiedSpecs, refCode: ref, caption: buildWhatsappRefLink(p.title, ref) }, state);
    if (!check.ok) { console.warn('SKIP T1:', p.handle, check.errors); continue; }
    const out = path.join(QA_DIR, `${ref}_${p.handle.slice(0, 35)}.png`);
    await renderSpecFlyer(p, out, ref);
    t1Paths.push(out);
    passed++;
  }

  for (let i = 0; i < t2.length; i++) {
    const p = t2[i];
    const ref = `QA-T2-${String(i + 1).padStart(2, '0')}`;
    const check = validatePostCandidate({ handle: p.handle, title: p.title, price: p.price, specs: p.verifiedSpecs, refCode: ref, caption: buildWhatsappRefLink(p.title, ref) }, state);
    if (!check.ok) { console.warn('SKIP T2:', p.handle, check.errors); continue; }
    const out = path.join(QA_DIR, `${ref}_${p.handle.slice(0, 35)}.png`);
    await renderSpecFlyer(p, out, ref);
    t2Paths.push(out);
    passed++;
  }

  const sheet1 = path.join(ARTIFACT_DIR, 'qa_sheet_tier1_10_flyers.jpg');
  const sheet2 = path.join(ARTIFACT_DIR, 'qa_sheet_tier2_10_flyers.jpg');
  await stitchContactSheet(t1Paths, sheet1, 'ZENTECH QA GATE — 10 TIER 1 HIGH-TICKET FLYERS (LIVE SHOPIFY PRICES + VERIFIED SPECS)');
  await stitchContactSheet(t2Paths, sheet2, 'ZENTECH QA GATE — 10 TIER 2 STAPLE FLYERS (LIVE SHOPIFY PRICES + VERIFIED SPECS)');

  console.log(`QA20 COMPLETE: ${passed}/20 flyers passed preflight and rendered.`);
  console.log('Sheet 1:', sheet1);
  console.log('Sheet 2:', sheet2);
}

if (process.argv.includes('--qa20')) {
  runQa20().catch(e => { console.error(e); process.exit(1); });
}
