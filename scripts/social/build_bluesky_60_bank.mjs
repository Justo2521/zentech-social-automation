import fs from 'fs';
import path from 'path';
import { BLUESKY_PART_1 } from './bluesky_60_part1.mjs';
import { BLUESKY_PART_2 } from './bluesky_60_part2.mjs';

const BANK_OUT = path.resolve('social_ops/bluesky_60_bank.json');
const PLAN_OUT = path.resolve('social_ops/BLUESKY_60_POST_PLAN.md');

const BANNED_WORDS = /\b(ultimate|unmatched|seamless|tailored|utilize|showroom)\b/i;
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

function extractNineWordShingles(text) {
  const words = text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  const shingles = [];
  for (let i = 0; i <= words.length - 9; i++) {
    shingles.push(words.slice(i, i + 9).join(' '));
  }
  return shingles;
}

const all = [...BLUESKY_PART_1, ...BLUESKY_PART_2];
const errors = [];
const seenIds = new Set();
const seenShingles = new Map();
const formatCounts = {};

for (const item of all) {
  formatCounts[item.format] = (formatCounts[item.format] || 0) + 1;

  if (seenIds.has(item.id)) errors.push(`Duplicate ID: ${item.id}`);
  seenIds.add(item.id);

  if (!Array.isArray(item.posts) || item.posts.length === 0) {
    errors.push(`${item.id}: missing posts array`);
    continue;
  }

  item.posts.forEach((p, idx) => {
    const len = [...p].length; // grapheme-safe char count
    if (len > 300) errors.push(`${item.id} post ${idx + 1} exceeds 300 chars (${len})`);
    if (p.includes('!')) errors.push(`${item.id} post ${idx + 1} contains exclamation mark`);
    if (BANNED_WORDS.test(p)) errors.push(`${item.id} post ${idx + 1} contains banned word: ${p.match(BANNED_WORDS)[0]}`);
    if (EMOJI_RE.test(p)) errors.push(`${item.id} post ${idx + 1} contains emoji`);

    for (const sh of extractNineWordShingles(p)) {
      const prev = seenShingles.get(sh);
      if (prev && prev !== item.id) {
        errors.push(`Duplicate >=9-word phrase between ${prev} and ${item.id}: "${sh}"`);
      } else {
        seenShingles.set(sh, item.id);
      }
    }
  });

  // Verify local images exist AND every single alt text quotes Zentech
  if (Array.isArray(item.localImages)) {
    if (item.localImages.length > 4) errors.push(`${item.id}: more than 4 images`);
    item.localImages.forEach((img, idx) => {
      const abs = path.resolve(img.path);
      if (!fs.existsSync(abs)) errors.push(`${item.id} image ${idx + 1} missing: ${img.path}`);
      if (!img.alt || img.alt.trim().length < 40) {
        errors.push(`${item.id} image ${idx + 1} alt text too short`);
      } else if (!/zentech/i.test(img.alt)) {
        errors.push(`${item.id} image ${idx + 1} alt text MUST quote Zentech`);
      }
    });
  }

  // Verify linkCard thumbnail exists if provided
  if (item.linkCard) {
    if (!item.linkCard.uri || !item.linkCard.uri.startsWith('https://')) {
      errors.push(`${item.id}: invalid linkCard.uri`);
    }
    if (item.linkCard.thumbPath && !fs.existsSync(path.resolve(item.linkCard.thumbPath))) {
      errors.push(`${item.id}: missing linkCard.thumbPath ${item.linkCard.thumbPath}`);
    }
  }
}

if (all.length !== 60) errors.push(`Expected 60 posts, got ${all.length}`);

console.log(`=== BLUESKY 60-POST PREFLIGHT ===`);
console.log(`Total posts: ${all.length} | Formats:`, JSON.stringify(formatCounts));
console.log(`Errors: ${errors.length}`);
if (errors.length > 0) {
  errors.forEach(e => console.error('  ERROR:', e));
  process.exit(1);
}

fs.mkdirSync(path.dirname(BANK_OUT), { recursive: true });
fs.writeFileSync(BANK_OUT, JSON.stringify(all, null, 2));

const lines = [
  '# Zentech Bluesky Month-1 Pro Content Bank (60 Posts)',
  '',
  `- **Handle:** \`@zentechelectronics.bsky.social\``,
  `- **Cadence:** 2 posts/day (30 days) + Date-Pinned \`2027-01-01\` Happy New Year 2027 post`,
  `- **Audience:** Kenyan & East African engineers, founders, remote workers, creatives, corporate procurement`,
  `- **Alt Text Standard:** 100% of images carry descriptive alt text quoting **Zentech Electronics Kenya**`,
  `- **Format Mix:** ${Object.entries(formatCounts).map(([k, v]) => `${k}: ${v}`).join(' | ')}`,
  '',
  '| # | ID | Slot | Format | Pillar | Hook Preview | Media / Link Card |',
  '| :-: | :--- | :-: | :--- | :--- | :--- | :--- |',
];

all.forEach((item, i) => {
  const hook = item.posts[0].replace(/\|/g, '/').slice(0, 80);
  const media = item.localImages?.length
    ? `${item.localImages.length} img${item.linkCard ? ' + card' : ''}`
    : (item.linkCard ? 'Rich Link Card' : 'Text');
  lines.push(`| ${i + 1} | ${item.id} | ${item.slotHint} | ${item.format} | ${item.pillar} | ${hook}... | ${media} |`);
});

fs.writeFileSync(PLAN_OUT, lines.join('\n') + '\n');
console.log(`Saved ${BANK_OUT} and ${PLAN_OUT} cleanly.`);
