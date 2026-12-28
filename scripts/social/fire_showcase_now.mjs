import fs from 'fs';
import path from 'path';
import { renderSpecFlyer } from './asset_factory.mjs';
import {
  publishToBufferChannel,
  publishToFacebookPage,
  publishToInstagram,
  publishToThreads,
  publishToBluesky,
  publishToX,
  publishToGbp,
  publishToYouTubeShorts,
} from './publisher.mjs';

const cat = JSON.parse(fs.readFileSync(path.resolve('social_ops/state/catalog_state.json'), 'utf8'));
const laptop = cat.products['hp-elitebook-840-g7-price-in-kenya'];
const phone = cat.products['samsung-galaxy-a56-8gb-256gb-50mp-5000mah-kenya'];

if (!laptop || !phone) {
  throw new Error('Required hero products missing from catalog_state.json');
}

const outDir = path.resolve('social_ops/queue/2026-12-24-showcase');
fs.mkdirSync(outDir, { recursive: true });

const phoneFlyerPath = path.join(outDir, 'samsung-galaxy-a56-5g-flyer.png');
await renderSpecFlyer(phone, phoneFlyerPath, 'SHOWCASE-A56');

const phoneUrl = `https://zentechelectronics.com/products/${phone.handle}`;
const laptopUrl = `https://zentechelectronics.com/products/${laptop.handle}`;

const waPhone = (ref) =>
  `https://wa.me/254739238917?text=${encodeURIComponent(`Hi Zentech, I saw the Samsung Galaxy A56 5G [${ref}]`)}`;

// 1. LinkedIn Personal — Ruben Hassid style (zero emojis, zero fluff, single problem, no link in body)
const linkedinText = [
  'A Nairobi office spent KSh 60,000 on a brand-new plastic laptop.',
  'Eight months later, the hinge cracked and the fan sounded like a matatu.',
  '',
  'Here is what most SME buyers miss on Moi Avenue:',
  '',
  '1. Consumer laptops are built for light home browsing, not 9-hour office shifts.',
  '2. Business chassis (HP EliteBook, Lenovo ThinkPad, Dell Latitude) are built with magnesium/aluminum frames and upgradeable NVMe SSDs.',
  '3. Right now, an HP EliteBook 840 G7 (10th Gen Core i5/i7, 256GB M.2 PCIe NVMe SSD upgradeable up to 2TB, Windows 11 Pro with native TPM 2.0) sits at KSh 35,500.',
  '',
  'You save KSh 24,500 per desk and get a machine that actually survives daily office travel.',
  '',
  'Before you approve your next staff laptop quote, check the chassis grade and SSD upgrade path first.',
  '',
  'Save this for your next procurement cycle, or repost for a founder buying team laptops in January.',
].join('\n');

// 2. Substack Note — Ruben style, 1 reader, value-first
const substackText = [
  'Three checks before you pay for any laptop in Nairobi CBD:',
  '',
  '1. Check the chassis, not just the sticker. Business-grade HP EliteBook and ThinkPad units outlast consumer plastic shells at half the price.',
  '2. Confirm it runs an M.2 PCIe NVMe SSD (not an old spinning hard drive) and native Windows 11 Pro TPM 2.0.',
  '3. For Ex-UK business units, always test the keyboard, ports, and display at the counter before paying.',
  '',
  `Live Nairobi stock & specs: ${laptopUrl}?utm_source=substack&utm_medium=social&utm_campaign=SUB-SHOWCASE-01`,
].join('\n');

// 3. X — Link-free ($0.015), sharp Nairobi hook, no REF clutter
const xText = [
  'Nairobi laptop truth:',
  '',
  'A KSh 35,500 HP EliteBook 840 G7 (10th Gen, 256GB NVMe SSD upgradeable to 2TB, Windows 11 Pro) will outlast most KSh 60,000 plastic consumer laptops.',
  '',
  'Stop buying shiny hinges. Buy business metal.',
  '',
  'Link in bio.',
].join('\n');

// 4. Instagram — Saveable hook + verified specs + safe LPP wording + Link in bio (no unclickable URL, no REF)
const igText = [
  'Under KSh 45,000 in Nairobi — the Samsung Galaxy A56 5G is hard to ignore.',
  '',
  'Live price: KSh 42,500',
  'Key verified specs:',
  '• Samsung Exynos 1580 (4nm) Octa-core processor',
  '• 8GB/12GB RAM + 128GB/256GB UFS 3.1 storage',
  '• 5000mAh battery + 45W Super Fast Charging 2.0',
  '• 12MP 10-bit HDR selfie camera (4K@30fps)',
  '',
  'Lipa Pole Pole available — ask us.',
  'Inspect the sealed box and verify the IMEI/serial at The Bazaar Plaza, Moi Avenue (10th Floor, Suite 1038) before paying.',
  '',
  'Tap the link in bio to order or WhatsApp us.',
  '#SamsungKenya #NairobiTech #KenyaTech #GalaxyA56',
].join('\n');

// 5. Facebook — Clickable product UTM + clickable wa.me REF link (no ugly Ref: text)
const fbText = [
  'Looking for a fast 5G phone under KSh 45,000 in Nairobi?',
  '',
  'The Samsung Galaxy A56 5G is in stock at KSh 42,500:',
  '• Exynos 1580 (4nm) Octa-core + Xclipse 540 GPU',
  '• UFS 3.1 fast storage (128GB / 256GB)',
  '• 5000mAh battery with 45W Super Fast Charging 2.0',
  '• 4K@30fps 10-bit HDR front camera',
  '',
  'Lipa Pole Pole available — ask us.',
  'Inspect the sealed box and verify IMEI at The Bazaar Plaza, Moi Avenue, 10th Floor, Suite 1038 before paying.',
  '',
  `Full specs & order: ${phoneUrl}?utm_source=facebook&utm_medium=social&utm_campaign=FB-SHOWCASE-01`,
  `Chat on WhatsApp: ${waPhone('FB-SHOWCASE-01')}`,
].join('\n');

// 6. Threads — Conversational Nairobi tech question + clickable link
const threadsText = [
  'Honest Nairobi tech question:',
  '',
  'At KSh 42,500, the Samsung Galaxy A56 5G gives you a 4nm Exynos 1580 chip, UFS 3.1 storage, and 45W fast charging.',
  '',
  'Would you pick this fresh sealed mid-ranger, or hunt for a 2-year-old flagship at the same price?',
  '',
  `Specs: ${phoneUrl}?utm_source=threads&utm_medium=social&utm_campaign=TH-SHOWCASE-01`,
].join('\n');

// 7. Bluesky — Clean post + clickable URL facet + flyer image
const bskyDisplay = `zentechelectronics.com/products/${phone.handle}`;
const bskyText = [
  'Samsung Galaxy A56 5G — KSh 42,500 in Nairobi CBD.',
  '',
  'Exynos 1580 (4nm) · UFS 3.1 · 5000mAh + 45W charging. Lipa Pole Pole available — ask us.',
  '',
  `Specs & stock: ${bskyDisplay}`,
  '#KenyaTech #Nairobi',
].join('\n');

// 8. TikTok — Punchy hook + Link in bio (zero unclickable URL, zero REF)
const tiktokText = [
  'Samsung Galaxy A56 5G at KSh 42,500 in Nairobi CBD.',
  '4nm Exynos 1580 · 5000mAh · 45W Fast Charge · Lipa Pole Pole available (ask us).',
  'Inspect the sealed box & IMEI at Bazaar Plaza, Moi Ave (10th Flr, Suite 1038) before paying. Link in bio. #KenyaTech #Nairobi #SamsungKenya',
].join('\n');

// 9. YouTube Shorts — Crisp title + UTM link in description
const ytTitle = 'Samsung Galaxy A56 5G — KSh 42,500 in Nairobi | Verified Specs';
const ytDesc = [
  'Samsung Galaxy A56 5G live in Nairobi CBD at KSh 42,500.',
  '',
  'Verified specs:',
  '- Samsung Exynos 1580 (4nm) Octa-core',
  '- 8GB/12GB RAM + 128GB/256GB UFS 3.1',
  '- 5000mAh battery + 45W Super Fast Charging 2.0',
  '- 12MP 10-bit HDR 4K@30fps selfie camera',
  '',
  'Lipa Pole Pole available — ask us.',
  'Inspect the sealed box & verify IMEI at The Bazaar Plaza, Moi Avenue (10th Floor, Suite 1038) before paying.',
  '',
  `Order online: ${phoneUrl}?utm_source=youtube&utm_medium=social&utm_campaign=YT-SHOWCASE-01`,
  `WhatsApp: ${waPhone('YT-SHOWCASE-01')}`,
].join('\n');

// 10. GBP SHOP Post
const gbpSummary = [
  'Samsung Galaxy A56 5G — KSh 42,500 at Zentech Electronics, The Bazaar Plaza, Moi Avenue (10th Floor, Suite 1038).',
  'Exynos 1580 (4nm), UFS 3.1 storage, 5000mAh + 45W Super Fast Charging 2.0. Lipa Pole Pole available — ask us.',
  'Inspect the sealed box & verify IMEI at our Nairobi CBD counter before paying.',
].join(' ');

console.log('=== FIRING LIVE PLATFORM-NATIVE SHOWCASE ACROSS ALL 10 CHANNELS ===');

const results = await Promise.allSettled([
  publishToBufferChannel({ channel: 'linkedin', text: linkedinText, imageUrl: laptop.imageUrl, altText: laptop.title, refCode: 'LI-SHOWCASE-01', trendAngle: 'BUYER_PAIN_POINT', format: 'RUBEN_B2B_SINGLE_IMAGE' }, { dryRun: false }),
  publishToBufferChannel({ channel: 'substack', text: substackText, refCode: 'SUB-SHOWCASE-01', trendAngle: 'BUYER_PAIN_POINT', format: 'SUBSTACK_NOTE' }, { dryRun: false }),
  publishToX({ text: xText, hasLink: false, refCode: 'X-SHOWCASE-01', trendAngle: 'BUYER_PAIN_POINT', format: 'X_LINK_FREE_HOOK' }, { dryRun: false }),
  publishToInstagram({ text: igText, imageUrl: phone.imageUrl, refCode: 'IG-SHOWCASE-01', trendAngle: 'NEW_LAUNCH', format: 'IG_PRODUCT_PROOF' }, { dryRun: false }),
  publishToFacebookPage({ text: fbText, imageUrl: phone.imageUrl, refCode: 'FB-SHOWCASE-01', trendAngle: 'NEW_LAUNCH', format: 'FB_CLICKABLE_OFFER' }, { dryRun: false }),
  publishToThreads({ text: threadsText, imageUrl: phone.imageUrl, refCode: 'TH-SHOWCASE-01', trendAngle: 'NEW_LAUNCH', format: 'THREADS_DEBATE' }, { dryRun: false }),
  publishToBluesky({ text: bskyText, linkDisplay: bskyDisplay, linkUrl: `${phoneUrl}?utm_source=bluesky&utm_medium=social&utm_campaign=BSKY-SHOWCASE-01`, localImagePath: phoneFlyerPath, altText: 'Samsung Galaxy A56 5G Price in Kenya at Zentech Electronics', refCode: 'BSKY-SHOWCASE-01', trendAngle: 'NEW_LAUNCH', format: 'BSKY_FACET_FLYER' }, { dryRun: false }),
  publishToBufferChannel({ channel: 'tiktok', text: tiktokText, imageUrl: phone.imageUrl, altText: phone.title, refCode: 'TT-SHOWCASE-01', trendAngle: 'NEW_LAUNCH', format: 'TIKTOK_PHOTO_HOOK' }, { dryRun: false }),
  publishToYouTubeShorts({ title: ytTitle, description: ytDesc, localImagePath: phoneFlyerPath, refCode: 'YT-SHOWCASE-01', trendAngle: 'NEW_LAUNCH', format: 'YOUTUBE_SHORT_FLYER' }, { dryRun: false }),
  publishToGbp({ summary: gbpSummary, actionUrl: `${phoneUrl}?utm_source=gbp&utm_medium=organic&utm_campaign=GBP-SHOWCASE-01`, imageUrl: phone.imageUrl, refCode: 'GBP-SHOWCASE-01', trendAngle: 'NEW_LAUNCH', format: 'GBP_SHOP_POST' }, { dryRun: false }),
]);

const labels = ['LinkedIn Personal', 'Substack Note', 'X (link-free)', 'Instagram', 'Facebook Page', 'Threads', 'Bluesky', 'TikTok', 'YouTube Shorts', 'Google Business Profile'];
let okCount = 0;
for (let i = 0; i < results.length; i++) {
  const r = results[i];
  const val = r.status === 'fulfilled' ? r.value : { ok: false, error: r.reason?.message || String(r.reason) };
  if (val.ok) okCount++;
  console.log(`${val.ok ? 'PASS' : 'FAIL'} | ${labels[i].padEnd(24)} | ${val.ok ? (val.entry?.url || val.entry?.id || 'published') : val.error}`);
}
console.log(`\nTOTAL LIVE: ${okCount}/${results.length}`);
