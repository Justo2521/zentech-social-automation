import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { LINKEDIN_PART_1 } from './linkedin_60_part1.mjs';
import { LINKEDIN_PART_2 } from './linkedin_60_part2.mjs';
import { renderStatBarChart, renderEditorialFrameworkCard } from './asset_factory.mjs';

const OUT_DIR = path.resolve('social_ops/linkedin_60_media');
fs.mkdirSync(OUT_DIR, { recursive: true });

const ALL_60 = [...LINKEDIN_PART_1, ...LINKEDIN_PART_2];

// Validate copy hygiene across all 60 posts
const BANNED = /\b(best|ultimate|unmatched|seamless|tailored|utilize|elevate|game-changer|delve|revolutionary|cutting-edge|showroom)\b/i;
let hygieneErrors = 0;
for (const p of ALL_60) {
  const m = p.body.match(BANNED);
  if (m) {
    console.error(`HYGIENE FAIL [${p.id}]: banned word "${m[0]}"`);
    hygieneErrors++;
  }
  if (p.body.includes('!')) {
    console.error(`HYGIENE FAIL [${p.id}]: exclamation mark found`);
    hygieneErrors++;
  }
  if (/https?:\/\//i.test(p.body)) {
    console.error(`HYGIENE FAIL [${p.id}]: raw URL in main body (must be firstComment only)`);
    hygieneErrors++;
  }
}
if (hygieneErrors > 0) {
  console.error(`Total hygiene errors: ${hygieneErrors}`);
  process.exit(1);
}
console.log(`Copy hygiene passed on all ${ALL_60.length} posts (0 banned words, 0 !, 0 body URLs).`);

// Render Posts #11–#30 (stat charts) & #31–#45 (editorial matrices), and copy #01–#10
let rendered = 0;
for (const p of ALL_60) {
  const num = p.id.replace('li-', '');
  if (p.visualType === 'scrappy_existing') {
    const dest = path.join(OUT_DIR, `post_${num}_scrappy.png`);
    if (fs.existsSync(p.localFile)) {
      fs.copyFileSync(p.localFile, dest);
      rendered++;
    } else {
      console.warn(`MISSING existing file for ${p.id}: ${p.localFile}`);
    }
  } else if (p.visualType === 'stat_chart') {
    const dest = path.join(OUT_DIR, `post_${num}_stat.png`);
    await renderStatBarChart(p.chartSpec, dest);
    rendered++;
  } else if (p.visualType === 'editorial_matrix') {
    const dest = path.join(OUT_DIR, `post_${num}_matrix.png`);
    await renderEditorialFrameworkCard(p.matrixSpec, dest);
    rendered++;
  }
}
console.log(`Rendered/staged ${rendered} of 45 programmatic/existing visuals into ${OUT_DIR}`);
