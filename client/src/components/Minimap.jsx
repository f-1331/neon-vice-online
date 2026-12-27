import React, { useEffect, useRef } from 'react';
import { BUILDINGS, PAY_N_SPRAY, ROADS } from '../config/worldData';

const SIZE = 176;
const RADIUS = SIZE / 2;
const SCALE_FOOT = 0.74;
const SCALE_FAST = 0.48;
const MAX_RADAR_KMH = 160;

function drawPayNSprayBadge(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);

  // Outer cyan halo + dark badge body
  ctx.beginPath();
  ctx.arc(0, 0, 8.8, 0, Math.PI * 2);
  ctx.fillStyle = '#081326';
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = '#00f0ff';
  ctx.stroke();

  // Inner gold trim ring
  ctx.beginPath();
  ctx.arc(0, 0, 6.9, 0, Math.PI * 2);
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = '#ffd166';
  ctx.stroke();

  // Subtle gold wrench silhouette behind/beside "P"
  ctx.save();
  ctx.translate(3.1, 0.2);
  ctx.rotate(-Math.PI / 4);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -3.1);
  ctx.lineTo(0, 3.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -3.5, 1.5, 0.35 * Math.PI, 1.65 * Math.PI, false);
  ctx.stroke();
  ctx.restore();

  // Crisp cyan-gold "P" letter
  ctx.fillStyle = '#00f0ff';
  ctx.font = '900 9.5px Orbitron, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('P', -1.8, 0.7);

  ctx.restore();
}

function drawHelicopterIcon(ctx, x, y, headingRad, rotorAngle, clamped) {
  ctx.save();
  ctx.translate(x, y);

  // Subtle cyan rotor-wash ring
  ctx.beginPath();
  ctx.arc(0, 0, clamped ? 8.2 : 9.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 240, 255, 0.14)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.55)';
  ctx.stroke();

  // Oriented white helicopter fuselage + tail boom
  ctx.save();
  ctx.rotate(headingRad);

  // Tail boom & horizontal stabilizer
  ctx.strokeStyle = '#090616';
  ctx.lineWidth = 3.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(0, 7.6);
  ctx.moveTo(-2.5, 6.8);
  ctx.lineTo(2.5, 6.8);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(0, 7.5);
  ctx.moveTo(-2.3, 6.8);
  ctx.lineTo(2.3, 6.8);
  ctx.stroke();

  // Fuselage cabin oval
  ctx.beginPath();
  ctx.ellipse(0, -0.5, 3.1, 4.6, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#090616';
  ctx.stroke();

  // Cyan cockpit canopy
  ctx.beginPath();
  ctx.ellipse(0, -2.1, 1.9, 1.6, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#00f0ff';
  ctx.fill();

  ctx.restore();

  // Fast-spinning main rotor blades (white/cyan X)
  ctx.save();
  ctx.rotate(rotorAngle);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.92)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-7.8, 0);
  ctx.lineTo(7.8, 0);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -7.8);
  ctx.lineTo(0, 7.8);
  ctx.stroke();

  // Center rotor hub
  ctx.beginPath();
  ctx.arc(0, 0, 1.4, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

export default function Minimap({ radarData }) {
  const canvasRef = useRef(null);
  const dataRef = useRef(radarData);
  const scaleRef = useRef(SCALE_FOOT);

  // Keep latest radar snapshot accessible to the 60 FPS canvas loop without re-subscribing RAF
  dataRef.current = radarData;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(SIZE * dpr);
    canvas.height = Math.round(SIZE * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    // Pre-create reusable camera view-cone radial gradient (zero per-frame allocation)
    const coneRadius = RADIUS * 0.78;
    const coneGrad = ctx.createRadialGradient(RADIUS, RADIUS, 4, RADIUS, RADIUS, coneRadius);
    coneGrad.addColorStop(0, 'rgba(0, 240, 255, 0.32)');
    coneGrad.addColorStop(0.55, 'rgba(0, 240, 255, 0.13)');
    coneGrad.addColorStop(1, 'rgba(0, 240, 255, 0.0)');

    let rafId = 0;
    let lastTime = performance.now();

    const drawFrame = (now) => {
      rafId = requestAnimationFrame(drawFrame);

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const data = dataRef.current;
      if (!data?.self) return;

      const {
        self,
        others = [],
        vehicles = [],
        police = [],
        mission,
        customWaypoint,
        driving,
        helicopter,
        wantedStars = 0,
      } = data;

      // Dynamic speed-based radar zoom-out (0.74 on foot -> 0.48 at high speed)
      const kmh = driving?.kmh || 0;
      const speedNorm = driving ? Math.min(1, Math.max(0, kmh / MAX_RADAR_KMH)) : 0;
      const targetScale = SCALE_FOOT - speedNorm * (SCALE_FOOT - SCALE_FAST);
      const smoothAlpha = 1 - Math.exp(-5.5 * dt);
      scaleRef.current += (targetScale - scaleRef.current) * smoothAlpha;
      const scale = scaleRef.current;

      const camYaw = self.camYaw || 0;
      const cosYaw = Math.cos(camYaw);
      const sinYaw = Math.sin(camYaw);

      const project = (wx, wz) => {
        const dx = wx - self.x;
        const dz = wz - self.z;
        const rx = (dx * cosYaw - dz * sinYaw) * scale;
        const ry = (dx * sinYaw + dz * cosYaw) * scale;
        return { x: RADIUS + rx, y: RADIUS + ry, rx, ry };
      };

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, SIZE, SIZE);

      ctx.save();
      ctx.beginPath();
      ctx.arc(RADIUS, RADIUS, RADIUS - 3, 0, Math.PI * 2);
      ctx.clip();

      // Deep Vice Night Water/Base
      ctx.fillStyle = '#0f6a96';
      ctx.fillRect(0, 0, SIZE, SIZE);

      // World-space geometry layer
      ctx.save();
      ctx.translate(RADIUS, RADIUS);
      ctx.rotate(camYaw);
      ctx.scale(scale, scale);
      ctx.translate(-self.x, -self.z);

      // Sunlit Miami Land, Grass Park, Golden Beach, Caribbean Ocean & Bay
      ctx.fillStyle = '#b9ad9e';
      ctx.fillRect(-146, -260, 206, 520);
      ctx.fillStyle = '#53a646';
      ctx.fillRect(56, -260, 7, 520);
      ctx.fillStyle = '#e8ca92';
      ctx.fillRect(63, -260, 47, 520);
      ctx.fillStyle = '#189ec4';
      ctx.fillRect(108, -260, 220, 520);
      ctx.fillStyle = '#125a88';
      ctx.fillRect(-340, -260, 195, 520);

      // Roads (classic sunlit Miami asphalt)
      ctx.fillStyle = '#42454e';
      for (let i = 0; i < ROADS.vertical.length; i++) {
        const r = ROADS.vertical[i];
        ctx.fillRect(r.x - r.width / 2, r.minZ, r.width, r.maxZ - r.minZ);
      }
      for (let i = 0; i < ROADS.horizontal.length; i++) {
        const r = ROADS.horizontal[i];
        ctx.fillRect(r.minX, r.z - r.width / 2, r.maxX - r.minX, r.width);
      }

      // Art Deco Buildings (classic GTA Vice City warm cream/beige footprints with crisp dark outlines)
      ctx.fillStyle = '#e4d6c4';
      ctx.strokeStyle = '#2d2638';
      ctx.lineWidth = 1.4 / scale;
      for (let i = 0; i < BUILDINGS.length; i++) {
        const b = BUILDINGS[i];
        ctx.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d);
        ctx.strokeRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d);
      }

      // Vehicles
      const vehHalf = 3.0;
      const vehSize = 6.0;
      ctx.strokeStyle = '#090616';
      ctx.lineWidth = 1.1 / scale;
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        ctx.fillStyle = v.occupied ? '#ffb347' : '#38bdf8';
        ctx.fillRect(v.x - vehHalf, v.z - vehHalf, vehSize, vehSize);
        ctx.strokeRect(v.x - vehHalf, v.z - vehHalf, vehSize, vehSize);
      }

      // VCPD Police Units (flashing Red/Blue when chasing)
      const policeBlink = Math.floor(now / 200) % 2 === 0;
      for (let i = 0; i < police.length; i++) {
        const cop = police[i];
        ctx.beginPath();
        ctx.arc(cop.x, cop.z, 4.8 / Math.max(0.7, scale * 1.1), 0, Math.PI * 2);
        ctx.fillStyle = cop.sirenOn ? (policeBlink ? '#ff1e42' : '#00a2ff') : '#3b82f6';
        ctx.fill();
        ctx.lineWidth = 1.5 / scale;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }

      // Other Players
      for (let i = 0; i < others.length; i++) {
        const p = others[i];
        ctx.beginPath();
        ctx.arc(p.x, p.z, 4.4 / Math.max(0.7, scale * 1.1), 0, Math.PI * 2);
        ctx.fillStyle = p.isHost ? '#ffb347' : p.color || '#00f0ff';
        ctx.fill();
        ctx.lineWidth = 1.4 / scale;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }

      ctx.restore(); // End world-space transform

      // Radar range rings (subtle tactical grid)
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(RADIUS, RADIUS, RADIUS * 0.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(RADIUS, RADIUS, RADIUS * 0.8, 0, Math.PI * 2);
      ctx.stroke();

      // Translucent Camera View-Cone radiating forward from center chevron
      const coneHalfAngle = 0.56; // ~64 deg forward cone
      const coneStart = -Math.PI / 2 - coneHalfAngle;
      const coneEnd = -Math.PI / 2 + coneHalfAngle;
      ctx.beginPath();
      ctx.moveTo(RADIUS, RADIUS);
      ctx.arc(RADIUS, RADIUS, coneRadius, coneStart, coneEnd);
      ctx.closePath();
      ctx.fillStyle = coneGrad;
      ctx.fill();

      // Crisp faint boundary rays for the view-cone
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(RADIUS, RADIUS);
      ctx.lineTo(RADIUS + Math.cos(coneStart) * coneRadius, RADIUS + Math.sin(coneStart) * coneRadius);
      ctx.moveTo(RADIUS, RADIUS);
      ctx.lineTo(RADIUS + Math.cos(coneEnd) * coneRadius, RADIUS + Math.sin(coneEnd) * coneRadius);
      ctx.stroke();

      // Pay 'n' Spray Marker (always upright crisp cyan-gold "P" wrench badge)
      const pns = project(PAY_N_SPRAY.x, PAY_N_SPRAY.z);
      if (Math.hypot(pns.rx, pns.ry) <= RADIUS + 8) {
        drawPayNSprayBadge(ctx, pns.x, pns.y);
      }

      // Golden Story Mission Waypoint (pulsing ring + rim clamping when off-radar)
      if (mission?.waypoint) {
        const wp = project(mission.waypoint.x, mission.waypoint.z);
        const dist = Math.hypot(wp.rx, wp.ry);
        const maxR = RADIUS - 12;
        const clamped = dist > maxR;
        const mx = clamped ? RADIUS + (wp.rx / dist) * maxR : wp.x;
        const my = clamped ? RADIUS + (wp.ry / dist) * maxR : wp.y;
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.007);

        ctx.beginPath();
        ctx.arc(mx, my, 6.2 + pulse * 3.5, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 179, 71, ${(0.55 - pulse * 0.35).toFixed(2)})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(mx, my, clamped ? 4.8 : 5.4, 0, Math.PI * 2);
        ctx.fillStyle = '#ffb347';
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#ff2a85';
        ctx.stroke();
      }

      // Custom GPS Waypoint (pulsing hot-pink #ff2e97 diamond/pin + rim-clamping arrow when outside radar)
      if (
        customWaypoint &&
        Number.isFinite(customWaypoint.x) &&
        Number.isFinite(customWaypoint.z)
      ) {
        const gp = project(customWaypoint.x, customWaypoint.z);
        const dist = Math.hypot(gp.rx, gp.ry);
        const maxR = RADIUS - 12;
        const clamped = dist > maxR;
        const gx = clamped ? RADIUS + (gp.rx / dist) * maxR : gp.x;
        const gy = clamped ? RADIUS + (gp.ry / dist) * maxR : gp.y;
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.009);

        // Pulsing hot-pink outer ring
        ctx.beginPath();
        ctx.arc(gx, gy, 6.5 + pulse * 4.2, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 46, 151, ${(0.75 - pulse * 0.45).toFixed(2)})`;
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.save();
        ctx.translate(gx, gy);
        if (clamped) {
          // Rim-clamping directional arrow pointing toward GPS waypoint
          const angle = Math.atan2(gp.ry, gp.rx);
          ctx.rotate(angle + Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(0, -7.2);
          ctx.lineTo(5.2, 5.2);
          ctx.lineTo(0, 2.2);
          ctx.lineTo(-5.2, 5.2);
          ctx.closePath();
          ctx.fillStyle = '#ff2e97';
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
        } else {
          // Pulsing hot-pink GPS diamond pin
          const s = 5.4 + pulse * 1.1;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(s, 0);
          ctx.lineTo(0, s);
          ctx.lineTo(-s, 0);
          ctx.closePath();
          ctx.fillStyle = '#ff2e97';
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
        }
        ctx.restore();
      }

      // VCPD Helicopter (rotating white/cyan heli icon, rim-clamped if outside radar range)
      if (
        helicopter &&
        helicopter.active !== false &&
        helicopter.alive !== false &&
        Number.isFinite(helicopter.x) &&
        Number.isFinite(helicopter.z)
      ) {
        const hp = project(helicopter.x, helicopter.z);
        const dist = Math.hypot(hp.rx, hp.ry);
        const maxR = RADIUS - 13;
        const clamped = dist > maxR;
        const hx = clamped ? RADIUS + (hp.rx / dist) * maxR : hp.x;
        const hy = clamped ? RADIUS + (hp.ry / dist) * maxR : hp.y;
        const heliYaw = Number.isFinite(helicopter.yaw) ? helicopter.yaw : 0;
        const headingRad = Math.PI - (heliYaw - camYaw);
        const rotorAngle = (now * 0.018) % (Math.PI * 2);
        drawHelicopterIcon(ctx, hx, hy, headingRad, rotorAngle, clamped);
      }

      // Inner red-blue Wanted heat rim glow inside the clipped radar
      if (wantedStars > 0) {
        const heatFreq = 0.0065 + Math.min(5, wantedStars) * 0.0014;
        const heatWave = Math.sin(now * heatFreq);
        const isRedPhase = heatWave >= 0;
        const heatAlpha = 0.14 + Math.abs(heatWave) * 0.22;
        ctx.beginPath();
        ctx.arc(RADIUS, RADIUS, RADIUS - 5, 0, Math.PI * 2);
        ctx.strokeStyle = isRedPhase
          ? `rgba(255, 30, 66, ${heatAlpha.toFixed(3)})`
          : `rgba(0, 162, 255, ${heatAlpha.toFixed(3)})`;
        ctx.lineWidth = 6;
        ctx.stroke();
      }

      // Center Player Arrow Chevron
      ctx.save();
      ctx.translate(RADIUS, RADIUS);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#ff2a85';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(6, 6);
      ctx.lineTo(0, 3);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.restore(); // End circular radar clip

      // Outer Rim: Pulsing Red-Blue Wanted Heat Ring when wantedStars > 0, else Neon Cyan
      if (wantedStars > 0) {
        const speedMult = 1 + Math.min(5, wantedStars) * 0.25;
        const sweep = (now * 0.0038 * speedMult) % (Math.PI * 2);
        const pulse = 0.55 + 0.45 * Math.sin(now * 0.012 * speedMult);

        // Pulsing crimson half-arc
        ctx.save();
        ctx.beginPath();
        ctx.arc(RADIUS, RADIUS, RADIUS - 2.2, sweep, sweep + Math.PI);
        ctx.strokeStyle = `rgba(255, 30, 66, ${(0.72 + pulse * 0.28).toFixed(3)})`;
        ctx.lineWidth = 3.4;
        ctx.shadowColor = '#ff1e42';
        ctx.shadowBlur = 7 * pulse;
        ctx.stroke();

        // Opposing electric police-blue half-arc
        ctx.beginPath();
        ctx.arc(RADIUS, RADIUS, RADIUS - 2.2, sweep + Math.PI, sweep + Math.PI * 2);
        ctx.strokeStyle = `rgba(0, 162, 255, ${(0.72 + (1 - pulse) * 0.28).toFixed(3)})`;
        ctx.lineWidth = 3.4;
        ctx.shadowColor = '#00a2ff';
        ctx.shadowBlur = 7 * (1 - pulse * 0.5);
        ctx.stroke();
        ctx.restore();
      } else {
        // Classic GTA Vice City thick black & metallic silver circular radar bezel
        ctx.beginPath();
        ctx.arc(RADIUS, RADIUS, RADIUS - 2.5, 0, Math.PI * 2);
        ctx.strokeStyle = '#0a0812';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(RADIUS, RADIUS, RADIUS - 2.5, 0, Math.PI * 2);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Rotating North ("N") indicator
      const northAngle = camYaw - Math.PI / 2;
      const nx = RADIUS + Math.cos(northAngle) * (RADIUS - 11);
      const ny = RADIUS + Math.sin(northAngle) * (RADIUS - 11);
      ctx.fillStyle = '#ff2a85';
      ctx.beginPath();
      ctx.arc(nx, ny, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 10px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N', nx, ny + 0.5);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const isWanted = (radarData?.wantedStars || 0) > 0;

  return (
    <div className="relative select-none pointer-events-none">
      <div
        className={`rounded-full p-1 bg-black/55 backdrop-blur-md transition-shadow duration-200 ${
          isWanted
            ? 'shadow-[0_0_22px_rgba(255,30,66,0.55),0_0_12px_rgba(0,162,255,0.45)]'
            : 'shadow-neon-cyan'
        }`}
      >
        <canvas
          ref={canvasRef}
          style={{ width: SIZE, height: SIZE }}
          className="block rounded-full"
        />
      </div>
      <div className="mt-1.5 flex items-center justify-center gap-2 text-[9px] font-mono text-cyan-200/80 bg-black/60 px-2.5 py-0.5 rounded-full border border-white/10">
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#ffb347]" /> Mission
        </span>
        {radarData?.customWaypoint && (
          <span className="inline-flex items-center gap-1 text-pink-200">
            <span className="w-2 h-2 rotate-45 bg-[#ff2e97]" /> GPS
          </span>
        )}
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#3b82f6]" /> VCPD
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="font-bold text-[#ffd166]">P</span> Spray
        </span>
      </div>
    </div>
  );
}
