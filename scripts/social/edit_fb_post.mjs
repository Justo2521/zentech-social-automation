import 'dotenv/config';

const TOKEN = process.env.META_SYSTEM_USER_TOKEN;
const FB_PAGE_ID = process.env.FB_PAGE_ID;
const POST_ID = '978433118873411_1524801889796069';

async function main() {
  const acc = await (await fetch(`https://graph.facebook.com/v21.0/me/accounts?fields=id,access_token&access_token=${encodeURIComponent(TOKEN)}`)).json();
  const page = (acc.data || []).find(p => p.id === FB_PAGE_ID) || acc.data?.[0];

  const updatedCaption = [
    'Tecno Camon 50 Pro (8GB + 256GB) — Live Cash Price: KSh 43,400 in Nairobi CBD!',
    '',
    'Key specs:',
    '• 6.78" Curved AMOLED 120Hz display',
    '• 50MP OIS Sony Ultra-Clear main camera + 32MP selfie',
    '• 5,200mAh battery with fast charging',
    '• Cash, M-Pesa, Pay on Delivery in Nairobi & Lipa Pole Pole available',
    '',
    'Inspect the sealed box and verify the serial/IMEI at our counter before paying, then unseal and test right at the shop: The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038 (Nairobi CBD). Countrywide courier delivery available.',
    '',
    'Order online: https://zentechelectronics.com/collections/tecno-phones?utm_source=facebook&utm_medium=social&utm_campaign=FB-W1-01',
    'WhatsApp: https://wa.me/254739238917?text=Hi%20Zentech%2C%20I%20saw%20Tecno%20Camon%2050%20Pro%20on%20FB%20%5BFB-W1-01%5D',
  ].join('\n');

  const res = await (await fetch(`https://graph.facebook.com/v21.0/${POST_ID}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: updatedCaption, access_token: page.access_token }),
  })).json();
  console.log('FB POST EDIT RESULT:', JSON.stringify(res));
}

main().catch(e => { console.error(e.message); process.exit(1); });
