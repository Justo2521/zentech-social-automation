// Zentech X / Twitter Month-1 Bank — Part 1 (Days 1 to 15 = 45 posts)
// Arc: Days 1-4 New Year / Shags Return | Days 5-15 Njaanuary & Back-to-Campus/Office
// Strict rules: <=272 chars per tweet, 0 emojis, 0 '!', 0 ad-speak/addresses, 0 URLs in non-link tweets

export const X_POSTS_PART_1 = [
  // ================= DAY 1 (New Year Eve / Shags Return) =================
  {
    id: 'x-01', day: 1, slot: 'slot1', type: 'text_debate', pillar: 'new-year-kot',
    image: null,
    tweets: [
      'Before January hits properly: what is the one piece of tech that survived your entire 2026 without letting you down once? Phone, laptop, power bank, or router. Drop it below.'
    ],
  },
  {
    id: 'x-02', day: 1, slot: 'slot2', type: 'real_photo', pillar: 'iphone-focus',
    image: 'social_ops/x_90_media/real_09_red_iphones_fan.jpg',
    imageDesc: 'Four red iPhones fanned in hand (real counter photo)',
    tweets: [
      'Every January, Nairobi splits into two camps: people who paid KSh 160k for the latest Pro Max and people quietly running a clean iPhone 14 or 15 at half the price with zero stress. Both work fine if you know which tier actually fits your usage.'
    ],
  },
  {
    id: 'x-03', day: 1, slot: 'slot3', type: 'thread', pillar: 'iphone-focus',
    image: 'social_ops/linkedin_60_jpg/post_14.jpg',
    imageDesc: 'Nairobi iPhone price ladder chart (reused LI visual)',
    tweets: [
      'Going into 2027, the Nairobi iPhone price ladder has 3 real sweet spots and 2 traps. Here is how the numbers actually break down before you spend your January cash (1/3)',
      '1. Ex-UK iPhone 14 (KSh 44k) or iPhone 15 (KSh 63.5k): USB-C on the 15, clean 48MP main camera, still gets years of iOS updates. The trap here is buying blind without checking True Tone, Face ID, and real battery cycles (2/3)',
      '2. Sealed iPhone 16e (KSh 80k) vs iPhone 17 (KSh 120k): 16e gives you A18 + USB-C in a sealed box. iPhone 17 finally adds 120Hz ProMotion and 256GB base storage, making it the first standard iPhone that does not feel cut down (3/3)'
    ],
  },

  // ================= DAY 2 (New Year Day) =================
  {
    id: 'x-04', day: 2, slot: 'slot1', type: 'text_debate', pillar: 'battery-longevity',
    image: null,
    tweets: [
      'Unpopular Nairobi tech opinion: 80% of people complaining about "bad phone battery" are charging a KSh 100,000 phone with a KSh 400 cable they bought in traffic.'
    ],
  },
  {
    id: 'x-05', day: 2, slot: 'slot2', type: 'real_photo', pillar: 'battery-longevity',
    image: 'social_ops/x_90_media/real_02_ugreen_powerbank.jpg',
    imageDesc: 'UGREEN Nexode 30W fast-charging power bank box (real photo)',
    tweets: [
      'Traveling back from shags with 14% battery and a dead power bank is how people end up stranded at a stage. A proper 30W PD power bank charges both your phone and earbuds fast without cooking the battery cell.'
    ],
  },
  {
    id: 'x-06', day: 2, slot: 'slot3', type: 'single_visual', pillar: 'scam-prevention',
    image: 'social_ops/linkedin_60_jpg/post_09.jpg',
    imageDesc: 'Handwritten checklist: How to verify a sealed phone box in Nairobi (reused LI visual)',
    tweets: [
      'A fake plastic wrap costs KSh 50 in town. Before you hand over cash for any "sealed" iPhone or Samsung this year, check the pull-tab tear strip, match the box IMEI to the receipt, and run the serial on Apple or Samsung check before leaving the counter.'
    ],
  },

  // ================= DAY 3 (Post-Festive Reality + Link Reply #1) =================
  {
    id: 'x-07', day: 3, slot: 'slot1', type: 'text_debate', pillar: 'samsung-focus',
    image: null,
    tweets: [
      'Honest question for Samsung users in Kenya: if your budget is strictly KSh 45,000 today, are you taking a sealed Galaxy A56 5G (256GB) or a clean Ex-UK Galaxy S24? And why?'
    ],
  },
  {
    id: 'x-08', day: 3, slot: 'slot2', type: 'real_photo', pillar: 'samsung-focus',
    image: 'social_ops/x_90_media/real_13_s25_fe_sealed_boxes.jpg',
    imageDesc: 'Sealed Samsung Galaxy S25 FE boxes with 24-month warranty stickers (real photo)',
    tweets: [
      'Samsung Galaxy S25 FE sits quietly at KSh 62,500 with a 6.7-inch 120Hz AMOLED, 3x optical telephoto, and 24-month East Africa warranty. For most buyers who do not need an S Pen, it gives 85% of the Ultra experience for almost KSh 47,000 less.'
    ],
  },
  {
    id: 'x-09', day: 3, slot: 'slot3', type: 'thread', pillar: 'samsung-focus',
    image: 'social_ops/linkedin_60_jpg/post_16.jpg',
    imageDesc: 'Samsung flagship price ladder in Nairobi chart (reused LI visual)',
    linkReply: 'Full live Samsung lineup and specs: https://zentechelectronics.com/collections/samsung-phones',
    tweets: [
      'Samsung Kenya lineup in 2027 is confusing if you only look at model numbers. Here is the clean 3-tier breakdown from KSh 18k to KSh 109k so you do not overpay (1/3)',
      'Entry & Midrange (Sealed): Galaxy A16 (KSh 18.2k) and A26 5G (KSh 26.8k) cover daily WhatsApp and M-Pesa cleanly. Galaxy A36 5G (KSh 33.6k) and A56 5G (KSh 42.5k) bring 120Hz AMOLED, 45W fast charging, and 6 years of updates (2/3)',
      'Flagship tier: S25 FE (KSh 62.5k) is the value king, S25 (KSh 82k) is for compact-phone fans, and S25 Ultra (KSh 109k) is for heavy camera, DeX, and S Pen users. Pick the tier that matches your work, not hype (3/3)'
    ],
  },

  // ================= DAY 4 (Back to Work Prep) =================
  {
    id: 'x-10', day: 4, slot: 'slot1', type: 'text_debate', pillar: 'office-hardware',
    image: null,
    tweets: [
      'Monday is back-to-office for most of Nairobi. What is slower right now: your office laptop booting Windows 11, or your brain remembering your email password?'
    ],
  },
  {
    id: 'x-11', day: 4, slot: 'slot2', type: 'real_photo', pillar: 'office-hardware',
    image: 'social_ops/x_90_media/real_10_thinkpad_black.jpg',
    imageDesc: 'Matte black Lenovo ThinkPad business laptop open on desk (real photo)',
    tweets: [
      'A clean Ex-UK Lenovo ThinkPad T460s or X270 at KSh 19,500 to KSh 22,500 will outlast a KSh 55,000 plastic consumer laptop by years. Magnesium chassis, spill-resistant keyboard, and parts you can actually find in Nairobi.'
    ],
  },
  {
    id: 'x-12', day: 4, slot: 'slot3', type: 'single_visual', pillar: 'office-hardware',
    image: 'social_ops/linkedin_60_jpg/post_28.jpg',
    imageDesc: 'Windows 11 + Teams RAM consumption chart (reused LI visual)',
    tweets: [
      'In 2027, 4GB RAM on Windows 11 is not a laptop, it is a patience test. Chrome with 8 tabs plus Microsoft Teams already eats over 5GB. If you are buying a work or campus machine this January, 8GB RAM is the floor and 16GB is the sweet spot.'
    ],
  },

  // ================= DAY 5 (Njaanuary Begins — Back to Campus) =================
  {
    id: 'x-13', day: 5, slot: 'slot1', type: 'text_debate', pillar: 'njaanuary-campus',
    image: null,
    tweets: [
      'Njaanuary rule for campus students buying a laptop this week: skip the flashy brand-new Celeron with 4GB RAM. A clean Ex-UK Core i5 with an SSD at KSh 22,000 runs twice as fast and survives four years of backpack abuse.'
    ],
  },
  {
    id: 'x-14', day: 5, slot: 'slot2', type: 'real_photo', pillar: 'office-hardware',
    image: 'social_ops/x_90_media/real_11_elitebook_silver.jpg',
    imageDesc: 'Silver HP EliteBook business laptop on desk (real photo)',
    tweets: [
      'HP EliteBook 840 G6 with Core i7, 16GB RAM, and 512GB NVMe SSD sits around KSh 28,500 Ex-UK. Aluminium body, backlit keyboard, USB-C, and enough RAM to run Excel, VS Code, and 20 browser tabs without freezing.'
    ],
  },
  {
    id: 'x-15', day: 5, slot: 'slot3', type: 'thread', pillar: 'office-hardware',
    image: 'social_ops/linkedin_60_jpg/post_38.jpg',
    imageDesc: 'ThinkPad vs EliteBook vs Latitude decision matrix (reused LI visual)',
    tweets: [
      'Parents and campus students keep asking: between Ex-UK ThinkPad, HP EliteBook, and Dell Latitude, which one should you actually buy under KSh 30,000? Quick 3-point breakdown (1/3)',
      'ThinkPad (T460s / T470s / X270): legendary keyboard for writers, coders, and accountants. Easy to upgrade RAM and SSD. Looks plain, built like a brick (2/3)',
      'HP EliteBook (840 G5/G6): sleekest aluminium look for client meetings and lectures, great speakers. Dell Latitude (5490 / 7480): easiest to service and super reliable cooling. Always test the battery, screen hinges, and BIOS lock at the counter first (3/3)'
    ],
  },

  // ================= DAY 6 (KPLC Power + Link Reply #2) =================
  {
    id: 'x-16', day: 6, slot: 'slot1', type: 'text_debate', pillar: 'kplc-power',
    image: null,
    tweets: [
      'How many hours of KPLC blackout does it take before your neighbourhood WhatsApp group turns into a United Nations security council?'
    ],
  },
  {
    id: 'x-17', day: 6, slot: 'slot2', type: 'stat_chart', pillar: 'kplc-power',
    image: 'social_ops/linkedin_60_jpg/post_17.jpg',
    imageDesc: '650VA UPS vs real runtime chart during KPLC outages (reused LI visual)',
    tweets: [
      'A 650VA UPS was never designed to run your whole desk for 3 hours. Its job is giving you 10 to 15 minutes to save your work and shut down safely so a KPLC surge does not fry your motherboard. Know what you are buying before the lights go out.'
    ],
  },
  {
    id: 'x-18', day: 6, slot: 'slot3', type: 'thread', pillar: 'kplc-power',
    image: 'social_ops/linkedin_60_jpg/post_37.jpg',
    imageDesc: 'UPS vs EcoFlow Portable Power Station comparison matrix (reused LI visual)',
    linkReply: 'Compare UPS units and EcoFlow power stations in stock: https://zentechelectronics.com/collections/uninterruptible-power-supply-upss',
    tweets: [
      'Most Nairobi remote workers buy the wrong backup power setup because nobody explains the difference between a KSh 7,000 UPS and a KSh 33,400 portable power station. Here is the math (1/3)',
      'A standard 650VA-1000VA UPS uses a lead-acid battery meant for short 10-20 min shutdowns and surge protection. Drain it to zero every blackout and the battery dies in 6 months (2/3)',
      'If you need to stay on Zoom with Wi-Fi and a laptop for 4 to 8 hours, you need a dedicated mini DC router UPS (keeps fibre on for 6+ hours) or a LiFePO4 power station like EcoFlow River 3. Different tools for different outages (3/3)'
    ],
  },

  // ================= DAY 7 (Njaanuary Cashflow & Trade-In) =================
  {
    id: 'x-19', day: 7, slot: 'slot1', type: 'text_debate', pillar: 'trade-in',
    image: null,
    tweets: [
      'Be honest: how many old working phones are currently sitting in your bedroom drawer losing KSh 2,000 in resale value every couple of months because you "might need a backup"?'
    ],
  },
  {
    id: 'x-20', day: 7, slot: 'slot2', type: 'stat_chart', pillar: 'trade-in',
    image: 'social_ops/linkedin_60_jpg/post_30.jpg',
    imageDesc: 'Drawer depreciation chart for idle iPhones and Samsungs (reused LI visual)',
    tweets: [
      'In Njaanuary, nobody wants to drop KSh 110,000 cash out of pocket for a phone upgrade. Trading in a clean working iPhone or Samsung knocks a serious chunk off the top-up before you even touch your M-Pesa.'
    ],
  },
  {
    id: 'x-21', day: 7, slot: 'slot3', type: 'single_visual', pillar: 'trade-in',
    image: 'social_ops/linkedin_60_jpg/post_36.jpg',
    imageDesc: 'How a KSh 2,000 case protects KSh 20,000 in trade-in value matrix (reused LI visual)',
    tweets: [
      'People think going "caseless" looks clean until trade-in day. One hairline crack on the back glass or deep scratch on the screen instantly cuts KSh 15,000 to KSh 25,000 off your valuation. A KSh 1,500 case and glass guard is the cheapest insurance in Nairobi.'
    ],
  },

  // ================= DAY 8 (Printers & Office Reality) =================
  {
    id: 'x-22', day: 8, slot: 'slot1', type: 'text_debate', pillar: 'office-hardware',
    image: null,
    tweets: [
      'Printing school fee structures, CVs, and January forms on a cheap cartridge printer is a quiet financial scam. Two sets of genuine cartridges cost more than the printer itself.'
    ],
  },
  {
    id: 'x-23', day: 8, slot: 'slot2', type: 'real_photo', pillar: 'office-hardware',
    image: 'social_ops/x_90_media/real_03_hp_smart_tank.jpg',
    imageDesc: 'HP Smart Tank wireless ink-tank printer box (real photo)',
    tweets: [
      'This is why small offices and cyber cafes switch to ink-tank printers like HP Smart Tank or Epson EcoTank. Higher upfront price on day one, then you print thousands of pages on KSh 1,200 ink bottles instead of bleeding money every two weeks.'
    ],
  },
  {
    id: 'x-24', day: 8, slot: 'slot3', type: 'single_visual', pillar: 'office-hardware',
    image: 'social_ops/linkedin_60_jpg/post_20.jpg',
    imageDesc: 'Cost-per-page chart: Cartridge vs EcoTank/Smart Tank printers (reused LI visual)',
    tweets: [
      'Do the 12-month math before buying any office printer: a KSh 8,500 cartridge printer doing 400 pages a month easily crosses KSh 45,000 in ink within a year. An ink-tank machine pays for itself before June.'
    ],
  },

  // ================= DAY 9 (Lipa Pole Pole Reality + Link Reply #3) =================
  {
    id: 'x-25', day: 9, slot: 'slot1', type: 'text_debate', pillar: 'lipa-pole-pole',
    image: null,
    tweets: [
      'Quick KOT check: when you see a phone advertised on Lipa Pole Pole, what is the FIRST question you ask? Deposit amount, weekly payment, or total cost at the end?'
    ],
  },
  {
    id: 'x-26', day: 9, slot: 'slot2', type: 'scrappy_note', pillar: 'lipa-pole-pole',
    image: 'social_ops/linkedin_60_jpg/post_48.jpg',
    imageDesc: 'Handwritten note: 4 questions to ask before signing any Lipa Pole Pole plan (reused LI visual)',
    tweets: [
      'Lipa Pole Pole is not a trap when you read the numbers calmly. Before you sign any installment plan in Kenya, ask four things: exact deposit today, weekly or monthly figure, lock-app policy, and total repayment if you clear early.'
    ],
  },
  {
    id: 'x-27', day: 9, slot: 'slot3', type: 'thread', pillar: 'lipa-pole-pole',
    image: 'social_ops/linkedin_60_jpg/post_32.jpg',
    imageDesc: 'Cash vs Lipa Pole Pole decision matrix for Kenyan buyers (reused LI visual)',
    linkReply: 'See phones with transparent cash and Lipa Pole Pole options: https://zentechelectronics.com/collections/lipa-pole-pole',
    tweets: [
      'There is no shame in Lipa Pole Pole and no trophy for draining your emergency fund to pay cash. Here is how smart Nairobi buyers decide which route makes sense (1/3)',
      'Pay cash if you have the full amount sitting idle without touching rent, school fees, or business stock. Cash always gives you the lowest total price and zero device-lock software (2/3)',
      'Use Lipa Pole Pole when the phone makes you money (content, Uber, deliveries, WhatsApp sales) and keeping KSh 30k-60k in your business earns more than the financing margin. Never finance a phone just for vibes (3/3)'
    ],
  },

  // ================= DAY 10 (Real Samsung Stock & Cameras) =================
  {
    id: 'x-28', day: 10, slot: 'slot1', type: 'text_debate', pillar: 'iphone-samsung-data',
    image: null,
    tweets: [
      'Be brutally honest: if you stripped the logos off the back, could most people in Nairobi actually tell the difference between a photo shot on an iPhone 15 Pro and a Samsung S25 Ultra?'
    ],
  },
  {
    id: 'x-29', day: 10, slot: 'slot2', type: 'real_photo', pillar: 'samsung-focus',
    image: 'social_ops/x_90_media/real_06_samsung_ultra_hand.jpg',
    imageDesc: 'Hand holding two Samsung Galaxy S Ultra flagships (real counter photo)',
    tweets: [
      'Samsung Galaxy S25 Ultra (KSh 109,000) vs S24 Ultra (KSh 88,000): both give you the 200MP camera, titanium frame, and built-in S Pen. S25 Ultra brings the Snapdragon 8 Elite and rounded corners that stop digging into your palm.'
    ],
  },
  {
    id: 'x-30', day: 10, slot: 'slot3', type: 'single_visual', pillar: 'iphone-samsung-data',
    image: 'social_ops/linkedin_60_jpg/post_26.jpg',
    imageDesc: 'Price gap chart: Galaxy S25 Ultra vs iPhone 17 Pro Max (reused LI visual)',
    tweets: [
      'A KSh 51,000 gap separates the Galaxy S25 Ultra (KSh 109,000) from the iPhone 17 Pro Max (KSh 160,000) in Nairobi right now. That difference alone buys a clean Ex-UK ThinkPad AND a 24-inch monitor for your desk.'
    ],
  },

  // ================= DAY 11 (MacBook & Creator Desk) =================
  {
    id: 'x-31', day: 11, slot: 'slot1', type: 'text_debate', pillar: 'office-hardware',
    image: null,
    tweets: [
      'Once you experience 14-hour real battery life on an Apple Silicon MacBook during a Nairobi blackout, going back to a laptop that dies in 90 minutes feels like punishment.'
    ],
  },
  {
    id: 'x-32', day: 11, slot: 'slot2', type: 'real_photo', pillar: 'office-hardware',
    image: 'social_ops/x_90_media/real_12_macbook_sysinfo.jpg',
    imageDesc: 'MacBook displaying System Information specs screen at counter (real photo)',
    tweets: [
      'Buying a pre-owned or Ex-UK MacBook in Nairobi? Open System Information before paying. Check three lines: Battery Cycle Count, MDM/Remote Management status (must be clean), and exact chip/RAM spec. Takes 45 seconds.'
    ],
  },
  {
    id: 'x-33', day: 11, slot: 'slot3', type: 'single_visual', pillar: 'office-hardware',
    image: 'social_ops/x_90_media/real_08_macbook_air_silver.jpg',
    imageDesc: 'Clean silver MacBook Air on desk (real photo)',
    tweets: [
      'The MacBook trap people fall into: buying an old Intel MacBook just because it has an Apple logo and looks cheap. For the same money, an M-series MacBook or a 10th-Gen Ex-UK EliteBook runs cooler, quieter, and twice as fast.'
    ],
  },

  // ================= DAY 12 (Counter Testing + Link Reply #4) =================
  {
    id: 'x-34', day: 12, slot: 'slot1', type: 'text_debate', pillar: 'scam-prevention',
    image: null,
    tweets: [
      'If a phone seller on Instagram refuses to let you inspect the device in person and insists on "send KSh 2,000 commitment fee first so our rider dispatches", close the chat immediately. That is not a business, that is a script.'
    ],
  },
  {
    id: 'x-35', day: 12, slot: 'slot2', type: 'real_photo', pillar: 'iphone-focus',
    image: 'social_ops/x_90_media/real_19_iphone_about_screen.jpg',
    imageDesc: 'Hand holding iPhone on Settings About verification screen (real photo)',
    tweets: [
      'Settings > General > About tells you more than any seller pitch. Model number starting with M means retail unit, F means Apple refurbished, N means replacement. Check Carrier Lock says "No SIM restrictions" before paying.'
    ],
  },
  {
    id: 'x-36', day: 12, slot: 'slot3', type: 'thread', pillar: 'buying-checklist',
    image: 'social_ops/linkedin_60_jpg/post_46.jpg',
    imageDesc: 'Handwritten whiteboard: 30-second counter verification check (reused LI visual)',
    linkReply: 'Browse verified Ex-UK and sealed iPhones in stock: https://zentechelectronics.com/collections/iphones',
    tweets: [
      'Buying a clean Ex-UK iPhone or Samsung in Nairobi is smart, not risky — as long as you run a 90-second counter test before paying. Save this checklist (1/3)',
      'On Samsung: dial *#0*# to open the hidden diagnostics menu. Tap Red, Green, Blue for dead pixels or burn-in, Touch to trace the whole screen, and Speaker/Vibration. If *#0*# does not open on a standard model, pause and inspect closely (2/3)',
      'On iPhone: check True Tone in Control Center (missing True Tone often means a non-original screen swap), test Face ID, confirm "No SIM restrictions" in About, and check Parts & Service History. Zero guesswork (3/3)'
    ],
  },

  // ================= DAY 13 (Storage Reality) =================
  {
    id: 'x-37', day: 13, slot: 'slot1', type: 'text_debate', pillar: 'iphone-samsung-data',
    image: null,
    tweets: [
      'In 2027, buying a 64GB phone is basically signing a contract to delete your own photos every Friday afternoon just so WhatsApp can open.'
    ],
  },
  {
    id: 'x-38', day: 13, slot: 'slot2', type: 'stat_chart', pillar: 'iphone-samsung-data',
    image: 'social_ops/linkedin_60_jpg/post_22.jpg',
    imageDesc: '128GB vs 256GB storage consumption chart for Kenyan users (reused LI visual)',
    tweets: [
      'Even 128GB fills up fast if you run WhatsApp Business, shoot 4K video, and keep 20 Kenyan family and chama groups with auto-download on. If you plan to keep your next phone 3+ years, 256GB pays for itself in sanity.'
    ],
  },
  {
    id: 'x-39', day: 13, slot: 'slot3', type: 'single_visual', pillar: 'iphone-focus',
    image: 'social_ops/linkedin_60_jpg/post_49.jpg',
    imageDesc: 'Handwritten index card: iPhone storage tier guide (reused LI visual)',
    tweets: [
      'A quick iPhone storage rule: 128GB is fine if you pay for iCloud and clear videos monthly. 256GB is the sweet spot for almost everyone in Nairobi. 512GB is only necessary if you shoot ProRes video or run a business page off your phone.'
    ],
  },

  // ================= DAY 14 (Kenya Smartphone Market Data) =================
  {
    id: 'x-40', day: 14, slot: 'slot1', type: 'text_debate', pillar: 'market-data',
    image: null,
    tweets: [
      'Why do Kenyan corporate and field sales teams overwhelmingly standardize on Samsung Galaxy A-Series instead of cheaper off-brand phones? Because a dead phone in the field costs more in lost sales than the KSh 6,000 you tried to save.'
    ],
  },
  {
    id: 'x-41', day: 14, slot: 'slot2', type: 'stat_chart', pillar: 'market-data',
    image: 'social_ops/linkedin_60_jpg/post_11.jpg',
    imageDesc: 'Kenya smartphone market share bar chart (reused LI visual)',
    tweets: [
      'Samsung holds over 31% of Kenya smartphone share — more than double the next closest single brand. Huge reason: local East Africa warranty, easy resale value when upgrading, and Knox security for business teams.'
    ],
  },
  {
    id: 'x-42', day: 14, slot: 'slot3', type: 'single_visual', pillar: 'samsung-focus',
    image: 'social_ops/x_90_media/real_23_samsung_sealed_row.jpg',
    imageDesc: 'Row of sealed Samsung Galaxy boxes with 24-month warranty badges (real photo)',
    tweets: [
      'Look at the blue 24-month badge on official East Africa Samsung units. Parallel-import boxes without local warranty might be KSh 2,000 cheaper today, until you need a screen or motherboard claim and get told it is not covered locally.'
    ],
  },

  // ================= DAY 15 (Mid-Month Wi-Fi & Fibre + Link Reply #5) =================
  {
    id: 'x-43', day: 15, slot: 'slot1', type: 'text_debate', pillar: 'networking',
    image: null,
    tweets: [
      'Be honest: is your home Wi-Fi router sitting on the floor behind the TV cabinet right now while you blame Safaricom or Zuku for buffering in the bedroom?'
    ],
  },
  {
    id: 'x-44', day: 15, slot: 'slot2', type: 'stat_chart', pillar: 'networking',
    image: 'social_ops/linkedin_60_jpg/post_29.jpg',
    imageDesc: 'Wi-Fi signal loss through Kenyan concrete walls chart (reused LI visual)',
    tweets: [
      'Kenyan apartments are built with thick stone and concrete walls, not American drywall. A free single-band ISP router tucked in the living room corner loses over 60% of its speed by the time it hits the second bedroom.'
    ],
  },
  {
    id: 'x-45', day: 15, slot: 'slot3', type: 'thread', pillar: 'networking',
    image: 'social_ops/linkedin_60_jpg/post_56.jpg',
    imageDesc: 'Handwritten sticky note: Router placement checklist (reused LI visual)',
    linkReply: 'See dual-band routers and mesh Wi-Fi systems in stock: https://zentechelectronics.com/collections/networking',
    tweets: [
      'Before upgrading your monthly internet package from 20Mbps to 40Mbps, fix your home Wi-Fi physics first. 3 things that solve 80% of Nairobi dead zones (1/3)',
      '1. Elevate the router off the floor and away from the TV, microwave, and metal shelves. 5GHz is fast but hates thick walls; 2.4GHz travels further through stone (2/3)',
      '2. For 2-bedroom+ apartments or maisonettes, stop buying KSh 2,000 wall-plug repeaters that cut speed in half. Run a proper Dual-Band gigabit router or a 2-node Mesh system (TP-Link Deco / Tenda Nova) for smooth room-to-room handoff (3/3)'
    ],
  },
];
