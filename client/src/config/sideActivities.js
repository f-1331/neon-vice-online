// 1986 GTA Vice City Side Activities (3.2km 10-Island Mega-Archipelago):
// 12 Unique Stunt Jumps, 30 Hidden Packages, 5 Neon Skull Rampage Missions & 5 AI Supercar Street Races

export const STUNT_REWARD = 35;
export const STUNT_BONUS_TEXT = 'UNIQUE STUNT BONUS +$35!';
export const PACKAGE_PICKUP_RADIUS = 2.6;

export const STUNT_RAMPS = [
  { id: 'ramp-arena-1', name: 'Stunt Park North Launch', x: 44, z: -1192, yaw: 0, width: 5.8, length: 10.5, height: 2.9, color: '#00f0ff' },
  { id: 'ramp-arena-2', name: 'Stunt Park East Crossover', x: 44, z: -1158, yaw: Math.PI / 2, width: 5.8, length: 10.5, height: 3.0, color: '#ff2a85' },
  { id: 'ramp-arena-3', name: 'Stunt Park Center Entry', x: 44, z: -1124, yaw: Math.PI / 2, width: 6.2, length: 11.0, height: 3.2, color: '#ffd84d' },
  { id: 'ramp-arena-4', name: 'Stunt Park South Launch', x: 44, z: -1090, yaw: Math.PI, width: 5.8, length: 10.5, height: 2.9, color: '#52e685' },
  { id: 'ramp-arena-5', name: 'Stunt Park Entry Kicker', x: 44, z: -1056, yaw: Math.PI, width: 5.6, length: 10.0, height: 2.7, color: '#c84bff' },
  { id: 'ramp-arena-6', name: 'Turbo Spine North', x: 68, z: -1192, yaw: 0, width: 6.0, length: 11.0, height: 3.1, color: '#00f0ff' },
  { id: 'ramp-arena-7', name: 'Skyline Spine Jump', x: 68, z: -1158, yaw: Math.PI, width: 6.0, length: 11.0, height: 3.2, color: '#ff2a85' },
  { id: 'ramp-arena-8', name: 'Vice Mega-Ramp Center', x: 68, z: -1124, yaw: 0, width: 6.8, length: 12.5, height: 3.7, color: '#ffd84d' },
  { id: 'ramp-arena-9', name: 'Neon Gap South', x: 68, z: -1090, yaw: Math.PI, width: 6.0, length: 11.0, height: 3.1, color: '#38bdf8' },
  { id: 'ramp-arena-10', name: 'High-Flyer South', x: 68, z: -1056, yaw: Math.PI, width: 6.0, length: 11.0, height: 3.2, color: '#52e685' },
  { id: 'ramp-arena-11', name: 'East Ridge Westbound', x: 92, z: -1192, yaw: -Math.PI / 2, width: 5.8, length: 10.5, height: 3.0, color: '#f472b6' },
  { id: 'ramp-arena-12', name: 'Arena Finale Leap', x: 92, z: -1124, yaw: -Math.PI / 2, width: 6.4, length: 11.5, height: 3.4, color: '#00f0ff' },
];

export const HIDDEN_PACKAGES = [
  { id: 'pkg-01', x: 332, z: 396, area: 'Ocean Beach Lighthouse Cape', reward: 20 },
  { id: 'pkg-02', x: 366, z: -315, area: 'North Vice Beach Sand', reward: 20 },
  { id: 'pkg-03', x: 374, z: -102, area: 'Vice Point Lifeguard Tower', reward: 20 },
  { id: 'pkg-04', x: 372, z: 148, area: 'Ocean Beach Palms', reward: 20 },
  { id: 'pkg-05', x: 360, z: 280, area: 'South Ocean Beach', reward: 20 },
  { id: 'pkg-06', x: 114, z: 256, area: "Colonel Cortez's Yacht Pier 2", reward: 20 },
  { id: 'pkg-07', x: 286, z: -355, area: 'North Point Mall Entrance', reward: 20 },
  { id: 'pkg-08', x: 284, z: -102, area: 'Malibu Club Sidewalk', reward: 20 },
  { id: 'pkg-09', x: 284, z: 180, area: 'Ocean View South Alley', reward: 20 },
  { id: 'pkg-10', x: 278, z: 356, area: 'Ammu-Nation Ocean Beach', reward: 20 },
  { id: 'pkg-11', x: 0, z: 62, area: 'Vercetti Estate Fountain', reward: 20 },
  { id: 'pkg-12', x: 0, z: 132, area: 'Starfish Island South Point', reward: 20 },
  { id: 'pkg-13', x: 28, z: -85, area: 'Leaf Links Putting Green', reward: 20 },
  { id: 'pkg-14', x: 0, z: -338, area: 'Prawn Island North Dock', reward: 20 },
  { id: 'pkg-15', x: -322, z: -355, area: 'Hyman Memorial Stadium Plaza', reward: 20 },
  { id: 'pkg-16', x: -216, z: -355, area: 'VCPD Downtown HQ Steps', reward: 20 },
  { id: 'pkg-17', x: -216, z: -102, area: 'El Banco Corrupto Grande', reward: 20 },
  { id: 'pkg-18', x: -324, z: -102, area: 'Kaufman Cabs Yard', reward: 20 },
  { id: 'pkg-19', x: -324, z: 148, area: 'Sunshine Autos Lot', reward: 20 },
  { id: 'pkg-20', x: -395, z: 392, area: "Escobar Int'l Runway End", reward: 20 },
  // 10 NEW Expansion Island Hidden Packages across Paradise, West Industrial, North Bay Keys & South Vice Keys!
  { id: 'pkg-21', x: 936, z: -275, area: 'Vice Grand Casino Steps', reward: 20 },
  { id: 'pkg-22', x: 1148, z: 0, area: 'Paradise Beach Palms', reward: 20 },
  { id: 'pkg-23', x: 798, z: 300, area: 'Dolphin Beach Club Pier', reward: 20 },
  { id: 'pkg-24', x: -1194, z: 85, area: 'Sunshine Speedway Grandstand', reward: 20 },
  { id: 'pkg-25', x: -996, z: -390, area: 'Westside VCPD Courtyard', reward: 20 },
  { id: 'pkg-26', x: -996, z: 350, area: 'Westside Megaport Wharf', reward: 20 },
  { id: 'pkg-27', x: 305, z: -1115, area: 'North Bay Marina Boardwalk', reward: 20 },
  { id: 'pkg-28', x: -290, z: -1115, area: 'Sunset Arena Plaza', reward: 20 },
  { id: 'pkg-29', x: 305, z: 1120, area: 'Tropicana Palms Patio', reward: 20 },
  { id: 'pkg-30', x: -290, z: 1120, area: 'Vice Keys Naval Atoll', reward: 20 },
];

export const RAMPAGE_MISSIONS = [
  { id: 'rampage-beach', name: 'Ocean Drive Frenzy', x: 326, z: 18, weapon: 'shotgun', targetKills: 6, timeLimitSec: 45, reward: 70, area: 'Washington Beach' },
  { id: 'rampage-downtown', name: 'Downtown RPG Chaos', x: -216, z: -490, weapon: 'rpg', targetKills: 6, timeLimitSec: 50, reward: 110, area: 'Financial District' },
  { id: 'rampage-north', name: 'North Point SMG Sweep', x: 288, z: -490, weapon: 'smg', targetKills: 7, timeLimitSec: 45, reward: 85, area: 'North Vice Point' },
  { id: 'rampage-royal-casino', name: 'Royal Casino Shootout', x: 292, z: -1010, weapon: 'smg', targetKills: 8, timeLimitSec: 50, reward: 120, area: 'North Bay Resort Keys' },
  { id: 'rampage-south-keys', name: "Smuggler's Cove Ambush", x: 145, z: 1020, weapon: 'shotgun', targetKills: 7, timeLimitSec: 50, reward: 135, area: 'South Vice Keys' },
];

export const STREET_RACES = [
  {
    id: 'race-ocean-gp',
    name: 'Ocean Drive Midnight GP',
    // Roadside registration kiosk strictly OFF Ocean Drive (x=305 road edge is 313 -> kiosk at x=326 in Lummus Park bay!)
    startX: 326,
    startZ: 48,
    startYaw: -Math.PI / 2,
    // Separate teleport starting grid on Ocean Drive Grand Prix straightaway!
    gridX: 305,
    gridZ: -20,
    gridYaw: Math.PI,
    gridLabel: 'Ocean Drive Grand Prix Grid',
    reward: 120,
    entryFee: 35,
    checkpoints: [
      { x: 305, z: -165 },
      { x: 305, z: -560 },
      { x: 0, z: -560 },
      { x: -305, z: -560 },
      { x: -305, z: 78 },
      { x: 0, z: 78 },
      { x: 305, z: 78 },
    ],
  },
  {
    id: 'race-south-key',
    name: 'Key Vice Coastal Sprint',
    // Roadside registration kiosk strictly OFF Ocean Drive on Ocean Beach South plaza (x=326)
    startX: 326,
    startZ: 315,
    startYaw: -Math.PI / 2,
    // Separate teleport starting grid on South Ocean Drive straight!
    gridX: 305,
    gridZ: 392,
    gridYaw: 0,
    gridLabel: 'South Ocean Coastal Grid',
    reward: 140,
    entryFee: 45,
    checkpoints: [
      { x: 305, z: 560 },
      { x: 0, z: 560 },
      { x: -305, z: 560 },
      { x: -305, z: 222 },
      { x: 0, z: 222 },
      { x: 305, z: 222 },
    ],
  },
  {
    id: 'race-paradise-gp',
    name: 'Paradise Island Grand Prix',
    // Roadside registration kiosk off Casino Strip Ave (x=950 -> west bay x=924, z=-132)
    startX: 924,
    startZ: -132,
    startYaw: Math.PI / 2,
    // Separate teleport starting grid on Paradise Casino Strip!
    gridX: 950,
    gridZ: -65,
    gridYaw: 0,
    gridLabel: 'Paradise Casino Strip Grid',
    reward: 165,
    entryFee: 60,
    checkpoints: [
      { x: 950, z: 222 },
      { x: 1110, z: 222 },
      { x: 1110, z: -165 },
      { x: 1110, z: -380 },
      { x: 785, z: -380 },
      { x: 785, z: 222 },
      { x: 950, z: 222 },
    ],
  },
  {
    id: 'race-sunshine-turbo',
    name: 'Sunshine Motorway Turbo Cup',
    // Roadside registration paddock off Sunshine Motorway (x=-1210 -> east bay x=-1184, z=-262)
    startX: -1184,
    startZ: -262,
    startYaw: -Math.PI / 2,
    // Separate teleport starting grid on Sunshine Motorway straightaway!
    gridX: -1210,
    gridZ: -195,
    gridYaw: 0,
    gridLabel: 'Sunshine Speedway Grid',
    reward: 185,
    entryFee: 70,
    checkpoints: [
      { x: -1210, z: 222 },
      { x: -1210, z: 475 },
      { x: -980, z: 475 },
      { x: -980, z: -295 },
      { x: -980, z: -475 },
      { x: -1210, z: -475 },
      { x: -1210, z: -295 },
    ],
  },
  {
    id: 'race-mt-vice-hillclimb',
    name: 'Mt. Vice Summit Hillclimb',
    // Roadside rally staging pad east of Mt. Vice trailhead (x=-450 -> pad at x=-418, z=-772)
    startX: -418,
    startZ: -772,
    startYaw: -Math.PI / 2,
    // Separate teleport starting grid aligned at the base of the Mt. Vice switchback climb!
    gridX: -450,
    gridZ: -792,
    gridYaw: Math.PI,
    gridLabel: 'Mt. Vice Foothills Rally Grid',
    reward: 95,
    entryFee: 30,
    checkpoints: [
      { x: -450, z: -830 },
      { x: -470, z: -900 },
      { x: -450, z: -960 },
      { x: -428, z: -1030 },
      { x: -450, z: -1090 },
      { x: -450, z: -1135 },
    ],
  },
];
