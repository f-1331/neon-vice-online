import React, { useEffect, useRef, useState } from 'react';
import { Compass, Crosshair, MapPin, Navigation, Trash2, X } from 'lucide-react';
import { BUILDINGS, PAY_N_SPRAY, ROADS } from '../config/worldData';
import { HIDDEN_PACKAGES, STUNT_RAMPS } from '../config/sideActivities';

// Map world projection bounds (covers West Bay Marina & Lighthouse -> Atlantic Ocean Pier!)
const MAP_MIN_X = -175;
const MAP_MAX_X = 160;
const MAP_MIN_Z = -155;
const MAP_MAX_Z = 155;
const CANVAS_W = 860;
const CANVAS_H = 620;

const QUICK_LANDMARKS = [
  { id: 'ocean-view', label: 'Ocean View Hotel', x: 30, z: -10, color: '#ff5fa2' },
  { id: 'malibu', label: 'Malibu Club', x: -31, z: -70, color: '#c084fc' },
  { id: 'pay-n-spray', label: "Pay 'n' Spray Garage", x: -36, z: 4, color: '#ffd84d' },
  { id: 'pier', label: 'Ocean Beach Yacht Pier', x: 102, z: -18, color: '#00f0ff' },
  { id: 'vcpd', label: 'VCPD Police HQ', x: -30, z: -124, color: '#3b82f6' },
  { id: 'downtown', label: 'Downtown Miami Bank', x: -86, z: -10, color: '#52e685' },
  { id: 'lighthouse', label: 'West Bay Lighthouse', x: -140, z: -108, color: '#ffb347' },
];

function worldToCanvas(wx, wz) {
  const nx = (wx - MAP_MIN_X) / (MAP_MAX_X - MAP_MIN_X);
  const nz = (wz - MAP_MIN_Z) / (MAP_MAX_Z - MAP_MIN_Z);
  return { x: nx * CANVAS_W, y: nz * CANVAS_H };
}

function canvasToWorld(cx, cy) {
  const wx = MAP_MIN_X + (cx / CANVAS_W) * (MAP_MAX_X - MAP_MIN_X);
  const wz = MAP_MIN_Z + (cy / CANVAS_H) * (MAP_MAX_Z - MAP_MIN_Z);
  return {
    x: Math.max(-142, Math.min(104, Math.round(wx))),
    z: Math.max(-142, Math.min(142, Math.round(wz))),
  };
}

export default function MapModal({
  radarData,
  customWaypoint,
  onSetWaypoint,
  onTeleportLandmark,
  onClose,
}) {
  const canvasRef = useRef(null);
  const [hoverWorld, setHoverWorld] = useState(null);
  const [showCollectibles, setShowCollectibles] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = CANVAS_W * dpr;
    canvas.height = CANVAS_H * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Caribbean Turquoise Atlantic Ocean & Deep West Bay backdrop
    const waterGrad = ctx.createLinearGradient(0, 0, CANVAS_W, 0);
    waterGrad.addColorStop(0.0, '#0e4c78');
    waterGrad.addColorStop(0.14, '#136b99');
    waterGrad.addColorStop(0.82, '#16a3be');
    waterGrad.addColorStop(1.0, '#0c6794');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Subtle nautical grid lines across ocean
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < CANVAS_W; gx += 40) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, CANVAS_H);
      ctx.stroke();
    }
    for (let gy = 0; gy < CANVAS_H; gy += 40) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(CANVAS_W, gy);
      ctx.stroke();
    }

    // 2. Main Vice City Island Landmass, Lummus Park Grass, Golden Beach & Pier
    const rectWorld = (x0, z0, x1, z1, fill) => {
      const a = worldToCanvas(x0, z0);
      const b = worldToCanvas(x1, z1);
      ctx.fillStyle = fill;
      ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    };

    // City Island Concrete Base
    rectWorld(-146, -148, 56, 148, '#c5b8a5');
    // Lush Green Lummus Park Strip
    rectWorld(56, -148, 63, 148, '#53a646');
    // Golden Vice Beach Sand
    rectWorld(63, -148, 108, 148, '#ebd09a');
    // Ocean Beach Wooden Pier extending east into Atlantic
    rectWorld(105, -22, 148, -14, '#9c714e');
    // West Bay Marina Docks
    rectWorld(-164, -120, -146, -110, '#8b6242');
    rectWorld(-162, -62, -146, -54, '#8b6242');

    // 3. Roads & Avenues
    ctx.fillStyle = '#3b3e47';
    for (const r of ROADS.vertical) {
      rectWorld(r.x - r.width / 2, r.minZ, r.x + r.width / 2, r.maxZ, '#3b3e47');
    }
    for (const r of ROADS.horizontal) {
      rectWorld(r.minX, r.z - r.width / 2, r.maxX, r.z + r.width / 2, '#3b3e47');
    }

    // Subtle yellow centerlines on avenues
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 1.2;
    for (const r of ROADS.vertical) {
      const p1 = worldToCanvas(r.x, r.minZ);
      const p2 = worldToCanvas(r.x, r.maxZ);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }

    // 4. Art Deco Buildings & Landmark Footprints
    for (const b of BUILDINGS) {
      const a = worldToCanvas(b.x - b.w / 2, b.z - b.d / 2);
      const c = worldToCanvas(b.x + b.w / 2, b.z + b.d / 2);
      const w = c.x - a.x;
      const h = c.y - a.y;
      ctx.fillStyle = b.deco === 'skyscraper' ? '#64748b' : '#efe3d2';
      ctx.fillRect(a.x, a.y, w, h);
      ctx.strokeStyle = '#1e1b2e';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(a.x, a.y, w, h);

      if (b.sign) {
        ctx.fillStyle = '#150d26';
        ctx.font = '700 8.5px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.sign, a.x + w / 2, a.y + h / 2);
      }
    }

    // 5. Classic Cursive District Watermarks (GTA Vice City Map Style!)
    const districts = [
      { label: 'VICE BEACH', x: 85, z: -72 },
      { label: 'OCEAN BEACH', x: 40, z: 122 },
      { label: 'WASHINGTON BEACH', x: -20, z: 122 },
      { label: 'DOWNTOWN', x: -107, z: -140 },
      { label: 'WEST BAY', x: -162, z: 40 },
    ];
    ctx.save();
    ctx.font = '900 12px Orbitron, sans-serif';
    ctx.textAlign = 'center';
    for (const d of districts) {
      const pt = worldToCanvas(d.x, d.z);
      ctx.fillStyle = 'rgba(9, 6, 22, 0.75)';
      ctx.fillText(d.label, pt.x + 1, pt.y + 1);
      ctx.fillStyle = '#ffe6f2';
      ctx.fillText(d.label, pt.x, pt.y);
    }
    ctx.restore();

    // 6. Optional Stunt Ramps & Hidden Packages overlay
    if (showCollectibles) {
      for (const r of STUNT_RAMPS) {
        const pt = worldToCanvas(r.x, r.z);
        ctx.fillStyle = '#00f0ff';
        ctx.strokeStyle = '#090616';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y - 5);
        ctx.lineTo(pt.x + 5, pt.y + 4);
        ctx.lineTo(pt.x - 5, pt.y + 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      for (const pkg of HIDDEN_PACKAGES) {
        const pt = worldToCanvas(pkg.x, pkg.z);
        ctx.fillStyle = '#ff5fa2';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 7. Pay 'n' Spray Marker ("P")
    const pns = worldToCanvas(PAY_N_SPRAY.x, PAY_N_SPRAY.z);
    ctx.beginPath();
    ctx.arc(pns.x, pns.y, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#090616';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffd84d';
    ctx.stroke();
    ctx.fillStyle = '#00f0ff';
    ctx.font = '900 11px Orbitron, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', pns.x, pns.y + 0.5);

    // 8. Vehicles, Police, Helicopter & Other Players
    for (const v of radarData?.vehicles || []) {
      const pt = worldToCanvas(v.x, v.z);
      ctx.fillStyle = v.occupied ? '#ffb347' : '#38bdf8';
      ctx.fillRect(pt.x - 3, pt.y - 3, 6, 6);
      ctx.strokeStyle = '#090616';
      ctx.lineWidth = 1;
      ctx.strokeRect(pt.x - 3, pt.y - 3, 6, 6);
    }

    for (const cop of radarData?.police || []) {
      const pt = worldToCanvas(cop.x, cop.z);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = cop.sirenOn ? '#ff1e42' : '#2563eb';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    if (radarData?.helicopter) {
      const hp = worldToCanvas(radarData.helicopter.x, radarData.helicopter.z);
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 240, 255, 0.25)';
      ctx.fill();
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 9px Orbitron, sans-serif';
      ctx.fillText('H', hp.x, hp.y + 0.5);
    }

    for (const p of radarData?.others || []) {
      const pt = worldToCanvas(p.x, p.z);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = p.isHost ? '#ffb347' : p.color || '#00f0ff';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // 9. Active Story Mission Marker (Big Gold Circle + "M")
    if (radarData?.mission?.waypoint) {
      const wp = worldToCanvas(radarData.mission.waypoint.x, radarData.mission.waypoint.z);
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, 14, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 216, 77, 0.28)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd84d';
      ctx.fill();
      ctx.strokeStyle = '#ff2a85';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#090616';
      ctx.font = '900 10px Orbitron, sans-serif';
      ctx.fillText('★', wp.x, wp.y + 0.5);
    }

    // 10. Custom GPS Waypoint Pin
    if (customWaypoint) {
      const gp = worldToCanvas(customWaypoint.x, customWaypoint.z);
      ctx.beginPath();
      ctx.arc(gp.x, gp.y, 13, 0, Math.PI * 2);
      ctx.strokeStyle = '#ff2a85';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(gp.x, gp.y, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ff2a85';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // 11. Local Player Arrow
    if (radarData?.self) {
      const me = worldToCanvas(radarData.self.x, radarData.self.z);
      ctx.save();
      ctx.translate(me.x, me.y);
      ctx.rotate(-(radarData.self.camYaw || 0));
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#ff2a85';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(7.5, 7.5);
      ctx.lineTo(0, 3.5);
      ctx.lineTo(-7.5, 7.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }, [radarData, customWaypoint, showCollectibles]);

  const handleCanvasClick = (e) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const cy = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
    const pt = canvasToWorld(cx, cy);
    onSetWaypoint?.({ x: pt.x, z: pt.z, label: `GPS (${pt.x}, ${pt.z})` });
  };

  const handleCanvasMove = (e) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const cy = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
    setHoverWorld(canvasToWorld(cx, cy));
  };

  return (
    <div
      className="fixed inset-0 z-50 backdrop-blur-md flex items-center justify-center p-3 pointer-events-auto"
      style={{ backgroundColor: 'rgba(5, 3, 14, 0.84)' }}
    >
      <div
        className="w-full max-w-6xl rounded-2xl border-2 border-[#ff5fa2]/75 shadow-2xl overflow-hidden flex flex-col max-h-[94vh]"
        style={{ backgroundColor: 'rgba(13, 8, 28, 0.97)' }}
      >
        {/* Header */}
        <div
          className="px-5 py-3 border-b border-white/15 flex flex-wrap items-center justify-between gap-3"
          style={{ background: 'linear-gradient(90deg, rgba(255,42,133,0.28) 0%, rgba(22,12,46,0.98) 55%, rgba(0,240,255,0.18) 100%)' }}
        >
          <div className="flex items-center gap-3">
            <Compass className="w-6 h-6 text-[#ffd84d] shrink-0" />
            <div>
              <h2 className="font-script text-2xl sm:text-3xl text-[#ff5fa2] vc-outline leading-snug">
                Vice City — Interactive Map
              </h2>
              <p className="text-[11px] text-cyan-200/85 mt-0.5">
                Click anywhere on the map to set a pink 3D GPS beacon &bull; Press{' '}
                <span className="font-mono text-[#ffd84d]">M</span> or{' '}
                <span className="font-mono text-[#ffd84d]">ESC</span> to close
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCollectibles((s) => !s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                showCollectibles
                  ? 'bg-[#ff2a85]/25 border-[#ff5fa2] text-pink-200'
                  : 'bg-black/40 border-white/15 text-white/60'
              }`}
            >
              {showCollectibles ? 'Hide Ramps & Pkgs' : 'Show Ramps & Pkgs'}
            </button>
            {customWaypoint && (
              <button
                type="button"
                onClick={() => onSetWaypoint?.(null)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-200 text-xs font-semibold transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear GPS
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-white/10 hover:bg-[#ff2a85]/35 text-white transition"
              aria-label="Close Map"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-3.5 grid grid-cols-1 lg:grid-cols-12 gap-3.5 overflow-y-auto">
          {/* Interactive Map Canvas */}
          <div className="lg:col-span-9 flex flex-col gap-2">
            <div className="relative rounded-xl overflow-hidden border-2 border-[#00f0ff]/50 bg-[#0d4d78] shadow-xl flex items-center justify-center">
              <canvas
                ref={canvasRef}
                onClick={handleCanvasClick}
                onMouseMove={handleCanvasMove}
                onMouseLeave={() => setHoverWorld(null)}
                style={{ width: '100%', maxHeight: '64vh', objectFit: 'contain', display: 'block' }}
                className="cursor-crosshair"
              />
              {hoverWorld && (
                <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-[#090616]/90 border border-white/20 text-[11px] font-mono text-cyan-200 pointer-events-none">
                  Cursor: X {hoverWorld.x} &bull; Z {hoverWorld.z} (Click to set GPS)
                </div>
              )}
              <div className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-[#ff2a85] border-2 border-white flex items-center justify-center font-display font-black text-xs text-white shadow">
                N
              </div>
            </div>

            {/* Map Legend */}
            <div className="flex flex-wrap items-center gap-3 px-3 py-2 rounded-xl bg-black/45 border border-white/10 text-[11px] text-white/80">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-white border border-[#ff2a85]" /> You
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#ffd84d] border border-[#ff2a85]" /> Story Mission
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#ff2a85] border border-white" /> Custom GPS
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="font-mono font-bold text-[#ffd84d]">P</span> Pay 'n' Spray
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#38bdf8]" /> Cars
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#2563eb]" /> VCPD
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#00f0ff] rotate-45" /> Stunt Ramps (8)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#ff5fa2]" /> Hidden Packages ({radarData?.packages?.collected || 0}/20)
              </span>
            </div>
          </div>

          {/* Right Sidebar: Vice City Landmarks & GPS */}
          <div className="lg:col-span-3 flex flex-col gap-2.5">
            <div className="rounded-xl bg-black/45 border border-white/10 p-3">
              <div className="text-[11px] font-display uppercase tracking-wider text-[#ffd84d] mb-2 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                Vice City Landmarks
              </div>
              <div className="space-y-1.5">
                {QUICK_LANDMARKS.map((lm) => (
                  <div
                    key={lm.id}
                    className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs transition"
                  >
                    <button
                      type="button"
                      onClick={() => onSetWaypoint?.({ x: lm.x, z: lm.z, label: lm.label })}
                      className="flex items-center gap-2 text-left min-w-0 flex-1"
                      title="Set GPS route to this landmark"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: lm.color }}
                      />
                      <span className="truncate text-white/90 font-medium">{lm.label}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSetWaypoint?.({ x: lm.x, z: lm.z, label: lm.label });
                        onClose?.();
                      }}
                      className="p-1 rounded bg-[#00f0ff]/15 hover:bg-[#00f0ff]/30 text-[#00f0ff] shrink-0"
                      title="Track GPS & close map"
                    >
                      <Navigation className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {radarData?.mission && (
              <div className="rounded-xl bg-[#ffd84d]/10 border border-[#ffd84d]/50 p-3 text-xs space-y-1">
                <div className="font-display font-bold uppercase text-[10px] text-[#ffd84d]">
                  Active Story Objective
                </div>
                <div className="font-bold text-white">
                  Ch.{radarData.mission.number}: {radarData.mission.title}
                </div>
                <div className="text-white/80">{radarData.mission.objective}</div>
                <div className="font-mono text-[11px] text-[#00f0ff]">
                  Distance: {radarData.mission.distMeters}m
                </div>
              </div>
            )}

            {customWaypoint && (
              <div className="rounded-xl bg-[#ff2a85]/15 border border-[#ff5fa2]/60 p-3 text-xs space-y-2">
                <div className="flex items-center gap-1.5 font-display font-bold uppercase text-[10px] text-[#ff70b8]">
                  <Crosshair className="w-3.5 h-3.5" />
                  Active GPS Waypoint
                </div>
                <div className="text-white font-semibold">{customWaypoint.label}</div>
                <div className="font-mono text-[11px] text-cyan-200">
                  X {customWaypoint.x} &bull; Z {customWaypoint.z}
                </div>
                {onTeleportLandmark && (
                  <button
                    type="button"
                    onClick={() => {
                      onTeleportLandmark(customWaypoint);
                      onClose?.();
                    }}
                    className="w-full py-1.5 rounded-lg bg-[#ff2a85] hover:bg-[#ff4294] text-white font-display font-bold text-[11px] uppercase tracking-wider transition"
                  >
                    Fast Travel Here
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
