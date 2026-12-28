import 'dotenv/config';
import fs from 'fs';
import path from 'path';

const TOKEN = process.env.PINTEREST_ACCESS_TOKEN;
const BASE = 'https://api.pinterest.com/v5';

async function pinFetch(endpoint, method = 'GET', body = null) {
  const res = await fetch(`${BASE}${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`Pinterest ${method} ${endpoint} (${res.status}): ${JSON.stringify(json)}`);
  return json;
}

async function main() {
  const existing = await pinFetch('/boards?page_size=50');
  const byName = new Map((existing.items || []).map(b => [b.name.toLowerCase(), b]));

  const desiredBoards = [
    { name: 'Smartphones in Kenya (Live Prices)', description: 'Genuine smartphones in stock at Zentech Electronics, The Bazaar Plaza, Moi Avenue, Nairobi CBD. Same-day Nairobi delivery & Lipa Pole Pole.' },
    { name: 'Laptops in Nairobi CBD', description: 'Business-class HP ProBook, Dell Latitude, and Lenovo ThinkPad laptops in Nairobi CBD. Counter-tested at The Bazaar Plaza, Suite 1038.' },
    { name: 'Office Monitors & Displays Kenya', description: 'Portable USB-C monitors, 27-inch displays, and 34-inch ultrawides in stock at Zentech Electronics Kenya.' },
    { name: 'KPLC Power Backup & Audio Kenya', description: 'Oraimo power banks, EcoFlow stations, UPS units, and genuine JBL audio in Nairobi CBD.' },
  ];

  const boardMap = {};
  for (const b of desiredBoards) {
    const found = byName.get(b.name.toLowerCase());
    if (found) {
      boardMap[b.name] = found.id;
    } else {
      const created = await pinFetch('/boards', 'POST', { name: b.name, description: b.description, privacy: 'PUBLIC' });
      boardMap[b.name] = created.id;
      console.log('Created Kenya board:', b.name, '->', created.id);
    }
  }

  fs.writeFileSync(path.resolve('social_ops/state/pinterest_boards.json'), JSON.stringify(boardMap, null, 2));

  // Publish 1 verified test Pin to "Laptops in Nairobi CBD" using our live CDN-hosted Laptop Matrix
  const pin = await pinFetch('/pins', 'POST', {
    board_id: boardMap['Laptops in Nairobi CBD'],
    title: 'Kenya Office Laptop Matrix (KSh 33,000–42,000) — Nairobi CBD',
    description: 'Compare live in-stock business laptops at Zentech Electronics, The Bazaar Plaza, Moi Avenue, Suite 1038, Nairobi CBD: Dell Latitude 5410 (KSh 33,000), Lenovo ThinkPad L390 Yoga (KSh 33,000), HP ProBook 650 G8 (KSh 37,000), and HP ProBook 440 G9 (KSh 42,000). Counter-tested before M-Pesa. WhatsApp +254 739 238 917.',
    link: 'https://zentechelectronics.com/collections/laptops?utm_source=pinterest&utm_medium=social&utm_campaign=pin_w1_01',
    media_source: {
      source_type: 'image_url',
      url: 'https://cdn.shopify.com/s/files/1/0923/1781/0987/files/zentech_linkedin_laptop_matrix_99e102b5-b073-4ddf-baff-57010822df85.png?v=1798033320',
    },
  });
  console.log('LIVE TEST PIN PUBLISHED:', pin.id, `-> https://www.pinterest.com/pin/${pin.id}/`);
}

main().catch(e => { console.error(e.message); process.exit(1); });
