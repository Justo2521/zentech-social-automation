// Build + Preflight Validator for Zentech Facebook 60-Post Bank
// Enforces: 60 posts, ZERO URLs in main caption, 100% auto First Comment with clickable URL,
// every local image exists, zero banned words/emojis/exclamation marks, zero >=9-word duplicates.

import fs from 'fs';
import path from 'path';
import { FACEBOOK_PART_1 } from './facebook_60_part1.mjs';
import { FACEBOOK_PART_2 } from './facebook_60_part2.mjs';

const ALL = [...FACEBOOK_PART_1, ...FACEBOOK_PART_2];

const BANNED_RE = /\b(ultimate|unmatched|seamless|tailored|utilize|showroom)\b/i;
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const URL_RE = /https?:\/\/|zentechelectronics\.com/i;

const errors = [];
const formatCounts = {};
const phraseMap = new Map();

function extract9Grams(text) {
  const words = text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  const out = [];
  for (let i = 0; i <= words.length - 9; i++) {
    out.push(words.slice(i, i + 9).join(' '));
  }
  return out;
}

if (ALL.length !== 60) {
  errors.push(`Expected 60 posts, got ${ALL.length}`);
}

const seenIds = new Set();
for (const p of ALL) {
  if (seenIds.has(p.id)) errors.push(`Duplicate id: ${p.id}`);
  seenIds.add(p.id);
  formatCounts[p.format] = (formatCounts[p.format] || 0) + 1;

  const cap = p.caption || '';
  if (!cap.trim()) errors.push(`${p.id}: empty caption`);
  if (URL_RE.test(cap)) errors.push(`${p.id}: URL found in main caption (must be in firstComment only!)`);
  if (BANNED_RE.test(cap)) errors.push(`${p.id}: banned word in caption (${cap.match(BANNED_RE)?.[0]})`);
  if (EMOJI_RE.test(cap)) errors.push(`${p.id}: emoji in caption`);
  if (cap.includes('!')) errors.push(`${p.id}: exclamation mark in caption`);

  const fc = p.firstComment || '';
  if (!fc.includes('https://zentechelectronics.com')) {
    errors.push(`${p.id}: firstComment missing clickable zentechelectronics.com URL`);
  }
  if (BANNED_RE.test(fc) || EMOJI_RE.test(fc) || fc.includes('!')) {
    errors.push(`${p.id}: hygiene violation in firstComment`);
  }

  for (const img of (p.imagePaths || [])) {
    if (!fs.existsSync(path.resolve(img))) {
      errors.push(`${p.id}: missing image file ${img}`);
    }
  }
  if (p.format === 'MULTI_PHOTO' && (p.imagePaths || []).length < 2) {
    errors.push(`${p.id}: MULTI_PHOTO needs >= 2 images`);
  }

  // Check duplicate >=9-word phrases across captions
  const seenInPost = new Set();
  for (const g of extract9Grams(cap)) {
    if (seenInPost.has(g)) continue;
    seenInPost.add(g);
    if (phraseMap.has(g)) {
      errors.push(`Duplicate 9-gram between ${phraseMap.get(g)} and ${p.id}: "${g}"`);
    } else {
      phraseMap.set(g, p.id);
    }
  }
}

console.log('=== FACEBOOK 60-POST PREFLIGHT ===');
console.log('Total posts:', ALL.length);
console.log('Formats:', JSON.stringify(formatCounts));
console.log('Errors:', errors.length);
if (errors.length) {
  for (const e of errors.slice(0, 25)) console.log('  ERR:', e);
  process.exit(1);
}

const bankOut = {
  generatedAt: new Date().toISOString(),
  platform: 'facebook',
  pageName: 'Zentech Electronics Kenya',
  totalPosts: ALL.length,
  formatCounts,
  posts: ALL,
};
fs.writeFileSync('social_ops/facebook_60_bank.json', JSON.stringify(bankOut, null, 2));

const md = [
  '# Zentech Electronics Kenya — Facebook 60-Post Month-1 Plan',
  '',
  `- **Total Posts:** ${ALL.length} (2×/day, 30 days)`,
  `- **Format Split:** ${Object.entries(formatCounts).map(([k, v]) => `${k}: ${v}`).join(' | ')}`,
  '- **Algorithm Rules:** 0 URLs in main caption (100% auto First Comment), 0 banned words, 0 emojis, 0 `!`, 0 duplicate 9-word phrases.',
  '',
  '| ID | Format | Topic | Photos | First Comment URL |',
  '| :--- | :--- | :--- | :--- | :--- |',
  ...ALL.map(p => {
    const url = (p.firstComment.match(/https:\/\/\S+/) || [''])[0];
    const imgs = (p.imagePaths || []).length ? p.imagePaths.map(i => path.basename(i)).join(', ') : 'text-only';
    return `| ${p.id} | ${p.format} | ${p.topic} | ${imgs} | ${url} |`;
  }),
  '',
].join('\n');
fs.writeFileSync('social_ops/FACEBOOK_60_POST_PLAN.md', md);

console.log('Wrote social_ops/facebook_60_bank.json and social_ops/FACEBOOK_60_POST_PLAN.md');
