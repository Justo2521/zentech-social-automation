import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { shopify } from '../apple_shared.mjs';

const TOKEN = process.env.META_SYSTEM_USER_TOKEN;
const FB_PAGE_ID = process.env.FB_PAGE_ID;
const IG_USER_ID = process.env.IG_USER_ID;

const SRC_PNG = 'C:/Users/admin/.gemini/antigravity/brain/f3039567-51b9-4810-90df-f477073101dc/zentech_spec_flyer.png';
const TMP_JPG = 'C:/Users/admin/.gemini/antigravity/brain/f3039567-51b9-4810-90df-f477073101dc/scratch/zentech_camon50_meta.jpg';

async function uploadJpgToShopifyCdn(filePath) {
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
    files: [{ originalSource: target.resourceUrl, contentType: 'IMAGE', alt: 'Tecno Camon 50 Pro Price in Kenya KSh 43400 Zentech Electronics' }],
  });
  const fileId = fc.fileCreate.files?.[0]?.id;
  for (let i = 0; i < 12; i++) {
    await new Promise(r => setTimeout(r, 1500));
    const q = await shopify.throttledGraphql(`query($id: ID!) { node(id: $id) { ... on MediaImage { image { url } } } }`, { id: fileId });
    if (q.node?.image?.url) return q.node.image.url;
  }
  return target.resourceUrl;
}

async function main() {
  if (!TOKEN || !FB_PAGE_ID || !IG_USER_ID) {
    throw new Error('Missing META_SYSTEM_USER_TOKEN, FB_PAGE_ID, or IG_USER_ID in .env');
  }

  // Convert PNG to crisp JPEG (IG Graph API requires JPEG)
  fs.mkdirSync(path.dirname(TMP_JPG), { recursive: true });
  await sharp(SRC_PNG).jpeg({ quality: 92 }).toFile(TMP_JPG);
  const cdnUrl = await uploadJpgToShopifyCdn(TMP_JPG);
  console.log('Uploaded JPEG to CDN:', cdnUrl);

  // 1. Get Page Access Token for FB Page posting
  const acc = await (await fetch(`https://graph.facebook.com/v21.0/me/accounts?fields=id,name,access_token&access_token=${encodeURIComponent(TOKEN)}`)).json();
  const page = (acc.data || []).find(p => p.id === FB_PAGE_ID) || acc.data?.[0];
  if (!page?.access_token) throw new Error('Could not retrieve Page Access Token: ' + JSON.stringify(acc));

  // 2. Publish to Facebook Page
  const fbCaption = [
    'Tecno Camon 50 Pro (8GB + 256GB) — Live Cash Price: KSh 43,400 in Nairobi CBD!',
    '',
    'Key specs:',
    '• 6.78" Curved AMOLED 120Hz display',
    '• 50MP OIS Sony Ultra-Clear main camera + 32MP selfie',
    '• 5,200mAh battery with fast charging',
    '• Cash, M-Pesa, Pay on Delivery in Nairobi & Lipa Pole Pole available',
    '',
    'Test it at our counter before you pay: The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038 (Nairobi CBD). Countrywide courier delivery available.',
    '',
    'Order online: https://zentechelectronics.com/collections/tecno-phones?utm_source=facebook&utm_medium=social&utm_campaign=FB-W1-01',
    'WhatsApp: https://wa.me/254739238917?text=Hi%20Zentech%2C%20I%20saw%20Tecno%20Camon%2050%20Pro%20on%20FB%20%5BFB-W1-01%5D',
  ].join('\n');

  const fbRes = await (await fetch(`https://graph.facebook.com/v21.0/${FB_PAGE_ID}/photos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: cdnUrl,
      caption: fbCaption,
      access_token: page.access_token,
    }),
  })).json();
  console.log('FACEBOOK LIVE RESULT:', JSON.stringify(fbRes));

  // 3. Publish to Instagram (2-step container -> publish)
  const igCaption = [
    'No "DM for price" games — Tecno Camon 50 Pro (8GB + 256GB) is KSh 43,400 live in stock in Nairobi CBD.',
    '',
    '• 6.78" Curved AMOLED · 120Hz',
    '• 50MP OIS Sony Ultra-Clear Camera',
    '• 5,200mAh Battery · Fast Charge',
    '• Cash · M-Pesa · Lipa Pole Pole available',
    '',
    'Walk in and test it at our counter before paying: The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038.',
    '',
    'Send this to a friend upgrading their phone this month! WhatsApp +254 739 238 917 (Ref: IG-W1-01) or tap link in bio.',
    '',
    '#NairobiTech #KenyaPhones #TecnoCamon50Pro #BazaarPlaza #NairobiCBD #ZentechElectronics',
  ].join('\n');

  const igCreate = await (await fetch(`https://graph.facebook.com/v21.0/${IG_USER_ID}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      image_url: cdnUrl,
      caption: igCaption,
      access_token: TOKEN,
    }),
  })).json();
  console.log('INSTAGRAM CONTAINER:', JSON.stringify(igCreate));

  if (igCreate.id) {
    await new Promise(r => setTimeout(r, 4000));
    const igPub = await (await fetch(`https://graph.facebook.com/v21.0/${IG_USER_ID}/media_publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        creation_id: igCreate.id,
        access_token: TOKEN,
      }),
    })).json();
    console.log('INSTAGRAM LIVE RESULT:', JSON.stringify(igPub));
  }
}

main().catch(e => { console.error(e.message); process.exit(1); });
