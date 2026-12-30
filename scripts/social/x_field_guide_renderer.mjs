import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const W = 1080;
const H = 1350;

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wrap(text, maxChars) {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length <= maxChars) cur = (cur + ' ' + w).trim();
    else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function renderLines(lines, x, y, lineH, attrs = '') {
  return lines
    .map((l, i) => `<text x="${x}" y="${y + i * lineH}" ${attrs}>${esc(l)}</text>`)
    .join('\n');
}

function pageFrame(pageNum, totalPages, headerRight, innerSvg) {
  return `
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${W}" height="${H}" fill="#F9F8F4"/>
  <!-- Top editorial rule -->
  <line x1="68" y1="74" x2="${W - 68}" y2="74" stroke="#111827" stroke-width="2.5"/>
  <text x="68" y="108" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700" letter-spacing="2.2" fill="#4B5563">ZENTECH FIELD GUIDE · NAIROBI BUYER MONOGRAPH</text>
  <text x="${W - 68}" y="108" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700" letter-spacing="1.5" fill="#111827">${esc(headerRight)}</text>
  <line x1="68" y1="126" x2="${W - 68}" y2="126" stroke="#D1D5DB" stroke-width="1"/>

  ${innerSvg}

  <!-- Footer -->
  <line x1="68" y1="${H - 84}" x2="${W - 68}" y2="${H - 84}" stroke="#D1D5DB" stroke-width="1"/>
  <text x="68" y="${H - 48}" font-family="Segoe UI, Arial, sans-serif" font-size="17" font-weight="600" letter-spacing="1.5" fill="#6B7280">ZENTECH ELECTRONICS KENYA · THE BAZAAR PLAZA, SUITE 1038</text>
  <text x="${W - 68}" y="${H - 48}" text-anchor="end" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700" fill="#111827">0${pageNum} / 0${totalPages}</text>
</svg>`;
}

export async function renderExUkIphoneFieldGuide(outDir) {
  fs.mkdirSync(outDir, { recursive: true });

  // PAGE 1: Cover + Check 1 (Software & Lock Identity)
  const p1Inner = `
    <text x="68" y="218" font-family="Georgia, Times New Roman, serif" font-size="64" font-weight="700" fill="#111827">How to Inspect an</text>
    <text x="68" y="292" font-family="Georgia, Times New Roman, serif" font-size="64" font-style="italic" font-weight="700" fill="#111827">Ex-UK iPhone in Nairobi</text>
    ${renderLines(wrap('A factual 4-page counter checklist. Six minutes of hands-on verification before you pay prevents the most common secondhand smartphone mistakes.', 66), 68, 352, 34, 'font-family="Segoe UI, Arial, sans-serif" font-size="25" fill="#374151"')}

    <rect x="68" y="450" width="${W - 136}" height="122" rx="8" fill="#EFECE4" stroke="#D1D5DB" stroke-width="1"/>
    <rect x="68" y="450" width="8" height="122" rx="4" fill="#111827"/>
    <text x="98" y="486" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="700" letter-spacing="2" fill="#6B7280">CORE COUNTER RULE</text>
    ${renderLines(wrap('Never rush an Ex-UK iPhone purchase. Inspect the physical device, verify Settings, and test every sensor at the counter before paying.', 62), 98, 522, 32, 'font-family="Georgia, serif" font-size="23" font-style="italic" fill="#111827"')}

    <text x="68" y="642" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700" letter-spacing="2" fill="#B45309">01 · IDENTITY &amp; NETWORK LOCK CHECK</text>
    <text x="68" y="688" font-family="Georgia, serif" font-size="36" font-weight="700" fill="#111827">Start in Settings → General → About</text>

    <!-- 3 crisp cards -->
    <rect x="68" y="726" width="${W - 136}" height="145" rx="8" fill="#FFFFFF" stroke="#E5E7EB" stroke-width="1.5"/>
    <text x="96" y="768" font-family="Segoe UI, Arial, sans-serif" font-size="23" font-weight="700" fill="#111827">1. Carrier Lock must read "No SIM restrictions"</text>
    ${renderLines(wrap('If it says SIM Locked, the phone will reject Safaricom, Airtel, or Telkom lines without a bypass chip. Always confirm "No SIM restrictions" before anything else.', 68), 96, 806, 30, 'font-family="Segoe UI, Arial, sans-serif" font-size="21" fill="#4B5563"')}

    <rect x="68" y="892" width="${W - 136}" height="145" rx="8" fill="#FFFFFF" stroke="#E5E7EB" stroke-width="1.5"/>
    <text x="96" y="934" font-family="Segoe UI, Arial, sans-serif" font-size="23" font-weight="700" fill="#111827">2. Check Parts &amp; Service History</text>
    ${renderLines(wrap('On iOS 15.2+, iPhone flags replaced displays, batteries, or cameras right in Settings → About. "Unknown Part" warnings tell you a non-genuine part was fitted.', 68), 96, 972, 30, 'font-family="Segoe UI, Arial, sans-serif" font-size="21" fill="#4B5563"')}

    <rect x="68" y="1058" width="${W - 136}" height="145" rx="8" fill="#FFFFFF" stroke="#E5E7EB" stroke-width="1.5"/>
    <text x="96" y="1100" font-family="Segoe UI, Arial, sans-serif" font-size="23" font-weight="700" fill="#111827">3. Verify Serial Number &amp; Find My Off</text>
    ${renderLines(wrap('Confirm no previous Apple ID is signed in at the top of Settings, and run a fresh Reset check so Activation Lock cannot surprise you later.', 68), 96, 1138, 30, 'font-family="Segoe UI, Arial, sans-serif" font-size="21" fill="#4B5563"')}
  `;

  // PAGE 2: Display, Biometrics & Cameras
  const p2Inner = `
    <text x="68" y="186" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700" letter-spacing="2" fill="#B45309">02 · HARDWARE &amp; SENSOR VERIFICATION</text>
    <text x="68" y="242" font-family="Georgia, serif" font-size="44" font-weight="700" fill="#111827">Display, Face ID &amp; Cameras</text>
    ${renderLines(wrap('Most hidden defects on secondhand iPhones live in the screen, Face ID sensor array, or camera stabilization. Test all three in under 90 seconds.', 68), 68, 294, 32, 'font-family="Segoe UI, Arial, sans-serif" font-size="23" fill="#4B5563"')}

    <rect x="68" y="380" width="${W - 136}" height="245" rx="8" fill="#FFFFFF" stroke="#E5E7EB" stroke-width="1.5"/>
    <text x="96" y="424" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="700" fill="#111827">True Tone &amp; OLED Screen Check</text>
    ${renderLines(wrap('• Long-press the Brightness slider in Control Center — confirm the True Tone toggle appears and shifts screen warmth.', 66), 96, 466, 32, 'font-family="Segoe UI, Arial, sans-serif" font-size="21" fill="#374151"')}
    ${renderLines(wrap('• Open a plain white note at full brightness to spot dead pixels, green tint, or burn-in.', 66), 96, 534, 32, 'font-family="Segoe UI, Arial, sans-serif" font-size="21" fill="#374151"')}
    ${renderLines(wrap('• Drag an app icon around all four edges to confirm zero touch dead zones.', 66), 96, 594, 32, 'font-family="Segoe UI, Arial, sans-serif" font-size="21" fill="#374151"')}

    <rect x="68" y="652" width="${W - 136}" height="225" rx="8" fill="#FFFFFF" stroke="#E5E7EB" stroke-width="1.5"/>
    <text x="96" y="696" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="700" fill="#111827">Face ID Live Enrollment Test</text>
    ${renderLines(wrap('• Open Settings → Face ID & Passcode → Set Up Face ID and scan your face right at the counter.', 66), 96, 738, 32, 'font-family="Segoe UI, Arial, sans-serif" font-size="21" fill="#374151"')}
    ${renderLines(wrap('• Lock and unlock twice. If Face ID says "Unable to activate" or stalls mid-circle, walk away — Face ID repair is costly and paired to the logic board.', 66), 96, 804, 32, 'font-family="Segoe UI, Arial, sans-serif" font-size="21" fill="#374151"')}

    <rect x="68" y="904" width="${W - 136}" height="275" rx="8" fill="#FFFFFF" stroke="#E5E7EB" stroke-width="1.5"/>
    <text x="96" y="948" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="700" fill="#111827">All Lenses, Focus &amp; Audio Check</text>
    ${renderLines(wrap('• Switch through 0.5x Ultra-Wide, 1x Main, and 2x/3x/5x Telephoto against a bright wall to spot dust spots or shaky OIS.', 66), 96, 990, 32, 'font-family="Segoe UI, Arial, sans-serif" font-size="21" fill="#374151"')}
    ${renderLines(wrap('• Record a 5-second Voice Memo and play it back on loudspeaker to test both microphones and stereo speakers.', 66), 96, 1058, 32, 'font-family="Segoe UI, Arial, sans-serif" font-size="21" fill="#374151"')}
    ${renderLines(wrap('• Test front selfie camera in Portrait Mode to verify the TrueDepth sensor.', 66), 96, 1126, 32, 'font-family="Segoe UI, Arial, sans-serif" font-size="21" fill="#374151"')}
  `;

  // PAGE 3: Battery, Charging & Radios
  const p3Inner = `
    <text x="68" y="186" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700" letter-spacing="2" fill="#B45309">03 · BATTERY, PORTS &amp; CONNECTIVITY</text>
    <text x="68" y="242" font-family="Georgia, serif" font-size="44" font-weight="700" fill="#111827">Battery Health &amp; Live Radios</text>
    ${renderLines(wrap('A clean body means nothing if the battery drops 15% in 10 minutes or the charging port is loose. Verify power and radios before leaving the shop.', 68), 68, 294, 32, 'font-family="Segoe UI, Arial, sans-serif" font-size="23" fill="#4B5563"')}

    <rect x="68" y="384" width="${W - 136}" height="240" rx="8" fill="#FFFFFF" stroke="#E5E7EB" stroke-width="1.5"/>
    <text x="96" y="428" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="700" fill="#111827">Battery Health &amp; Peak Performance</text>
    ${renderLines(wrap('• Go to Settings → Battery → Battery Health & Charging. Aim for 85%+ Maximum Capacity with "Peak Performance Capability" active.', 66), 96, 470, 32, 'font-family="Segoe UI, Arial, sans-serif" font-size="21" fill="#374151"')}
    ${renderLines(wrap('• Watch the percentage while you run camera and Wi-Fi tests — sudden 5–10% jumps signal a worn cell.', 66), 96, 542, 32, 'font-family="Segoe UI, Arial, sans-serif" font-size="21" fill="#374151"')}

    <rect x="68" y="652" width="${W - 136}" height="240" rx="8" fill="#FFFFFF" stroke="#E5E7EB" stroke-width="1.5"/>
    <text x="96" y="696" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="700" fill="#111827">SIM, eSIM, Wi-Fi &amp; Call Quality</text>
    ${renderLines(wrap('• Insert your active Kenyan SIM (or check eSIM support on eSIM-only US models) and make a real 10-second test call.', 66), 96, 738, 32, 'font-family="Segoe UI, Arial, sans-serif" font-size="21" fill="#374151"')}
    ${renderLines(wrap('• Cover the top earpiece during the call to confirm the proximity sensor turns the screen off cleanly.', 66), 96, 810, 32, 'font-family="Segoe UI, Arial, sans-serif" font-size="21" fill="#374151"')}

    <rect x="68" y="920" width="${W - 136}" height="240" rx="8" fill="#EFECE4" stroke="#D1D5DB" stroke-width="1"/>
    <rect x="68" y="920" width="8" height="240" rx="4" fill="#B45309"/>
    <text x="98" y="962" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="700" letter-spacing="2" fill="#B45309">PHYSICAL PORT &amp; BUTTON CHECK</text>
    ${renderLines(wrap('Plug in a Lightning or USB-C cable at the counter. It should click in firmly without wiggling, trigger charging immediately, and all side buttons (volume, power, mute/Action) should feel crisp.', 64), 98, 1002, 34, 'font-family="Georgia, serif" font-size="23" fill="#111827"')}
  `;

  // PAGE 4: One-Page Counter Reference Table + Zentech CTA
  const rows = [
    ['01 · Carrier Lock', 'Settings → About', '"No SIM restrictions"'],
    ['02 · Parts History', 'Settings → About', 'No "Unknown Part" alerts'],
    ['03 · Apple ID', 'Top of Settings', 'Signed out / Find My Off'],
    ['04 · True Tone', 'Control Center', 'Toggle present & active'],
    ['05 · Face ID', 'Face ID & Passcode', 'Enrolls & unlocks fast'],
    ['06 · Cameras', '0.5x / 1x / Tele', 'Clear focus, zero spots'],
    ['07 · Battery', 'Battery Health', '85%+ & steady drain'],
    ['08 · Audio & Port', 'Voice Memo + Cable', 'Clear mic & firm charge'],
  ];
  const tableRows = rows
    .map((r, idx) => {
      const y = 340 + idx * 78;
      const bg = idx % 2 === 0 ? '#FFFFFF' : '#F3F1EA';
      return `
        <rect x="68" y="${y}" width="${W - 136}" height="76" fill="${bg}" stroke="#E5E7EB" stroke-width="1"/>
        <text x="90" y="${y + 46}" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="700" fill="#111827">${esc(r[0])}</text>
        <text x="390" y="${y + 46}" font-family="Segoe UI, Arial, sans-serif" font-size="20" fill="#4B5563">${esc(r[1])}</text>
        <text x="660" y="${y + 46}" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="600" fill="#065F46">${esc(r[2])}</text>
      `;
    })
    .join('\n');

  const p4Inner = `
    <text x="68" y="184" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700" letter-spacing="2" fill="#B45309">04 · SAVE THIS COUNTER SHEET</text>
    <text x="68" y="238" font-family="Georgia, serif" font-size="44" font-weight="700" fill="#111827">All 8 Checks on One Page</text>

    <!-- Table Header -->
    <rect x="68" y="278" width="${W - 136}" height="60" fill="#111827"/>
    <text x="90" y="316" font-family="Segoe UI, Arial, sans-serif" font-size="17" font-weight="700" letter-spacing="1.5" fill="#FFFFFF">CHECK</text>
    <text x="390" y="316" font-family="Segoe UI, Arial, sans-serif" font-size="17" font-weight="700" letter-spacing="1.5" fill="#FFFFFF">WHERE TO LOOK</text>
    <text x="660" y="316" font-family="Segoe UI, Arial, sans-serif" font-size="17" font-weight="700" letter-spacing="1.5" fill="#FFFFFF">PASS SIGN</text>

    ${tableRows}

    <!-- Bottom Zentech Box -->
    <rect x="68" y="1002" width="${W - 136}" height="218" rx="10" fill="#111827"/>
    <text x="98" y="1048" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="700" letter-spacing="2" fill="#F59E0B">OUR NAIROBI CBD COUNTER POLICY</text>
    ${renderLines(wrap('Run every single check above on your Ex-UK iPhone right at our counter before you pay. Cash, M-Pesa, Card, Lipa Pole Pole on qualifying models, and iPhone/Samsung Trade-In available.', 62), 98, 1088, 32, 'font-family="Segoe UI, Arial, sans-serif" font-size="21" fill="#F9FAFB"')}
    <text x="98" y="1192" font-family="Segoe UI, Arial, sans-serif" font-size="19" font-weight="700" fill="#FCD34D">The Bazaar Plaza, Moi Ave, 10th Flr, Suite 1038 · WhatsApp +254 739 238 917</text>
  `;

  const pages = [
    pageFrame(1, 4, '4-PAGE FIELD GUIDE', p1Inner),
    pageFrame(2, 4, 'DISPLAY & CAMERAS', p2Inner),
    pageFrame(3, 4, 'BATTERY & RADIOS', p3Inner),
    pageFrame(4, 4, 'BOOKMARK FOR LATER', p4Inner),
  ];

  const outPaths = [];
  for (let i = 0; i < pages.length; i++) {
    const out = path.join(outDir, `exuk-iphone-guide-p${i + 1}.jpg`);
    await sharp(Buffer.from(pages[i])).jpeg({ quality: 92 }).toFile(out);
    outPaths.push(out);
  }

  // Stitch 2x2 contact sheet for fast visual QA
  const thumbW = 540;
  const thumbH = 675;
  const thumbs = await Promise.all(
    outPaths.map((p) => sharp(p).resize(thumbW, thumbH).toBuffer())
  );
  const sheetPath = path.join(outDir, 'contact_sheet.jpg');
  await sharp({
    create: { width: thumbW * 2 + 24, height: thumbH * 2 + 24, channels: 3, background: { r: 229, g: 231, b: 235 } },
  })
    .composite([
      { input: thumbs[0], left: 8, top: 8 },
      { input: thumbs[1], left: thumbW + 16, top: 8 },
      { input: thumbs[2], left: 8, top: thumbH + 16 },
      { input: thumbs[3], left: thumbW + 16, top: thumbH + 16 },
    ])
    .jpeg({ quality: 90 })
    .toFile(sheetPath);

  return { outPaths, sheetPath };
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const res = await renderExUkIphoneFieldGuide(path.resolve('social_ops/x_field_guides/sample_01'));
  console.log('Rendered 4 pages + contact sheet:', res.sheetPath);
}
