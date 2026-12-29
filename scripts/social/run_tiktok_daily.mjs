import 'dotenv/config';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { shopify } from '../apple_shared.mjs';
import {
  renderBattleHookSlide,
  renderContenderSlide,
  renderMatrixSlide,
  renderVerdictSaveSlide,
  renderCounterCtaSlide,
  renderSingleHookSlide,
  renderInfoCardsSlide,
  renderLppTableSlide,
} from './tiktok_carousel_renderer.mjs';
import { uploadImagesToShopifyCdn } from './shopify_cdn_upload.mjs';
import { publishToBufferChannel } from './publisher.mjs';

const SCHEDULE_PATH = path.resolve('social_ops/tiktok_60_schedule.json');
const STATE_PATH = path.resolve('social_ops/state/tiktok_state.json');
const PAUSE_PATH = path.resolve('social_ops/state/PAUSE_TIKTOK');
const ONLINE_STORE_PUB = 'gid://shopify/Publication/263014285611';

const LIVE = process.argv.includes('--live');
const FORCE = process.argv.includes('--force');
const IGNORE_SCHEDULE = process.argv.includes('--ignore-schedule') || FORCE;
const IGNORE_PAUSE = process.argv.includes('--ignore-pause');
const forceSlotArg = (process.argv.find((a) => a.startsWith('--slot=')) || '').split('=')[1];
const forceIdArg = (process.argv.find((a) => a.startsWith('--id=')) || '').split('=')[1];

const BANNED_RE = /\b(best|ultimate|unmatched|seamless|tailored|utilize|showroom)\b/i;

// 2 Spaced Daily Nairobi EAT Slots (UTC = EAT - 3)
const SLOTS = [
  { slot: 'slot1', eat: '12:30 EAT', utcH: 9, utcM: 30 },
  { slot: 'slot2', eat: '19:30 EAT', utcH: 16, utcM: 30 },
];

function getEatDateStr(now = new Date()) {
  return new Date(now.getTime() + 3 * 3600 * 1000).toISOString().slice(0, 10);
}

function detectCurrentSlot(now = new Date()) {
  const nowMin = now.getUTCHours() * 60 + now.getUTCMinutes();
  for (const s of SLOTS) {
    const target = s.utcH * 60 + s.utcM;
    // Wide -20 to +90 min window handles GitHub Actions cron jitter cleanly
    if (nowMin >= target - 20 && nowMin <= target + 90) return s;
  }
  return null;
}

function loadState() {
  if (fs.existsSync(STATE_PATH)) return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
  return { publishedIds: [], publishedSlots: {}, history: [] };
}

function saveState(state) {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
}

function fmtKsh(n) {
  return `KSh ${Math.round(Number(n)).toLocaleString('en-KE')}`;
}

function shortTitle(t = '') {
  return String(t)
    .split(/\s+[–—|]\s+|\s+-\s+/)[0]
    .replace(/\bprice in kenya\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isExUk(p) {
  return /\bex[-\s]?uk\b|\brenewed\b/i.test(p.title || '') || (p.tags || []).some((t) => /ex[-\s]?uk|renewed/i.test(t));
}

function isLpp(p) {
  return (p.tags || []).some((t) => /lipa[-\s]?pole[-\s]?pole|lipa[-\s]?mdogo/i.test(t)) || /class=["'][^"']*zt-lpp/i.test(p.descriptionHtml || '');
}

function isTradeInEligible(p) {
  const t = `${p.title} ${p.handle}`.toLowerCase();
  if (/(tv|television|speaker|laptop|macbook|monitor|printer|watch|buds|airpods|ipad|tablet|charger|cable|case)/i.test(t)) return false;
  return /(iphone|samsung galaxy (a|s|z|m|f)\d)/i.test(t);
}

function parseLppTable(html = '') {
  const m = html.match(/<table[^>]*zt-lpp[\s\S]*?<\/table>/i);
  if (!m) return [];
  const rows = [...m[0].matchAll(/<tr[\s\S]*?<\/tr>/gi)].map((r) =>
    [...r[0].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) =>
      c[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    )
  );
  if (rows.length < 3) return [];
  const pctRow = rows[0].slice(1);
  const depRow = rows.find((r) => /deposit/i.test(r[0] || ''))?.slice(1) || [];
  const todRow = rows.find((r) => /today/i.test(r[0] || ''))?.slice(1) || [];
  const out = [];
  for (let i = 0; i < pctRow.length; i++) {
    if (pctRow[i] && depRow[i] && todRow[i]) {
      out.push({
        pct: pctRow[i],
        deposit: depRow[i].startsWith('KSh') ? depRow[i] : `KSh ${depRow[i]}`,
        today: todRow[i].startsWith('KSh') ? todRow[i] : `KSh ${todRow[i]}`,
      });
    }
  }
  return out;
}

function extractSpecs(p) {
  const rawParts = String(p.title || '')
    .split(/\s+[–—|]\s+|\s+-\s+|,\s+/)
    .slice(1)
    .map((s) => s.replace(/\(Cash\s*&\s*Lipa Pole Pole\)/gi, '').trim())
    .filter((s) => s.length >= 3);

  const specs = [];
  const labels = ['Key Highlight', 'Hardware', 'Feature', 'Configuration'];
  for (let i = 0; i < Math.min(3, rawParts.length); i++) {
    specs.push({ label: labels[i], value: rawParts[i].slice(0, 46) });
  }
  if (p.variantTitle && p.variantTitle !== 'Default Title') {
    specs.push({ label: 'Stocked Variant', value: p.variantTitle.slice(0, 46) });
  }
  while (specs.length < 4) {
    if (specs.length === 0) specs.push({ label: 'Brand', value: p.vendor || 'Original Hardware' });
    else if (specs.length === 1) specs.push({ label: 'Condition', value: isExUk(p) ? 'Ex-UK — Counter Tested Live' : 'Factory Sealed Box — Verify IMEI' });
    else if (specs.length === 2) specs.push({ label: 'Availability', value: 'In Stock — Bazaar Plaza Suite 1038' });
    else specs.push({ label: 'Payment', value: isLpp(p) ? 'Cash, M-Pesa & Lipa Pole Pole' : 'Cash, M-Pesa & Card Accepted' });
  }
  return specs.slice(0, 4);
}

function buildConditionBadge(p) {
  return isExUk(p) ? 'EX-UK • TEST AT COUNTER' : 'SEALED BOX • VERIFY IMEI';
}

function buildPaymentBadge(p) {
  const lppRows = parseLppTable(p.descriptionHtml);
  if (lppRows.length > 0) {
    return `Cash or LPP (${lppRows[0].pct} Dep ${lppRows[0].deposit} / Today ${lppRows[0].today})`;
  }
  const parts = ['Cash / M-Pesa'];
  if (isTradeInEligible(p)) parts.push('Trade-In');
  if (isLpp(p)) parts.push('Lipa Pole Pole');
  return parts.join(' • ');
}

function buildCounterChecks(products) {
  const anyExUk = products.some(isExUk);
  const anySealed = products.some((p) => !isExUk(p));
  const anyTradeIn = products.some(isTradeInEligible);

  const rule1 = anyExUk && anySealed
    ? { title: 'Ex-UK vs Sealed Counter Rule', body: 'Ex-UK: test every function live. Sealed: inspect box & verify IMEI.' }
    : anyExUk
      ? { title: 'Ex-UK Counter Test Rule', body: 'Test cameras, screen, battery & network live at our counter before paying.' }
      : { title: 'Sealed Box IMEI Check', body: 'Inspect factory seals and match serial/IMEI before paying at our counter.' };

  const rule2 = anyTradeIn
    ? { title: 'iPhone & Samsung Trade-In', body: 'Bring your working iPhone or Samsung to Suite 1038 for instant valuation.' }
    : { title: 'Cash, M-Pesa & Countrywide Delivery', body: 'Pay at our counter in Nairobi CBD or arrange verified courier dispatch.' };

  const rule3 = {
    title: 'Skip Street Brokers Outside',
    body: 'Take the lift straight up to 10th Floor, Wing A, Suite 1038.',
  };
  return [rule1, rule2, rule3];
}

async function fetchLiveProduct(handle) {
  const res = await shopify.throttledGraphql(
    `query($h: String!, $pub: ID!) {
      productByHandle(handle: $h) {
        handle title status vendor tags descriptionHtml
        publishedOnPublication(publicationId: $pub)
        featuredImage { url }
        variants(first: 5) { edges { node { title price availableForSale } } }
      }
    }`,
    { h: handle, pub: ONLINE_STORE_PUB }
  );
  const p = res?.productByHandle;
  if (!p || p.status !== 'ACTIVE' || !p.publishedOnPublication || !p.featuredImage?.url) return null;
  const v = p.variants?.edges?.map((e) => e.node).find((x) => x.availableForSale && Number(x.price) > 0);
  if (!v) return null;
  return {
    handle: p.handle,
    title: p.title,
    short: shortTitle(p.title),
    vendor: p.vendor || '',
    tags: p.tags || [],
    descriptionHtml: p.descriptionHtml || '',
    imageUrl: p.featuredImage.url,
    price: Math.round(Number(v.price)),
    variantTitle: v.title,
  };
}

function assertFactualCopy({ title, caption, anyExUk }) {
  const combined = `${title}\n${caption}`;
  if (BANNED_RE.test(combined)) {
    throw new Error(`Blocked banned word in TikTok copy: ${title}`);
  }
  if (anyExUk && /\bunbox/i.test(combined)) {
    throw new Error(`Blocked "unbox" word on Ex-UK carousel: ${title}`);
  }
  if (caption.length > 360) {
    throw new Error(`Caption too long (${caption.length} chars > 360 compact limit): ${title}`);
  }
}

async function buildCarousel(item, tmpDir) {
  const themeName = item.theme || 'obsidian';
  const slides = [];
  let photoTitle = '';
  let caption = '';
  let anyExUk = false;

  if (item.format === 'battle') {
    const [a, b] = await Promise.all([fetchLiveProduct(item.handleA), fetchLiveProduct(item.handleB)]);
    if (!a || !b) return { ok: false, reason: `Missing live product for battle (${item.handleA} vs ${item.handleB})` };
    anyExUk = isExUk(a) || isExUk(b);
    const diff = Math.abs(a.price - b.price);
    const approxK = Math.round((a.price + b.price) / 2000);

    photoTitle = `${a.short} vs ${b.short} Price in Kenya (~${approxK}K)`.slice(0, 90);
    const seoKicker = `${a.short} vs ${b.short} Kenya`.slice(0, 40);

    slides.push(
      await renderBattleHookSlide({
        slideIndex: 0,
        totalSlides: 6,
        seoKicker,
        hookHeadline: `Got ~KSh ${approxK}K in Nairobi? Pick A or Pick B`,
        subHook: `Only ${fmtKsh(diff)} apart — swipe for live specs & verdict.`,
        labelA: a.short,
        badgeA: isExUk(a) ? 'EX-UK' : 'SEALED',
        imageUrlA: a.imageUrl,
        labelB: b.short,
        badgeB: isExUk(b) ? 'EX-UK' : 'SEALED',
        imageUrlB: b.imageUrl,
        swipeCta: 'SWIPE FOR LIVE PRICES & SCORECARD ->',
        themeName,
        outPath: path.join(tmpDir, `${item.id}-1.jpg`),
      }),
      await renderContenderSlide({
        slideIndex: 1,
        totalSlides: 6,
        seoKicker: `OPTION A • ${a.short} KENYA`,
        optionTag: 'PICK A',
        accentColor: '#38BDF8',
        modelName: a.short,
        conditionBadge: buildConditionBadge(a),
        priceFormatted: fmtKsh(a.price),
        paymentBadge: buildPaymentBadge(a),
        imageUrl: a.imageUrl,
        specs: extractSpecs(a),
        footerHint: `Swipe for Option B (${b.short}) ->`,
        themeName,
        outPath: path.join(tmpDir, `${item.id}-2.jpg`),
      }),
      await renderContenderSlide({
        slideIndex: 2,
        totalSlides: 6,
        seoKicker: `OPTION B • ${b.short} KENYA`,
        optionTag: 'PICK B',
        accentColor: '#F5B800',
        modelName: b.short,
        conditionBadge: buildConditionBadge(b),
        priceFormatted: fmtKsh(b.price),
        paymentBadge: buildPaymentBadge(b),
        imageUrl: b.imageUrl,
        specs: extractSpecs(b),
        footerHint: 'Swipe for 5-Round Scorecard ->',
        themeName,
        outPath: path.join(tmpDir, `${item.id}-3.jpg`),
      }),
      await renderMatrixSlide({
        slideIndex: 3,
        totalSlides: 6,
        seoKicker: `${a.short} VS ${b.short} SCORECARD`.slice(0, 40),
        headline: 'Head-to-Head Scorecard',
        shortA: `${a.short.slice(0, 14)}`,
        shortB: `${b.short.slice(0, 14)}`,
        rows: [
          { category: 'Live Nairobi Price', valA: fmtKsh(a.price), valB: fmtKsh(b.price), winner: a.price <= b.price ? 'A' : 'B' },
          { category: 'Condition', valA: isExUk(a) ? 'Ex-UK Tested' : 'Factory Sealed', valB: isExUk(b) ? 'Ex-UK Tested' : 'Factory Sealed', winner: !isExUk(a) && isExUk(b) ? 'A' : isExUk(a) && !isExUk(b) ? 'B' : 'TIE' },
          { category: 'Lipa Pole Pole', valA: isLpp(a) ? 'Available' : 'Cash / M-Pesa', valB: isLpp(b) ? 'Available' : 'Cash / M-Pesa', winner: isLpp(a) && !isLpp(b) ? 'A' : !isLpp(a) && isLpp(b) ? 'B' : 'TIE' },
          { category: 'Variant', valA: a.variantTitle !== 'Default Title' ? a.variantTitle : 'Standard Stock', valB: b.variantTitle !== 'Default Title' ? b.variantTitle : 'Standard Stock', winner: 'TIE' },
          { category: 'Counter Check', valA: 'Suite 1038 Live', valB: 'Suite 1038 Live', winner: 'TIE' },
        ],
        backSwipeNote: '<- Swipe back to Slides 2 & 3 to compare specs',
        themeName,
        outPath: path.join(tmpDir, `${item.id}-4.jpg`),
      }),
      await renderVerdictSaveSlide({
        slideIndex: 4,
        totalSlides: 6,
        seoKicker: `SAVE THIS ~${approxK}K CHEAT SHEET`,
        headline: 'Honest Buyer Verdict',
        buyATitle: `BUY A: ${a.short} (${fmtKsh(a.price)}) IF...`,
        buyAPoints: [
          `You prefer ${a.vendor || 'this model'} hardware at ${fmtKsh(a.price)}`,
          isExUk(a) ? 'You want flagship value and live counter testing before paying' : 'You want a factory-sealed box with IMEI check at our counter',
          isLpp(a) ? 'You want Cash, M-Pesa, or Lipa Pole Pole flexibility' : 'You are paying Cash or M-Pesa for instant pickup',
        ],
        buyBTitle: `BUY B: ${b.short} (${fmtKsh(b.price)}) IF...`,
        buyBPoints: [
          `You prefer ${b.vendor || 'this model'} hardware at ${fmtKsh(b.price)}`,
          isExUk(b) ? 'You want strong performance value tested live at Suite 1038' : 'You want a sealed box with full serial verification',
          isLpp(b) ? 'You want Cash, M-Pesa, or Lipa Pole Pole flexibility' : 'You want clean cash pricing with zero broker markups',
        ],
        saveBanner: 'BOOKMARK THIS POST BEFORE SHOPPING ON MOI AVENUE',
        themeName,
        outPath: path.join(tmpDir, `${item.id}-5.jpg`),
      }),
      await renderCounterCtaSlide({
        slideIndex: 5,
        totalSlides: 6,
        seoKicker: 'ZENTECH ELECTRONICS • BAZAAR PLAZA SUITE 1038',
        headline: 'Verify Everything Before Paying',
        counterChecks: buildCounterChecks([a, b]),
        commentPrompt: 'COMMENT "A" OR "B" — WHICH ONE WINS?',
        themeName,
        outPath: path.join(tmpDir, `${item.id}-6.jpg`),
      })
    );

    caption = [
      `${a.short} vs ${b.short} price in Kenya (~KSh ${approxK}K).`,
      `A: ${fmtKsh(a.price)} vs B: ${fmtKsh(b.price)} — swipe the scorecard and comment A or B.`,
      `Bazaar Plaza, Moi Ave, 10th Flr Suite 1038 · Link in bio · WhatsApp +254 739 238 917`,
      `#PhonesInKenya #NairobiTech #MoiAvenue #ZentechKenya #TechKenya`,
    ].join('\n');
  } else if (item.format === 'checklist') {
    const livePicks = (await Promise.all((item.pickHandles || []).map(fetchLiveProduct))).filter(Boolean);
    if (!livePicks.length) return { ok: false, reason: `No live picks for checklist ${item.key}` };
    anyExUk = livePicks.some(isExUk) || /ex[-\s]?uk/i.test(item.hook);
    const totalSlides = 2 + Math.min(2, livePicks.length) + 1; // Hook + 4-pt checklist + 1-2 live picks + CTA = 4 or 5

    photoTitle = item.hook.slice(0, 90);

    slides.push(
      await renderSingleHookSlide({
        slideIndex: 0,
        totalSlides,
        seoKicker: item.kicker,
        hookHeadline: item.hook,
        subHook: item.sub,
        badgeText: 'SAVE THIS NAIROBI CHECKLIST',
        imageUrl: livePicks[0].imageUrl,
        swipeCta: 'SWIPE FOR ALL 4 CHECKS ->',
        themeName,
        outPath: path.join(tmpDir, `${item.id}-1.jpg`),
      }),
      await renderInfoCardsSlide({
        slideIndex: 1,
        totalSlides,
        seoKicker: item.kicker,
        headline: '4 Checks Before You Pay',
        subtitle: 'Save this list before walking down Moi Avenue.',
        cards: item.cards,
        footerPill: 'SWIPE FOR LIVE STOCKED PICKS ->',
        themeName,
        outPath: path.join(tmpDir, `${item.id}-2.jpg`),
      })
    );

    livePicks.slice(0, 2).forEach(async () => {});
    for (let i = 0; i < Math.min(2, livePicks.length); i++) {
      const p = livePicks[i];
      slides.push(
        await renderContenderSlide({
          slideIndex: 2 + i,
          totalSlides,
          seoKicker: `IN STOCK TODAY • ${p.short}`.slice(0, 40),
          optionTag: `PICK ${i + 1}`,
          accentColor: i === 0 ? '#38BDF8' : '#F5B800',
          modelName: p.short,
          conditionBadge: buildConditionBadge(p),
          priceFormatted: fmtKsh(p.price),
          paymentBadge: buildPaymentBadge(p),
          imageUrl: p.imageUrl,
          specs: extractSpecs(p),
          footerHint: i === 0 && livePicks.length > 1 ? 'Swipe for Pick 2 ->' : 'Swipe for Suite 1038 Counter Rule ->',
          themeName,
          outPath: path.join(tmpDir, `${item.id}-${3 + i}.jpg`),
        })
      );
    }

    slides.push(
      await renderCounterCtaSlide({
        slideIndex: totalSlides - 1,
        totalSlides,
        seoKicker: 'ZENTECH ELECTRONICS • BAZAAR PLAZA SUITE 1038',
        headline: 'Skip Brokers — Walk Straight In',
        counterChecks: buildCounterChecks(livePicks),
        commentPrompt: 'SAVE THIS & COMMENT YOUR QUESTION BELOW',
        themeName,
        outPath: path.join(tmpDir, `${item.id}-${totalSlides}.jpg`),
      })
    );

    caption = [
      `${item.hook}.`,
      `Save this 4-point checklist before shopping in Nairobi CBD.`,
      `Bazaar Plaza, Moi Ave, 10th Flr Suite 1038 · Link in bio · WhatsApp +254 739 238 917`,
      item.hashtags || `#NairobiTech #PhonesInKenya #MoiAvenue #ZentechKenya`,
    ].join('\n');
  } else if (item.format === 'tier_drop') {
    const picks = (await Promise.all((item.handles || []).map(fetchLiveProduct))).filter(Boolean).slice(0, 3);
    if (picks.length < 2) return { ok: false, reason: `Not enough live products for tier_drop ${item.label}` };
    anyExUk = picks.some(isExUk);
    const totalSlides = picks.length + 2; // Hook + 3 models + CTA = 5 slides

    photoTitle = `${item.label} in Nairobi (Live Prices)`.slice(0, 90);

    slides.push(
      await renderSingleHookSlide({
        slideIndex: 0,
        totalSlides,
        seoKicker: 'NAIROBI LIVE PRICE DROP',
        hookHeadline: `${item.label} Right Now`,
        subHook: 'Verified live in-stock models at Zentech Nairobi CBD.',
        badgeText: `${picks.length} IN-STOCK PICKS • SWIPE ->`,
        imageUrl: picks[0].imageUrl,
        swipeCta: 'SWIPE FOR LIVE PRICES & SPECS ->',
        themeName,
        outPath: path.join(tmpDir, `${item.id}-1.jpg`),
      })
    );

    const colors = ['#38BDF8', '#F5B800', '#34D399'];
    for (let i = 0; i < picks.length; i++) {
      const p = picks[i];
      slides.push(
        await renderContenderSlide({
          slideIndex: i + 1,
          totalSlides,
          seoKicker: `SLIDE ${i + 2} • ${p.short} KENYA`.slice(0, 40),
          optionTag: `PICK #${i + 1}`,
          accentColor: colors[i % colors.length],
          modelName: p.short,
          conditionBadge: buildConditionBadge(p),
          priceFormatted: fmtKsh(p.price),
          paymentBadge: buildPaymentBadge(p),
          imageUrl: p.imageUrl,
          specs: extractSpecs(p),
          footerHint: i < picks.length - 1 ? `Swipe for Pick #${i + 2} ->` : 'Swipe for Suite 1038 Walk-In Details ->',
          themeName,
          outPath: path.join(tmpDir, `${item.id}-${i + 2}.jpg`),
        })
      );
    }

    slides.push(
      await renderCounterCtaSlide({
        slideIndex: totalSlides - 1,
        totalSlides,
        seoKicker: 'ZENTECH ELECTRONICS • BAZAAR PLAZA SUITE 1038',
        headline: 'Which Slide Takes Your Cash?',
        counterChecks: buildCounterChecks(picks),
        commentPrompt: 'COMMENT 2, 3, OR 4 FOR YOUR PICK',
        themeName,
        outPath: path.join(tmpDir, `${item.id}-${totalSlides}.jpg`),
      })
    );

    caption = [
      `${item.label} in Nairobi — live verified prices.`,
      `${picks.map((p, i) => `${i + 1}) ${p.short} ${fmtKsh(p.price)}`).join(' · ')}.`,
      `Bazaar Plaza, Moi Ave, 10th Flr Suite 1038 · Link in bio · WhatsApp +254 739 238 917`,
      item.hashtags || `#PhonesInKenya #NairobiTech #ZentechKenya`,
    ].join('\n');
  } else if (item.format === 'lpp_reality') {
    const p = await fetchLiveProduct(item.handle);
    if (!p || !isLpp(p)) return { ok: false, reason: `Inactive or non-LPP product: ${item.handle}` };
    anyExUk = isExUk(p);
    const lppRows = parseLppTable(p.descriptionHtml);
    const totalSlides = 5;

    photoTitle = `${p.short} Lipa Pole Pole Price in Kenya`.slice(0, 90);

    slides.push(
      await renderSingleHookSlide({
        slideIndex: 0,
        totalSlides,
        seoKicker: 'LIPA POLE POLE NAIROBI BREAKDOWN',
        hookHeadline: `${p.short} on Lipa Pole Pole in Nairobi`,
        subHook: `Live Cash Price: ${fmtKsh(p.price)} — swipe for exact upfront terms.`,
        badgeText: lppRows.length ? `FROM ${lppRows[0].pct} DEPOSIT (${lppRows[0].deposit})` : 'CASH & LIPA POLE POLE READY',
        imageUrl: p.imageUrl,
        swipeCta: 'SWIPE FOR SPECS & DEPOSIT TIERS ->',
        themeName,
        outPath: path.join(tmpDir, `${item.id}-1.jpg`),
      }),
      await renderContenderSlide({
        slideIndex: 1,
        totalSlides,
        seoKicker: `${p.short} PRICE IN KENYA`.slice(0, 40),
        optionTag: 'LIVE STOCK',
        accentColor: '#38BDF8',
        modelName: p.short,
        conditionBadge: buildConditionBadge(p),
        priceFormatted: fmtKsh(p.price),
        paymentBadge: buildPaymentBadge(p),
        imageUrl: p.imageUrl,
        specs: extractSpecs(p),
        footerHint: 'Swipe for Upfront Deposit Breakdown ->',
        themeName,
        outPath: path.join(tmpDir, `${item.id}-2.jpg`),
      })
    );

    if (lppRows.length > 0) {
      slides.push(
        await renderLppTableSlide({
          slideIndex: 2,
          totalSlides,
          seoKicker: `${p.short} DEPOSIT & TODAY TIERS`.slice(0, 40),
          modelName: p.short,
          cashPriceFormatted: fmtKsh(p.price),
          lppRows,
          footerPill: 'SWIPE FOR WHAT TO BRING TO SUITE 1038 ->',
          themeName,
          outPath: path.join(tmpDir, `${item.id}-3.jpg`),
        })
      );
    } else {
      slides.push(
        await renderInfoCardsSlide({
          slideIndex: 2,
          totalSlides,
          seoKicker: `${p.short} LIPA POLE POLE GUIDE`.slice(0, 40),
          headline: 'How Lipa Pole Pole Works Here',
          subtitle: `Cash price: ${fmtKsh(p.price)} — Lipa Pole Pole available, ask our desk.`,
          cards: [
            { num: '01', title: 'Transparent Upfront Quote', body: 'Ask our desk on WhatsApp +254 739 238 917 for today’s exact deposit options.' },
            { num: '02', title: 'Zero Street Broker Markups', body: 'All verification happens directly inside The Bazaar Plaza Suite 1038.' },
            { num: '03', title: 'Instant Counter Handover', body: isExUk(p) ? 'Test every function live at our counter before signing off.' : 'Inspect the sealed box and verify IMEI before leaving.' },
          ],
          footerPill: 'SWIPE FOR REQUIREMENTS ->',
          themeName,
          outPath: path.join(tmpDir, `${item.id}-3.jpg`),
        })
      );
    }

    slides.push(
      await renderInfoCardsSlide({
        slideIndex: 3,
        totalSlides,
        seoKicker: 'SAVE THIS LPP CHECKLIST',
        headline: 'What to Bring to Suite 1038',
        cards: [
          { num: '01', title: 'Original Kenyan National ID', body: 'Required for instant identity check at our Nairobi CBD desk.' },
          { num: '02', title: 'Active Safaricom M-Pesa Line', body: 'Registered in your own ID name with your deposit ready.' },
          { num: '03', title: 'Optional iPhone/Samsung Trade-In', body: 'Lower your cash top-up by trading in a working iPhone or Samsung.' },
        ],
        footerPill: 'SWIPE FOR DIRECT LOCATION ->',
        themeName,
        outPath: path.join(tmpDir, `${item.id}-4.jpg`),
      }),
      await renderCounterCtaSlide({
        slideIndex: 4,
        totalSlides,
        seoKicker: 'ZENTECH ELECTRONICS • BAZAAR PLAZA SUITE 1038',
        headline: 'Walk In & Verify Before Paying',
        counterChecks: buildCounterChecks([p]),
        commentPrompt: 'COMMENT "LPP" OR WHATSAPP +254 739 238 917',
        themeName,
        outPath: path.join(tmpDir, `${item.id}-5.jpg`),
      })
    );

    caption = [
      `${p.short} Lipa Pole Pole & cash price in Kenya: ${fmtKsh(p.price)}.`,
      lppRows.length ? `50% Deposit ${lppRows[0].deposit} (Today ${lppRows[0].today}) — save this breakdown.` : `Lipa Pole Pole available — ask our desk at Suite 1038.`,
      `Bazaar Plaza, Moi Ave, 10th Flr Suite 1038 · Link in bio · WhatsApp +254 739 238 917`,
      `#LipaPolePole #LipaMdogoMdogo #PhonesInKenya #NairobiTech #ZentechKenya`,
    ].join('\n');
  } else {
    // Format E: Single Hero Search Deep-Dive (5 slides)
    const p = await fetchLiveProduct(item.handle);
    if (!p) return { ok: false, reason: `Inactive product: ${item.handle}` };
    anyExUk = isExUk(p);
    const totalSlides = 5;

    photoTitle = `Is ${p.short} Worth ${fmtKsh(p.price)} in Kenya?`.slice(0, 90);

    slides.push(
      await renderSingleHookSlide({
        slideIndex: 0,
        totalSlides,
        seoKicker: `${p.short} PRICE IN KENYA`.slice(0, 40),
        hookHeadline: `Is ${p.short} Worth ${fmtKsh(p.price)} in Nairobi?`,
        subHook: 'Honest 5-slide breakdown before you spend your cash.',
        badgeText: buildConditionBadge(p),
        imageUrl: p.imageUrl,
        swipeCta: 'SWIPE FOR SPECS & HONEST VERDICT ->',
        themeName,
        outPath: path.join(tmpDir, `${item.id}-1.jpg`),
      }),
      await renderContenderSlide({
        slideIndex: 1,
        totalSlides,
        seoKicker: `LIVE SPECS • ${p.short}`.slice(0, 40),
        optionTag: 'IN STOCK',
        accentColor: '#38BDF8',
        modelName: p.short,
        conditionBadge: buildConditionBadge(p),
        priceFormatted: fmtKsh(p.price),
        paymentBadge: buildPaymentBadge(p),
        imageUrl: p.imageUrl,
        specs: extractSpecs(p),
        footerHint: 'Swipe for Honest Pros & Trade-Offs ->',
        themeName,
        outPath: path.join(tmpDir, `${item.id}-2.jpg`),
      }),
      await renderInfoCardsSlide({
        slideIndex: 2,
        totalSlides,
        seoKicker: 'REAL-WORLD KENYAN BUYER TAKE',
        headline: 'What It Handles Well',
        cards: [
          { num: '01', title: 'Verified Genuine Stock', body: `${p.short} stocked directly at Zentech Electronics Nairobi CBD.` },
          { num: '02', title: 'Transparent Live Pricing', body: `Listed at ${fmtKsh(p.price)} on zentechelectronics.com with zero broker markups.` },
          { num: '03', title: isExUk(p) ? 'Live Counter Testing' : 'Sealed Box Verification', body: isExUk(p) ? 'Inspect and test every function at our counter before paying.' : 'Inspect the sealed box and verify serial/IMEI before paying.' },
        ],
        footerPill: 'SWIPE FOR WHO SHOULD BUY ->',
        themeName,
        outPath: path.join(tmpDir, `${item.id}-3.jpg`),
      }),
      await renderVerdictSaveSlide({
        slideIndex: 3,
        totalSlides,
        seoKicker: 'SAVE THIS BUYING VERDICT',
        headline: `Should You Buy ${p.short}?`,
        buyATitle: 'YES — BUY THIS MODEL IF...',
        buyAPoints: [
          `Your budget is around ${fmtKsh(p.price)} and you want verified hardware`,
          isExUk(p) ? 'You want maximum spec value and prefer testing live at our counter' : 'You want a brand-new sealed box with serial verification',
          isTradeInEligible(p) ? 'You want to offset the price with an iPhone or Samsung Trade-In' : 'You want fast Nairobi CBD pickup or countrywide delivery',
        ],
        buyBTitle: 'SKIP IT & ASK US FOR ALTERNATIVES IF...',
        buyBPoints: [
          'You want a lower price tier — we stock options from KSh 10K upward',
          isExUk(p) ? 'You strictly prefer a sealed box over Ex-UK value' : 'You want an Ex-UK flagship at a lower cash price',
          'You want to compare 2–3 models side-by-side at Suite 1038 first',
        ],
        saveBanner: 'BOOKMARK THIS POST BEFORE BUYING IN NAIROBI',
        themeName,
        outPath: path.join(tmpDir, `${item.id}-4.jpg`),
      }),
      await renderCounterCtaSlide({
        slideIndex: 4,
        totalSlides,
        seoKicker: 'ZENTECH ELECTRONICS • BAZAAR PLAZA SUITE 1038',
        headline: 'Check Everything Before Paying',
        counterChecks: buildCounterChecks([p]),
        commentPrompt: 'WORTH IT OR SKIP? COMMENT BELOW',
        themeName,
        outPath: path.join(tmpDir, `${item.id}-5.jpg`),
      })
    );

    caption = [
      `${p.short} price in Kenya: ${fmtKsh(p.price)}.`,
      `Swipe the 5-slide breakdown — worth it or skip? Comment below.`,
      `Bazaar Plaza, Moi Ave, 10th Flr Suite 1038 · Link in bio · WhatsApp +254 739 238 917`,
      `#NairobiTech #KenyaTech #MoiAvenue #ZentechKenya #ElectronicsKenya`,
    ].join('\n');
  }

  assertFactualCopy({ title: photoTitle, caption, anyExUk });
  return { ok: true, slides, photoTitle, caption };
}

async function main() {
  if (!IGNORE_PAUSE && fs.existsSync(PAUSE_PATH)) {
    console.log('=== TIKTOK ENGINE PAUSED (PAUSE_TIKTOK detected) — 0 posts sent ===');
    return;
  }
  if (!fs.existsSync(SCHEDULE_PATH)) {
    throw new Error(`Missing schedule: ${SCHEDULE_PATH}`);
  }

  const schedule = JSON.parse(fs.readFileSync(SCHEDULE_PATH, 'utf8'));
  const state = loadState();
  const now = new Date();
  const todayEat = getEatDateStr(now);

  let activeSlot = null;
  if (forceSlotArg) {
    activeSlot = SLOTS.find((s) => s.slot === forceSlotArg) || SLOTS[0];
  } else if (IGNORE_SCHEDULE) {
    activeSlot = SLOTS[0];
  } else {
    activeSlot = detectCurrentSlot(now);
  }

  if (!activeSlot) {
    console.log(`No active TikTok slot for UTC ${now.toISOString().slice(11, 16)} — skipping.`);
    return;
  }

  const slotKey = `${todayEat}_${activeSlot.slot}`;
  if (!FORCE && state.publishedSlots?.[slotKey]) {
    console.log(`Slot ${slotKey} already published (${state.publishedSlots[slotKey]}) — skipping.`);
    return;
  }

  const used = new Set(state.publishedIds || []);
  let candidates = [];
  if (forceIdArg) {
    const exact = schedule.items.find((x) => x.id === forceIdArg);
    if (!exact) throw new Error(`No TikTok carousel found with id=${forceIdArg}`);
    candidates = [exact];
  } else {
    candidates = schedule.items.filter((x) => !used.has(x.id));
  }

  if (!candidates.length) {
    console.log('All 60 TikTok Month-1 carousels published! Time to generate Month-2.');
    return;
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zentech-tt-'));
  let selected = null;
  let built = null;

  for (const cand of candidates.slice(0, 8)) {
    const res = await buildCarousel(cand, tmpDir);
    if (res.ok) {
      selected = cand;
      built = res;
      break;
    }
    console.warn(`Skipping ${cand.id} (${cand.format}): ${res.reason}`);
  }

  if (!selected || !built) {
    throw new Error('Could not build any live-verified TikTok carousel from next 8 candidates.');
  }

  console.log(`=== ZENTECH TIKTOK PHOTO MODE (${LIVE ? 'LIVE' : 'DRY-RUN'}) ===`);
  console.log(`Date (EAT): ${todayEat} | Slot: ${activeSlot.slot} (${activeSlot.eat}) | ID: ${selected.id} | Format: ${selected.format} | Theme: ${selected.theme} | Slides: ${built.slides.length}`);
  console.log(`Photo Title (${built.photoTitle.length}/90): ${built.photoTitle}`);
  console.log(`Caption (${built.caption.length} chars):\n${built.caption}`);

  if (!LIVE) {
    console.log('DRY-RUN OK — rendered slides in:', tmpDir);
    return;
  }

  const cdnUrls = await uploadImagesToShopifyCdn(built.slides, `zentech-${selected.id}`);
  const pub = await publishToBufferChannel(
    {
      channel: 'tiktok',
      text: built.caption,
      imageUrls: cdnUrls,
      schedulingType: 'automatic',
      tiktokMeta: {
        title: built.photoTitle,
        isAiGenerated: false,
      },
      refCode: selected.id.toUpperCase(),
      trendAngle: selected.format.toUpperCase(),
      format: `TIKTOK_${selected.format.toUpperCase()}_${built.slides.length}SLIDES`,
    },
    { dryRun: false }
  );

  if (!pub.ok) {
    throw new Error(`TikTok Buffer publish failed for ${selected.id}: ${pub.error}`);
  }

  state.publishedIds = [...new Set([...(state.publishedIds || []), selected.id])];
  state.publishedSlots = { ...(state.publishedSlots || {}), [slotKey]: selected.id };
  state.history = state.history || [];
  state.history.push({
    id: selected.id,
    format: selected.format,
    theme: selected.theme,
    slides: built.slides.length,
    slotKey,
    bufferId: pub.entry?.id,
    externalLink: pub.entry?.externalLink || null,
    publishedAt: new Date().toISOString(),
  });
  saveState(state);
  console.log(`SUCCESS (LIVE): Buffer ID=${pub.entry?.id} | ${state.publishedIds.length}/${schedule.items.length} published.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
