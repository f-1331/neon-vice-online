// 1986 GTA Vice City Real Economy: Ownable Empire Properties, VIP Rides & 5 Pink Mission Start Markers (1.8km Mega-Archipelago)

export const PROPERTIES = [
  {
    id: 'prop-oceanview',
    name: 'Ocean View Penthouse Suite',
    district: 'Ocean Beach',
    cost: 1500,
    incomePerCycle: 25,
    perk: '+$25 every 45s • Free full heal at Ocean View Save Cassette',
    x: 250,
    z: 148,
    color: '#ff5fa2',
  },
  {
    id: 'prop-cherry',
    name: 'Cherry Popper Ice Cream',
    district: 'Little Havana',
    cost: 2500,
    incomePerCycle: 45,
    perk: '+$45 every 45s • Passive street distribution cash',
    x: -250,
    z: 148,
    color: '#f472b6',
  },
  {
    id: 'prop-kaufman',
    name: 'Kaufman Cabs Depot',
    district: 'Little Haiti',
    cost: 3000,
    incomePerCycle: 60,
    perk: '+$60 every 45s • 2x Taxi Driver Fare payouts',
    x: -362,
    z: -102,
    color: '#facc15',
  },
  {
    id: 'prop-sunshine',
    name: 'Sunshine Autos Showroom',
    district: 'Little Havana',
    cost: 4500,
    incomePerCycle: 85,
    perk: '+$85 every 45s • Free Pay n Spray repairs & paint jobs',
    x: -362,
    z: 148,
    color: '#00f0ff',
  },
  {
    id: 'prop-printworks',
    name: 'Vice City Print Works',
    district: 'Little Havana',
    cost: 6000,
    incomePerCycle: 115,
    perk: '+$115 every 45s • High-yield Vice City cash operation',
    x: -362,
    z: 20,
    color: '#38bdf8',
  },
  {
    id: 'prop-malibu',
    name: 'The Malibu Club',
    district: 'Vice Point',
    cost: 8000,
    incomePerCycle: 155,
    perk: '+$155 every 45s • +50% Bonus on Story & Vigilante rewards',
    x: 250,
    z: -102,
    color: '#c084fc',
  },
  {
    id: 'prop-vercetti',
    name: 'Vercetti Estate Mansion',
    district: 'Starfish Island',
    cost: 12000,
    incomePerCycle: 210,
    perk: '+$210 every 45s • Undisputed Kingpin of Vice City',
    x: 0,
    z: 38,
    color: '#ffd84d',
  },
  {
    id: 'prop-grand-casino',
    name: 'Vice Grand Casino',
    district: 'Paradise Casino Strip',
    cost: 14000,
    incomePerCycle: 245,
    perk: '+$245 every 45s • Paradise Island High-Roller Fast Travel',
    x: 938,
    z: -275,
    color: '#ff2a85',
  },
  {
    id: 'prop-royal-casino',
    name: 'Royal Vice Casino',
    district: 'North Bay Resort Keys',
    cost: 16500,
    incomePerCycle: 280,
    perk: '+$280 every 45s • North Bay Resort Keys VIP Empire HQ',
    x: 305,
    z: -1004,
    color: '#00f0ff',
  },
];

export const TACTICAL_GEAR_ITEMS = [
  { id: 'medkit', name: 'First Aid Medkit', cost: 120, desc: 'Restores full 100 HP immediately.' },
  { id: 'armor', name: 'Street Kevlar Vest', cost: 220, desc: 'Refills 100 Body Armor against gunfire.' },
  { id: 'heavy_armor', name: 'SWAT Titanium Plate', cost: 480, desc: 'Overcharges Body Armor to 150 HP for heavy raids!' },
  { id: 'ammo', name: 'Full 6-Weapon Ammo Crate', cost: 140, desc: 'Refills full mag + reserve ammo for all owned guns.' },
  { id: 'jerrycan', name: '20L Emergency Fuel Jerrycan', cost: 60, desc: 'Instantly refills your active or nearest vehicle to 100% fuel!' },
  { id: 'nitro', name: 'Twin-Bottle Nitrous Refill', cost: 110, desc: 'Instant 100% Turbo Nitro boost refill.' },
  { id: 'energy_drink', name: '1986 Vice Cola Turbo', cost: 95, desc: '45-second adrenaline rush: +25% on-foot sprint speed!' },
  { id: 'bribe', name: 'VCPD Precinct Bribe Call', cost: 350, desc: 'Clears all active Wanted Stars immediately.' },
  { id: 'bodyguard_pager', name: 'Hire Lance Vance Bodyguard', cost: 650, desc: 'Spawns a live 3D armed AI Bodyguard defending you for 90s!' },
];

export const DESIGNER_OUTFITS_SHOP = [
  { id: 'outfit-tommy-hawaiian', outfitId: 'tommy-hawaiian', name: 'Tommy Hawaiian Classic', cost: 0, color: '#06b6d4', desc: 'Signature 1986 Ocean Beach turquoise palm shirt.' },
  { id: 'outfit-beach-shorts', outfitId: 'beach-shorts', name: 'Ocean Beach Lifeguard', cost: 180, color: '#fb7185', desc: 'Coral tank shirt, teal beach shorts & crisp white sneakers.' },
  { id: 'outfit-vice-white', outfitId: 'vice-white', name: 'Vice White Linen Suit', cost: 350, color: '#f8fafc', desc: 'Crisp Miami pinstripe blazer & pastel tee.' },
  { id: 'outfit-neon-pink', outfitId: 'neon-pink', name: 'Ocean Drive Neon Pink', cost: 420, color: '#ff2a85', desc: 'High-roller Malibu Club nightlife blazer.' },
  { id: 'outfit-miami-cyan', outfitId: 'miami-cyan', name: 'Miami Cyan Cruiser', cost: 480, color: '#00f0ff', desc: 'Electric synthwave Riviera resort fit.' },
  { id: 'outfit-biker-leather', outfitId: 'biker-leather', name: 'V-Rock Leather Biker', cost: 540, color: '#dc2626', desc: 'Black leather biker jacket, crimson tee, dark jeans & combat boots.' },
  { id: 'outfit-golf-club', outfitId: 'golf-club', name: 'Leaf Links Country Club', cost: 620, color: '#6ee7b7', desc: 'Mint country club polo, cream slacks & pastel loafers.' },
  { id: 'outfit-sunset-gold', outfitId: 'sunset-gold', name: 'Sunset Gold Kingpin', cost: 950, color: '#ffd84d', desc: 'Starfish Island boss tailored gold-accent suit.' },
  { id: 'outfit-midnight-purple', outfitId: 'midnight-purple', name: 'Midnight Syndicate VIP', cost: 1250, color: '#a855f7', desc: 'Elite Starlight Vault dark velvet tuxedo.' },
  { id: 'outfit-tuxedo-boss', outfitId: 'tuxedo-boss', name: 'Vercetti Estate Tuxedo', cost: 1650, color: '#facc15', desc: 'Jet-black Estate tuxedo, crisp white shirt & gold bowtie trim.' },
];

export const HAIR_STYLES_SHOP = [
  { id: 'hair-pompadour', hairStyle: 'pompadour', name: '1986 Tommy Pompadour', cost: 0, desc: 'Iconic 1986 swept-back Vice City pompadour crest.' },
  { id: 'hair-bald', hairStyle: 'bald', name: 'Clean Shaved', cost: 60, desc: 'Sleek razor-shaved scalp built for tropical heat.' },
  { id: 'hair-buzz', hairStyle: 'buzz', name: 'Tactical Buzz Cut', cost: 75, desc: 'Tight military buzz cut for Vice Point operations.' },
  { id: 'hair-slickback', hairStyle: 'slickback', name: 'Wall Street Slick-Back', cost: 110, desc: 'High-gloss gelled-back 1986 executive style.' },
  { id: 'hair-afro', hairStyle: 'afro', name: '80s Retro Afro', cost: 140, desc: 'Voluminous 1980s Ocean Beach disco afro.' },
  { id: 'hair-mohawk', hairStyle: 'mohawk', name: 'Vice Punk Mohawk', cost: 160, desc: 'Spiked V-Rock downtown punk fin ridge.' },
  { id: 'hair-long-wave', hairStyle: 'long-wave', name: 'Miami Surfer Waves', cost: 180, desc: 'Flowing feathered 1986 surfer side & back locks.' },
];

export const HAIR_COLORS_SHOP = [
  { id: 'haircolor-jet-black', hairColor: '#1c1512', color: '#1c1512', name: 'Jet Black', cost: 0, desc: 'Classic 1986 midnight raven black.' },
  { id: 'haircolor-espresso', hairColor: '#5c3a21', color: '#5c3a21', name: 'Espresso Brown', cost: 55, desc: 'Rich Little Havana roasted espresso.' },
  { id: 'haircolor-bleach-blonde', hairColor: '#eab308', color: '#eab308', name: 'Bleach Blonde', cost: 80, desc: 'Sun-bleached Ocean Beach surfer blonde.' },
  { id: 'haircolor-crimson-punk', hairColor: '#dc2626', color: '#dc2626', name: 'Crimson Punk', cost: 95, desc: 'Electric V-Rock stage crimson dye.' },
  { id: 'haircolor-cyber-cyan', hairColor: '#00f0ff', color: '#00f0ff', name: 'Cyber Cyan', cost: 110, desc: 'Neon Malibu Club synthwave cyan.' },
  { id: 'haircolor-silver-fox', hairColor: '#e2e8f0', color: '#e2e8f0', name: 'Silver Fox', cost: 120, desc: 'Distinguished Starfish Island platinum silver.' },
];

export const ACCESSORIES_SHOP = [
  { id: 'acc-aviators', accessoryId: 'aviators', name: '1986 Wayfarer Aviators', cost: 0, color: '#eab308', desc: 'Signature 1986 gold-bridge Wayfarer sunglasses.' },
  { id: 'acc-none', accessoryId: 'none', name: 'No Eyewear / Clean', cost: 0, color: '#94a3b8', desc: 'Clean unshaded look with zero eyewear.' },
  { id: 'acc-neon-visor', accessoryId: 'neon-visor', name: 'Ocean Beach Neon Visor', cost: 160, color: '#00f0ff', desc: 'Glowing cyan & hot-pink 1986 boardwalk visor.' },
  { id: 'acc-gold-chain', accessoryId: 'gold-chain', name: 'Miami 24K Gold Chain', cost: 240, color: '#facc15', desc: 'Heavy 24K Miami Cuban gold chain + aviators.' },
  { id: 'acc-fedora', accessoryId: 'fedora', name: 'Vice Panama Fedora Hat', cost: 290, color: '#f8fafc', desc: 'Crisp Panama fedora with synthwave ribbon + aviators.' },
];

export const PLAYER_PERKS_SHOP = [
  { id: 'perk_stamina', name: 'Cardio Sprinter', cost: 600, desc: 'Permanent +18% faster on-foot sprint speed across Vice City.' },
  { id: 'perk_gunsmith', name: 'Fast Hands Gunsmith', cost: 850, desc: 'Permanent 35% faster weapon reload speed on all firearms.' },
  { id: 'perk_driver', name: 'Street Racer Nitro', cost: 900, desc: 'Permanent 2x faster Nitrous recharge in every car & bike.' },
  { id: 'perk_hustler', name: 'Vice City Hustler', cost: 1400, desc: 'Permanent +25% bonus cash from all jobs, races & missions.' },
];

export const VICE_CHALLENGES = [
  { id: 'ch_drift', title: 'Drift 300m', desc: 'Slide sideways for 300m through Miami corners.', goal: 300, unit: 'm', reward: 120, type: 'drift' },
  { id: 'ch_speed', title: 'Reach 150 km/h', desc: 'Blast past 150 km/h on any Vice City road.', goal: 150, unit: 'km/h', reward: 95, type: 'speed' },
  { id: 'ch_climb', title: 'Climb Mt. Vice >35m', desc: 'Scale above 35m elevation in Mt. Vice Highlands.', goal: 35, unit: 'm', reward: 140, type: 'altitude' },
  { id: 'ch_casino', title: 'Win 1 Casino Bet', desc: 'Score a winning bet at any 1986 Vice Casino.', goal: 1, unit: 'win', reward: 110, type: 'casino' },
  { id: 'ch_brawl', title: 'Knockout 3 Street Brawlers', desc: 'Take down 3 street brawlers or hostiles.', goal: 3, unit: 'KO', reward: 130, type: 'knockout' },
];

export const WEAPON_SHOP_ITEMS = [
  {
    id: 'weapon-pistol',
    weaponId: 'pistol',
    name: 'Colt .45 Pistol',
    cost: 250,
    desc: 'Semi-auto 1986 sidearm. Reliable accuracy & fast reload.',
  },
  {
    id: 'weapon-smg',
    weaponId: 'smg',
    name: 'MAC-10 Submachine Gun',
    cost: 650,
    desc: 'Rapid-fire 32-round street sweeper. Great for drive-bys.',
  },
  {
    id: 'weapon-shotgun',
    weaponId: 'shotgun',
    name: 'Chrome Pump Shotgun',
    cost: 1150,
    desc: 'Devastating close-range spread that shreds armor & cars.',
  },
  {
    id: 'weapon-sniper',
    weaponId: 'sniper',
    name: 'PSG-1 Tactical Sniper',
    cost: 2200,
    desc: '6x optical laser zoom rifle with 2x headshot multiplier.',
  },
  {
    id: 'weapon-rpg',
    weaponId: 'rpg',
    name: 'RPG-7 Rocket Launcher',
    cost: 4200,
    desc: 'Heavy anti-vehicle & anti-chopper explosive launcher.',
  },
];

export const CASINO_LOCATIONS = [
  {
    id: 'casino-starlight',
    name: 'Starlight Ocean Casino',
    district: 'Ocean Beach',
    x: 282,
    z: 42,
    color: '#ffd84d',
  },
  {
    id: 'casino-grand',
    name: 'Vice Grand Casino',
    district: 'Paradise Casino Strip',
    x: 912,
    z: -275,
    color: '#ff2a85',
  },
  {
    id: 'casino-royal',
    name: 'Royal Vice Casino',
    district: 'North Bay Resort Keys',
    x: 305,
    z: -972,
    color: '#00f0ff',
  },
];

export const VIP_DELIVERIES = [
  {
    id: 'vip-pcj600',
    model: 'pcj600',
    name: 'Custom Neon PCJ-600',
    color: '#ff2a85',
    neon: '#00f0ff',
    cost: 600,
    desc: 'Instant curbside delivery of a tuned 1986 sportbike',
  },
  {
    id: 'vip-vcpd',
    model: 'vcpd',
    name: 'VCPD Pursuit Interceptor',
    color: '#f8fafc',
    neon: '#00f0ff',
    cost: 950,
    desc: 'Street-ready 1986 Vice City Police Cruiser with working siren & Vigilante mode',
  },
  {
    id: 'vip-banshee',
    model: 'stinger',
    name: 'Midnight Banshee Roadster',
    color: '#00d9ff',
    neon: '#ff2a85',
    cost: 1350,
    desc: 'Open-top 1986 twin-stripe roadster tuned for Ocean Drive sprints',
  },
  {
    id: 'vip-deluxo',
    model: 'cheetah',
    name: '1986 Deluxo Turbo Coupe',
    color: '#cbd5e1',
    neon: '#00f0ff',
    cost: 1450,
    desc: 'Brushed-steel synthwave coupe with razor-sharp cornering',
  },
  {
    id: 'vip-cheetah',
    model: 'cheetah',
    name: 'Scarlet Cheetah V12',
    color: '#dc2626',
    neon: '#ffb347',
    cost: 1500,
    desc: 'Iconic Testarossa supercar delivered right in front of you',
  },
  {
    id: 'vip-infernus',
    model: 'infernus',
    name: 'Gold Infernus Countach',
    color: '#fde047',
    neon: '#ff2a85',
    cost: 1800,
    desc: 'Top-speed wedge exotic with turbo nitro',
  },
  {
    id: 'vip-squalo',
    model: 'squalo',
    name: 'Squalo Offshore Speedboat',
    color: '#00f0ff',
    neon: '#ff2a85',
    cost: 3500,
    desc: 'High-speed offshore cigarette boat delivered into nearest Vice Bay water',
  },
  {
    id: 'vip-maverick',
    model: 'maverick',
    name: 'Vercetti Maverick Chopper',
    color: '#f8fafc',
    neon: '#ff2a85',
    cost: 5000,
    desc: 'Flyable private helicopter delivered on demand',
  },
  {
    id: 'vip-skimmer',
    model: 'skimmer',
    name: 'Escobar Skimmer Seaplane',
    color: '#f8fafc',
    neon: '#ffd84d',
    cost: 5500,
    desc: 'Flyable twin-pontoon 1986 seaplane capable of water & runway landings',
  },
  {
    id: 'vip-rhino',
    model: 'rhino',
    name: 'Armored Rhino Tank',
    color: '#4b5b3c',
    neon: '#ffb347',
    cost: 9500,
    desc: '100% bulletproof tank with explosive cannon & Vigilante mode',
  },
];

// Iconic glowing pink GTA Vice City street-level Mission Start Markers
export const MISSION_START_MARKERS = [
  { id: 'mk-ken', letter: 'L', chapterIndex: 0, label: 'K. Rosenberg & Co.', x: 282, z: 274, color: '#ff2a85' },
  { id: 'mk-cortez', letter: 'C', chapterIndex: 1, label: "Cortez's Yacht Pier 2", x: 132, z: 256, color: '#00f0ff' },
  { id: 'mk-malibu', letter: 'M', chapterIndex: 2, label: 'Malibu Club', x: 282, z: -102, color: '#c084fc' },
  { id: 'mk-diaz', letter: 'D', chapterIndex: 3, label: 'Starfish Island Mansion', x: 0, z: 68, color: '#ffb347' },
  { id: 'mk-vercetti', letter: 'V', chapterIndex: 4, label: 'Vercetti Estate Takeover', x: -16, z: 68, color: '#ffd84d' },
];

// 1986 Vice Customs Vehicle Tuning & Respray Catalog
export const VEHICLE_CUSTOMS_UPGRADES = [
  {
    id: 'respray',
    name: '1986 Metallic Respray',
    cost: 150,
    desc: 'Fresh gloss paint job & dent repair in your chosen Miami color.',
  },
  {
    id: 'underglow',
    name: 'Neon Underglow Kit',
    cost: 250,
    desc: 'Permanent glowing 1986 synthwave underbody neon strip.',
  },
  {
    id: 'bulletproof_tires',
    name: 'Bulletproof Kevlar Tires',
    cost: 600,
    desc: '100% immune to VCPD 3+ Star Spike Strips & tire blowouts.',
  },
  {
    id: 'armor',
    name: 'Reinforced Chassis Armor',
    cost: 750,
    desc: 'Upgrades vehicle durability to 160 Max HP & repairs engine.',
  },
  {
    id: 'turbo',
    name: 'Twin-Turbo V12 Tune',
    cost: 900,
    desc: '+18% top speed & acceleration boost with louder exhaust pops.',
  },
];

export const CUSTOMS_PAINT_SWATCHES = [
  { id: 'vice-pink', name: 'Vice Pink', color: '#ff2a85', neon: '#ff5fa2' },
  { id: 'miami-cyan', name: 'Miami Cyan', color: '#00d9ff', neon: '#00f0ff' },
  { id: 'testarossa-red', name: 'Crimson Red', color: '#dc2626', neon: '#ff5555' },
  { id: 'sunset-gold', name: 'Sunset Gold', color: '#f59e0b', neon: '#ffd84d' },
  { id: 'pearl-white', name: 'Cocaine White', color: '#f8fafc', neon: '#38bdf8' },
  { id: 'emerald-gt', name: 'Emerald GT', color: '#10b981', neon: '#34d399' },
  { id: 'sunset-orange', name: 'Miami Orange', color: '#f97316', neon: '#fb923c' },
  { id: 'midnight-black', name: 'Midnight Stealth', color: '#18181b', neon: '#c084fc' },
];
