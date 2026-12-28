import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const CALENDAR_PATH = path.resolve('social_ops/state/ke_calendar.json');
const TARGET_DATE = '2026-12-25';
const OUT_DIR = path.resolve('social_ops/queue', TARGET_DATE);
fs.mkdirSync(OUT_DIR, { recursive: true });

// Strictly validate: zero price, zero link, zero phone, zero REF, zero sales CTA
function assertCleanHolidayGreeting(item) {
  const errors = [];
  const t = item.text || '';
  if (/\b(ksh|kes|shs?\.?\s*\d|\d{1,3},\d{3})\b/i.test(t)) errors.push('Contains price');
  if (/(https?:\/\/|www\.|\.com\b|wa\.me|zentechelectronics)/i.test(t)) errors.push('Contains URL/link');
  if (/(\+?254|07\d{2}|739\s*238|917)/i.test(t)) errors.push('Contains phone number');
  if (/\b(ref\s*:|zt-\d+|li-p-|utm_)/i.test(t)) errors.push('Contains REF/UTM code');
  if (/\b(buy now|order now|lipa pole pole|trade-?in|discount|promo|offer|shop now|whatsapp)\b/i.test(t)) {
    errors.push('Contains sales CTA');
  }
  if (item.platform === 'linkedin' && /[\u{1F300}-\u{1FAFF}]/u.test(t)) {
    errors.push('LinkedIn greeting should avoid emojis');
  }
  return errors;
}

async function renderChristmasCard(outPath) {
  const svg = `
  <svg width="1080" height="1350" viewBox="0 0 1080 1350" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0B2E22" />
        <stop offset="55%" stop-color="#114232" />
        <stop offset="100%" stop-color="#071F17" />
      </linearGradient>
      <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#E6C36A" />
        <stop offset="50%" stop-color="#F7E2A0" />
        <stop offset="100%" stop-color="#D4AF37" />
      </linearGradient>
    </defs>

    <rect width="1080" height="1350" fill="url(#bg)" />
    <rect x="48" y="48" width="984" height="1254" rx="28" fill="none" stroke="url(#gold)" stroke-width="3" opacity="0.7" />
    <rect x="68" y="68" width="944" height="1214" rx="20" fill="none" stroke="url(#gold)" stroke-width="1" opacity="0.35" />

    <!-- Subtle star & minimalist pine tree motif -->
    <polygon points="540,170 553,205 590,205 560,227 571,262 540,240 509,262 520,227 490,205 527,205" fill="#F7E2A0" />
    <polygon points="540,275 450,415 630,415" fill="#1C5D46" stroke="#E6C36A" stroke-width="2" />
    <polygon points="540,345 420,515 660,515" fill="#18523D" stroke="#E6C36A" stroke-width="2" />
    <polygon points="540,425 390,615 690,615" fill="#144734" stroke="#E6C36A" stroke-width="2" />
    <rect x="520" y="615" width="40" height="55" rx="4" fill="#8C6239" />

    <!-- Main Greeting -->
    <text x="540" y="775" text-anchor="middle" font-family="Georgia, serif" font-size="74" font-weight="bold" fill="url(#gold)">Merry Christmas</text>
    <text x="540" y="845" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="36" letter-spacing="6" fill="#F4EFE6">KRISMASI NJEMA</text>

    <line x1="320" y1="895" x2="760" y2="895" stroke="url(#gold)" stroke-width="2" opacity="0.7" />

    <text x="540" y="965" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="30" fill="#E9E5DC">Whether you are in shags or holding it down in Nairobi,</text>
    <text x="540" y="1015" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="30" fill="#E9E5DC">have a warm, restful day with your people.</text>
    <text x="540" y="1075" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="28" fill="#F7E2A0">Safari njema if you are still on the road.</text>

    <!-- Brand Signature (no price, no phone, no URL, no REF) -->
    <text x="540" y="1205" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="bold" letter-spacing="4" fill="#FFFFFF">ZENTECH ELECTRONICS KENYA</text>
    <text x="540" y="1245" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" letter-spacing="2" fill="#B8C9C0">NAIROBI</text>
  </svg>`;

  await sharp(Buffer.from(svg)).png({ quality: 92 }).toFile(outPath);
}

async function main() {
  const calendar = JSON.parse(fs.readFileSync(CALENDAR_PATH, 'utf8'));
  const entry = calendar.dates.find(d => d.date === TARGET_DATE);
  if (!entry || entry.mode !== 'GREETING_ONLY' || !entry.approved) {
    throw new Error(`Approved GREETING_ONLY entry missing for ${TARGET_DATE} in ke_calendar.json`);
  }

  const cardPath = path.join(OUT_DIR, 'zentech-christmas-greeting.png');
  await renderChristmasCard(cardPath);

  const queue = [
    { wave: 'Wave 1 (Morning)', scheduledEat: '2026-12-25 08:30 EAT', platform: 'linkedin', format: 'text_only', imagePath: null, text: entry.linkedinGreeting },
    { wave: 'Wave 1 (Morning)', scheduledEat: '2026-12-25 09:00 EAT', platform: 'facebook', format: 'greeting_card', imagePath: cardPath, text: entry.greeting },
    { wave: 'Wave 1 (Morning)', scheduledEat: '2026-12-25 09:30 EAT', platform: 'instagram', format: 'greeting_card', imagePath: cardPath, text: entry.greeting },
    { wave: 'Wave 1 (Morning)', scheduledEat: '2026-12-25 10:00 EAT', platform: 'x', format: 'text_only_no_link', imagePath: null, text: entry.greeting },
    { wave: 'Wave 1 (Morning)', scheduledEat: '2026-12-25 10:30 EAT', platform: 'substack', format: 'note_text_only', imagePath: null, text: entry.linkedinGreeting },
    { wave: 'Wave 2 (Lunch)', scheduledEat: '2026-12-25 12:30 EAT', platform: 'threads', format: 'greeting_card', imagePath: cardPath, text: entry.greeting },
    { wave: 'Wave 2 (Lunch)', scheduledEat: '2026-12-25 13:00 EAT', platform: 'bluesky', format: 'greeting_card', imagePath: cardPath, text: entry.greeting },
    { wave: 'Wave 2 (Lunch)', scheduledEat: '2026-12-25 14:00 EAT', platform: 'whatsapp_status_manual', format: 'greeting_card_manual', imagePath: cardPath, text: entry.greeting },
    { wave: 'Wave 3 (Evening)', scheduledEat: '2026-12-25 19:00 EAT', platform: 'tiktok', format: 'greeting_card', imagePath: cardPath, text: entry.greeting },
  ];

  // Validate zero violations & unique staggered times
  const seenTimes = new Set();
  const validationErrors = [];
  for (const q of queue) {
    const errs = assertCleanHolidayGreeting(q);
    if (errs.length) validationErrors.push(`${q.platform}: ${errs.join(', ')}`);
    if (seenTimes.has(q.scheduledEat)) validationErrors.push(`Duplicate timestamp: ${q.scheduledEat}`);
    seenTimes.add(q.scheduledEat);
  }
  if (validationErrors.length) {
    console.error('PRE-FLIGHT FAILED:', validationErrors);
    process.exit(1);
  }

  const queueJsonPath = path.join(OUT_DIR, 'christmas_queue.json');
  fs.writeFileSync(queueJsonPath, JSON.stringify({
    date: TARGET_DATE,
    mode: 'GREETING_ONLY',
    status: 'DRY_RUN_READY_AWAITING_OWNER_APPROVAL',
    productPostsScheduled: 0,
    checks: { noPrice: true, noLink: true, noPhone: true, noRef: true, allStaggered: true },
    cardPath,
    items: queue,
  }, null, 2));

  const md = [
    `# Zentech Christmas Day Queue — ${TARGET_DATE} (DRY-RUN)`,
    `- **Mode:** \`GREETING_ONLY\` (0 product posts, 0 prices, 0 links, 0 phone numbers, 0 REF codes)`,
    `- **Engine Status:** PAUSED (\`social_ops/state/PAUSE\` active; 06:30 & 07:45 tasks disabled)`,
    `- **Greeting Card:** \`${cardPath}\``,
    `- **Skipped on Christmas Day:** GBP SHOP post (commercial offers paused), YouTube Shorts (no sales video)`,
    '',
    '| Wave | Time (EAT) | Platform | Format | Text Preview |',
    '| :--- | :--- | :--- | :--- | :--- |',
    ...queue.map(q => `| ${q.wave} | ${q.scheduledEat} | ${q.platform} | ${q.format} | ${q.text} |`),
  ].join('\n') + '\n';

  const summaryPath = path.join(OUT_DIR, 'TODAY_SUMMARY.md');
  fs.writeFileSync(summaryPath, md);

  console.log('=== CHRISTMAS DRY-RUN QUEUE PASSED (0 violations, 0 product posts) ===');
  console.log('Card:', cardPath);
  console.log('Queue JSON:', queueJsonPath);
  console.log('Summary:', summaryPath);
  for (const q of queue) {
    console.log(`  [${q.scheduledEat}] ${q.platform.padEnd(22)} (${q.format})`);
  }
}

main().catch(err => { console.error(err); process.exit(1); });
