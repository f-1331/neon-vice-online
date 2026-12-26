import React, { useEffect, useRef } from 'react';
import { BUILDINGS, PAY_N_SPRAY, ROADS } from '../config/worldData';

const SIZE = 176;
const RADIUS = SIZE / 2;
const SCALE = 0.72;

export default function Minimap({ radarData }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !radarData?.self) return;
    const ctx = canvas.getContext('2d');
    const { self, others = [], vehicles = [], police = [], mission } = radarData;

    ctx.clearRect(0, 0, SIZE, SIZE);

    ctx.save();
    ctx.beginPath();
    ctx.arc(RADIUS, RADIUS, RADIUS - 3, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#150d29';
    ctx.fillRect(0, 0, SIZE, SIZE);

    ctx.save();
    ctx.translate(RADIUS, RADIUS);
    ctx.rotate(self.camYaw);
    ctx.scale(SCALE, SCALE);
    ctx.translate(-self.x, -self.z);

    // Beach, Ocean & Bay
    ctx.fillStyle = '#c9a66b';
    ctx.fillRect(62, -260, 48, 520);
    ctx.fillStyle = '#07426b';
    ctx.fillRect(108, -260, 220, 520);
    ctx.fillStyle = '#0e1b44';
    ctx.fillRect(-340, -260, 195, 520);

    // Roads
    ctx.fillStyle = '#33284f';
    for (const r of ROADS.vertical) {
      ctx.fillRect(r.x - r.width / 2, r.minZ, r.width, r.maxZ - r.minZ);
    }
    for (const r of ROADS.horizontal) {
      ctx.fillRect(r.minX, r.z - r.width / 2, r.maxX - r.minX, r.width);
    }

    // Buildings
    ctx.fillStyle = 'rgba(255, 112, 184, 0.34)';
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.42)';
    ctx.lineWidth = 1.2;
    for (const b of BUILDINGS) {
      ctx.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d);
      ctx.strokeRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d);
    }

    // Pay 'n' Spray Marker (Cyan "P")
    ctx.fillStyle = '#00f0ff';
    ctx.beginPath();
    ctx.arc(PAY_N_SPRAY.x, PAY_N_SPRAY.z, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Vehicles
    for (const v of vehicles) {
      ctx.fillStyle = v.occupied ? '#ffb347' : '#38bdf8';
      ctx.strokeStyle = '#090616';
      ctx.lineWidth = 1.1;
      ctx.fillRect(v.x - 3.0, v.z - 3.0, 6.0, 6.0);
      ctx.strokeRect(v.x - 3.0, v.z - 3.0, 6.0, 6.0);
    }

    // VCPD Police Units (flashing Red/Blue when chasing!)
    const policeBlink = Math.floor(Date.now() / 220) % 2 === 0;
    for (const cop of police) {
      ctx.beginPath();
      ctx.arc(cop.x, cop.z, 4.8, 0, Math.PI * 2);
      ctx.fillStyle = cop.sirenOn ? (policeBlink ? '#ff1e42' : '#00a2ff') : '#3b82f6';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }

    // Other Players
    for (const p of others) {
      ctx.beginPath();
      ctx.arc(p.x, p.z, 4.4, 0, Math.PI * 2);
      ctx.fillStyle = p.isHost ? '#ffb347' : p.color || '#00f0ff';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }

    // Golden Story Mission Waypoint
    if (mission?.waypoint) {
      const wp = mission.waypoint;
      ctx.beginPath();
      ctx.arc(wp.x, wp.z, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffb347';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ff2a85';
      ctx.stroke();
    }

    ctx.restore();

    // Radar range rings
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(RADIUS, RADIUS, RADIUS * 0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(RADIUS, RADIUS, RADIUS * 0.8, 0, Math.PI * 2);
    ctx.stroke();

    // Center Player Arrow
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

    ctx.restore();

    // Outer Neon Rim
    ctx.beginPath();
    ctx.arc(RADIUS, RADIUS, RADIUS - 2, 0, Math.PI * 2);
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Rotating North ("N") indicator
    const northAngle = self.camYaw - Math.PI / 2;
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
  }, [radarData]);

  return (
    <div className="relative select-none pointer-events-none">
      <div className="rounded-full p-1 bg-black/55 shadow-neon-cyan backdrop-blur-md">
        <canvas ref={canvasRef} width={SIZE} height={SIZE} className="block rounded-full" />
      </div>
      <div className="mt-1.5 flex items-center justify-center gap-2 text-[9px] font-mono text-cyan-200/80 bg-black/55 px-2.5 py-0.5 rounded-full border border-white/10">
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#ffb347]" /> Mission
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#3b82f6]" /> VCPD
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 bg-[#38bdf8]" /> Cars
        </span>
      </div>
    </div>
  );
}
