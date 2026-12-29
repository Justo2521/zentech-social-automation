import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { renderSpotlightStory, renderCloserStory } from './ig_story_renderer.mjs';

function findFfmpeg() {
  const candidates = [
    'ffmpeg',
    path.resolve('social_ops/bin/ffmpeg.exe'),
    'C:\\ffmpeg\\bin\\ffmpeg.exe',
  ];
  for (const c of candidates) {
    try {
      execFileSync(c, ['-version'], { stdio: 'ignore' });
      return c;
    } catch {}
  }
  return 'ffmpeg';
}

/**
 * Render a snappy 9-second 1080x1920 30fps Fast-Cut Real-Photo Reel (.mp4)
 * Frame 1 (1.8s): Hook Cover
 * Frames 2-4 (1.8s each): 3 live-Shopify product spotlight frames
 * Frame 5 (1.8s): High-contrast CTA closer
 * Plus clean subtle royalty-free ambient synth pulse audio track (zero copyright risk).
 */
export async function renderFastCutReel({ badge, hookHeadline, hookSubline, products = [], ctaHeadline, ctaSubline, outMp4Path, workDir }) {
  fs.mkdirSync(workDir, { recursive: true });
  const frames = [];

  // Frame 1: Hook Cover
  const f1 = path.join(workDir, 'frame-01.jpg');
  await renderCloserStory({
    badge: badge || 'NAIROBI TECH GUIDE',
    headline: hookHeadline,
    subline: hookSubline,
    lines: [
      { label: 'LIVE SHOPIFY PRICES', value: 'Verified today at Zentech Electronics Kenya' },
      { label: 'WATCH ALL 3 PICKS', value: 'Save this Reel before visiting Nairobi CBD' },
    ],
    outPath: f1,
  });
  frames.push(f1);

  // Frames 2-4: 3 Live Shopify Products
  for (let i = 0; i < Math.min(3, products.length); i++) {
    const p = products[i];
    const fp = path.join(workDir, `frame-0${i + 2}.jpg`);
    const note = p.isExUk
      ? 'Ex-UK: inspect & test live at our Moi Avenue counter.'
      : p.isPhone
        ? 'Cash, M-Pesa, Card & eligible Lipa Pole Pole.'
        : 'Cash, M-Pesa, or Card — Nairobi pickup & courier.';
    await renderSpotlightStory({
      badge: `PICK #${i + 1} OF ${Math.min(3, products.length)}`,
      title: p.shortTitle.toUpperCase(),
      priceLabel: p.priceLabel,
      note,
      ctaText: 'SAVE THIS REEL FOR YOUR NEXT UPGRADE',
      imageUrl: p.imageUrl,
      outPath: fp,
    });
    frames.push(fp);
  }

  // Frame 5: CTA Closer
  const fLast = path.join(workDir, `frame-0${frames.length + 1}.jpg`);
  await renderCloserStory({
    badge: 'VISIT OR WHATSAPP TODAY',
    headline: ctaHeadline || 'WHICH PICK WINS FOR YOU?',
    subline: ctaSubline || 'Drop your favorite in the comments or DM us for live stock.',
    lines: [
      { label: 'VISIT OUR SHOP', value: 'The Bazaar Plaza, Moi Ave, 10th Flr, Suite 1038' },
      { label: 'WHATSAPP / CALL', value: '+254 739 238 917' },
      { label: 'LIVE STOCK & PRICES', value: 'Tap Link in Bio (@zentechelectronics_kenya)' },
    ],
    outPath: fLast,
  });
  frames.push(fLast);

  const ffmpeg = findFfmpeg();
  const durPerFrame = 1.8;
  const totalDur = (frames.length * durPerFrame).toFixed(1);

  // Build ffmpeg inputs: each frame looped with gentle zoompan + clean ambient audio bed
  const args = [];
  const filterParts = [];
  for (let i = 0; i < frames.length; i++) {
    args.push('-loop', '1', '-t', String(durPerFrame), '-i', frames[i]);
    // Gentle 4% smooth zoom-in per 1.8s cut (54 frames @ 30fps)
    filterParts.push(
      `[${i}:v]scale=1080:1920,zoompan=z='min(zoom+0.0008,1.05)':d=54:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1080x1920:fps=30,setsar=1[v${i}]`
    );
  }

  const concatInputs = frames.map((_, i) => `[v${i}]`).join('');
  filterParts.push(`${concatInputs}concat=n=${frames.length}:v=1:a=0[vout]`);

  // Clean, subtle warm ambient chord audio bed (royalty-free, zero silence penalty)
  args.push(
    '-f', 'lavfi',
    '-t', totalDur,
    '-i', 'aevalsrc=0.06*sin(2*PI*220*t)+0.04*sin(2*PI*277.18*t)+0.04*sin(2*PI*329.63*t):s=48000'
  );

  args.push(
    '-filter_complex', filterParts.join(';'),
    '-map', '[vout]',
    '-map', `${frames.length}:a`,
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-profile:v', 'high',
    '-r', '30',
    '-crf', '22',
    '-c:a', 'aac',
    '-b:a', '128k',
    '-ar', '48000',
    '-movflags', '+faststart',
    '-shortest',
    '-y',
    outMp4Path
  );

  fs.mkdirSync(path.dirname(outMp4Path), { recursive: true });
  execFileSync(ffmpeg, args, { stdio: 'pipe' });
  return outMp4Path;
}
