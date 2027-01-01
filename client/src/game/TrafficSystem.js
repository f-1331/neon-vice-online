import * as THREE from 'three';
import { followSpeed, redAhead, makeBend, bendPoint, bodyGap, halfLength, halfWidth } from './handling.js';
import { VehicleRig } from './VehicleMesh.js';
import { CharacterRig, streetLook } from './CharacterMesh.js';
import { BUILDING_AABBS, ROADS, clampToNearestLand, getTerrainHeight, isPointOnLand } from '../config/worldData.js';
import { getVehicleSpec } from '../config/vehicleSpecs.js';

// Authentic 1986 Solmar AI Traffic & Sidewalk Pedestrians across East Island,
// Orchid Key, Fairway Cay, Causeway Bridges & West Island Downtown.
// Every lane & pedestrian path stays strictly on LAND_ZONES and clear of BUILDING_AABBS.

const RAGDOLL_GRAVITY = 20.5;
const MAX_CASH_DROPS = 24;
const CASH_EXPIRE_SEC = 45;
const MAX_EJECTED_DRIVERS = 6;
const DOWNED_RESPAWN_SEC = 5.5;
const MAX_IMPACT_RINGS = 14;
const ANGRY_DRIVER_CHANCE = 0.45;
const ANGRY_DRIVER_SPEED = 6.2;
const ANGRY_DRIVER_PUNCH_RANGE = 2.1;
const ANGRY_DRIVER_DAMAGE = 7;
const TURF_SPAWN_CHANCE = 0.35;
const DRIVER_OUTFITS = [
  'vice-white',
  'neon-pink',
  'miami-cyan',
  'sunset-gold',
  'midnight-purple',
  'tommy-hawaiian',
];

const TURF_GANGS = {
  cubans: {
    id: 'cubans',
    name: 'Cuban',
    jacketColors: ['#ffffff'],
    pantsColor: '#475569',
    accentHex: 0xdc2626,
    hp: 70,
  },
  haitians: {
    id: 'haitians',
    name: 'Haitian',
    jacketColors: ['#38bdf8', '#9333ea'],
    pantsColor: '#1e293b',
    accentHex: 0x38bdf8,
    hp: 70,
  },
  sharks: {
    id: 'sharks',
    name: 'Shark',
    jacketColors: ['#14b8a6'],
    pantsColor: '#1d4ed8',
    accentHex: 0x2dd4bf,
    hp: 70,
  },
};

function getNeighborhoodTurfGang(x, z) {
  if (x < -160 && z > 40) return 'cubans';
  if (x < -160 && z < 40 && z > -220) return 'haitians';
  if (x > 160 && z < -160) return 'sharks';
  return null;
}

export const TRAFFIC_ROUTES = [
  // East Island — Ocean Drive (x = 305) — lively traffic right past Ocean View Hotel across 1.8km!
  { id: 'ai-1', axis: 'z', laneX: 302.5, min: -660, max: 620, pos: 132, dir: 1, speed: 13.4, model: 'oceanic', name: 'Coastline', color: '#22c1c3', neon: '#ff2a85' },
  { id: 'ai-2', axis: 'z', laneX: 307.5, min: -660, max: 620, pos: 210, dir: -1, speed: 14.2, model: 'cheetah', name: 'Falcata', color: '#ff5f8d', neon: '#00f0ff' },
  // East Island — Washington Ave (x = 195)
  { id: 'ai-3', axis: 'z', laneX: 192.5, min: -660, max: 620, pos: -120, dir: 1, speed: 12.6, model: 'taxi', name: 'Bluebird Cab', color: '#facc15', neon: '#ffb347' },
  { id: 'ai-4', axis: 'z', laneX: 197.5, min: -660, max: 620, pos: 165, dir: -1, speed: 13.0, model: 'admiral', name: 'Regent', color: '#f8fafc', neon: '#00f0ff' },
  // West Island — Bayshore Blvd (x = -195) (stops cleanly at z = 260 north of Port Solmar Warehouse)
  { id: 'ai-5', axis: 'z', laneX: -197.5, min: -660, max: 260, pos: -140, dir: 1, speed: 13.2, model: 'stinger', name: 'Mistral', color: '#38bdf8', neon: '#ff2a85' },
  { id: 'ai-6', axis: 'z', laneX: -192.5, min: -660, max: 260, pos: 140, dir: -1, speed: 12.4, model: 'taxi', name: 'Bluebird Cab', color: '#facc15', neon: '#facc15' },
  // West Island — Mainland Ave (x = -305)
  { id: 'ai-7', axis: 'z', laneX: -307.5, min: -660, max: 620, pos: -80, dir: 1, speed: 13.0, model: 'admiral', name: 'Regent', color: '#fb923c', neon: '#00f0ff' },
  { id: 'ai-8', axis: 'z', laneX: -302.5, min: -660, max: 620, pos: 190, dir: -1, speed: 14.0, model: 'infernus', name: 'Vulcano', color: '#a855f7', neon: '#ff2a85' },
  // North Prawn Causeway (z = -295) — East <-> West Causeway
  { id: 'ai-9', axis: 'x', laneZ: -292.5, min: -620, max: 405, pos: -60, dir: 1, speed: 13.2, model: 'oceanic', name: 'Coastline', color: '#2dd4bf', neon: '#ff2a85' },
  // Fairway Cay Bridge (z = -165) — East <-> West Causeway
  { id: 'ai-10', axis: 'x', laneZ: -162.5, min: -620, max: 405, pos: 75, dir: -1, speed: 12.8, model: 'stinger', name: 'Mistral', color: '#c084fc', neon: '#00f0ff' },
  // Orchid Key Bridge (z = 78) — East <-> West Causeway
  { id: 'ai-11', axis: 'x', laneZ: 80.6, min: -620, max: 405, pos: -85, dir: 1, speed: 13.8, model: 'cheetah', name: 'Falcata', color: '#f43f5e', neon: '#00f0ff' },
  // Port Solmar Ocean Bridge (z = 222) — East <-> West Causeway
  { id: 'ai-12', axis: 'x', laneZ: 224.5, min: -620, max: 405, pos: 90, dir: -1, speed: 12.6, model: 'admiral', name: 'Regent', color: '#34d399', neon: '#ffb347' },
  // === 6 NEW MEGA-ARCHIPELAGO TRAFFIC ROUTES (250m distance-culled for zero extra GPU cost!) ===
  // Collins Beach Blvd (x = 415) — East Island Atlantic Coastline
  { id: 'ai-13', axis: 'z', laneX: 412.5, min: -680, max: 600, pos: -220, dir: 1, speed: 13.6, model: 'stinger', name: 'Mistral', color: '#ff2a85', neon: '#00f0ff' },
  // Westside Ave (x = -460) — Financial District, Saffron Quarter & Airport West
  { id: 'ai-14', axis: 'z', laneX: -462.5, min: -680, max: 620, pos: -260, dir: 1, speed: 13.2, model: 'oceanic', name: 'Coastline', color: '#38bdf8', neon: '#ffb347' },
  // Fort Calder Hwy (x = -620) — Far West Mainland & Fort Calder Air Base
  { id: 'ai-15', axis: 'z', laneX: -617.5, min: -660, max: 600, pos: 380, dir: -1, speed: 12.8, model: 'admiral', name: 'Regent', color: '#a3e635', neon: '#facc15' },
  // North Bay Expressway (z = -560) — Far North East <-> West Causeway
  { id: 'ai-16', axis: 'x', laneZ: -557.5, min: -620, max: 405, pos: -80, dir: 1, speed: 14.4, model: 'infernus', name: 'Vulcano', color: '#fde047', neon: '#ff2a85' },
  // Key Solmar Causeway (z = 560) — Far South Key Solmar Island Causeway
  { id: 'ai-17', axis: 'x', laneZ: 562.5, min: -620, max: 405, pos: 60, dir: -1, speed: 13.5, model: 'cheetah', name: 'Falcata', color: '#00e5ff', neon: '#ff2a85' },
  // North Ocean Drive (x = 305, z = -580) — North Lantern Point Cruiser
  { id: 'ai-18', axis: 'z', laneX: 302.5, min: -700, max: -240, pos: -580, dir: 1, speed: 13.8, model: 'taxi', name: 'Bluebird Cab', color: '#facc15', neon: '#00f0ff' },
  // === 8 NEW 3.2KM EXPANSION ISLAND TRAFFIC ROUTES (250m distance-culled -> 0 extra FPS cost!) ===
  // Paradise Island — Paradise Lagoon Blvd (x = 785) & Casino Strip Ave (x = 950)
  { id: 'ai-19', axis: 'z', laneX: 782.5, min: -380, max: 380, pos: -120, dir: 1, speed: 14.2, model: 'infernus', name: 'Vulcano', color: '#ff2a85', neon: '#00f0ff' },
  { id: 'ai-20', axis: 'z', laneX: 952.5, min: -380, max: 380, pos: 140, dir: -1, speed: 14.6, model: 'cheetah', name: 'Falcata', color: '#00f0ff', neon: '#ff2a85' },
  // Grand Trans-Solmar Mega-Causeway (z = 222) — East <-> Paradise Island Connector
  { id: 'ai-21', axis: 'x', laneZ: 219.5, min: 305, max: 1110, pos: 640, dir: 1, speed: 14.8, model: 'stinger', name: 'Mistral', color: '#ffd84d', neon: '#ff2a85' },
  // West Industrial Peninsula — Industrial Wharf Rd (x = -980) & Sunshine Motorway (x = -1210)
  { id: 'ai-22', axis: 'z', laneX: -982.5, min: -460, max: 460, pos: -180, dir: 1, speed: 13.4, model: 'admiral', name: 'Regent', color: '#94a3b8', neon: '#facc15' },
  { id: 'ai-23', axis: 'z', laneX: -1207.5, min: -460, max: 460, pos: 160, dir: -1, speed: 15.2, model: 'cheetah', name: 'Falcata', color: '#facc15', neon: '#ff2a85' },
  // North Bay Resort Keys — North Bay Promenade (z = -1010) & Ocean Drive Skyway
  { id: 'ai-24', axis: 'x', laneZ: -1007.5, min: -400, max: 400, pos: -120, dir: 1, speed: 14.0, model: 'infernus', name: 'Vulcano', color: '#f8fafc', neon: '#ffd84d' },
  { id: 'ai-25', axis: 'z', laneX: 307.5, min: -1200, max: -560, pos: -880, dir: -1, speed: 14.5, model: 'oceanic', name: 'Coastline', color: '#c084fc', neon: '#00f0ff' },
  // South Solmar Keys — Overseas Keys Promenade (z = 1020)
  { id: 'ai-26', axis: 'x', laneZ: 1022.5, min: -390, max: 390, pos: 110, dir: -1, speed: 13.8, model: 'stinger', name: 'Mistral', color: '#22d3ee', neon: '#ff2a85' },
  // Armored Solmar Vaultline Cash Van — shoot or ram to breach for $2,800 in road cash bundles!
  { id: 'securicar-1', isSecuricar: true, axis: 'z', laneX: 302.5, min: -460, max: 460, pos: 60, dir: -1, speed: 10.6, model: 'admiral', name: 'Solmar Vaultline', color: '#1e293b', neon: '#facc15', customHp: 140 },
  // === +40% LIVING TRAFFIC DENSITY BOOST (11 EXTRA RETRO CRUISERS, 250m DISTANCE-CULLED -> 60 FPS!) ===
  { id: 'ai-27', axis: 'z', laneX: 302.5, min: -660, max: 620, pos: -280, dir: 1, speed: 13.8, model: 'cheetah', name: 'Falcata', color: '#00f0ff', neon: '#ff2a85' },
  { id: 'ai-28', axis: 'z', laneX: 307.5, min: -660, max: 620, pos: -140, dir: -1, speed: 14.0, model: 'infernus', name: 'Vulcano', color: '#f8fafc', neon: '#00f0ff' },
  { id: 'ai-29', axis: 'z', laneX: 192.5, min: -660, max: 620, pos: 290, dir: 1, speed: 12.8, model: 'oceanic', name: 'Coastline', color: '#ff5fa2', neon: '#ffd84d' },
  { id: 'ai-30', axis: 'z', laneX: 417.5, min: -680, max: 600, pos: 180, dir: -1, speed: 14.4, model: 'stinger', name: 'Mistral', color: '#fde047', neon: '#00f0ff' },
  { id: 'ai-31', axis: 'z', laneX: -197.5, min: -660, max: 260, pos: 110, dir: 1, speed: 13.5, model: 'admiral', name: 'Regent', color: '#e2e8f0', neon: '#ff2a85' },
  { id: 'ai-32', axis: 'z', laneX: -302.5, min: -660, max: 620, pos: -290, dir: -1, speed: 13.2, model: 'taxi', name: 'Bluebird Cab', color: '#facc15', neon: '#ffb347' },
  { id: 'ai-33', axis: 'z', laneX: -457.5, min: -680, max: 620, pos: 160, dir: -1, speed: 13.6, model: 'cheetah', name: 'Falcata', color: '#dc2626', neon: '#ffb347' },
  { id: 'ai-34', axis: 'x', laneZ: 75.5, min: -620, max: 405, pos: 120, dir: -1, speed: 14.0, model: 'infernus', name: 'Vulcano', color: '#ff2a85', neon: '#00f0ff' },
  { id: 'ai-35', axis: 'x', laneZ: -167.5, min: -620, max: 405, pos: -160, dir: 1, speed: 13.0, model: 'oceanic', name: 'Coastline', color: '#38bdf8', neon: '#ffd84d' },
  { id: 'ai-36', axis: 'z', laneX: 947.5, min: -380, max: 380, pos: -210, dir: 1, speed: 14.5, model: 'stinger', name: 'Mistral', color: '#c084fc', neon: '#00f0ff' },
  { id: 'ai-37', axis: 'x', laneZ: 224.5, min: 305, max: 1110, pos: 840, dir: -1, speed: 14.2, model: 'cheetah', name: 'Falcata', color: '#00e5ff', neon: '#ff2a85' },
  // === 24 EXTRA CRUISERS -> 62 TOTAL LIVING VEHICLES (260m DISTANCE-CULLED -> 60 FPS!) ===
  { id: 'ai-38', axis: 'z', laneX: 302.5, min: -660, max: 620, pos: -440, dir: 1, speed: 13.6, model: 'sabre', name: 'Brawler Turbo', color: '#dc2626', neon: '#ffd84d' },
  { id: 'ai-39', axis: 'z', laneX: 307.5, min: -660, max: 620, pos: 420, dir: -1, speed: 14.2, model: 'comet', name: 'Halcyon Targa', color: '#facc15', neon: '#00f0ff' },
  { id: 'ai-40', axis: 'z', laneX: 197.5, min: -660, max: 620, pos: -380, dir: -1, speed: 12.2, model: 'rancher', name: 'Solmar Prospector', color: '#2d6a4f', neon: '#ffd84d' },
  { id: 'ai-41', axis: 'z', laneX: 192.5, min: -660, max: 620, pos: 470, dir: 1, speed: 13.8, model: 'deluxo', name: 'Argento GT', color: '#cbd5e1', neon: '#ff2a85' },
  { id: 'ai-42', axis: 'z', laneX: 412.5, min: -680, max: 600, pos: 410, dir: 1, speed: 14.4, model: 'banshee', name: 'Corsario', color: '#00d9ff', neon: '#ff2a85' },
  { id: 'ai-43', axis: 'z', laneX: 417.5, min: -680, max: 600, pos: -490, dir: -1, speed: 14.0, model: 'comet', name: 'Halcyon Targa', color: '#fb7185', neon: '#00f0ff' },
  { id: 'ai-44', axis: 'z', laneX: -192.5, min: -660, max: 260, pos: -430, dir: -1, speed: 13.4, model: 'sabre', name: 'Brawler Turbo', color: '#f97316', neon: '#ffb347' },
  { id: 'ai-45', axis: 'z', laneX: -307.5, min: -660, max: 620, pos: 420, dir: 1, speed: 12.4, model: 'rancher', name: 'Solmar Prospector', color: '#475569', neon: '#00f0ff' },
  { id: 'ai-46', axis: 'z', laneX: -302.5, min: -660, max: 620, pos: -520, dir: -1, speed: 14.2, model: 'banshee', name: 'Corsario', color: '#38bdf8', neon: '#ff2a85' },
  { id: 'ai-47', axis: 'z', laneX: -462.5, min: -680, max: 620, pos: 440, dir: 1, speed: 13.6, model: 'sabre', name: 'Brawler Turbo', color: '#b91c1c', neon: '#ffd84d' },
  { id: 'ai-48', axis: 'z', laneX: -457.5, min: -680, max: 620, pos: -490, dir: -1, speed: 12.6, model: 'taxi', name: 'Bluebird Cab', color: '#facc15', neon: '#ffb347' },
  { id: 'ai-49', axis: 'z', laneX: -622.5, min: -660, max: 600, pos: -220, dir: 1, speed: 12.2, model: 'rancher', name: 'Solmar Prospector', color: '#3f6212', neon: '#facc15' },
  { id: 'ai-50', axis: 'x', laneZ: -35.5, min: -640, max: -200, pos: -380, dir: 1, speed: 12.8, model: 'admiral', name: 'Regent', color: '#f8fafc', neon: '#00f0ff' },
  { id: 'ai-51', axis: 'x', laneZ: 452.5, min: -640, max: -200, pos: -420, dir: -1, speed: 12.5, model: 'taxi', name: 'Bluebird Cab', color: '#facc15', neon: '#00f0ff' },
  { id: 'ai-52', axis: 'x', laneZ: -297.5, min: -620, max: 405, pos: 190, dir: -1, speed: 13.8, model: 'deluxo', name: 'Argento GT', color: '#94a3b8', neon: '#ff2a85' },
  { id: 'ai-53', axis: 'x', laneZ: 80.6, min: -620, max: 405, pos: 240, dir: 1, speed: 14.0, model: 'comet', name: 'Halcyon Targa', color: '#fde047', neon: '#00f0ff' },
  { id: 'ai-54', axis: 'x', laneZ: 557.5, min: -620, max: 405, pos: -260, dir: 1, speed: 13.4, model: 'sabre', name: 'Brawler Turbo', color: '#ef4444', neon: '#ffd84d' },
  { id: 'ai-55', axis: 'z', laneX: 787.5, min: -380, max: 380, pos: 220, dir: -1, speed: 14.4, model: 'comet', name: 'Halcyon Targa', color: '#facc15', neon: '#ff2a85' },
  { id: 'ai-56', axis: 'z', laneX: 1107.5, min: -360, max: 360, pos: -90, dir: 1, speed: 14.6, model: 'banshee', name: 'Corsario', color: '#22d3ee', neon: '#ff2a85' },
  { id: 'ai-57', axis: 'x', laneZ: -162.5, min: 310, max: 1110, pos: 720, dir: -1, speed: 14.0, model: 'deluxo', name: 'Argento GT', color: '#cbd5e1', neon: '#00f0ff' },
  { id: 'ai-58', axis: 'z', laneX: -977.5, min: -460, max: 460, pos: 240, dir: -1, speed: 12.6, model: 'rancher', name: 'Solmar Prospector', color: '#4d7c0f', neon: '#ffd84d' },
  { id: 'ai-59', axis: 'z', laneX: -1212.5, min: -460, max: 460, pos: -240, dir: 1, speed: 14.2, model: 'sabre', name: 'Brawler Turbo', color: '#dc2626', neon: '#00f0ff' },
  { id: 'ai-60', axis: 'z', laneX: 2.5, min: -1220, max: -980, pos: -1100, dir: -1, speed: 13.8, model: 'comet', name: 'Halcyon Targa', color: '#ff5fa2', neon: '#00f0ff' },
  { id: 'ai-61', axis: 'x', laneZ: 1017.5, min: -390, max: 390, pos: -140, dir: 1, speed: 12.6, model: 'rancher', name: 'Solmar Prospector', color: '#15803d', neon: '#ffd84d' },
  // More kinds of traffic, and the roads to the outer islands
  { id: 'ai-62', axis: 'z', laneX: 952.5, min: -1160, max: 1160, pos: -820, dir: 1, speed: 12, model: 'bus', name: "Solmar Transit Bus", color: '#2e86ab', neon: '#00f0ff' },
  { id: 'ai-63', axis: 'z', laneX: 947.5, min: -1160, max: 1160, pos: 820, dir: -1, speed: 14, model: 'hatch', name: "Piko 1.1", color: '#f6ae2d', neon: '#00f0ff' },
  { id: 'ai-64', axis: 'x', laneZ: 1022.5, min: -1180, max: 1120, pos: 900, dir: 1, speed: 12, model: 'camper', name: "Drifter Camper", color: '#f7f7f2', neon: '#00f0ff' },
  { id: 'ai-65', axis: 'x', laneZ: 1017.5, min: -1180, max: 1120, pos: -900, dir: -1, speed: 13, model: 'pickup', name: "Bracero Pickup", color: '#7cb518', neon: '#00f0ff' },
  { id: 'ai-66', axis: 'x', laneZ: -1007.5, min: -410, max: 1120, pos: 800, dir: 1, speed: 13, model: 'wagon', name: "Brisa Wagon", color: '#e4572e', neon: '#00f0ff' },
  { id: 'ai-67', axis: 'x', laneZ: -1012.5, min: -410, max: 1120, pos: 300, dir: -1, speed: 12, model: 'van', name: "Mule Van", color: '#9d4edd', neon: '#00f0ff' },
  { id: 'ai-68', axis: 'z', laneX: -982.5, min: -470, max: 1160, pos: 900, dir: 1, speed: 13, model: 'hotrod', name: "Copperhead '38", color: '#2a9d8f', neon: '#00f0ff' },
  { id: 'ai-69', axis: 'z', laneX: -977.5, min: -470, max: 1160, pos: 300, dir: -1, speed: 11, model: 'boxtruck', name: "Haulmaster Truck", color: '#2e86ab', neon: '#00f0ff' },
  { id: 'ai-70', axis: 'z', laneX: 302.5, min: -660, max: 620, pos: -300, dir: 1, speed: 11, model: 'bus', name: "Solmar Transit Bus", color: '#f6ae2d', neon: '#00f0ff' },
  { id: 'ai-71', axis: 'z', laneX: 307.5, min: -660, max: 620, pos: -420, dir: -1, speed: 13, model: 'limo', name: "Grandeza Limousine", color: '#f7f7f2', neon: '#00f0ff' },
  { id: 'ai-72', axis: 'z', laneX: 192.5, min: -660, max: 620, pos: 330, dir: 1, speed: 12, model: 'icecream', name: "Frosty Cone Truck", color: '#7cb518', neon: '#00f0ff' },
  { id: 'ai-73', axis: 'z', laneX: 197.5, min: -660, max: 620, pos: -380, dir: -1, speed: 13, model: 'scooter', name: "Pistacho 125", color: '#e4572e', neon: '#00f0ff' },
  { id: 'ai-74', axis: 'z', laneX: -307.5, min: -660, max: 620, pos: 330, dir: 1, speed: 12, model: 'boxtruck', name: "Haulmaster Truck", color: '#9d4edd', neon: '#00f0ff' },
  { id: 'ai-75', axis: 'z', laneX: -302.5, min: -660, max: 620, pos: -400, dir: -1, speed: 13, model: 'van', name: "Mule Van", color: '#2a9d8f', neon: '#00f0ff' },
  { id: 'ai-76', axis: 'z', laneX: -197.5, min: -660, max: 260, pos: -420, dir: 1, speed: 14, model: 'ambulance', name: "Mercy Ambulance", color: '#2e86ab', neon: '#00f0ff' },
  { id: 'ai-77', axis: 'z', laneX: -192.5, min: -660, max: 260, pos: -300, dir: -1, speed: 13, model: 'chopper', name: "Long Rider 1200", color: '#f6ae2d', neon: '#00f0ff' },
  { id: 'ai-78', axis: 'x', laneZ: -292.5, min: -620, max: 405, pos: 300, dir: 1, speed: 12, model: 'hatch', name: "Piko 1.1", color: '#f7f7f2', neon: '#00f0ff' },
  { id: 'ai-79', axis: 'x', laneZ: 1167, min: 735, max: 1125, pos: 900, dir: 1, speed: 10, model: 'buggy', name: "Dune Hopper", color: '#7cb518', neon: '#00f0ff' },
  { id: 'ai-80', axis: 'x', laneZ: -1172.5, min: 735, max: 1125, pos: 850, dir: -1, speed: 10, model: 'camper', name: "Drifter Camper", color: '#e4572e', neon: '#00f0ff' },
  { id: 'ai-81', axis: 'x', laneZ: 802.5, min: -1185, max: -735, pos: -900, dir: 1, speed: 10, model: 'pickup', name: "Bracero Pickup", color: '#9d4edd', neon: '#00f0ff' },
];

// Busier streets: more vehicles of more kinds on the same lanes, each starting half a lane further on
const EXTRA_MODELS = ['hatch', 'wagon', 'comet', 'pickup', 'taxi', 'van', 'sabre', 'oceanic', 'scooter', 'rancher', 'limo', 'deluxo',
  'camper', 'bus', 'hotrod', 'stinger', 'buggy', 'icecream', 'admiral', 'chopper', 'boxtruck', 'banshee', 'cheetah', 'infernus', 'ambulance', 'firetruck'];
const EXTRA_COLORS = ['#ff5f8d', '#22c1c3', '#f6ae2d', '#f7f7f2', '#38bdf8', '#9d4edd', '#e4572e', '#7cb518', '#2e86ab', '#33415c', '#fde047', '#2a9d8f'];

const halfWayOn = (r) => r.min + ((r.pos - r.min + (r.max - r.min) / 2) % (r.max - r.min));

const PLAIN_ROUTES = TRAFFIC_ROUTES.filter((r) => !r.isSecuricar);
for (let i = 0; TRAFFIC_ROUTES.length < 150; i++) {
  const r = PLAIN_ROUTES[i % PLAIN_ROUTES.length];
  const model = EXTRA_MODELS[i % EXTRA_MODELS.length];
  const color = model === 'taxi' ? '#facc15' : EXTRA_COLORS[(i * 5) % EXTRA_COLORS.length];
  TRAFFIC_ROUTES.push({ ...r, id: `ai-x${i + 1}`, pos: halfWayOn(r), speed: 11 + (i % 7) * 0.5, model, name: getVehicleSpec(model).name, color });
}

// Keep to the right, as buildLanes does: a route against its lane's direction met the others head-on and drove through them
for (const r of TRAFFIC_ROUTES) {
  const z = r.axis === 'z';
  const at = z ? r.laneX : r.laneZ;
  const road = (z ? ROADS.vertical : ROADS.horizontal).find((q) => Math.abs((z ? q.x : q.z) - at) < 4);
  if (road) r.dir = (at > (z ? road.x : road.z)) === z ? -1 : 1;
}

const halfLen = (o) => halfLength(o.rig?.model);
const _gap = { x: 0, z: 0, d: 0 };

export const PEDESTRIAN_ROUTES = [
  // === 1. OCEAN VIEW HOTEL & OCEAN DRIVE SIDEWALKS (6) ===
  { id: 'ped-ov-1', axis: 'z', laneX: 283.5, min: 105, max: 195, pos: 136, dir: 1, speed: 2.1, outfit: 'neon-pink' },
  { id: 'ped-ov-2', axis: 'z', laneX: 287.5, min: 120, max: 210, pos: 158, dir: -1, speed: 2.0, outfit: 'vice-white' },
  { id: 'ped-ov-3', axis: 'z', laneX: 317.5, min: 100, max: 210, pos: 148, dir: -1, speed: 2.2, outfit: 'sunset-gold' },
  { id: 'ped-ov-4', axis: 'z', laneX: 285.0, min: 235, max: 320, pos: 274, dir: 1, speed: 2.0, outfit: 'miami-cyan' },
  { id: 'ped-ov-5', axis: 'z', laneX: 319.0, min: 235, max: 325, pos: 282, dir: 1, speed: 2.3, outfit: 'tommy-hawaiian' },
  { id: 'ped-ov-6', axis: 'z', laneX: 283.5, min: -135, max: -55, pos: -102, dir: -1, speed: 2.1, outfit: 'midnight-purple' },

  // === 2. SOLMAR BEACH BOARDWALK & GOLDEN SAND (x = 330..365) (6) ===
  { id: 'ped-beach-1', axis: 'z', laneX: 332.0, min: -140, max: 40, pos: -50, dir: 1, speed: 2.4, outfit: 'miami-cyan' },
  { id: 'ped-beach-2', axis: 'z', laneX: 336.0, min: 60, max: 230, pos: 148, dir: -1, speed: 2.3, outfit: 'tommy-hawaiian' },
  { id: 'ped-beach-3', axis: 'z', laneX: 348.0, min: -80, max: 140, pos: 35, dir: 1, speed: 2.5, outfit: 'vice-white' },
  { id: 'ped-beach-4', axis: 'z', laneX: 358.0, min: -180, max: 60, pos: -60, dir: -1, speed: 2.1, outfit: 'neon-pink' },
  { id: 'ped-beach-5', axis: 'z', laneX: 364.0, min: 80, max: 280, pos: 175, dir: -1, speed: 2.2, outfit: 'sunset-gold' },
  { id: 'ped-beach-6', axis: 'z', laneX: 342.0, min: -280, max: -140, pos: -210, dir: 1, speed: 2.2, outfit: 'miami-cyan' },

  // === 3. FLAMINGO ROW, LANTERN POINT & NORTHGATE SIDEWALKS (3) ===
  { id: 'ped-wash-1', axis: 'z', laneX: 214.0, min: -135, max: 50, pos: -40, dir: 1, speed: 2.1, outfit: 'midnight-purple' },
  { id: 'ped-wash-2', axis: 'z', laneX: 214.5, min: 95, max: 210, pos: 150, dir: -1, speed: 2.2, outfit: 'neon-pink' },
  { id: 'ped-wash-3', axis: 'z', laneX: 286.0, min: -370, max: -200, pos: -285, dir: 1, speed: 2.1, outfit: 'sunset-gold' },

  // === 4. ORCHID KEY / MARLOW HOUSE (x = -40..40, z = 62..96) (4) ===
  { id: 'ped-star-1', axis: 'x', laneZ: 63.0, min: -38, max: 38, pos: -14, dir: 1, speed: 2.0, outfit: 'vice-white' },
  { id: 'ped-star-2', axis: 'x', laneZ: 66.5, min: -34, max: 34, pos: 16, dir: -1, speed: 2.1, outfit: 'sunset-gold' },
  { id: 'ped-star-3', axis: 'x', laneZ: 91.5, min: -38, max: 38, pos: 12, dir: 1, speed: 1.9, outfit: 'neon-pink' },
  { id: 'ped-star-4', axis: 'x', laneZ: 95.5, min: -36, max: 36, pos: -18, dir: -1, speed: 2.0, outfit: 'miami-cyan' },

  // === 5. DOWNTOWN, SAFFRON QUARTER & TAMARIND HEIGHTS SIDEWALKS (13) ===
  { id: 'ped-dt-1', axis: 'z', laneX: -214.0, min: -370, max: -200, pos: -280, dir: 1, speed: 2.1, outfit: 'midnight-purple' },
  { id: 'ped-dt-2', axis: 'z', laneX: -286.0, min: -370, max: -195, pos: -260, dir: -1, speed: 2.2, outfit: 'vice-white' },
  { id: 'ped-dt-3', axis: 'z', laneX: -322.0, min: -370, max: -200, pos: -310, dir: 1, speed: 2.1, outfit: 'sunset-gold' },
  { id: 'ped-lh-1', axis: 'z', laneX: -214.0, min: -140, max: 35, pos: -40, dir: -1, speed: 2.1, outfit: 'miami-cyan' },
  { id: 'ped-lh-2', axis: 'z', laneX: -322.0, min: 55, max: 205, pos: 115, dir: 1, speed: 2.2, outfit: 'tommy-hawaiian' },
  // Tamarind Heights Cuban Turf Sidewalks (x < -160, z > 40)
  { id: 'ped-havana-1', axis: 'z', laneX: -286.0, min: 65, max: 205, pos: 110, dir: 1, speed: 2.1, outfit: 'vice-white' },
  { id: 'ped-havana-2', axis: 'x', laneZ: 96.0, min: -440, max: -220, pos: -340, dir: -1, speed: 2.0, outfit: 'sunset-gold' },
  { id: 'ped-havana-3', axis: 'z', laneX: -442.0, min: 60, max: 210, pos: 130, dir: 1, speed: 2.1, outfit: 'vice-white' },
  // Saffron Quarter Haitian Turf Sidewalks (x < -160, z < 40 && z > -220)
  { id: 'ped-haiti-1', axis: 'z', laneX: -286.0, min: -195, max: 20, pos: -45, dir: 1, speed: 2.1, outfit: 'miami-cyan' },
  { id: 'ped-haiti-2', axis: 'z', laneX: -442.0, min: -195, max: 20, pos: -120, dir: -1, speed: 2.0, outfit: 'midnight-purple' },
  { id: 'ped-haiti-3', axis: 'x', laneZ: -145.0, min: -440, max: -220, pos: -310, dir: 1, speed: 2.1, outfit: 'miami-cyan' },
  // Lantern Point Shark Turf Sidewalks (x > 160, z < -160)
  { id: 'ped-vp-1', axis: 'z', laneX: 286.0, min: -420, max: -180, pos: -240, dir: 1, speed: 2.1, outfit: 'miami-cyan' },
  { id: 'ped-vp-2', axis: 'z', laneX: 322.0, min: -420, max: -180, pos: -330, dir: -1, speed: 2.2, outfit: 'tommy-hawaiian' },
  { id: 'ped-vp-3', axis: 'z', laneX: 214.0, min: -420, max: -180, pos: -290, dir: 1, speed: 2.1, outfit: 'vice-white' },
  { id: 'ped-vp-4', axis: 'z', laneX: 356.0, min: -420, max: -180, pos: -360, dir: -1, speed: 2.1, outfit: 'miami-cyan' },

  // === 6. PARADISE ISLAND, WEST INDUSTRIAL, NORTH BAY KEYS & SOUTH SOLMAR KEYS (12 — 175m culled!) ===
  { id: 'ped-par-1', axis: 'z', laneX: 934.0, min: -340, max: -195, pos: -265, dir: 1, speed: 2.1, outfit: 'neon-pink' },
  { id: 'ped-par-2', axis: 'z', laneX: 934.0, min: -60, max: 140, pos: 25, dir: -1, speed: 2.2, outfit: 'vice-white' },
  { id: 'ped-par-3', axis: 'z', laneX: 1126.0, min: -280, max: 260, pos: 10, dir: 1, speed: 2.3, outfit: 'miami-cyan' },
  { id: 'ped-par-4', axis: 'z', laneX: 800.0, min: -120, max: 180, pos: 40, dir: -1, speed: 2.0, outfit: 'sunset-gold' },
  { id: 'ped-ind-1', axis: 'z', laneX: -1194.0, min: -220, max: 180, pos: 60, dir: 1, speed: 2.1, outfit: 'midnight-purple' },
  { id: 'ped-ind-2', axis: 'z', laneX: -996.0, min: -440, max: -240, pos: -340, dir: -1, speed: 2.0, outfit: 'vice-white' },
  { id: 'ped-ind-3', axis: 'z', laneX: -996.0, min: 250, max: 430, pos: 340, dir: 1, speed: 2.1, outfit: 'sunset-gold' },
  { id: 'ped-nb-1', axis: 'x', laneZ: -995.0, min: -280, max: 280, pos: 80, dir: 1, speed: 2.2, outfit: 'neon-pink' },
  { id: 'ped-nb-2', axis: 'x', laneZ: -1026.0, min: -280, max: 280, pos: -90, dir: -1, speed: 2.1, outfit: 'tommy-hawaiian' },
  { id: 'ped-nb-3', axis: 'x', laneZ: -1205.0, min: -260, max: 260, pos: 20, dir: 1, speed: 2.0, outfit: 'miami-cyan' },
  { id: 'ped-sk-1', axis: 'x', laneZ: 1005.0, min: -280, max: 280, pos: 70, dir: -1, speed: 2.1, outfit: 'vice-white' },
  { id: 'ped-sk-2', axis: 'x', laneZ: 1036.0, min: -260, max: 260, pos: -60, dir: 1, speed: 2.2, outfit: 'sunset-gold' },
];

const FIRST_WALKERS = [...PEDESTRIAN_ROUTES];
for (let i = 0; PEDESTRIAN_ROUTES.length < 76; i++) {
  const r = FIRST_WALKERS[(i * 2) % FIRST_WALKERS.length];
  PEDESTRIAN_ROUTES.push({ ...r, id: `ped-x${i + 1}`, pos: halfWayOn(r), dir: -r.dir });
}

// Every stretch of road (or pavement) that can be used without obstacles, one entry per direction.
// People keep to their pavement between two crossings; cars keep to the right.
export function buildLanes(offsetFor, { pad, minLength, stopAtRoads = false }) {
  const lanes = [];
  const roads = [...ROADS.vertical.map((r) => ['z', r.x, r.minZ, r.maxZ, r.width]), ...ROADS.horizontal.map((r) => ['x', r.z, r.minX, r.maxX, r.width])];
  for (const [axis, line, from, to, width] of roads) {
    for (const dir of [1, -1]) {
      const lane = line + offsetFor(width) * (axis === 'z' ? -dir : dir);
      const solids = BUILDING_AABBS.filter((b) => (axis === 'z' ? lane > b.minX - pad && lane < b.maxX + pad : lane > b.minZ - pad && lane < b.maxZ + pad));
      const crossing = stopAtRoads ? roads.filter((r) => r[0] !== axis && lane > r[2] - 1 && lane < r[3] + 1) : [];
      let start = null;
      for (let at = from + 4; at <= to; at += 4) {
        const x = axis === 'z' ? lane : at;
        const z = axis === 'z' ? at : lane;
        const ok = at + 4 <= to && isPointOnLand(x, z) && getTerrainHeight(x, z) < 0.05 &&
          !solids.some((b) => (axis === 'z' ? at > b.minZ - pad - 4 && at < b.maxZ + pad + 4 : at > b.minX - pad - 4 && at < b.maxX + pad + 4)) &&
          !crossing.some((r) => Math.abs(at - r[1]) < r[4] / 2 + 1);
        if (ok) start ??= at;
        else if (start !== null) {
          if (at - 4 - start >= minLength) lanes.push({ axis, lane, dir, min: start, max: at - 4 });
          start = null;
        }
      }
    }
  }
  return lanes;
}

const _look = new THREE.Vector3();
const CARS_AROUND_PLAYER = 85;
const PEOPLE_AROUND_PLAYER = 45;
// Further from the player than this, a driver looks at lights, neighbours and crossings only every 3rd frame
const THINK_ALWAYS_SQ = 90 * 90;

// Cars only look at what is in their own square of the city and the ones around it
const CELL = 16; // further than any car looks ahead
const cellKey = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);

function sortIntoCells(cells, list) {
  for (const o of list) {
    const key = cellKey(o.x, o.z);
    const cell = cells.get(key);
    if (cell) cell.push(o);
    else cells.set(key, [o]);
  }
}

function forEachNear(cells, x, z, visit) {
  for (let dx = -CELL; dx <= CELL; dx += CELL) {
    for (let dz = -CELL; dz <= CELL; dz += CELL) cells.get(cellKey(x + dx, z + dz))?.forEach(visit);
  }
}

function getRouteYaw(axis, dir) {
  if (axis === 'z') return dir >= 0 ? 0 : Math.PI;
  return dir >= 0 ? Math.PI / 2 : -Math.PI / 2;
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

// There are thousands of buildings, so only those filed under the square one stands in are tried
const SOLID_CELL = 32;
let solidCells;
function solidsNear(x, z) {
  if (!solidCells) {
    solidCells = new Map();
    for (const b of BUILDING_AABBS) {
      // 8 m over every side: further than anyone is pushed out in one go
      for (let i = Math.floor((b.minX - 8) / SOLID_CELL); i <= Math.floor((b.maxX + 8) / SOLID_CELL); i++) {
        for (let j = Math.floor((b.minZ - 8) / SOLID_CELL); j <= Math.floor((b.maxZ + 8) / SOLID_CELL); j++) {
          const key = i * 4096 + j;
          if (!solidCells.has(key)) solidCells.set(key, []);
          solidCells.get(key).push(b);
        }
      }
    }
  }
  return solidCells.get(Math.floor(x / SOLID_CELL) * 4096 + Math.floor(z / SOLID_CELL));
}

export function pushOutOfBuildings(x, z, radius = 0.55) {
  let rx = x;
  let rz = z;
  const near = solidsNear(x, z);
  for (let i = 0; near && i < near.length; i++) {
    const b = near[i];
    if (
      rx > b.minX - radius &&
      rx < b.maxX + radius &&
      rz > b.minZ - radius &&
      rz < b.maxZ + radius
    ) {
      const penL = Math.abs(rx - (b.minX - radius));
      const penR = Math.abs(b.maxX + radius - rx);
      const penT = Math.abs(rz - (b.minZ - radius));
      const penB = Math.abs(b.maxZ + radius - rz);
      const m = Math.min(penL, penR, penT, penB);
      if (m === penL) rx = b.minX - radius;
      else if (m === penR) rx = b.maxX + radius;
      else if (m === penT) rz = b.minZ - radius;
      else rz = b.maxZ + radius;
    }
  }
  return { x: rx, z: rz };
}

const _probe = { x: 0, z: 0 };

export class TrafficSystem {
  constructor(scene) {
    this.scene = scene;
    this.cars = [];
    this.pedestrians = [];
    this.ejectedDrivers = [];
    this.droppedCash = [];
    this.impactRings = [];
    this._elapsed = 0;
    this._frameCount = 0;
    this._driverSeq = 0;
    this._aggroHits = [];
    this._hostileSteppedThisFrame = false;
    this.nightMode = false;

    // Shared 60 FPS geometries & materials for collectible glowing 3D green cash stacks
    this._cashBillGeo = new THREE.BoxGeometry(0.42, 0.14, 0.24);
    this._cashBandGeo = new THREE.BoxGeometry(0.11, 0.155, 0.255);
    this._cashGlowGeo = new THREE.RingGeometry(0.24, 0.48, 16);
    this._cashGlowGeo.rotateX(-Math.PI / 2);
    this._impactRingGeo = new THREE.CircleGeometry(0.55, 16);
    this._impactRingGeo.rotateX(-Math.PI / 2);

    this._turfBandGeo = new THREE.TorusGeometry(0.101, 0.015, 6, 16);
    this._turfKnotGeo = new THREE.ConeGeometry(0.022, 0.075, 6);
    this._turfBandMats = {
      cubans: new THREE.MeshStandardMaterial({ color: TURF_GANGS.cubans.accentHex, roughness: 0.45 }),
      haitians: new THREE.MeshStandardMaterial({ color: TURF_GANGS.haitians.accentHex, roughness: 0.45 }),
      sharks: new THREE.MeshStandardMaterial({ color: TURF_GANGS.sharks.accentHex, roughness: 0.45 }),
    };

    this._cashBillMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x16a34a,
      emissiveIntensity: 0.9,
      roughness: 0.35,
      metalness: 0.1,
    });
    this._cashBandMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.55,
      roughness: 0.3,
      metalness: 0.2,
    });
    this._cashGlowMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.lanes = buildLanes(() => 2.5, { pad: 1.3, minLength: 60 });
    this.pavements = buildLanes((width) => width / 2 + 1.7, { pad: 0.7, minLength: 24, stopAtRoads: true });

    for (const cfg of TRAFFIC_ROUTES) {
      const rig = new VehicleRig({
        id: cfg.id,
        model: cfg.model,
        name: cfg.name || 'Traffic',
        color: cfg.color,
        neon: cfg.neon,
      });
      const rawX = cfg.axis === 'z' ? cfg.laneX : cfg.pos;
      const rawZ = cfg.axis === 'z' ? cfg.pos : cfg.laneZ;
      const safeLand = clampToNearestLand(rawX, rawZ, 2.0);
      const safePos = pushOutOfBuildings(safeLand.x, safeLand.z, 2.0);
      const x = safePos.x;
      const z = safePos.z;
      const yaw = getRouteYaw(cfg.axis, cfg.dir);
      rig.group.position.set(x, 0, z);
      rig.group.rotation.y = yaw;
      rig.setHeadlights?.(this.nightMode);
      let securicarBeaconMat = null;
      let securicarDisposables = null;
      if (cfg.isSecuricar) {
        const vaultGeo = new THREE.BoxGeometry(1.96, 1.05, 2.55);
        const bandGeo = new THREE.BoxGeometry(2.02, 0.16, 2.58);
        const beaconGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.18, 8);
        const vaultMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.65, roughness: 0.35 });
        const stripeMat = new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#ca8a04', emissiveIntensity: 0.45, roughness: 0.3 });
        securicarBeaconMat = new THREE.MeshBasicMaterial({ color: '#facc15', toneMapped: false });
        const vaultBox = new THREE.Mesh(vaultGeo, vaultMat);
        vaultBox.position.set(0, 1.48, -0.58);
        const goldBand = new THREE.Mesh(bandGeo, stripeMat);
        goldBand.position.set(0, 1.42, -0.58);
        const beacon = new THREE.Mesh(beaconGeo, securicarBeaconMat);
        beacon.position.set(0, 2.08, 0.18);
        rig.group.add(vaultBox, goldBand, beacon);
        securicarDisposables = [vaultGeo, bandGeo, beaconGeo, vaultMat, stripeMat, securicarBeaconMat];
      }
      this.scene.add(rig.group);

      const maxHp = cfg.customHp || 100;
      const spec = getVehicleSpec(cfg.model);
      this.cars.push({
        ...cfg,
        rig,
        mass: cfg.isSecuricar ? 3200 : spec?.mass || 1550,
        radius: spec?.radius || 2.0,
        securicarBeaconMat,
        securicarDisposables,
        startPos: cfg.pos,
        baseColor: cfg.color,
        baseNeon: cfg.neon,
        curSpeed: cfg.speed,
        offsetLat: 0,
        x,
        z,
        yaw,
        hp: maxHp,
        maxHp,
        knockVx: 0,
        knockVz: 0,
        spinVel: 0,
        stunnedTimer: 0,
        burning: false,
        wreckedTimer: 0,
        hijackedTimer: 0,
        hornFlashTimer: 0,
      });
    }

    for (const cfg of PEDESTRIAN_ROUTES) {
      const rawX = cfg.axis === 'z' ? cfg.laneX : cfg.pos;
      const rawZ = cfg.axis === 'z' ? cfg.pos : cfg.laneZ;
      const safeLand = clampToNearestLand(rawX, rawZ, 0.8);
      const safePos = pushOutOfBuildings(safeLand.x, safeLand.z, 0.55);
      const x = safePos.x;
      const z = safePos.z;
      const yaw = getRouteYaw(cfg.axis, cfg.dir);

      const zoneGang = getNeighborhoodTurfGang(x, z);
      const turfGang = zoneGang && Math.random() < TURF_SPAWN_CHANCE ? zoneGang : null;
      const gangInfo = turfGang ? TURF_GANGS[turfGang] : null;
      const rig = this._createPedestrianRig(cfg, turfGang);
      rig.group.position.set(x, 0, z);
      rig.group.rotation.y = yaw;
      this.scene.add(rig.group);

      const maxHp = gangInfo ? gangInfo.hp : 60;
      this.pedestrians.push({
        ...cfg,
        rig,
        turfGang,
        turfName: gangInfo ? gangInfo.name : null,
        attackerName: gangInfo ? gangInfo.name : 'Street Brawler',
        angry: false,
        aggroUntil: 0,
        startPos: cfg.pos,
        startDir: cfg.dir,
        x,
        y: 0,
        z,
        yaw,
        state: 'walking',
        hp: maxHp,
        maxHp,
        vx: 0,
        vy: 0,
        vz: 0,
        spinX: 0,
        spinZ: 0,
        bounced: false,
        timer: 0,
        fleeDirX: 0,
        fleeDirZ: 0,
        hitFlash: 0,
        dodgeTimer: 0,
        dodgeDirX: 0,
        dodgeDirZ: 0,
        attackCooldown: 0,
        anim: 'walk',
      });
    }
  }

  _createPedestrianRig(cfg, gangKey) {
    const rig = new CharacterRig({
      nickname: cfg.id,
      outfitId: gangKey ? 'vice-white' : cfg.outfit,
      isLocal: false,
      role: 'citizen',
      look: gangKey ? null : streetLook(cfg.id, PEDESTRIAN_ROUTES.findIndex((r) => r.id === cfg.id)),
    });
    if (gangKey && TURF_GANGS[gangKey]) {
      const gang = TURF_GANGS[gangKey];
      const jacketHex = gang.jacketColors[Math.floor(Math.random() * gang.jacketColors.length)];
      if (rig._flashMaterials?.[0]) rig._flashMaterials[0].color.set(jacketHex);
      if (rig._flashMaterials?.[1]) rig._flashMaterials[1].color.set(gang.pantsColor);
      if (rig.headGroup && this._turfBandGeo && this._turfBandMats?.[gangKey]) {
        const band = new THREE.Mesh(this._turfBandGeo, this._turfBandMats[gangKey]);
        band.rotation.x = Math.PI / 2 + 0.14;
        band.position.set(0, 0.052, -0.004);
        const knot = new THREE.Mesh(this._turfKnotGeo, this._turfBandMats[gangKey]);
        knot.rotation.x = -Math.PI * 0.65;
        knot.position.set(0, 0.038, -0.112);
        rig.headGroup.add(band, knot);
      }
    }
    return rig;
  }

  _spawnImpactRing(x, z) {
    while (this.impactRings.length >= MAX_IMPACT_RINGS) {
      const oldest = this.impactRings.shift();
      if (oldest) {
        this.scene.remove(oldest.mesh);
        oldest.mat.dispose();
      }
    }
    const mat = new THREE.MeshBasicMaterial({
      color: 0x7f1d1d,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const mesh = new THREE.Mesh(this._impactRingGeo, mat);
    mesh.position.set(x, 0.032, z);
    mesh.scale.setScalar(0.65);
    this.scene.add(mesh);
    this.impactRings.push({
      mesh,
      mat,
      life: DOWNED_RESPAWN_SEC,
      maxLife: DOWNED_RESPAWN_SEC,
    });
  }

  _spawnCashDrop(x, z, customValue = null) {
    // Cap active cash stacks cleanly at 24
    if (this.droppedCash.length >= MAX_CASH_DROPS) {
      const oldest = this.droppedCash.shift();
      if (oldest && oldest.group) {
        this.scene.remove(oldest.group);
      }
    }

    const landPos = clampToNearestLand(x, z, 0.8);
    const clearPos = pushOutOfBuildings(landPos.x, landPos.z, 0.5);

    const group = new THREE.Group();
    const stackPivot = new THREE.Group();
    const bills = new THREE.Mesh(this._cashBillGeo, this._cashBillMat);
    const band = new THREE.Mesh(this._cashBandGeo, this._cashBandMat);
    stackPivot.add(bills);
    stackPivot.add(band);
    stackPivot.position.y = 0.42;
    group.add(stackPivot);

    const halo = new THREE.Mesh(this._cashGlowGeo, this._cashGlowMat);
    halo.position.y = 0.05;
    group.add(halo);

    group.position.set(clearPos.x, 0, clearPos.z);
    this.scene.add(group);

    const value = Number.isFinite(customValue) ? customValue : 15 + Math.floor(Math.random() * 31); // $15-$45 street cash or $350 Vaultline
    this.droppedCash.push({
      group,
      stackPivot,
      halo,
      x: clearPos.x,
      z: clearPos.z,
      value,
      phase: Math.random() * Math.PI * 2,
      life: CASH_EXPIRE_SEC,
    });
  }

  _respawnPedestrian(p) {
    p.pos = p.startPos;
    p.dir = p.startDir;
    const rawX = p.axis === 'z' ? p.laneX : p.pos;
    const rawZ = p.axis === 'z' ? p.pos : p.laneZ;
    const safeLand = clampToNearestLand(rawX, rawZ, 0.8);
    const safePos = pushOutOfBuildings(safeLand.x, safeLand.z, 0.55);
    p.x = safePos.x;
    p.z = safePos.z;
    p.y = 0;
    p.yaw = getRouteYaw(p.axis, p.dir);

    const zoneGang = getNeighborhoodTurfGang(p.x, p.z);
    const nextGang = zoneGang && Math.random() < TURF_SPAWN_CHANCE ? zoneGang : null;
    if (nextGang !== p.turfGang) {
      this.scene.remove(p.rig.group);
      p.rig.dispose();
      p.rig = this._createPedestrianRig(p, nextGang);
      this.scene.add(p.rig.group);
    } else if (nextGang && TURF_GANGS[nextGang] && p.rig._flashMaterials?.[0]) {
      const gang = TURF_GANGS[nextGang];
      const jacketHex = gang.jacketColors[Math.floor(Math.random() * gang.jacketColors.length)];
      p.rig._flashMaterials[0].color.set(jacketHex);
    }

    const gangInfo = nextGang ? TURF_GANGS[nextGang] : null;
    p.turfGang = nextGang;
    p.turfName = gangInfo ? gangInfo.name : null;
    p.attackerName = gangInfo ? gangInfo.name : 'Street Brawler';
    p.angry = false;
    p.aggroUntil = 0;
    p.state = 'walking';
    p.maxHp = gangInfo ? gangInfo.hp : 60;
    p.hp = p.maxHp;
    p.vx = 0;
    p.vy = 0;
    p.vz = 0;
    p.spinX = 0;
    p.spinZ = 0;
    p.bounced = false;
    p.timer = 0;
    p.hitFlash = 0;
    p.dodgeTimer = 0;
    p.dodgeDirX = 0;
    p.dodgeDirZ = 0;
    p.attackCooldown = 0;
    p.anim = 'walk';
    p.rig.setHitFlash(0);
    p.rig.group.position.set(p.x, 0, p.z);
    p.rig.group.rotation.set(0, p.yaw, 0);
  }

  _wreckTrafficCar(c, explodedList) {
    c.hp = 0;
    c.burning = false;
    c.wreckedTimer = c.isSecuricar ? 45.0 : 14.0;
    c.curSpeed = 0;
    c.rig.setColors('#1c1917', '#ff4500');
    c.rig.setDamageState(1.0);
    c.rig.setDriverVisual(false);
    this.notifyPanic(c.x, c.z, 32);
    if (c.isSecuricar) {
      // Scatter 8 glowing $350 cash stacks ($2,800 total heist payout!) across the street
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2;
        const rad = 2.6 + (k % 2) * 1.6;
        this._spawnCashDrop(c.x + Math.cos(ang) * rad, c.z + Math.sin(ang) * rad, 350);
      }
    }
    if (explodedList) {
      explodedList.push({ x: c.x, z: c.z, isSecuricar: Boolean(c.isSecuricar) });
    }
  }

  // The city is far bigger than its number of cars and people, so whoever is out of sight
  // is moved to a street around the player, and streets are busy wherever you go.
  _gatherAround(px, pz) {
    const arrived = !(Math.hypot(px - this._nearX, pz - this._nearZ) < 90); // start, respawn or teleport
    this._nearX = px;
    this._nearZ = pz;
    // Nobody appears or vanishes in front of the player's eyes, unless too far off to notice
    const look = this.camera ? this.camera.getWorldDirection(_look) : null;
    const ahead = (x, z, d) => !look || (x - px) * look.x + (z - pz) * look.z > d * 0.3;
    const inView = (x, z, d) => d < 175 && ahead(x, z, d);
    const gather = (list, lanes, wanted, reach, behind, closest, gap, movable, place) => {
      let around = 0;
      const away = [];
      for (const o of list) {
        const d = Math.hypot(o.x - px, o.z - pz);
        if (d < (ahead(o.x, o.z, d) ? reach : behind) + 10) around++;
        // Only what is far on every side may move, or turning the camera would reshuffle the street
        else if (d >= reach + 10 && movable(o) && (arrived || !inView(o.x, o.z, d))) away.push(o);
      }
      let left = arrived ? wanted * 2 : 2;
      while (around < wanted && left-- > 0 && away.length) {
        const spot = this._findSpot(lanes, list, px, pz, arrived ? 28 : closest, Math.random() < 0.6 ? behind : reach, gap);
        if (!spot || (!arrived && inView(spot.x, spot.z, Math.hypot(spot.x - px, spot.z - pz)))) continue;
        place(away.pop(), spot);
        around++;
      }
    };
    gather(this.cars, this.lanes, CARS_AROUND_PLAYER, 205, 115, 45, 12,
      (c) => !c.isSecuricar && !(c.hijackedTimer > 0) && c.wreckedTimer <= 0 && c.stunnedTimer <= 0,
      (c, spot) => {
        this._setLane(c, spot.lane, spot.at);
        c.startPos = c.pos;
        c.x = spot.x;
        c.z = spot.z;
        c.yaw = getRouteYaw(c.axis, c.dir);
        c.curSpeed = c.speed;
      });
    gather(this.pedestrians, this.pavements, PEOPLE_AROUND_PLAYER, 110, 70, 30, 4,
      (p) => p.state === 'walking' && !p.angry,
      (p, spot) => {
        this._setLane(p, spot.lane, spot.at);
        p.startPos = p.pos;
        p.startDir = p.dir;
        this._respawnPedestrian(p);
      });
  }

  _findSpot(lanes, list, px, pz, min, max, gap) {
    for (let i = 0; i < 40; i++) {
      const lane = lanes[Math.floor(Math.random() * lanes.length)];
      const across = lane.lane - (lane.axis === 'z' ? px : pz);
      if (Math.abs(across) > max) continue;
      const along = lane.axis === 'z' ? pz : px;
      const at = along + (Math.random() * 2 - 1) * Math.sqrt(max * max - across * across);
      if (at < lane.min || at > lane.max || Math.hypot(across, at - along) < min) continue;
      const x = lane.axis === 'z' ? lane.lane : at;
      const z = lane.axis === 'z' ? at : lane.lane;
      if (!list.some((o) => Math.hypot(o.x - x, o.z - z) < gap)) return { lane, at, x, z };
    }
    return null;
  }

  _setLane(o, lane, at, offset = 0) {
    o.onLane = true;
    o.axis = lane.axis;
    o.dir = lane.dir;
    o.min = lane.min;
    o.max = lane.max;
    o.laneX = lane.lane;
    o.laneZ = lane.lane;
    o.pos = at;
    o.offsetLat = offset;
    o.turn = o.bend = null;
    o.want = o.turnFrom = undefined; // what the driver last saw is somewhere else now
  }

  // At a crossing some cars turn; at the end of a road they must turn or go back. A turn is chosen a few car lengths
  // early (so it can be signalled) and then driven as a curve, not as a jump from one lane into the other
  _turnCar(c, before) {
    const line = c.axis === 'z' ? c.laneX : c.laneZ;
    const left = c.dir > 0 ? c.max - c.pos : c.pos - c.min;
    const R = 5;
    if (c.turn) {
      const { lane, at, back } = c.turn;
      if ((at - c.pos) * c.dir > 3) return;
      const to = back ? THREE.MathUtils.clamp(at, lane.min, lane.max) : line + lane.dir * R;
      const [x, z] = c.axis === 'z' ? (back ? [lane.lane, to] : [to, lane.lane]) : (back ? [to, lane.lane] : [lane.lane, to]);
      // Someone already stands where the turn comes out, is on the same turn, or stands in the crossing: carry on
      // straight. Where the road ends there is no straight on, so it waits short of the turn instead: without that,
      // car after car entered the same curve, stood inside each other and jammed the whole street
      const [mx, mz] = c.axis === 'z' ? [line, lane.lane] : [lane.lane, line];
      const taken = (o) =>
        o !== c &&
        ((Math.abs(o.x - x) < 20 && Math.hypot(o.x - x, o.z - z) < halfLen(c) + halfLen(o) + 2.5) ||
          (o.bend && o.axis === lane.axis && o.dir === lane.dir && Math.hypot(o.bend.x3 - x, o.bend.z3 - z) < 8));
      const queued = !back && this.cars.some(taken);
      const inWay = (o) => Math.abs(o.x - mx) < 8 && Math.hypot(o.x - mx, o.z - mz) < 8;
      // The player's own vehicle in the turn or where it comes out is waited for however long it takes, U-turns too
      const me = this._player;
      const player = Boolean(me) && (inWay(me) || Math.hypot(me.x - x, me.z - z) < 7);
      const busy = player || queued || (!back && Boolean(this._inRoad?.some(inWay)));
      // (only while still short of it: once past, it turns whatever stands there)
      c.turn.wait = busy && left <= R + 20 && (c.pos - at) * c.dir < 1 && (player || !(c.turn.held > 6)); // not for ever: two can wait for each other
      if ((c.pos - at) * c.dir < 0 || c.turn.wait) return;
      if (busy) {
        c.turn = null;
        return;
      }
      const fx = c.axis === 'x' ? c.dir : 0;
      const fz = c.axis === 'z' ? c.dir : 0;
      const gx = lane.axis === 'x' ? lane.dir : 0;
      const gz = lane.axis === 'z' ? lane.dir : 0;
      const from = c.axis === 'z' ? [line + (c.offsetLat || 0), c.pos] : [c.pos, line + (c.offsetLat || 0)];
      const reach = back ? Math.max(2.5, Math.abs(lane.lane - line) * 0.7) : Math.hypot(x - from[0], z - from[1]) * 0.39;
      const bend = makeBend(from[0], from[1], fx, fz, x, z, gx, gz, reach);
      const side = c.turn.side;
      this._setLane(c, lane, to);
      c.bend = bend;
      c.bend.side = side;
      return;
    }
    const chance = left < 45 ? 1 : 0.14;
    const LOOK = 12;
    for (const lane of this.lanes) {
      if (lane.axis === c.axis || (lane.lane - before - c.dir * LOOK) * (lane.lane - c.pos - c.dir * LOOK) > 0) continue;
      if ((lane.dir > 0 ? lane.max - line : line - lane.min) < 45 || line < lane.min || line > lane.max) continue;
      if (Math.random() > chance) continue;
      // Heading is (x, z) = (dir, 0) or (0, dir); the sign of the cross product says which way the wheel turns
      const side = (c.axis === 'z' ? c.dir * lane.dir : -c.dir * lane.dir) > 0 ? 1 : -1;
      c.turn = { lane, at: lane.lane - c.dir * R, side };
      return;
    }
    if (left > 2) return;
    const back = this.lanes.find((l) => l.axis === c.axis && l.dir !== c.dir && Math.abs(l.lane - line) < 6 && c.pos > l.min - 8 && c.pos < l.max + 8);
    if (!back) return;
    c.turn = { lane: back, at: c.pos, back: true, side: c.axis === 'z' ? (back.lane - line) * c.dir > 0 ? 1 : -1 : (back.lane - line) * c.dir < 0 ? 1 : -1 };
    this._turnCar(c, before);
  }

  _respawnTrafficCar(c) {
    c.pos = c.startPos;
    c.offsetLat = 0;
    c.curSpeed = c.speed;
    const rawX = c.axis === 'z' ? c.laneX : c.pos;
    const rawZ = c.axis === 'z' ? c.pos : c.laneZ;
    const clamped = clampToNearestLand(rawX, rawZ, 2.0);
    const clear = pushOutOfBuildings(clamped.x, clamped.z, 2.0);
    c.x = clear.x;
    c.z = clear.z;
    c.yaw = getRouteYaw(c.axis, c.dir);
    c.hp = c.maxHp;
    c.knockVx = 0;
    c.knockVz = 0;
    c.spinVel = 0;
    c.stunnedTimer = 0;
    c.burning = false;
    c.wreckedTimer = 0;
    c.hijackedTimer = 0;
    c.hornFlashTimer = 0;
    c.want = c.turnFrom = undefined;
    c.rig.setColors(c.baseColor, c.baseNeon);
    c.rig.setDamageState(0);
    c.rig.setDriverVisual(true);
    c.rig.setHeadlights?.(this.nightMode);
    c.rig.group.visible = true;
    c.rig.group.position.set(c.x, 0, c.z);
    c.rig.group.rotation.set(0, c.yaw, 0);
  }

  setNightMode(isNight) {
    const nextNight = Boolean(isNight);
    if (this.nightMode === nextNight) return;
    this.nightMode = nextNight;
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c.wreckedTimer > 0) continue;
      if (c.hornFlashTimer > 0) continue;
      c.rig.setHeadlights?.(nextNight);
    }
  }

  reactToHorn(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;

    // 1. Nearby strolling pedestrians within 14m briefly jump/dodge aside!
    const pedRadiusSq = 14 * 14;
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.state !== 'walking') continue;
      const dx = p.x - x;
      const dz = p.z - z;
      const dSq = dx * dx + dz * dz;
      if (dSq > pedRadiusSq) continue;

      const dist = Math.sqrt(dSq);
      let awayX = 1;
      let awayZ = 0;
      if (dist > 0.05) {
        awayX = dx / dist;
        awayZ = dz / dist;
      } else {
        const ang = Math.random() * Math.PI * 2;
        awayX = Math.cos(ang);
        awayZ = Math.sin(ang);
      }
      // Slight perpendicular side-step flair
      const sideSign = i % 2 === 0 ? 1 : -1;
      const mixX = awayX * 0.85 - awayZ * 0.35 * sideSign;
      const mixZ = awayZ * 0.85 + awayX * 0.35 * sideSign;
      const mLen = Math.hypot(mixX, mixZ) || 1;
      p.dodgeDirX = mixX / mLen;
      p.dodgeDirZ = mixZ / mLen;
      p.dodgeTimer = 0.65;
      if (p.y <= 0.05) {
        p.vy = 4.2;
        p.y = 0.02;
      }
    }

    // 2. Nearby active traffic cars within 22m flash their headlights in response!
    const carRadiusSq = 22 * 22;
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c.wreckedTimer > 0 || c.hijackedTimer > 0) continue;
      const dx = c.x - x;
      const dz = c.z - z;
      if (dx * dx + dz * dz <= carRadiusSq) {
        c.hornFlashTimer = 0.72;
        c.rig.setHeadlights?.(!this.nightMode);
      }
    }
  }

  // =========================================================================
  // PEDESTRIAN INTERACTION, RAGDOLL PHYSICS, FLEEING AI & CASH DROPS
  // =========================================================================

  notifyPanic(x, z, radius = 26) {
    const rSq = radius * radius;
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.state !== 'walking' && p.state !== 'fleeing') continue;
      const dx = p.x - x;
      const dz = p.z - z;
      const dSq = dx * dx + dz * dz;
      if (dSq <= rSq) {
        const dist = Math.sqrt(dSq);
        if (dist > 0.01) {
          p.fleeDirX = dx / dist;
          p.fleeDirZ = dz / dist;
        } else {
          const ang = Math.random() * Math.PI * 2;
          p.fleeDirX = Math.cos(ang);
          p.fleeDirZ = Math.sin(ang);
        }
        p.state = 'fleeing';
        p.timer = 6.5;
      }
    }
  }

  _removeEjectedDriverAt(index) {
    const d = this.ejectedDrivers[index];
    if (!d) return;
    this.scene.remove(d.rig.group);
    d.rig.dispose();
    this.ejectedDrivers.splice(index, 1);
  }

  _spawnEjectedDriver(car) {
    // Cap active carjacked NPC drivers cleanly at 6 for rock-solid 60 FPS
    while (this.ejectedDrivers.length >= MAX_EJECTED_DRIVERS) {
      this._removeEjectedDriverAt(0);
    }

    // Eject driver 2.4m beside the car door, strictly on land and clear of buildings
    const sideX = Math.cos(car.yaw) * 2.4;
    const sideZ = -Math.sin(car.yaw) * 2.4;
    const landPos = clampToNearestLand(car.x + sideX, car.z + sideZ, 1.0);
    const spawnPos = pushOutOfBuildings(landPos.x, landPos.z, 0.65);

    const angry = Math.random() < ANGRY_DRIVER_CHANCE;
    const aggroDuration = 28.0;
    const outfitId = DRIVER_OUTFITS[Math.floor(Math.random() * DRIVER_OUTFITS.length)];
    const rig = new CharacterRig({
      nickname: 'Driver',
      outfitId,
      isLocal: false,
      role: 'citizen',
      look: streetLook(String(Math.random())),
    });

    const awayDx = spawnPos.x - car.x;
    const awayDz = spawnPos.z - car.z;
    const awayLen = Math.hypot(awayDx, awayDz) || 1;
    const fleeDirX = awayDx / awayLen;
    const fleeDirZ = awayDz / awayLen;
    const yaw = angry
      ? Math.atan2(car.x - spawnPos.x, car.z - spawnPos.z)
      : Math.atan2(fleeDirX, fleeDirZ);

    rig.group.position.set(spawnPos.x, 0, spawnPos.z);
    rig.group.rotation.set(0, yaw, 0);
    this.scene.add(rig.group);

    const driver = {
      id: `driver-${++this._driverSeq}`,
      rig,
      angry,
      hostile: angry,
      aggroUntil: angry ? this._elapsed + aggroDuration : 0,
      attackerName: 'Angry Driver',
      state: angry ? 'chasing' : 'fleeing',
      anim: 'sprint',
      x: spawnPos.x,
      y: 0,
      z: spawnPos.z,
      yaw,
      hp: angry ? 75 : 55,
      maxHp: angry ? 75 : 55,
      vx: 0,
      vy: 0,
      vz: 0,
      spinX: 0,
      spinZ: 0,
      bounced: false,
      timer: angry ? aggroDuration : 12.0,
      attackCooldown: 0.35,
      fleeDirX,
      fleeDirZ,
      hitFlash: 0,
    };

    this.ejectedDrivers.push(driver);
    return driver;
  }

  _computeKnockoutCash(target) {
    if (target?.turfGang) {
      return 35 + Math.floor(Math.random() * 31); // $35-$65 street turf cash
    }
    if (target?.angry || target?.hostile || String(target?.id || '').startsWith('driver-')) {
      return 30 + Math.floor(Math.random() * 36); // $30-$65 carjacked driver pocket cash
    }
    return 15 + Math.floor(Math.random() * 26); // $15-$40 civilian cash
  }

  _launchCombatRagdoll(target, dirX, dirZ, baseBackSpeed = 5.4, baseUpSpeed = 3.4, spawnGroundCash = false) {
    const backSpeed = baseBackSpeed + Math.random() * 2.6;
    target.vx = dirX * backSpeed + (Math.random() - 0.5) * 1.4;
    target.vz = dirZ * backSpeed + (Math.random() - 0.5) * 1.4;
    target.vy = baseUpSpeed + Math.random() * 1.6;
    target.spinX = (Math.random() > 0.5 ? 1 : -1) * (7.0 + Math.random() * 5.0);
    target.spinZ = (Math.random() > 0.5 ? 1 : -1) * (5.0 + Math.random() * 4.5);
    target.bounced = false;
    target.state = 'ragdoll';
    target.hp = 0;
    target.timer = 3.5;
    const cashDrop = this._computeKnockoutCash(target);
    if (spawnGroundCash) {
      this._spawnCashDrop(target.x, target.z, cashDrop);
    }
    return cashDrop;
  }

  _launchPersonRagdoll(target, fwdX, fwdZ, outX, outZ, absSpeed) {
    const throwX = fwdX * 0.65 + outX * 0.65;
    const throwZ = fwdZ * 0.65 + outZ * 0.65;
    const tLen = Math.hypot(throwX, throwZ) || 1;
    const launchHoriz = Math.min(18.5, 5.4 + absSpeed * 0.54);

    target.vx = (throwX / tLen) * launchHoriz + (Math.random() - 0.5) * 2.0;
    target.vz = (throwZ / tLen) * launchHoriz + (Math.random() - 0.5) * 2.0;
    target.vy = Math.min(9.5, 4.5 + absSpeed * 0.18);
    target.spinX = (Math.random() > 0.5 ? 1 : -1) * (8.5 + Math.random() * 6.5);
    target.spinZ = (Math.random() > 0.5 ? 1 : -1) * (6.0 + Math.random() * 6.0);
    target.bounced = false;
    target.state = 'ragdoll';
    target.hp = 0;
    target.timer = 3.5; // Safety cap while airborne; resets to DOWNED_RESPAWN_SEC (4.5s) once flat
    target.hitFlash = 0.22;
    target.rig.setHitFlash(1.0);

    this._spawnCashDrop(target.x, target.z);
    this.notifyPanic(target.x, target.z, 24);
  }

  hitPedestriansByVehicle(carX, carZ, carYaw, speed, radius = 1.9) {
    const absSpeed = Math.abs(speed || 0);
    if (absSpeed < 1.4) {
      return { hits: 0, hitPositions: [], wantedDelta: 0 };
    }

    const hitRadius = radius + 0.85;
    const hitRadiusSq = hitRadius * hitRadius;
    const travelSign = speed >= 0 ? 1 : -1;
    const fwdX = Math.sin(carYaw) * travelSign;
    const fwdZ = Math.cos(carYaw) * travelSign;

    let hits = 0;
    const hitPositions = [];

    const checkList = (list, activeStates) => {
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (!activeStates.includes(p.state)) continue;

        const dx = p.x - carX;
        const dz = p.z - carZ;
        const dSq = dx * dx + dz * dz;
        if (dSq > hitRadiusSq) continue;

        const dist = Math.sqrt(dSq) || 0.01;
        this._launchPersonRagdoll(p, fwdX, fwdZ, dx / dist, dz / dist, absSpeed);

        hits += 1;
        hitPositions.push({ x: p.x, y: 1.0, z: p.z });
      }
    };

    checkList(this.pedestrians, ['walking', 'fleeing', 'fighting']);
    checkList(this.ejectedDrivers, ['chasing', 'fleeing']);

    return {
      hits,
      hitPositions,
      wantedDelta: hits > 0 ? 1 : 0,
    };
  }

  hitPedestriansByShot(origin, dir, range, damage) {
    if (!origin || !dir) return null;
    const dLen = Math.hypot(dir.x, dir.y, dir.z);
    if (dLen < 1e-6) return null;
    const dx = dir.x / dLen;
    const dy = dir.y / dLen;
    const dz = dir.z / dLen;
    const maxRange = Math.max(0.5, Number(range) || 50);
    const dmg = Math.max(1, Number(damage) || 20);
    const cylRadius = 0.65;
    const rSq = cylRadius * cylRadius;

    let bestTarget = null;
    let bestT = maxRange + 1;
    let bestPoint = null;

    const aXZ = dx * dx + dz * dz;

    const testCandidates = (list, activeStates) => {
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (!activeStates.includes(p.state)) continue;

        const ox = origin.x - p.x;
        const oz = origin.z - p.z;

        let candidateT = -1;
        if (aXZ > 1e-6) {
          const b = ox * dx + oz * dz;
          const c = ox * ox + oz * oz - rSq;
          const disc = b * b - aXZ * c;
          if (disc < 0) continue;
          const sqrtDisc = Math.sqrt(disc);
          const t0 = (-b - sqrtDisc) / aXZ;
          const t1 = (-b + sqrtDisc) / aXZ;
          if (t0 >= 0 && t0 <= maxRange) {
            const py0 = origin.y + dy * t0;
            if (py0 >= -0.1 && py0 <= 1.9) candidateT = t0;
          }
          if (candidateT < 0 && t1 >= 0 && t1 <= maxRange) {
            const py1 = origin.y + dy * t1;
            if (py1 >= -0.1 && py1 <= 1.9) candidateT = t1;
          }
        } else if (ox * ox + oz * oz <= rSq && Math.abs(dy) > 1e-6) {
          // Nearly vertical shot directly over pedestrian/driver
          const tTop = (1.85 - origin.y) / dy;
          const tBot = (0 - origin.y) / dy;
          const tNear = Math.min(tTop, tBot);
          if (tNear >= 0 && tNear <= maxRange) candidateT = tNear;
        }

        if (candidateT >= 0 && candidateT < bestT) {
          bestT = candidateT;
          bestTarget = p;
          bestPoint = {
            x: origin.x + dx * candidateT,
            y: THREE.MathUtils.clamp(origin.y + dy * candidateT, 0.25, 1.82),
            z: origin.z + dz * candidateT,
          };
        }
      }
    };

    testCandidates(this.pedestrians, ['walking', 'fleeing', 'fighting']);
    testCandidates(this.ejectedDrivers, ['chasing', 'fleeing']);

    if (!bestTarget) return null;

    bestTarget.hp -= dmg;
    bestTarget.hitFlash = 0.2;
    bestTarget.rig.setHitFlash(1.0);
    this.notifyPanic(bestTarget.x, bestTarget.z, 26);

    const knockedOut = bestTarget.hp <= 0;
    let cashDrop = 0;
    if (knockedOut) {
      const horizLen = Math.hypot(dx, dz) || 1;
      cashDrop = this._launchCombatRagdoll(bestTarget, dx / horizLen, dz / horizLen, 5.4, 3.4, false);
    }

    return {
      hit: true,
      knockedOut,
      cashDrop,
      turfGang: bestTarget.turfGang || null,
      point: bestPoint,
    };
  }

  /**
   * Resolve close-range fist / melee punches against sidewalk pedestrians and ejected drivers.
   */
  hitPedestriansByMelee(px, py, pz, fwdX, fwdZ, range = 3.2, damage = 28) {
    if (!Number.isFinite(px) || !Number.isFinite(pz)) return null;

    const rawFx = Number(fwdX);
    const rawFz = Number(fwdZ);
    const fwdLen = Math.hypot(rawFx, rawFz);
    const normFwdX = fwdLen > 1e-6 ? rawFx / fwdLen : 0;
    const normFwdZ = fwdLen > 1e-6 ? rawFz / fwdLen : 1;

    const maxRange = Math.max(0.5, Number(range) || 3.2);
    const dmg = Math.max(1, Number(damage) || 28);
    const playerY = Number.isFinite(py) ? py : 0;

    let bestTarget = null;
    let bestList = null;
    let bestDist = maxRange + 1;

    const testMeleeList = (list, activeStates) => {
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (!activeStates.includes(p.state) || p.hp <= 0) continue;
        if (Math.abs(playerY - (p.y || 0)) > 3.5) continue;

        const dx = p.x - px;
        const dz = p.z - pz;
        const dist = Math.hypot(dx, dz);
        if (dist > maxRange) continue;

        // Within 1.55m omnidirectional brawl reach OR generous forward punch cone (dot >= 0.18)
        if (dist > 1.55) {
          const dot = (dx / dist) * normFwdX + (dz / dist) * normFwdZ;
          if (dot < 0.18) continue;
        }

        if (dist < bestDist) {
          bestDist = dist;
          bestTarget = p;
          bestList = list;
        }
      }
    };

    testMeleeList(this.pedestrians, ['walking', 'fleeing', 'fighting']);
    testMeleeList(this.ejectedDrivers, ['chasing', 'fleeing']);

    if (!bestTarget) return null;

    const rawDx = bestTarget.x - px;
    const rawDz = bestTarget.z - pz;
    const dLen = Math.hypot(rawDx, rawDz);
    const pushX = dLen > 0.01 ? rawDx / dLen : normFwdX;
    const pushZ = dLen > 0.01 ? rawDz / dLen : normFwdZ;

    // Knock target slightly back even on non-lethal punches (kept on land & clear of walls)
    const knockLand = clampToNearestLand(bestTarget.x + pushX * 0.45, bestTarget.z + pushZ * 0.45, 0.8);
    const knockClear = pushOutOfBuildings(knockLand.x, knockLand.z, 0.55);
    bestTarget.x = knockClear.x;
    bestTarget.z = knockClear.z;
    bestTarget.rig.group.position.set(bestTarget.x, bestTarget.y || 0, bestTarget.z);

    bestTarget.hp -= dmg;
    bestTarget.hitFlash = 0.25;
    bestTarget.rig.setHitFlash(1.0);
    this.notifyPanic(bestTarget.x, bestTarget.z, 18);

    const knockedOut = bestTarget.hp <= 0;
    let foughtBack = false;
    let cashDrop = 0;

    if (knockedOut) {
      cashDrop = this._launchCombatRagdoll(bestTarget, pushX, pushZ, 5.8, 3.8, false);
    } else if (bestList === this.pedestrians) {
      const fightChance = bestTarget.turfGang ? 0.85 : 0.35;
      if (bestTarget.state === 'fighting') {
        bestTarget.timer = Math.max(bestTarget.timer || 0, 22.0);
        bestTarget.aggroUntil = Math.max(bestTarget.aggroUntil || 0, this._elapsed + 22.0);
        foughtBack = true;
      } else if (Math.random() < fightChance) {
        bestTarget.angry = true;
        bestTarget.aggroUntil = this._elapsed + 22.0;
        bestTarget.state = 'fighting';
        bestTarget.timer = 22.0;
        bestTarget.attackCooldown = 0.45;
        foughtBack = true;
      } else {
        bestTarget.state = 'fleeing';
        bestTarget.fleeDirX = pushX;
        bestTarget.fleeDirZ = pushZ;
        bestTarget.timer = 7.5;
      }
    } else {
      if (bestTarget.state === 'chasing') {
        bestTarget.timer = Math.max(bestTarget.timer || 0, 28.0);
        bestTarget.aggroUntil = Math.max(bestTarget.aggroUntil || 0, this._elapsed + 28.0);
        foughtBack = true;
      } else if (Math.random() < ANGRY_DRIVER_CHANCE) {
        bestTarget.angry = true;
        bestTarget.hostile = true;
        bestTarget.aggroUntil = this._elapsed + 22.0;
        bestTarget.state = 'chasing';
        bestTarget.timer = 22.0;
        bestTarget.attackCooldown = 0.45;
        foughtBack = true;
      } else {
        bestTarget.state = 'fleeing';
        bestTarget.fleeDirX = pushX;
        bestTarget.fleeDirZ = pushZ;
        bestTarget.timer = 10.0;
      }
    }

    return {
      hit: true,
      knockedOut,
      foughtBack,
      cashDrop,
      turfGang: bestTarget.turfGang || null,
      point: { x: bestTarget.x, y: 1.25, z: bestTarget.z },
    };
  }

  _stepHostileFighter(fighter, safeDt, px, pz, isInVehicle, isRhino, chaseSpeed, shoutText) {
    fighter.timer -= safeDt;
    const dx = px - fighter.x;
    const dz = pz - fighter.z;
    const dist = Math.hypot(dx, dz);

    if (
      fighter.timer <= 0 ||
      (fighter.aggroUntil > 0 && this._elapsed > fighter.aggroUntil) ||
      !Number.isFinite(dist) ||
      dist > 75
    ) {
      return { expired: true, hit: null };
    }

    if (fighter.attackCooldown > 0) {
      fighter.attackCooldown = Math.max(0, fighter.attackCooldown - safeDt);
    }

    const dirX = dist > 0.001 ? dx / dist : 0;
    const dirZ = dist > 0.001 ? dz / dist : 1;
    const targetYaw = Math.atan2(dirX, dirZ);
    fighter.yaw = lerpAngle(fighter.yaw, targetYaw, Math.min(1, safeDt * 13));

    if (dist > 1.75) {
      const step = Math.min(chaseSpeed * safeDt, Math.max(0, dist - 1.45));
      const rawX = fighter.x + dirX * step;
      const rawZ = fighter.z + dirZ * step;
      const land = clampToNearestLand(rawX, rawZ, 0.9);
      const clear = pushOutOfBuildings(land.x, land.z, 0.65);

      // If blocked by a building wall or shoreline, slide laterally toward Courier
      if (Math.hypot(clear.x - rawX, clear.z - rawZ) > 0.06) {
        const slideX = fighter.x - dirZ * chaseSpeed * safeDt * 0.7;
        const slideZ = fighter.z + dirX * chaseSpeed * safeDt * 0.7;
        const slideLand = clampToNearestLand(slideX, slideZ, 0.9);
        const slideClear = pushOutOfBuildings(slideLand.x, slideLand.z, 0.65);
        fighter.x = slideClear.x;
        fighter.z = slideClear.z;
      } else {
        fighter.x = clear.x;
        fighter.z = clear.z;
      }
      fighter.y = 0;
    }

    let hit = null;
    if (dist <= ANGRY_DRIVER_PUNCH_RANGE) {
      fighter.anim = 'attack';
      if (fighter.attackCooldown <= 0) {
        fighter.attackCooldown = 1.05;
        fighter.rig.triggerAttack();
        const dmg = isRhino ? 0 : isInVehicle ? 3 : ANGRY_DRIVER_DAMAGE;
        hit = {
          hitPlayer: true,
          damage: dmg,
          attackerName: fighter.attackerName || 'Angry Driver',
          driverPos: { x: fighter.x, z: fighter.z },
          shout: shoutText,
        };
      }
    } else {
      fighter.anim = 'sprint';
    }

    fighter.rig.group.visible = true;
    fighter.rig.group.position.set(fighter.x, 0, fighter.z);
    fighter.rig.group.rotation.set(0, fighter.yaw, 0);
    fighter.rig.updateAnimation(fighter.anim === 'attack' ? 'idle' : fighter.anim, safeDt);

    return { expired: false, hit };
  }

  _stepAllHostileFighters(safeDt, px, pz, isInVehicle = false, isRhino = false, queueEvents = false) {
    let hitReport = null;
    const recordHit = (hit) => {
      if (!hit) return;
      if (queueEvents && hit.damage > 0) {
        if (this._aggroHits.length >= 16) this._aggroHits.shift();
        this._aggroHits.push({
          hitPlayer: true,
          damage: hit.damage,
          attackerName: hit.attackerName || 'Angry Driver',
        });
      }
      if (!hitReport) {
        hitReport = {
          hit: true,
          hitPlayer: true,
          damage: hit.damage,
          attackerName: hit.attackerName || 'Angry Driver',
          driverPos: hit.driverPos,
          shout: hit.shout,
        };
      } else {
        hitReport.damage += hit.damage;
      }
    };

    for (let i = this.ejectedDrivers.length - 1; i >= 0; i--) {
      const d = this.ejectedDrivers[i];
      if ((!d.angry && !d.hostile) || d.state !== 'chasing') continue;

      const res = this._stepHostileFighter(
        d,
        safeDt,
        px,
        pz,
        isInVehicle,
        isRhino,
        ANGRY_DRIVER_SPEED,
        "HEY! THAT'S MY CAR!"
      );
      if (res.expired) {
        this._removeEjectedDriverAt(i);
      } else {
        recordHit(res.hit);
      }
    }

    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.state !== 'fighting') continue;

      const res = this._stepHostileFighter(
        p,
        safeDt,
        px,
        pz,
        isInVehicle,
        isRhino,
        6.0,
        p.turfName ? 'WRONG NEIGHBORHOOD!' : 'HEY! WATCH IT!'
      );
      if (res.expired) {
        p.state = 'walking';
        p.angry = false;
        p.aggroUntil = 0;
        p.attackCooldown = 0;
        if (p.axis === 'z') {
          p.pos = THREE.MathUtils.clamp(p.z, p.min, p.max);
        } else {
          p.pos = THREE.MathUtils.clamp(p.x, p.min, p.max);
        }
      } else {
        recordHit(res.hit);
      }
    }

    return hitReport;
  }

  consumeAggroHits() {
    if (this._aggroHits.length === 0) return [];
    return this._aggroHits.splice(0, this._aggroHits.length);
  }

  updateHostileDrivers(dt, px, pz, isInVehicle = false, isRhino = false) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.1);
    if (safeDt <= 0) return null;
    this._hostileSteppedThisFrame = true;
    return this._stepAllHostileFighters(safeDt, px, pz, isInVehicle, isRhino, false);
  }

  collectDroppedCash(px, pz, radius = 2.6) {
    const rSq = radius * radius;
    let amount = 0;
    let count = 0;

    for (let i = this.droppedCash.length - 1; i >= 0; i--) {
      const c = this.droppedCash[i];
      const dx = c.x - px;
      const dz = c.z - pz;
      if (dx * dx + dz * dz <= rSq) {
        amount += c.value;
        count += 1;
        this.scene.remove(c.group);
        this.droppedCash.splice(i, 1);
      }
    }

    return { amount, count };
  }

  // =========================================================================
  // SOLID TRAFFIC CAR COLLISIONS, DAMAGE/EXPLOSIONS & CARJACKING (F/E)
  // =========================================================================

  _resolveVehicleTrafficImpact(x, z, vx = 0, vz = 0, radius = 2.0, playerMass = 1450, isTank = false, yaw, model) {
    const m1 = Math.max(150, Number(playerMass) || (isTank ? 18000 : 1450));
    const pVx = Number(vx) || 0;
    const pVz = Number(vz) || 0;
    const pRadius = Math.max(0.6, Number(radius) || 2.0);

    let hit = false;
    let pushX = 0;
    let pushZ = 0;
    let recoilVx = 0;
    let recoilVz = 0;
    let maxOtherMass = 0;
    let maxRelSpeed = 0;
    let maxCrashIntensity = 0;
    let sparkPos = null;
    const exploded = [];

    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c.wreckedTimer > 0 || c.hijackedTimer > 0) continue;

      let minDist = pRadius + (c.radius || 2.05);
      let dx = c.x - x;
      let dz = c.z - z;
      if (dx * dx + dz * dz >= 100) continue;
      // Body to body: a circle round each one "hit" cars that passed two metres clear
      if (yaw !== undefined) {
        const own = halfWidth(model);
        const other = halfWidth(c.rig?.model);
        bodyGap(x, z, yaw, halfLength(model) - own, c.x, c.z, c.yaw, halfLen(c) - other, _gap);
        minDist = own + other;
        dx = _gap.x;
        dz = _gap.z;
      }
      const dSq = dx * dx + dz * dz;
      if (dSq >= minDist * minDist) continue;

      const dist = Math.sqrt(dSq);
      const nx = dist > 0.001 ? dx / dist : 1;
      const nz = dist > 0.001 ? dz / dist : 0;
      const overlap = minDist - dist;

      const m2 = c.mass || 1550;
      const invM1 = 1 / m1;
      const invM2 = 1 / m2;
      const invSum = invM1 + invM2;

      const tvx = c.knockVx + Math.sin(c.yaw) * c.curSpeed;
      const tvz = c.knockVz + Math.cos(c.yaw) * c.curSpeed;
      const rvx = pVx - tvx;
      const rvz = pVz - tvz;
      const relSpeed = Math.hypot(rvx, rvz);
      const playerSpeed = Math.hypot(pVx, pVz);
      const impactSpeed = Math.max(relSpeed, playerSpeed);

      // Newton's 3rd Law rigid-body impulse along contact normal (e = 0.42 damped metal crunch)
      const vn = rvx * nx + rvz * nz;
      const restitution = 0.42;
      const impulse = vn > 0 ? ((1 + restitution) * vn) / invSum : 2.6 / invSum;
      const jx = impulse * nx;
      const jz = impulse * nz;

      // Traffic car receives dv2 = +J / m2 (heavy Prospector/Regent resists light bikes/cars!)
      const dv2x = jx * invM2;
      const dv2z = jz * invM2;
      c.knockVx = tvx * 0.45 + dv2x + (isTank ? nx * 10.0 : 0);
      c.knockVz = tvz * 0.45 + dv2z + (isTank ? nz * 10.0 : 0);

      const massRatioForSpin = THREE.MathUtils.clamp(m1 / (m1 + m2), 0.12, 0.92);
      c.spinVel =
        (Math.random() > 0.5 ? 1 : -1) *
        // a nudge turns it a little, only a real hit spins it
        (isTank ? 7.8 : Math.min(5.8, impactSpeed * 0.2 * (0.4 + massRatioForSpin)));
      c.stunnedTimer = Math.max(c.stunnedTimer, isTank ? 3.5 : 1.1 + massRatioForSpin * 1.1);
      c.curSpeed = 0;

      // Mass-weighted positional separation so heavy cars don't slide like paper
      const sep2 = overlap * (invM2 / invSum) + 0.04;
      const sep1 = overlap * (invM1 / invSum) + 0.04;
      c.x += nx * sep2;
      c.z += nz * sep2;
      const clamped = clampToNearestLand(c.x, c.z, 2.0);
      const clear = pushOutOfBuildings(clamped.x, clamped.z, 2.0);
      c.x = clear.x;
      c.z = clear.z;
      c.rig.group.position.set(c.x, 0, c.z);

      if (!isTank) {
        pushX -= nx * sep1;
        pushZ -= nz * sep1;
        // Player recoil dv1 = -J / m1 (light bike bounces sharply off heavy SUV!)
        recoilVx -= jx * invM1;
        recoilVz -= jz * invM1;
      }

      if (!sparkPos) {
        sparkPos = {
          x: x + nx * pRadius,
          z: z + nz * pRadius,
        };
      }

      const dmg = isTank ? 120 : Math.min(55, (impulse * invM2) * 2.15 + impactSpeed * 0.35);
      c.hp -= dmg;
      c.rig.setDamageState(1 - Math.max(0, c.hp) / c.maxHp);

      if (c.hp <= 0) {
        this._wreckTrafficCar(c, exploded);
      } else if (c.hp <= 30) {
        c.burning = true;
      }

      const intensity = THREE.MathUtils.clamp((relSpeed * (m2 / (m1 + m2))) / 22, 0.12, 1.5);
      if (m2 > maxOtherMass) maxOtherMass = m2;
      if (relSpeed > maxRelSpeed) maxRelSpeed = relSpeed;
      if (intensity > maxCrashIntensity) maxCrashIntensity = intensity;
      hit = true;
    }

    return {
      hit,
      otherMass: maxOtherMass,
      pushX,
      pushZ,
      relSpeed: maxRelSpeed,
      recoilVx,
      recoilVz,
      crashIntensity: maxCrashIntensity,
      sparkPos,
      exploded,
    };
  }

  hitTrafficCarByVehicle(x, z, radius = 2.0, vx = 0, vz = 0, playerMass = 1450) {
    return this._resolveVehicleTrafficImpact(
      x,
      z,
      vx,
      vz,
      radius,
      playerMass,
      Number(playerMass) >= 10000
    );
  }

  collidePlayerVehicleWithTraffic(
    carX,
    carZ,
    carVx,
    carVz,
    radius = 2.0,
    isTank = false,
    playerMass = isTank ? 18000 : 1450,
    yaw,
    model
  ) {
    return this._resolveVehicleTrafficImpact(carX, carZ, carVx, carVz, radius, playerMass, isTank, yaw, model);
  }

  hitTrafficCarByShot(origin, dir, range, damage) {
    if (!origin || !dir) return null;
    const dLen = Math.hypot(dir.x, dir.y, dir.z);
    if (dLen < 1e-6) return null;
    const dx = dir.x / dLen;
    const dy = dir.y / dLen;
    const dz = dir.z / dLen;
    const maxRange = Math.max(0.5, Number(range) || 70);
    const dmg = Math.max(1, Number(damage) || 20);
    const sphereR = 2.1;
    const rSq = sphereR * sphereR;

    let bestCar = null;
    let bestT = maxRange + 1;
    let bestPoint = null;

    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c.wreckedTimer > 0 || c.hijackedTimer > 0) continue;

      const ox = origin.x - c.x;
      const oy = origin.y - 0.95;
      const oz = origin.z - c.z;
      const b = ox * dx + oy * dy + oz * dz;
      const k = ox * ox + oy * oy + oz * oz - rSq;
      const disc = b * b - k;
      if (disc < 0) continue;

      const sqrtDisc = Math.sqrt(disc);
      let t = -b - sqrtDisc;
      if (t < 0) t = -b + sqrtDisc;
      if (t < 0 || t > maxRange) continue;

      if (t < bestT) {
        bestT = t;
        bestCar = c;
        bestPoint = {
          x: origin.x + dx * t,
          y: Math.max(0.25, origin.y + dy * t),
          z: origin.z + dz * t,
        };
      }
    }

    if (!bestCar) return null;

    bestCar.hp -= dmg;
    bestCar.rig.setDamageState(1 - Math.max(0, bestCar.hp) / bestCar.maxHp);
    bestCar.stunnedTimer = Math.max(bestCar.stunnedTimer, 0.35);
    this.notifyPanic(bestCar.x, bestCar.z, 24);

    let exploded = null;
    if (bestCar.hp <= 0) {
      const list = [];
      this._wreckTrafficCar(bestCar, list);
      exploded = list[0] || { x: bestCar.x, z: bestCar.z };
    } else if (bestCar.hp <= 30) {
      bestCar.burning = true;
    }

    return {
      hit: true,
      point: bestPoint,
      exploded,
      isSecuricar: Boolean(bestCar.isSecuricar),
    };
  }

  getSecuricarState() {
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (!c.isSecuricar) continue;
      return {
        id: c.id,
        x: c.x,
        z: c.z,
        hp: c.hp,
        maxHp: c.maxHp,
        alive: c.wreckedTimer <= 0 && c.hijackedTimer <= 0 && c.hp > 0,
      };
    }
    return null;
  }

  findNearestHijackableTrafficCar(px, pz, maxDist = 4.8) {
    let best = null;
    let bestDistSq = maxDist * maxDist;

    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c.wreckedTimer > 0 || c.hijackedTimer > 0) continue;
      const dx = c.x - px;
      const dz = c.z - pz;
      const dSq = dx * dx + dz * dz;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        best = c;
      }
    }

    if (!best) return null;
    return {
      id: best.id,
      name: best.name,
      model: best.model,
      color: best.baseColor,
      neon: best.baseNeon,
      x: best.x,
      z: best.z,
      yaw: best.yaw,
    };
  }

  hijackTrafficCar(id) {
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c.id !== id) continue;
      if (c.wreckedTimer > 0 || c.hijackedTimer > 0) return null;

      const driver = this._spawnEjectedDriver(c);

      const info = {
        model: c.model,
        name: c.name,
        color: c.baseColor,
        neon: c.baseNeon,
        x: c.x,
        z: c.z,
        yaw: c.yaw,
        driverHostile: driver.hostile,
        driverPos: { x: driver.x, z: driver.z },
      };

      c.hijackedTimer = 20.0;
      c.curSpeed = 0;
      c.knockVx = 0;
      c.knockVz = 0;
      c.spinVel = 0;
      c.rig.group.visible = false;

      this.notifyPanic(c.x, c.z, 18);
      return info;
    }
    return null;
  }

  triggerBigBang(cx, cz, radius = 95) {
    const rSq = radius * radius;
    const exploded = [];

    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c.wreckedTimer > 0 || c.hijackedTimer > 0) continue;
      const dx = c.x - cx;
      const dz = c.z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq <= rSq) {
        const dist = Math.sqrt(dSq) || 1;
        c.knockVx = (dx / dist) * (8 + Math.random() * 6);
        c.knockVz = (dz / dist) * (8 + Math.random() * 6);
        c.spinVel = (Math.random() > 0.5 ? 1 : -1) * (4 + Math.random() * 4);
        this._wreckTrafficCar(c, exploded);
      }
    }

    return exploded;
  }

  getSmokeAndFirePositions() {
    const out = [];
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c.hp < 55 && c.wreckedTimer <= 0 && c.hijackedTimer <= 0) {
        out.push({
          x: c.x,
          y: 1.1,
          z: c.z,
          burning: Boolean(c.burning),
        });
      }
    }
    return out;
  }

  // =========================================================================
  // MAIN SIMULATION LOOP (supports both update(dt, elapsedSec) and
  // update(dt, playerX, playerZ, obstacles) cleanly!)
  // =========================================================================

  update(dt, arg2, arg3, arg4) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.1);
    if (safeDt <= 0) return;

    let playerX = Infinity;
    let playerZ = Infinity;
    let obstacles = [];

    if (typeof arg2 === 'number' && typeof arg3 === 'number') {
      playerX = arg2;
      playerZ = arg3;
      obstacles = Array.isArray(arg4) ? arg4 : [];
      this._elapsed += safeDt;
    } else if (typeof arg2 === 'number') {
      this._elapsed = arg2;
    } else {
      this._elapsed += safeDt;
    }

    const elapsedSec = this._elapsed;
    this._frameCount = (this._frameCount + 1) | 0;
    const hasPlayerPos = Number.isFinite(playerX) && Number.isFinite(playerZ);
    const oddFrame = (this._frameCount & 1) !== 0;
    // Moving far people and cars near the player need not be looked at every frame, except after a jump
    if (hasPlayerPos && (this._frameCount % 6 === 0 || !(Math.hypot(playerX - this._nearX, playerZ - this._nearZ) < 90))) this._gatherAround(playerX, playerZ);
    this._inRoad = obstacles;
    // Kept for the turns, which are chosen away from here
    const seen = (this._player ||= { x: 0, z: 0 });
    seen.x = playerX;
    seen.z = playerZ;
    const CAR_CULL_DIST_SQ = 260 * 260;
    const CAR_THROTTLE_DIST_SQ = 95 * 95;
    const PED_CULL_DIST_SQ = 175 * 175;
    const PED_THROTTLE_DIST_SQ = 80 * 80;

    const obstacleCells = new Map();
    const carCells = new Map();
    sortIntoCells(obstacleCells, obstacles);
    sortIntoCells(carCells, this.cars);

    // 1. Traffic Cars (with distance culling & distant visual throttling for 60 FPS)
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];

      // Hijacked cooldown -> clean respawn
      if (c.hijackedTimer > 0) {
        c.hijackedTimer -= safeDt;
        if (c.hijackedTimer <= 0) {
          this._respawnTrafficCar(c);
        }
        continue;
      }

      const carDx = hasPlayerPos ? c.x - playerX : 0;
      const carDz = hasPlayerPos ? c.z - playerZ : 0;
      const carDistSq = carDx * carDx + carDz * carDz;

      // Headlight flash reaction to player's horn
      if (c.hornFlashTimer > 0 && c.wreckedTimer <= 0) {
        c.hornFlashTimer = Math.max(0, c.hornFlashTimer - safeDt);
        if (c.hornFlashTimer <= 0) {
          c.rig.setHeadlights?.(this.nightMode);
        } else {
          const blinkPhase = Math.floor(c.hornFlashTimer * 10) % 2 === 0;
          c.rig.setHeadlights?.(blinkPhase ? !this.nightMode : this.nightMode);
        }
      }

      // Animate Armored Vaultline flashing amber roof beacon
      if (c.securicarBeaconMat && c.wreckedTimer <= 0) {
        const pulse = Math.sin(elapsedSec * 9.5) > 0;
        c.securicarBeaconMat.color.setHex(pulse ? 0xfde047 : 0x78350f);
      }

      // Wrecked car settles skid/spin on road then respawns cleanly
      if (c.wreckedTimer > 0) {
        c.wreckedTimer -= safeDt;
        c.rig.group.visible = carDistSq <= CAR_CULL_DIST_SQ;
        if (Math.abs(c.knockVx) > 0.05 || Math.abs(c.knockVz) > 0.05 || Math.abs(c.spinVel) > 0.05) {
          const damp = Math.exp(-4.2 * safeDt);
          c.x += c.knockVx * safeDt;
          c.z += c.knockVz * safeDt;
          c.yaw += c.spinVel * safeDt;
          c.knockVx *= damp;
          c.knockVz *= damp;
          c.spinVel *= damp;
          const clamped = clampToNearestLand(c.x, c.z, 2.0);
          const clear = pushOutOfBuildings(clamped.x, clamped.z, 2.0);
          c.x = clear.x;
          c.z = clear.z;
          c.rig.group.position.set(c.x, 0, c.z);
          c.rig.group.rotation.y = c.yaw;
        }
        if (c.wreckedTimer <= 0) {
          this._respawnTrafficCar(c);
        }
        continue;
      }

      // Knocked-back / stunned car physics
      if (c.stunnedTimer > 0) {
        c.turn = c.bend = null;
        c.want = c.turnFrom = undefined;
        c.curSpeed = 0; // it pulls away from rest afterwards
        c.stunnedTimer -= safeDt;
        const damp = Math.exp(-3.4 * safeDt);
        c.x += c.knockVx * safeDt;
        c.z += c.knockVz * safeDt;
        c.yaw += c.spinVel * safeDt;
        c.knockVx *= damp;
        c.knockVz *= damp;
        c.spinVel *= damp;

        const clamped = clampToNearestLand(c.x, c.z, 2.0);
        const clear = pushOutOfBuildings(clamped.x, clamped.z, 2.0);
        c.x = clear.x;
        c.z = clear.z;

        // Keep route position synced so recovery back to lane is smooth
        if (c.axis === 'z') {
          c.pos = THREE.MathUtils.clamp(c.z, c.min, c.max);
          c.offsetLat = THREE.MathUtils.clamp(c.x - c.laneX, -6, 6);
        } else {
          c.pos = THREE.MathUtils.clamp(c.x, c.min, c.max);
          c.offsetLat = THREE.MathUtils.clamp(c.z - c.laneZ, -6, 6);
        }

        const carVisible = carDistSq <= CAR_CULL_DIST_SQ;
        c.rig.group.visible = carVisible;
        if (carVisible) {
          c.rig.group.position.set(c.x, 0, c.z);
          c.rig.group.rotation.y = c.yaw;
          if (carDistSq <= CAR_THROTTLE_DIST_SQ || !oddFrame) {
            c.rig.updateVisuals({
              speed: Math.hypot(c.knockVx, c.knockVz),
              steer: THREE.MathUtils.clamp(c.spinVel * 0.2, -1, 1),
              drifting: true,
              occupied: true,
              dt: carDistSq > CAR_THROTTLE_DIST_SQ ? Math.min(0.1, safeDt * 2) : safeDt,
            });
          }
        }
        continue;
      }

      // Far-distance traffic car culling (>250m): hide mesh & skip updateVisuals while advancing lane flow
      if (carDistSq > CAR_CULL_DIST_SQ) {
        c.rig.group.visible = false;
        c.turn = c.bend = null;
        c.want = c.turnFrom = undefined;
        c.curSpeed += (c.speed - c.curSpeed) * Math.min(1, safeDt * 4);
        c.offsetLat += (0 - c.offsetLat) * Math.min(1, safeDt * 2.5);
        c.pos += c.dir * c.curSpeed * safeDt;
        if (c.pos > c.max) {
          c.pos = c.min;
          c.offsetLat = 0;
        } else if (c.pos < c.min) {
          c.pos = c.max;
          c.offsetLat = 0;
        }
        c.x = c.axis === 'z' ? c.laneX + c.offsetLat : c.pos;
        c.z = c.axis === 'z' ? c.pos : c.laneZ + c.offsetLat;
        c.yaw = getRouteYaw(c.axis, c.dir);
        continue;
      }

      c.rig.group.visible = true;

      // Standard lane cruising (on a bend the car looks along its own nose)
      // Turning, near the end of its lane or near the player it looks every frame; the others take turns
      c.thinkDt = (c.thinkDt || 0) + safeDt;
      const think = c.want === undefined || carDistSq <= THINK_ALWAYS_SQ || Boolean(c.bend || c.turn) ||
        (this._frameCount + i) % 3 === 0 || (c.dir > 0 ? c.max - c.pos : c.pos - c.min) < 8;
      // Signalling and turning are done slowly
      const cruise = c.turn || c.bend ? c.speed * 0.55 : c.speed;
      let want = think ? cruise : c.want;
      let desiredOffset = think ? 0 : c.offsetWant;

      if (think) {
        const dt = c.thinkDt;
        c.thinkDt = 0;
        // metres it rolls on an old answer before it looks again; nothing once it stands, so queues close up as before
        const lag = carDistSq > THINK_ALWAYS_SQ ? c.curSpeed * safeDt * 2 : 0;
        const routeYaw = c.bend ? c.yaw : getRouteYaw(c.axis, c.dir);
        const baseX = c.bend ? c.x : c.axis === 'z' ? c.laneX + c.offsetLat : c.pos;
        const baseZ = c.bend ? c.z : c.axis === 'z' ? c.pos : c.laneZ + c.offsetLat;

        const fwdX = Math.sin(routeYaw);
        const fwdZ = Math.cos(routeYaw);

        let crossed = false; // held up by a car that is not simply queuing in the same lane
        let limiter = null; // and which car that is
        let other = null;
        const reach = halfLen(c);
        let blocked = false; // stopped by something that is not traffic

        const checkObstacle = (ox, oz, isParkedCar, size = 2.4) => {
          if (!Number.isFinite(ox) || !Number.isFinite(oz)) return;
          const dx = ox - baseX;
          const dz = oz - baseZ;
          const ahead = dx * fwdX + dz * fwdZ;
          const signedLat = dx * fwdZ - dz * fwdX;
          const latAbs = Math.abs(signedLat);
          // (until its own tail is past, or it would swing back into the side of what it is passing)
          if (ahead > -(reach + size + 0.5) && ahead < 15) {
            // How far it stands from the lane, not from the car: or the car would swing back as soon as it was clear
            const off = c.axis === 'z' ? ox - c.laneX : oz - c.laneZ;
            const round = isParkedCar && ahead < 11.5 && Math.abs(off) < 3.1;
            if (round) {
              // The offset is along the map, not the car's own left and right: go to the side away from it,
              // or, when it stands in the middle of the lane, out towards the kerb and not into oncoming cars
              const kerb = c.axis === 'z' ? -c.dir : c.dir;
              desiredOffset = Math.abs(off) < 1.2 ? off + kerb * 2.8 : off > 0 ? -2.2 : 2.2;
            }
            // Long vehicles need more room
            if (ahead > 0.2 && latAbs < 2.35) {
              let room = followSpeed(cruise, ahead - lag, reach + size + 1.2);
              // It has to roll to get round: a car cannot step sideways
              if (round && ahead > reach + size + 0.4) room = Math.max(room, 2);
              if (room < want) {
                want = room;
                limiter = other;
                crossed = Boolean(other && (other.axis !== c.axis || other.dir !== c.dir || ((other.bend || c.bend) && other.curSpeed < 0.5)));
              }
            }
          }
        };

        // Red light: brake for the stop line, unless it changed too late to stop
        if (this.signals && !c.bend) {
          const line = redAhead(this.signals, c.axis, c.axis === 'z' ? c.laneX : c.laneZ, c.pos, c.dir);
          if (line > c.curSpeed * 0.3 - 2.5) want = Math.min(want, followSpeed(cruise, line - lag, 0));
        }
        if (c.turn?.wait) {
          want = Math.min(want, followSpeed(cruise, (c.turn.at - c.pos) * c.dir, 0));
          c.turn.held = (c.turn.held || 0) + dt;
        }
        // Somebody who just stands in the road is driven round after a moment, or the street jams up behind them
        if (c.passing > 0) c.passing -= dt;
        const passing = c.passing > 0;
        const free = want;
        checkObstacle(playerX, playerZ, passing);
        forEachNear(obstacleCells, baseX, baseZ, (ob) => checkObstacle(ob.x, ob.z, passing || Boolean(ob.parked)));
        // Straight ahead is not where a car on a curve is going: look along the curve for the player
        if (c.bend) {
          const at = bendPoint(c.bend, Math.min(1, c.bend.t + (reach + 0.5) / c.bend.len), _probe);
          if (Math.hypot(playerX - at.x, playerZ - at.z) < 2.6) want = 0;
        }
        blocked = want < 0.5 && free >= 0.5;
        c.held = blocked && c.curSpeed < 1 ? (c.held || 0) + dt : 0;
        if (c.held > 1.6) {
          c.held = 0;
          c.passing = 6;
          // A curve cannot be steered round anything: leave it and carry on as a car in the new lane, which can
          if (c.bend) {
            c.pos = c.axis === 'z' ? c.z : c.x;
            c.offsetLat = THREE.MathUtils.clamp(c.axis === 'z' ? c.x - c.laneX : c.z - c.laneZ, -6, 6);
            c.bend = null;
          }
        }
        // Also brake for other active/wrecked traffic cars ahead in the same lane
        const heldByPlayer = want < 0.5;
        if (c.goAnyway > 0) c.goAnyway -= dt;
        forEachNear(carCells, baseX, baseZ, (o) => {
          const crossing = o.axis !== c.axis || o.dir !== c.dir || (Boolean(o.bend || c.bend) && o.curSpeed < 0.5);
          if (o === c || o.hijackedTimer > 0 || (c.goAnyway > 0 && o.wreckedTimer <= 0 && crossing)) return;
          // Two cars on top of each other in one lane: only the later one waits, or both would for ever
          if (o.wreckedTimer <= 0 && o.axis === c.axis && o.dir === c.dir && Math.hypot(o.x - c.x, o.z - c.z) < 2) {
            if (c.id > o.id) want = 0;
            return;
          }
          // Two moving cars meeting at an angle: the one nearer the meeting point goes, the other gives way
          if (o.axis !== c.axis && o.curSpeed > 1) {
            const mine = (o.x - baseX) * fwdX + (o.z - baseZ) * fwdZ;
            const theirs = (baseX - o.x) * Math.sin(o.yaw) + (baseZ - o.z) * Math.cos(o.yaw);
            if (mine > reach && theirs > mine + 0.5) return;
          }
          other = o;
          checkObstacle(o.x, o.z, o.wreckedTimer > 0, halfLen(o));
        });
        // How many cars back from something that is not traffic: nobody in that queue may drive through the one ahead
        // (capped, so that two cars cannot keep each other marked for ever)
        c.queue = blocked ? 1 : want < 0.5 && limiter?.queue > 0 && limiter.queue < 9 ? limiter.queue + 1 : 0;
        // Two cars waiting for each other at a crossing: one of them goes
        c.waited = crossed && !heldByPlayer && !c.queue && want < 0.5 ? (c.waited || 0) + dt : 0;
        if (c.waited > 1.5 + (i % 7) * 0.4) {
          c.waited = 0;
          c.goAnyway = 1.5;
        }
        c.want = want;
        c.offsetWant = desiredOffset;
      }

      const slowing = want < c.curSpeed - 1 || want < 0.5;
      c.curSpeed += (want - c.curSpeed) * Math.min(1, safeDt * (want < c.curSpeed ? (want < 0.5 ? 7 : 3.5) : 1.8));

      const prevX = c.x;
      const prevZ = c.z;
      const prevYaw = c.yaw;
      let heading;
      if (c.bend) {
        const bend = c.bend;
        bend.t = Math.min(1, bend.t + (Math.max(c.curSpeed, 0) * safeDt) / bend.len);
        bendPoint(bend, bend.t, c);
        const dx = c.x - prevX;
        const dz = c.z - prevZ;
        heading = dx * dx + dz * dz > 1e-6 ? Math.atan2(dx, dz) : c.yaw;
        if (bend.t >= 1) c.bend = null;
      } else {
        // Sideways only as fast as it rolls: a standing car cannot slide across the road
        c.offsetLat += (desiredOffset - c.offsetLat) * Math.min(1, safeDt * 3.8 * Math.min(1, 0.1 + c.curSpeed / 3));
        const before = c.pos;
        c.pos += c.dir * c.curSpeed * safeDt;
        // turnFrom: where it was when crossings were last looked for, so that none is skipped over
        if (think && c.onLane) {
          this._turnCar(c, c.turnFrom ?? before);
          c.turnFrom = c.pos;
        }

        if (c.pos > c.max) {
          c.pos = c.min;
          c.offsetLat = 0;
          c.turnFrom = undefined;
        } else if (c.pos < c.min) {
          c.pos = c.max;
          c.offsetLat = 0;
          c.turnFrom = undefined;
        }

        if (c.bend) {
          // The turn starts on this very frame: the car stays where it is and follows the curve from the next one
          c.x = c.bend.x0;
          c.z = c.bend.z0;
          heading = c.yaw;
        } else {
          const rawX = c.axis === 'z' ? c.laneX + c.offsetLat : c.pos;
          const rawZ = c.axis === 'z' ? c.pos : c.laneZ + c.offsetLat;
          // The lane itself is known to be free, so only a car that left it has to be checked
          const strayed = !c.onLane || Math.abs(c.offsetLat) > 0.4;
          const clamped = strayed ? clampToNearestLand(rawX, rawZ, 2.0) : { x: rawX, z: rawZ };
          const clear = strayed ? pushOutOfBuildings(clamped.x, clamped.z, 2.0) : clamped;
          c.x = clear.x;
          c.z = clear.z;
          c.offsetLat = THREE.MathUtils.clamp(c.axis === 'z' ? c.x - c.laneX : c.z - c.laneZ, -6, 6);
          // The nose points a little where the car is drifting to while it goes round something
          const route = getRouteYaw(c.axis, c.dir);
          const moved = Math.hypot(c.x - prevX, c.z - prevZ) > 0.02 ? Math.atan2(c.x - prevX, c.z - prevZ) : route;
          heading = route + THREE.MathUtils.clamp(Math.atan2(Math.sin(moved - route), Math.cos(moved - route)), -0.3, 0.3);
        }
      }
      // A knocked car straightens up as it drives off, it does not swivel on the spot
      c.yaw = lerpAngle(c.yaw, heading, Math.min(1, safeDt * (c.bend ? 14 : 6 * Math.min(1, 0.05 + c.curSpeed / 4))));
      c.rig.group.position.set(c.x, 0, c.z);
      c.rig.group.rotation.y = c.yaw;
      // A car drawn as a light copy has no wheels or lamps of its own to animate. Far and unseen ones take turns
      c.visDt = (c.visDt || 0) + safeDt;
      if (!c.rig.group._far && (this._frameCount + i) % (c.rig.group._unseen ? 4 : carDistSq > CAR_THROTTLE_DIST_SQ ? 2 : 1) === 0) {
        const visDt = Math.min(0.1, c.visDt);
        c.visDt = 0;
        const turning = Math.atan2(Math.sin(c.yaw - prevYaw), Math.cos(c.yaw - prevYaw)) / safeDt;
        c.rig.updateVisuals({
          speed: c.curSpeed,
          steer: THREE.MathUtils.clamp(turning * 0.9, -1, 1),
          braking: slowing,
          blink: (c.turn || c.bend)?.side,
          headlightsOn: c.hornFlashTimer > 0 ? undefined : Boolean(this.nightMode),
          occupied: true,
          dt: visDt,
        });
      }
    }

    // 2. Pedestrians (walking / fleeing / 3D arcade ragdoll / downed — with distance culling & LOD throttling)
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      const pedDx = hasPlayerPos ? p.x - playerX : 0;
      const pedDz = hasPlayerPos ? p.z - playerZ : 0;
      const pedDistSq = pedDx * pedDx + pedDz * pedDz;

      if (p.hitFlash > 0) {
        p.hitFlash = Math.max(0, p.hitFlash - safeDt);
        if (p.hitFlash === 0) {
          p.rig.setHitFlash(0);
        }
      }

      if (p.state === 'ragdoll') {
        p.rig.group.visible = true;
        p.timer -= safeDt;
        p.vy -= RAGDOLL_GRAVITY * safeDt;
        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.z += p.vz * safeDt;

        const land = clampToNearestLand(p.x, p.z, 0.7);
        const clear = pushOutOfBuildings(land.x, land.z, 0.55);
        p.x = clear.x;
        p.z = clear.z;

        p.rig.group.rotation.x += p.spinX * safeDt;
        p.rig.group.rotation.z += p.spinZ * safeDt;

        // Bounce ONCE on the pavement, then settle cleanly with natural 'dead' pose for 5.5s
        if (p.y <= 0.08) {
          p.y = 0.08;
          if (!p.bounced && p.vy < -2.0) {
            p.bounced = true;
            p.vy = Math.min(4.2, -p.vy * 0.38);
            p.vx *= 0.58;
            p.vz *= 0.58;
            p.spinX *= 0.6;
            p.spinZ *= 0.6;
          } else {
            p.y = 0;
            p.vy = 0;
            p.spinX = 0;
            p.spinZ = 0;
            p.state = 'downed';
            p.timer = DOWNED_RESPAWN_SEC;
            p.rig.group.rotation.set(0, p.yaw, 0);
            this._spawnImpactRing(p.x, p.z);
          }
        }

        p.rig.group.position.set(p.x, p.y, p.z);
        p.rig.updateAnimation('dead', safeDt);

        if (p.timer <= 0) {
          this._respawnPedestrian(p);
        }
        continue;
      }

      if (p.state === 'downed' || p.state === 'down') {
        p.timer -= safeDt;
        const damp = Math.exp(-7.5 * safeDt);
        p.vx *= damp;
        p.vz *= damp;
        p.x += p.vx * safeDt;
        p.z += p.vz * safeDt;
        const floorY = p.timer < 0.7 ? -(0.7 - p.timer) * 0.24 : 0;
        const visible = pedDistSq <= PED_CULL_DIST_SQ;
        p.rig.group.visible = visible;
        if (visible) {
          p.rig.group.position.set(p.x, floorY, p.z);
          p.rig.group.rotation.set(0, p.yaw, 0);
          if (pedDistSq <= PED_THROTTLE_DIST_SQ || !oddFrame) {
            p.rig.updateAnimation('dead', pedDistSq > PED_THROTTLE_DIST_SQ ? Math.min(0.1, safeDt * 2) : safeDt);
          }
        }

        if (p.timer <= 0) {
          this._respawnPedestrian(p);
        }
        continue;
      }

      if (p.state === 'fleeing') {
        p.rig.group.visible = true;
        p.timer -= safeDt;
        const fleeSpeed = 5.6;
        const prevX = p.x;
        const prevZ = p.z;
        const rawX = p.x + p.fleeDirX * fleeSpeed * safeDt;
        const rawZ = p.z + p.fleeDirZ * fleeSpeed * safeDt;

        const land = clampToNearestLand(rawX, rawZ, 0.9);
        const clear = pushOutOfBuildings(land.x, land.z, 0.65);

        // If blocked by a building wall or water edge, turn sideways so they keep sprinting naturally
        if (Math.hypot(clear.x - rawX, clear.z - rawZ) > 0.08) {
          const tmp = p.fleeDirX;
          p.fleeDirX = -p.fleeDirZ;
          p.fleeDirZ = tmp;
        }

        p.x = clear.x;
        p.z = clear.z;
        p.y = 0;

        const moveDx = p.x - prevX;
        const moveDz = p.z - prevZ;
        if (moveDx * moveDx + moveDz * moveDz > 1e-6) {
          p.yaw = lerpAngle(p.yaw, Math.atan2(moveDx, moveDz), Math.min(1, safeDt * 12));
        }

        p.rig.group.position.set(p.x, 0, p.z);
        p.rig.group.rotation.set(0, p.yaw, 0);
        p.rig.updateAnimation('sprint', safeDt);

        if (p.timer <= 0) {
          p.state = 'walking';
          if (p.axis === 'z') {
            p.pos = THREE.MathUtils.clamp(p.z, p.min, p.max);
          } else {
            p.pos = THREE.MathUtils.clamp(p.x, p.min, p.max);
          }
        }
        continue;
      }

      if (p.state === 'fighting') {
        // Hostile street-brawler chase & punches are stepped in updateHostileDrivers()
        continue;
      }

      // Startled hop & side-dodge reaction when a nearby car honks
      if (p.dodgeTimer > 0) {
        p.rig.group.visible = true;
        p.dodgeTimer = Math.max(0, p.dodgeTimer - safeDt);
        const dodgeStep = 4.4 * safeDt;
        const rawX = p.x + p.dodgeDirX * dodgeStep;
        const rawZ = p.z + p.dodgeDirZ * dodgeStep;
        const land = clampToNearestLand(rawX, rawZ, 0.8);
        const clear = pushOutOfBuildings(land.x, land.z, 0.55);
        p.x = clear.x;
        p.z = clear.z;
        p.vy -= 18.0 * safeDt;
        p.y = Math.max(0, p.y + p.vy * safeDt);
        if (p.y === 0) p.vy = 0;

        const dodgeYaw = Math.atan2(p.dodgeDirX, p.dodgeDirZ);
        p.yaw = lerpAngle(p.yaw, dodgeYaw, Math.min(1, safeDt * 14));
        p.rig.group.position.set(p.x, p.y, p.z);
        p.rig.group.rotation.set(0, p.yaw, 0);
        p.rig.updateAnimation(p.y > 0.08 ? 'jump' : 'sprint', safeDt);
        if (p.dodgeTimer === 0) {
          p.y = 0;
          p.vy = 0;
          if (p.axis === 'z') p.pos = THREE.MathUtils.clamp(p.z, p.min, p.max);
          else p.pos = THREE.MathUtils.clamp(p.x, p.min, p.max);
        }
        continue;
      }

      // Far-distance strolling pedestrian culling (>175m): hide & skip updateAnimation while advancing walk route
      if (pedDistSq > PED_CULL_DIST_SQ) {
        p.rig.group.visible = false;
        p.pos += p.dir * p.speed * safeDt;
        if (p.pos >= p.max) {
          p.pos = p.max;
          p.dir = -1;
        } else if (p.pos <= p.min) {
          p.pos = p.min;
          p.dir = 1;
        }
        p.x = p.axis === 'z' ? p.laneX : p.pos;
        p.z = p.axis === 'z' ? p.pos : p.laneZ;
        p.y = 0;
        p.yaw = getRouteYaw(p.axis, p.dir);
        continue;
      }

      p.rig.group.visible = true;

      // Normal strolling along sidewalk / boardwalk
      const paused = hasPlayerPos && pedDistSq < 1.9 * 1.9;
      if (!paused) {
        p.pos += p.dir * p.speed * safeDt;
        if (p.pos >= p.max) {
          p.pos = p.max;
          p.dir = -1;
        } else if (p.pos <= p.min) {
          p.pos = p.min;
          p.dir = 1;
        }
      }

      const targetX = p.axis === 'z' ? p.laneX : p.pos;
      const targetZ = p.axis === 'z' ? p.pos : p.laneZ;
      const laneLerp = Math.min(1, safeDt * 3.5);
      p.x += (targetX - p.x) * (p.axis === 'z' ? laneLerp : 1);
      p.z += (targetZ - p.z) * (p.axis === 'x' ? laneLerp : 1);
      p.y = 0;

      const targetYaw = getRouteYaw(p.axis, p.dir);
      p.yaw = lerpAngle(p.yaw, targetYaw, Math.min(1, safeDt * 9));
      p.rig.group.position.set(p.x, 0, p.z);
      p.rig.group.rotation.set(0, p.yaw, 0);
      p.visDt = (p.visDt || 0) + safeDt;
      if ((this._frameCount + i) % (p.rig.group._unseen ? 4 : pedDistSq > PED_THROTTLE_DIST_SQ ? 2 : 1) === 0) {
        p.rig.updateAnimation(paused ? 'idle' : 'walk', Math.min(0.1, p.visDt));
        p.visDt = 0;
      }
    }

    // 2b. Ejected Carjacked Drivers (ragdoll / downed / fleeing — hostile chase handled in updateHostileDrivers)
    for (let i = this.ejectedDrivers.length - 1; i >= 0; i--) {
      const d = this.ejectedDrivers[i];

      if (d.hitFlash > 0) {
        d.hitFlash = Math.max(0, d.hitFlash - safeDt);
        if (d.hitFlash === 0) {
          d.rig.setHitFlash(0);
        }
      }

      if (d.state === 'ragdoll') {
        d.timer -= safeDt;
        d.vy -= RAGDOLL_GRAVITY * safeDt;
        d.x += d.vx * safeDt;
        d.y += d.vy * safeDt;
        d.z += d.vz * safeDt;

        const land = clampToNearestLand(d.x, d.z, 0.7);
        const clear = pushOutOfBuildings(land.x, land.z, 0.55);
        d.x = clear.x;
        d.z = clear.z;

        d.rig.group.rotation.x += d.spinX * safeDt;
        d.rig.group.rotation.z += d.spinZ * safeDt;

        if (d.y <= 0.08) {
          d.y = 0.08;
          if (!d.bounced && d.vy < -2.0) {
            d.bounced = true;
            d.vy = Math.min(4.2, -d.vy * 0.38);
            d.vx *= 0.58;
            d.vz *= 0.58;
            d.spinX *= 0.6;
            d.spinZ *= 0.6;
          } else {
            d.y = 0;
            d.vy = 0;
            d.spinX = 0;
            d.spinZ = 0;
            d.state = 'downed';
            d.timer = DOWNED_RESPAWN_SEC;
            d.rig.group.rotation.set(0, d.yaw, 0);
            this._spawnImpactRing(d.x, d.z);
          }
        }

        d.rig.group.position.set(d.x, d.y, d.z);
        d.rig.updateAnimation('dead', safeDt);

        if (d.timer <= 0) {
          this._removeEjectedDriverAt(i);
        }
        continue;
      }

      if (d.state === 'downed' || d.state === 'down') {
        d.timer -= safeDt;
        const damp = Math.exp(-7.5 * safeDt);
        d.vx *= damp;
        d.vz *= damp;
        d.x += d.vx * safeDt;
        d.z += d.vz * safeDt;
        const floorY = d.timer < 0.7 ? -(0.7 - d.timer) * 0.24 : 0;
        d.rig.group.position.set(d.x, floorY, d.z);
        d.rig.group.rotation.set(0, d.yaw, 0);
        d.rig.updateAnimation('dead', safeDt);

        if (d.timer <= 0) {
          this._removeEjectedDriverAt(i);
        }
        continue;
      }

      if (d.state === 'fleeing') {
        d.timer -= safeDt;
        const distPlayer = Number.isFinite(playerX) ? Math.hypot(playerX - d.x, playerZ - d.z) : 0;
        if (d.timer <= 0 || distPlayer > 75) {
          this._removeEjectedDriverAt(i);
          continue;
        }

        const fleeSpeed = 5.8;
        const prevX = d.x;
        const prevZ = d.z;
        const rawX = d.x + d.fleeDirX * fleeSpeed * safeDt;
        const rawZ = d.z + d.fleeDirZ * fleeSpeed * safeDt;
        const land = clampToNearestLand(rawX, rawZ, 0.9);
        const clear = pushOutOfBuildings(land.x, land.z, 0.65);

        if (Math.hypot(clear.x - rawX, clear.z - rawZ) > 0.08) {
          const tmp = d.fleeDirX;
          d.fleeDirX = -d.fleeDirZ;
          d.fleeDirZ = tmp;
        }

        d.x = clear.x;
        d.z = clear.z;
        d.y = 0;

        const moveDx = d.x - prevX;
        const moveDz = d.z - prevZ;
        if (moveDx * moveDx + moveDz * moveDz > 1e-6) {
          d.yaw = lerpAngle(d.yaw, Math.atan2(moveDx, moveDz), Math.min(1, safeDt * 12));
        }

        d.rig.group.position.set(d.x, 0, d.z);
        d.rig.group.rotation.set(0, d.yaw, 0);
        d.rig.updateAnimation('sprint', safeDt);
      }
    }

    // 2c. If updateHostileDrivers wasn't already invoked this frame, step angry drivers & street fighters here
    if (hasPlayerPos && !this._hostileSteppedThisFrame) {
      this._stepAllHostileFighters(safeDt, playerX, playerZ, false, false, true);
    }
    this._hostileSteppedThisFrame = false;

    // 3. Spinning Glowing Green Cash Stacks & Downed Impact Rings
    for (let i = this.impactRings.length - 1; i >= 0; i--) {
      const ir = this.impactRings[i];
      ir.life -= safeDt;
      if (ir.life <= 0) {
        this.scene.remove(ir.mesh);
        ir.mat.dispose();
        this.impactRings.splice(i, 1);
        continue;
      }
      const prog = 1 - ir.life / ir.maxLife;
      ir.mesh.scale.setScalar(0.65 + Math.min(1, prog * 3.0) * 0.35);
      ir.mat.opacity = 0.48 * Math.min(1, ir.life / 1.0);
    }

    for (let i = this.droppedCash.length - 1; i >= 0; i--) {
      const cash = this.droppedCash[i];
      cash.life -= safeDt;
      if (cash.life <= 0) {
        this.scene.remove(cash.group);
        this.droppedCash.splice(i, 1);
        continue;
      }
      cash.stackPivot.rotation.y = elapsedSec * 3.4 + cash.phase;
      cash.stackPivot.position.y = 0.42 + Math.sin(elapsedSec * 4.5 + cash.phase) * 0.13;
      const pulse = 0.9 + Math.sin(elapsedSec * 5.2 + cash.phase) * 0.15;
      cash.halo.scale.setScalar(pulse);
    }

    return this._aggroHits.slice();
  }

  getCarPositions() {
    const out = [];
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c.hijackedTimer > 0) continue;
      if (Number.isFinite(c.x) && Number.isFinite(c.z)) {
        out.push({ x: c.x, z: c.z, ref: c });
      }
    }
    return out;
  }

  dispose() {
    for (const c of this.cars) {
      this.scene.remove(c.rig.group);
      c.rig.dispose();
      if (Array.isArray(c.securicarDisposables)) {
        for (const d of c.securicarDisposables) d.dispose?.();
      }
    }
    this.cars = [];

    for (const p of this.pedestrians) {
      this.scene.remove(p.rig.group);
      p.rig.dispose();
    }
    this.pedestrians = [];

    for (const d of this.ejectedDrivers) {
      this.scene.remove(d.rig.group);
      d.rig.dispose();
    }
    this.ejectedDrivers = [];

    for (const cash of this.droppedCash) {
      this.scene.remove(cash.group);
    }
    this.droppedCash = [];

    for (const ir of this.impactRings) {
      this.scene.remove(ir.mesh);
      ir.mat.dispose();
    }
    this.impactRings = [];

    this._cashBillGeo.dispose();
    this._cashBandGeo.dispose();
    this._cashGlowGeo.dispose();
    this._impactRingGeo.dispose();
    this._cashBillMat.dispose();
    this._cashBandMat.dispose();
    this._cashGlowMat.dispose();
    this._turfBandGeo.dispose();
    this._turfKnotGeo.dispose();
    for (const mat of Object.values(this._turfBandMats)) {
      mat.dispose?.();
    }
    this._aggroHits = [];
  }
}
