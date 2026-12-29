import fs from 'fs';
import path from 'path';

const CATALOG_PATH = path.resolve('social_ops/state/catalog_state.json');
const OUT_PATH = path.resolve('social_ops/reels_30_bank.json');

const raw = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
const ALL = (Array.isArray(raw.products) ? raw.products : Object.values(raw.products || raw))
  .filter(p => p && p.handle && p.title && Number(p.price) > 0 && (p.image || p.imageUrl));

const ACC_RE = /screen guard|protector|case|cover|cable|pouch|tempered|glass|strap|band|skin|holder|stand|mount|bag|sleeve|sensor cover/i;

function pool(re, { min = 2000, max = 400000, excludeAcc = true } = {}) {
  return ALL.filter(p => re.test(p.title) && (!excludeAcc || !ACC_RE.test(p.title)) && Number(p.price) >= min && Number(p.price) <= max)
    .sort((a, b) => Number(a.price) - Number(b.price));
}

const iphones = pool(/iphone (12|13|14|15|16|17)/i, { min: 28000 });
const samsungs = pool(/samsung galaxy (s2[2345]|a[1235][567])/i, { min: 15000 });
const budgetPhones = pool(/(redmi|infinix|tecno|oppo|vivo)/i, { min: 9000, max: 30000 });
const laptops = pool(/(thinkpad|elitebook|probook|zbook|macbook)/i, { min: 18000 });
const tvs = pool(/(tcl|hisense|samsung|lg).*(tv|qled|uhd|4k)/i, { min: 20000 });
const audio = pool(/(jbl|oraimo).*(partybox|soundbar|bar|speaker|go 3|boompop)/i, { min: 2000, excludeAcc: false });
const power = pool(/(anker|huawei|oraimo|ups|logitech|tapo)/i, { min: 2000, max: 50000, excludeAcc: false });

function pick3(list, offset = 0) {
  const out = [];
  for (let i = 0; i < 3; i++) {
    const item = list[(offset + i) % list.length];
    if (item) out.push(item.handle);
  }
  return out;
}

const THEMES = [
  { badge: 'IPHONE LINEUP NAIROBI', hook: '3 IPHONES WORTH CHECKING IN NAIROBI', sub: 'Live Zentech prices — inspect & test at Moi Ave.', list: iphones, tags: ['#iPhoneKenya', '#NairobiPhones', '#ExUKiPhone', '#LipaPolePoleKenya', '#ZentechElectronics'], q: 'Which of these 3 iPhones would you walk out with today?' },
  { badge: 'SAMSUNG GALAXY PICKS', hook: '3 SAMSUNG GALAXY PICKS IN NAIROBI', sub: 'Crisp AMOLED displays and live Zentech pricing.', list: samsungs, tags: ['#SamsungKenya', '#GalaxyKenya', '#NairobiTech', '#AndroidKenya', '#ZentechElectronics'], q: 'Team Galaxy S-Series or Team Galaxy A-Series? Drop yours below.' },
  { badge: 'BUDGET PHONES KENYA', hook: '3 SOLID BUDGET PHONES IN NAIROBI', sub: 'Big batteries and honest Nairobi CBD prices.', list: budgetPhones, tags: ['#BudgetPhonesKenya', '#RedmiKenya', '#InfinixKenya', '#NairobiShopping', '#ZentechElectronics'], q: 'Which budget brand gives the best value in Kenya right now?' },
  { badge: 'CAMPUS & WORK LAPTOPS', hook: '3 RELIABLE LAPTOPS FOR WORK & CAMPUS', sub: 'SSD speed and solid hinges — test live at The Bazaar Plaza.', list: laptops, tags: ['#LaptopsKenya', '#ThinkPadKenya', '#HPEliteBook', '#NairobiStudents', '#ZentechElectronics'], q: 'ThinkPad, HP EliteBook, or MacBook — which is your daily driver?' },
  { badge: 'SMART TV UPGRADES', hook: '3 SMART TVS FOR NAIROBI LIVING ROOMS', sub: '4K HDR & QLED Google TVs at honest Nairobi prices.', list: tvs, tags: ['#SmartTVKenya', '#TCLKenya', '#NairobiHomes', '#ElectronicsKenya', '#ZentechElectronics'], q: 'What size TV fits your living room — 43", 50", or 55"+?' },
  { badge: 'JBL & HOME AUDIO', hook: '3 AUDIO UPGRADES IN NAIROBI', sub: 'From pocket speakers to PartyBox & soundbar bass.', list: audio, tags: ['#JBLKenya', '#PartyBoxKenya', '#HomeAudioKenya', '#NairobiTech', '#ZentechElectronics'], q: 'Soundbar for movies or PartyBox for weekends — which comes first?' },
  { badge: 'KPLC & WFH ESSENTIALS', hook: '3 NAIROBI WFH & POWER ESSENTIALS', sub: 'Stay productive through KPLC outages and long days.', list: power, tags: ['#NairobiWFH', '#PowerBackupKenya', '#AnkerKenya', '#TechKenya', '#ZentechElectronics'], q: 'What is the #1 gadget that saves you during a KPLC blackout?' },
];

const bank = [];
for (let i = 0; i < 30; i++) {
  const t = THEMES[i % THEMES.length];
  const offset = Math.floor(i / THEMES.length) * 2;
  const handles = pick3(t.list, offset);
  const id = `reel-${String(i + 1).padStart(2, '0')}`;

  bank.push({
    id,
    badge: t.badge,
    hookHeadline: t.hook,
    hookSubline: t.sub,
    handles,
    ctaHeadline: 'WHICH ONE WINS FOR YOU?',
    ctaSubline: 'Save this Reel or WhatsApp +254 739 238 917 for live stock.',
    caption: [
      `${t.hook.charAt(0) + t.hook.slice(1).toLowerCase()} — live Zentech prices verified today.`,
      '',
      `${t.sub} Walk into The Bazaar Plaza, Moi Avenue, 10th Floor, Suite 1038, Nairobi CBD, or WhatsApp +254 739 238 917. Tap the link in our bio to browse live stock.`,
      '',
      'Save this Reel and send it to a friend shopping in Nairobi.',
      '',
      t.tags.join(' '),
    ].join('\n'),
    firstComment: t.q,
  });
}

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, JSON.stringify(bank, null, 2));
console.log(`Built ${bank.length} Fast-Cut Reels (10 weeks @ 3x/week) -> ${OUT_PATH}`);
