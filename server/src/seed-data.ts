import type { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './auth';
import { config } from './config';
import { computeTotals } from './lib/totals';

interface SeedProduct {
  slug: string;
  name: string;
  category: string;
  priceCents: number;
  stock: number;
  featured?: boolean;
  description: string;
  specs: [string, string][];
}

const categories = [
  { name: 'Audio', slug: 'audio', description: 'Headphones, earbuds, speakers and mics that sound as good as they look.' },
  { name: 'Phones', slug: 'phones', description: 'Smartphones for every kind of day — from flagship power to rugged reliability.' },
  { name: 'Computing', slug: 'computing', description: 'Laptops, monitors, keyboards and storage to power your desk setup.' },
  { name: 'Wearables', slug: 'wearables', description: 'Smartwatches, fitness bands, rings and glasses that keep up with you.' },
  { name: 'Accessories', slug: 'accessories', description: 'Chargers, power banks, cables and cases — the small stuff that matters.' },
  { name: 'Smart Home', slug: 'smarthome', description: 'Speakers, lighting, cameras and plugs for a smarter home.' },
];

const products: SeedProduct[] = [
  // ---------- Audio ----------
  {
    slug: 'aurora-pro-anc-headphones',
    name: 'Aurora Pro ANC Headphones',
    category: 'audio',
    priceCents: 2490000,
    stock: 18,
    featured: true,
    description:
      'Silence the commute with adaptive active noise cancellation and 40 hours of battery life. Plush memory-foam ear cushions, multipoint Bluetooth 5.4 and a fold-flat travel case make the Aurora Pro an easy everyday carry.',
    specs: [
      ['Driver', '40 mm dynamic'],
      ['Battery', 'Up to 40 hours (ANC on)'],
      ['Connectivity', 'Bluetooth 5.4 · multipoint'],
      ['Charging', 'USB-C fast charge (10 min = 5 hrs)'],
      ['Noise cancelling', 'Adaptive ANC with transparency mode'],
      ['Weight', '268 g'],
    ],
  },
  {
    slug: 'pulse-buds-wireless-earbuds',
    name: 'Pulse Buds Wireless Earbuds',
    category: 'audio',
    priceCents: 890000,
    stock: 46,
    featured: true,
    description:
      'Pocket-sized buds with rich bass, clear call quality and 28 hours of total playtime with the case. IPX5 sweat resistance and wireless charging keep up with workouts and long days.',
    specs: [
      ['Playtime', '7 hrs buds + 21 hrs case'],
      ['Water resistance', 'IPX5'],
      ['Charging', 'USB-C + Qi wireless'],
      ['Modes', 'ANC · Transparency · Off'],
      ['Fit', 'Three sizes of silicone tips'],
    ],
  },
  {
    slug: 'boombox-mini-bluetooth-speaker',
    name: 'BoomBox Mini Bluetooth Speaker',
    category: 'audio',
    priceCents: 590000,
    stock: 34,
    description:
      'Big, room-filling sound from a speaker that fits in your palm. Fourteen hours of playtime, IP67 dust and waterproofing and stereo pairing make it the go-to for kitchens, parks and road trips.',
    specs: [
      ['Output', '16 W stereo'],
      ['Battery', 'Up to 14 hours'],
      ['Water resistance', 'IP67 dust and waterproof'],
      ['Connectivity', 'Bluetooth 5.3'],
      ['Stereo pairing', 'Pair two for true stereo'],
    ],
  },
  {
    slug: 'studiocast-usb-microphone',
    name: 'StudioCast USB Microphone',
    category: 'audio',
    priceCents: 1290000,
    stock: 14,
    description:
      'Broadcast-ready audio with zero setup: plug the StudioCast into any USB-C port and start recording. A cardioid condenser capsule and built-in shock mount keep voices warm and background noise out.',
    specs: [
      ['Capsule', 'Cardioid condenser'],
      ['Sample rate', '24-bit / 96 kHz'],
      ['Monitoring', '3.5 mm headphone jack'],
      ['Mount', '5/8" thread + desk stand'],
      ['Connection', 'USB-C'],
    ],
  },
  // ---------- Phones ----------
  {
    slug: 'nova-x5-smartphone',
    name: 'Nova X5 Smartphone',
    category: 'phones',
    priceCents: 6990000,
    stock: 12,
    featured: true,
    description:
      'The Nova X5 pairs a 6.7-inch 120 Hz OLED display with a 50 MP triple camera system and all-day battery. Fast charging takes it from empty to 60% in half an hour.',
    specs: [
      ['Display', '6.7" LTPO OLED · 120 Hz'],
      ['Camera', '50 MP main + 12 MP ultrawide + 8 MP telephoto'],
      ['Battery', '5,000 mAh · 65 W fast charge'],
      ['Storage', '256 GB'],
      ['Water resistance', 'IP68'],
    ],
  },
  {
    slug: 'nova-lite-4-smartphone',
    name: 'Nova Lite 4 Smartphone',
    category: 'phones',
    priceCents: 3990000,
    stock: 20,
    description:
      "Everything you need in a phone, nothing you don't. A vivid 6.4-inch display, dependable 48 MP camera and two-day battery in a lightweight frame.",
    specs: [
      ['Display', '6.4" AMOLED · 90 Hz'],
      ['Camera', '48 MP main + 8 MP ultrawide'],
      ['Battery', '5,200 mAh · 33 W fast charge'],
      ['Storage', '128 GB'],
      ['Water resistance', 'IP54'],
    ],
  },
  {
    slug: 'orbit-foldable-phone',
    name: 'Orbit Foldable Phone',
    category: 'phones',
    priceCents: 8990000,
    stock: 12,
    description:
      'Open up to a 7.6-inch canvas for multitasking, or fold it down to a pocketable 6.2-inch phone. The redesigned hinge is rated for 400,000 folds.',
    specs: [
      ['Main display', '7.6" foldable AMOLED'],
      ['Cover display', '6.2" AMOLED'],
      ['Camera', '50 MP main + 12 MP ultrawide'],
      ['Battery', '4,600 mAh'],
      ['Hinge', 'Rated for 400,000 folds'],
    ],
  },
  {
    slug: 'volt-rugged-phone',
    name: 'Volt Rugged Phone',
    category: 'phones',
    priceCents: 3490000,
    stock: 16,
    description:
      'Built for job sites, trails and everything in between. Mil-spec drop protection, IP69K water resistance and a huge 6,500 mAh battery that shrugs off weekend adventures.',
    specs: [
      ['Display', '6.6" IPS · 120 Hz'],
      ['Durability', 'MIL-STD-810H · IP69K'],
      ['Battery', '6,500 mAh'],
      ['Camera', '64 MP main'],
      ['Extras', 'Programmable action button'],
    ],
  },
  // ---------- Computing ----------
  {
    slug: 'slate-book-14-laptop',
    name: 'Slate Book 14 Laptop',
    category: 'computing',
    priceCents: 10990000,
    stock: 8,
    featured: true,
    description:
      'An all-day ultrabook with a 14-inch 2.8K display, a whisper-quiet keyboard and 16 GB of memory. At 1.19 kg it disappears into a backpack, yet handles spreadsheets, code and creative work without breaking a sweat.',
    specs: [
      ['Display', '14" 2.8K OLED · 90 Hz'],
      ['Processor', '8-core · up to 4.8 GHz'],
      ['Memory', '16 GB LPDDR5'],
      ['Storage', '512 GB NVMe SSD'],
      ['Battery', 'Up to 15 hours'],
      ['Weight', '1.19 kg'],
    ],
  },
  {
    slug: 'k87-mechanical-keyboard',
    name: 'K87 Mechanical Keyboard',
    category: 'computing',
    priceCents: 1190000,
    stock: 6,
    featured: true,
    description:
      'A compact 75% mechanical keyboard with hot-swappable tactile switches, double-shot PBT keycaps and a gasket-mounted plate for a soft, satisfying feel. Connect over USB-C, 2.4 GHz or Bluetooth.',
    specs: [
      ['Layout', '75% · 87 keys'],
      ['Switches', 'Hot-swappable tactile'],
      ['Keycaps', 'Double-shot PBT'],
      ['Connectivity', 'USB-C · 2.4 GHz · Bluetooth 5.1'],
      ['Battery', '4,000 mAh (up to 3 weeks)'],
    ],
  },
  {
    slug: 'glide-wireless-mouse',
    name: 'Glide Wireless Mouse',
    category: 'computing',
    priceCents: 390000,
    stock: 52,
    description:
      'A sculpted, featherweight mouse with a 26K optical sensor and silent clicks. Nine weeks of battery on a single AA and three-device switching.',
    specs: [
      ['Sensor', '26,000 DPI optical'],
      ['Weight', '78 g'],
      ['Connectivity', '2.4 GHz + Bluetooth'],
      ['Battery', 'Up to 9 weeks (AA)'],
      ['Buttons', '6 programmable'],
    ],
  },
  {
    slug: 'vista-27-4k-monitor',
    name: 'Vista 27" 4K Monitor',
    category: 'computing',
    priceCents: 4290000,
    stock: 10,
    featured: true,
    description:
      'A 27-inch 4K IPS panel with 98% DCI-P3 colour and a single-cable USB-C hub. 96 W power delivery keeps your laptop charged while you work.',
    specs: [
      ['Panel', '27" IPS · 4K UHD'],
      ['Colour', '98% DCI-P3 · HDR400'],
      ['Refresh rate', '60 Hz'],
      ['Ports', 'USB-C 96 W · 2× HDMI 2.1 · DisplayPort 1.4'],
      ['Ergonomics', 'Height · tilt · pivot · swivel'],
    ],
  },
  {
    slug: 'portable-ssd-1tb',
    name: 'Portable SSD 1TB',
    category: 'computing',
    priceCents: 1090000,
    stock: 28,
    description:
      'Transfer a 4K movie in seconds with read speeds up to 1,050 MB/s. The palm-sized, shock-resistant body survives drops and comes with a USB-C cable.',
    specs: [
      ['Capacity', '1 TB'],
      ['Read speed', 'Up to 1,050 MB/s'],
      ['Write speed', 'Up to 1,000 MB/s'],
      ['Interface', 'USB 3.2 Gen 2'],
      ['Durability', 'Shock-resistant · 2 m drop tested'],
    ],
  },
  // ---------- Wearables ----------
  {
    slug: 'pulse-watch-s2',
    name: 'Pulse Watch S2',
    category: 'wearables',
    priceCents: 1990000,
    stock: 22,
    featured: true,
    description:
      'Track workouts, sleep, heart rate and recovery from a bright always-on AMOLED display. Ten days of battery and 5 ATM water resistance make it a true week-long companion.',
    specs: [
      ['Display', '1.43" AMOLED always-on'],
      ['Battery', 'Up to 10 days'],
      ['Health', 'Heart rate · SpO2 · sleep · stress'],
      ['Water resistance', '5 ATM'],
      ['GPS', 'Dual-band'],
    ],
  },
  {
    slug: 'trail-fit-band',
    name: 'Trail Fit Band',
    category: 'wearables',
    priceCents: 690000,
    stock: 40,
    description:
      "A slim, comfortable band that quietly tracks steps, sleep, heart rate and stress. Two weeks of battery and a bright colour display you'll actually enjoy checking.",
    specs: [
      ['Display', '1.5" AMOLED'],
      ['Battery', 'Up to 14 days'],
      ['Sensors', 'Heart rate · SpO2 · accelerometer'],
      ['Water resistance', '5 ATM'],
      ['Workout modes', '60+'],
    ],
  },
  {
    slug: 'aura-sleep-ring',
    name: 'Aura Sleep Ring',
    category: 'wearables',
    priceCents: 2490000,
    stock: 5,
    description:
      'A titanium smart ring that tracks sleep stages, heart rate and temperature overnight — and tells you how ready you are for the day. Four to six days of battery in a feather-light 4 g shell.',
    specs: [
      ['Material', 'Aerospace titanium'],
      ['Weight', '4 g'],
      ['Battery', '4–6 days'],
      ['Sensors', 'Heart rate · temperature · movement'],
      ['Sizes', 'US 6–13'],
    ],
  },
  {
    slug: 'lumen-ar-glasses',
    name: 'Lumen AR Glasses',
    category: 'wearables',
    priceCents: 3490000,
    stock: 9,
    featured: true,
    description:
      'Put a 120-inch virtual screen in front of your eyes for movies, work or gaming. The tinted lenses also work as everyday sunglasses, and the open-ear speakers keep you aware of your surroundings.',
    specs: [
      ['Display', 'Micro-OLED · 1080p per eye'],
      ['Field of view', '46°'],
      ['Audio', 'Open-ear speakers + mics'],
      ['Battery', 'Up to 4 hours'],
      ['Connectivity', 'USB-C · Bluetooth 5.2'],
    ],
  },
  // ---------- Accessories ----------
  {
    slug: 'volt-65w-gan-charger',
    name: 'Volt 65W GaN Charger',
    category: 'accessories',
    priceCents: 450000,
    stock: 60,
    description:
      'One tiny brick for laptop, phone and earbuds. Gallium nitride internals deliver 65 W from two USB-C ports and one USB-A port, with foldable prongs for travel.',
    specs: [
      ['Output', '65 W total'],
      ['Ports', '2× USB-C · 1× USB-A'],
      ['Technology', 'GaN III'],
      ['Foldable prongs', 'Yes'],
      ['Safety', 'Over-current and over-heat protection'],
    ],
  },
  {
    slug: 'powercore-20k-power-bank',
    name: 'PowerCore 20K Power Bank',
    category: 'accessories',
    priceCents: 550000,
    stock: 38,
    description:
      'Two full days of phone battery in a pocketable shell. 20,000 mAh, 30 W USB-C output and a handy digital charge indicator.',
    specs: [
      ['Capacity', '20,000 mAh'],
      ['Output', '30 W USB-C PD · 18 W USB-A'],
      ['Recharge', '~3 hours at 30 W'],
      ['Display', 'LED charge indicator'],
      ['Weight', '362 g'],
    ],
  },
  {
    slug: 'braided-usb-c-cable',
    name: 'Braided USB-C Cable (2 m)',
    category: 'accessories',
    priceCents: 150000,
    stock: 120,
    description:
      'A tough 100 W cable with a tightly braided nylon sheath rated for 30,000 bends. Two metres of reach for charging from the couch.',
    specs: [
      ['Length', '2 m'],
      ['Power', 'Up to 100 W (20 V / 5 A)'],
      ['Data', 'USB 2.0 · 480 Mbps'],
      ['Sheath', 'Braided nylon'],
      ['Testing', '30,000-bend rated'],
    ],
  },
  {
    slug: 'shield-phone-case',
    name: 'Shield Phone Case',
    category: 'accessories',
    priceCents: 250000,
    stock: 75,
    description:
      'A slim case with raised camera lips, reinforced corners and a soft-touch finish. MagSafe-compatible magnets snap accessories into place.',
    specs: [
      ['Compatibility', 'Nova X5 & Nova Lite 4'],
      ['Drop protection', 'Up to 2 m'],
      ['Magnets', 'MagSafe compatible'],
      ['Material', 'TPU + polycarbonate'],
      ['Finish', 'Soft-touch matte'],
    ],
  },
  // ---------- Smart Home ----------
  {
    slug: 'halo-smart-speaker',
    name: 'Halo Smart Speaker',
    category: 'smarthome',
    priceCents: 990000,
    stock: 26,
    description:
      'Room-filling 360° sound with a built-in voice assistant for music, timers and smart home control. Pair two for stereo, or group them around the house.',
    specs: [
      ['Sound', '360° · 25 W woofer + dual tweeters'],
      ['Assistant', 'Built-in voice assistant'],
      ['Connectivity', 'Wi-Fi 6 · Bluetooth 5.3'],
      ['Multi-room', 'Stereo pairing and groups'],
      ['Privacy', 'Hardware microphone mute switch'],
    ],
  },
  {
    slug: 'glow-smart-bulb-pack',
    name: 'Glow Smart Bulb Pack (4)',
    category: 'smarthome',
    priceCents: 350000,
    stock: 55,
    description:
      'Four colour-changing LED bulbs with 16 million colours and adjustable white temperatures. No hub needed — connect straight to Wi-Fi.',
    specs: [
      ['Pack size', '4 bulbs'],
      ['Brightness', '800 lumens each'],
      ['Colours', '16 million RGB + tunable white'],
      ['Connectivity', 'Wi-Fi 2.4 GHz'],
      ['Lifespan', '25,000 hours'],
    ],
  },
  {
    slug: 'guardcam-indoor-camera',
    name: 'GuardCam Indoor Camera',
    category: 'smarthome',
    priceCents: 790000,
    stock: 24,
    description:
      'A 2K indoor security camera with a 360° pan and tilt view, colour night vision and smart motion alerts. Two-way audio lets you check in from anywhere.',
    specs: [
      ['Resolution', '2K (2304 × 1296)'],
      ['Field of view', '360° pan · 110° tilt'],
      ['Night vision', 'Colour + infrared'],
      ['Audio', 'Two-way with noise cancellation'],
      ['Storage', 'microSD up to 256 GB · cloud'],
    ],
  },
  {
    slug: 'smart-plug-mini',
    name: 'Smart Plug Mini',
    category: 'smarthome',
    priceCents: 190000,
    stock: 90,
    description:
      "Turn any lamp or appliance into a smart one. Schedule it, control it by voice or set a timer — all from a plug that doesn't block the other outlet.",
    specs: [
      ['Max load', '15 A · 1,800 W'],
      ['Connectivity', 'Wi-Fi 2.4 GHz'],
      ['Scheduling', 'Schedules and away timers'],
      ['Voice control', 'Works with major assistants'],
      ['Size', '40 × 40 × 55 mm'],
    ],
  },
];

const coupons = [
  { code: 'SAVE10', percentOff: 10, minSubtotalCents: 0 },
  { code: 'WELCOME15', percentOff: 15, minSubtotalCents: 750000 },
  { code: 'EASE20', percentOff: 20, minSubtotalCents: 1500000 },
];

// Reviews keyed by product slug and author ('aarav' | 'maya').
const reviews: { slug: string; author: 'aarav' | 'maya'; rating: number; title: string; body: string; daysAgo: number }[] = [
  { slug: 'aurora-pro-anc-headphones', author: 'aarav', rating: 5, title: 'Better than I expected', body: 'The noise cancelling on my morning train is brilliant and the battery easily lasts my whole week.', daysAgo: 9 },
  { slug: 'aurora-pro-anc-headphones', author: 'maya', rating: 4, title: 'Comfy for long flights', body: 'Wore them for a six-hour flight and forgot they were on. Bass is a little polite, mids are lovely.', daysAgo: 7 },
  { slug: 'pulse-buds-wireless-earbuds', author: 'maya', rating: 5, title: 'Tiny but mighty', body: 'Bass is surprisingly punchy and they stay put during runs. The case is small enough for a coin pocket.', daysAgo: 4 },
  { slug: 'pulse-buds-wireless-earbuds', author: 'aarav', rating: 4, title: 'Great everyday buds', body: 'Calls sound clear and pairing was instant. I wish the case had a lanyard loop.', daysAgo: 6 },
  { slug: 'boombox-mini-bluetooth-speaker', author: 'aarav', rating: 5, title: 'Perfect kitchen speaker', body: 'Took it camping and it survived rain and sand. Plenty loud for a group of six.', daysAgo: 12 },
  { slug: 'studiocast-usb-microphone', author: 'maya', rating: 5, title: 'Podcast ready', body: 'Plugged it in and my recordings instantly sounded warmer. The headphone monitoring is a nice touch.', daysAgo: 2 },
  { slug: 'nova-x5-smartphone', author: 'aarav', rating: 5, title: 'Flagship feel at a fair price', body: 'Screen is gorgeous and it charges ridiculously fast. Camera handles night shots really well.', daysAgo: 15 },
  { slug: 'nova-x5-smartphone', author: 'maya', rating: 4, title: 'Great screen, good camera', body: 'Coming from an older phone the screen is a huge upgrade. Battery gets me through a full day easily.', daysAgo: 3 },
  { slug: 'nova-lite-4-smartphone', author: 'maya', rating: 4, title: 'Solid mid-range phone', body: 'Does everything I need — photos are good in daylight and the battery lasts two days.', daysAgo: 18 },
  { slug: 'slate-book-14-laptop', author: 'aarav', rating: 5, title: 'My new work machine', body: 'Light, quiet and the screen is stunning. Handled my dev setup and dozens of browser tabs fine.', daysAgo: 8 },
  { slug: 'slate-book-14-laptop', author: 'maya', rating: 5, title: 'Stunning display', body: "Carried it on a work trip and didn't miss a charger once. Keyboard is very comfortable.", daysAgo: 11 },
  { slug: 'k87-mechanical-keyboard', author: 'aarav', rating: 5, title: 'That typing feel', body: 'The gasket mount makes every keypress feel soft and the switches are easy to swap.', daysAgo: 7 },
  { slug: 'glide-wireless-mouse', author: 'maya', rating: 4, title: 'Comfy and precise', body: 'Silent clicks are a joy in the office. Slightly small for larger hands, but I like it.', daysAgo: 13 },
  { slug: 'vista-27-4k-monitor', author: 'aarav', rating: 4, title: 'Crisp 4K panel', body: 'Text is razor sharp and the USB-C charging works with my laptop. Speakers would have been nice, but the picture is excellent.', daysAgo: 20 },
  { slug: 'portable-ssd-1tb', author: 'maya', rating: 5, title: 'Tiny and fast', body: 'Copied a 30 GB project folder in under a minute.', daysAgo: 4 },
  { slug: 'pulse-watch-s2', author: 'aarav', rating: 4, title: 'Good battery, solid tracking', body: 'Easily lasts a week and a half between charges. GPS locks on quickly on runs.', daysAgo: 17 },
  { slug: 'trail-fit-band', author: 'maya', rating: 5, title: 'Lightweight and accurate', body: "I forget I'm wearing it. Sleep tracking matched my other devices closely.", daysAgo: 22 },
  { slug: 'aura-sleep-ring', author: 'aarav', rating: 4, title: 'Interesting sleep insights', body: 'It took a few nights to learn my baseline, now the readiness score is genuinely useful. Sizing kit was helpful.', daysAgo: 14 },
  { slug: 'lumen-ar-glasses', author: 'maya', rating: 5, title: 'Movie nights anywhere', body: 'The virtual screen is sharp and surprisingly comfortable for a two-hour film.', daysAgo: 9 },
  { slug: 'volt-65w-gan-charger', author: 'aarav', rating: 5, title: 'One charger for everything', body: 'Replaced three bricks in my backpack. Charges my laptop and phone at the same time.', daysAgo: 10 },
  { slug: 'powercore-20k-power-bank', author: 'maya', rating: 4, title: 'Weekend lifesaver', body: 'Charged my phone almost five times on a camping trip. A bit heavy but worth it.', daysAgo: 16 },
  { slug: 'braided-usb-c-cable', author: 'aarav', rating: 4, title: 'Feels indestructible', body: 'Thick braiding and the connectors snap in firmly. 2 m is just right.', daysAgo: 10 },
  { slug: 'shield-phone-case', author: 'maya', rating: 4, title: 'Slim and grippy', body: 'Survived a few drops already and works with my magnetic charger.', daysAgo: 6 },
  { slug: 'halo-smart-speaker', author: 'aarav', rating: 4, title: 'Good sound for the size', body: 'Room-filling enough for a living room and the mute switch is a nice touch.', daysAgo: 19 },
  { slug: 'glow-smart-bulb-pack', author: 'maya', rating: 5, title: 'Easy smart lighting', body: 'Set up all four in minutes with the app. Great colours for movie nights.', daysAgo: 12 },
  { slug: 'guardcam-indoor-camera', author: 'aarav', rating: 4, title: 'Clear picture, easy setup', body: '2K stream looks sharp on my phone and motion alerts arrive quickly.', daysAgo: 21 },
  { slug: 'smart-plug-mini', author: 'maya', rating: 4, title: 'Simple and reliable', body: "Used it to schedule the coffee maker and the holiday lights. Doesn't block the second outlet.", daysAgo: 15 },
];

const ADDRESS_AARAV = {
  fullName: 'Aarav Mehta',
  line1: '402, Sunrise Residency',
  line2: 'Linking Road, Bandra West',
  city: 'Mumbai',
  state: 'Maharashtra',
  postalCode: '400050',
  country: 'India',
  phone: '+91 98200 12345',
};

const ADDRESS_MAYA = {
  fullName: 'Maya Iyer',
  line1: '18, Lake View Apartments',
  line2: '100 Feet Road, Indiranagar',
  city: 'Bengaluru',
  state: 'Karnataka',
  postalCode: '560038',
  country: 'India',
  phone: '+91 98450 67890',
};

interface SeedOrder {
  user: 'aarav' | 'maya';
  status: 'paid' | 'shipped' | 'delivered' | 'cancelled';
  daysAgo: number;
  coupon?: string;
  items: { slug: string; quantity: number }[];
}

const orders: SeedOrder[] = [
  {
    user: 'aarav',
    status: 'delivered',
    daysAgo: 16,
    items: [
      { slug: 'aurora-pro-anc-headphones', quantity: 1 },
      { slug: 'volt-65w-gan-charger', quantity: 1 },
      { slug: 'braided-usb-c-cable', quantity: 2 },
    ],
  },
  {
    user: 'aarav',
    status: 'delivered',
    daysAgo: 12,
    coupon: 'SAVE10',
    items: [
      { slug: 'slate-book-14-laptop', quantity: 1 },
      { slug: 'k87-mechanical-keyboard', quantity: 1 },
    ],
  },
  {
    user: 'maya',
    status: 'shipped',
    daysAgo: 6,
    items: [
      { slug: 'nova-x5-smartphone', quantity: 1 },
      { slug: 'pulse-buds-wireless-earbuds', quantity: 1 },
      { slug: 'portable-ssd-1tb', quantity: 1 },
    ],
  },
  {
    user: 'maya',
    status: 'paid',
    daysAgo: 2,
    items: [
      { slug: 'pulse-watch-s2', quantity: 1 },
      { slug: 'studiocast-usb-microphone', quantity: 1 },
    ],
  },
  {
    user: 'aarav',
    status: 'cancelled',
    daysAgo: 8,
    items: [{ slug: 'orbit-foldable-phone', quantity: 1 }],
  },
];

export interface SeedSummary {
  categories: number;
  products: number;
  users: number;
  reviews: number;
  orders: number;
  coupons: number;
}

const daysAgoIso = (days: number, extraMinutes = 0) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000 + extraMinutes * 60 * 1000).toISOString();

export function seedDatabase(database: DatabaseSync): SeedSummary {
  database.exec('BEGIN IMMEDIATE');
  try {
    const run = (sql: string, ...params: (string | number | null)[]) => database.prepare(sql).run(...params);

    // Users
    const userIds: Record<string, number> = {};
    const adminId = Number(
      run(
        'INSERT INTO users (name, email, phone, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        'EaseCart Admin',
        config.adminEmail,
        null,
        hashPassword(config.adminPassword),
        'admin',
        daysAgoIso(90),
      ).lastInsertRowid,
    );
    userIds.admin = adminId;
    userIds.aarav = Number(
      run(
        'INSERT INTO users (name, email, phone, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        'Aarav Mehta',
        config.customerEmail,
        ADDRESS_AARAV.phone,
        hashPassword(config.customerPassword),
        'customer',
        daysAgoIso(60),
      ).lastInsertRowid,
    );
    userIds.maya = Number(
      run(
        'INSERT INTO users (name, email, phone, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        'Maya Iyer',
        config.mayaEmail,
        ADDRESS_MAYA.phone,
        hashPassword(config.mayaPassword),
        'customer',
        daysAgoIso(45),
      ).lastInsertRowid,
    );

    // Categories
    const categoryIds: Record<string, number> = {};
    for (const c of categories) {
      categoryIds[c.slug] = Number(
        run('INSERT INTO categories (name, slug, description) VALUES (?, ?, ?)', c.name, c.slug, c.description).lastInsertRowid,
      );
    }

    // Products (created_at staggered so "Newest" sorting is meaningful)
    const productIds: Record<string, number> = {};
    const productBySlug = new Map<string, SeedProduct>();
    products.forEach((p, index) => {
      productIds[p.slug] = Number(
        run(
          `INSERT INTO products (name, slug, description, category_id, price_cents, stock, image, specs, featured, active, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
          p.name,
          p.slug,
          p.description,
          categoryIds[p.category],
          p.priceCents,
          p.stock,
          '',
          JSON.stringify(p.specs.map(([key, value]) => ({ key, value }))),
          p.featured ? 1 : 0,
          daysAgoIso(45 - index),
        ).lastInsertRowid,
      );
      productBySlug.set(p.slug, p);
    });

    // Coupons
    const couponMap = new Map(coupons.map((c) => [c.code, c]));
    for (const c of coupons) {
      run('INSERT INTO coupons (code, percent_off, min_subtotal_cents, active) VALUES (?, ?, ?, 1)', c.code, c.percentOff, c.minSubtotalCents);
    }

    // Orders (seed history) — stock is decremented for paid/shipped/delivered orders
    const remainingStock = new Map(products.map((p) => [p.slug, p.stock]));
    for (const o of orders) {
      const items = o.items.map((item) => {
        const p = productBySlug.get(item.slug);
        if (!p) throw new Error(`Seed order references unknown product: ${item.slug}`);
        return { product: p, quantity: item.quantity, lineTotal: p.priceCents * item.quantity };
      });
      const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
      const coupon = o.coupon ? couponMap.get(o.coupon) : undefined;
      const totals = computeTotals(subtotal, coupon ? { code: coupon.code, percentOff: coupon.percentOff, minSubtotalCents: coupon.minSubtotalCents } : null);
      const userId = userIds[o.user];
      const address = o.user === 'aarav' ? ADDRESS_AARAV : ADDRESS_MAYA;
      const created = daysAgoIso(o.daysAgo);
      const paidAt = o.status === 'cancelled' ? null : daysAgoIso(o.daysAgo, 3);
      const updatedAt = daysAgoIso(Math.max(o.daysAgo - 2, 0), 30);

      const orderId = Number(
        run(
          `INSERT INTO orders (user_id, status, subtotal_cents, discount_cents, shipping_cents, tax_cents, total_cents, currency,
             coupon_code, shipping_address, customer_email, customer_name, payment_intent_id, created_at, paid_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          userId,
          o.status,
          totals.subtotalCents,
          totals.discountCents,
          totals.shippingCents,
          totals.taxCents,
          totals.totalCents,
          totals.currency,
          coupon?.code ?? null,
          JSON.stringify(address),
          o.user === 'aarav' ? config.customerEmail : config.mayaEmail,
          address.fullName,
          o.status === 'cancelled' ? null : `seed_pi_order_${o.daysAgo}`,
          created,
          paidAt,
          updatedAt,
        ).lastInsertRowid,
      );

      for (const item of items) {
        run(
          `INSERT INTO order_items (order_id, product_id, name, slug, image, unit_price_cents, quantity, line_total_cents)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          orderId,
          productIds[item.product.slug],
          item.product.name,
          item.product.slug,
          '',
          item.product.priceCents,
          item.quantity,
          item.lineTotal,
        );
        if (o.status !== 'cancelled') {
          remainingStock.set(item.product.slug, Math.max((remainingStock.get(item.product.slug) ?? 0) - item.quantity, 0));
        }
      }
    }
    for (const [slug, stock] of remainingStock) {
      run('UPDATE products SET stock = ? WHERE id = ?', stock, productIds[slug]);
    }

    // Reviews
    for (const r of reviews) {
      const pid = productIds[r.slug];
      const uid = userIds[r.author];
      if (!pid || !uid) throw new Error(`Seed review references unknown product/user: ${r.slug}/${r.author}`);
      run(
        'INSERT INTO reviews (product_id, user_id, rating, title, body, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        pid,
        uid,
        r.rating,
        r.title,
        r.body,
        daysAgoIso(r.daysAgo, 60),
      );
    }

    database.exec('COMMIT');
    return {
      categories: categories.length,
      products: products.length,
      users: 3,
      reviews: reviews.length,
      orders: orders.length,
      coupons: coupons.length,
    };
  } catch (err) {
    database.exec('ROLLBACK');
    throw err;
  }
}
