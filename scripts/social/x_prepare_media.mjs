import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const SRC_DIR = 'C:\\Users\\admin\\Desktop\\zentech videos and photos';
const OUT_DIR = path.resolve('social_ops/x_90_media');
fs.mkdirSync(OUT_DIR, { recursive: true });

// 23 visually verified clean, unwatermarked real counter/product photos from contact_sheet_1.jpg
const VERIFIED_REAL_PHOTOS = [
  { out: 'real_01_legion_laptop.jpg',       src: '1003816848.jpg', desc: 'Lenovo Legion performance laptop on desk' },
  { out: 'real_02_ugreen_powerbank.jpg',    src: '1003826023.jpg', desc: 'UGREEN Nexode 30W fast-charging power bank box' },
  { out: 'real_03_hp_smart_tank.jpg',       src: '1003832535.jpg', desc: 'HP Smart Tank ink-tank printer box' },
  { out: 'real_04_convertible_laptop.jpg',  src: '1003836925.jpg', desc: 'Convertible business laptop in stand mode' },
  { out: 'real_05_lenovo_business.jpg',     src: '1003839048.jpg', desc: 'Lenovo silver business laptop on desk' },
  { out: 'real_06_samsung_ultra_hand.jpg',  src: '1003844917.jpg', desc: 'Hand holding two Samsung Galaxy S Ultra flagships' },
  { out: 'real_07_iphone_pro_hand.jpg',     src: '1003845031.jpg', desc: 'Hand holding iPhone Pro with live iOS screen' },
  { out: 'real_08_macbook_air_silver.jpg',  src: '1003845127.jpg', desc: 'Clean silver MacBook Air on counter' },
  { out: 'real_09_red_iphones_fan.jpg',     src: '1003845257.jpg', desc: 'Four red iPhones fanned in hand' },
  { out: 'real_10_thinkpad_black.jpg',      src: '1003845498.jpg', desc: 'Matte black Lenovo ThinkPad business laptop' },
  { out: 'real_11_elitebook_silver.jpg',    src: '1003845609.jpg', desc: 'Silver HP EliteBook business laptop on desk' },
  { out: 'real_12_macbook_sysinfo.jpg',     src: '1003845810.jpg', desc: 'MacBook displaying System Information specs screen' },
  { out: 'real_13_s25_fe_sealed_boxes.jpg', src: '1003846070.jpg', desc: 'Sealed Samsung Galaxy S25 FE boxes with 24-month warranty' },
  { out: 'real_14_galaxy_watch_box.jpg',    src: '1003846244.jpg', desc: 'Sealed Samsung Galaxy Watch box' },
  { out: 'real_15_samsung_flagships_4.jpg', src: '1003846359.jpg', desc: 'Four Samsung Galaxy S Ultra flagships fanned in hand' },
  { out: 'real_16_samsung_trio_colors.jpg', src: '1003846415.jpg', desc: 'Three Samsung Galaxy phones in blue, black, and mint' },
  { out: 'real_17_samsung_quad_hand.jpg',   src: '1003846477.jpg', desc: 'Four Samsung Galaxy smartphones fanned in hand' },
  { out: 'real_18_samsung_s_series_3.jpg',  src: '1003846654.jpg', desc: 'Three Samsung Galaxy S-series phones in hand' },
  { out: 'real_19_iphone_about_screen.jpg', src: '1003846723.jpg', desc: 'Hand holding iPhone on Settings About verification screen' },
  { out: 'real_20_samsung_flatlay_7.jpg',   src: '1003846829.jpg', desc: 'Seven silver/white Samsung Galaxy flagships flatlay' },
  { out: 'real_21_lenovo_stock_desk.jpg',   src: 'FMSW4178.jpg',   desc: 'Silver laptop with Lenovo stock boxes in background' },
  { out: 'real_22_hp_elitebook_ports.jpg',  src: 'MOCJ2135.jpg',   desc: 'HP EliteBook side profile showing clean chassis and ports' },
  { out: 'real_23_samsung_sealed_row.jpg',  src: 'PVWT4412.jpg',   desc: 'Row of sealed Samsung Galaxy boxes with 24-month warranty' },
];

function watermarkSvg(w, h) {
  const pillW = 290, pillH = 34;
  const x = w - pillW - 18, y = h - pillH - 18;
  return Buffer.from(
    `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
      <rect x="${x}" y="${y}" width="${pillW}" height="${pillH}" rx="6" fill="rgba(0,0,0,0.58)"/>
      <text x="${x + pillW / 2}" y="${y + 22}" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="700" letter-spacing="1.2" fill="rgba(255,255,255,0.92)">ZENTECHELECTRONICS.COM</text>
    </svg>`
  );
}

for (const item of VERIFIED_REAL_PHOTOS) {
  const inPath = path.join(SRC_DIR, item.src);
  const outPath = path.join(OUT_DIR, item.out);
  const meta = await sharp(inPath).rotate().metadata();
  const isLandscape = (meta.width || 1000) > (meta.height || 1000) * 1.05;
  const tw = isLandscape ? 1200 : 1080;
  const th = isLandscape ? 900 : 1350;
  const base = await sharp(inPath)
    .rotate()
    .resize(tw, th, { fit: 'cover', position: 'centre' })
    .composite([{ input: watermarkSvg(tw, th), left: 0, top: 0 }])
    .jpeg({ quality: 84, mozjpeg: true })
    .toBuffer();
  fs.writeFileSync(outPath, base);
}
console.log(`PROCESSED_REAL_PHOTOS: ${VERIFIED_REAL_PHOTOS.length} -> ${OUT_DIR}`);

// Print verified iPhone & Samsung phone prices from catalog_state.json
const cat = JSON.parse(fs.readFileSync('social_ops/state/catalog_state.json', 'utf8'));
const list = Object.values(cat.products || {});
const phones = list.filter(p => {
  const t = (p.title || '').toLowerCase();
  if (/guard|case|cover|charger|cable|adapter|watch|buds|tab|book|screen|lens|strap/i.test(t)) return false;
  return /iphone (13|14|15|16|17)|samsung galaxy (s25|s24|a56|a57|a55|a36|a26|a16|a17|a06|a07|z fold|z flip)/i.test(t);
});
console.log(`VERIFIED_PHONES: ${phones.length}`);
phones.slice(0, 45).forEach(p => {
  console.log(`${p.handle} | KSh ${p.price} | ${(p.title || '').slice(0, 68)}`);
});
