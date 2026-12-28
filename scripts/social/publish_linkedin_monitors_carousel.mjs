import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { shopify } from '../apple_shared.mjs';

const CHANNEL_ID = '6b2bce5101be4a856cc7de4f'; // Zentech Electronics Kenya (LinkedIn)
const OUT_DIR = 'C:/Users/admin/.gemini/antigravity/brain/f3039567-51b9-4810-90df-f477073101dc';
const TMP_DIR = path.join(OUT_DIR, 'scratch', 'li_monitors');
fs.mkdirSync(TMP_DIR, { recursive: true });
const LOGO_URL = 'https://zentechelectronics.com/cdn/shop/files/Website-logo-2.png?v=1738557443';

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Pure-Node multi-page JPEG-to-PDF builder (zero extra deps)
function buildPdfFromJpegs(jpegBuffers, wPx = 1080, hPx = 1350) {
  const chunks = [];
  const offsets = [0];
  let len = 0;
  const push = (buf) => {
    const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf, 'latin1');
    chunks.push(b);
    len += b.length;
  };
  const startObj = (n) => { offsets[n] = len; push(`${n} 0 obj\n`); };

  push('%PDF-1.4\n');
  const pageCount = jpegBuffers.length;
  const pageIds = [];
  for (let i = 0; i < pageCount; i++) pageIds.push(3 + i * 3);

  startObj(1); push('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  startObj(2); push(`<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>\nendobj\n`);

  const wPt = 540, hPt = 675;
  for (let i = 0; i < pageCount; i++) {
    const pId = 3 + i * 3;
    const imgId = pId + 1;
    const cntId = pId + 2;
    const jpg = jpegBuffers[i];

    startObj(pId);
    push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wPt} ${hPt}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${cntId} 0 R >>\nendobj\n`);

    startObj(imgId);
    push(`<< /Type /XObject /Subtype /Image /Width ${wPx} /Height ${hPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);
    push(jpg);
    push('\nendstream\nendobj\n');

    const stream = `q ${wPt} 0 0 ${hPt} 0 0 cm /Im0 Do Q\n`;
    startObj(cntId);
    push(`<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`);
  }

  const xrefPos = len;
  push(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let i = 1; i < offsets.length; i++) {
    push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  push(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);
  return Buffer.concat(chunks);
}

async function uploadImageToShopifyCdn(filePath) {
  const bytes = fs.readFileSync(filePath);
  const filename = path.basename(filePath);
  const stage = await shopify.throttledGraphql(`mutation($input: [StagedUploadInput!]!) {
    stagedUploadsCreate(input: $input) {
      stagedTargets { url resourceUrl parameters { name value } }
      userErrors { message }
    }
  }`, {
    input: [{ resource: 'IMAGE', filename, mimeType: 'image/jpeg', httpMethod: 'POST', fileSize: String(bytes.length) }],
  });
  const target = stage.stagedUploadsCreate.stagedTargets[0];
  const form = new FormData();
  for (const p of target.parameters) form.append(p.name, p.value);
  form.append('file', new Blob([bytes], { type: 'image/jpeg' }), filename);
  const up = await fetch(target.url, { method: 'POST', body: form });
  if (!up.ok) throw new Error(`Staged upload failed: ${up.status}`);

  const fc = await shopify.throttledGraphql(`mutation($files: [FileCreateInput!]!) {
    fileCreate(files: $files) {
      files { ... on MediaImage { id image { url } } }
      userErrors { message }
    }
  }`, {
    files: [{ originalSource: target.resourceUrl, contentType: 'IMAGE', alt: 'Zentech Nairobi Office Monitor Guide' }],
  });
  const fileId = fc.fileCreate.files?.[0]?.id;
  for (let i = 0; i < 10; i++) {
    await new Promise(r => setTimeout(r, 1200));
    const q = await shopify.throttledGraphql(`query($id: ID!) { node(id: $id) { ... on MediaImage { image { url } } } }`, { id: fileId });
    if (q.node?.image?.url) return q.node.image.url;
  }
  return target.resourceUrl;
}

async function main() {
  const state = JSON.parse(fs.readFileSync(path.resolve('social_ops/state/catalog_state.json'), 'utf8'));
  const pick = (re) => Object.values(state.products).find(p => re.test(p.title));

  const monitors = [
    { p: pick(/V2COM 15\.6/i), badge: 'NEW · IN STOCK', bestFor: 'Hybrid managers & consultants working across Nairobi' },
    { p: pick(/MSI PRO MP165/i), badge: 'NEW · IN STOCK', bestFor: 'USB-C plug-and-play dual screens for field & office teams' },
    { p: pick(/MSI MAG 275UPD/i), badge: 'NEW · IN STOCK', bestFor: 'Designers, developers & financial analysts needing crisp 27" space' },
    { p: pick(/Samsung ViewFinity S6 34/i), badge: 'NEW · IN STOCK', bestFor: 'Executives & traders replacing two monitors with one 34" ultrawide' },
  ];

  const logoRes = await fetch(LOGO_URL);
  const logoSmall = await sharp(Buffer.from(await logoRes.arrayBuffer())).resize({ width: 175, withoutEnlargement: true }).png().toBuffer();
  const logoMeta = await sharp(logoSmall).metadata();
  const logoBadge = await sharp({
    create: { width: logoMeta.width + 24, height: logoMeta.height + 16, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 0.96 } },
  }).composite([{ input: logoSmall, left: 12, top: 8 }]).png().toBuffer();

  const slidePaths = [];
  const jpegBufs = [];

  // SLIDE 1: HOOK COVER (Zero year stamps!)
  const s1Svg = `<svg width="1080" height="1350" xmlns="http://www.w3.org/2000/svg">
    <rect width="1080" height="1350" fill="#0B1120"/>
    <rect x="0" y="0" width="1080" height="16" fill="#F59E0B"/>
    <rect x="70" y="70" width="380" height="44" rx="22" fill="#F59E0B" fill-opacity="0.18" stroke="#F59E0B" stroke-width="1.5"/>
    <text x="260" y="99" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="800" fill="#FBBF24" letter-spacing="1.2">NAIROBI B2B WORKSPACE GUIDE</text>
    <text x="70" y="340" font-family="Segoe UI, Arial, sans-serif" font-size="76" font-weight="900" fill="#FFFFFF">STOP SQUINTING</text>
    <text x="70" y="432" font-family="Segoe UI, Arial, sans-serif" font-size="76" font-weight="900" fill="#FBBF24">AT ONE 14" SCREEN.</text>
    <text x="70" y="530" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="600" fill="#CBD5E1">The Kenya Office Monitor Matrix (KSh 22K–86.5K)</text>
    <text x="70" y="582" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="500" fill="#94A3B8">4 live in-stock business displays — from portable USB-C</text>
    <text x="70" y="618" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="500" fill="#94A3B8">second screens to 34" executive ultrawides.</text>
    <rect x="70" y="720" width="940" height="220" rx="22" fill="#1E293B" stroke="#334155" stroke-width="1.5"/>
    <text x="110" y="786" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="800" fill="#FBBF24">WHAT'S INSIDE THIS SWIPEABLE GUIDE:</text>
    <text x="110" y="838" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="600" fill="#FFFFFF">• Exact live KSh prices from our Bazaar Plaza stock</text>
    <text x="110" y="882" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="600" fill="#FFFFFF">• Verified ports, panel specs &amp; ideal Kenyan team roles</text>
    <text x="110" y="926" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="600" fill="#FFFFFF">• Zero hidden pricing · Walk-in counter testing</text>
    <rect x="70" y="1160" width="940" height="96" rx="18" fill="#F59E0B"/>
    <text x="540" y="1220" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="900" fill="#0F172A">SWIPE TO COMPARE ALL 4 MONITORS  →</text>
    <text x="540" y="1308" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="600" fill="#64748B">Slide 1 of 6  ·  Zentech Electronics Kenya  ·  Ref: LI-W1-02</text>
  </svg>`;
  const s1Path = path.join(TMP_DIR, 'slide_1.jpg');
  const s1Buf = await sharp(Buffer.from(s1Svg)).composite([{ input: logoBadge, left: 1010 - (logoMeta.width + 24), top: 56 }]).jpeg({ quality: 90 }).toBuffer();
  fs.writeFileSync(s1Path, s1Buf);
  slidePaths.push(s1Path);
  jpegBufs.push(s1Buf);

  // SLIDES 2-5: ONE MONITOR PER SLIDE WITH EXPLICIT [NEW · IN STOCK] BADGE
  for (let i = 0; i < monitors.length; i++) {
    const { p, badge, bestFor } = monitors[i];
    const prodImg = await sharp(Buffer.from(await (await fetch(p.imageUrl)).arrayBuffer()))
      .resize(760, 440, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .png().toBuffer();

    const specLines = p.verifiedSpecs.slice(0, 3).map(([k, v], idx) => `
      <rect x="70" y="${830 + idx * 84}" width="940" height="68" rx="14" fill="#1E293B" stroke="#334155" stroke-width="1.5"/>
      <text x="100" y="${872 + idx * 84}" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="800" fill="#FBBF24">${esc(k.toUpperCase())}:</text>
      <text x="360" y="${872 + idx * 84}" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600" fill="#FFFFFF">${esc(v.slice(0, 44))}</text>
    `).join('');

    const titleClean = p.title.replace(/\s*[-–|].*$/g, '').trim().slice(0, 34).toUpperCase();
    const sSvg = `<svg width="1080" height="1350" xmlns="http://www.w3.org/2000/svg">
      <rect width="1080" height="1350" fill="#0B1120"/>
      <rect x="0" y="0" width="1080" height="16" fill="#F59E0B"/>
      <rect x="70" y="64" width="240" height="44" rx="22" fill="#10B981" fill-opacity="0.2" stroke="#10B981" stroke-width="1.5"/>
      <text x="190" y="92" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="900" fill="#34D399" letter-spacing="1">${esc(badge)}</text>
      <text x="70" y="182" font-family="Segoe UI, Arial, sans-serif" font-size="44" font-weight="900" fill="#FFFFFF">${esc(titleClean)}</text>
      <rect x="70" y="212" width="330" height="72" rx="16" fill="#F59E0B"/>
      <text x="235" y="260" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="36" font-weight="900" fill="#0F172A">KSh ${p.price.toLocaleString('en-KE')}</text>
      <rect x="70" y="314" width="940" height="480" rx="24" fill="#FFFFFF"/>
      ${specLines}
      <rect x="70" y="1105" width="940" height="110" rx="18" fill="#0F172A" stroke="#F59E0B" stroke-opacity="0.5" stroke-width="1.5"/>
      <text x="105" y="1146" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="800" fill="#FBBF24">IDEAL FOR:</text>
      <text x="105" y="1186" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="600" fill="#FFFFFF">${esc(bestFor)}</text>
      <text x="540" y="1308" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="600" fill="#64748B">Slide ${i + 2} of 6  ·  The Bazaar Plaza, Moi Avenue Suite 1038  ·  Ref: LI-W1-02</text>
    </svg>`;
    const sPath = path.join(TMP_DIR, `slide_${i + 2}.jpg`);
    const sBuf = await sharp(Buffer.from(sSvg))
      .composite([
        { input: logoBadge, left: 1010 - (logoMeta.width + 24), top: 52 },
        { input: prodImg, left: 160, top: 334 },
      ])
      .jpeg({ quality: 90 }).toBuffer();
    fs.writeFileSync(sPath, sBuf);
    slidePaths.push(sPath);
    jpegBufs.push(sBuf);
  }

  // SLIDE 6: CTA + BAZAAR PLAZA NAP
  const s6Svg = `<svg width="1080" height="1350" xmlns="http://www.w3.org/2000/svg">
    <rect width="1080" height="1350" fill="#0B1120"/>
    <rect x="0" y="0" width="1080" height="16" fill="#F59E0B"/>
    <text x="540" y="340" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="60" font-weight="900" fill="#FFFFFF">EQUIPPING A TEAM</text>
    <text x="540" y="418" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="60" font-weight="900" fill="#FBBF24">IN NAIROBI?</text>
    <text x="540" y="492" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="600" fill="#CBD5E1">Test any display live at our counter before you pay.</text>
    <rect x="90" y="570" width="900" height="310" rx="24" fill="#1E293B" stroke="#F59E0B" stroke-width="2"/>
    <text x="540" y="646" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="800" fill="#FBBF24">ZENTECH ELECTRONICS KENYA</text>
    <text x="540" y="704" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="800" fill="#FFFFFF">The Bazaar Plaza, Moi Avenue</text>
    <text x="540" y="750" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="600" fill="#CBD5E1">10th Floor, Wing A, Suite 1038 · Nairobi CBD</text>
    <text x="540" y="828" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="900" fill="#FBBF24">WhatsApp: +254 739 238 917</text>
    <text x="540" y="960" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="700" fill="#FFFFFF">Save this guide · Check the first comment for the full catalog link</text>
    <text x="540" y="1308" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="600" fill="#64748B">Slide 6 of 6  ·  Ref: LI-W1-02</text>
  </svg>`;
  const s6Path = path.join(TMP_DIR, 'slide_6.jpg');
  const s6Buf = await sharp(Buffer.from(s6Svg)).composite([{ input: logoBadge, left: 1010 - (logoMeta.width + 24), top: 52 }]).jpeg({ quality: 90 }).toBuffer();
  fs.writeFileSync(s6Path, s6Buf);
  slidePaths.push(s6Path);
  jpegBufs.push(s6Buf);

  // Save swipeable PDF locally too
  const pdfPath = path.join(OUT_DIR, 'zentech_linkedin_monitors_carousel.pdf');
  fs.writeFileSync(pdfPath, buildPdfFromJpegs(jpegBufs));
  console.log('Saved 6-slide PDF:', pdfPath);

  // Upload all 6 slides to CDN so Buffer publishes a crisp 6-slide LinkedIn carousel immediately
  const cdnUrls = [];
  for (const sp of slidePaths) cdnUrls.push(await uploadImageToShopifyCdn(sp));
  console.log('Uploaded 6 slides to CDN');

  // Ruben Hassid 10/10 Copy: Blunt 2-line hook, zero year stamps, explicit [NEW], zero URL in body, binary debate CTA
  const postText = [
    'Making your Nairobi team work on a single 14-inch laptop screen is quietly costing you hours every week.',
    '',
    'Here is the exact Office Monitor Matrix (KSh 22K–86.5K) smart Kenyan teams are deploying right now:',
    '',
    `1. V2COM 15.6" FHD IPS Portable Monitor [NEW] — KSh ${monitors[0].p.price.toLocaleString('en-KE')}`,
    '   178° IPS panel · Built-in speakers. Slides straight into a laptop bag.',
    '',
    `2. MSI PRO MP165 E6 15.6" Portable Monitor [NEW] — KSh ${monitors[1].p.price.toLocaleString('en-KE')}`,
    '   Dual USB-C (DP Alt Mode + Power). Single-cable second screen.',
    '',
    `3. MSI MAG 275UPD 27" Monitor [NEW] — KSh ${monitors[2].p.price.toLocaleString('en-KE')}`,
    '   VESA mountable · Adaptive-Sync. Ideal for analysts, devs & creators.',
    '',
    `4. Samsung ViewFinity S6 34" Ultrawide [NEW] — KSh ${monitors[3].p.price.toLocaleString('en-KE')}`,
    '   Built-in KVM switch + Picture-by-Picture + Height-Adjustable Stand.',
    '',
    'Every unit is clearly labelled, live in stock, and ready for counter testing at The Bazaar Plaza, Moi Avenue (10th Floor, Wing A, Suite 1038).',
    '',
    'Save this guide for your next desk upgrade — or WhatsApp +254 739 238 917 (Ref: LI-W1-02).',
    '',
    'Debate for Nairobi founders & IT leads: Portable 15.6" second screen vs 34" Ultrawide — which setup actually makes your team faster? 👇',
    '',
    '#NairobiBusiness #KenyaTech #WorkspaceSetup #ITProcurement #ZentechElectronics',
  ].join('\n');

  const mut = `mutation CreatePost($input: CreatePostInput!) {
    createPost(input: $input) {
      ... on PostActionSuccess { post { id status schedulingType externalLink } }
      ... on MutationError { message }
      ... on InvalidInputError { message }
      ... on UnauthorizedError { message }
    }
  }`;

  const res = await fetch('https://api.buffer.com/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.BUFFER_API_KEY}` },
    body: JSON.stringify({
      query: mut,
      variables: {
        input: {
          channelId: CHANNEL_ID,
          text: postText,
          schedulingType: 'automatic',
          mode: 'shareNow',
          needsApproval: false,
          assets: cdnUrls.map((url, idx) => ({
            image: { url, metadata: { altText: `Zentech Nairobi Office Monitor Guide Slide ${idx + 1}` } },
          })),
        },
      },
    }),
  });
  console.log('Buffer publish response:', JSON.stringify(await res.json(), null, 2));
}

main().catch(e => { console.error(e); process.exit(1); });
