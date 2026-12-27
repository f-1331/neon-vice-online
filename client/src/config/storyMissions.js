// Canonical 1986 GTA Vice City Storyline — 7 Iconic Tommy Vercetti Campaign Chapters!
// Every waypoint & guard sits strictly on land and outside all BUILDING_AABBS.

export const STORY_CHAPTERS = [
  {
    id: 'ch-1-old-friend',
    number: 1,
    title: 'An Old Friend',
    giver: 'Ken Rosenberg',
    giverRole: 'K. Rosenberg & Co.',
    giverColor: '#00f0ff',
    portrait: 'ken',
    type: 'visit',
    objective: 'Drive down Ocean Drive to K. Rosenberg & Co.',
    briefing:
      "Tommy! That ambush at the docks cost Sonny Forelli everything! Hop in the turquoise Oceanic or white Admiral outside Ocean View Hotel (press F) and come down to my law office in Washington Beach — we're gonna figure out who set us up!",
    completion:
      "Okay, okay, don't panic! Colonel Juan Cortez set up the deal — he's throwing a huge yacht party at Ocean Beach Marina tonight. Go see him!",
    waypoint: { x: 124, z: 82, radius: 9.0 },
    rewardCash: 500,
  },
  {
    id: 'ch-2-the-party',
    number: 2,
    title: 'The Party',
    giver: 'Mercedes Cortez',
    giverRole: "Colonel Cortez's Daughter",
    giverColor: '#ff70b8',
    portrait: 'mercedes',
    type: 'visit',
    objective: "Drive to Colonel Cortez's Yacht at Pier 2",
    briefing:
      "Tommy Vercetti! Daddy's luxury yacht is anchored at Ocean Beach Marina Pier 2 on the west side of Ocean Beach. Drive over to the dock and let's make an entrance!",
    completion:
      "You're a gentleman, Tommy. Word is a chef named Leo Teal near Malibu Club knows who ambushed your deal — and some guy in a white suit is looking for you too!",
    waypoint: { x: 44, z: 140, radius: 9.5 },
    rewardCash: 800,
  },
  {
    id: 'ch-3-back-alley',
    number: 3,
    title: 'Back Alley Brawl',
    giver: 'Lance Vance',
    giverRole: 'Street Partner',
    giverColor: '#c084fc',
    portrait: 'lance',
    type: 'eliminate',
    objective: 'Eliminate the 3 rival thugs outside Malibu Club',
    briefing:
      "Name's Lance Vance — they took out my brother at that ambush, too. Three armed enforcers are waiting outside Malibu Club in Vice Point. Grab your Colt .45 [2] or MAC-10 [3] and let's clear them out!",
    completion:
      "Now THAT'S how you handle Vice City! Ricardo Diaz on Starfish Island is the man behind it all. Let's cross the bridge and get inside his circle.",
    guards: [
      { id: 'malibu-g1', x: 122, z: -64, name: 'Shark Enforcer' },
      { id: 'malibu-g2', x: 122, z: -46, name: 'Leo Teal Thug' },
      { id: 'malibu-g3', x: 82, z: -55, name: 'Alley Lookout' },
    ],
    waypoint: { x: 122, z: -55, radius: 14 },
    rewardCash: 1200,
  },
  {
    id: 'ch-4-the-chase',
    number: 4,
    title: 'The Chase',
    giver: 'Ricardo Diaz',
    giverRole: 'Starfish Island Baron',
    giverColor: '#ffb347',
    portrait: 'diaz',
    type: 'race',
    objective: 'Cross Starfish Bridge & race across Vice City',
    briefing:
      "You want to work for Ricardo Diaz?! Show me you can drive! Tear across Starfish Island Bridge into Little Haiti, swing past Downtown Hyman Stadium, and make it back across Leaf Links before the timer hits zero!",
    completion:
      "Hahaha! Magnificent driving, Tommy! Wait... you think you're too big for me now? Nobody crosses Diaz!",
    timeLimitSec: 75,
    checkpoints: [
      { x: 42, z: 15, label: 'Starfish Bridge East' },
      { x: -34, z: 15, label: 'Starfish Bridge West' },
      { x: -132, z: -48, label: 'Little Haiti — Kaufman Cabs' },
      { x: -132, z: -158, label: 'Downtown — Hyman Stadium' },
      { x: 0, z: -85, label: 'Leaf Links Golf Bridge' },
    ],
    rewardCash: 1800,
  },
  {
    id: 'ch-5-rub-out',
    number: 5,
    title: 'Rub Out',
    giver: 'Lance Vance',
    giverRole: 'Vercetti Partner',
    giverColor: '#c084fc',
    portrait: 'lance',
    type: 'eliminate',
    objective: "Storm Diaz's Mansion on Starfish Island (3 guards)",
    briefing:
      "It's time, Tommy! Diaz is holed up in his Starfish Island mansion right in the center of Vice Bay. Cross Starfish Bridge, wipe out his 3 cartel guards in the courtyard, and take that mansion for ourselves!",
    completion:
      "Diaz is finished! Welcome home to the VERCETTI ESTATE, Tommy — Starfish Island is ours!",
    guards: [
      { id: 'diaz-g1', x: -12, z: 4, name: 'Diaz Cartel Guard' },
      { id: 'diaz-g2', x: 12, z: 4, name: 'Diaz Cartel Guard' },
      { id: 'diaz-g3', x: 0, z: 24, name: 'Diaz Courtyard Boss' },
    ],
    waypoint: { x: 0, z: 5, radius: 14 },
    rewardCash: 2800,
  },
  {
    id: 'ch-6-the-job',
    number: 6,
    title: 'The Job',
    giver: 'Ken Rosenberg',
    giverRole: 'Vercetti Legal Fixer',
    giverColor: '#00f0ff',
    portrait: 'ken',
    type: 'heat_escape',
    objective: "Lose 2 VCPD Stars at Washington Beach Pay 'n' Spray",
    briefing:
      "We just hit El Banco Corrupto Grande in Downtown and half of VCPD's green-and-white cruisers are on our tail! Floor it across Starfish Bridge and drive straight through the Washington Beach Pay 'n' Spray!",
    completion:
      "Fresh paint, clean plates, VCPD completely lost us! But Tommy — Sonny Forelli just landed at Escobar Airport and he's heading straight for your mansion...",
    grantStars: 2,
    waypoint: { x: 60, z: 58, radius: 7.5 },
    rewardCash: 3500,
  },
  {
    id: 'ch-7-keep-friends-close',
    number: 7,
    title: 'Keep Your Friends Close...',
    giver: 'Sonny Forelli',
    giverRole: 'Forelli Crime Boss',
    giverColor: '#ef4444',
    portrait: 'sonny',
    type: 'collect',
    objective: 'Secure all 3 Vault Cash Bags across Vice City',
    briefing:
      "Tommy, Tommy, Tommy... did you really think you could keep Vice City to yourself? My boys are sweeping the Vercetti Estate, Sunshine Autos, and Ocean View! Grab all 3 syndicate cash vaults before we take everything!",
    completion:
      "VICE CITY IS YOURS, TOMMY VERCETTI! From Ocean View Hotel to the Vercetti Estate — you are the undisputed King of 1986 Vice City! +$5,000!",
    packages: [
      { id: 'vault-starfish', x: 0, z: 26, label: 'Vercetti Estate South Gate' },
      { id: 'vault-sunshine', x: -144, z: 62, label: 'Sunshine Autos Showroom' },
      { id: 'vault-oceanview', x: 124, z: 46, label: 'Ocean View Hotel Vault' },
    ],
    rewardCash: 5000,
  },
];
