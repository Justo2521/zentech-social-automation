import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { shopify } from '../apple_shared.mjs';
import { createGBPPost } from '../gbp_client.mjs';

const BANK_PATH = path.resolve('social_ops/gbp_30_bank.json');
const STATE_PATH = path.resolve('social_ops/state/gbp_state.json');
const PAUSE_PATH = path.resolve('social_ops/state/PAUSE_GBP');
const ONLINE_STORE_PUB = 'gid://shopify/Publication/263014285611';

const LIVE = process.argv.includes('--live');
const FORCE = process.argv.includes('--force');
const IGNORE_PAUSE = process.argv.includes('--ignore-pause');
const forceIdArg = (process.argv.find((a) => a.startsWith('--id=')) || '').split('=')[1];

const BANNED_RE = /\b(best|ultimate|unmatched|seamless|tailored|utilize|showroom)\b/i;
const PHONE_RE = /(?:\+254|07\d{2}|01\d{2})[\s-]?\d{3}[\s-]?\d{3}/;

function getEatDateStr(now = new Date()) {
  return new Date(now.getTime() + 3 * 3600 * 1000).toISOString().slice(0, 10);
}

function fmtKsh(n) {
  return `KSh ${Math.round(Number(n)).toLocaleString('en-KE')}`;
}

function loadState() {
  if (fs.existsSync(STATE_PATH)) return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
  return { publishedIds: [], publishedDates: {}, history: [] };
}

function saveState(state) {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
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

async function fetchLiveProduct(handle) {
  const res = await shopify.throttledGraphql(
    `query($h: String!, $pub: ID!) {
      productByHandle(handle: $h) {
        handle title status tags descriptionHtml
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
  const isLpp = (p.tags || []).some((t) => /lipa[-\s]?pole[-\s]?pole|lipa[-\s]?mdogo/i.test(t)) || /zt-lpp/i.test(p.descriptionHtml || '');
  return {
    handle: p.handle,
    title: p.title,
    price: Math.round(Number(v.price)),
    variantTitle: v.title,
    imageUrl: p.featuredImage.url,
    isLpp,
    lppRows: parseLppTable(p.descriptionHtml || ''),
  };
}

function buildLivePriceLine(live) {
  const base = `Live Nairobi Cash Price: ${fmtKsh(live.price)}${live.variantTitle && live.variantTitle !== 'Default Title' ? ` (${live.variantTitle})` : ''}.`;
  if (live.lppRows.length > 0) {
    const first = live.lppRows[0];
    return `${base} Lipa Pole Pole upfront starts at ${first.pct} Deposit (${first.deposit} / Total Today ${first.today}).`;
  }
  if (live.isLpp) {
    return `${base} Lipa Pole Pole available — ask our desk for today's upfront deposit options.`;
  }
  return `${base} Cash, M-Pesa, and card accepted.`;
}

async function main() {
  if (!IGNORE_PAUSE && fs.existsSync(PAUSE_PATH)) {
    console.log('=== GBP ENGINE PAUSED (PAUSE_GBP detected) — 0 posts sent ===');
    return;
  }
  if (!fs.existsSync(BANK_PATH)) {
    throw new Error(`Missing GBP bank: ${BANK_PATH}`);
  }

  const bank = JSON.parse(fs.readFileSync(BANK_PATH, 'utf8'));
  const state = loadState();
  const todayEat = getEatDateStr();

  if (!FORCE && state.publishedDates?.[todayEat]) {
    console.log(`GBP already posted today (${todayEat}: ${state.publishedDates[todayEat]}) — skipping.`);
    return;
  }

  const used = new Set(state.publishedIds || []);
  const candidates = forceIdArg
    ? bank.items.filter((x) => x.id === forceIdArg)
    : bank.items.filter((x) => !used.has(x.id));

  if (!candidates.length) {
    console.log('All 30 GBP Month-1 posts published! Time to refresh Month-2.');
    return;
  }

  let selected = null;
  let live = null;
  for (const cand of candidates.slice(0, 6)) {
    const p = await fetchLiveProduct(cand.handle);
    if (p) {
      selected = cand;
      live = p;
      break;
    }
    console.warn(`Skipping ${cand.id} (${cand.handle}): inactive or out of stock`);
  }

  if (!selected || !live) {
    throw new Error('No live in-stock product found in next 6 GBP candidates.');
  }

  const priceLine = buildLivePriceLine(live);
  let summary = selected.body.replace('{{LIVE_PRICE_LINE}}', priceLine);
  if (summary.length > 1490) {
    summary = summary.slice(0, 1487).trimEnd() + '...';
  }

  if (BANNED_RE.test(summary)) throw new Error(`Banned word blocked in ${selected.id}`);
  if (PHONE_RE.test(summary)) throw new Error(`Phone number blocked in GBP post ${selected.id}`);
  if (selected.exUk && /\bunbox/i.test(summary)) throw new Error(`"unbox" blocked on Ex-UK GBP post ${selected.id}`);

  const ctaUrl = `https://zentechelectronics.com/products/${live.handle}?utm_source=gbp&utm_medium=organic&utm_campaign=gbp_${selected.id}`;
  const postPayload = {
    languageCode: 'en',
    summary,
    topicType: 'STANDARD',
    callToAction: {
      actionType: 'SHOP',
      url: ctaUrl,
    },
    media: [
      {
        mediaFormat: 'PHOTO',
        sourceUrl: live.imageUrl,
      },
    ],
  };

  console.log(`=== ZENTECH GBP DAILY PUBLISHER (${LIVE ? 'LIVE' : 'DRY-RUN'}) ===`);
  console.log(`Date (EAT): ${todayEat} | ID: ${selected.id} | Cat: ${selected.cat} | Length: ${summary.length}/1500 chars`);
  console.log(`CTA URL: ${ctaUrl}`);
  console.log(`Image: ${live.imageUrl}`);
  console.log(`Preview:\n${summary}\n`);

  if (!LIVE) {
    console.log('DRY-RUN OK — 0 live posts sent.');
    return;
  }

  const created = await createGBPPost(postPayload);
  console.log('GBP POST CREATED:', created?.name || JSON.stringify(created));

  state.publishedIds = [...new Set([...(state.publishedIds || []), selected.id])];
  state.publishedDates = { ...(state.publishedDates || {}), [todayEat]: selected.id };
  state.history = state.history || [];
  state.history.push({
    id: selected.id,
    handle: live.handle,
    price: live.price,
    ctaUrl,
    postName: created?.name || null,
    publishedAt: new Date().toISOString(),
  });
  saveState(state);
  console.log(`Updated ${STATE_PATH} (${state.publishedIds.length}/${bank.items.length} published).`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
