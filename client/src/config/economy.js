// 1986 Solmar Real Economy: Ownable Empire Properties, VIP Rides & 5 Pink Mission Start Markers (1.8km Mega-Archipelago)

export const PROPERTIES = [
  {
    id: 'prop-oceanview',
    name: 'Ocean View Penthouse Suite',
    district: 'Palmetto Beach',
    cost: 15000,
    incomePerCycle: 12,
    perk: '+$12 every 60s • Free full heal at Ocean View Save Cassette',
    x: 250,
    z: 148,
    color: '#ff5fa2',
  },
  {
    id: 'prop-cherry',
    name: 'Frosty Cone Ice Cream',
    district: 'Tamarind Heights',
    cost: 25000,
    incomePerCycle: 20,
    perk: '+$20 every 60s • Passive street distribution cash',
    x: -250,
    z: 148,
    color: '#f472b6',
  },
  {
    id: 'prop-kaufman',
    name: 'Bluebird Cabs Depot',
    district: 'Saffron Quarter',
    cost: 30000,
    incomePerCycle: 28,
    perk: '+$28 every 60s • 1.5x Taxi Driver Fare payouts',
    x: -362,
    z: -102,
    color: '#facc15',
  },
  {
    id: 'prop-sunshine',
    name: 'Gulfside Motors Showroom',
    district: 'Tamarind Heights',
    cost: 45000,
    incomePerCycle: 40,
    perk: '+$40 every 60s • Free Quick Coat repairs & paint jobs',
    x: -362,
    z: 148,
    color: '#00f0ff',
  },
  {
    id: 'prop-printworks',
    name: 'Solmar Press House',
    district: 'Tamarind Heights',
    cost: 60000,
    incomePerCycle: 55,
    perk: '+$55 every 60s • High-yield Solmar cash operation',
    x: -362,
    z: 20,
    color: '#38bdf8',
  },
  {
    id: 'prop-malibu',
    name: 'Club Meridian',
    district: 'Lantern Point',
    cost: 80000,
    incomePerCycle: 75,
    perk: '+$75 every 60s • +50% Bonus on Story & Vigilante rewards',
    x: 250,
    z: -102,
    color: '#c084fc',
  },
  {
    id: 'prop-vercetti',
    name: 'Marlow House Mansion',
    district: 'Orchid Key',
    cost: 120000,
    incomePerCycle: 100,
    perk: '+$100 every 60s • Undisputed Kingpin of Solmar',
    x: 0,
    z: 38,
    color: '#ffd84d',
  },
  {
    id: 'prop-grand-casino',
    name: 'Solmar Grand Casino',
    district: 'Paradise Casino Strip',
    cost: 140000,
    incomePerCycle: 120,
    perk: '+$120 every 60s • Paradise Island High-Roller Fast Travel',
    x: 938,
    z: -275,
    color: '#ff2a85',
  },
  {
    id: 'prop-royal-casino',
    name: 'Royal Solmar Casino',
    district: 'North Bay Resort Keys',
    cost: 165000,
    incomePerCycle: 140,
    perk: '+$140 every 60s • North Bay Resort Keys VIP Empire HQ',
    x: 305,
    z: -1004,
    color: '#00f0ff',
  },
];

export const TACTICAL_GEAR_ITEMS = [
  { id: 'medkit', name: 'First Aid Medkit', cost: 360, desc: 'Restores full 100 HP immediately.' },
  { id: 'armor', name: 'Street Armor Vest', cost: 660, desc: 'Refills 100 Body Armor against gunfire.' },
  { id: 'heavy_armor', name: 'SWAT Titanium Plate', cost: 1440, desc: 'Overcharges Body Armor to 150 HP for heavy raids!' },
  { id: 'pistol_ammo', name: 'Box of Pistol Rounds', cost: 45, desc: '48 rounds for the .45 pistol.' },
  { id: 'ammo', name: 'Full 6-Weapon Ammo Crate', cost: 420, desc: 'Refills full mag + reserve ammo for all owned guns.' },
  { id: 'jerrycan', name: '20L Emergency Fuel Jerrycan', cost: 180, desc: 'Adds 45% fuel to your active or nearest vehicle.' },
  { id: 'nitro', name: 'Twin-Bottle Nitrous Refill', cost: 330, desc: 'Instant 100% Turbo Nitro boost refill.' },
  { id: 'energy_drink', name: '1986 Solmar Cola Turbo', cost: 285, desc: '+25% Sprint & Infinite Stamina for 30s!' },
  { id: 'bribe', name: 'SPD Precinct Bribe Call', cost: 1050, desc: 'Clears all active Wanted Stars immediately.' },
  { id: 'bodyguard_pager', name: 'Hire Bram Okafor Bodyguard', cost: 1950, desc: 'Spawns a live 3D armed AI Bodyguard defending you for 90s!' },
];

export const DESIGNER_OUTFITS_SHOP = [
  { id: 'outfit-tommy-hawaiian', outfitId: 'tommy-hawaiian', name: 'Night Courier Jacket', cost: 0, color: '#ffb020', desc: 'Charcoal dispatch jacket with an amber sash.' },
  { id: 'outfit-beach-shorts', outfitId: 'beach-shorts', name: 'Palmetto Beach Lifeguard', cost: 900, color: '#fb7185', desc: 'Coral tank shirt, teal beach shorts & crisp white sneakers.' },
  { id: 'outfit-vice-white', outfitId: 'vice-white', name: 'Linen White Linen Suit', cost: 1750, color: '#f8fafc', desc: 'Crisp Solmar pinstripe blazer & pastel tee.' },
  { id: 'outfit-neon-pink', outfitId: 'neon-pink', name: 'Ocean Drive Neon Pink', cost: 2100, color: '#ff2a85', desc: 'High-roller Club Meridian nightlife blazer.' },
  { id: 'outfit-miami-cyan', outfitId: 'miami-cyan', name: 'Solmar Cyan Cruiser', cost: 2400, color: '#00f0ff', desc: 'Electric synthwave Riviera resort fit.' },
  { id: 'outfit-biker-leather', outfitId: 'biker-leather', name: 'Riptide Rock Leather Biker', cost: 2700, color: '#dc2626', desc: 'Black leather biker jacket, crimson tee, dark jeans & combat boots.' },
  { id: 'outfit-golf-club', outfitId: 'golf-club', name: 'Fairway Cay Country Club', cost: 3100, color: '#6ee7b7', desc: 'Mint country club polo, cream slacks & pastel loafers.' },
  { id: 'outfit-sunset-gold', outfitId: 'sunset-gold', name: 'Sunset Gold Kingpin', cost: 4750, color: '#ffd84d', desc: 'Orchid Key boss tailored gold-accent suit.' },
  { id: 'outfit-midnight-purple', outfitId: 'midnight-purple', name: 'Midnight Syndicate VIP', cost: 6250, color: '#a855f7', desc: 'Elite Starlight Vault dark velvet tuxedo.' },
  { id: 'outfit-tuxedo-boss', outfitId: 'tuxedo-boss', name: 'Marlow House Tuxedo', cost: 8250, color: '#facc15', desc: 'Jet-black Estate tuxedo, crisp white shirt & gold bowtie trim.' },
];

export const HAIR_STYLES_SHOP = [
  { id: 'hair-pompadour', hairStyle: 'pompadour', name: '1986 Courier Pompadour', cost: 0, desc: 'Iconic 1986 swept-back Solmar pompadour crest.' },
  { id: 'hair-bald', hairStyle: 'bald', name: 'Clean Shaved', cost: 300, desc: 'Sleek razor-shaved scalp built for tropical heat.' },
  { id: 'hair-buzz', hairStyle: 'buzz', name: 'Tactical Buzz Cut', cost: 375, desc: 'Tight military buzz cut for Lantern Point operations.' },
  { id: 'hair-slickback', hairStyle: 'slickback', name: 'Wall Street Slick-Back', cost: 550, desc: 'High-gloss gelled-back 1986 executive style.' },
  { id: 'hair-afro', hairStyle: 'afro', name: '80s Retro Afro', cost: 700, desc: 'Voluminous 1980s Palmetto Beach disco afro.' },
  { id: 'hair-mohawk', hairStyle: 'mohawk', name: 'Solmar Punk Mohawk', cost: 800, desc: 'Spiked Riptide Rock downtown punk fin ridge.' },
  { id: 'hair-long-wave', hairStyle: 'long-wave', name: 'Solmar Surfer Waves', cost: 900, desc: 'Flowing feathered 1986 surfer side & back locks.' },
];

export const HAIR_COLORS_SHOP = [
  { id: 'haircolor-jet-black', hairColor: '#1c1512', color: '#1c1512', name: 'Jet Black', cost: 0, desc: 'Classic 1986 midnight raven black.' },
  { id: 'haircolor-espresso', hairColor: '#5c3a21', color: '#5c3a21', name: 'Espresso Brown', cost: 275, desc: 'Rich Tamarind Heights roasted espresso.' },
  { id: 'haircolor-bleach-blonde', hairColor: '#eab308', color: '#eab308', name: 'Bleach Blonde', cost: 400, desc: 'Sun-bleached Palmetto Beach surfer blonde.' },
  { id: 'haircolor-crimson-punk', hairColor: '#dc2626', color: '#dc2626', name: 'Crimson Punk', cost: 475, desc: 'Electric Riptide Rock stage crimson dye.' },
  { id: 'haircolor-cyber-cyan', hairColor: '#00f0ff', color: '#00f0ff', name: 'Cyber Cyan', cost: 550, desc: 'Neon Club Meridian synthwave cyan.' },
  { id: 'haircolor-silver-fox', hairColor: '#e2e8f0', color: '#e2e8f0', name: 'Silver Fox', cost: 600, desc: 'Distinguished Orchid Key platinum silver.' },
];

export const ACCESSORIES_SHOP = [
  { id: 'acc-aviators', accessoryId: 'aviators', name: '1986 Wayfarer Aviators', cost: 0, color: '#eab308', desc: 'Signature 1986 gold-bridge Wayfarer sunglasses.' },
  { id: 'acc-none', accessoryId: 'none', name: 'No Eyewear / Clean', cost: 0, color: '#94a3b8', desc: 'Clean unshaded look with zero eyewear.' },
  { id: 'acc-neon-visor', accessoryId: 'neon-visor', name: 'Palmetto Beach Neon Visor', cost: 800, color: '#00f0ff', desc: 'Glowing cyan & hot-pink 1986 boardwalk visor.' },
  { id: 'acc-gold-chain', accessoryId: 'gold-chain', name: 'Solmar 24K Gold Chain', cost: 1200, color: '#facc15', desc: 'Heavy 24K Solmar Cuban gold chain + aviators.' },
  { id: 'acc-fedora', accessoryId: 'fedora', name: 'Solmar Panama Fedora Hat', cost: 1450, color: '#f8fafc', desc: 'Crisp Panama fedora with synthwave ribbon + aviators.' },
];

export const PLAYER_PERKS_SHOP = [
  { id: 'perk_stamina', name: 'Cardio Sprinter', cost: 3000, desc: 'Permanent +18% Sprint Speed & -35% Stamina Drain across Solmar.' },
  { id: 'perk_gunsmith', name: 'Fast Hands Gunsmith', cost: 4250, desc: 'Permanent 35% faster weapon reload speed on all firearms.' },
  { id: 'perk_driver', name: 'Street Racer Nitro', cost: 4500, desc: 'Permanent 2x faster Nitrous recharge in every car & bike.' },
  { id: 'perk_hustler', name: 'Solmar Hustler', cost: 7000, desc: 'Permanent +25% bonus cash from all jobs, races & missions.' },
];

export const VICE_CHALLENGES = [
  { id: 'ch_drift', title: 'Drift 300m', desc: 'Slide sideways for 300m through Solmar corners.', goal: 300, unit: 'm', reward: 25, type: 'drift' },
  { id: 'ch_speed', title: 'Reach 150 km/h', desc: 'Blast past 150 km/h on any Solmar road.', goal: 150, unit: 'km/h', reward: 20, type: 'speed' },
  { id: 'ch_climb', title: 'Climb Mt. Solmar >35m', desc: 'Scale above 35m elevation in Mt. Solmar Highlands.', goal: 35, unit: 'm', reward: 33, type: 'altitude' },
  { id: 'ch_casino', title: 'Win 1 Casino Bet', desc: 'Score a winning bet at any 1986 Solmar Casino.', goal: 1, unit: 'win', reward: 25, type: 'casino' },
  { id: 'ch_brawl', title: 'Knockout 3 Street Brawlers', desc: 'Take down 3 street brawlers or hostiles.', goal: 3, unit: 'KO', reward: 28, type: 'ko' },
];

export const WEAPON_SHOP_ITEMS = [
  {
    id: 'weapon-pistol',
    weaponId: 'pistol',
    name: 'Harbor .45 Pistol',
    cost: 500,
    desc: 'Semi-auto 1986 sidearm. Reliable accuracy & fast reload.',
  },
  {
    id: 'weapon-smg',
    weaponId: 'smg',
    name: 'Rattler Submachine Gun',
    cost: 3250,
    desc: 'Rapid-fire 32-round street sweeper. Great for drive-bys.',
  },
  {
    id: 'weapon-shotgun',
    weaponId: 'shotgun',
    name: 'Chrome Pump Shotgun',
    cost: 5750,
    desc: 'Devastating close-range spread that shreds armor & cars.',
  },
  {
    id: 'weapon-sniper',
    weaponId: 'sniper',
    name: 'Longreach Sniper',
    cost: 11000,
    desc: '6x optical laser zoom rifle with 2x headshot multiplier.',
  },
  {
    id: 'weapon-rpg',
    weaponId: 'rpg',
    name: 'Comet Rocket Launcher',
    cost: 21000,
    desc: 'Heavy anti-vehicle & anti-chopper explosive launcher.',
  },
];

export const CASINO_LOCATIONS = [
  {
    id: 'casino-starlight',
    name: 'Starlight Ocean Casino',
    district: 'Palmetto Beach',
    x: 282,
    z: 42,
    color: '#ffd84d',
  },
  {
    id: 'casino-grand',
    name: 'Solmar Grand Casino',
    district: 'Paradise Casino Strip',
    x: 912,
    z: -275,
    color: '#ff2a85',
  },
  {
    id: 'casino-royal',
    name: 'Royal Solmar Casino',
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
    name: 'Custom Neon RZ-6',
    color: '#ff2a85',
    neon: '#00f0ff',
    cost: 6000,
    desc: 'Instant curbside delivery of a tuned 1986 sportbike',
  },
  {
    id: 'vip-vcpd',
    model: 'vcpd',
    name: 'SPD Pursuit Interceptor',
    color: '#f8fafc',
    neon: '#00f0ff',
    cost: 9500,
    desc: 'Street-ready 1986 Solmar Police Cruiser with working siren & Vigilante mode',
  },
  {
    id: 'vip-banshee',
    model: 'stinger',
    name: 'Midnight Corsario Roadster',
    color: '#00d9ff',
    neon: '#ff2a85',
    cost: 13500,
    desc: 'Open-top 1986 twin-stripe roadster tuned for Ocean Drive sprints',
  },
  {
    id: 'vip-deluxo',
    model: 'cheetah',
    name: '1986 Argento Turbo Coupe',
    color: '#cbd5e1',
    neon: '#00f0ff',
    cost: 14500,
    desc: 'Brushed-steel synthwave coupe with razor-sharp cornering',
  },
  {
    id: 'vip-cheetah',
    model: 'cheetah',
    name: 'Scarlet Falcata V12',
    color: '#dc2626',
    neon: '#ffb347',
    cost: 15000,
    desc: 'Iconic Testarossa supercar delivered right in front of you',
  },
  {
    id: 'vip-infernus',
    model: 'infernus',
    name: 'Gold Vulcano Countach',
    color: '#fde047',
    neon: '#ff2a85',
    cost: 18000,
    desc: 'Top-speed wedge exotic with turbo nitro',
  },
  {
    id: 'vip-squalo',
    model: 'squalo',
    name: 'Marlin Offshore Speedboat',
    color: '#00f0ff',
    neon: '#ff2a85',
    cost: 35000,
    desc: 'High-speed offshore cigarette boat delivered into nearest Solmar Bay water',
  },
  {
    id: 'vip-maverick',
    model: 'maverick',
    name: 'Marlow Heron Chopper',
    color: '#f8fafc',
    neon: '#ff2a85',
    cost: 50000,
    desc: 'Flyable private helicopter delivered on demand',
  },
  {
    id: 'vip-skimmer',
    model: 'skimmer',
    name: 'Halloran Pelican Seaplane',
    color: '#f8fafc',
    neon: '#ffd84d',
    cost: 55000,
    desc: 'Flyable twin-pontoon 1986 seaplane capable of water & runway landings',
  },
  {
    id: 'vip-rhino',
    model: 'rhino',
    name: 'Armored Bulwark Tank',
    color: '#4b5b3c',
    neon: '#ffb347',
    cost: 95000,
    desc: '100% bulletproof tank with explosive cannon & Vigilante mode',
  },
];

// Iconic glowing pink Solmar street-level Mission Start Markers
export const MISSION_START_MARKERS = [
  { id: 'mk-ken', letter: 'L', chapterIndex: 0, label: 'Nightjar FM Studio', x: 282, z: 274, color: '#ff2a85' },
  { id: 'mk-cortez', letter: 'C', chapterIndex: 1, label: "Marina Yacht Pier 2", x: 132, z: 256, color: '#00f0ff' },
  { id: 'mk-malibu', letter: 'M', chapterIndex: 2, label: 'Club Meridian', x: 282, z: -102, color: '#c084fc' },
  { id: 'mk-diaz', letter: 'D', chapterIndex: 3, label: 'Orchid Key Mansion', x: 0, z: 68, color: '#ffb347' },
  { id: 'mk-vercetti', letter: 'V', chapterIndex: 4, label: 'Marlow House Takeover', x: -16, z: 68, color: '#ffd84d' },
  { id: 'mk-pilar', letter: 'P', chapterIndex: 8, label: 'Press House', x: -326, z: 20, color: '#a3e635' },
  { id: 'mk-dez', letter: 'F', chapterIndex: 9, label: 'Lanternlight Films', x: 0, z: -295, color: '#fbbf24' },
  { id: 'mk-mako', letter: 'S', chapterIndex: 17, label: 'Sunshine Speedway', x: -1190, z: 72, color: '#38bdf8' },
];

// 1986 Solmar Customs Vehicle Tuning & Respray Catalog
export const VEHICLE_CUSTOMS_UPGRADES = [
  {
    id: 'respray',
    name: '1986 Metallic Respray',
    cost: 750,
    desc: 'Fresh gloss paint job & dent repair in your chosen Solmar color.',
  },
  {
    id: 'underglow',
    name: 'Neon Underglow Kit',
    cost: 1250,
    desc: 'Permanent glowing 1986 synthwave underbody neon strip.',
  },
  {
    id: 'bulletproof_tires',
    name: 'Bulletproof Armor-Weave Tires',
    cost: 3000,
    desc: '100% immune to SPD 3+ Star Spike Strips & tire blowouts.',
  },
  {
    id: 'armor',
    name: 'Reinforced Chassis Armor',
    cost: 3750,
    desc: 'Upgrades vehicle durability to 160 Max HP & repairs engine.',
  },
  {
    id: 'turbo',
    name: 'Twin-Turbo V12 Tune',
    cost: 4500,
    desc: '+18% top speed & acceleration boost with louder exhaust pops.',
  },
];

export const CUSTOMS_PAINT_SWATCHES = [
  { id: 'vice-pink', name: 'Solmar Pink', color: '#ff2a85', neon: '#ff5fa2' },
  { id: 'miami-cyan', name: 'Solmar Cyan', color: '#00d9ff', neon: '#00f0ff' },
  { id: 'testarossa-red', name: 'Crimson Red', color: '#dc2626', neon: '#ff5555' },
  { id: 'sunset-gold', name: 'Sunset Gold', color: '#f59e0b', neon: '#ffd84d' },
  { id: 'pearl-white', name: 'Coconut White', color: '#f8fafc', neon: '#38bdf8' },
  { id: 'emerald-gt', name: 'Emerald GT', color: '#10b981', neon: '#34d399' },
  { id: 'sunset-orange', name: 'Solmar Orange', color: '#f97316', neon: '#fb923c' },
  { id: 'midnight-black', name: 'Midnight Stealth', color: '#18181b', neon: '#c084fc' },
];
