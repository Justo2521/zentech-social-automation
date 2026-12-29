import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import {
  renderDarkEditorialCover,
  renderDarkEditorialPointSlide,
  renderDarkEditorialCtaSlide,
} from './ig_carousel_renderer.mjs';
import { uploadImagesToShopifyCdn } from './shopify_cdn_upload.mjs';
import { publishToInstagram } from './publisher.mjs';

const LIVE = process.argv.includes('--live');
const OUT_DIR = path.resolve('social_ops/ig_media/ig-01-exuk-iphone-checklist');
const HERO_IMG = 'https://cdn.shopify.com/s/files/1/0923/1781/0987/files/iPhone-14-Pro.jpg?v=1741086381';

async function buildContactSheet(slidePaths, outPath) {
  const thumbW = 360;
  const thumbH = 450;
  const cols = 4;
  const rows = Math.ceil(slidePaths.length / cols);
  const gap = 16;
  const W = cols * thumbW + (cols + 1) * gap;
  const H = rows * thumbH + (rows + 1) * gap;

  const layers = [];
  for (let i = 0; i < slidePaths.length; i++) {
    const buf = await sharp(slidePaths[i]).resize(thumbW, thumbH).toBuffer();
    const c = i % cols;
    const r = Math.floor(i / cols);
    layers.push({ input: buf, left: gap + c * (thumbW + gap), top: gap + r * (thumbH + gap) });
  }

  await sharp({ create: { width: W, height: H, channels: 3, background: { r: 15, g: 23, b: 42 } } })
    .composite(layers)
    .jpeg({ quality: 88 })
    .toFile(outPath);
  return outPath;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const slides = [
    await renderDarkEditorialCover({
      badge: 'NAIROBI BUYER CHECKLIST',
      headline: "DON'T BUY AN EX-UK IPHONE BEFORE THESE 5 CHECKS",
      subline: 'Save this 60-second counter guide before spending your money in Nairobi CBD.',
      imageUrl: HERO_IMG,
      totalSlides: 7,
      outPath: path.join(OUT_DIR, 'slide-01-cover.jpg'),
    }),
    await renderDarkEditorialPointSlide({
      index: 1,
      totalSlides: 7,
      numberLabel: '01',
      eyebrow: 'SCREEN & BIOMETRICS',
      title: 'TRUE TONE & FACE ID CHECK',
      subtitle: 'Spot a cheap swapped screen in 10 seconds right at the counter.',
      bullets: [
        'Swipe down Control Center and long-press the Brightness bar.',
        'If True Tone is missing, the display was likely replaced without calibration.',
        'Set up Face ID live before paying a single shilling.',
      ],
      proTip: 'PRO TIP: Tilt the screen slightly — original OLED blacks stay deep with zero blue washout.',
      outPath: path.join(OUT_DIR, 'slide-02-truetone.jpg'),
    }),
    await renderDarkEditorialPointSlide({
      index: 2,
      totalSlides: 7,
      numberLabel: '02',
      eyebrow: 'POWER & LONGEVITY',
      title: 'BATTERY HEALTH REALITY',
      subtitle: 'A fake boosted 100% battery drains faster than an honest 87% original.',
      bullets: [
        'Open Settings > Battery > Battery Health & Charging.',
        'Look for 85%+ genuine Apple battery health on Ex-UK units.',
        'Use the phone for 5 minutes (camera + brightness) to check for sudden % drops.',
      ],
      proTip: 'PRO TIP: Original Apple cells hold steady charge; boosted cells drop 10% in minutes.',
      outPath: path.join(OUT_DIR, 'slide-03-battery.jpg'),
    }),
    await renderDarkEditorialPointSlide({
      index: 3,
      totalSlides: 7,
      numberLabel: '03',
      eyebrow: 'NETWORK & LOCKS',
      title: 'CARRIER & MDM LOCK CHECK',
      subtitle: 'Make sure it works permanently on Safaricom, Airtel & Telkom.',
      bullets: [
        'Go to Settings > General > About > Carrier Lock.',
        'It MUST read "No SIM restrictions" — never settle for a chip-unlocked phone.',
        'Check Settings > General > VPN & Device Management is completely empty.',
      ],
      proTip: 'PRO TIP: Insert your own Safaricom or Airtel SIM and place a test call at the counter.',
      outPath: path.join(OUT_DIR, 'slide-04-carrier.jpg'),
    }),
    await renderDarkEditorialPointSlide({
      index: 4,
      totalSlides: 7,
      numberLabel: '04',
      eyebrow: 'HIDDEN REPAIRS',
      title: 'PARTS & SERVICE HISTORY',
      subtitle: 'One built-in Apple menu exposes hidden third-party repairs.',
      bullets: [
        'Check Settings > General > About for any "Unknown Part" alerts.',
        'Test 0.5x ultrawide, 1x main, and telephoto focus on distant text.',
        'Record a 5-second voice memo to verify both top and bottom microphones.',
      ],
      proTip: 'PRO TIP: Test the speaker at full volume — crackles mean dust or liquid damage.',
      outPath: path.join(OUT_DIR, 'slide-05-parts.jpg'),
    }),
    await renderDarkEditorialPointSlide({
      index: 5,
      totalSlides: 7,
      numberLabel: '05',
      eyebrow: 'THE ZENTECH STANDARD',
      title: 'TEST EVERY CHECK AT OUR COUNTER',
      subtitle: 'Zero guesswork when you buy from our Moi Avenue shop.',
      bullets: [
        'Run all 5 checks live in your hands before paying at The Bazaar Plaza.',
        'Current live prices: iPhone 14 from KSh 44,000, iPhone 15 from KSh 63,500.',
        'Pay via Cash, M-Pesa, Trade-In (iPhone/Samsung), or Lipa Pole Pole.',
      ],
      proTip: 'Nairobi CBD walk-in or same-day courier dispatch countrywide.',
      outPath: path.join(OUT_DIR, 'slide-06-zentech.jpg'),
    }),
    await renderDarkEditorialCtaSlide({
      index: 6,
      totalSlides: 7,
      badge: 'SAVE & SEND TO A FRIEND',
      headline: 'SHOPPING FOR AN IPHONE IN NAIROBI?',
      subline: 'Bookmark this checklist for your next upgrade or send it to a friend.',
      details: [
        { label: 'WALK IN & TEST LIVE', value: 'The Bazaar Plaza, Moi Ave, 10th Flr, Suite 1038' },
        { label: 'WHATSAPP / CALL', value: '+254 739 238 917' },
        { label: 'BROWSE LIVE STOCK', value: 'Tap Link in Bio (@zentechelectronics_kenya)' },
      ],
      outPath: path.join(OUT_DIR, 'slide-07-cta.jpg'),
    }),
  ];

  const sheetPath = path.join(OUT_DIR, '_preview_sheet.jpg');
  await buildContactSheet(slides, sheetPath);
  console.log('Rendered 7 slides + contact sheet:', sheetPath);

  if (!LIVE) {
    console.log('DRY RUN complete. Inspect _preview_sheet.jpg then re-run with --live.');
    return;
  }

  console.log('Uploading 7 slides to Shopify CDN...');
  const cdnUrls = await uploadImagesToShopifyCdn(slides, 'ig01-exuk-iphone');
  if (cdnUrls.length !== slides.length) throw new Error(`Expected ${slides.length} CDN URLs, got ${cdnUrls.length}`);
  console.log('Shopify CDN URLs ready:', cdnUrls[0], '...', cdnUrls[cdnUrls.length - 1]);

  const caption = [
    'Buying an Ex-UK iPhone in Nairobi? Save this 5-point counter checklist before paying a shilling.',
    '',
    'Too many buyers get burned by swapped screens, boosted battery percentages, or carrier-locked phones that stop reading Safaricom SIMs after an iOS update. Swipe through all 7 slides to see the exact 60-second checks you should run in person.',
    '',
    'At Zentech Electronics Kenya (The Bazaar Plaza, Moi Avenue, 10th Floor, Suite 1038), you unbox and run every single check right at our counter before you pay.',
    '',
    'Cash, M-Pesa, iPhone/Samsung Trade-In, and Lipa Pole Pole available. Tap the link in our bio to check today\'s live iPhone stock, or WhatsApp +254 739 238 917.',
    '',
    'Send this post to a friend planning an iPhone upgrade.',
    '',
    '#iPhoneKenya #NairobiTech #ExUKiPhoneKenya #LipaPolePoleKenya #ZentechElectronics',
  ].join('\n');

  const altTexts = [
    'Nairobi buyer checklist cover: 5 checks before buying an Ex-UK iPhone in Kenya with iPhone 14 Pro photo',
    'Check 1: True Tone and Face ID display verification for Ex-UK iPhones in Nairobi',
    'Check 2: Original Apple battery health 85 percent check versus boosted batteries',
    'Check 3: Carrier lock No SIM restrictions and MDM profile check for Safaricom and Airtel',
    'Check 4: Apple Parts and Service History unknown part check and camera test',
    'Check 5: Live counter testing at Zentech Electronics Nairobi CBD The Bazaar Plaza Moi Avenue',
    'Save and share Zentech Electronics Kenya contact details The Bazaar Plaza Moi Avenue WhatsApp +254 739 238 917',
  ];

  const firstComment = 'Which check has ever saved you (or caught you out) when buying a phone in Nairobi? Drop it below.';

  console.log('Publishing 7-slide Carousel to Instagram...');
  const res = await publishToInstagram(
    {
      text: caption,
      imageUrls: cdnUrls,
      altTexts,
      firstComment,
      refCode: 'ig-01-exuk-iphone-checklist',
      trendAngle: 'exuk-iphone-buyer-checklist',
      format: 'carousel-7-dark-editorial',
    },
    { dryRun: false }
  );

  console.log('IG PUBLISH RESULT:', JSON.stringify(res, null, 2));
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
