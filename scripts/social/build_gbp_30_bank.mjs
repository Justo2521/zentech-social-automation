import fs from 'fs';
import path from 'path';

const OUT_PATH = path.resolve('social_ops/gbp_30_bank.json');
const BANNED_RE = /\b(best|ultimate|unmatched|seamless|tailored|utilize|showroom)\b/i;
const PHONE_RE = /(?:\+254|07\d{2}|01\d{2})[\s-]?\d{3}[\s-]?\d{3}/;

// 30 Interleaved, 100% Bespoke, In-Depth GBP Posts (Zero Boilerplate, ~900-1350 chars each)
// {{LIVE_PRICE_LINE}} is injected live at publish time from Shopify Admin GraphQL.
const POSTS = [
  {
    id: 'gbp-d01',
    day: 1,
    cat: 'iphones',
    handle: 'iphone-17-pro-max-6-9-oled-fast-a19-pro-chip-prices-in-kenya',
    exUk: false,
    body: `Apple iPhone 17 Pro Max in Nairobi CBD — built for creators, founders, and power users who keep their flagship for four years straight.

Step up to the expansive 6.9-inch 120Hz ProMotion OLED screen paired with Apple's A19 Pro silicon and a triple 48MP rear camera array. Whether you edit 4K client reels on the move, juggle heavy Safari and spreadsheet tabs, or rely on crisp low-light video for evening events across Westlands and Kilimani, the thermal headroom and sustained battery endurance handle long Nairobi workdays without hunting for a power bank.

{{LIVE_PRICE_LINE}}

Every sealed unit is verified right in front of you: inspect the factory box seals and confirm the official Apple serial number and IMEI before paying. Upgrading from an older working iPhone or Samsung smartphone? Bring it along for a quick physical Trade-In valuation at our desk. Visit Zentech Electronics Kenya at The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038 — take the lift straight up past street brokers and tap Shop below to check live variants.`,
  },
  {
    id: 'gbp-d02',
    day: 2,
    cat: 'laptops',
    handle: 'hp-elitebook-830-g8-i7-16gb-512gb-13-3-price-in-kenya',
    exUk: true,
    body: `HP EliteBook 830 G8 in Nairobi — why corporate engineers, accountants, and campus developers choose aluminum business hardware over flimsy plastic laptops.

Powered by 11th Gen Intel Core i5 and i7 processors with fast NVMe SSD storage and expandable RAM configurations (8GB up to 32GB), the 13.3-inch Full HD anti-glare panel stays crisp under bright office lighting without straining your eyes. Dual USB-C Thunderbolt ports, full-size HDMI, and a spill-resistant backlit keyboard mean you plug straight into boardroom projectors without carrying a bag of fragile dongles.

{{LIVE_PRICE_LINE}}

Because this is an Ex-UK corporate machine, you inspect and test every component live at our counter before paying — verify keyboard travel, screen uniformity, battery wear status, and original charger wattage on the spot. Skip ground-floor brokers and walk straight into Zentech Electronics Kenya, The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038, or tap Shop below to view current RAM and SSD configurations.`,
  },
  {
    id: 'gbp-d03',
    day: 3,
    cat: 'smartphones',
    handle: 'samsung-galaxy-a17-price-in-kenya',
    exUk: false,
    body: `Samsung Galaxy A17 4G & 5G in Nairobi — reliable everyday speed with a genuine 6.7-inch Super AMOLED display and a 50MP OIS stabilized camera.

Most budget smartphones cut corners on screen brightness and camera stability, leaving photos blurry the moment you step indoors. The Galaxy A17 pairs optical image stabilization with a vivid AMOLED panel that stays readable in midday Moi Avenue sunlight, backed by a 5,000mAh battery that comfortably clears a full day of M-Pesa business calls, WhatsApp catalogues, and Safaricom mobile data.

{{LIVE_PRICE_LINE}}

Buy outright via Cash or M-Pesa, or spread the cost through transparent Lipa Pole Pole upfront tiers with your National ID and active Safaricom line. Inspect the factory-sealed box and confirm the IMEI at our counter before paying. Trade-In valuation is also open for qualifying working Samsung and iPhone handsets. Find Zentech Electronics Kenya inside The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038, and tap Shop below for live storage options.`,
  },
  {
    id: 'gbp-d04',
    day: 4,
    cat: 'smart-tvs',
    handle: 'vision-plus-55-inch-4k-qled-vp8855qv-55-inch-price-in-kenya',
    exUk: false,
    body: `Vision Plus 55-Inch 4K QLED VIDAA Smart TV (VP8855QV) — quantum-dot color and crisp 4K clarity sized right for standard Nairobi living rooms.

Sitting roughly 2.5 to 3.5 meters from your sofa? A 55-inch panel hits the visual sweet spot for Premier League weekends, Netflix evenings, and YouTube workouts without overwhelming a medium apartment wall. Quantum Dot (QLED) backlighting delivers richer reds and deeper contrast than entry LED panels, while the responsive VIDAA Smart OS launches streaming apps quickly over home Wi-Fi or Ethernet.

{{LIVE_PRICE_LINE}}

Before you take your screen home, we check panel uniformity, HDMI inputs, Wi-Fi pairing, and remote responsiveness right at our counter. We always recommend pairing any 4K television with a dedicated TV guard to protect the power board against KPLC voltage spikes. Inspect the sealed carton at Zentech Electronics Kenya, The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038 — same-day Nairobi delivery is available, or tap Shop below.`,
  },
  {
    id: 'gbp-d05',
    day: 5,
    cat: 'audio',
    handle: 'jbl-live-680nc-wireless-on-ear-anc-headphones-price-in-kenya',
    exUk: false,
    body: `JBL Live 680NC Wireless True Adaptive ANC Headphones — up to 80 hours of listening stamina built for Nairobi matatu commutes, open offices, and late-night study sessions.

True Adaptive Noise Cancelling dynamically trims engine rumble and office chatter while Smart Ambient mode lets you hear announcements or a colleague speaking without pulling the headset off. Multipoint Bluetooth lets you stay paired to your laptop for Zoom or Teams meetings while automatically switching over when a call rings on your phone, and a quick 5-minute USB-C top-up adds hours of playback when you forget to charge overnight.

{{LIVE_PRICE_LINE}}

Every unit is genuine factory-sealed stock — inspect the box seals, confirm serial authenticity, and pair cleanly with the official JBL Headphones app. Visit Zentech Electronics Kenya at The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038 for counter pickup or Nairobi courier dispatch, and tap Shop below to order.`,
  },
  {
    id: 'gbp-d06',
    day: 6,
    cat: 'iphones',
    handle: 'apple-iphone-14-pro',
    exUk: true,
    body: `Apple iPhone 14 Pro (Ex-UK) in Nairobi — Dynamic Island, a smooth 120Hz ProMotion OLED screen, and a 48MP Pro camera system at a mid-range budget.

Powered by the A16 Bionic chip, the iPhone 14 Pro remains one of the smartest value jumps in the Apple lineup for Kenyan photographers, small-business social managers, and everyday iOS upgraders. You get 3x optical telephoto portraits, crisp 4K cinematic video, and stainless-steel durability without paying flagship launch prices.

{{LIVE_PRICE_LINE}}

Because every Ex-UK iPhone deserves full transparency, you run every hardware check live at our desk before sending M-Pesa: verify True Tone, Face ID registration, Parts & Service history, speakers, and eSIM or SIM readiness right in front of you. Qualifying working iPhone and Samsung smartphones are welcome for counter Trade-In valuation. Head straight up to our desk at The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038 (Zentech Electronics Kenya), or tap Shop below to confirm 128GB and 256GB availability.`,
  },
  {
    id: 'gbp-d07',
    day: 7,
    cat: 'smartphones',
    handle: 'samsung-galaxy-s24-ultra-price-kenya',
    exUk: true,
    body: `Samsung Galaxy S24 Ultra (Renewed 256GB / 512GB) — titanium durability, built-in S Pen precision, and a 200MP quad-camera rig ready for serious Nairobi work.

From signing PDF contracts directly on the flat anti-reflective AMOLED display to capturing sharp 5x optical zoom photos at outdoor events, the S24 Ultra replaces a pocket notebook and a compact camera in one chassis. Galaxy AI note summaries, Circle to Search, and flagship Snapdragon speed keep heavy multitasking smooth whether you run dual SIM business lines or manage e-commerce orders on the road.

{{LIVE_PRICE_LINE}}

Inspect and test every function live at our counter before paying — verify S Pen air actions, 200MP and zoom lenses, fingerprint speed, and network bands firsthand. Bringing an existing working Samsung or iPhone? Ask our team for a physical Trade-In valuation toward your upgrade. Visit Zentech Electronics Kenya at The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038, and tap Shop below for current storage stock.`,
  },
  {
    id: 'gbp-d08',
    day: 8,
    cat: 'audio',
    handle: 'bose-soundlink-max-portable-speaker-price-in-kenya',
    exUk: false,
    body: `Bose SoundLink Max IP67 Waterproof Portable Boombox — deep room-filling stereo bass engineered for Naivasha road trips, backyard braais, and studio listening.

Wrapped in a rugged powder-coated steel and silicone enclosure rated IP67 against dust, splashes, and sudden Kenyan rain showers, the SoundLink Max packs a removable climbing-rope handle and up to 20 hours of battery runtime. Its built-in USB-C power-bank output even tops up your smartphone mid-event while Snapdragon Sound and Bluetooth 5.3 keep wireless audio clean without dropouts.

{{LIVE_PRICE_LINE}}

Avoid River Road knockoffs that distort past half volume. Verify original factory packaging and serial numbers right at our counter in Nairobi CBD. Cash, M-Pesa, and card payments are accepted for walk-in pickup or tracked countrywide courier delivery. Find our team upstairs at Zentech Electronics Kenya, The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038 for counter testing, or tap Shop below to check storage tiers.`,
  },
  {
    id: 'gbp-d09',
    day: 9,
    cat: 'laptops',
    handle: 'dell-latitude-7400-2in1-i7-16gb-512gb-price-in-kenya',
    exUk: true,
    body: `Dell Latitude 7400 14-Inch Business Laptop in Nairobi — sleek enterprise engineering built for consultants, university students, and remote teams.

Available in 8th Gen Intel Core i5 and i7 setups with 8GB to 16GB RAM and 256GB to 512GB NVMe SSDs, the Latitude 7400 boots Windows rapidly and handles heavy Chrome research, Excel pivot tables, QuickBooks, and Zoom presentations without noisy fan throttling. Its compact 14-inch Full HD display balances comfortable desk typing with easy backpack portability across Nairobi traffic.

{{LIVE_PRICE_LINE}}

As an Ex-UK corporate machine, every single port, hinge, webcam, speaker, and battery health report is tested openly with you at our desk before payment. No street-broker markups and no guesswork — take the lift straight to Zentech Electronics Kenya, The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038, or tap Shop below to check available RAM and SSD tiers.`,
  },
  {
    id: 'gbp-d10',
    day: 10,
    cat: 'smartphones',
    handle: 'tecno-spark-40-pro-plus-8gb-128gb-8gb-256gb-kenya',
    exUk: false,
    body: `Tecno Spark 40 Pro+ (8GB/128GB & 8GB/256GB) in Nairobi — slim curved-display style with generous memory and transparent Lipa Pole Pole financing.

Designed for Kenyan buyers who want smooth social scrolling, sharp daytime portraits, and plenty of room for WhatsApp videos and TikTok drafts without crossing the KSh 30,000 mark, the Spark 40 Pro+ delivers 8GB RAM responsiveness and fast charging in a lightweight body that feels effortless during long commutes.

{{LIVE_PRICE_LINE}}

Available for outright Cash or M-Pesa purchase, or via structured Lipa Pole Pole upfront tiers with your National ID and active Safaricom line. Inspect the sealed factory box and verify the IMEI sticker at our counter before completing payment. Visit Zentech Electronics Kenya at The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038, and tap Shop below to pick 128GB or 256GB.`,
  },
  {
    id: 'gbp-d11',
    day: 11,
    cat: 'iphones',
    handle: 'iphone-16-pro-max-price-in-kenya',
    exUk: true,
    body: `Apple iPhone 16 Pro Max (Ex-UK) in Nairobi — 6.9-inch Titanium display, A18 Pro chip, and 5x tetraprism optical zoom for buyers stepping up to modern Apple Intelligence hardware.

With ultra-thin display borders, dedicated Camera Control access, 4K 120fps Dolby Vision video capture, and all-day battery endurance, the 16 Pro Max handles demanding photography, mobile video editing, and heavy business workloads effortlessly. Choosing a verified Ex-UK unit lets you unlock flagship Titanium performance at substantial savings over brand-new retail pricing.

{{LIVE_PRICE_LINE}}

At our desk, you test Face ID, 0.5x to 5x lenses, True Tone, audio clarity, and zero-MDM clean iCloud status before paying a single shilling. Working iPhone and Samsung smartphones qualify for physical Trade-In valuation toward your upgrade. Take the elevator up to Zentech Electronics Kenya at The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038, or tap Shop below to view current 256GB Titanium stock.`,
  },
  {
    id: 'gbp-d12',
    day: 12,
    cat: 'smart-tvs',
    handle: 'vitron-50-inch-smart-qled-50-inch-tv-price-kenya',
    exUk: false,
    body: `Vitron 50-Inch 4K Smart QLED TV in Nairobi — big-screen 4K Quantum Dot color at an accessible living-room budget.

If a 43-inch screen feels slightly small for your lounge but you want to keep your setup budget disciplined, a 50-inch 4K QLED hits the exact sweet spot. Enjoy crisp sports motion, built-in Wi-Fi streaming for Netflix and YouTube, multiple HDMI inputs for decoders or gaming consoles, and sleek frameless bezels that mount cleanly onto any concrete Nairobi wall.

{{LIVE_PRICE_LINE}}

Inspect the sealed box and test display uniformity, sound output, and remote navigation before dispatch. Protect your investment from KPLC power fluctuations by adding a simple voltage guard at checkout. Same-day Nairobi delivery and countrywide parcel shipping are arranged directly from Zentech Electronics Kenya, The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038 — tap Shop below to check live stock.`,
  },
  {
    id: 'gbp-d13',
    day: 13,
    cat: 'audio',
    handle: 'logitech-h540-usb-computer-headset-with-noise-canceling-mic-price-in-kenya',
    exUk: false,
    body: `Logitech H540 USB Computer Headset — crystal-clear digital stereo audio and a noise-canceling boom microphone built for Nairobi call centers, online tutors, and remote teams.

Forget Bluetooth pairing drops right in the middle of a client pitch. The H540 plugs directly into any Windows or Mac USB-A port with laser-tuned drivers, soft leatherette ear cushions for eight-hour shifts, and on-ear volume and mute controls with a clear red LED mute indicator so you never talk on mute by accident.

{{LIVE_PRICE_LINE}}

Ideal for individual WFH desks as well as bulk B2B office deployments across Kenya. Every headset is original sealed Logitech stock — inspect packaging and serial details at Zentech Electronics Kenya, The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038, or tap Shop below for fast delivery.`,
  },
  {
    id: 'gbp-d14',
    day: 14,
    cat: 'smartphones',
    handle: 'samsung-galaxy-s23-ultra-512gb-kenya',
    exUk: true,
    body: `Samsung Galaxy S23 Ultra (Renewed 256GB / 512GB) in Nairobi — the iconic 10x optical periscope zoom flagship with Snapdragon 8 Gen 2 efficiency and built-in S Pen.

Many Kenyan photographers still hunt specifically for the S23 Ultra because its dedicated 10x optical zoom lens captures sharp stadium, wildlife, and concert shots that digital cropping simply cannot match. Paired with a vivid 6.8-inch QHD+ 120Hz AMOLED screen and a 5,000mAh battery, it remains a powerhouse for productivity and content creation.

{{LIVE_PRICE_LINE}}

Test the 10x zoom lens, S Pen latency, screen clarity, and dual-network connectivity live at our counter before completing payment. Bringing a working Samsung or iPhone? Ask for a counter Trade-In valuation to reduce your cash top-up. Walk straight up to Zentech Electronics Kenya at The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038, or tap Shop below.`,
  },
  {
    id: 'gbp-d15',
    day: 15,
    cat: 'laptops',
    handle: 'hp-elitebook-820-g3-i5-i7-8gb-256gb-kenya',
    exUk: true,
    body: `HP EliteBook 820 G3 12.5-Inch Business Laptop in Nairobi — compact magnesium-alloy durability for university assignments, accounting software, and field work.

Weighing lightly in any daily backpack, the EliteBook 820 G3 combines Intel Core i5/i7 processing, 8GB RAM, and a snappy 256GB SSD so spreadsheets, browser tabs, and PDF reports open without sluggish wait times. Built-in Ethernet, VGA, DisplayPort, and USB-C ports mean it connects effortlessly to older office projectors and campus screens alike.

{{LIVE_PRICE_LINE}}

Because every Ex-UK laptop is inspected openly before purchase, you check keyboard keys, display brightness, Wi-Fi speed, USB ports, and charger output live at our desk. Visit Zentech Electronics Kenya inside The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038 — skip street brokers outside and tap Shop below to check current stock.`,
  },
  {
    id: 'gbp-d16',
    day: 16,
    cat: 'iphones',
    handle: 'apple-iphone-13',
    exUk: true,
    body: `Apple iPhone 13 (Ex-UK) in Nairobi — the sweet-spot everyday iPhone combining A15 Bionic speed, Super Retina XDR OLED clarity, and reliable 5G connectivity.

For Kenyan buyers moving into the Apple ecosystem or upgrading from an iPhone XR or 11, the iPhone 13 delivers noticeably stronger battery life, bright outdoor screen visibility, Cinematic Mode video, and years of ongoing iOS security updates without stretching into Pro Max pricing.

{{LIVE_PRICE_LINE}}

Never gamble on shady street meetups — at our desk you check True Tone, Face ID, camera stabilization, speakers, and clean iCloud status in person before paying. Cash, M-Pesa, Lipa Pole Pole inquiries, and working iPhone or Samsung Trade-In valuations are all handled transparently at Zentech Electronics Kenya, The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038. Tap Shop below for live storage options.`,
  },
  {
    id: 'gbp-d17',
    day: 17,
    cat: 'audio',
    handle: 'vitron-v642-3-1-home-theatre-system-kenya',
    exUk: false,
    body: `Vitron V642 3.1 Channel Bluetooth Home Theatre System — punchy subwoofer bass and clean vocal dialogue for Nairobi apartments without breaking the bank.

Built-in television speakers often sound thin during action movies and football matches. The Vitron V642 pairs a dedicated bass subwoofer with three satellite channels, letting you connect directly to your Smart TV via AUX or RCA while streaming playlists straight from your smartphone over Bluetooth, USB flash drive, or FM radio.

{{LIVE_PRICE_LINE}}

Compact enough for bedsitters and one-bedroom lounges yet loud enough for weekend house hangouts. Inspect the sealed factory carton and confirm all cables and remote controls at our counter before leaving. Pick up directly at Zentech Electronics Kenya, The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038, or tap Shop below for same-day Nairobi courier dispatch.`,
  },
  {
    id: 'gbp-d18',
    day: 18,
    cat: 'smartphones',
    handle: 'redmi-15c-kenya',
    exUk: false,
    body: `Xiaomi Redmi 15C (128GB & 256GB) in Nairobi — big-screen readability, generous storage, and dependable battery endurance under KSh 20,000.

Whether you need a reliable daily driver for Uber/Bolt navigation, a dedicated business WhatsApp and M-Pesa phone, or a sturdy campus handset that stores lecture PDFs and photos without constant "storage full" alerts, the Redmi 15C offers practical 128GB and 256GB options at straightforward cash pricing.

{{LIVE_PRICE_LINE}}

Inspect the sealed box and match the IMEI label directly at our desk before paying via Cash, M-Pesa, or card. No hidden broker surcharges — take the lift straight to Zentech Electronics Kenya at The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038, or tap Shop below to choose your RAM and storage variant.`,
  },
  {
    id: 'gbp-d19',
    day: 19,
    cat: 'smart-tvs',
    handle: 'vision-plus-55-inch-4k-vidaa-vp8855kv-55-inch-price-in-kenya',
    exUk: false,
    body: `Vision Plus 55-Inch 4K UHD VIDAA Smart TV (VP8855KV) — crisp 3840x2160 resolution and fast smart streaming built for modern Kenyan homes.

Equipped with direct access to YouTube, Netflix, and Showmax on the lightweight VIDAA operating system, the VP8855KV boots fast and switches cleanly between digital free-to-air channels, DSTV decoders, and PlayStation HDMI inputs. Its slim bezel frame upgrades any living room wall while keeping power consumption sensible for daily family viewing.

{{LIVE_PRICE_LINE}}

Every television is checked for clean display uniformity and working accessories before leaving our shop. Remember to pair your 55-inch screen with a reliable surge protector for KPLC grid protection. Visit Zentech Electronics Kenya at The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038 for pickup or arranged Nairobi delivery, and tap Shop below.`,
  },
  {
    id: 'gbp-d20',
    day: 20,
    cat: 'iphones',
    handle: 'apple-iphone-13-pro-max',
    exUk: true,
    body: `Apple iPhone 13 Pro Max (Ex-UK) in Nairobi — legendary battery endurance, a bright 6.7-inch 120Hz ProMotion OLED display, and triple Pro cameras.

Even years after debut, the iPhone 13 Pro Max remains a favorite across Kenya because its large battery easily outlasts slimmer phones during heavy 4G/5G hotspots, photo shoots, and long travel days upcountry. Stainless-steel rails, macro photography, and 3x optical zoom give you flagship feel without crossing the KSh 100,000 threshold.

{{LIVE_PRICE_LINE}}

Inspect and test every feature live at our counter before paying — verify 120Hz smoothness, Face ID, macro and telephoto cameras, speakers, and clean iCloud status firsthand. Working iPhone and Samsung phones are welcome for counter Trade-In valuation. Stop by our counter inside The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038 (Zentech Electronics Kenya) to check color options, or tap Shop below.`,
  },
  {
    id: 'gbp-d21',
    day: 21,
    cat: 'laptops',
    handle: 'lenovo-thinkpad-x240-core-i5-8gb-256gb-ssd-12-5-inch',
    exUk: true,
    body: `Lenovo ThinkPad X240 (Core i5, 8GB RAM, 256GB SSD) in Nairobi — ultra-durable 12.5-inch ThinkPad engineering at a student-friendly budget.

Built to military durability standards with Lenovo's famous tactile keyboard, the ThinkPad X240 is a practical workhorse for high school leavers, college coursework, POS shop management, and office typing. Upgrading to 8GB RAM and a 256GB SSD keeps Windows responsive for Word, Excel, coding basics, and online research.

{{LIVE_PRICE_LINE}}

Test the keyboard feel, screen clarity, Wi-Fi reception, USB ports, and charger live at our counter before paying. Zero broker detours — take the lift straight up to Zentech Electronics Kenya, The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038, or tap Shop below to reserve yours.`,
  },
  {
    id: 'gbp-d22',
    day: 22,
    cat: 'smartphones',
    handle: 'samsung-galaxy-s25-ultra-6-8-amoled-snapdragon-8-elite-200mp-camera-5g-s-pen',
    exUk: true,
    body: `Samsung Galaxy S25 Ultra (Renewed 256GB) in Nairobi — Snapdragon 8 Elite 3nm speed, refined titanium ergonomics, S Pen control, and a 200MP flagship camera system.

Designed for executives, mobile filmmakers, and power users who demand zero lag across heavy multitasking, DeX desktop workflows, and 8K video recording, the S25 Ultra brings next-generation Galaxy AI tools and crisp outdoor AMOLED visibility into a lighter, rounded-edge titanium body that feels comfortable all day.

{{LIVE_PRICE_LINE}}

Inspect and test every single function — S Pen, 200MP and periscope lenses, ultrasonic fingerprint sensor, and 5G connectivity — live at our counter before completing M-Pesa or cash payment. Bring your working Samsung or iPhone for a physical Trade-In valuation at Zentech Electronics Kenya, The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038, or tap Shop below.`,
  },
  {
    id: 'gbp-d23',
    day: 23,
    cat: 'audio',
    handle: 'jbl-jr320-kids-safe-headphones-lightweight-comfortable-sound',
    exUk: false,
    body: `JBL JR320 Kids Safe Headphones — engineered with an automatic 85dB volume cap to protect young ears during homework, road trips, and tablet learning.

Regular adult headphones can easily exceed safe listening volumes for children. The JBL JR320 solves that permanently with JBL Safe Sound limiting, padded headband comfort built for smaller heads, durable folding hinges that survive school backpacks, and a built-in microphone for online classes or video calls with family.

{{LIVE_PRICE_LINE}}

Every pair is genuine sealed JBL stock — inspect factory packaging at our counter before paying. Cash, M-Pesa, and card accepted for walk-in pickup or Nairobi delivery from Zentech Electronics Kenya, The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038. Tap Shop below to order.`,
  },
  {
    id: 'gbp-d24',
    day: 24,
    cat: 'iphones',
    handle: 'iphone-12-pro-5g-a14-bionic-pro-camera-system-lidar-scanner',
    exUk: true,
    body: `Apple iPhone 12 Pro (Ex-UK) in Nairobi — flat-edge surgical steel design, LiDAR night portraits, triple 12MP lenses, and 5G speed under KSh 50,000.

If you love the crisp flat-frame Pro aesthetic, MagSafe magnetic accessories, and Apple ProRAW photography without paying late-model flagship prices, the iPhone 12 Pro still delivers smooth A14 Bionic performance for daily business apps, TikTok content, and sharp low-light portraits powered by its LiDAR depth scanner.

{{LIVE_PRICE_LINE}}

Run every check at our counter before paying: test Face ID, True Tone, all three rear lenses, speaker clarity, and zero-MDM clean iCloud status in person. Working iPhone and Samsung handsets qualify for Trade-In valuation at our desk. Drop into Zentech Electronics Kenya on Moi Avenue (The Bazaar Plaza, 10th Floor, Wing A, Suite 1038) to inspect the 12 Pro finish firsthand, or tap Shop below.`,
  },
  {
    id: 'gbp-d25',
    day: 25,
    cat: 'smart-tvs',
    handle: 'solarmax-43-frameless-android-tv-in-kenya',
    exUk: false,
    body: `Solarmax 43-Inch Frameless Android Smart-Digital TV — practical bedroom and starter-apartment entertainment with built-in Bluetooth and free-to-air digital tuner.

A 43-inch frameless screen fits cleanly on compact TV stands or bedroom walls without dominating the space. With Android TV app support, Bluetooth pairing for wireless soundbars or headphones during late-night movies, and USB media playback, it covers everyday streaming and local channels at an easy entry price.

{{LIVE_PRICE_LINE}}

Inspect sealed packaging and confirm panel clarity, Bluetooth pairing, and remote operation at our counter before dispatch. Always use a surge protector against KPLC voltage spikes. Pick up directly at Zentech Electronics Kenya, The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038, or tap Shop below for Nairobi delivery.`,
  },
  {
    id: 'gbp-d26',
    day: 26,
    cat: 'smartphones',
    handle: 'samsung-galaxy-s22-ultra-6-8-amoled-108mp-camera-s-pen',
    exUk: true,
    body: `Samsung Galaxy S22 Ultra (Renewed 128GB / 256GB / 512GB) in Nairobi — integrated S Pen stylus, 108MP quad camera, and 6.8-inch QHD+ AMOLED clarity in the mid-range bracket.

Built for buyers who miss the classic Galaxy Note form factor, the S22 Ultra slides a responsive stylus right into its metal frame for quick sketches, document annotations, and remote camera shutter clicks. Its 10x optical zoom lens and bright curved screen continue to punch well above new mid-range phones in the same price range.

{{LIVE_PRICE_LINE}}

Inspect and test S Pen responsiveness, display clarity, camera zoom, and SIM reception live at our counter before paying. Trade-In valuation is available for qualifying working Samsung and iPhone models. Come directly to Zentech Electronics Kenya, The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038 to try the S Pen in person, or tap Shop below.`,
  },
  {
    id: 'gbp-d27',
    day: 27,
    cat: 'laptops',
    handle: 'new-hp-14s-intel-celeron-n4120-4gb-ram-256gb-ssd-14-display-business-ready-performance',
    exUk: false,
    body: `HP 14s (Intel Celeron N4120, 4GB RAM, 256GB SSD, 14-Inch) — factory-sealed everyday laptop built for online classes, Microsoft Office typing, and browser-based work.

For buyers who strictly prefer a brand-new sealed laptop with fresh battery health from day one, the HP 14s pairs a slim 14-inch screen with a fast 256GB SSD that eliminates old hard-drive sluggishness. Lightweight enough to carry daily between home, library, and office without shoulder strain.

{{LIVE_PRICE_LINE}}

Inspect the sealed HP carton and verify the serial number right at our counter before paying via Cash, M-Pesa, or card. Walk straight past street touts to Zentech Electronics Kenya, The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038, or tap Shop below for same-day Nairobi dispatch.`,
  },
  {
    id: 'gbp-d28',
    day: 28,
    cat: 'audio',
    handle: 'oraimo-obs-75d-boom-bass-speaker',
    exUk: false,
    body: `Oraimo OBS-75D Boom Bass Bluetooth Speaker — deep portable punch and dynamic LED party lighting built for campus rooms, road trips, and weekend picnics.

Engineered with Oraimo's Heavy Bass tuning and stable wireless pairing, the OBS-75D fills indoor rooms and outdoor hangouts with clean highs and resonant low end without weighing down your backpack. Long battery playtime and versatile playback inputs keep the playlist moving even when KPLC power goes out.

{{LIVE_PRICE_LINE}}

Every unit is genuine sealed Oraimo stock with authentic packaging — inspect the box, check the waterproof flaps, and verify serial details at our desk before paying. Visit Zentech Electronics Kenya at The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038, or tap Shop below for fast delivery across Kenya.`,
  },
  {
    id: 'gbp-d29',
    day: 29,
    cat: 'iphones',
    handle: 'iphone-11-dual-camera-a13-bionic-all-day-battery-life-6-1-inch-liquid-retina-hd-display',
    exUk: true,
    body: `Apple iPhone 11 (Ex-UK) in Nairobi — the most accessible entry point into genuine Apple video quality, Face ID security, and smooth A13 Bionic reliability.

With dual 12MP wide and ultrawide lenses capable of stabilized 4K 60fps recording, strong water resistance, and crisp 6.1-inch Liquid Retina color accuracy, the iPhone 11 remains a smart starter iPhone for campus students, budding TikTok creators, and secondary business lines on a tight budget.

{{LIVE_PRICE_LINE}}

Inspect and test Face ID, True Tone, front and rear cameras, audio, and clean iCloud status live at our counter before sending M-Pesa. Working iPhone and Samsung phones qualify for counter Trade-In valuation. Walk up to our Nairobi CBD shop at The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038 (Zentech Electronics Kenya), or tap Shop below for current iPhone 11 stock.`,
  },
  {
    id: 'gbp-d30',
    day: 30,
    cat: 'smartphones',
    handle: 'samsung-galaxy-s21-plus-6-7-amoled-8gb-ram-128gb-storage',
    exUk: true,
    body: `Samsung Galaxy S21+ (Renewed 128GB / 256GB) in Nairobi — flagship 6.7-inch 120Hz Dynamic AMOLED 2X smoothness and 8GB RAM performance around KSh 30,000.

Instead of settling for a sluggish entry-level chip just to get a large screen, the Galaxy S21+ gives you real flagship glass-and-aluminum build quality, IP68 water resistance, 8K video capture, wireless charging, and Samsung DeX desktop mode in a sleek 6.7-inch chassis built to handle heavy daily apps cleanly.

{{LIVE_PRICE_LINE}}

Inspect and test the 120Hz display, ultrasonic fingerprint reader, triple cameras, and SIM signal live at our desk before paying. Bringing a working Samsung or iPhone? Ask for a counter Trade-In valuation at Zentech Electronics Kenya, The Bazaar Plaza, Moi Avenue, 10th Floor, Wing A, Suite 1038, or tap Shop below.`,
  },
];

// Preflight uniqueness & policy validator
function splitSentences(text) {
  return text
    .replace(/\{\{LIVE_PRICE_LINE\}\}/g, '')
    .split(/[.!?\n]+/)
    .map((s) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((s) => s.split(' ').length >= 9);
}

const errors = [];
const sentenceOwner = new Map();

for (const p of POSTS) {
  const clean = p.body.replace(/\{\{LIVE_PRICE_LINE\}\}/g, '');
  if (clean.length < 750 || clean.length > 1380) {
    errors.push(`${p.id}: length ${clean.length} outside [750..1380] (leaves room for live price line <= 1500 GBP max)`);
  }
  if (BANNED_RE.test(clean)) {
    errors.push(`${p.id}: banned word matched (${clean.match(BANNED_RE)[0]})`);
  }
  if (PHONE_RE.test(clean)) {
    errors.push(`${p.id}: raw phone number detected in GBP body`);
  }
  if (p.exUk && /\bunbox/i.test(clean)) {
    errors.push(`${p.id}: "unbox" forbidden on Ex-UK/Renewed item`);
  }
  for (const s of splitSentences(clean)) {
    if (sentenceOwner.has(s) && sentenceOwner.get(s) !== p.id) {
      errors.push(`Overlap (>=9 words) between ${sentenceOwner.get(s)} and ${p.id}: "${s}"`);
    } else {
      sentenceOwner.set(s, p.id);
    }
  }
}

if (errors.length) {
  console.error('PREFLIGHT FAILED:\n' + errors.join('\n'));
  process.exit(1);
}

const bank = {
  generatedAt: new Date().toISOString(),
  totalPosts: POSTS.length,
  cadence: '1/day at 10:00 EAT (07:00 UTC) — 30 days autonomous via GitHub Actions',
  items: POSTS,
};

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, JSON.stringify(bank, null, 2));
console.log(`PREFLIGHT PASSED: ${POSTS.length} bespoke GBP posts | 0 overlaps | 0 banned words | 0 phone numbers | Saved: ${OUT_PATH}`);
