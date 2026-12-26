import { VehicleRig } from './VehicleMesh';

// Ambient 1980s Miami AI Traffic System — 8 sculpted clearcoat cars cruising Ocean Drive,
// Collins Ave, Washington Blvd & Starfish/Malibu boulevards, yielding smoothly for the player!

const TRAFFIC_ROUTES = [
  { id: 'ai-1', axis: 'z', laneX: 43.2, min: -135, max: 135, pos: -80, dir: 1, speed: 12.5, model: 'cheetah', color: '#ff5f8d', neon: '#00f0ff' },
  { id: 'ai-2', axis: 'z', laneX: 36.8, min: -135, max: 135, pos: 90, dir: -1, speed: 13.0, model: 'infernus', color: '#facc15', neon: '#ff2a85' },
  { id: 'ai-3', axis: 'z', laneX: -16.8, min: -135, max: 135, pos: -10, dir: 1, speed: 11.8, model: 'stinger', color: '#38bdf8', neon: '#ff2a85' },
  { id: 'ai-4', axis: 'z', laneX: -23.2, min: -135, max: 135, pos: 60, dir: -1, speed: 12.2, model: 'cheetah', color: '#c084fc', neon: '#00f0ff' },
  { id: 'ai-5', axis: 'z', laneX: -76.8, min: -135, max: 135, pos: -55, dir: 1, speed: 13.5, model: 'infernus', color: '#fb923c', neon: '#00f0ff' },
  { id: 'ai-6', axis: 'x', laneZ: 23.2, min: -130, max: 40, pos: -95, dir: 1, speed: 11.5, model: 'stinger', color: '#2dd4bf', neon: '#ff2a85' },
  { id: 'ai-7', axis: 'x', laneZ: -43.2, min: -130, max: 40, pos: 15, dir: -1, speed: 12.0, model: 'cheetah', color: '#f8fafc', neon: '#ff2a85' },
  { id: 'ai-8', axis: 'x', laneZ: 76.8, min: -130, max: 40, pos: -45, dir: 1, speed: 11.2, model: 'infernus', color: '#f43f5e', neon: '#00f0ff' },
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
      this.cars.push({ ...cfg, rig, curSpeed: cfg.speed });
    }
  }

  update(dt, playerX, playerZ) {
    for (const c of this.cars) {
      const x = c.axis === 'z' ? c.laneX : c.pos;
      const z = c.axis === 'z' ? c.pos : c.laneZ;
      const yaw =
        c.axis === 'z'
          ? c.dir > 0
            ? 0
            : Math.PI
          : c.dir > 0
          ? Math.PI / 2
          : -Math.PI / 2;

      // Brake smoothly if player is right ahead in this car's lane
      const dx = playerX - x;
      const dz = playerZ - z;
      const fwdX = Math.sin(yaw);
      const fwdZ = Math.cos(yaw);
      const ahead = dx * fwdX + dz * fwdZ;
      const lateral = Math.abs(dx * fwdZ - dz * fwdX);
      const blocked = ahead > 0.5 && ahead < 9.5 && lateral < 3.2;

      const targetSpeed = blocked ? 0 : c.speed;
      c.curSpeed += (targetSpeed - c.curSpeed) * Math.min(1, dt * 6);
      c.pos += c.dir * c.curSpeed * dt;

      if (c.pos > c.max) c.pos = c.min;
      else if (c.pos < c.min) c.pos = c.max;

      const nx = c.axis === 'z' ? c.laneX : c.pos;
      const nz = c.axis === 'z' ? c.pos : c.laneZ;
      c.rig.group.position.set(nx, 0, nz);
      c.rig.group.rotation.y = yaw;
      c.rig.updateVisuals({
        speed: c.curSpeed,
        steer: 0,
        drifting: blocked && c.curSpeed > 1,
        occupied: true,
        dt,
      });
    }
  }

  dispose() {
    for (const c of this.cars) {
      this.scene.remove(c.rig.group);
      c.rig.dispose();
    }
    this.cars = [];
  }
}
