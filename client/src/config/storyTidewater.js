// The second half of the story: who Thorne was buying for. Twelve chapters, each with a job of its own kind.
// `craft` is what a stage has to be driven in: { kinds: vehicle categories, name }.

const PRESS = { x: -326, z: 20, radius: 9 };
const NIGHTJAR = { x: 286, z: 274, radius: 11 };
const COAT = { x: 170, z: 185, radius: 10 };
const BIKE = { kinds: ['bike'], name: 'a motorbike or scooter' };
const BOAT = { kinds: ['boat'], name: 'a boat' };
const HELI = { kinds: ['heli'], name: 'a helicopter' };
const SIREN = { kinds: ['emergency'], name: 'a car with a siren' };
const BUS = { kinds: ['bus'], name: 'a bus' };
const guard = (id, x, z, name, weapon, hp) => ({ id, x, z, name, weapon, hp });

const PILAR = { giver: 'Pilar Santoro', giverRole: 'Reporter, Press House', giverColor: '#a3e635', portrait: 'pilar' };
const ODETTE = { giver: 'Odette Quill', giverRole: 'Engineer, Nightjar FM', giverColor: '#00f0ff', portrait: 'odette' };
const JUNO = { giver: 'Juno Reyes', giverRole: 'Relay Driver', giverColor: '#ff70b8', portrait: 'juno' };
const BRAM = { giver: 'Bram Okafor', giverRole: 'Tugboat Skipper', giverColor: '#ffb347', portrait: 'bram' };

export const TIDEWATER_CHAPTERS = [
  {
    id: 'ch-9-first-edition', number: 9, title: 'First Edition', actionTag: 'PHOTO JOB', ...PILAR,
    objective: 'Photograph Vesna Krall and her two guests at Port Solmar',
    briefing: 'Press House, by the park in the west. Bring comfortable shoes and no weapons, for once. I have a camera for you.',
    completion: 'It is in every letterbox in Solmar. Somebody rented a film lot with her money. Ask Dez Malloy, on Studio Cay.',
    stages: [
      { kind: 'goto', objective: 'Meet Pilar at Press House', waypoint: PRESS },
      {
        kind: 'photo',
        objective: 'Photograph all three on foot, from a distance: aim at a face and click',
        waypoint: { x: -272, z: 300, radius: 30 },
        subjects: [
          { cast: 'krall', x: -274, z: 308 },
          { name: 'The Bookkeeper', x: -271, z: 300 },
          { name: 'Port Inspector', x: -276, z: 292 },
        ],
      },
      { kind: 'goto', objective: 'Bring the film to Press House before the paper is printed', waypoint: PRESS, timeLimitSec: 110 },
    ],
    entryCost: 1600, rewardCash: 2400,
  },
  {
    id: 'ch-10-stunt-double', number: 10, title: 'Stunt Double', actionTag: 'FILM STUNT',
    giver: 'Dez Malloy', giverRole: 'Director, Lanternlight Films', giverColor: '#fbbf24', portrait: 'dez',
    objective: 'Ride the big scene for Dez and earn Krall\'s rent receipts',
    briefing: 'Darling! Pilar says you are brave and cheap. Studio Cay, the back lot. I have a camera, a sunset and nobody to fall off a motorbike.',
    completion: 'Cut! Print it! I cried, and I never cry before lunch. Here are her receipts. They all name the same driver.',
    stages: [
      { kind: 'goto', objective: 'Meet Dez on the Studio Cay lot', waypoint: { x: 0, z: -295, radius: 12 } },
      { kind: 'get_vehicle', objective: 'Get on any motorbike or scooter', craft: BIKE },
      { kind: 'keep_speed', objective: 'Stay above 60 km/h for the camera', craft: BIKE, minKmh: 60, holdSec: 20, toast: 'ROLLING! Keep it above 60 km/h!' },
      {
        kind: 'deliver', objective: 'Ride through every camera mark', craft: BIKE, timeLimitSec: 150,
        checkpoints: [
          { x: 195, z: -295, label: 'Camera One' },
          { x: 195, z: -165, label: 'Camera Two' },
          { x: 0, z: -165, label: 'Bridge Shot' },
          { x: -195, z: -165, label: 'Camera Three' },
          { x: -195, z: -295, label: 'Close-Up' },
          { x: -60, z: -295, label: 'Studio Gate' },
        ],
      },
    ],
    entryCost: 1700, rewardCash: 2600,
  },
  {
    id: 'ch-11-long-shadow', number: 11, title: 'Long Shadow', actionTag: 'TAIL', ...JUNO,
    objective: 'Follow Krall\'s driver to his meeting without being seen',
    briefing: 'Found our driver. Green sedan, financial district, leaves on the minute. Meet me there and bring a car nobody remembers.',
    completion: 'They were selling our frequencies by the hour, like parking spaces! Odette is going to need more relays.',
    stages: [
      {
        kind: 'tail', objective: 'Follow the green sedan. Not too close, not too far',
        convoy: {
          name: 'Krall\'s Driver', model: 'admiral', color: '#166534', neon: '#22c55e', hp: 400, speed: 13,
          route: [
            { x: -305, z: -560 }, { x: -305, z: -295 }, { x: -195, z: -295 }, { x: -195, z: -165 },
            { x: -305, z: -165 }, { x: -305, z: 78 }, { x: -195, z: 78 }, { x: -195, z: 222 }, { x: -290, z: 222 },
          ],
        },
        toast: 'Get in a car and follow the green sedan from a distance.',
      },
      {
        kind: 'eliminate', objective: 'Break up the meeting',
        guards: [
          guard('ch11-g1', -275, 235, 'Frequency Broker', 'pistol', 130),
          guard('ch11-g2', -280, 258, 'Megaport Guard', 'smg', 130),
          guard('ch11-g3', -270, 262, 'Megaport Guard', 'shotgun', 140),
          guard('ch11-g4', -290, 206, 'Megaport Lookout', 'smg', 120),
        ],
        waypoint: { x: -281, z: 235, radius: 18 },
        toast: 'This is the meeting. Break it up!',
      },
    ],
    entryCost: 1800, rewardCash: 2800,
  },
  {
    id: 'ch-12-handle-with-care', number: 12, title: 'Handle With Care', actionTag: 'FRAGILE RUN', ...ODETTE,
    objective: 'Carry five glass valves to the relay boxes without breaking them',
    briefing: 'Come by the studio. I found the last five valves in Solmar, and a list of places that need them. Drive something soft.',
    completion: 'All five are glowing. Bram just called from the harbour. He says the bay is full of boxes that beep.',
    stages: [
      { kind: 'goto', objective: 'Pick up the valves at Nightjar FM', waypoint: NIGHTJAR },
      {
        kind: 'deliver', objective: 'Deliver the valves. Every crash cracks the glass', fragile: 'The valves are broken', timeLimitSec: 190,
        craft: { kinds: ['sedan', 'supercar', 'sports', 'muscle', 'suv', 'van', 'offroad', 'truck', 'luxury', 'compact', 'bike', 'emergency'], name: 'a car' },
        checkpoints: [
          { x: 305, z: 78, label: 'Ocean Drive Relay' },
          { x: 195, z: -165, label: 'Lantern Point Relay' },
          { x: 0, z: -165, label: 'Fairway Relay' },
          { x: -195, z: 78, label: 'Paloma Relay' },
          { x: -305, z: 222, label: 'Airport Relay' },
        ],
      },
    ],
    entryCost: 1900, rewardCash: 3000,
  },
  {
    id: 'ch-13-low-tide', number: 13, title: 'Low Tide', actionTag: 'BOAT RUN', ...BRAM,
    objective: 'Fish five smuggled crates out of the bay before the patrol does',
    briefing: 'Marina, pier two. Can you swim? Never mind, do not swim. We are going to need a boat.',
    completion: 'Jammer parts, in every one of them! And a tape. Pilar says it is Krall\'s own voice. She wants to put it on the air.',
    stages: [
      { kind: 'goto', objective: 'Meet Bram at Marina Pier 2', waypoint: { x: 128, z: 256, radius: 11 } },
      { kind: 'get_vehicle', objective: 'Take any boat', craft: BOAT },
      {
        kind: 'deliver', objective: 'Pick up the floating crates', craft: BOAT, afloat: true, timeLimitSec: 200,
        checkpoints: [
          { x: 50, z: 262, label: 'Crate One' },
          { x: -50, z: 250, label: 'Crate Two' },
          { x: -70, z: 360, label: 'Crate Three' },
          { x: 30, z: 420, label: 'Crate Four' },
          { x: 80, z: 320, label: 'Crate Five' },
        ],
      },
      { kind: 'goto', objective: 'Bring the crates back to Marina Pier 2', waypoint: { x: 128, z: 256, radius: 13 } },
    ],
    entryCost: 2000, rewardCash: 3200,
  },
  {
    id: 'ch-14-all-night-live', number: 14, title: 'All Night Live', actionTag: 'LAST STAND', ...ODETTE,
    objective: 'Hold Nightjar FM while Pilar is on the air',
    briefing: 'Pilar is going live tonight with the tape. Come to the studio, and bring everything you have that is heavier than a microphone.',
    completion: 'Ten minutes of clean air! The whole city heard it. Now her friends in uniform are cleaning up after her.',
    stages: [
      { kind: 'goto', objective: 'Get to Nightjar FM before the broadcast', waypoint: NIGHTJAR },
      {
        kind: 'defend', objective: 'Hold the studio', waypoint: { x: 286, z: 274, radius: 45 },
        waves: [
          [guard('ch14-a1', 294, 236, 'Megaport Breaker', 'bat', 90), guard('ch14-a2', 294, 312, 'Megaport Breaker', 'bat', 90), guard('ch14-a3', 318, 274, 'Megaport Guard', 'pistol', 100)],
          [guard('ch14-b1', 294, 232, 'Megaport Guard', 'smg', 115), guard('ch14-b2', 294, 316, 'Megaport Guard', 'smg', 115), guard('ch14-b3', 320, 262, 'Megaport Guard', 'shotgun', 120), guard('ch14-b4', 320, 288, 'Megaport Breaker', 'bat', 110)],
          [guard('ch14-c1', 294, 230, 'Megaport Captain', 'shotgun', 170), guard('ch14-c2', 294, 318, 'Megaport Guard', 'smg', 120), guard('ch14-c3', 320, 258, 'Megaport Guard', 'smg', 120), guard('ch14-c4', 320, 292, 'Megaport Guard', 'shotgun', 120)],
        ],
        toast: 'ON AIR! Keep them away from the studio!',
      },
    ],
    entryCost: 2100, rewardCash: 3400,
  },
  {
    id: 'ch-15-siren-song', number: 15, title: 'Siren Song', actionTag: 'UNDERCOVER', ...PILAR,
    objective: 'Drive into police headquarters with a siren and copy the file',
    briefing: 'My evidence has been tidied away, and I know where to. This one needs a costume. A large one, with wheels.',
    completion: 'You got all of it! Odette found something odd in there, though. Krall has been buying the roofs of towers.',
    stages: [
      { kind: 'get_vehicle', objective: 'Borrow a police car, an ambulance or a fire engine', craft: SIREN },
      { kind: 'deliver', objective: 'Drive up to SPD headquarters', craft: SIREN, checkpoints: [{ x: -305, z: -350, label: 'SPD Headquarters gate' }] },
      {
        kind: 'hold_zone', holdSec: 10, grantStars: 3, objective: 'Copy the file by the headquarters wall',
        waypoint: { x: -285, z: -350, radius: 10 },
        toast: 'Get out and stand in the gold zone for 10 seconds. They will notice!',
      },
      { kind: 'heat_escape', objective: 'Lose the 3★ patrols at Quick Coat', waypoint: COAT, toast: 'GOT IT! Shake the patrols at Quick Coat!' },
    ],
    entryCost: 2300, rewardCash: 3600,
  },
  {
    id: 'ch-16-high-wire', number: 16, title: 'High Wire', actionTag: 'AIR RUN', ...ODETTE,
    objective: 'Fly past six tower masts and put Krall\'s jammers to sleep',
    briefing: 'Come to Marlow House and look up. No, higher. That is where the noise is coming from now.',
    completion: 'Six masts, all snoring. You may come down now. Bram is asking for you, and he is not joking this time.',
    stages: [
      { kind: 'get_vehicle', objective: 'Take a helicopter. One stands behind Marlow House', craft: HELI },
      {
        kind: 'deliver', objective: 'Fly through the rings', craft: HELI, timeLimitSec: 260,
        checkpoints: [
          { x: 195, y: 62, z: -165, label: 'Lantern Point Mast' },
          { x: 250, y: 60, z: -440, label: 'Bayshore Mast' },
          { x: 0, y: 66, z: -400, label: 'Studio Cay Mast' },
          { x: -285, y: 58, z: -440, label: 'Financial Mast' },
          { x: -250, y: 62, z: -165, label: 'Banco Marisol Mast' },
          { x: -60, y: 55, z: -20, label: 'Orchid Key Mast' },
        ],
      },
      { kind: 'goto', objective: 'Land, and tell Odette at Marlow House', waypoint: { x: 0, z: 66, radius: 13 } },
    ],
    entryCost: 2500, rewardCash: 3900,
  },
  {
    id: 'ch-17-last-bus', number: 17, title: 'Last Bus', actionTag: 'RESCUE', ...BRAM,
    objective: 'Drive the people of Mangrove Cay to safety, gently',
    briefing: 'Mangrove Cay, down in the south-east. There is an old bus by the water park. I need somebody who can drive it tonight.',
    completion: 'Everybody is out, and my sister says thank you. A mechanic called Mako saw you drive. She has an offer for you.',
    stages: [
      { kind: 'get_vehicle', objective: 'Find the bus by the water park on Mangrove Cay', craft: BUS },
      {
        kind: 'deliver', objective: 'Pick everybody up. They do not like bumps', craft: BUS, fragile: 'The passengers got off', timeLimitSec: 210,
        checkpoints: [
          { x: 1130, z: 1000, label: 'Boardwalk Stop' },
          { x: 1130, z: 790, label: 'North Stop' },
          { x: 930, z: 770, label: 'Starwheel Stop' },
          { x: 730, z: 900, label: 'Fairground Stop' },
          { x: 760, z: 1170, label: 'Stilt Village Stop' },
          { x: 1000, z: 1170, label: 'Water Park' },
        ],
      },
      {
        kind: 'eliminate', objective: 'Send the eviction crew home',
        guards: [
          guard('ch17-g1', 975, 1150, 'Eviction Foreman', 'shotgun', 160),
          guard('ch17-g2', 950, 1160, 'Eviction Man', 'bat', 120),
          guard('ch17-g3', 1045, 1185, 'Eviction Man', 'smg', 130),
          guard('ch17-g4', 938, 1180, 'Eviction Man', 'shotgun', 130),
        ],
        waypoint: { x: 1000, z: 1158, radius: 18 },
        toast: 'The eviction crew followed the bus. Get out and stop them!',
      },
    ],
    entryCost: 2600, rewardCash: 4100,
  },
  {
    id: 'ch-18-makos-wager', number: 18, title: 'Mako\'s Wager', actionTag: 'NIGHT RACE',
    giver: 'Mako Ide', giverRole: 'Engine Builder, Sunshine Speedway', giverColor: '#38bdf8', portrait: 'mako',
    objective: 'Win one lap around the speedway and learn how the Megaport gate opens',
    briefing: 'You do not know me. I know your driving. Sunshine Speedway, out west. Bring the fastest thing you can find.',
    completion: 'Ha! I owe you a gate. Yellow lever, count to three. Juno is already waiting by the Megaport.',
    stages: [
      { kind: 'goto', objective: 'Meet Mako at Sunshine Speedway', waypoint: { x: -1190, z: 72, radius: 10 } },
      {
        kind: 'race', objective: 'Win the lap against 3 rivals', timeLimitSec: 150,
        rivals: [
          { name: 'Slick Vargo', model: 'cheetah', color: '#22c55e', speed: 28 },
          { name: 'Tess Halden', model: 'infernus', color: '#f97316', speed: 30 },
          { name: 'The Accountant', model: 'deluxo', color: '#e2e8f0', speed: 26 },
        ],
        checkpoints: [
          { x: -1210, z: 300, label: 'South Straight' },
          { x: -1210, z: 475, label: 'Megaport Corner' },
          { x: -980, z: 475, label: 'Harbour Corner' },
          { x: -980, z: 200, label: 'Back Straight' },
          { x: -980, z: -38, label: 'Container Corner' },
          { x: -1210, z: -38, label: 'Finish Line' },
        ],
        toast: 'GO! One lap, first across the line!',
      },
    ],
    entryCost: 2800, rewardCash: 4500,
  },
  {
    id: 'ch-19-breakwater', number: 19, title: 'Breakwater', actionTag: 'PORT RAID', ...JUNO,
    objective: 'Raid Westside Megaport and take the shipping list',
    briefing: 'Mako gave us the gate. Meet me at Westside Megaport, and do not bother being quiet.',
    completion: 'Trucks gone, list in hand. Get some rest, courier. There is only one place left on that list.',
    stages: [
      {
        kind: 'eliminate', objective: 'Clear 6 guards from the Megaport yard',
        guards: [
          guard('ch19-g1', -1055, 372, 'Megaport Guard', 'smg', 130),
          guard('ch19-g2', -1050, 340, 'Megaport Guard', 'smg', 130),
          guard('ch19-g3', -1042, 388, 'Crane Operator', 'shotgun', 140),
          guard('ch19-g4', -1030, 355, 'Megaport Guard', 'shotgun', 140),
          guard('ch19-g5', -1010, 390, 'Megaport Guard', 'smg', 130),
          guard('ch19-g6', -1045, 320, 'Yard Captain', 'shotgun', 180),
        ],
        waypoint: { x: -1040, z: 372, radius: 20 },
      },
      {
        kind: 'destroy_targets', objective: 'Destroy 3 jammer trucks',
        targets: [
          { id: 'ch19-t1', name: 'Jammer Truck', model: 'boxtruck', color: '#7f1d1d', x: -1046, z: 352, hp: 220 },
          { id: 'ch19-t2', name: 'Jammer Truck', model: 'boxtruck', color: '#991b1b', x: -1030, z: 384, hp: 220 },
          { id: 'ch19-t3', name: 'Jammer Truck', model: 'van', color: '#b91c1c', x: -1012, z: 360, hp: 200 },
        ],
        toast: 'Burn the three red jammer trucks!',
      },
      {
        kind: 'hold_zone', holdSec: 10, grantStars: 4, objective: 'Copy the shipping list at the port office',
        waypoint: { x: -1048, z: 372, radius: 9 },
        toast: 'Hold the gold zone by the office for 10 seconds!',
      },
      { kind: 'heat_escape', objective: 'Cross the bay and lose the 4★ patrols at Quick Coat', waypoint: COAT, toast: 'Time to go! Quick Coat, and do not stop!' },
    ],
    entryCost: 3200, rewardCash: 5200,
  },
  {
    id: 'ch-20-signal-fire', number: 20, title: 'Signal Fire', actionTag: 'SHOWDOWN', ...ODETTE,
    objective: 'Take the observatory on Windward Key and stop Vesna Krall',
    briefing: 'Windward Key, the observatory, as far north-east as the road goes. If she switches that thing on, it is the last voice anybody hears. Good luck, courier.',
    completion: 'Every island, every station, all night long. Thank you, courier. The rest of the city is yours to drive.',
    stages: [
      { kind: 'goto', objective: 'Drive to Skywatch Observatory on Windward Key', waypoint: { x: 1040, z: -850, radius: 12 } },
      {
        kind: 'eliminate', objective: 'Get past Krall\'s guards at the observatory',
        guards: [
          guard('ch20-g1', 1010, -865, 'Krall\'s Guard', 'smg', 140),
          guard('ch20-g2', 1070, -865, 'Krall\'s Guard', 'smg', 140),
          guard('ch20-g3', 1020, -890, 'Signal Technician', 'shotgun', 150),
          guard('ch20-g4', 1060, -890, 'Signal Technician', 'shotgun', 150),
          guard('ch20-g5', 1075, -915, 'Guard Captain', 'shotgun', 190),
        ],
        waypoint: { x: 1040, z: -870, radius: 20 },
      },
      {
        kind: 'convoy_destroy', objective: 'Krall is running! Stop her limousine',
        convoy: {
          name: 'Krall\'s Limousine', model: 'limo', color: '#111827', neon: '#f43f5e', hp: 380, speed: 21,
          route: [
            { x: 1130, z: -850 }, { x: 1130, z: -1165 }, { x: 735, z: -1170 }, { x: 730, z: -765 }, { x: 1125, z: -760 },
          ],
        },
        toast: 'SHE IS GETTING AWAY! Take a car and stop that limousine!',
      },
      {
        kind: 'boss_fight', objective: 'FINAL STAND: stop Vesna Krall and her escort',
        guards: [
          { id: 'boss-krall', cast: 'krall', x: 1108, z: -830, name: 'VESNA KRALL', weapon: 'smg', hp: 520, isBoss: true },
          guard('ch20-b1', 1100, -820, 'Krall\'s Escort', 'shotgun', 160),
          guard('ch20-b2', 1106, -872, 'Krall\'s Escort', 'smg', 160),
          guard('ch20-b3', 1096, -850, 'Krall\'s Escort', 'smg', 160),
        ],
        waypoint: { x: 1106, z: -850, radius: 20 },
        toast: 'VESNA KRALL IS HERE! End this!',
      },
    ],
    entryCost: 3600, rewardCash: 8000,
  },
];
