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
const tv = cat.products['tcl-50s5k-50-inch-fhd-qled-tv-price-kenya'];
const jbl = cat.products['products-jbl-clip-4-portable-bluetooth-speaker'];

if (!tv || !jbl) {
  throw new Error('Required Round 2 hero products missing from catalog_state.json');
}

const outDir = path.resolve('social_ops/queue/2026-12-24-showcase-r2');
fs.mkdirSync(outDir, { recursive: true });

const tvFlyerPath = path.join(outDir, 'tcl-50s5k-qled-flyer.png');
await renderSpecFlyer(tv, tvFlyerPath, 'SHOWCASE-R2-TV');

const tvUrl = `https://zentechelectronics.com/products/${tv.handle}`;
const jblUrl = `https://zentechelectronics.com/products/${jbl.handle}`;

const waTv = (ref) =>
  `https://wa.me/254739238917?text=${encodeURIComponent(`Hi Zentech, I saw the TCL 50S5K 50-Inch QLED TV [${ref}]`)}`;

// 1. LinkedIn Personal — Ruben Hassid style (zero emojis, Usigongwe CBD / fake vs genuine JBL)
const linkedinText = [
  'A KSh 2,500 "JBL" speaker on the street is not a bargain.',
  'It is a KSh 2,500 lesson that dies in three weeks.',
  '',
  'Three quick checks before you buy any portable speaker in Nairobi:',
  '',
  '1. Check the weight and build. Genuine JBL Clip 4 units carry a dense 40mm driver (5W RMS) and an IP67 waterproof and dustproof seal — fakes feel hollow and rattle at half volume.',
  '2. Check the charging port and runtime. Real units charge via USB-C and deliver up to 10 hours of wireless playtime over Bluetooth 5.1.',
  '3. Verify the sealed box and serial number before you pay.',
  '',
  'An original JBL Clip 4 sits at KSh 8,500. Buy it once and keep it for years instead of replacing a fake every quarter.',
  '',
  'Save this checklist before your next electronics purchase in Nairobi CBD.',
].join('\n');

// 2. Substack Note — Ruben style, QLED vs standard LED under KSh 40,000
const substackText = [
  'Buying a living-room TV in Nairobi under KSh 40,000? Stop looking only at inch size.',
  '',
  'Panel technology matters more than most buyers realize. A QLED Quantum Dot panel with HDR10 holds brighter, cleaner colour in sunlit Nairobi rooms than a washed-out entry LED.',
  '',
  'Right now, the TCL 50S5K 50-Inch Full HD QLED Google TV (metallic bezelless design + Dolby Audio) is KSh 37,000.',
  '',
  `Full specs & live stock: ${tvUrl}?utm_source=substack&utm_medium=social&utm_campaign=SUB-SHOWCASE-02`,
].join('\n');

// 3. X — Link-free ($0.015), sharp Nairobi TV hook
const xText = [
  'Nairobi living-room upgrade under KSh 40,000:',
  '',
  'TCL 50S5K 50-Inch QLED Google TV — KSh 37,000.',
  'Quantum Dot colour + HDR10 + Dolby Audio + metallic bezelless frame.',
  '',
  'No need to settle for a washed-out 43-inch screen at the same price.',
  '',
  'Link in bio.',
].join('\n');

// 4. Instagram — TCL 50S5K QLED verified specs + Link in bio
const igText = [
  '50-Inch QLED Google TV for KSh 37,000 in Nairobi.',
  '',
  'TCL 50S5K — verified specs:',
  '• 50-Inch Metallic Bezelless Slim Design',
  '• QLED Quantum Dot Colour + HDR10',
  '• Full HD (1920 x 1080) crisp display',
  '• Dolby Audio Stereo Speakers',
  '',
  'Inspect the sealed box and verify serial at The Bazaar Plaza, Moi Avenue (10th Floor, Suite 1038) before paying.',
  '',
  'Tap the link in bio to order or WhatsApp us.',
  '#TCLKenya #SmartTVKenya #NairobiHomes #KenyaTech',
].join('\n');

// 5. Facebook Page — Clickable UTM + clickable wa.me REF
const fbText = [
  'Upgrading your living room TV in Nairobi under KSh 40,000?',
  '',
  'The TCL 50S5K 50-Inch Full HD QLED Google TV is in stock at KSh 37,000:',
  '• 50-Inch Metallic Bezelless Slim Design',
  '• QLED (Quantum Dot Colour + HDR10)',
  '• Full HD (1920 x 1080)',
  '• Dolby Audio Stereo Speakers',
  '',
  'Inspect the sealed box and verify serial at The Bazaar Plaza, Moi Avenue, 10th Floor, Suite 1038 before paying.',
  '',
  `Full specs & order: ${tvUrl}?utm_source=facebook&utm_medium=social&utm_campaign=FB-SHOWCASE-02`,
  `Chat on WhatsApp: ${waTv('FB-SHOWCASE-02')}`,
].join('\n');

// 6. Threads — Conversational Nairobi TV debate + clickable link
const threadsText = [
  'Nairobi living-room debate:',
  '',
  'At KSh 37,000, would you rather hang a 50-inch QLED Google TV (TCL 50S5K, HDR10 + Dolby Audio) or pay more for a smaller 43-inch standard LED?',
  '',
  `Specs: ${tvUrl}?utm_source=threads&utm_medium=social&utm_campaign=TH-SHOWCASE-02`,
].join('\n');

// 7. Bluesky — Flyer + clickable URL facet
const bskyDisplay = `zentechelectronics.com/products/${tv.handle}`;
const bskyText = [
  'TCL 50S5K 50-Inch QLED Google TV — KSh 37,000 in Nairobi CBD.',
  '',
  'Quantum Dot Colour + HDR10 · Metallic Bezelless · Dolby Audio.',
  '',
  `Specs & stock: ${bskyDisplay}`,
  '#KenyaTech #Nairobi',
].join('\n');

// 8. TikTok — Punchy hook + Link in bio
const tiktokText = [
  '50-Inch QLED Google TV at KSh 37,000 in Nairobi CBD.',
  'TCL 50S5K · Quantum Dot + HDR10 · Dolby Audio · Metallic Bezelless.',
  'Inspect the sealed box at The Bazaar Plaza, Moi Ave (10th Flr, Suite 1038) before paying. Link in bio. #TCLKenya #NairobiTech #KenyaTech',
].join('\n');

// 9. YouTube Shorts — 10s vertical 1080x1920 Short
const ytTitle = 'TCL 50S5K 50-Inch QLED Google TV — KSh 37,000 in Nairobi';
const ytDesc = [
  'TCL 50S5K 50-Inch Full HD QLED Google TV live in Nairobi CBD at KSh 37,000.',
  '',
  'Verified specs:',
  '- 50 Inches (Metallic Bezelless Slim Design)',
  '- QLED (Quantum Dot Colour + HDR10)',
  '- Full HD (1920 x 1080)',
  '- Dolby Audio Stereo Speakers',
  '',
  'Inspect the sealed box and verify serial at The Bazaar Plaza, Moi Avenue (10th Floor, Suite 1038) before paying.',
  '',
  `Order online: ${tvUrl}?utm_source=youtube&utm_medium=social&utm_campaign=YT-SHOWCASE-02`,
  `WhatsApp: ${waTv('YT-SHOWCASE-02')}`,
].join('\n');

// 10. GBP SHOP Post
const gbpSummary = [
  'TCL 50S5K 50-Inch Full HD QLED Google TV — KSh 37,000 at Zentech Electronics, The Bazaar Plaza, Moi Avenue (10th Floor, Suite 1038).',
  'QLED Quantum Dot Colour + HDR10, Metallic Bezelless Slim Design, Dolby Audio Stereo Speakers.',
  'Inspect the sealed box and verify serial at our Nairobi CBD counter before paying.',
].join(' ');

console.log('=== FIRING ROUND 2 LIVE SHOWCASE (TV + AUDIO) ACROSS ALL 10 CHANNELS ===');

const results = await Promise.allSettled([
  publishToBufferChannel({ channel: 'linkedin', text: linkedinText, imageUrl: jbl.imageUrl, altText: jbl.title, refCode: 'LI-SHOWCASE-02', trendAngle: 'SCAM_ANXIETY', format: 'RUBEN_USIGONGWE_SINGLE_IMAGE' }, { dryRun: false }),
  publishToBufferChannel({ channel: 'substack', text: substackText, refCode: 'SUB-SHOWCASE-02', trendAngle: 'BUYER_PAIN_POINT', format: 'SUBSTACK_NOTE' }, { dryRun: false }),
  publishToX({ text: xText, hasLink: false, refCode: 'X-SHOWCASE-02', trendAngle: 'PRICE_SHOCK', format: 'X_LINK_FREE_HOOK' }, { dryRun: false }),
  publishToInstagram({ text: igText, imageUrl: tv.imageUrl, refCode: 'IG-SHOWCASE-02', trendAngle: 'PRICE_SHOCK', format: 'IG_PRODUCT_PROOF' }, { dryRun: false }),
  publishToFacebookPage({ text: fbText, imageUrl: tv.imageUrl, refCode: 'FB-SHOWCASE-02', trendAngle: 'PRICE_SHOCK', format: 'FB_CLICKABLE_OFFER' }, { dryRun: false }),
  publishToThreads({ text: threadsText, imageUrl: tv.imageUrl, refCode: 'TH-SHOWCASE-02', trendAngle: 'PRICE_SHOCK', format: 'THREADS_DEBATE' }, { dryRun: false }),
  publishToBluesky({ text: bskyText, linkDisplay: bskyDisplay, linkUrl: `${tvUrl}?utm_source=bluesky&utm_medium=social&utm_campaign=BSKY-SHOWCASE-02`, localImagePath: tvFlyerPath, altText: 'TCL 50S5K 50-Inch QLED Google TV Price in Kenya at Zentech Electronics', refCode: 'BSKY-SHOWCASE-02', trendAngle: 'PRICE_SHOCK', format: 'BSKY_FACET_FLYER' }, { dryRun: false }),
  publishToBufferChannel({ channel: 'tiktok', text: tiktokText, imageUrl: tv.imageUrl, altText: tv.title, refCode: 'TT-SHOWCASE-02', trendAngle: 'PRICE_SHOCK', format: 'TIKTOK_PHOTO_HOOK' }, { dryRun: false }),
  publishToYouTubeShorts({ title: ytTitle, description: ytDesc, localImagePath: tvFlyerPath, refCode: 'YT-SHOWCASE-02', trendAngle: 'PRICE_SHOCK', format: 'YOUTUBE_SHORT_FLYER' }, { dryRun: false }),
  publishToGbp({ summary: gbpSummary, actionUrl: `${tvUrl}?utm_source=gbp&utm_medium=organic&utm_campaign=GBP-SHOWCASE-02`, imageUrl: tv.imageUrl, refCode: 'GBP-SHOWCASE-02', trendAngle: 'PRICE_SHOCK', format: 'GBP_SHOP_POST' }, { dryRun: false }),
]);

const labels = ['LinkedIn Personal', 'Substack Note', 'X (link-free)', 'Instagram', 'Facebook Page', 'Threads', 'Bluesky', 'TikTok', 'YouTube Shorts', 'Google Business Profile'];
let okCount = 0;
for (let i = 0; i < results.length; i++) {
  const r = results[i];
  const val = r.status === 'fulfilled' ? r.value : { ok: false, error: r.reason?.message || String(r.reason) };
  if (val.ok) okCount++;
  console.log(`${val.ok ? 'PASS' : 'FAIL'} | ${labels[i].padEnd(24)} | ${val.ok ? (val.entry?.url || val.entry?.id || 'published') : val.error}`);
}
console.log(`\nTOTAL LIVE ROUND 2: ${okCount}/${results.length}`);
