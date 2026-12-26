import { VehicleRig } from './VehicleMesh';

// Ambient 1980s Miami AI Traffic System — 8 sculpted clearcoat cars cruising inner boulevard lanes
// while smoothly yielding for the player, parked/driven cars, and VCPD cruisers (zero clipping!).

const TRAFFIC_ROUTES = [
  { id: 'ai-1', axis: 'z', laneX: 42.1, min: -135, max: 135, pos: -80, dir: 1, speed: 12.2, model: 'cheetah', color: '#ff5f8d', neon: '#00f0ff' },
  { id: 'ai-2', axis: 'z', laneX: 38.6, min: -135, max: 135, pos: 90, dir: -1, speed: 12.6, model: 'infernus', color: '#facc15', neon: '#ff2a85' },
  { id: 'ai-3', axis: 'z', laneX: -17.9, min: -135, max: 135, pos: -10, dir: 1, speed: 11.8, model: 'stinger', color: '#38bdf8', neon: '#ff2a85' },
  { id: 'ai-4', axis: 'z', laneX: -22.1, min: -135, max: 135, pos: 60, dir: -1, speed: 12.2, model: 'cheetah', color: '#c084fc', neon: '#00f0ff' },
  { id: 'ai-5', axis: 'z', laneX: -77.9, min: -135, max: 135, pos: -55, dir: 1, speed: 13.0, model: 'infernus', color: '#fb923c', neon: '#00f0ff' },
  { id: 'ai-6', axis: 'x', laneZ: 22.0, min: -130, max: 40, pos: -95, dir: 1, speed: 11.5, model: 'stinger', color: '#2dd4bf', neon: '#ff2a85' },
  { id: 'ai-7', axis: 'x', laneZ: -42.0, min: -130, max: 40, pos: 15, dir: -1, speed: 12.0, model: 'cheetah', color: '#f8fafc', neon: '#ff2a85' },
  { id: 'ai-8', axis: 'x', laneZ: 78.0, min: -130, max: 40, pos: -45, dir: 1, speed: 11.2, model: 'infernus', color: '#f43f5e', neon: '#00f0ff' },
];

export class TrafficSystem {
  constructor(scene) {
    this.scene = scene;
    this.cars = [];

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
  }
}
