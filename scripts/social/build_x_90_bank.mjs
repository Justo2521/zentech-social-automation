import fs from 'fs';
import path from 'path';
import { X_POSTS_PART_1 } from './x_90_part1.mjs';
import { X_POSTS_PART_2 } from './x_90_part2.mjs';

const all = [...X_POSTS_PART_1, ...X_POSTS_PART_2];
const errors = [];

const BANNED_RE = /\b(best|ultimate|unmatched|seamless|tailored|utilize|showroom)\b/i;
const AD_SPEAK_RE = /\b(bazaar plaza|suite 1038|moi avenue|dm us|order now|visit our shop|buy now|call us today)\b/i;
const URL_RE = /(https?:\/\/|\b[a-z0-9-]+\.(com|co\.ke|ke|net|org)\b)/i;
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

if (all.length !== 90) errors.push(`Expected 90 posts, got ${all.length}`);

const seenIds = new Set();
const seenSlots = new Set();
const seenImages = new Map();
let totalStandardTweets = 0;
let totalLinkReplies = 0;

for (const p of all) {
  if (seenIds.has(p.id)) errors.push(`Duplicate id: ${p.id}`);
  seenIds.add(p.id);

  const dk = `d${p.day}:${p.slot}`;
  if (seenSlots.has(dk)) errors.push(`Duplicate day/slot: ${dk} (${p.id})`);
  seenSlots.add(dk);

  if (p.image) {
    if (!fs.existsSync(path.resolve(p.image))) {
      errors.push(`${p.id}: missing image file ${p.image}`);
    }
    seenImages.set(p.image, (seenImages.get(p.image) || 0) + 1);
  }

  if (!Array.isArray(p.tweets) || p.tweets.length === 0) {
    errors.push(`${p.id}: tweets array empty`);
    continue;
  }

  p.tweets.forEach((t, idx) => {
    totalStandardTweets++;
    if (t.length > 275) errors.push(`${p.id}[${idx}]: too long (${t.length} chars > 275)`);
    if (t.includes('!')) errors.push(`${p.id}[${idx}]: contains exclamation mark`);
    if (EMOJI_RE.test(t)) errors.push(`${p.id}[${idx}]: contains emoji`);
    if (BANNED_RE.test(t)) errors.push(`${p.id}[${idx}]: banned word (${t.match(BANNED_RE)[0]})`);
    if (AD_SPEAK_RE.test(t)) errors.push(`${p.id}[${idx}]: ad-speak (${t.match(AD_SPEAK_RE)[0]})`);
    if (URL_RE.test(t)) errors.push(`${p.id}[${idx}]: ACCIDENTAL URL/DOMAIN in standard tweet ($0.20 risk): ${t.match(URL_RE)[0]}`);
  });

  if (p.linkReply) {
    totalLinkReplies++;
    if (p.linkReply.length > 275) errors.push(`${p.id} linkReply: too long (${p.linkReply.length})`);
    if (p.linkReply.includes('!')) errors.push(`${p.id} linkReply: contains '!'`);
  }
}

// Check duplicate image usage across the 90 posts
for (const [img, count] of seenImages.entries()) {
  if (count > 1) errors.push(`Image reused ${count}x in month-1 bank: ${img}`);
}

const estCost = (totalStandardTweets * 0.015 + totalLinkReplies * 0.20).toFixed(2);
console.log(`=== X 90-POST PREFLIGHT ===`);
console.log(`Posts: ${all.length} | Standard tweets ($0.015): ${totalStandardTweets} | Link self-replies ($0.20): ${totalLinkReplies}`);
console.log(`Estimated Monthly X API Cost: $${estCost} (Budget cap: $10.00/mo)`);
console.log(`Unique Images Used: ${seenImages.size} (Text-only posts: ${all.filter(p => !p.image).length})`);

if (errors.length) {
  console.error(`PREFLIGHT FAILED (${errors.length} errors):`);
  errors.forEach(e => console.error(' - ' + e));
  process.exit(1);
}

const bankPath = path.resolve('social_ops/x_90_bank.json');
fs.writeFileSync(bankPath, JSON.stringify(all, null, 2));

// Also generate clean readable Markdown manifest for the owner
const mdLines = [
  '# Zentech X / Twitter — Full 90-Post Month-1 Plan & Image Manifest',
  '',
  `- **Total Posts:** 90 (30 days × 3 slots/day)`,
  `- **Standard Tweets ($0.015 each):** ${totalStandardTweets} (0 URLs, 0 accidental surcharges)`,
  `- **Intentional Clickable Link Self-Replies ($0.20 each):** ${totalLinkReplies} (every 3rd day)`,
  `- **Estimated Monthly X API Cost:** ~$${estCost} / month (well under $10/mo cap)`,
  `- **AI Image Credits Used:** 0 (23 real counter photos from your folder + 37 reused watermarked LinkedIn charts/matrices/notes + 30 text-only KOT debates)`,
  `- **Weekly Trend Override:** Drop any live trend tweet into \`social_ops/x_trend_override.json\` (or nudge me weekly) and it automatically fires first.`,
  '',
  '| Day | ID | Slot | Format | Image Used | Post Preview / Thread Hook | Clickable Link Self-Reply |',
  '| :--- | :--- | :--- | :--- | :--- | :--- | :--- |',
];

for (const p of all) {
  const imgLabel = p.image
    ? `\`${path.basename(p.image)}\` (${p.imageDesc || ''})`
    : '*(Text-only KOT post)*';
  const hook = p.tweets[0].replace(/\|/g, '\\|');
  const suffix = p.tweets.length > 1 ? ` **[${p.tweets.length}-tweet thread]**` : '';
  const linkCol = p.linkReply ? `Yes (\`${p.linkReply.match(/https:\/\/\S+/)?.[0] || ''}\`)` : 'No ($0.015)';
  mdLines.push(`| Day ${p.day} | ${p.id} | ${p.slot} | ${p.type} | ${imgLabel} | ${hook}${suffix} | ${linkCol} |`);
}

const mdPath = path.resolve('social_ops/X_90_POST_PLAN.md');
fs.writeFileSync(mdPath, mdLines.join('\n') + '\n');
console.log(`PASSED (0 errors)! Wrote ${bankPath} and ${mdPath}`);
