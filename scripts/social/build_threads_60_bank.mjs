import fs from 'fs';
import path from 'path';
import { THREADS_PART_1 } from './threads_60_part1.mjs';
import { THREADS_PART_2 } from './threads_60_part2.mjs';

const OUT_BANK = path.resolve('social_ops/threads_60_bank.json');
const OUT_PLAN = path.resolve('social_ops/THREADS_60_POST_PLAN.md');

const BANNED_WORDS = ['ultimate', 'unmatched', 'seamless', 'tailored', 'utilize', 'showroom'];
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

function normalizeSentence(s) {
  return s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function validate(bank) {
  const errors = [];
  const seenIds = new Set();
  const seenSentences = new Map();
  let linkReplyCount = 0;

  for (const item of bank) {
    if (seenIds.has(item.id)) errors.push(`Duplicate id: ${item.id}`);
    seenIds.add(item.id);

    if (!Array.isArray(item.posts) || item.posts.length === 0) {
      errors.push(`${item.id}: missing posts array`);
      continue;
    }

    if (item.topicTag) {
      if (item.topicTag.length > 50) errors.push(`${item.id}: topicTag > 50 chars`);
      if (/[.&#\r\n]/.test(item.topicTag)) errors.push(`${item.id}: invalid chars in topicTag "${item.topicTag}"`);
    }

    if (item.format === 'poll') {
      if (!Array.isArray(item.pollOptions) || item.pollOptions.length < 2 || item.pollOptions.length > 4) {
        errors.push(`${item.id}: poll must have 2-4 options`);
      } else {
        for (const opt of item.pollOptions) {
          if (opt.length > 25) errors.push(`${item.id}: poll option "${opt}" exceeds 25 chars (${opt.length})`);
        }
      }
      if (item.localImages?.length) errors.push(`${item.id}: poll cannot have images`);
    }

    if (item.format === 'carousel') {
      if (!Array.isArray(item.localImages) || item.localImages.length < 2) {
        errors.push(`${item.id}: carousel requires >= 2 localImages`);
      }
    }

    if (item.localImages) {
      for (const rel of item.localImages) {
        if (!fs.existsSync(path.resolve(rel))) {
          errors.push(`${item.id}: missing image file ${rel}`);
        }
      }
    }

    if (item.linkReply) {
      linkReplyCount++;
      if (item.linkReply.length > 495) errors.push(`${item.id}: linkReply > 495 chars`);
    }

    for (let i = 0; i < item.posts.length; i++) {
      const txt = item.posts[i];
      if (txt.length > 495) errors.push(`${item.id} post[${i}]: exceeds 495 chars (${txt.length})`);
      if (txt.includes('!')) errors.push(`${item.id} post[${i}]: contains exclamation mark`);
      if (EMOJI_RE.test(txt)) errors.push(`${item.id} post[${i}]: contains emoji`);
      for (const bw of BANNED_WORDS) {
        if (new RegExp(`\\b${bw}\\b`, 'i').test(txt)) {
          errors.push(`${item.id} post[${i}]: contains banned word "${bw}"`);
        }
      }
      const sentences = txt.split(/[\n.?!]+/).map(normalizeSentence).filter(s => s.split(' ').length >= 9);
      for (const s of sentences) {
        if (seenSentences.has(s) && seenSentences.get(s) !== item.id) {
          errors.push(`${item.id}: duplicate >=9-word sentence with ${seenSentences.get(s)}: "${s}"`);
        }
        seenSentences.set(s, item.id);
      }
    }
  }

  return { errors, linkReplyCount };
}

const bank = [...THREADS_PART_1, ...THREADS_PART_2];
const { errors, linkReplyCount } = validate(bank);

if (errors.length) {
  console.error('PREFLIGHT FAILED:');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}

fs.mkdirSync(path.dirname(OUT_BANK), { recursive: true });
fs.writeFileSync(OUT_BANK, JSON.stringify(bank, null, 2));

const counts = bank.reduce((acc, p) => {
  acc[p.format] = (acc[p.format] || 0) + 1;
  return acc;
}, {});

let md = `# Zentech Threads Month-1 Content Plan (60 Posts)\n\n`;
md += `- **Total posts:** ${bank.length} (2/day for 30 days)\n`;
md += `- **Format mix:** ${Object.entries(counts).map(([k, v]) => `${k}=${v}`).join(', ')}\n`;
md += `- **Link replies:** ${linkReplyCount} (${Math.round((linkReplyCount / bank.length) * 100)}% — 80% link-free main feed)\n`;
md += `- **AI image credits spent:** 0 (uses verified shop photos + existing charts)\n\n`;
md += `| ID | Format | Slot | Topic Tag | Media / Poll | Link Reply | Opening Line |\n`;
md += `| :--- | :--- | :--- | :--- | :--- | :--- | :--- |\n`;
for (const p of bank) {
  const mediaDesc = p.format === 'poll'
    ? `Poll (${p.pollOptions.length} opts)`
    : (p.localImages?.length ? `${p.localImages.length} img (${p.localImages.map(x => path.basename(x)).join(', ')})` : 'Text-only');
  const opener = p.posts[0].split('\n')[0].slice(0, 72).replace(/\|/g, '/');
  md += `| ${p.id} | ${p.format} | ${p.slotHint} | ${p.topicTag || '-'} | ${mediaDesc} | ${p.linkReply ? 'Yes' : 'No'} | ${opener} |\n`;
}
fs.writeFileSync(OUT_PLAN, md);

console.log(`SUCCESS: Built ${bank.length} Threads posts -> ${OUT_BANK}`);
console.log('Formats:', counts, '| Link replies:', linkReplyCount, '| Errors: 0');
