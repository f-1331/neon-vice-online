// 1980s Neon Vice City side activities: Stunt Ramps & Hidden Packages
// All coordinates are verified strictly outside BUILDING_AABBS and inside WORLD_BOUNDS.

export const STUNT_REWARD = 400;
export const STUNT_BONUS_TEXT = 'INSANE STUNT BONUS +$400!';
export const PACKAGE_PICKUP_RADIUS = 2.4;

export const STUNT_RAMPS = [
  {
    id: 'ramp-ocean-drive',
    name: 'Ocean Drive Beach Jump',
    x: 47,
    z: -38,
    yaw: Math.PI / 2, // Launches east from Starfish Ave / Ocean Drive onto the Boardwalk & Beach
    width: 5.2,
    length: 9.5,
    height: 2.6,
    color: '#00f0ff',
  },
  {
    id: 'ramp-boardwalk',
    name: 'Boardwalk Sand Jump',
    x: 68,
    z: 36,
    yaw: 0, // Launches south down the golden Miami Beach sand strip
    width: 5.2,
    length: 9.5,
    height: 2.6,
    color: '#ff2a85',
  },
  {
    id: 'ramp-collins',
    name: 'Collins Ave Overpass Jump',
    x: -20,
    z: -52,
    yaw: 0, // Launches south across the Starfish Ave intersection
    width: 5.2,
    length: 9.5,
    height: 2.6,
    color: '#ffb347',
  },
  {
    id: 'ramp-malibu',
    name: 'Malibu St Jump',
    x: -44,
    z: 20,
    yaw: Math.PI / 2, // Launches east down Malibu St across Collins Ave
    width: 5.2,
    length: 9.5,
    height: 2.6,
    color: '#c84bff',
  },
  {
    id: 'ramp-plaza',
    name: 'Central Plaza Ramp',
    x: -38,
    z: -26,
    yaw: 0, // Launches south straight over the glowing Central Plaza Fountain
    width: 5.2,
    length: 9.5,
    height: 2.6,
    color: '#ff2a85',
  },
  {
    id: 'ramp-south-point',
    name: 'South Point Beach Launch',
    x: 56,
    z: 80,
    yaw: Math.PI / 2, // Launches east off the South Point Boardwalk onto the beach
    width: 5.2,
    length: 9.5,
    height: 2.6,
    color: '#00f0ff',
  },
  {
    id: 'ramp-washington',
    name: 'Washington Blvd Straight Jump',
    x: -80,
    z: -8,
    yaw: Math.PI, // Launches north down the Downtown skyscraper canyon
    width: 5.2,
    length: 9.5,
    height: 2.6,
    color: '#38bdf8',
  },
  {
    id: 'ramp-north-beach',
    name: 'North Beach Jump',
    x: 24,
    z: -100,
    yaw: Math.PI / 2, // Launches east across Ocean Drive toward North Beach
    width: 5.2,
    length: 9.5,
    height: 2.6,
    color: '#ff2a85',
  },
];

// 20 glowing 1980s Neon Tiki / Flamingo collectible packages
export const HIDDEN_PACKAGES = [
  { id: 'pkg-01', x: 104, z: -18, area: 'Ocean Beach Pier', reward: 250 },
  { id: 'pkg-02', x: 76, z: -114, area: 'North Beach Umbrellas', reward: 250 },
  { id: 'pkg-03', x: 88, z: -78, area: 'Coral Bay Beach Umbrellas', reward: 250 },
  { id: 'pkg-04', x: 82, z: 12, area: 'Ocean Beach Umbrellas', reward: 250 },
  { id: 'pkg-05', x: 88, z: 84, area: 'South Point Beach Umbrellas', reward: 250 },
  { id: 'pkg-06', x: 58, z: 132, area: 'South Boardwalk Lookout', reward: 250 },
  { id: 'pkg-07', x: 27, z: -124, area: 'Palm Plaza Terrace Edge', reward: 250 },
  { id: 'pkg-08', x: 28, z: -10, area: 'Ocean View Rooftop Edge', reward: 250 },
  { id: 'pkg-09', x: -8, z: -70, area: 'Coral Bay Back Alley', reward: 250 },
  { id: 'pkg-10', x: -8, z: 50, area: 'Sunset Hotel Alley', reward: 250 },
  { id: 'pkg-11', x: 10, z: 129, area: 'Neon Palace South Alley', reward: 250 },
  { id: 'pkg-12', x: -31, z: -10, area: 'Central Plaza Fountain', reward: 250 },
  { id: 'pkg-13', x: -48, z: -20, area: 'Central Plaza Arcade Edge', reward: 250 },
  { id: 'pkg-14', x: -50, z: -87, area: 'Malibu Club North Alley', reward: 250 },
  { id: 'pkg-15', x: -68, z: 50, area: 'Cherry Pop Back Alley', reward: 250 },
  { id: 'pkg-16', x: -50, z: 130, area: 'Club Tropic South Corner', reward: 250 },
  { id: 'pkg-17', x: -124, z: -124, area: 'Vice Tower Downtown Corner', reward: 250 },
  { id: 'pkg-18', x: -91, z: -70, area: 'Synth Corp Downtown Alley', reward: 250 },
  { id: 'pkg-19', x: -124, z: -10, area: 'Miami Bank Bayfront Corner', reward: 250 },
  { id: 'pkg-20', x: -91, z: 112, area: 'Bayside Downtown Corner', reward: 250 },
];
