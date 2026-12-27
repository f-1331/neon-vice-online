// 7-Chapter 1986 GTA Vice City Story Campaign: "THE NEON SYNDICATE"
// All waypoint and guard coordinates verified strictly outside BUILDING_AABBS and inside WORLD_BOUNDS.

export const STORY_CHAPTERS = [
  {
    id: 'ch-1',
    number: 1,
    title: 'An Old Friend',
    giver: 'Ken Rosenberg',
    giverRole: 'Vice City Lawyer',
    giverColor: '#67d8ff',
    portrait: 'ken',
    rewardCash: 500,
    briefing:
      'Tommy! Welcome to Ocean Beach, pal. Step outside Ocean View Hotel, hop into the turquoise Oceanic or white Infernus GT (press F), and cruise down Ocean Drive under the Vice Beach Archway!',
    outro:
      'Smooth driving, Tommy! That ride turns heads from Ocean View to Malibu. Here is $500 to get you started.',
    kind: 'drive_to',
    requireVehicle: true,
    waypoints: [
      { x: 40, z: 32, label: 'Vice Beach Welcome Archway' },
      { x: 40, z: 74, label: 'Sunset Hotel Boulevard' },
    ],
  },
  {
    id: 'ch-2',
    number: 2,
    title: 'The Party',
    giver: 'Mercedes Cortez',
    giverRole: 'Ocean Beach Socialite',
    giverColor: '#ff70b8',
    portrait: 'mercedes',
    rewardCash: 800,
    briefing:
      'Colonel Cortez is hosting the hottest yacht party off Ocean Beach Pier! Drive over to the beachfront boardwalk and meet us at the Ocean Pier entrance.',
    outro:
      'You made quite an entrance, Tommy! Everyone in Vice City is talking about you now. +$800 bonus.',
    kind: 'drive_to',
    requireVehicle: false,
    waypoints: [
      { x: 66, z: -18, label: 'Vice Beach Boardwalk' },
      { x: 98, z: -18, label: 'Ocean Beach Yacht Pier' },
    ],
  },
  {
    id: 'ch-3',
    number: 3,
    title: 'Sunset Express',
    giver: 'Lance Vance',
    giverRole: 'Street Partner',
    giverColor: '#c084fc',
    portrait: 'lance',
    rewardCash: 1200,
    timeLimitSec: 80,
    briefing:
      'Time to show Vice City who owns the asphalt! Hit all 5 golden street-race checkpoints along Ocean Drive and Collins Ave before the clock hits zero. Hold Shift for Turbo Nitro!',
    outro:
      'Unbelievable pace, Tommy! We own the whole beachfront tonight. Take this $1,200 prize pot.',
    kind: 'race',
    requireVehicle: true,
    waypoints: [
      { x: 40, z: -65, label: 'CP 1: Coral Bay Straight' },
      { x: 40, z: -100, label: 'CP 2: North Beach Turn' },
      { x: -20, z: -100, label: 'CP 3: VCPD Corner' },
      { x: -20, z: 20, label: 'CP 4: Malibu Intersection' },
      { x: 40, z: 20, label: 'FINISH: Ocean Drive' },
    ],
  },
  {
    id: 'ch-4',
    number: 4,
    title: "Pay 'n' Spray Heat",
    giver: 'Ken Rosenberg',
    giverRole: 'Vice City Lawyer',
    giverColor: '#ffb347',
    portrait: 'ken',
    rewardCash: 1800,
    triggerStars: 2,
    briefing:
      'VCPD just flagged our plates — 2 Wanted Stars! Floor it into the Pay n Spray garage off Collins Ave (drive right through the cyan bay) to lose the heat and get a fresh coat of paint!',
    outro:
      'Fresh Miami paint and zero Wanted Stars! VCPD lost our trail completely. $1,800 wired to your stash.',
    kind: 'pay_n_spray',
    waypoints: [{ x: -36, z: 4, label: "Pay 'n' Spray Garage" }],
  },
  {
    id: 'ch-5',
    number: 5,
    title: 'Malibu Club Showdown',
    giver: 'Tommy Vercetti',
    giverRole: 'Ocean View Boss',
    giverColor: '#ff4d94',
    portrait: 'tommy',
    rewardCash: 2500,
    briefing:
      'Rival Syndicate Enforcers moved in outside Malibu Club! Equip your Vice 9mm [2] or Neon SMG [3], head north on Collins Ave, and neutralize all 3 purple-suited enforcers.',
    outro:
      'Malibu Club is ours! The whole Midtown strip respects your name now. +$2,500 earned.',
    kind: 'eliminate_guards',
    guards: [
      { id: 'syn-1', x: -30, z: -64, name: 'Syndicate Enforcer' },
      { id: 'syn-2', x: -30, z: -76, name: 'Syndicate Enforcer' },
      { id: 'syn-3', x: -24, z: -70, name: 'Syndicate Captain' },
    ],
    waypoints: [{ x: -28, z: -70, label: 'Malibu Club Plaza' }],
  },
  {
    id: 'ch-6',
    number: 6,
    title: 'Ocean Beach Stunt Run',
    giver: 'Mercedes Cortez',
    giverRole: 'Ocean Beach Socialite',
    giverColor: '#ff70b8',
    portrait: 'mercedes',
    rewardCash: 2000,
    briefing:
      'Grab a fast sports car and hit the glowing Ocean Drive Beach Jump ramp at full speed, fly onto the golden beach sands, and race down to South Point!',
    outro:
      'Now THAT is pure 1986 Vice City style! Here is $2,000 for the show.',
    kind: 'drive_to',
    requireVehicle: true,
    waypoints: [
      { x: 47, z: -38, label: 'Ocean Drive Stunt Ramp' },
      { x: 74, z: 36, label: 'Vice Beach Sand Run' },
      { x: 40, z: 88, label: 'South Point Finish' },
    ],
  },
  {
    id: 'ch-7',
    number: 7,
    title: 'King of Vice City',
    giver: 'Lance Vance',
    giverRole: 'Street Partner',
    giverColor: '#52e685',
    portrait: 'lance',
    rewardCash: 5000,
    triggerStars: 3,
    briefing:
      'Final job, Tommy! Recover all 3 golden Briefcases from Downtown Miami Bank, Central Plaza Fountain, and Vice Beach while evading VCPD patrols, then deliver them back to Ocean View Hotel!',
    outro:
      'WE RUN VICE CITY NOW! Ocean Beach to Downtown belongs to you — $5,000 bonus unlocked. Rule the city or dominate online!',
    kind: 'collect_and_return',
    waypoints: [
      { x: -80, z: -10, label: 'Briefcase 1: Downtown Miami Bank' },
      { x: -38, z: -10, label: 'Briefcase 2: Central Plaza Fountain' },
      { x: 74, z: -10, label: 'Briefcase 3: Vice Beach Sands' },
      { x: 30, z: -10, label: 'DELIVER: Ocean View Hotel' },
    ],
  },
];
