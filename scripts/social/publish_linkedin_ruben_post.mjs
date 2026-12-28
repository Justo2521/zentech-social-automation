import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { shopify } from '../apple_shared.mjs';

const CHANNEL_ID = '6b2bce5101be4a856cc7de4f'; // Zentech Electronics Kenya (LinkedIn)
const OUT_DIR = 'C:/Users/admin/.gemini/antigravity/brain/f3039567-51b9-4810-90df-f477073101dc';
const LOGO_URL = 'https://zentechelectronics.com/cdn/shop/files/Website-logo-2.png?v=1738557443';

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function generateRubenCheatSheet(rows, outPath) {
  const logoRes = await fetch(LOGO_URL);
  const logoBuf = Buffer.from(await logoRes.arrayBuffer());
  const logoSmall = await sharp(logoBuf).resize({ width: 190, withoutEnlargement: true }).png().toBuffer();
  const logoMeta = await sharp(logoSmall).metadata();

  const rowSvgs = rows.map((r, i) => {
    const y = 410 + i * 165;
    return `
      <rect x="60" y="${y}" width="960" height="142" rx="18" fill="#1E293B" stroke="#334155" stroke-width="1.5"/>
      <rect x="60" y="${y}" width="8" height="142" rx="4" fill="#F59E0B"/>
      <text x="92" y="${y + 42}" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="900" fill="#FFFFFF">${esc(r.name)}</text>
      <text x="92" y="${y + 78}" font-family="Segoe UI, Arial, sans-serif" font-size="19" font-weight="600" fill="#CBD5E1">${esc(r.specs)}</text>
      <text x="92" y="${y + 114}" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700" fill="#94A3B8">Best for: ${esc(r.bestFor)}</text>
      <rect x="770" y="${y + 36}" width="224" height="68" rx="14" fill="#F59E0B"/>
      <text x="882" y="${y + 80}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="900" fill="#0F172A">${esc(r.priceStr)}</text>
    `;
  }).join('');

  const svg = `<svg width="1080" height="1350" xmlns="http://www.w3.org/2000/svg">
    <rect width="1080" height="1350" fill="#0B1120"/>
    <rect x="0" y="0" width="1080" height="14" fill="#F59E0B"/>

    <rect x="60" y="54" width="380" height="42" rx="21" fill="#F59E0B" fill-opacity="0.18" stroke="#F59E0B" stroke-width="1.5"/>
    <text x="250" y="81" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="800" fill="#FBBF24" letter-spacing="1">NAIROBI B2B BUYING CHEAT SHEET</text>

    <text x="60" y="176" font-family="Segoe UI, Arial, sans-serif" font-size="52" font-weight="900" fill="#FFFFFF">THE 2026 KENYA OFFICE</text>
    <text x="60" y="238" font-family="Segoe UI, Arial, sans-serif" font-size="52" font-weight="900" fill="#FBBF24">LAPTOP MATRIX (33K–42K)</text>
    <text x="60" y="286" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600" fill="#CBD5E1">Why smart Nairobi SMEs choose tested Business-Class laptops over slow new Celerons.</text>
    <text x="60" y="320" font-family="Segoe UI, Arial, sans-serif" font-size="19" font-weight="500" fill="#94A3B8">Every unit below is live in stock, counter-tested, and serial-verified at Bazaar Plaza.</text>

    <text x="60" y="384" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="800" fill="#FBBF24" letter-spacing="1.2">LIVE VERIFIED ZENTECH BUSINESS STOCK (SAVE THIS SHEET)</text>
    ${rowSvgs}

    <rect x="60" y="1095" width="960" height="84" rx="16" fill="#0F172A" stroke="#F59E0B" stroke-opacity="0.5" stroke-width="1.5"/>
    <text x="540" y="1132" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="800" fill="#FDE68A">RULE OF THUMB: Always insist on NVMe SSD + 8GB+ RAM + Business Hinge Chassis.</text>
    <text x="540" y="1162" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="500" fill="#CBD5E1">Every new and Ex-UK laptop at Zentech is clearly labelled and tested in front of you before M-Pesa.</text>

    <rect x="60" y="1205" width="960" height="100" rx="18" fill="#1E293B"/>
    <text x="540" y="1248" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" fill="#FFFFFF">The Bazaar Plaza, Moi Avenue · 10th Floor, Wing A, Suite 1038 · Nairobi CBD</text>
    <text x="540" y="1282" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#FBBF24">WhatsApp Corporate Desk: +254 739 238 917   ·   Ref: LI-W1-01</text>
  </svg>`;

  const logoBadge = await sharp({
    create: { width: logoMeta.width + 28, height: logoMeta.height + 20, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 0.96 } },
  })
    .composite([{ input: logoSmall, left: 14, top: 10 }])
    .png()
    .toBuffer();

  await sharp(Buffer.from(svg))
    .composite([{ input: logoBadge, left: 1020 - (logoMeta.width + 28), top: 44 }])
    .png()
    .toFile(outPath);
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
    input: [{ resource: 'IMAGE', filename, mimeType: 'image/png', httpMethod: 'POST', fileSize: String(bytes.length) }],
  });
  const target = stage.stagedUploadsCreate.stagedTargets[0];
  const form = new FormData();
  for (const p of target.parameters) form.append(p.name, p.value);
  form.append('file', new Blob([bytes], { type: 'image/png' }), filename);
  const up = await fetch(target.url, { method: 'POST', body: form });
  if (!up.ok) throw new Error(`Staged upload failed: ${up.status}`);

  const fc = await shopify.throttledGraphql(`mutation($files: [FileCreateInput!]!) {
    fileCreate(files: $files) {
      files { ... on MediaImage { id image { url } } }
      userErrors { message }
    }
  }`, {
    files: [{ originalSource: target.resourceUrl, contentType: 'IMAGE', alt: 'Zentech 2026 Kenya Office Laptop Buying Cheat Sheet' }],
  });
  const fileId = fc.fileCreate.files?.[0]?.id;
  for (let i = 0; i < 10; i++) {
    await new Promise(r => setTimeout(r, 1500));
    const q = await shopify.throttledGraphql(`query($id: ID!) { node(id: $id) { ... on MediaImage { image { url } } } }`, { id: fileId });
    if (q.node?.image?.url) return q.node.image.url;
  }
  return target.resourceUrl;
}

async function main() {
  const state = JSON.parse(fs.readFileSync(path.resolve('social_ops/state/catalog_state.json'), 'utf8'));
  const pick = (re) => Object.values(state.products).find(p => re.test(p.title));

  const dell = pick(/Dell Latitude 5410/i);
  const yoga = pick(/ThinkPad L390 Yoga/i);
  const hp650 = pick(/HP ProBook 650 G8/i);
  const hp440 = pick(/HP ProBook 440 G9/i);

  const rows = [
    { name: 'Dell Latitude 5410 (14")', specs: '10th Gen Intel Core · Wi-Fi 6 · Business Chassis', bestFor: 'Finance, Excel & daily office multitasking', priceStr: `KSh ${dell.price.toLocaleString('en-KE')}` },
    { name: 'Lenovo ThinkPad L390 Yoga X360', specs: '256GB NVMe SSD · 360° Convertible · ThinkPad Keyboard', bestFor: 'Consultants, client demos & field teams', priceStr: `KSh ${yoga.price.toLocaleString('en-KE')}` },
    { name: 'HP ProBook 650 G8 (15.6" FHD IPS)', specs: '15.6" Anti-Glare IPS · 256GB NVMe SSD · Iris Xe', bestFor: 'Accountants & analysts needing a full screen', priceStr: `KSh ${hp650.price.toLocaleString('en-KE')}` },
    { name: 'HP ProBook 440 G9 (14" Aluminum)', specs: '256GB NVMe SSD · Windows 11 Pro Ready · ~1.38 kg', bestFor: 'Executives & hybrid Nairobi managers', priceStr: `KSh ${hp440.price.toLocaleString('en-KE')}` },
  ];

  const imgPath = path.join(OUT_DIR, 'zentech_linkedin_laptop_matrix.png');
  await generateRubenCheatSheet(rows, imgPath);
  console.log('Generated Ruben Cheat Sheet:', imgPath);

  const cdnUrl = await uploadImageToShopifyCdn(imgPath);
  console.log('Uploaded to CDN:', cdnUrl);

  // Ruben Hassid formula: Contrarian 2-line hook, scannable specs, zero external links in body, comment CTA
  const postText = [
    'Most Nairobi SMEs waste KSh 40,000+ per desk buying brand-new consumer laptops that slow down in 14 months.',
    '',
    'Here is the exact 2026 Office Laptop Matrix (KSh 33K–42K) our Bazaar Plaza team recommends for Kenyan teams:',
    '',
    `1. Dell Latitude 5410 (14") — KSh ${dell.price.toLocaleString('en-KE')}`,
    '   10th Gen Intel + Wi-Fi 6. Built for heavy Excel & daily office uptime.',
    '',
    `2. Lenovo ThinkPad L390 Yoga X360 — KSh ${yoga.price.toLocaleString('en-KE')}`,
    '   256GB NVMe SSD + 360° hinge. Ideal for client presentations & consultants.',
    '',
    `3. HP ProBook 650 G8 (15.6" FHD IPS) — KSh ${hp650.price.toLocaleString('en-KE')}`,
    '   Full 15.6" anti-glare display + NVMe SSD for accountants & analysts.',
    '',
    `4. HP ProBook 440 G9 (14" Aluminum) — KSh ${hp440.price.toLocaleString('en-KE')}`,
    '   ~1.38 kg chassis, 256GB NVMe SSD, Windows 11 Pro ready for hybrid managers.',
    '',
    'The rule of thumb when equipping a team in Kenya:',
    'Always insist on an NVMe SSD, 8GB+ RAM, and a business-class hinge — and test the exact unit before paying.',
    '',
    'Every new and Ex-UK laptop at Zentech Electronics is clearly labelled, tested at our counter, and serial-verified at The Bazaar Plaza, Moi Avenue (10th Floor, Wing A, Suite 1038).',
    '',
    'Save this cheat sheet for your next office upgrade — or WhatsApp +254 739 238 917 (Ref: LI-W1-01) for corporate quotes.',
    '',
    'Question for Nairobi founders & IT leads: Are you standardizing your team on HP ProBook, Dell Latitude, or ThinkPad this year?',
    '',
    '#NairobiBusiness #KenyaTech #SMEKenya #ITProcurement #ZentechElectronics',
  ].join('\n');

  // Inspect AssetInput fields briefly before calling createPost
  const mut = `mutation CreatePost($input: CreatePostInput!) {
    createPost(input: $input) {
      ... on PostActionSuccess { post { id status schedulingType } }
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
          assets: [{ image: { url: cdnUrl, metadata: { altText: '2026 Kenya Office Laptop Buying Cheat Sheet — Zentech Electronics' } } }],
        },
      },
    }),
  });
  const json = await res.json();
  console.log('Buffer publish response:', JSON.stringify(json, null, 2));
}

main().catch(e => { console.error(e); process.exit(1); });
