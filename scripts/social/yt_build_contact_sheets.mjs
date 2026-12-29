import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import sharp from 'sharp';

const dir = path.resolve('social_ops/yt_shorts_media');
const outDir = path.join(dir, '_frames');
fs.mkdirSync(outDir, { recursive: true });

const files = fs.readdirSync(dir).filter(f => f.endsWith('.mp4')).sort();
const rows = [];

for (const f of files) {
  const full = path.join(dir, f);
  const durStr = execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1', full
  ], { encoding: 'utf8' }).trim();
  const dur = parseFloat(durStr) || 10;
  const times = [0.1, 0.35, 0.65, 0.9].map(p => Math.max(0.1, +(dur * p).toFixed(2)));
  const frames = [];
  for (let i = 0; i < times.length; i++) {
    const out = path.join(outDir, `${f}_${i}.jpg`);
    execFileSync('ffmpeg', [
      '-y', '-ss', String(times[i]), '-i', full,
      '-frames:v', '1', '-vf', 'scale=240:-1', '-q:v', '4', out
    ], { stdio: 'ignore' });
    frames.push(out);
  }
  rows.push({ file: f, dur: `${dur.toFixed(1)}s`, frames });
}

async function makeSheet(subset, outPath) {
  const cellW = 240, cellH = 420, labelW = 230, pad = 10;
  const width = labelW + 4 * (cellW + pad) + pad;
  const height = subset.length * (cellH + pad) + pad;
  const composites = [];
  for (let r = 0; r < subset.length; r++) {
    const item = subset[r];
    const y = pad + r * (cellH + pad);
    const svg = Buffer.from(
      `<svg width="${labelW}" height="${cellH}">` +
      `<rect width="100%" height="100%" fill="#0f172a"/>` +
      `<text x="14" y="190" fill="#ffffff" font-size="22" font-family="Arial" font-weight="bold">${item.file}</text>` +
      `<text x="14" y="228" fill="#38bdf8" font-size="20" font-family="Arial">${item.dur}</text>` +
      `</svg>`
    );
    composites.push({ input: svg, left: pad, top: y });
    for (let c = 0; c < item.frames.length; c++) {
      const buf = await sharp(item.frames[c])
        .resize(cellW, cellH, { fit: 'contain', background: '#000000' })
        .jpeg({ quality: 82 })
        .toBuffer();
      composites.push({ input: buf, left: labelW + pad + c * (cellW + pad), top: y });
    }
  }
  await sharp({ create: { width, height, channels: 3, background: '#1e293b' } })
    .composite(composites)
    .jpeg({ quality: 84 })
    .toFile(outPath);
}

await makeSheet(rows.slice(0, 10), path.join(dir, '_sheet1.jpg'));
await makeSheet(rows.slice(10), path.join(dir, '_sheet2.jpg'));
fs.rmSync(outDir, { recursive: true, force: true });
console.log(`Created _sheet1.jpg (10) and _sheet2.jpg (${rows.slice(10).length})`);
