import { VehicleRig } from './VehicleMesh.js';
import { CharacterRig } from './CharacterMesh.js';

// Authentic 1986 GTA Vice City AI Traffic & Sidewalk Pedestrians across East Island,
// Starfish Island, Leaf Links, Causeway Bridges & West Island Downtown.
// Every lane & pedestrian path stays strictly on LAND_ZONES and clear of BUILDING_AABBS.

export const TRAFFIC_ROUTES = [
  // East Island — Ocean Drive (x = 132)
  { id: 'ai-1', axis: 'z', laneX: 130.0, min: -175, max: 175, pos: -40, dir: 1, speed: 12.2, model: 'oceanic', color: '#22c1c3', neon: '#ff2a85' },
  { id: 'ai-2', axis: 'z', laneX: 134.2, min: -175, max: 175, pos: 95, dir: -1, speed: 13.0, model: 'cheetah', color: '#ff5f8d', neon: '#00f0ff' },
  // East Island — Washington Ave (x = 72)
  { id: 'ai-3', axis: 'z', laneX: 70.0, min: -175, max: 175, pos: -70, dir: 1, speed: 11.8, model: 'taxi', color: '#facc15', neon: '#ffb347' },
  { id: 'ai-4', axis: 'z', laneX: 74.2, min: -175, max: 175, pos: 80, dir: -1, speed: 12.0, model: 'admiral', color: '#f8fafc', neon: '#00f0ff' },
  // West Island — Bayshore Blvd (x = -72)
  { id: 'ai-5', axis: 'z', laneX: -74.0, min: -175, max: 175, pos: -55, dir: 1, speed: 12.4, model: 'stinger', color: '#38bdf8', neon: '#ff2a85' },
  { id: 'ai-6', axis: 'z', laneX: -69.8, min: -175, max: 175, pos: 70, dir: -1, speed: 11.6, model: 'taxi', color: '#facc15', neon: '#facc15' },
  // West Island — Mainland Ave (x = -132)
  { id: 'ai-7', axis: 'z', laneX: -134.0, min: -175, max: 175, pos: -10, dir: 1, speed: 12.2, model: 'admiral', color: '#fb923c', neon: '#00f0ff' },
  // Starfish Island Bridge (z = 15) — East <-> West Causeway
  { id: 'ai-8', axis: 'x', laneZ: 17.4, min: -175, max: 132, pos: -45, dir: 1, speed: 12.6, model: 'cheetah', color: '#f43f5e', neon: '#00f0ff' },
  { id: 'ai-9', axis: 'x', laneZ: 12.6, min: -175, max: 132, pos: 45, dir: -1, speed: 11.5, model: 'oceanic', color: '#2dd4bf', neon: '#ff2a85' },
  // Leaf Links Bridge (z = -85) — East <-> West Causeway
  { id: 'ai-10', axis: 'x', laneZ: -82.6, min: -175, max: 132, pos: -20, dir: 1, speed: 12.0, model: 'stinger', color: '#c084fc', neon: '#00f0ff' },
];

export const PEDESTRIAN_ROUTES = [
  // East Island Ocean Drive Sidewalks (x ≈ 121..125)
  { id: 'ped-od-1', axis: 'z', laneX: 122.0, min: -38, max: 28, pos: -6, dir: 1, speed: 2.2, outfit: 'vice-white' },
  { id: 'ped-od-2', axis: 'z', laneX: 123.6, min: 64, max: 124, pos: 92, dir: -1, speed: 2.0, outfit: 'neon-pink' },
  { id: 'ped-od-3', axis: 'z', laneX: 121.6, min: -106, max: -70, pos: -88, dir: 1, speed: 2.1, outfit: 'sunset-gold' },
  // Vice Beach Boardwalk (x ≈ 148..153)
  { id: 'ped-beach-1', axis: 'z', laneX: 149.5, min: -70, max: 35, pos: -18, dir: 1, speed: 2.4, outfit: 'miami-cyan' },
  { id: 'ped-beach-2', axis: 'z', laneX: 152.0, min: 22, max: 128, pos: 68, dir: -1, speed: 2.3, outfit: 'tommy-hawaiian' },
  // Starfish Island (x ≈ -28..28, z ≈ 6)
  { id: 'ped-star-1', axis: 'x', laneZ: 6.0, min: -26, max: 26, pos: -10, dir: 1, speed: 1.9, outfit: 'vice-white' },
  { id: 'ped-star-2', axis: 'x', laneZ: 25.5, min: -24, max: 24, pos: 12, dir: -1, speed: 2.0, outfit: 'sunset-gold' },
  // Downtown Bayshore Sidewalks (x ≈ -82)
  { id: 'ped-dt-1', axis: 'z', laneX: -82.0, min: -112, max: -32, pos: -72, dir: 1, speed: 2.2, outfit: 'midnight-purple' },
  { id: 'ped-dt-2', axis: 'z', laneX: -82.4, min: 28, max: 98, pos: 60, dir: -1, speed: 2.1, outfit: 'miami-cyan' },
];

export class TrafficSystem {
  constructor(scene) {
    this.scene = scene;
    this.cars = [];
    this.pedestrians = [];

    for (const cfg of TRAFFIC_ROUTES) {
      const rig = new VehicleRig({
        id: cfg.id,
        model: cfg.model,
        name: 'Traffic',
        color: cfg.color,
        neon: cfg.neon,
      });
      this.scene.add(rig.group);
      this.cars.push({ ...cfg, rig, curSpeed: cfg.speed, offsetLat: 0 });
    }

    for (const cfg of PEDESTRIAN_ROUTES) {
      const rig = new CharacterRig({
        nickname: cfg.id,
        outfitId: cfg.outfit,
        isLocal: false,
        role: 'citizen',
      });
      const x = cfg.axis === 'z' ? cfg.laneX : cfg.pos;
      const z = cfg.axis === 'z' ? cfg.pos : cfg.laneZ;
      rig.group.position.set(x, 0, z);
      this.scene.add(rig.group);
      this.pedestrians.push({ ...cfg, rig, x, z });
    }
  }

  update(dt, playerX, playerZ, obstacles = []) {
    for (const c of this.cars) {
      const baseX = c.axis === 'z' ? c.laneX + c.offsetLat : c.pos;
      const baseZ = c.axis === 'z' ? c.pos : c.laneZ + c.offsetLat;
      const yaw =
        c.axis === 'z'
          ? c.dir > 0
            ? 0
            : Math.PI
          : c.dir > 0
          ? Math.PI / 2
          : -Math.PI / 2;

      const fwdX = Math.sin(yaw);
      const fwdZ = Math.cos(yaw);

      // Check player + all vehicles/police ahead; gently shift lane around parked cars or brake cleanly
      let blocked = false;
      let desiredOffset = 0;

      const checkObstacle = (ox, oz, isParkedCar) => {
        const dx = ox - baseX;
        const dz = oz - baseZ;
        const ahead = dx * fwdX + dz * fwdZ;
        const signedLat = dx * fwdZ - dz * fwdX;
        const latAbs = Math.abs(signedLat);
        if (ahead > -2.5 && ahead < 11.5 && latAbs < 3.1) {
          if (isParkedCar && ahead > 0.5) {
            // Smoothly steer slightly into adjacent lane to pass parked curb cars without clipping!
            desiredOffset = signedLat >= 0 ? -2.2 : 2.2;
          }
          if (ahead > 0.2 && ahead < 8.8 && latAbs < 2.35) {
            blocked = true;
          }
        }
      };

      checkObstacle(playerX, playerZ, false);
      for (let i = 0; i < obstacles.length; i++) {
        const ob = obstacles[i];
        checkObstacle(ob.x, ob.z, Boolean(ob.parked));
      }

      c.offsetLat += (desiredOffset - c.offsetLat) * Math.min(1, dt * 4.5);

      const targetSpeed = blocked ? 0 : c.speed;
      c.curSpeed += (targetSpeed - c.curSpeed) * Math.min(1, dt * 7);
      c.pos += c.dir * c.curSpeed * dt;

      if (c.pos > c.max) {
        c.pos = c.min;
        c.offsetLat = 0;
      } else if (c.pos < c.min) {
        c.pos = c.max;
        c.offsetLat = 0;
      }

      const nx = c.axis === 'z' ? c.laneX + c.offsetLat : c.pos;
      const nz = c.axis === 'z' ? c.pos : c.laneZ + c.offsetLat;
      c.x = nx;
      c.z = nz;
      c.rig.group.position.set(nx, 0, nz);
      c.rig.group.rotation.y = yaw;
      c.rig.updateVisuals({
        speed: c.curSpeed,
        steer: (desiredOffset - c.offsetLat) * 0.2,
        drifting: blocked && c.curSpeed > 1,
        occupied: true,
        dt,
      });
    }

    // Ambient strolling Vice City sidewalk & boardwalk pedestrians
    for (const p of this.pedestrians) {
      const distPlayer = Math.hypot(playerX - p.x, playerZ - p.z);
      const paused = distPlayer < 2.1;
      if (!paused) {
        p.pos += p.dir * p.speed * dt;
        if (p.pos >= p.max) {
          p.pos = p.max;
          p.dir = -1;
        } else if (p.pos <= p.min) {
          p.pos = p.min;
          p.dir = 1;
        }
      }
      const px = p.axis === 'z' ? p.laneX : p.pos;
      const pz = p.axis === 'z' ? p.pos : p.laneZ;
      const yaw =
        p.axis === 'z'
          ? p.dir > 0
            ? 0
            : Math.PI
          : p.dir > 0
          ? Math.PI / 2
          : -Math.PI / 2;

      p.x = px;
      p.z = pz;
      p.rig.group.position.set(px, 0, pz);
      p.rig.group.rotation.y = yaw;
      p.rig.updateAnimation(paused ? 'idle' : 'walk', dt);
    }
  }

  getCarPositions() {
    const out = [];
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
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
    }
    this.cars = [];
    for (const p of this.pedestrians) {
      this.scene.remove(p.rig.group);
      p.rig.dispose();
    }
    this.pedestrians = [];
  }
}
