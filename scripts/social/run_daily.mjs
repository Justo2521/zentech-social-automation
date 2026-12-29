import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { buildDailyPlan, SUBSTACK_PAUSED } from './content_planner.mjs';
import { validatePostCandidate } from './social_preflight.mjs';
import { renderSpecFlyer, renderPhotoModeCarousel } from './asset_factory.mjs';
import { isR2Configured, uploadCarouselToR2 } from './r2_storage.mjs';
import {
  publishToBufferChannel,
  publishToFacebookPage,
  publishToInstagram,
  publishToThreads,
  publishToBluesky,
  publishToX,
  shouldIncludeLinkOnXToday,
  publishToGbp,
  publishToYouTubeShorts,
} from './publisher.mjs';
import { runTokenHealthCheck } from './token_health.mjs';
import { runKpiOptimizer } from './kpi_optimizer.mjs';

const DRY_RUN = !process.argv.includes('--live');
const SKIP_SYNC = process.argv.includes('--skip-sync');
const IGNORE_PAUSE = process.argv.includes('--dry-run-ignore-pause') && DRY_RUN;
const waveArg = (process.argv.find(a => a.startsWith('--wave=')) || '--wave=all').split('=')[1];
const dateArg = (process.argv.find(a => a.startsWith('--date=')) || '').split('=')[1];

function buildInspectionLine(title) {
  const isExUk = /\b(ex-?uk|refurbished|renewed)\b/i.test(title);
  return isExUk
    ? 'Test at our Bazaar Plaza, Moi Avenue (10th Floor, Suite 1038) counter before you pay.'
    : 'Inspect the sealed box & verify serial/IMEI at The Bazaar Plaza, Moi Avenue (10th Floor, Suite 1038) before paying.';
}

function buildPlatformCopy(item, plan) {
  const priceStr = `KSh ${item.price.toLocaleString('en-KE')}`;
  const inspectLine = buildInspectionLine(item.title);
  const storeUrl = `https://zentechelectronics.com/products/${item.handle}`;
  const specsBullets = (item.specs || []).slice(0, 3).map(s => `- ${s}`).join('\n');
  const lppLine = item.lppNote ? `\n${item.lppNote}` : '';

  // LinkedIn Personal (Ruben Hassid rules: decoupled from product spec dumps, airy blank-line spacing, zero emojis)
  const linkedin = plan.linkedinTopic?.body || [
    'Most Nairobi buyers compare price tags before checking specs.',
    '',
    'Verify warranty, serials, and real-world specs before paying.',
    '',
    'What is the first thing you check before buying tech in Nairobi?',
  ].join('\n');

  // Facebook (clean clickable store link + short wa.me link, zero ugly %20 or Ref in caption)
  const facebook = [
    `${item.title} — ${priceStr} in Nairobi CBD.`,
    specsBullets,
    lppLine.trim(),
    inspectLine,
    '',
    `Order online: ${storeUrl}?utm_source=facebook&utm_medium=social`,
    `WhatsApp: ${item.whatsappLink}`,
  ].filter(Boolean).join('\n');

  // Instagram (non-clickable caption -> Link in bio, zero raw URLs, zero Ref codes)
  const instagram = [
    `${item.title} — ${priceStr} live in Nairobi.`,
    '',
    specsBullets,
    lppLine.trim(),
    inspectLine,
    '',
    'Tap the link in bio to order or WhatsApp +254 739 238 917.',
    '#NairobiTech #KenyaTech #ZentechElectronics',
  ].filter(Boolean).join('\n');

  // Threads (conversational debate)
  const threads = [
    `Nairobi tech check: ${item.title} at ${priceStr}.`,
    specsBullets ? `\n${specsBullets}` : '',
    `\nWould you pick this or save up for the next tier?`,
  ].join('');

  // Bluesky (link-friendly facet)
  const bskyDisplay = `zentechelectronics.com/products/${item.handle}`;
  const bluesky = `${item.title} — ${priceStr} in Nairobi CBD.\n\n${inspectLine}\n\nShop: ${bskyDisplay}`;

  // X (link-free default; 1 link post every 3 days on Wave 3)
  const xNoLink = `${item.title} — ${priceStr} in Nairobi CBD.\n\n${inspectLine}\n\nWhatsApp +254 739 238 917 · Link in bio.`;
  const xWithLink = `${item.title} — ${priceStr} in Nairobi CBD.\n${storeUrl}?utm_source=x&utm_medium=social\nWhatsApp: ${item.whatsappLink}`;

  // TikTok (Link in bio, zero dead links)
  const tiktok = `${item.title} — ${priceStr} in Nairobi CBD! ${lppLine.trim()} ${inspectLine} Link in bio or WhatsApp +254 739 238 917. #NairobiTech #KenyaTech`;

  // YouTube Shorts (zero dead links in description)
  const ytTitle = `${item.title} — ${priceStr} in Nairobi`;
  const ytDesc = [
    `${item.title} — ${priceStr} at Zentech Electronics, Nairobi CBD.`,
    '',
    specsBullets,
    lppLine.trim(),
    inspectLine,
    '',
    'Visit zentechelectronics.com or WhatsApp +254 739 238 917 (link in channel bio).',
  ].filter(Boolean).join('\n');

  // GBP SHOP post
  const gbp = `${item.title} — ${priceStr} at Zentech Electronics, The Bazaar Plaza, Moi Avenue (10th Floor, Suite 1038). ${lppLine.trim()} ${inspectLine}`;

  return { linkedin, facebook, instagram, threads, bluesky, bskyDisplay, xNoLink, xWithLink, tiktok, ytTitle, ytDesc, gbp, storeUrl };
}

async function main() {
  const pauseFile = path.resolve('social_ops/state/PAUSE');
  if (fs.existsSync(pauseFile) && !IGNORE_PAUSE) {
    const info = fs.readFileSync(pauseFile, 'utf8').trim();
    console.log('=== ENGINE PAUSED (social_ops/state/PAUSE detected) — 0 posts sent ===');
    console.log(info);
    return;
  }

  const targetDate = dateArg ? new Date(`${dateArg}T09:00:00+03:00`) : new Date();
  console.log(`=== ZENTECH SOCIAL ENGINE v2 — WAVE=${waveArg.toUpperCase()} (${DRY_RUN ? 'DRY-RUN' : 'LIVE'}) ===`);

  if (!SKIP_SYNC && (waveArg === 'wave1' || waveArg === 'all')) {
    execFileSync('node', ['scripts/social/trend_radar.mjs'], { stdio: 'inherit' });
    execFileSync('node', ['scripts/social/catalog_brain.mjs'], { stdio: 'inherit' });
  }

  const { plan } = buildDailyPlan(targetDate);
  if (plan.mode === 'GREETING_ONLY') {
    console.log(`=== HOLIDAY OVERRIDE (${plan.holidayName}) — 0 product posts scheduled. Use christmas_queue / approved holiday greeting only. ===`);
    return;
  }

  const catalog = JSON.parse(fs.readFileSync(path.resolve('social_ops/state/catalog_state.json'), 'utf8'));
  const dayDir = path.resolve('social_ops/queue', plan.date);
  fs.mkdirSync(dayDir, { recursive: true });

  const wavesToRun = waveArg === 'all' ? ['wave1', 'wave2', 'wave3'] : [waveArg];
  const dayOfWeek = targetDate.getDay();
  const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 5;
  const isGbpDay = [1, 3, 5].includes(dayOfWeek);
  const isShortsDay = [1, 2, 4, 6].includes(dayOfWeek);
  const xLinkAllowedToday = shouldIncludeLinkOnXToday();

  const published = [];
  const failures = [];
  let xIphoneSamsungCount = 0;

  for (let wIdx = 0; wIdx < wavesToRun.length; wIdx++) {
    const wave = wavesToRun[wIdx];
    const item = plan.selectedProducts[wIdx] || plan.selectedProducts[0];
    if (!item) continue;

    const prod = catalog.products[item.handle];
    const copy = buildPlatformCopy(item, plan);
    const check = validatePostCandidate({
      handle: item.handle,
      title: item.title,
      price: item.price,
      specs: item.specs,
      refCode: item.refCode,
      caption: copy.facebook,
      platform: 'facebook',
    }, catalog);

    if (!check.ok) {
      failures.push(`${wave}/${item.handle}: ${check.errors.join('; ')}`);
      continue;
    }

    const imgPath = path.join(dayDir, `${wave}_${item.handle.slice(0, 28)}.png`);
    await renderSpecFlyer(prod, imgPath, item.refCode);
    const imageUrl = prod.imageUrl || null;

    // Generate 4-slide Photo Mode carousel for IG (Wave 1) and TikTok (Wave 3)
    let carouselSlides = [];
    let carouselUrls = [];
    if (wave === 'wave1' || wave === 'wave3') {
      const carouselDir = path.join(dayDir, `carousel_${wave}_${item.handle.slice(0, 24)}`);
      carouselSlides = await renderPhotoModeCarousel(prod, carouselDir, { lppNote: item.lppNote });
      if (!DRY_RUN && isR2Configured()) {
        carouselUrls = await uploadCarouselToR2(carouselSlides, `carousels/${plan.date}/${wave}_${item.handle.slice(0, 24)}`);
      }
    }

    const tasks = [];
    const allowXThisWave = !(item.isIphoneOrSamsung && xIphoneSamsungCount >= 1);
    if (allowXThisWave && item.isIphoneOrSamsung) xIphoneSamsungCount++;

    if (wave === 'wave1') {
      // 08:30 EAT: LinkedIn #1 (2x/day Ruben cadence), X #1, Threads #1, Bluesky #1, FB #1, IG Feed (Photo Mode), GBP (Mon/Wed/Fri)
      tasks.push(publishToBufferChannel({ channel: 'linkedin', text: copy.linkedin, refCode: `${item.refCode}-LI1`, trendAngle: item.trendAngle, format: 'RUBEN_LI_SLOT1' }, { dryRun: DRY_RUN }));
      if (allowXThisWave) {
        tasks.push(publishToX({ text: copy.xNoLink, hasLink: false, refCode: `${item.refCode}-X1`, trendAngle: item.trendAngle, format: 'X_WAVE1_NOLINK' }, { dryRun: DRY_RUN }));
      }
      tasks.push(publishToThreads({ text: copy.threads, imageUrl, refCode: `${item.refCode}-TH1`, trendAngle: item.trendAngle, format: 'THREADS_W1' }, { dryRun: DRY_RUN }));
      tasks.push(publishToBluesky({ text: copy.bluesky, linkDisplay: copy.bskyDisplay, linkUrl: `${copy.storeUrl}?utm_source=bluesky&utm_medium=social`, localImagePath: imgPath, altText: item.title, refCode: `${item.refCode}-BS1`, trendAngle: item.trendAngle, format: 'BSKY_W1' }, { dryRun: DRY_RUN }));
      tasks.push(publishToFacebookPage({ text: copy.facebook, imageUrl, refCode: `${item.refCode}-FB1`, trendAngle: item.trendAngle, format: 'FB_W1' }, { dryRun: DRY_RUN }));
      tasks.push(publishToInstagram({ text: copy.instagram, imageUrl, carouselSlides, refCode: `${item.refCode}-IG`, trendAngle: item.trendAngle, format: 'IG_PHOTO_CAROUSEL' }, { dryRun: DRY_RUN }));
      if (isGbpDay) {
        tasks.push(publishToGbp({ summary: copy.gbp, actionUrl: `${copy.storeUrl}?utm_source=gbp&utm_medium=organic`, imageUrl, refCode: `${item.refCode}-GBP`, trendAngle: item.trendAngle, format: 'GBP_SHOP' }, { dryRun: DRY_RUN }));
      }
    } else if (wave === 'wave2') {
      // 12:30 EAT: X #2, Threads #2, Bluesky #2 (FB capped at 1/day default)
      if (allowXThisWave) {
        tasks.push(publishToX({ text: copy.xNoLink, hasLink: false, refCode: `${item.refCode}-X2`, trendAngle: item.trendAngle, format: 'X_WAVE2_NOLINK' }, { dryRun: DRY_RUN }));
      }
      tasks.push(publishToThreads({ text: copy.threads, imageUrl, refCode: `${item.refCode}-TH2`, trendAngle: item.trendAngle, format: 'THREADS_W2' }, { dryRun: DRY_RUN }));
      tasks.push(publishToBluesky({ text: copy.bluesky, linkDisplay: copy.bskyDisplay, linkUrl: `${copy.storeUrl}?utm_source=bluesky&utm_medium=social`, localImagePath: imgPath, altText: item.title, refCode: `${item.refCode}-BS2`, trendAngle: item.trendAngle, format: 'BSKY_W2' }, { dryRun: DRY_RUN }));
    } else if (wave === 'wave3') {
      // 19:30 EAT: LinkedIn #2 (2x/day Ruben cadence), TikTok (Photo Mode), YouTube Shorts (4x/wk), X #3 (link post once every 3 days)
      tasks.push(publishToBufferChannel({ channel: 'linkedin', text: copy.linkedin, refCode: `${item.refCode}-LI2`, trendAngle: item.trendAngle, format: 'RUBEN_LI_SLOT2' }, { dryRun: DRY_RUN }));
      tasks.push(publishToBufferChannel({ channel: 'tiktok', text: copy.tiktok, imageUrl, carouselSlides, altText: item.title, refCode: `${item.refCode}-TT`, trendAngle: item.trendAngle, format: 'TIKTOK_PHOTO_CAROUSEL' }, { dryRun: DRY_RUN }));
      if (isShortsDay) {
        tasks.push(publishToYouTubeShorts({ title: copy.ytTitle, description: copy.ytDesc, localImagePath: imgPath, refCode: `${item.refCode}-YT`, trendAngle: item.trendAngle, format: 'YT_SHORTS_W3' }, { dryRun: DRY_RUN }));
      }
      if (allowXThisWave) {
        tasks.push(publishToX({ text: xLinkAllowedToday ? copy.xWithLink : copy.xNoLink, hasLink: xLinkAllowedToday, refCode: `${item.refCode}-X3`, trendAngle: item.trendAngle, format: xLinkAllowedToday ? 'X_WAVE3_LINK' : 'X_WAVE3_NOLINK' }, { dryRun: DRY_RUN }));
      }
    }

    const resList = await Promise.all(tasks);
    for (const r of resList) {
      if (!r.ok) failures.push(`${wave}/${r.channel || r.entry?.channel}: ${r.error}`);
      else published.push(`${wave}:${r.channel || r.entry?.channel}`);
    }
  }

  // Persist rotation state on live runs
  if (!DRY_RUN && plan.selectedProducts.length) {
    const rotPath = path.resolve('social_ops/state/rotation_state.json');
    const prev = fs.existsSync(rotPath) ? JSON.parse(fs.readFileSync(rotPath, 'utf8')) : { usedLinkedinTopics: [] };
    const usedLi = new Set(prev.usedLinkedinTopics || []);
    if (plan.linkedinTopic?.id) usedLi.add(plan.linkedinTopic.id);
    fs.writeFileSync(rotPath, JSON.stringify({
      lastCategory: plan.targetCategory,
      lastFormat: plan.format,
      usedLinkedinTopics: [...usedLi],
      updatedAt: new Date().toISOString(),
    }, null, 2));
  }

  const tokenStatus = runTokenHealthCheck();
  if (dayOfWeek === 0) runKpiOptimizer();

  console.log(`\nSUMMARY (${plan.date} · ${waveArg}): published=${published.length} | failures=${failures.length} | substackPaused=${SUBSTACK_PAUSED}`);
  console.log('Channels:', published.join(', '));
  if (failures.length) console.log('Failures:', failures.join(' | '));
  console.log('Token Health:', JSON.stringify(tokenStatus.summary || tokenStatus.status || 'checked'));
}

main().catch(err => { console.error(err); process.exit(1); });
