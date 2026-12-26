// 5-Chapter 1986 Vice City Campaign: "THE NEON SYNDICATE"

export const STORY_CHAPTERS = [
  {
    id: 'ch-1',
    number: 1,
    title: 'Welcome to Ocean Drive',
    giver: 'Ken Rosenberg',
    giverColor: '#00f0ff',
    rewardCash: 500,
    briefing:
      'Welcome to Vice Beach, pal! Grab one of those retro sports cars on Ocean Drive (press F) and cruise under the glowing NEON VICE BEACH Archway!',
    outro:
      'Smooth driving! That ride turns heads from Palm Plaza to Malibu. Here is $500 to get you started.',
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
    title: 'Sunset Express',
    giver: 'Mercedes',
    giverColor: '#ff70b8',
    rewardCash: 1200,
    timeLimitSec: 75,
    briefing:
      'The street racers meet at dusk! Hit all 5 neon checkpoints down Ocean Drive and Collins Ave before the clock hits zero. Hold Shift in a car for Turbo Nitro!',
    outro:
      'Unbelievable pace! You owned the whole beachfront tonight. Take this $1,200 prize pot.',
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
    id: 'ch-3',
    number: 3,
    title: "Pay 'n' Spray Heat",
    giver: 'Ken Rosenberg',
    giverColor: '#ffb347',
    rewardCash: 1800,
    triggerStars: 2,
    briefing:
      'VCPD just flagged our plates — 2 Wanted Stars! Floor it into the glowing Neon Pay n Spray garage off Collins Ave (press F inside or drive right in) to lose the cops!',
    outro:
      'Fresh coat of neon paint and zero stars! The VCPD has no clue where we went. $1,800 wired to your stash.',
    kind: 'pay_n_spray',
    waypoints: [{ x: -36, z: 4, label: "Neon Pay 'n' Spray Bay" }],
  },
  {
    id: 'ch-4',
    number: 4,
    title: 'Malibu Club Showdown',
    giver: 'Tommy V.',
    giverColor: '#ff2a85',
    rewardCash: 2500,
    briefing:
      'Rival Syndicate Enforcers took over Malibu Club Plaza! Equip your Pistol [2] or Neon SMG [3], head north on Collins Ave, and neutralize all 3 purple-suited guards.',
    outro:
      'Malibu Club is ours again! The whole Midtown strip respects your name now. +$2,500 earned.',
    kind: 'eliminate_guards',
    guards: [
      { id: 'syn-1', x: -30, z: -64, name: 'Syndicate Enforcer' },
      { id: 'syn-2', x: -30, z: -76, name: 'Syndicate Enforcer' },
      { id: 'syn-3', x: -24, z: -70, name: 'Syndicate Captain' },
    ],
    waypoints: [{ x: -28, z: -70, label: 'Malibu Club Plaza' }],
  },
  {
    id: 'ch-5',
    number: 5,
    title: 'King of Neon Vice',
    giver: 'Mercedes',
    giverColor: '#c84bff',
    rewardCash: 5000,
    triggerStars: 3,
    briefing:
      'Final job! Recover all 3 glowing Neon Briefcases from Downtown, Central Plaza, and Vice Beach while dodging VCPD patrols, then bring them back to Ocean View Hotel!',
    outro:
      'YOU RUN THIS CITY NOW! Neon Vice belongs to you — $5,000 bonus unlocked. Enjoy free roam or dominate multiplayer!',
    kind: 'collect_and_return',
    waypoints: [
      { x: -80, z: -10, label: 'Briefcase 1: Downtown Miami Bank' },
      { x: -38, z: -10, label: 'Briefcase 2: Central Neon Fountain' },
      { x: 74, z: -10, label: 'Briefcase 3: Vice Beach Sands' },
      { x: 28, z: -10, label: 'DELIVER: Ocean View Hotel' },
    ],
  },
];
