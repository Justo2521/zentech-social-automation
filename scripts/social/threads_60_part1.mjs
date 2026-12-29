// Zentech Electronics Kenya — Threads Month-1 Bank (Part 1: Posts 1–30)
// 100% factual catalog pricing from social_ops/state/catalog_state.json
// Mix: Polls, Real Shop Photo Carousels, Single Images, Conversation Starters, Mini-Threads

export const THREADS_PART_1 = [
  {
    id: 'th-01',
    format: 'poll',
    topicTag: 'Kenya Tech',
    slotHint: 'slot1',
    posts: [
      'Be honest. You walk into Nairobi CBD today with KSh 45,000 cash for a phone you want to keep for 3 years. Which one are you actually walking out with?'
    ],
    pollOptions: ['Galaxy A56 5G (42.5K)', 'iPhone 14 Ex-UK (44K)', 'Galaxy S23 Ex-UK (42K)', 'Redmi Note 14 Pro'],
    linkReply: null,
  },
  {
    id: 'th-02',
    format: 'carousel',
    topicTag: 'Samsung',
    slotHint: 'slot2',
    posts: [
      'A quick look at what actually sits on our counter at The Bazaar Plaza when people ask to compare Samsung flagships side by side.\n\nMost buyers come in thinking they want the biggest screen until they hold the compact S24 (KSh 50,000) next to an Ultra.\n\nDo you prefer a compact one-hand phone or a 6.8-inch display?'
    ],
    localImages: [
      'social_ops/x_90_media/real_15_samsung_flagships_4.jpg',
      'social_ops/x_90_media/real_18_samsung_s_series_3.jpg',
      'social_ops/x_90_media/real_06_samsung_ultra_hand.jpg',
    ],
    linkReply: 'Full live Samsung lineup (Cash & Lipa Pole Pole) at Zentech: https://zentechelectronics.com/collections/samsung-phones',
  },
  {
    id: 'th-03',
    format: 'text',
    topicTag: 'iPhone',
    slotHint: 'slot1',
    posts: [
      'Unpopular Nairobi phone opinion: buying an iPhone based only on the Battery Health percentage is how people get burned.\n\nA boosted 100% battery with an unoriginal display will fail you in 4 months. An honest 87% original battery with untouched True Tone and Face ID will outlast it.\n\nWhat is the first thing you check before sending M-Pesa for an iPhone?'
    ],
    linkReply: null,
  },
  {
    id: 'th-04',
    format: 'single_image',
    topicTag: 'Nairobi Tech',
    slotHint: 'slot2',
    posts: [
      'Someone asked why we insist buyers inspect Settings > General > About on the counter before paying.\n\nBecause in 30 seconds you can verify the exact storage, model number, serial, SIM lock status, and any Parts & Service warnings.\n\nNo guessing, no surprises when you get home. Have you ever bought a phone without checking that screen first?'
    ],
    localImages: ['social_ops/x_90_media/real_19_iphone_about_screen.jpg'],
    linkReply: null,
  },
  {
    id: 'th-05',
    format: 'poll',
    topicTag: 'Smartphones',
    slotHint: 'slot1',
    posts: [
      'Going into 2027, is 128GB phone storage still enough for a normal Kenyan user (WhatsApp backups, 4K videos, M-Pesa, banking apps), or is 256GB now the real minimum?'
    ],
    pollOptions: ['128GB is fine', '256GB is the minimum', 'I use cloud storage', '512GB or nothing'],
    linkReply: null,
  },
  {
    id: 'th-06',
    format: 'carousel',
    topicTag: 'Laptops',
    slotHint: 'slot2',
    posts: [
      'Every week a university student or remote worker asks whether KSh 25,000 to KSh 35,000 can still buy a serious work laptop in Nairobi.\n\nSwipe through the actual business-class machines people pick at that budget: ThinkPad T470s (KSh 24,000), HP EliteBook 840 G5 (KSh 30,000), and EliteBook 840 G7 (KSh 35,500).\n\nWhich keyboard feels better to type on all day — ThinkPad or EliteBook?'
    ],
    localImages: [
      'social_ops/x_90_media/real_10_thinkpad_black.jpg',
      'social_ops/x_90_media/real_11_elitebook_silver.jpg',
      'social_ops/x_90_media/real_22_hp_elitebook_ports.jpg',
    ],
    linkReply: 'Compare current laptop stock & specs here: https://zentechelectronics.com/collections/laptops',
  },
  {
    id: 'th-07',
    format: 'mini_thread',
    topicTag: 'iPhone',
    slotHint: 'slot1',
    posts: [
      'If you are upgrading your iPhone in Nairobi this month, here is the honest price ladder based on real counter stock right now (1/3):\n\nEntry OLED + 5G: iPhone 14 Ex-UK at KSh 44,000.\nUSB-C + 48MP jump: iPhone 15 Ex-UK at KSh 63,500.',
      'Mid-to-high tier (2/3):\n\n120Hz Titanium Pro: iPhone 15 Pro Ex-UK at KSh 77,000.\nSealed A18 chip with USB-C: iPhone 16e at KSh 80,000.\nSealed 256GB A19 chip: iPhone 17e at KSh 96,500.',
      'Flagship tier (3/3):\n\nSealed iPhone 16 (128GB) at KSh 101,000.\niPhone 17 Ex-UK (120Hz, 256GB) at KSh 101,000.\niPhone 16 Pro Max Ex-UK at KSh 117,000.\n\nWhich rung on this ladder gives the smartest value for your money?'
    ],
    linkReply: 'See live iPhone pricing & Lipa Pole Pole options: https://zentechelectronics.com/collections/iphones',
  },
  {
    id: 'th-08',
    format: 'single_image',
    topicTag: 'Kenya Tech',
    slotHint: 'slot2',
    posts: [
      'A simple chart we made after noticing how many Kenyan offices spend more on printer ink cartridges in 12 months than the printer itself cost.\n\nInk-tank models like the HP Smart Tank 585 (KSh 20,800) and Epson EcoTank L3250 (KSh 26,500) look pricier on day one, then save tens of thousands over the year.\n\nStill using cartridge printers or did you switch to ink tank?'
    ],
    localImages: ['social_ops/linkedin_60_jpg/post_04.jpg'],
    linkReply: null,
  },
  {
    id: 'th-09',
    format: 'poll',
    topicTag: 'Kenya',
    slotHint: 'slot1',
    posts: [
      'When KPLC goes out in the middle of a workday or Zoom call, what is your current backup plan?'
    ],
    pollOptions: ['UPS on router + PC', 'Power bank + hotspot', 'Inverter / Solar', 'Just close laptop'],
    linkReply: null,
  },
  {
    id: 'th-10',
    format: 'carousel',
    topicTag: 'Samsung',
    slotHint: 'slot2',
    posts: [
      'Sealed boxes on the table before a morning dispatch in Nairobi CBD.\n\nThe Galaxy S25 FE (KSh 62,500) quietly became one of the smartest middle-ground phones this season: 6.7-inch 120Hz Dynamic AMOLED 2X, 50MP OIS + 3x telephoto, without paying Ultra money.\n\nWould you pick the sealed S25 FE at 62.5K or an Ex-UK S23 Ultra at 66.5K?'
    ],
    localImages: [
      'social_ops/x_90_media/real_13_s25_fe_sealed_boxes.jpg',
      'social_ops/x_90_media/real_23_samsung_sealed_row.jpg',
    ],
    linkReply: null,
  },
  {
    id: 'th-11',
    format: 'text',
    topicTag: 'Nairobi',
    slotHint: 'slot1',
    posts: [
      'Most people think their Safaricom Home Fibre or Zuku internet is slow when the real problem is concrete Nairobi apartment walls blocking a single 5GHz router in the sitting room.\n\nBefore upgrading to a pricier monthly package, a proper dual-band router like the TP-Link Archer C6 (KSh 5,299) or a Deco E4 3-pack mesh (KSh 15,000) fixes dead bedrooms permanently.\n\nWhich room in your house has the worst Wi-Fi signal?'
    ],
    linkReply: 'Explore Wi-Fi routers & mesh kits in stock: https://zentechelectronics.com/collections/routers',
  },
  {
    id: 'th-12',
    format: 'single_image',
    topicTag: 'Apple',
    slotHint: 'slot2',
    posts: [
      'MacBook Air M1 (KSh 75,000) still surprises people who switch from a noisy Windows laptop.\n\nZero fan noise, instant wake, and real all-day battery life when KPLC flickers.\n\nFor Kenyan creatives and developers: would you rather have a MacBook Air M1 at 75K or a 16GB RAM Windows workstation?'
    ],
    localImages: ['social_ops/x_90_media/real_08_macbook_air_silver.jpg'],
    linkReply: null,
  },
  {
    id: 'th-13',
    format: 'poll',
    topicTag: 'Kenya Tech',
    slotHint: 'slot1',
    posts: [
      'Honest question for Nairobi phone buyers: how do you prefer to upgrade when your current phone starts lagging?'
    ],
    pollOptions: ['Save & pay full cash', 'Trade-in + top up', 'Lipa Pole Pole plan', 'Use till it dies'],
    linkReply: null,
  },
  {
    id: 'th-14',
    format: 'carousel',
    topicTag: 'iPhone',
    slotHint: 'slot2',
    posts: [
      'Two very different kinds of iPhone buyers walk into Suite 1038 every day:\n\n1. The person who wants a bold color and clean camera for daily life.\n2. The creator who refuses to drop below Pro cameras and 120Hz ProMotion.\n\nWhich camp are you in — standard iPhone or Pro series?'
    ],
    localImages: [
      'social_ops/x_90_media/real_09_red_iphones_fan.jpg',
      'social_ops/x_90_media/real_07_iphone_pro_hand.jpg',
    ],
    linkReply: null,
  },
  {
    id: 'th-15',
    format: 'text',
    topicTag: 'Power Backup',
    slotHint: 'slot1',
    posts: [
      'A quick Nairobi office math check that saves people KSh 6,000+:\n\nWhen your 650VA or 1KVA UPS starts beeping and dying 10 seconds after KPLC goes out, you rarely need a whole new UPS unit.\n\n9 times out of 10, the internal 12V battery is simply worn out after 18 to 24 months. A fresh Lightwave 12V 7.5Ah battery is KSh 3,300 (or 9Ah at KSh 3,800).\n\nWhen was the last time you tested your office UPS by unplugging it?'
    ],
    linkReply: 'Check UPS batteries & units in stock: https://zentechelectronics.com/collections/ups-batteries-kenya',
  },
  {
    id: 'th-16',
    format: 'single_image',
    topicTag: 'Smartphones',
    slotHint: 'slot2',
    posts: [
      'Why Galaxy A-series dominates Kenyan daily drivers: you get Super AMOLED, 5,000mAh battery, and predictable spare parts at every budget.\n\nCurrent cash ladder: A06 (KSh 14,300), A16 (KSh 18,200), A26 5G (KSh 26,800), A36 5G (KSh 33,600), and A56 5G (KSh 42,500).\n\nWhich A-series model has lasted you the longest?'
    ],
    localImages: ['social_ops/linkedin_60_jpg/post_11.jpg'],
    linkReply: null,
  },
  {
    id: 'th-17',
    format: 'poll',
    topicTag: 'Starlink',
    slotHint: 'slot1',
    posts: [
      'With Starlink Mini now at KSh 33,000 and Starlink Gen 3 Standard at KSh 50,000 in Kenya, where does satellite internet make the most sense?'
    ],
    pollOptions: ['Upcountry / Shags', 'Airbnb & Lodges', 'Backup for Fibre', 'Field / Road trips'],
    linkReply: null,
  },
  {
    id: 'th-18',
    format: 'carousel',
    topicTag: 'Laptops',
    slotHint: 'slot2',
    posts: [
      'Not every laptop user needs a gaming rig, and not every buyer wants a bulky workstation.\n\nSwipe between a Lenovo Legion performance machine, a 2-in-1 convertible touchscreen, and a clean Lenovo business deck from our stock room.\n\nWhat is the number one thing you refuse to compromise on in a laptop: battery, screen, or weight?'
    ],
    localImages: [
      'social_ops/x_90_media/real_01_legion_laptop.jpg',
      'social_ops/x_90_media/real_04_convertible_laptop.jpg',
      'social_ops/x_90_media/real_05_lenovo_business.jpg',
    ],
    linkReply: null,
  },
  {
    id: 'th-19',
    format: 'mini_thread',
    topicTag: 'Kenya Tech',
    slotHint: 'slot1',
    posts: [
      '4 mistakes that quietly ruin phone batteries in Nairobi faster than age ever will (1/2):\n\n1. Leaving your phone charging on the car dashboard in direct afternoon sun.\n2. Using cheap KSh 300 street cables with unstable voltage.',
      '3. Draining to 0% every single night instead of topping up around 20% to 80% (2/2).\n4. Gaming heavily while plugged into a fast charger in a thick case.\n\nFixing just #2 with a proper power bank or certified charger adds a full extra year to your battery. Which habit are you guilty of?'
    ],
    linkReply: null,
  },
  {
    id: 'th-20',
    format: 'single_image',
    topicTag: 'Power Backup',
    slotHint: 'slot2',
    posts: [
      'High-output USB-C power banks changed how people work during long blackouts or upcountry trips.\n\nInstead of carrying a tiny 10,000mAh brick that barely charges one phone, a proper 20,000mAh+ PD unit (like Anker 325 at KSh 5,500 or high-wattage UGREEN laptop banks) keeps both your phone and work gear alive.\n\nHow many mAh is your daily power bank right now?'
    ],
    localImages: ['social_ops/x_90_media/real_02_ugreen_powerbank.jpg'],
    linkReply: 'See Anker & high-capacity power banks in stock: https://zentechelectronics.com/collections/power-banks',
  },
  {
    id: 'th-21',
    format: 'poll',
    topicTag: 'Apple',
    slotHint: 'slot1',
    posts: [
      'You have KSh 80,000 for an iPhone in Kenya. Honest choice — no sitting on the fence:'
    ],
    pollOptions: ['iPhone 16e Sealed 80K', 'iPhone 15 Pro ExUK 77K', 'iPhone 14 PM ExUK 79K', 'Add 21K for iPhone 16'],
    linkReply: null,
  },
  {
    id: 'th-22',
    format: 'carousel',
    topicTag: 'Samsung',
    slotHint: 'slot2',
    posts: [
      'Color actually matters more than spec sheets admit — you stare at the back of your phone every day for two years.\n\nA real flat-lay of Samsung finishes from our CBD counter: matte blacks, muted titanium, and clean pastel tones.\n\nAre you a strict black/grey phone person or do you go for brighter colors?'
    ],
    localImages: [
      'social_ops/x_90_media/real_16_samsung_trio_colors.jpg',
      'social_ops/x_90_media/real_20_samsung_flatlay_7.jpg',
      'social_ops/x_90_media/real_17_samsung_quad_hand.jpg',
    ],
    linkReply: null,
  },
  {
    id: 'th-23',
    format: 'text',
    topicTag: 'Nairobi Tech',
    slotHint: 'slot1',
    posts: [
      'Here is something nobody tells first-time Trade-In buyers in Nairobi:\n\nYour phone holds far more trade-in value when you upgrade at 18 to 24 months than when you wait until the screen cracks or the battery swells.\n\nAt Zentech CBD we inspect working iPhones and Samsungs live on the counter so you see the exact deduction before deciding. What phone are you currently holding that is due for an upgrade?'
    ],
    linkReply: 'Check how Nairobi Trade-In works: https://zentechelectronics.com/pages/trade-in-nairobi',
  },
  {
    id: 'th-24',
    format: 'single_image',
    topicTag: 'Printers',
    slotHint: 'slot2',
    posts: [
      'Real box on the floor before delivery: HP Smart Tank wireless ink-tank printer.\n\nIf your cyber cafe, school, or home office prints more than 150 pages a month, refillable ink bottles beat cartridges every single time.\n\nHP Smart Tank 585 is KSh 20,800 and Epson EcoTank L3250 is KSh 26,500. Which brand do Kenyan offices trust more — HP or Epson?'
    ],
    localImages: ['social_ops/x_90_media/real_03_hp_smart_tank.jpg'],
    linkReply: null,
  },
  {
    id: 'th-25',
    format: 'poll',
    topicTag: 'Audio',
    slotHint: 'slot1',
    posts: [
      'Hosting a house party or weekend road trip out of Nairobi — what is your go-to speaker tier?'
    ],
    pollOptions: ['Compact JBL / Oraimo', 'PartyBox OnTheGo 57K', 'PartyBox 110 (64K)', 'PartyBox 310 (120K)'],
    linkReply: null,
  },
  {
    id: 'th-26',
    format: 'carousel',
    topicTag: 'Apple',
    slotHint: 'slot2',
    posts: [
      'Before anyone buys a pre-owned MacBook in Nairobi, we always open System Information right on the desk.\n\nCheck three numbers: exact Apple Silicon or Intel chip, actual RAM/SSD, and battery cycle count.\n\nSwipe to see the real machine and the exact screen you should ask every seller to show you.'
    ],
    localImages: [
      'social_ops/x_90_media/real_08_macbook_air_silver.jpg',
      'social_ops/x_90_media/real_12_macbook_sysinfo.jpg',
    ],
    linkReply: null,
  },
  {
    id: 'th-27',
    format: 'text',
    topicTag: 'Smartphones',
    slotHint: 'slot1',
    posts: [
      'Redmi Note 14 series quietly took over the KSh 20K to KSh 48K conversation in Kenya this year.\n\nRedmi Note 14 (108MP, 5,500mAh) sits at KSh 20,500. Note 14 Pro (200MP) is KSh 34,500. Note 14 Pro+ 5G (Snapdragon 7s Gen 3) is KSh 48,200.\n\nIf you have used a Redmi Note in Kenya, how did the software and battery hold up after year one?'
    ],
    linkReply: null,
  },
  {
    id: 'th-28',
    format: 'single_image',
    topicTag: 'Samsung',
    slotHint: 'slot2',
    posts: [
      'Galaxy Watch on the counter — the one accessory people say they do not need until they wear it for a week.\n\nBetween tracking steps, screening calls in matatu traffic without pulling out a KSh 100,000 phone, and checking notifications in meetings, it pays for itself in peace of mind.\n\nAre you team smartwatch or classic analog watch?'
    ],
    localImages: ['social_ops/x_90_media/real_14_galaxy_watch_box.jpg'],
    linkReply: null,
  },
  {
    id: 'th-29',
    format: 'poll',
    topicTag: 'Laptops',
    slotHint: 'slot1',
    posts: [
      'If you are buying a KSh 30,000 to KSh 40,000 laptop for campus or remote work in Kenya, what matters most to you?'
    ],
    pollOptions: ['16GB RAM + SSD speed', 'Long battery life', 'Lightweight 13-14 inch', 'Dedicated GPU'],
    linkReply: null,
  },
  {
    id: 'th-30',
    format: 'carousel',
    topicTag: 'Nairobi Tech',
    slotHint: 'slot2',
    posts: [
      'Stock check day at The Bazaar Plaza, Moi Avenue (10th Floor, Suite 1038).\n\nReal Lenovo business laptops being checked for ports, hinges, and clean SSD health before going out to buyers across Nairobi and upcountry via courier.\n\nHave you ever ordered electronics from CBD to upcountry, or do you prefer walking in yourself?'
    ],
    localImages: [
      'social_ops/x_90_media/real_21_lenovo_stock_desk.jpg',
      'social_ops/x_90_media/real_10_thinkpad_black.jpg',
    ],
    linkReply: 'Browse verified business laptops at Zentech: https://zentechelectronics.com/collections/laptops',
  },
];
