// 1986 GTA Vice City Side Activities (1.8km Mega-Archipelago):
// 8 Unique Stunt Jumps, 20 Hidden Packages, 3 Neon Skull Rampage Missions & 2 AI Supercar Street Races

export const STUNT_REWARD = 400;
export const STUNT_BONUS_TEXT = 'UNIQUE STUNT BONUS +$400!';
export const PACKAGE_PICKUP_RADIUS = 2.6;

export const STUNT_RAMPS = [
  { id: 'ramp-ocean-drive', name: 'Ocean Drive Beach Launch', x: 322, z: 78, yaw: Math.PI / 2, width: 5.4, length: 10.0, height: 2.8, color: '#00f0ff' },
  { id: 'ramp-vice-beach', name: 'Vice Beach Boardwalk Jump', x: 362, z: -95, yaw: 0, width: 5.4, length: 10.0, height: 2.8, color: '#ff2a85' },
  { id: 'ramp-starfish-east', name: 'Starfish Bridge Leap', x: 48, z: 78, yaw: -Math.PI / 2, width: 5.4, length: 10.0, height: 2.8, color: '#ffb347' },
  { id: 'ramp-leaf-links', name: 'Leaf Links Fairway Jump', x: 0, z: -92, yaw: Math.PI, width: 5.4, length: 10.0, height: 2.8, color: '#52e685' },
  { id: 'ramp-downtown', name: 'Downtown Bayshore Jump', x: -195, z: -180, yaw: Math.PI, width: 5.4, length: 10.0, height: 2.8, color: '#00f0ff' },
  { id: 'ramp-airport-runway', name: "Escobar Int'l Runway Jump", x: -348, z: 378, yaw: Math.PI / 2, width: 6.0, length: 10.5, height: 3.0, color: '#ff2a85' },
  { id: 'ramp-washington', name: 'Washington Ave Overpass', x: 195, z: -60, yaw: 0, width: 5.4, length: 10.0, height: 2.8, color: '#c84bff' },
  { id: 'ramp-havana', name: 'Little Havana Boulevard Jump', x: -305, z: 78, yaw: 0, width: 5.4, length: 10.0, height: 2.8, color: '#ffb347' },
];

export const HIDDEN_PACKAGES = [
  { id: 'pkg-01', x: 332, z: 396, area: 'Ocean Beach Lighthouse Cape', reward: 250 },
  { id: 'pkg-02', x: 366, z: -315, area: 'North Vice Beach Sand', reward: 250 },
  { id: 'pkg-03', x: 374, z: -102, area: 'Vice Point Lifeguard Tower', reward: 250 },
  { id: 'pkg-04', x: 372, z: 148, area: 'Ocean Beach Palms', reward: 250 },
  { id: 'pkg-05', x: 360, z: 280, area: 'South Ocean Beach', reward: 250 },
  { id: 'pkg-06', x: 114, z: 256, area: "Colonel Cortez's Yacht Pier 2", reward: 250 },
  { id: 'pkg-07', x: 286, z: -355, area: 'North Point Mall Entrance', reward: 250 },
  { id: 'pkg-08', x: 284, z: -102, area: 'Malibu Club Sidewalk', reward: 250 },
  { id: 'pkg-09', x: 284, z: 180, area: 'Ocean View South Alley', reward: 250 },
  { id: 'pkg-10', x: 278, z: 356, area: 'Ammu-Nation Ocean Beach', reward: 250 },
  { id: 'pkg-11', x: 0, z: 62, area: 'Vercetti Estate Fountain', reward: 250 },
  { id: 'pkg-12', x: 0, z: 132, area: 'Starfish Island South Point', reward: 250 },
  { id: 'pkg-13', x: 28, z: -85, area: 'Leaf Links Putting Green', reward: 250 },
  { id: 'pkg-14', x: 0, z: -338, area: 'Prawn Island North Dock', reward: 250 },
  { id: 'pkg-15', x: -322, z: -355, area: 'Hyman Memorial Stadium Plaza', reward: 250 },
  { id: 'pkg-16', x: -216, z: -355, area: 'VCPD Downtown HQ Steps', reward: 250 },
  { id: 'pkg-17', x: -216, z: -102, area: 'El Banco Corrupto Grande', reward: 250 },
  { id: 'pkg-18', x: -324, z: -102, area: 'Kaufman Cabs Yard', reward: 250 },
  { id: 'pkg-19', x: -324, z: 148, area: 'Sunshine Autos Lot', reward: 250 },
  { id: 'pkg-20', x: -395, z: 392, area: "Escobar Int'l Runway End", reward: 250 },
];

export const RAMPAGE_MISSIONS = [
  { id: 'rampage-beach', name: 'Ocean Drive Frenzy', x: 326, z: 18, weapon: 'shotgun', targetKills: 6, timeLimitSec: 45, reward: 3000, area: 'Washington Beach' },
  { id: 'rampage-downtown', name: 'Downtown RPG Chaos', x: -216, z: -490, weapon: 'rpg', targetKills: 6, timeLimitSec: 50, reward: 3500, area: 'Financial District' },
  { id: 'rampage-north', name: 'North Point SMG Sweep', x: 288, z: -490, weapon: 'smg', targetKills: 7, timeLimitSec: 45, reward: 3200, area: 'North Vice Point' },
];

export const STREET_RACES = [
  {
    id: 'race-ocean-gp',
    name: 'Ocean Drive Midnight GP',
    startX: 305,
    startZ: 48,
    startYaw: Math.PI,
    reward: 2500,
    entryFee: 0,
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
    startX: 305,
    startZ: 315,
    startYaw: 0,
    reward: 3000,
    entryFee: 0,
    checkpoints: [
      { x: 305, z: 560 },
      { x: 0, z: 560 },
      { x: -305, z: 560 },
      { x: -305, z: 222 },
      { x: 0, z: 222 },
      { x: 305, z: 222 },
    ],
  },
];
