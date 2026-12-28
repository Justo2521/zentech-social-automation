import fs from 'fs';
import path from 'path';

const INBOX_VIDEOS = path.resolve('social_ops/inbox/videos');
const STATE_FILE = path.resolve('social_ops/state/catalog_state.json');

// Hard anti-hallucination, evergreen & compliance blocklist
const BANNED_CLAIMS = [
  /\b0\s*ms\b/i,
  /\b7\s*[–-]\s*8\s*charges\b/i,
  /\bbaseus\b/i,
  /\bno-official-page\b/i,
  /\bchatgpt\b/i,
  /\bshowroom\b/i,
  /\b(startup founder|saved ksh 36,000)\b/i,
  /\b202[4-9]\b/, // Evergreen rule: never stamp years (2025, 2026, etc.) on graphics or captions
];

export function buildWhatsappRefLink(productTitle, refCode) {
  const msg = `Hi Zentech, I saw the ${productTitle} [${refCode}] — is it available today?`;
  return `https://wa.me/254739238917?text=${encodeURIComponent(msg)}`;
}

export function buildUtmUrl(handle, platform, campaign) {
  return `https://zentechelectronics.com/products/${handle}?utm_source=${encodeURIComponent(platform)}&utm_medium=social&utm_campaign=${encodeURIComponent(campaign)}`;
}

// 7-day / 14-day Filming Guardrail (prevents silent drift to 100% graphics)
export function checkFilmingGuardrail() {
  if (!fs.existsSync(INBOX_VIDEOS)) return { status: 'OK', daysSinceLastClip: 0, pauseGraphicReels: false, nudge: null };
  const files = fs.readdirSync(INBOX_VIDEOS).filter(f => /\.(mp4|mov|m4v|webm)$/i.test(f));
  if (!files.length) {
    // Check marker file for first-run date so Day 1 doesn't trigger Day 14 pause
    const marker = path.resolve('social_ops/state/filming_tracker.json');
    let lastClipTs = Date.now();
    if (fs.existsSync(marker)) {
      lastClipTs = JSON.parse(fs.readFileSync(marker, 'utf8')).lastClipTs || Date.now();
    } else {
      fs.writeFileSync(marker, JSON.stringify({ lastClipTs: Date.now() }, null, 2));
    }
    const days = Math.floor((Date.now() - lastClipTs) / 86400e3);
    if (days >= 14) {
      return { status: 'PAUSE_GRAPHIC_REELS', daysSinceLastClip: days, pauseGraphicReels: true, nudge: `14+ days (${days}d) without a raw shop clip — graphic-only Reels/TikTok paused until 1 real clip is dropped in social_ops/inbox/videos/.` };
    }
    if (days >= 7) {
      return { status: 'NUDGE', daysSinceLastClip: days, pauseGraphicReels: false, nudge: `${days} days since last raw shop clip — drop one 20-sec hands-on clip in social_ops/inbox/videos/ this week.` };
    }
    return { status: 'OK', daysSinceLastClip: days, pauseGraphicReels: false, nudge: null };
  }
  const latestMtime = Math.max(...files.map(f => fs.statSync(path.join(INBOX_VIDEOS, f)).mtimeMs));
  fs.writeFileSync(path.resolve('social_ops/state/filming_tracker.json'), JSON.stringify({ lastClipTs: latestMtime }, null, 2));
  return { status: 'OK', daysSinceLastClip: 0, pauseGraphicReels: false, nudge: null, availableClips: files.length };
}

export function validatePostCandidate(candidate, catalogState = null) {
  const errors = [];
  const state = catalogState || (fs.existsSync(STATE_FILE) ? JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) : { products: {} });
  const liveProd = state.products?.[candidate.handle];

  // 1. Live Shopify existence & price lock
  if (!liveProd) {
    errors.push(`Handle "${candidate.handle}" not found in live catalog_state.json`);
  } else {
    if (Number(candidate.price) !== Number(liveProd.price)) {
      errors.push(`Price mismatch: candidate=${candidate.price} vs live Shopify=${liveProd.price}`);
    }
    if ((candidate.specs || []).length < 3) {
      errors.push(`Insufficient verified specs (${(candidate.specs || []).length} < 3)`);
    }
    if (!liveProd.imageUrl || /chatgpt|placeholder/i.test(liveProd.imageUrl)) {
      errors.push(`Invalid or AI-named product image: ${liveProd.imageUrl}`);
    }
  }

  // 2. Banned / fabricated claims check
  const fullText = `${candidate.title || ''} ${candidate.caption || ''} ${(candidate.specs || []).flat().join(' ')}`;
  for (const re of BANNED_CLAIMS) {
    if (re.test(fullText)) errors.push(`Blocked claim matched: ${re}`);
  }

  // 3. Unique REF code check
  if (!candidate.refCode || !/^[A-Z]{2,4}-[A-Z0-9-]+$/.test(candidate.refCode)) {
    errors.push(`Missing or invalid REF code: ${candidate.refCode}`);
  }

  // 4. AI audio disclosure lock
  if (candidate.aiAudio === true && candidate.aiLabelEnabled !== true) {
    errors.push('aiAudio=true requires aiLabelEnabled=true for 2026 IG/TikTok compliance');
  }

  // 5. Sealed-box shop policy lock: never promise pre-payment unsealing/testing on sealed new items
  if (!liveProd?.isExUkLaptop && /test (it )?at (our )?counter before (you )?pay/i.test(fullText)) {
    errors.push('Policy violation: sealed new items cannot be unsealed/tested before payment (only Ex-UK / non-sealed items can)');
  }

  // 6. v3.0 Copy hygiene: no visible (Ref: ...) or Ref: in captions
  if (/\(?\bRef:\s*[A-Z0-9-]+\)?/i.test(candidate.caption || '')) {
    errors.push('Copy hygiene violation: visible Ref: code found in caption (keep REF codes inside wa.me/UTM links only)');
  }

  // 7. v3.0 LPP strict rule: never invent weekly/monthly installment rows
  if (/\b(weekly|monthly)\s+(installment|payment|repayment)s?\b/i.test(candidate.caption || '')) {
    errors.push('LPP violation: never invent weekly/monthly installments (publish Deposit + Today from zt-lpp or "Lipa Pole Pole available — ask us.")');
  }

  // 8. v3.0 Platform link rules
  const plat = (candidate.platform || '').toLowerCase();
  const hasRawStoreUrl = /https?:\/\/zentechelectronics\.com/i.test(candidate.caption || '');
  if (['instagram', 'tiktok', 'youtube', 'linkedin', 'x_nolink'].includes(plat) && hasRawStoreUrl) {
    errors.push(`Platform link violation (${plat}): raw store URL not allowed in caption body`);
  }

  return { ok: errors.length === 0, errors };
}
