import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Crosshair,
  Crown,
  FastForward,
  Heart,
  Link2,
  Lock,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Moon,
  MoreHorizontal,
  Radio,
  Send,
  Shield,
  ShoppingBag,
  Skull,
  Star,
  Sun,
  Sunset,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import Minimap from './Minimap';
import FirstSteps from './FirstSteps';
import { freshFeed } from './hudFeed';
import { CharacterPortrait } from './StoryModal';
import { CAR_DEALERSHIPS, GAS_STATIONS, getDistrictAt } from '../config/worldData';
import { isBoatModel } from '../config/vehicleSpecs';
import { CASINO_LOCATIONS } from '../config/economy';

const RADAR_SIZE = 176;
const RADAR_RADIUS = RADAR_SIZE / 2;
const RADAR_SCALE_FOOT = 0.68;
const RADAR_SCALE_FAST = 0.44;
const RADAR_MAX_KMH = 160;

function MinimapRadarOverlay({ radarData }) {
  const canvasRef = useRef(null);
  const dataRef = useRef(radarData);
  const scaleRef = useRef(RADAR_SCALE_FOOT);

  dataRef.current = radarData;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(RADAR_SIZE * dpr);
    canvas.height = Math.round(RADAR_SIZE * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;
    let lastTime = performance.now();

    const drawOverlay = (now) => {
      rafId = requestAnimationFrame(drawOverlay);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const data = dataRef.current;
      if (!data?.self) return;

      const { self, driving, submergedVehicles = [] } = data;

      const kmh = driving?.kmh || 0;
      const speedNorm = driving ? Math.min(1, Math.max(0, kmh / RADAR_MAX_KMH)) : 0;
      const targetScale = RADAR_SCALE_FOOT - speedNorm * (RADAR_SCALE_FOOT - RADAR_SCALE_FAST);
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
        return { x: RADAR_RADIUS + rx, y: RADAR_RADIUS + ry, rx, ry };
      };

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, RADAR_SIZE, RADAR_SIZE);

      ctx.save();
      ctx.beginPath();
      ctx.arc(RADAR_RADIUS, RADAR_RADIUS, RADAR_RADIUS - 5, 0, Math.PI * 2);
      ctx.clip();

      // 1. Subtle topographic green/amber contour rings for Mt. Solmar Highlands when near northern highland sector
      if (self.z < -520 || Math.hypot(self.x + 450, self.z + 1070) < 460) {
        ctx.save();
        ctx.translate(RADAR_RADIUS, RADAR_RADIUS);
        ctx.rotate(camYaw);
        ctx.scale(scale, scale);
        ctx.translate(-self.x, -self.z);

        const contours = [
          { x: -450, z: -1080, rx: 220, rz: 262, stroke: 'rgba(52, 211, 153, 0.42)', fill: 'rgba(45, 138, 86, 0.16)' },
          { x: -450, z: -1105, rx: 175, rz: 205, stroke: 'rgba(110, 231, 183, 0.42)', fill: null },
          { x: -450, z: -1125, rx: 132, rz: 148, stroke: 'rgba(245, 158, 11, 0.52)', fill: 'rgba(200, 107, 86, 0.14)' },
          { x: -450, z: -1140, rx: 80, rz: 82, stroke: 'rgba(251, 191, 36, 0.62)', fill: null },
          { x: -450, z: -1140, rx: 43, rz: 43, stroke: 'rgba(0, 240, 255, 0.72)', fill: 'rgba(43, 36, 59, 0.35)' },
        ];
        for (let i = 0; i < contours.length; i++) {
          const c = contours[i];
          ctx.beginPath();
          ctx.ellipse(c.x, c.z, c.rx, c.rz, 0, 0, Math.PI * 2);
          if (c.fill) {
            ctx.fillStyle = c.fill;
            ctx.fill();
          }
          ctx.strokeStyle = c.stroke;
          ctx.lineWidth = 1.4 / scale;
          ctx.stroke();
        }

        // Turquoise Crystal Waterfall indicator at (-275, -1060)
        ctx.beginPath();
        ctx.arc(-275, -1060, 7, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(34, 211, 238, 0.65)';
        ctx.fill();
        ctx.restore();
      }

      // 2. Gleaming golden casino dots (#ffd84d with pink border) for CASINO_LOCATIONS
      for (let i = 0; i < CASINO_LOCATIONS.length; i++) {
        const casino = CASINO_LOCATIONS[i];
        const cp = project(casino.x, casino.z);
        const dist = Math.hypot(cp.rx, cp.ry);
        if (dist <= RADAR_RADIUS - 8 && dist > 6) {
          ctx.save();
          ctx.translate(cp.x, cp.y);
          ctx.beginPath();
          ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 216, 77, 0.24)';
          ctx.fill();

          ctx.beginPath();
          ctx.arc(0, 0, 4.6, 0, Math.PI * 2);
          ctx.fillStyle = '#ffd84d';
          ctx.fill();
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = '#ff2a85';
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(0, 0, 1.4, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.restore();
        }
      }

      // 2b. 10 Solmar Petrol & Metan-Gaz Stations (emerald dots) + 2 Car Dealerships (cyan diamonds)
      for (let i = 0; i < GAS_STATIONS.length; i++) {
        const gs = GAS_STATIONS[i];
        const gp = project(gs.x, gs.z);
        const dist = Math.hypot(gp.rx, gp.ry);
        if (dist <= RADAR_RADIUS - 8 && dist > 6) {
          ctx.save();
          ctx.translate(gp.x, gp.y);
          ctx.beginPath();
          ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
          ctx.fillStyle = '#10b981';
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = '#fde047';
          ctx.stroke();
          ctx.restore();
        }
      }
      for (let i = 0; i < CAR_DEALERSHIPS.length; i++) {
        const dl = CAR_DEALERSHIPS[i];
        const dp = project(dl.x, dl.z);
        const dist = Math.hypot(dp.rx, dp.ry);
        if (dist <= RADAR_RADIUS - 8 && dist > 6) {
          ctx.save();
          ctx.translate(dp.x, dp.y);
          ctx.beginPath();
          ctx.rect(-4.2, -4.2, 8.4, 8.4);
          ctx.fillStyle = '#06b6d4';
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
          ctx.restore();
        }
      }

      // 3. Pulsing cyan dots for submerged vehicles (sunken cars/bikes)
      if (submergedVehicles.length > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.0085);
        for (let i = 0; i < submergedVehicles.length; i++) {
          const sv = submergedVehicles[i];
          if (!Number.isFinite(sv.x) || !Number.isFinite(sv.z)) continue;
          const sp = project(sv.x, sv.z);
          const dist = Math.hypot(sp.rx, sp.ry);
          const maxR = RADAR_RADIUS - 13;
          const clamped = dist > maxR;
          const sx = clamped ? RADAR_RADIUS + (sp.rx / dist) * maxR : sp.x;
          const sy = clamped ? RADAR_RADIUS + (sp.ry / dist) * maxR : sp.y;

          ctx.save();
          ctx.translate(sx, sy);
          ctx.beginPath();
          ctx.arc(0, 0, 5.4 + pulse * 3.6, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(0, 240, 255, ${(0.85 - pulse * 0.5).toFixed(2)})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(0, 0, clamped ? 3.8 : 4.4, 0, Math.PI * 2);
          ctx.fillStyle = '#00f0ff';
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = '#062030';
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.restore();
    };

    rafId = requestAnimationFrame(drawOverlay);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: RADAR_SIZE, height: RADAR_SIZE, top: 4, left: 4 }}
      className="pointer-events-none absolute rounded-full"
    />
  );
}

const WEAPON_SLOTS = [
  { id: 'fists', key: '1', label: 'Fists' },
  { id: 'pistol', key: '2', label: '.45' },
  { id: 'smg', key: '3', label: 'SMG' },
  { id: 'shotgun', key: '4', label: 'Shotgun' },
  { id: 'rpg', key: '5', label: 'RPG' },
  { id: 'sniper', key: '6', label: 'Sniper' },
];

function getOrdinalSuffix(n) {
  const num = Math.abs(Math.floor(Number(n) || 1));
  const mod100 = num % 100;
  if (mod100 >= 11 && mod100 <= 13) return 'th';
  if (num % 10 === 1) return 'st';
  if (num % 10 === 2) return 'nd';
  if (num % 10 === 3) return 'rd';
  return 'th';
}

function ViceWeaponIcon({ weaponId }) {
  if (weaponId === 'pistol') {
    return (
      <svg viewBox="0 0 64 64" className="w-14 h-14 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
        <path
          d="M12 22 H52 V31 H36 L34 36 H27 L24 49 H15 L19 32 H12 Z"
          fill="#f8fafc"
          stroke="#090612"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <rect x="16" y="25" width="32" height="3" fill="#ff70b8" />
      </svg>
    );
  }
  if (weaponId === 'smg') {
    return (
      <svg viewBox="0 0 64 64" className="w-14 h-14 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
        <path
          d="M8 22 H44 V26 H57 V31 H44 V35 H35 L33 52 H26 L28 35 H21 L18 46 H11 L15 34 H8 Z"
          fill="#f8fafc"
          stroke="#090612"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <rect x="14" y="25" width="26" height="3.5" fill="#00f0ff" />
      </svg>
    );
  }
  if (weaponId === 'shotgun') {
    return (
      <svg viewBox="0 0 64 64" className="w-14 h-14 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
        {/* Long Chrome Barrel + Under-barrel Magazine Tube */}
        <path
          d="M22 23 H59 V28 H57 V31 H27 L22 35 L10 43 L6 37 L18 27 H22 Z"
          fill="#e2e8f0"
          stroke="#090612"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Chrome Top Shine */}
        <rect x="24" y="24.5" width="33" height="2" fill="#ffffff" />
        {/* Pump-Action Forend Grip */}
        <rect
          x="33"
          y="29"
          width="15"
          height="5.5"
          rx="1.5"
          fill="#334155"
          stroke="#090612"
          strokeWidth="1.8"
        />
        <line x1="36.5" y1="30" x2="36.5" y2="33.5" stroke="#94a3b8" strokeWidth="1.2" />
        <line x1="40.5" y1="30" x2="40.5" y2="33.5" stroke="#94a3b8" strokeWidth="1.2" />
        <line x1="44.5" y1="30" x2="44.5" y2="33.5" stroke="#94a3b8" strokeWidth="1.2" />
        {/* Receiver Accent & Classic Stock */}
        <path d="M18 28 L8 37 L11 41 L22 33 Z" fill="#b45309" stroke="#090612" strokeWidth="1.6" />
        <rect x="23" y="27.5" width="8" height="3" fill="#ffd84d" />
      </svg>
    );
  }
  if (weaponId === 'rpg') {
    return (
      <svg viewBox="0 0 64 64" className="w-14 h-14 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
        {/* Rear Exhaust Bell & Launcher Tube */}
        <polygon points="5,25 12,28 12,35 5,38" fill="#475569" stroke="#090612" strokeWidth="2" strokeLinejoin="round" />
        <rect x="11" y="28" width="32" height="7" rx="1.2" fill="#4d7c0f" stroke="#090612" strokeWidth="2.2" />
        {/* Mid-Tube Heat Shield & Iron Sight */}
        <rect x="20" y="27" width="12" height="9" rx="1.5" fill="#78350f" stroke="#090612" strokeWidth="1.8" />
        <rect x="37" y="23.5" width="2.5" height="4.5" fill="#e2e8f0" stroke="#090612" strokeWidth="1.2" />
        {/* Twin Pistol Grips */}
        <path d="M22 35 L19 46 H24 L26 35 Z" fill="#1e293b" stroke="#090612" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M33 35 L31 44 H35 L37 35 Z" fill="#1e293b" stroke="#090612" strokeWidth="1.8" strokeLinejoin="round" />
        {/* Iconic Conical Rocket Warhead */}
        <path
          d="M43 28.5 L50 24.5 L60 31.5 L50 38.5 L43 34.5 Z"
          fill="#ff5fa2"
          stroke="#090612"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <polygon points="54,27.3 60,31.5 54,35.7" fill="#ffd84d" />
      </svg>
    );
  }
  if (weaponId === 'sniper') {
    return (
      <svg viewBox="0 0 64 64" className="w-14 h-14 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
        {/* Long Precision sniper barrel + muzzle brake */}
        <rect x="28" y="27" width="31" height="4" rx="1" fill="#e2e8f0" stroke="#090612" strokeWidth="1.8" />
        <rect x="56" y="26" width="5" height="6" rx="1" fill="#94a3b8" stroke="#090612" strokeWidth="1.5" />
        {/* 6x Optical Scope + Glowing Neon Cyan Lens */}
        <rect x="20" y="18.5" width="22" height="5.5" rx="2" fill="#1e293b" stroke="#090612" strokeWidth="1.8" />
        <rect x="40" y="18.5" width="3.5" height="5.5" rx="1" fill="#00f0ff" />
        <rect x="25" y="24" width="2.5" height="3" fill="#64748b" />
        <rect x="35" y="24" width="2.5" height="3" fill="#64748b" />
        {/* Receiver, Stock, Cheek Rest & Magazine */}
        <path
          d="M6 27 H36 V34 H26 L23 44 H17 L20 34 H14 L8 39 L5 36 Z"
          fill="#334155"
          stroke="#090612"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <rect x="30" y="34" width="5" height="10" rx="1" fill="#0f172a" stroke="#090612" strokeWidth="1.6" />
        <rect x="10" y="25.5" width="9" height="3" rx="1" fill="#ff5fa2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" className="w-12 h-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
      <rect x="17" y="24" width="30" height="22" rx="7" fill="#f5c6a5" stroke="#090612" strokeWidth="2.6" />
      <rect x="19" y="18" width="6" height="10" rx="2.5" fill="#f5c6a5" stroke="#090612" strokeWidth="2" />
      <rect x="26" y="16" width="6" height="12" rx="2.5" fill="#f5c6a5" stroke="#090612" strokeWidth="2" />
      <rect x="33" y="17" width="6" height="11" rx="2.5" fill="#f5c6a5" stroke="#090612" strokeWidth="2" />
      <rect x="40" y="19" width="6" height="10" rx="2.5" fill="#f5c6a5" stroke="#090612" strokeWidth="2" />
    </svg>
  );
}

// One labelled gauge line of the car panel
function Gauge({ label, value, pct, color, alarm }) {
  return (
    <div className={`flex items-center gap-2 ${alarm ? 'animate-pulse text-rose-400' : 'text-white/80'}`}>
      <span className="w-12 shrink-0 truncate uppercase">{label}</span>
      <div className="hud-bar flex-1">
        <div className="h-full" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: color }} />
      </div>
      <span className="w-11 shrink-0 text-right font-mono tabular-nums">{value}</span>
    </div>
  );
}

// The car's own panel: speed, boost, fuel, damage and the keys that matter in this vehicle
function Speedometer({ driving, speedPct, altitudeMeters, showKeys }) {
  const fuel = Number.isFinite(driving.fuel) ? driving.fuel : 100;
  const heat = driving.heliHeat || 0;
  const hp = driving.hp;
  const maxHp = driving.maxHp || 100;
  const passenger = driving.seatRole === 'passenger';
  const state = driving.model === 'maverick'
    ? `ALT ${altitudeMeters}m`
    : driving.nitroActive
      ? 'NITRO'
      : driving.drifting
        ? 'DRIFT'
        : driving.reverse
          ? 'REV'
          : null;
  const warning = hp > 0 && hp <= 18
    ? '🔥 Engine on fire: bail out (F)'
    : driving.planeStall
      ? '⚠ Stall: hold W and dive'
      : driving.heliOverheated
        ? '🔥 Rotor overheat: descend to cool'
        : driving.flatTires
          ? '⚠ Flat tyres'
          : null;

  return (
    <div className="hud-panel w-60 space-y-1.5 border-l-4 border-l-[#ff2a85] p-3 text-xs text-white">
      <div className="flex items-center justify-between gap-2">
        <span className="hud-title truncate text-[#00f0ff]">{driving.name}</span>
        {state && <span className="shrink-0 font-bold text-[#ff70b8]">{state}</span>}
      </div>

      <div className="flex items-baseline gap-2">
        <span className="font-display text-3xl font-black tabular-nums">{driving.kmh}</span>
        <span className="text-white/60">km/h</span>
      </div>
      <div className="hud-bar">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#00f0ff] via-[#ffb347] to-[#ff2a85] transition-all duration-75"
          style={{ width: `${speedPct}%` }}
        />
      </div>

      <Gauge label="Nitro" value={`${driving.nitroPct}%`} pct={driving.nitroPct} color="#00f0ff" />
      <Gauge
        label="Fuel"
        value={fuel <= 0 ? 'Empty' : `${fuel}%`}
        pct={fuel}
        color={fuel <= 15 ? '#f43f5e' : fuel <= 35 ? '#fbbf24' : '#34d399'}
        alarm={fuel <= 15}
      />
      {typeof hp === 'number' && hp < maxHp && (
        <Gauge label="Body" value={hp} pct={(hp / maxHp) * 100} color={hp > 35 ? '#34d399' : '#f43f5e'} alarm={hp <= 35} />
      )}
      {driving.model === 'maverick' && (
        <>
          <Gauge
            label="Heat"
            value={`${heat}%`}
            pct={heat}
            color={heat >= 80 ? '#ef4444' : heat >= 55 ? '#fbbf24' : '#00f0ff'}
            alarm={heat >= 80}
          />
          <div className={`font-bold ${driving.canLand ? 'text-emerald-300' : 'text-amber-300'}`}>
            {driving.heliMode || 'HOVER'} · AGL {driving.agl ?? altitudeMeters}m
          </div>
        </>
      )}
      {driving.model === 'skimmer' && (
        <div className="flex justify-between gap-2 font-bold">
          <span className="text-[#80ecff]">ALT {altitudeMeters}m</span>
          <span className="text-[#ffd84d]">Take-off at 94 km/h</span>
        </div>
      )}
      {warning && <div className="animate-pulse rounded bg-red-600/40 px-2 py-1 font-bold text-amber-200">{warning}</div>}

      {/* The keys this vehicle answers to; the everyday car ones leave once read */}
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-white/10 pt-1.5 text-white/80">
        {passenger ? (
          <>
            <span className="text-emerald-300">Passenger seat</span>
            <span><Key>Click</Key> drive-by</span>
            <span><Key>U</Key> take wheel</span>
            <span><Key>F</Key> exit</span>
          </>
        ) : driving.model === 'skimmer' ? (
          <>
            <span><Key>W</Key> thrust</span>
            <span><Key>Space</Key> up</span>
            <span><Key>Shift</Key> dive</span>
          </>
        ) : driving.model === 'maverick' ? (
          <>
            <span><Key>Space</Key> climb</span>
            <span><Key>Shift</Key> land</span>
            <span><Key>Click</Key> guns</span>
            <span><Key>F</Key> parachute</span>
          </>
        ) : isBoatModel(driving.model) ? (
          <span><Key>W</Key> <Key>S</Key> throttle</span>
        ) : (
          <>
            {driving.model === 'rhino' && <span><Key>Click</Key> cannon</span>}
            {driving.model === 'rhino' && <span><Key>G</Key> vigilante</span>}
            {driving.model === 'taxi' && <span><Key>G</Key> taxi job</span>}
            {driving.sirenOn && <span className="font-bold text-rose-300">Siren <Key>H</Key></span>}
            <span><Key>X</Key> lights {driving.headlightsOn !== false ? 'on' : 'off'}</span>
            <span><Key>J</Key> radio</span>
            {showKeys && (
              <>
                <span><Key>Shift</Key> nitro</span>
                <span><Key>V</Key> camera</span>
                <span><Key>C</Key> rear</span>
                {!driving.sirenOn && <span><Key>H</Key> horn</span>}
                {driving.model !== 'rhino' && <span><Key>Click</Key> drive-by</span>}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// One line of chat or a system notice
function ChatLine({ message: m }) {
  if (m.system) return <div className="leading-snug text-[#ffd08a]">{m.text}</div>;
  return (
    <div className="break-words leading-snug">
      {m.isHost && <span className="mr-1 font-bold text-[#ffb347]">[HOST]</span>}
      <span className="font-semibold text-[#00f0ff]">{m.senderName}: </span>
      <span className="text-white">{m.text}</span>
    </div>
  );
}

// True for a while after `key` changes, so a detail can show itself and then step aside
function useRecent(key, ms) {
  const [recent, setRecent] = useState(true);
  useEffect(() => {
    setRecent(true);
    const t = setTimeout(() => setRecent(false), ms);
    return () => clearTimeout(t);
  }, [key, ms]);
  return recent;
}

const PROMPT_TONES = {
  cyan: 'border-l-[#00f0ff]',
  pink: 'border-l-[#ff5fa2]',
  gold: 'border-l-[#ffd84d]',
  green: 'border-l-emerald-400',
  red: 'border-l-rose-500',
};

// Every "press a key" line and status line at the bottom of the screen
function Prompt({ tone = 'cyan', children }) {
  return (
    <div className={`hud-panel max-w-full border-l-4 ${PROMPT_TONES[tone]} px-3.5 py-2 text-center text-sm text-white`}>
      {children}
    </div>
  );
}

const Key = ({ children }) => <span className="hud-key">{children}</span>;

// Top-centre and tracker bars: a title, a value and how full it is
function Meter({ tone, label, value, pct, fill }) {
  return (
    <div className={`hud-panel w-full border-l-4 ${PROMPT_TONES[tone]} px-3 py-2`}>
      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-bold text-white">
        <span className="truncate">{label}</span>
        <span className="shrink-0 font-mono tabular-nums">{value}</span>
      </div>
      <div className="hud-bar">
        <div
          className="h-full rounded-full transition-all duration-150"
          style={{ width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: fill }}
        />
      </div>
    </div>
  );
}

const SIDE_JOBS = {
  taxi: { name: 'Taxi fare', edge: 'border-l-yellow-400', text: 'text-yellow-300' },
  courier: { name: 'Courier', edge: 'border-l-emerald-400', text: 'text-emerald-300' },
  hit: { name: 'Operator hit', edge: 'border-l-[#00f0ff]', text: 'text-[#80ecff]' },
  vigilante: { name: 'Vigilante', edge: 'border-l-sky-400', text: 'text-sky-300' },
};

export default function HUD({
  roomMeta,
  selfPlayer,
  ping,
  hud,
  radarData,
  customWaypoint,
  messages,
  killFeed,
  storyDialogue,
  toastText,
  chatOpen,
  onCloseChat,
  onSendChat,
  pointerLocked,
  paused,
  shopOpen,
  mapOpen,
  storyOpen,
  onOpenShop,
  onOpenMap,
  onOpenStory,
  onOpenFeedback,
  onClearWaypoint,
  onSkipIntro,
  onSkipCutscene,
  onRequestPointerLock,
  damageFlash,
  hitmarker,
  wastedState,
  cinematicBanner,
  muted,
  onToggleMute,
  radioStation,
  radioBanner,
  onCycleRadio,
  onAtmosphereHint,
  onToggleFullscreen,
  graphics = 'balanced',
  onCycleGraphics,
}) {
  const [draft, setDraft] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [showKeys, setShowKeys] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [missionBannerTitle, setMissionBannerTitle] = useState('');
  const seenRef = useRef(new Map());

  const inputRef = useRef(null);
  const feedRef = useRef(null);

  const introActive = Boolean((hud || radarData)?.introActive);
  const anyModalOpen = Boolean(paused || shopOpen || mapOpen || storyOpen);
  const onScreen = Boolean(radarData && !introActive);

  // Driving key hints leave once read; loading and the intro don't count
  useEffect(() => {
    if (!onScreen) return undefined;
    const t = setTimeout(() => setShowKeys(false), 45000);
    return () => clearTimeout(t);
  }, [onScreen]);

  // The menu closes as soon as the mouse goes back to the camera or a window covers it
  useEffect(() => {
    if (pointerLocked || anyModalOpen) setMenuOpen(false);
  }, [pointerLocked, anyModalOpen]);

  useEffect(() => {
    if (storyDialogue?.type === 'started' && storyDialogue?.chapter?.title) {
      setMissionBannerTitle(storyDialogue.chapter.title);
      const t = setTimeout(() => setMissionBannerTitle(''), 3600);
      return () => clearTimeout(t);
    }
    setMissionBannerTitle('');
    return undefined;
  }, [storyDialogue]);

  useEffect(() => {
    if (chatOpen) setTimeout(() => inputRef.current?.focus(), 0);
  }, [chatOpen]);

  useEffect(() => {
    if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight;
  }, [messages, chatOpen]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (text) onSendChat(text);
    setDraft('');
    onCloseChat();
  };

  const rawTimeOfDay = Number.isFinite(radarData?.timeOfDay) ? radarData.timeOfDay : 18.25;
  const normalizedHours = ((rawTimeOfDay % 24) + 24) % 24;
  const totalMinutes = Math.floor(normalizedHours * 60) % (24 * 60);
  const clockStr = `${String(Math.floor(totalMinutes / 60)).padStart(2, '0')}:${String(
    totalMinutes % 60
  ).padStart(2, '0')}`;
  const isNightTime = normalizedHours >= 20 || normalizedHours < 5.5;
  const isSunsetOrDawn =
    (normalizedHours >= 5.5 && normalizedHours < 7.5) ||
    (normalizedHours >= 17 && normalizedHours < 20);
  const ClockIcon = isNightTime ? Moon : isSunsetOrDawn ? Sunset : Sun;

  const health = selfPlayer?.health ?? 100;
  const armor = selfPlayer?.armor ?? 0;
  const cash = selfPlayer?.cash ?? 500;
  const wantedStars = selfPlayer?.wantedStars ?? 0;
  const isHost = roomMeta?.hostId && selfPlayer?.id === roomMeta.hostId;
  const weapon = radarData?.weapon || { id: 'fists', name: 'Fists', slot: 1, ammo: Infinity, magSize: 0 };
  const ownedWeapons = selfPlayer?.ownedWeapons || radarData?.ownedWeapons || ['fists'];
  const driving = radarData?.driving;
  const stamina = Math.max(0, Math.min(100, Math.round(radarData?.stamina ?? 100)));
  const staminaExhausted = Boolean(radarData?.staminaExhausted);
  const superSprinting = Boolean(radarData?.superSprinting);
  const nearbyVehicle = radarData?.nearbyVehicle;
  const frame = hud || radarData;
  const mission = frame?.mission;
  const missionHud = frame?.missionHud || null;
  const sideJob = frame?.sideJob;
  const activeGps = customWaypoint || frame?.customWaypoint || null;
  const gpsPill = Boolean(customWaypoint && radarData?.gpsRoute);
  const missionActionTag = missionHud?.actionTag || mission?.actionTag || null;
  const missionStageNum = (missionHud?.stageIndex ?? mission?.stageIndex ?? 0) + 1;
  const missionTotalStages = missionHud?.totalStages ?? mission?.totalStages ?? 1;
  const missionStageObjective = missionHud?.stageObjective || mission?.objective || '';
  const bossHud =
    missionHud?.boss && Number(missionHud.boss.maxHp) > 0 ? missionHud.boss : null;
  const holdProgress =
    missionHud?.holdProgress != null && Number(missionHud.holdProgress) > 0
      ? Math.max(0, Math.min(100, Number(missionHud.holdProgress)))
      : null;
  const rampageHud = missionHud?.rampage || null;
  const raceHud = missionHud?.race || null;
  const bustProgress = Math.max(0, Math.min(1, Number(radarData?.bustProgress || 0)));
  const speedPct = driving ? Math.min(100, Math.round((driving.kmh / 165) * 100)) : 0;
  const altitudeMeters = driving
    ? Math.max(0, Math.round(driving.altitude ?? driving.alt ?? radarData?.self?.y ?? 0))
    : 0;
  const sideJobDist = sideJob
    ? Number.isFinite(sideJob.distMeters)
      ? Math.round(sideJob.distMeters)
      : radarData?.self && Number.isFinite(sideJob.targetX) && Number.isFinite(sideJob.targetZ)
      ? Math.round(Math.hypot(sideJob.targetX - radarData.self.x, sideJob.targetZ - radarData.self.z))
      : 0
    : 0;
  const sideJobLabel = sideJob
    ? sideJob.label ||
      sideJob.destination ||
      sideJob.targetName ||
      (Number.isFinite(sideJob.targetX) && Number.isFinite(sideJob.targetZ)
        ? getDistrictAt(sideJob.targetX, sideJob.targetZ)
        : 'Solmar')
    : '';
  const sideJobNumber = sideJob ? sideJob.level ?? sideJob.fare ?? sideJob.count ?? 1 : 1;
  const sideJobStyle = SIDE_JOBS[sideJob?.kind] || SIDE_JOBS.vigilante;
  const sideJobTimeLeft =
    sideJob && sideJob.timeLeft != null ? Math.max(0, Math.ceil(sideJob.timeLeft)) : null;
  const fpsValue = radarData?.fps ?? 60;
  const activeGraphics = radarData?.graphicsQuality || graphics || 'balanced';
  const qualityTag = activeGraphics === 'low' ? 'LOW' : activeGraphics === 'high' ? 'HIGH' : 'BAL';

  const challenge = radarData?.challenge;
  const challengeCur = Math.max(0, Number(challenge?.cur ?? challenge?.current ?? challenge?.progress ?? 0));
  const challengeGoal = Math.max(1, Number(challenge?.goal ?? challenge?.target ?? 1));
  const cheats = [
    radarData?.activeCheats?.seaways && 'DRYWHEELS',
    radarData?.activeCheats?.flyingCars && 'FLYING CARS',
    radarData?.activeCheats?.nutterTools && 'FULLCLIP',
  ].filter(Boolean);
  const buffs = [
    (radarData?.bodyguardSec || 0) > 0 && `🕶️ Bram bodyguard ${Math.ceil(radarData.bodyguardSec)}s`,
    (radarData?.colaBuffSec || 0) > 0 && `⚡ Solmar Cola +25% speed ${Math.ceil(radarData.colaBuffSec)}s`,
  ].filter(Boolean);

  // Messages live in one place and leave on their own; the clock only runs while they can be seen
  const feed = onScreen && !anyModalOpen && !radarData.cutscene
    ? freshFeed(messages, seenRef.current, performance.now())
    : [];
  const canInvite = roomMeta?.id && roomMeta.id !== 'SOLO' && (roomMeta.code || roomMeta.maxPlayers > 1);
  const district = radarData?.self ? getDistrictAt(radarData.self.x, radarData.self.z) : '';
  const packages = radarData?.packages;
  const secretsFound = radarData?.secrets
    ? radarData.secrets.found ?? radarData.secrets.discovered ?? radarData.secrets.ids?.length ?? 0
    : null;
  const districtFresh = useRecent(`${onScreen}|${district}|${packages?.collected}|${secretsFound}`, 5000);
  const weaponFresh = useRecent(`${onScreen}|${weapon.id}|${weapon.ammo}|${weapon.reloading}`, 3000);
  const lockHintFresh = useRecent(`${pointerLocked}|${onScreen}`, 8000);
  const weaponOpen = weaponFresh || Boolean(weapon.reloading);

  // Prompts and status lines only while the player is actually in control
  const playing = !anyModalOpen && !chatOpen && !introActive && wastedState.seconds === 0;
  const onFoot = playing && !driving;
  const noPayphone = !radarData?.nearPayphone;
  const oxygen = radarData?.swimOxygen ?? 100;
  const drowning = oxygen <= 30 || radarData?.isSinking;
  const banners = !anyModalOpen && !introActive;

  const openFrom = (action) => () => {
    setMenuOpen(false);
    action?.();
  };

  const copyInvite = () => {
    const inviteId = roomMeta.code || roomMeta.id;
    const url = `${window.location.origin}/?room=${encodeURIComponent(inviteId)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
  };

  return (
    // A mouse click on a HUD button must not leave the focus there, or Space would press it again
    <div
      className="pointer-events-none fixed inset-0 z-20 select-none"
      onMouseDown={(e) => {
        if (e.target.closest('button, [role="button"]')) e.preventDefault();
      }}
    >
      {/* RED DAMAGE FLASH */}
      <div
        className={`fixed inset-0 transition-opacity duration-200 ${damageFlash ? 'opacity-100' : 'opacity-0'}`}
        style={{ boxShadow: 'inset 0 0 110px 35px rgba(255, 25, 85, 0.75)' }}
      />

      {/* DEEP UNDERWATER SUBMERGED BLUE SCREEN TINT */}
      {radarData?.isSubmerged && banners && (
        <div
          className="pointer-events-none fixed inset-0 transition-opacity duration-300"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(4, 52, 82, 0.28) 0%, rgba(2, 28, 56, 0.62) 100%)',
            boxShadow: 'inset 0 0 120px 28px rgba(0, 185, 225, 0.35)',
          }}
        />
      )}

      {/* TROPICAL SOLMAR STORM LIGHTNING FLASH */}
      {(radarData?.lightningFlash || 0) > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            backgroundColor: `rgba(224, 242, 254, ${Math.min(0.42, (radarData?.lightningFlash || 0) * 0.48).toFixed(3)})`,
          }}
        />
      )}

      {/* NITRO HIGH-SPEED RADIAL CYAN/PINK EDGE VIGNETTE */}
      <div
        className={`fixed inset-0 pointer-events-none transition-opacity duration-300 ${
          driving?.nitroActive && driving.kmh > 105 && banners ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(0, 240, 255, 0) 52%, rgba(0, 240, 255, 0.22) 82%, rgba(255, 42, 133, 0.36) 100%)',
          boxShadow:
            'inset 0 0 95px 18px rgba(0, 240, 255, 0.35), inset 0 0 150px 32px rgba(255, 42, 133, 0.28)',
        }}
      />

      {/* TOP-LEFT: what to do now, then the one message feed */}
      {!introActive && (
        <div className="absolute left-4 top-4 flex w-64 max-w-[45vw] flex-col items-start gap-2 max-sm:top-16">
          {radarData?.hot && (
            <div className={`hud-panel w-full border-l-4 p-2.5 ${radarData.hot.mine ? 'border-l-emerald-400' : 'border-l-[#ffd23f]'}`}>
              <div className="flex items-start justify-between gap-2 text-sm font-bold leading-snug text-white">
                <span>{radarData.hot.title}</span>
                {!radarData.hot.mine && radarData.hot.phase !== 'won' && (
                  <span className="shrink-0 font-mono text-[#ffd23f]">{radarData.hot.dist}m</span>
                )}
              </div>
              {radarData.hot.board.map((row) => (
                <div key={row.id} className="mt-1.5 text-xs text-white/90">
                  <div className="flex justify-between gap-2">
                    <span className="truncate">{row.name}</span>
                    <span className="font-mono tabular-nums">
                      {row.score}/{radarData.hot.goal}
                    </span>
                  </div>
                  <div className="hud-bar mt-0.5">
                    <div className="h-full bg-[#ffd23f]" style={{ width: `${(row.score / radarData.hot.goal) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {mission && (
            <div className="hud-panel w-full border-l-4 border-l-[#ffb347] px-3 py-2">
              <div className="hud-title flex items-center justify-between gap-2 text-[#ffb347]">
                <span className="truncate">{mission.title}</span>
                {mission.timeLeft !== null ? (
                  <span className="shrink-0 font-mono text-pink-300">{mission.timeLeft}s</span>
                ) : (
                  <span className="shrink-0 font-mono text-white/60">
                    {mission.number}/{mission.total}
                  </span>
                )}
              </div>
              <div className="mt-1 line-clamp-3 text-sm leading-snug text-white">{missionStageObjective}</div>
              <div className="mt-1 flex items-center justify-between gap-2 text-xs text-white/60">
                <span className="truncate capitalize">
                  {missionActionTag?.toLowerCase()}
                  {missionActionTag && missionTotalStages > 1 && ' · '}
                  {missionTotalStages > 1 && `Stage ${missionStageNum}/${missionTotalStages}`}
                </span>
                <span className="shrink-0 font-mono font-bold text-[#00f0ff]">{mission.distMeters}m</span>
              </div>
            </div>
          )}

          {sideJob && (
            <div className={`hud-panel w-full border-l-4 px-3 py-2 ${sideJobStyle.edge}`}>
              <div className={`hud-title flex items-center justify-between gap-2 ${sideJobStyle.text}`}>
                <span className="truncate">
                  {sideJobStyle.name} {sideJob.kind === 'vigilante' ? 'Lv.' : '#'}
                  {sideJobNumber}
                </span>
                {sideJobTimeLeft !== null && <span className="shrink-0 font-mono">{sideJobTimeLeft}s</span>}
              </div>
              <div className="mt-1 flex items-center justify-between gap-2 text-sm text-white">
                <span className="truncate">{sideJobLabel}</span>
                <span className={`shrink-0 font-mono text-xs font-bold ${sideJobStyle.text}`}>{sideJobDist}m</span>
              </div>
            </div>
          )}

          {!anyModalOpen && challengeCur > 0 && (
            <Meter
              tone="gold"
              label={`${challenge.title || challenge.name || 'Challenge'}${
                Number(challenge.reward) > 0 ? ` · +$${Number(challenge.reward).toLocaleString('en-US')}` : ''
              }`}
              value={`${Math.min(Math.round(challengeCur), challengeGoal)}${challenge.unit || ''}/${challengeGoal}${challenge.unit || ''}`}
              pct={(challengeCur / challengeGoal) * 100}
              fill="#ffd84d"
            />
          )}

          {/* The route pill at the top already names the pin, so this is only for a pin with no route */}
          {activeGps && !gpsPill && radarData?.self && (
            <div className="hud-panel flex w-full items-center justify-between gap-2 px-3 py-1.5 text-xs text-white">
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#ff2e97]" />
                <span className="truncate">{activeGps.label}</span>
              </span>
              <span className="shrink-0 font-mono text-[#ff70b8]">
                {Math.round(Math.hypot(activeGps.x - radarData.self.x, activeGps.z - radarData.self.z))}m
              </span>
            </div>
          )}

          {!anyModalOpen && [...buffs, ...cheats].map((label) => (
            <div key={label.replace(/ \d+s$/, '')} className="hud-panel px-2.5 py-1 text-xs font-semibold text-[#80ecff]">
              {label}
            </div>
          ))}

          {chatOpen ? (
            <div className="pointer-events-auto w-72 max-w-[80vw] max-sm:w-full">
              <div ref={feedRef} className="hud-panel max-h-48 space-y-1 overflow-y-auto px-3 py-2 text-xs">
                {messages.length === 0 && <div className="text-white/60">No messages yet. Try /help</div>}
                {messages.map((m) => (
                  <ChatLine key={m.id} message={m} />
                ))}
              </div>
              <form onSubmit={handleSubmit} className="hud-panel mt-1.5 flex items-center gap-1.5 p-1.5">
                <input
                  ref={inputRef}
                  type="text"
                  value={draft}
                  maxLength={160}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      e.stopPropagation();
                      setDraft('');
                      onCloseChat();
                    }
                  }}
                  placeholder="Type message and press Enter..."
                  aria-label="Chat message"
                  className="min-w-0 flex-1 bg-transparent px-2 py-1 text-xs text-white placeholder-white/50 focus:outline-none"
                />
                <button type="submit" aria-label="Send" className="rounded-lg bg-[#ff2a85] p-1.5 text-white transition hover:bg-[#ff4294]">
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>
          ) : (
            <div role="log" className="flex w-full flex-col items-start gap-1 text-xs">
              {feed.map((m) => (
                <div key={m.id} className="hud-panel max-w-full px-2.5 py-1">
                  <ChatLine message={m} />
                </div>
              ))}
              {killFeed.map((k) => (
                <div key={k.id} className="hud-panel inline-flex max-w-full items-center gap-1.5 px-2.5 py-1">
                  <Skull className="h-3.5 w-3.5 shrink-0 text-[#ff2a85]" />
                  <span className="truncate font-semibold text-[#00f0ff]">{k.killerName}</span>
                  <span className="shrink-0 font-mono text-[#ffb347]">{k.weapon}</span>
                  <span className="truncate font-semibold text-pink-200">{k.victimName}</span>
                </div>
              ))}
              {toastText && !anyModalOpen && (
                <div className="hud-panel max-w-full border-l-4 border-l-[#ffd84d] px-2.5 py-1.5 font-semibold text-[#ffe9a3]">
                  {toastText}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TOP-CENTRE: one column, so route, radio, fight bars and titles can never sit on each other */}
      <div className="fixed left-1/2 top-4 z-30 flex w-[400px] max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-col items-center gap-2 max-lg:top-52">
        {radarData?.inMalibuVip && banners && wastedState.seconds === 0 && (
          <div className="hud-panel hud-title px-3 py-1 text-[#ffd84d]">✨ Club Meridian VIP lounge</div>
        )}

        {gpsPill && banners && !radarData.sniperZoom && wastedState.seconds === 0 && (
          <div className="hud-panel pointer-events-auto flex max-w-full items-center gap-2.5 px-3 py-1.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#ff2e97]/25 text-base font-black text-[#80ecff]">
              {{ left: '↰', right: '↱', uturn: '↩', arrive: '🏁' }[radarData.gpsRoute.nextTurn?.action] || '↑'}
            </div>
            <div className="min-w-0 text-xs leading-snug">
              <div className="flex items-center gap-2 font-bold text-white">
                <span className="truncate">{radarData.gpsRoute.nextTurn?.label || `Route to ${customWaypoint.label}`}</span>
                {radarData.gpsRoute.nextTurn?.distMeters > 0 && (
                  <span className="shrink-0 font-mono text-[#ffd84d]">in {radarData.gpsRoute.nextTurn.distMeters}m</span>
                )}
              </div>
              <div className="flex items-center gap-2 font-mono text-cyan-200">
                <span className="truncate text-pink-300">{customWaypoint.label}</span>
                <span className="shrink-0">{radarData.gpsRoute.totalMeters}m</span>
                <span className="shrink-0 text-emerald-300">~{radarData.gpsRoute.etaSec}s</span>
              </div>
            </div>
            {onClearWaypoint && (
              <button
                type="button"
                onClick={onClearWaypoint}
                className="shrink-0 rounded-md bg-white/10 px-2 py-0.5 text-sm text-white/80 transition hover:bg-rose-500/40 hover:text-white"
                title="Clear GPS Route"
                aria-label="Clear GPS Route"
              >
                ×
              </button>
            )}
          </div>
        )}

        {radarData?.stuntSlowMo && banners && (
          <div className="hud-panel hud-title px-3 py-1 text-[#ffd84d]">⚡ Unique stunt jump · slow-mo</div>
        )}

        {radioBanner && banners && (
          <div
            className="hud-panel flex flex-col items-center border-b-2 px-5 py-2 text-center"
            style={{ borderBottomColor: radioBanner.color || '#ff5fa2' }}
          >
            <div className="vc-outline font-script text-2xl leading-snug" style={{ color: radioBanner.color || '#ff5fa2' }}>
              {radioBanner.name}
            </div>
            <div className="flex items-center gap-2 text-xs text-white/70">
              {radioBanner.id === 'off' && <Radio className="h-3.5 w-3.5" />}
              <span>{radioBanner.genre || 'Solmar FM'}</span>
              <Key>J</Key>
            </div>
          </div>
        )}

        {banners && !radarData?.sniperZoom && wastedState.seconds === 0 && (
          <>
            {bustProgress > 0 && (
              <Meter tone="red" label="🚨 SPD arresting: run or drive away!" value={`${Math.round(bustProgress * 100)}%`} pct={bustProgress * 100} fill="#ff1e42" />
            )}
            {bossHud && (
              <Meter tone="gold" label={bossHud.name} value={`${Math.max(0, Math.round(bossHud.hp))} / ${bossHud.maxHp} HP`} pct={(bossHud.hp / bossHud.maxHp) * 100} fill="#ef4444" />
            )}
            {holdProgress !== null && (
              <Meter tone="gold" label="🔓 Cracking bank vault" value={`${Math.round(holdProgress)}%`} pct={holdProgress} fill="#ffd84d" />
            )}
            {rampageHud && (
              <Meter
                tone="pink"
                label={`💀 ${rampageHud.name || 'Rampage'} · ${Math.max(0, Math.ceil(rampageHud.timeLeft))}s`}
                value={`${rampageHud.kills} / ${rampageHud.target}`}
                pct={(rampageHud.kills / Math.max(1, rampageHud.target)) * 100}
                fill="#ff2a85"
              />
            )}
          </>
        )}

        {missionBannerTitle && banners && (
          <div className="mt-8 text-center">
            <div className="vc-outline-sm hud-title tracking-[0.35em] text-[#80ecff]">
              {storyDialogue?.chapter?.number ? `Chapter ${storyDialogue.chapter.number}` : 'Mission Started'}
            </div>
            <div className="vc-outline font-script text-5xl leading-snug text-[#ff5fa2]">{missionBannerTitle}</div>
          </div>
        )}

        {/* Upper-middle and click-through, so the player can keep driving */}
        {cinematicBanner?.type === 'mission_passed' && banners && (
          <div className="mt-8 flex flex-col items-center text-center">
            <div className="vc-outline font-script text-6xl leading-snug text-[#ffd84d]">{cinematicBanner.title || 'JOB DONE!'}</div>
            {cinematicBanner.subtitle && (
              <div className="vc-outline-sm hud-title text-sm tracking-[0.26em] text-white">{cinematicBanner.subtitle}</div>
            )}
            {cinematicBanner.reward && (
              <div className="vc-outline-sm mt-1 font-display text-2xl font-black text-[#52e685]">{cinematicBanner.reward}</div>
            )}
          </div>
        )}
      </div>

      {radarData && (
        <FirstSteps
          hidden={introActive || Boolean(radarData.cutscene) || anyModalOpen || chatOpen || wastedState.seconds > 0 || Boolean(missionBannerTitle || cinematicBanner)}
          self={radarData.self}
          driving={Boolean(driving)}
        />
      )}

      {/* TOP-RIGHT: shortcuts, then clock, money, health and the weapon */}
      {!introActive && (
        <div className="absolute right-4 top-4 flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5">
            {(canInvite || roomMeta?.maxPlayers > 1) && (
              <div className="hud-panel flex h-8 items-center gap-2 px-2.5 text-xs text-white">
                {roomMeta?.isPrivate && <Lock className="h-3.5 w-3.5 text-[#ff2a85]" />}
                {isHost && <Crown className="h-3.5 w-3.5 text-[#ffb347]" />}
                <span className="hidden max-w-[140px] truncate font-semibold xl:inline">{roomMeta?.name || 'Solmar Nights'}</span>
                <span className="flex items-center gap-1 font-mono text-[#00f0ff]">
                  <Users className="h-3.5 w-3.5" />
                  {roomMeta?.playerCount ?? 1}/{roomMeta?.maxPlayers ?? 12}
                </span>
                {canInvite && (
                  <button
                    type="button"
                    onClick={copyInvite}
                    className="pointer-events-auto inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-0.5 text-cyan-200 transition hover:bg-[#00f0ff]/25"
                    title="Copy direct invite link for friends"
                  >
                    {copiedInvite ? <Check className="h-3 w-3 text-emerald-300" /> : <Link2 className="h-3 w-3" />}
                    <span>{copiedInvite ? 'Copied' : 'Invite'}</span>
                  </button>
                )}
              </div>
            )}
            {/* Shortcuts need a cursor, so they step aside while the mouse steers the camera */}
            {!pointerLocked && (
              <>
                <button type="button" onClick={openFrom(onOpenMap)} className="hud-btn" title="Open Full-Screen Interactive Solmar Map (M)">
                  <MapIcon className="h-3.5 w-3.5 text-[#00f0ff]" />
                  <span className="max-sm:hidden">Map</span>
                  <Key>M</Key>
                </button>
                <button type="button" onClick={openFrom(onOpenStory)} className="hud-btn" title="Open Solmar Story Journal (Q)">
                  <BookOpen className="h-3.5 w-3.5 text-[#ff70b8]" />
                  <span className="max-sm:hidden">Story</span>
                  <Key>Q</Key>
                </button>
                <button type="button" onClick={openFrom(onOpenShop)} className="hud-btn" title="Open Solmar Empire Shop — Properties, VIP Cars & Gulf Outfitters (B)">
                  <ShoppingBag className="h-3.5 w-3.5 text-emerald-300" />
                  <span className="max-sm:hidden">Shop</span>
                  <Key>B</Key>
                </button>
                <button
                  type="button"
                  onClick={() => setMenuOpen((open) => !open)}
                  className="hud-btn"
                  aria-expanded={menuOpen}
                  aria-label="More: sound, radio, graphics, screen and feedback"
                  title="More"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>
              </>
            )}
          </div>

          {menuOpen && !pointerLocked && (
            <div className="hud-panel pointer-events-auto absolute right-0 top-10 z-40 w-64 bg-[#0d0a1c] p-1.5">
              <button type="button" onClick={onCycleRadio} className="hud-row" title={`Radio: ${radioStation?.name || 'Off'} (Press J to switch)`}>
                <Radio className="h-3.5 w-3.5 text-[#ff70b8]" />
                <span className="flex-1 truncate">Radio: {radioStation?.name || 'Off'}</span>
                <Key>J</Key>
              </button>
              <button type="button" onClick={onToggleMute} className="hud-row" title="Mute SFX (N)">
                {muted ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5" />}
                <span className="flex-1">Sound: {muted ? 'off' : 'on'}</span>
                <Key>N</Key>
              </button>
              <button type="button" onClick={onCycleGraphics} className="hud-row" title="Click to cycle Graphics Quality (Low / Balanced / High)">
                <Zap className="h-3.5 w-3.5 text-[#ffd84d]" />
                <span className="flex-1">Graphics: {qualityTag}</span>
                <span className="font-mono text-white/60">{fpsValue} FPS</span>
              </button>
              <button type="button" onClick={onToggleFullscreen} className="hud-row" title="Toggle Fullscreen">
                <Maximize2 className="h-3.5 w-3.5" />
                <span className="flex-1">Fullscreen</span>
              </button>
              <button type="button" onClick={openFrom(() => onOpenFeedback?.('bug'))} className="hud-row" title="Report Bugs (Video/Images) & Suggest New Ideas">
                <span aria-hidden="true">🐛</span>
                <span className="flex-1">Bugs / Ideas</span>
              </button>
              <div className="mt-1 space-y-1 border-t border-white/10 px-2 pt-1.5 text-xs text-white/60">
                <div className="flex justify-between gap-2">
                  <span className="truncate">{roomMeta?.name || 'Solmar Nights'}</span>
                  <span className="shrink-0 font-mono">{ping}ms</span>
                </div>
                {radarData?.self && (
                  <div className="flex justify-between gap-2 font-mono">
                    <span>X {Math.round(radarData.self.x)} · Z {Math.round(radarData.self.z)}</span>
                    {packages && <span>Pkgs {packages.collected}/{packages.total}</span>}
                  </div>
                )}
                <div>
                  <Key>Esc</Key> pause and all controls · <Key>T</Key> chat
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col items-end gap-2">
            <div className="flex flex-col items-end gap-1.5 leading-none">
              <button
                type="button"
                onClick={() => onAtmosphereHint?.()}
                className="pointer-events-auto inline-flex items-center gap-1.5"
                title="Atmosphere [L] — Press L to cycle Day / Sunset / Neon Night"
              >
                <ClockIcon className="h-4 w-4 text-[#ffd84d] drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]" />
                <span className="vc-outline font-display text-2xl font-black tabular-nums text-white">{clockStr}</span>
              </button>
              <div className="vc-outline font-display text-xl font-black tabular-nums text-[#52e685]">
                ${Math.floor(cash).toLocaleString('en-US')}
              </div>
              <div className="flex items-center gap-1.5" title={`Health ${health}`}>
                <div className="hud-bar h-2.5 w-28 border border-black max-sm:w-20">
                  <div className="h-full bg-[#ff5fa2] transition-all duration-200" style={{ width: `${Math.max(0, Math.min(100, health))}%` }} />
                </div>
                <span className={`vc-outline-sm w-8 text-right font-mono text-sm font-bold ${health > 30 ? 'text-white' : 'text-rose-300'}`}>
                  {health}
                </span>
                <Heart className="h-4 w-4 fill-[#ff5fa2] text-[#090612]" />
              </div>
              {armor > 0 && (
                <div className="flex items-center gap-1.5" title={`Armor ${armor}`}>
                  <div className="hud-bar h-2.5 w-28 border border-black max-sm:w-20">
                    <div
                      className="h-full bg-[#5cc8ff] transition-all duration-200"
                      style={{ width: `${Math.max(0, Math.min(100, armor > 100 ? (armor / 150) * 100 : armor))}%` }}
                    />
                  </div>
                  <span className="vc-outline-sm w-8 text-right font-mono text-sm font-bold text-white">{armor}</span>
                  <Shield className="h-4 w-4 fill-[#5cc8ff] text-[#090612]" />
                </div>
              )}
              {!driving && wastedState.seconds === 0 && (stamina < 100 || superSprinting) && (
                <div className="flex items-center gap-1.5">
                  <div className="hud-bar w-28 border border-black max-sm:w-20">
                    <div
                      className="h-full transition-all duration-150"
                      style={{ width: `${stamina}%`, backgroundColor: staminaExhausted ? '#f43f5e' : superSprinting ? '#ff2a85' : '#52e685' }}
                    />
                  </div>
                  <span className={`vc-outline-sm text-right text-xs font-bold ${staminaExhausted ? 'animate-pulse text-rose-400' : 'text-white'}`}>
                    {staminaExhausted ? 'Winded' : superSprinting ? 'Turbo' : 'Stamina'}
                  </span>
                </div>
              )}
              {wantedStars > 0 && (
                <div className="flex items-center gap-1" title={`Wanted Level: ${wantedStars}/5`}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`h-5 w-5 ${
                        star <= wantedStars
                          ? 'fill-[#ffd84d] text-[#090612] drop-shadow-[0_0_4px_rgba(255,216,77,0.9)]'
                          : 'fill-black/60 text-white/80 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* The weapon box opens when the weapon changes or is used, and is a small square otherwise */}
            {!driving && (
              <div className="flex flex-col items-center gap-1">
                <div
                  className={`flex items-center justify-center transition-all duration-200 ${weaponOpen ? 'hud-panel h-[72px] w-[72px]' : 'h-10 w-10 drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)]'}`}
                  title={weapon.name}
                >
                  <div className={`transition-transform duration-200 ${weaponOpen ? '' : 'scale-90'}`}>
                    <ViceWeaponIcon weaponId={weapon.id} />
                  </div>
                </div>
                {(weapon.reloading || weapon.magSize > 0) && (
                  <div className="vc-outline-sm font-mono text-sm font-bold text-white">
                    {weapon.reloading ? 'Reload' : `${weapon.ammo}/${weapon.infinite ? '∞' : weapon.reserve ?? 0}`}
                  </div>
                )}
                {weapon.reloading && (
                  <div className="hud-bar w-[72px]">
                    <div className="h-full bg-[#00f0ff]" style={{ width: `${Math.round((weapon.reloadProgress || 0) * 100)}%` }} />
                  </div>
                )}
                {weaponOpen && (
                  <div className="flex items-center gap-0.5">
                    {WEAPON_SLOTS.filter((slot) => slot.id === 'fists' || weapon.infinite || ownedWeapons.includes(slot.id)).map((slot) => (
                      <span
                        key={slot.id}
                        title={`${slot.key}: ${slot.label}`}
                        className={`rounded border px-1 font-mono text-xs font-bold ${
                          weapon.id === slot.id ? 'border-white bg-[#ff5fa2] text-white' : 'border-white/20 bg-black/70 text-white/80'
                        }`}
                      >
                        {slot.key}
                      </span>
                    ))}
                  </div>
                )}
                {weapon.id === 'sniper' && !radarData?.sniperZoom && weaponOpen && (
                  <div className="hud-panel px-1.5 py-0.5 text-xs text-[#80ecff]">
                    <Key>Z</Key> scope
                  </div>
                )}
              </div>
            )}
          </div>

          {radarData?.combo?.count >= 2 && (
            <div className="w-44">
              <Meter tone="gold" label="🔥 Combo" value={`${radarData.combo.count}x`} pct={((radarData.combo.timeLeft || 0) / 9) * 100} fill="#ffd84d" />
            </div>
          )}
          {radarData?.helicopter?.hostile && radarData.helicopter.alive && !bossHud && (
            <div className="hud-panel border-l-4 border-l-rose-500 px-3 py-1 text-xs font-bold text-rose-200">
              🚁 SPD Air 1 locked on · {Math.round(radarData.helicopter.hp || 0)}/{radarData.helicopter.maxHp || 220} HP
            </div>
          )}
        </div>
      )}

      {/* BOTTOM-LEFT: Clickable Radar Minimap -> Opens Full Solmar Map */}
      {!introActive && (
        <div className="absolute bottom-4 left-4 origin-bottom-left max-sm:scale-75 [@media(min-width:1700px)_and_(min-height:950px)]:scale-125">
          <div
            role="button"
            tabIndex={0}
            onClick={onOpenMap}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenMap?.();
              }
            }}
            className="group pointer-events-auto relative inline-flex cursor-pointer flex-col items-center rounded-full"
            title="Click or press M to open Full-Screen Interactive Solmar Map"
            aria-label="Open Full-Screen Solmar Map"
          >
            <div className="relative">
              <Minimap radarData={radarData} />
              <MinimapRadarOverlay radarData={radarData} />
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM-CENTRE: one column of prompts with the dialogue underneath */}
      <div className="absolute bottom-4 left-1/2 flex w-[min(600px,calc(100vw-2rem))] -translate-x-1/2 flex-col items-center gap-2 max-lg:bottom-52 [@media(max-height:500px)]:!bottom-4 [@media(max-height:500px)]:w-[330px]">
        {nearbyVehicle && onFoot && (
          <Prompt tone={nearbyVehicle.isTraffic ? 'pink' : 'cyan'}>
            {nearbyVehicle.isTraffic ? (
              <span>
                Press <Key>F</Key> or <Key>E</Key> to <strong className="text-[#ff5fa2]">CARJACK</strong>{' '}
                <strong className="text-[#00f0ff]">{nearbyVehicle.name}</strong>
              </span>
            ) : nearbyVehicle.occupied ? (
              <span>
                Press <Key>F</Key> to ride <strong className="text-emerald-300">PASSENGER</strong> in{' '}
                <strong className="text-[#00f0ff]">{nearbyVehicle.name}</strong> · <Key>U</Key> Pull Driver Out
              </span>
            ) : (
              <span>
                Press <Key>F</Key> or <Key>E</Key> to drive <strong className="text-[#00f0ff]">{nearbyVehicle.name}</strong>
              </span>
            )}
          </Prompt>
        )}
        {radarData?.nearPayphone && onFoot && (
          <Prompt tone="cyan">
            ☎ Press <Key>E</Key> or <Key>F</Key> · Answer The Operator&apos;s Payphone (+$40 Contract)
          </Prompt>
        )}
        {radarData?.nearGasStation && playing && (
          <Prompt tone="green">
            {!radarData.nearGasStation.hasVehicle ? (
              <>⛽ {radarData.nearGasStation.name} · Drive a vehicle here to refuel</>
            ) : radarData.nearGasStation.estCost > 0 ? (
              <>
                ⛽ Press <Key>E</Key> or <Key>R</Key> · Refuel {radarData.nearGasStation.fuelLabel} at {radarData.nearGasStation.name} (
                <span className="text-emerald-300">${radarData.nearGasStation.estCost}</span>)
              </>
            ) : (
              <>⛽ {radarData.nearGasStation.name} · Tank 100% Full!</>
            )}
          </Prompt>
        )}
        {radarData?.nearDealership && !radarData.nearGasStation && playing && (
          <Prompt tone="cyan">
            🚗 Press <Key>E</Key> or <Key>F</Key> · Enter {radarData.nearDealership.name} (Buy Cars, SUVs, Bikes &amp; Aircraft)
          </Prompt>
        )}
        {radarData?.nearAmmuNation && noPayphone && onFoot && (
          <Prompt tone="pink">
            🔫 Press <Key>E</Key> or <Key>F</Key> · Enter {radarData.nearAmmuNation.name} (Weapons, Ammo &amp; Work Guide)
          </Prompt>
        )}
        {radarData?.nearStreetRace && noPayphone && playing && (
          <Prompt tone="gold">
            🏁 Press <Key>E</Key> or <Key>F</Key> · Enter {radarData.nearStreetRace.name}{' '}
            {(radarData.nearStreetRace.entryFee || 0) > 0
              ? `(Entry $${radarData.nearStreetRace.entryFee} → Win +$${radarData.nearStreetRace.reward})`
              : `(+$${radarData.nearStreetRace.reward})`}{' '}
            · Teleports to {radarData.nearStreetRace.gridLabel}
          </Prompt>
        )}
        {radarData?.nearVipAction && noPayphone && onFoot && (
          <Prompt tone="pink">
            ✨ Press <Key>E</Key> or <Key>F</Key> · {radarData.nearVipAction.label}
          </Prompt>
        )}
        {radarData?.nearCasino && noPayphone && onFoot && (
          <Prompt tone="gold">
            🎰 Press <Key>E</Key> or <Key>K</Key> · Enter {radarData.nearCasino.name} (Slots, Roulette &amp; Blackjack)
          </Prompt>
        )}
        {radarData?.towingVehicle && onFoot && (
          <Prompt tone="gold">
            🪝 Pulling {radarData.towingVehicle.name} · Swim to shore ({radarData.towingVehicle.distToShore}m) · <Key>WASD</Key> <Key>Space</Key> ·{' '}
            <Key>R</Key> Release
          </Prompt>
        )}
        {!radarData?.towingVehicle && radarData?.nearSubmergedVehicle && onFoot && (
          <Prompt tone="cyan">
            🪝 Press <Key>R</Key> · Hook Tow Rope to Pull {radarData.nearSubmergedVehicle.name} Ashore
          </Prompt>
        )}
        {radarData?.nearHealKiosk && noPayphone && onFoot && (
          <Prompt tone="green">
            🍕 Press <Key>E</Key> or <Key>F</Key> · {radarData.nearHealKiosk.name} (Full HP · $360)
          </Prompt>
        )}
        {radarData?.self?.swimming && onFoot && (
          <div className="w-full max-w-sm">
            <Meter
              tone={drowning ? 'red' : 'cyan'}
              label={radarData.isSinking ? '🫧 Sinking! Hold Space to rise' : '🌊 Swimming · Space rise · C dive'}
              value={`Air ${oxygen}%`}
              pct={oxygen}
              fill={oxygen <= 30 ? '#ef4444' : oxygen <= 60 ? '#fbbf24' : '#00f0ff'}
            />
          </div>
        )}
        {radarData?.self?.parachute && onFoot && (
          <Prompt tone="pink">
            🪂 Parachute · altitude {Math.max(0, Math.round(radarData.self.y || 0))}m · <Key>WASD</Key> steer
          </Prompt>
        )}

        {!pointerLocked && lockHintFresh && banners && !chatOpen && !storyDialogue && wastedState.seconds === 0 && (
          <button type="button" onClick={onRequestPointerLock} className="hud-btn">
            Click to lock the mouse · right-drag to look
          </button>
        )}

        {storyDialogue && banners && (
          <div className="hud-panel flex w-full items-center gap-3 px-4 py-3">
            <CharacterPortrait portrait={storyDialogue.portrait || storyDialogue.chapter?.portrait || 'odette'} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="mb-0.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="hud-title truncate" style={{ color: storyDialogue.speakerColor || '#00f0ff' }}>
                    {storyDialogue.speaker}
                  </span>
                  {(storyDialogue.giverRole || storyDialogue.chapter?.giverRole) && (
                    <span className="truncate text-xs text-white/60">{storyDialogue.giverRole || storyDialogue.chapter?.giverRole}</span>
                  )}
                </div>
                {storyDialogue.type === 'completed' && (
                  <span className="shrink-0 font-mono text-xs font-bold text-emerald-400">JOB DONE! +${storyDialogue.rewardCash}</span>
                )}
              </div>
              <p className="text-sm leading-snug text-white">{storyDialogue.text}</p>
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM-RIGHT: race position, speedometer while driving, district name when it changes */}
      {!introActive && (
        <div className="absolute bottom-4 right-4 flex flex-col items-end gap-2">
          {raceHud && !anyModalOpen && wastedState.seconds === 0 && (
            <div className="hud-panel border-l-4 border-l-[#00f0ff] px-3 py-1.5 text-right">
              {raceHud.name && <div className="hud-title text-[#80ecff]">{raceHud.name}</div>}
              <div className="font-display text-sm font-black tabular-nums">
                <span className={raceHud.place === 1 ? 'text-[#ffd84d]' : 'text-white'}>
                  🏁 {raceHud.place}
                  {getOrdinalSuffix(raceHud.place)} / {raceHud.total}
                </span>
                <span className="ml-2 font-mono text-xs text-[#ff70b8]">
                  CP {raceHud.cp}/{raceHud.totalCp}
                </span>
              </div>
            </div>
          )}

          {radarData?.self && districtFresh && !raceHud && (
            <div className="text-right">
              <div className="vc-outline font-script text-2xl leading-snug text-[#ff5fa2]">{district}</div>
              {(packages || secretsFound !== null) && (
                <div className="vc-outline-sm font-mono text-xs font-bold text-white">
                  {packages && `Pkgs ${packages.collected}/${packages.total}`}
                  {secretsFound !== null && ` · 🥚 ${secretsFound}/${radarData.secrets.total ?? 7}`}
                </div>
              )}
            </div>
          )}

          {driving && <Speedometer driving={driving} speedPct={speedPct} altitudeMeters={altitudeMeters} showKeys={showKeys} />}
        </div>
      )}

      {/* FULL-SCREEN 1986 NEON 6x SNIPER SCOPE OVERLAY */}
      {!anyModalOpen && !chatOpen && !driving && !introActive && wastedState.seconds === 0 && radarData?.sniperZoom && (
        <div
          className="fixed inset-0 z-10 pointer-events-none flex items-center justify-center"
          style={{
            background:
              'radial-gradient(circle at center, rgba(0, 240, 255, 0.04) 0%, rgba(0, 240, 255, 0.06) 31%, rgba(6, 4, 16, 0.94) 32.5%, rgba(3, 2, 10, 0.99) 100%)',
          }}
        >
          {/* Outer Glowing Optic Lens Ring */}
          <div className="relative w-[min(64vh,64vw)] h-[min(64vh,64vw)] rounded-full border-2 border-[#00f0ff]/80 shadow-[0_0_32px_rgba(0,240,255,0.45),inset_0_0_24px_rgba(0,240,255,0.22)] flex items-center justify-center">
            {/* Horizontal & Vertical Precision Hairlines */}
            <div className="absolute inset-x-0 top-1/2 h-[1.5px] -translate-y-1/2 bg-[#00f0ff]/80 shadow-[0_0_6px_#00f0ff]" />
            <div className="absolute inset-y-0 left-1/2 w-[1.5px] -translate-x-1/2 bg-[#00f0ff]/80 shadow-[0_0_6px_#00f0ff]" />
            {/* Rangefinder Mil-Dot Ticks */}
            <div className="absolute left-1/2 top-[28%] w-5 h-[1.5px] -translate-x-1/2 bg-[#ff5fa2]/90" />
            <div className="absolute left-1/2 top-[38%] w-3 h-[1.5px] -translate-x-1/2 bg-[#00f0ff]/90" />
            <div className="absolute left-1/2 bottom-[38%] w-3 h-[1.5px] -translate-x-1/2 bg-[#00f0ff]/90" />
            <div className="absolute left-1/2 bottom-[28%] w-5 h-[1.5px] -translate-x-1/2 bg-[#ff5fa2]/90" />
            <div className="absolute top-1/2 left-[28%] h-5 w-[1.5px] -translate-y-1/2 bg-[#ff5fa2]/90" />
            <div className="absolute top-1/2 left-[38%] h-3 w-[1.5px] -translate-y-1/2 bg-[#00f0ff]/90" />
            <div className="absolute top-1/2 right-[38%] h-3 w-[1.5px] -translate-y-1/2 bg-[#00f0ff]/90" />
            <div className="absolute top-1/2 right-[28%] h-5 w-[1.5px] -translate-y-1/2 bg-[#ff5fa2]/90" />
            {/* Center Precision Ruby Dot */}
            <div className="w-2 h-2 rounded-full bg-[#ff2a85] shadow-[0_0_10px_#ff2a85] ring-2 ring-[#00f0ff]/70" />
            {hitmarker && (
              <div
                className={`absolute w-8 h-8 rotate-45 border-2 ${
                  hitmarker === 'kill' ? 'border-[#ff2a85] scale-125' : 'border-[#ffd84d]'
                } transition-transform`}
              />
            )}
            {/* Top Tactical Laser Rangefinder Readout */}
            <div
              className="absolute -top-9 px-3 py-1 rounded-full border border-[#ff5fa2]/70 font-mono text-xs font-bold tracking-widest uppercase flex items-center gap-2"
              style={{ backgroundColor: 'rgba(6, 4, 16, 0.90)' }}
            >
              <span className="text-[#ffd84d]">
                RNG {radarData?.sniperRangefinder?.meters ?? 195}M
              </span>
              <span className="text-white/40">&bull;</span>
              <span
                className={
                  radarData?.sniperRangefinder?.targetLabel &&
                  radarData.sniperRangefinder.targetLabel !== 'CLEAR'
                    ? 'text-[#ff5fa2] animate-pulse'
                    : 'text-[#80ecff]'
                }
              >
                {radarData?.sniperRangefinder?.targetLabel &&
                radarData.sniperRangefinder.targetLabel !== 'CLEAR'
                  ? `LOCK: ${radarData.sniperRangefinder.targetLabel}`
                  : '2x HEADSHOT READY'}
              </span>
            </div>
            {/* Bottom Tactical Lens Readout */}
            <div
              className="absolute -bottom-9 px-3 py-1 rounded-full border border-[#00f0ff]/70 font-mono text-xs font-bold tracking-widest uppercase text-[#80ecff]"
              style={{ backgroundColor: 'rgba(6, 4, 16, 0.90)' }}
            >
              SNIPER &bull; 6x OPTIC &bull; [CLICK] FIRE &bull; [Z / RMB] EXIT
            </div>
          </div>
        </div>
      )}

      {/* CENTER CROSSHAIR + HITMARKER (visible on foot even without pointer lock!) */}
      {!anyModalOpen && !chatOpen && !driving && !introActive && wastedState.seconds === 0 && !radarData?.sniperZoom && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative flex items-center justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-[#00f0ff] shadow-[0_0_8px_#00f0ff]" />
            {weapon.id !== 'fists' && (
              <>
                <span className="absolute -top-3 w-0.5 h-2 bg-white/75 rounded-full" />
                <span className="absolute -bottom-3 w-0.5 h-2 bg-white/75 rounded-full" />
                <span className="absolute -left-3 h-0.5 w-2 bg-white/75 rounded-full" />
                <span className="absolute -right-3 h-0.5 w-2 bg-white/75 rounded-full" />
              </>
            )}
            {hitmarker && (
              <div
                className={`absolute w-6 h-6 rotate-45 border-2 ${
                  hitmarker === 'kill' ? 'border-[#ff2a85] scale-125' : 'border-[#ffb347]'
                } transition-transform`}
              />
            )}
          </div>
        </div>
      )}

      {/* 1986 SOLMAR 3D STORY MISSION CUTSCENE LETTERBOX OVERLAY */}
      {!introActive && !paused && radarData?.cutscene && (
        <div className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between">
          <div className="h-14 sm:h-16 w-full bg-black/95 border-b border-[#ffd84d]/50 flex flex-col justify-between">
            <div className="flex-1 flex items-center justify-between px-6">
              <span className="font-display text-xs uppercase tracking-[0.25em] text-[#ffd84d]">
                {radarData.cutscene.title}
              </span>
              <div className="flex items-center gap-3">
                <span
                  className="px-2.5 py-0.5 rounded-full border border-[#ffd84d]/60 font-mono text-xs font-bold uppercase tracking-widest text-[#ffd84d]"
                  style={{ backgroundColor: 'rgba(255, 216, 77, 0.14)' }}
                >
                  SHOT {radarData.cutscene.shot || 1}/3
                </span>
                <span className="font-mono text-xs uppercase tracking-widest text-[#80ecff]">
                  3D MISSION CUTSCENE
                </span>
              </div>
            </div>
            <div className="h-1 w-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#ffd84d] via-[#ff5fa2] to-[#00f0ff] transition-all duration-150"
                style={{ width: `${Math.min(100, Math.max(4, Math.round((radarData.cutscene.progress || 0) * 100)))}%` }}
              />
            </div>
          </div>

          <div className="flex-1 flex flex-col items-center justify-end pb-6 px-6 text-center">
            <div
              className="max-w-2xl px-6 py-4 rounded-2xl border border-white/15 shadow-2xl"
              style={{ backgroundColor: 'rgba(9, 6, 22, 0.88)' }}
            >
              <div
                className="font-display text-xs font-black uppercase tracking-[0.22em] mb-1"
                style={{ color: radarData.cutscene.speakerColor || '#ff5fa2' }}
              >
                {radarData.cutscene.speaker}
              </div>
              <div className="text-sm sm:text-base text-white font-medium leading-relaxed">
                &ldquo;{radarData.cutscene.text}&rdquo;
              </div>
            </div>
          </div>

          <div className="h-14 sm:h-16 w-full bg-black/95 border-t border-[#ff5fa2]/45 flex items-center justify-between px-6">
            <span className="text-xs text-white/70 hidden sm:inline">
              Press <span className="font-mono font-bold text-[#ffd84d]">SPACE</span> or{' '}
              <span className="font-mono font-bold text-[#ffd84d]">ENTER</span> to skip cutscene
            </span>
            <button
              type="button"
              onClick={onSkipCutscene}
              className="pointer-events-auto ml-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#ff2a85] to-[#b537f2] hover:from-[#ff4294] hover:to-[#c64dff] text-white font-display font-bold text-xs uppercase tracking-wider shadow-neon-pink transition"
            >
              <FastForward className="w-3.5 h-3.5" />
              SKIP CUTSCENE [SPACE]
            </button>
          </div>
        </div>
      )}

      {/* 1986 SOLMAR CINEMATIC INTRO CUTSCENE OVERLAY */}
      {introActive && !paused && (
        <div className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between">
          {/* Top Letterbox Bar */}
          <div className="h-14 sm:h-16 w-full bg-black/95 border-b border-[#ff5fa2]/50 flex items-center justify-between px-6">
            <span className="font-display text-xs uppercase tracking-[0.3em] text-[#80ecff]">
              SOLMAR NIGHTS &bull; 1986
            </span>
            <span className="font-mono text-xs uppercase tracking-widest text-[#ffd84d]">
              LIVE AERIAL INTRO
            </span>
          </div>

          {/* Center-Bottom Title Card */}
          <div className="flex-1 flex flex-col items-center justify-end pb-10 px-4 text-center">
            <div className="font-script text-4xl sm:text-6xl text-[#ff5fa2] vc-outline drop-shadow-[0_6px_26px_rgba(255,42,133,0.75)]">
              Palmetto Beach, Solmar — 1986
            </div>
            <div className="mt-1.5 font-display text-xs sm:text-sm font-bold uppercase tracking-[0.28em] text-[#ffe8b8] vc-outline-sm">
              Ocean View Hotel &bull; The Neon Syndicate
            </div>
          </div>

          {/* Bottom Letterbox Bar with Clickable SKIP INTRO [SPACE] */}
          <div className="h-14 sm:h-16 w-full bg-black/95 border-t border-[#00f0ff]/40 flex items-center justify-between px-6">
            <span className="text-xs text-white/70 hidden sm:inline">
              Press <span className="font-mono font-bold text-[#ffd84d]">SPACE</span> or{' '}
              <span className="font-mono font-bold text-[#ffd84d]">ENTER</span> to jump straight into Ocean Drive
            </span>
            <button
              type="button"
              onClick={onSkipIntro}
              className="pointer-events-auto ml-auto inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#ff2a85] to-[#b537f2] hover:from-[#ff4294] hover:to-[#c64dff] text-white font-display font-bold text-xs uppercase tracking-wider shadow-neon-pink transition"
            >
              <FastForward className="w-3.5 h-3.5" />
              SKIP INTRO [SPACE]
            </button>
          </div>
        </div>
      )}

      {/* ICONIC 1986 arcade SOLMAR FULL-SCREEN KNOCKED OUT / ARRESTED CINEMATIC OVERLAY */}
      {(cinematicBanner?.type === 'wasted' || cinematicBanner?.type === 'busted') && (
        <div
          className="fixed inset-0 z-30 pointer-events-none flex flex-col items-center justify-center px-4 overflow-hidden"
          style={
            cinematicBanner.type === 'wasted'
              ? {
                  background:
                    'radial-gradient(ellipse at center, rgba(15, 5, 18, 0.55) 26%, rgba(180, 20, 75, 0.25) 72%, rgba(10, 3, 14, 0.82) 100%)',
                }
              : {
                  background:
                    'radial-gradient(ellipse at center, rgba(6, 10, 26, 0.50) 30%, rgba(6, 10, 26, 0.84) 100%)',
                }
          }
        >
          <style>{`
            @keyframes vcBannerZoom {
              0% { opacity: 0; transform: scale(1.16); }
              100% { opacity: 1; transform: scale(1); }
            }
            @keyframes vcBustedRed {
              0%, 49% { opacity: 0.95; }
              50%, 100% { opacity: 0.12; }
            }
            @keyframes vcBustedBlue {
              0%, 49% { opacity: 0.12; }
              50%, 100% { opacity: 0.95; }
            }
          `}</style>

          {/* Alternating Red / Blue SPD Police Flash Edge Vignette for ARRESTED */}
          {cinematicBanner.type === 'busted' && (
            <>
              <div
                className="fixed inset-0 pointer-events-none"
                style={{
                  background:
                    'radial-gradient(ellipse at 12% 50%, rgba(255, 32, 78, 0.42) 0%, rgba(255, 32, 78, 0) 56%)',
                  boxShadow: 'inset 85px 0 110px -15px rgba(255, 32, 78, 0.55)',
                  animation: 'vcBustedRed 0.54s linear infinite',
                }}
              />
              <div
                className="fixed inset-0 pointer-events-none"
                style={{
                  background:
                    'radial-gradient(ellipse at 88% 50%, rgba(0, 180, 255, 0.44) 0%, rgba(0, 180, 255, 0) 56%)',
                  boxShadow: 'inset -85px 0 110px -15px rgba(0, 180, 255, 0.58)',
                  animation: 'vcBustedBlue 0.54s linear infinite',
                }}
              />
            </>
          )}

          {/* Centered Iconic 1986 Cinema Band */}
          <div
            className="relative w-full max-w-3xl py-7 px-6 flex flex-col items-center text-center"
            style={{
              background:
                cinematicBanner.type === 'wasted'
                  ? 'linear-gradient(90deg, rgba(15, 5, 18, 0) 0%, rgba(15, 5, 18, 0.80) 18%, rgba(15, 5, 18, 0.80) 82%, rgba(15, 5, 18, 0) 100%)'
                  : 'linear-gradient(90deg, rgba(6, 12, 28, 0) 0%, rgba(6, 12, 28, 0.84) 18%, rgba(6, 12, 28, 0.84) 82%, rgba(6, 12, 28, 0) 100%)',
              borderTop:
                cinematicBanner.type === 'wasted'
                  ? '1px solid rgba(255, 95, 162, 0.55)'
                  : '1px solid rgba(0, 240, 255, 0.60)',
              borderBottom:
                cinematicBanner.type === 'wasted'
                  ? '1px solid rgba(255, 95, 162, 0.55)'
                  : '1px solid rgba(255, 216, 77, 0.60)',
              animation: 'vcBannerZoom 0.45s cubic-bezier(0.16, 1, 0.3, 1) forwards',
            }}
          >
            {cinematicBanner.type === 'busted' && (
              <div className="mb-1 font-mono text-xs font-bold uppercase tracking-[0.38em] text-[#ffd84d] vc-outline-sm">
                SOLMAR POLICE DEPARTMENT
              </div>
            )}

            {cinematicBanner.type === 'wasted' ? (
              <div
                className="font-script whitespace-nowrap text-5xl sm:text-7xl md:text-8xl vc-outline leading-tight tracking-wide"
                style={{
                  color: '#ff5b99',
                  textShadow:
                    '0 0 24px rgba(255, 42, 133, 0.95), 0 0 56px rgba(255, 112, 166, 0.58), -3px -3px 0 #090612, 3px -3px 0 #090612, -3px 3px 0 #090612, 3px 3px 0 #090612, 0 8px 26px rgba(0, 0, 0, 0.88)',
                }}
              >
                {cinematicBanner.title || 'KNOCKED OUT'}
              </div>
            ) : (
              <div
                className="font-display whitespace-nowrap text-4xl sm:text-6xl md:text-7xl font-black uppercase tracking-[0.14em] vc-outline leading-tight"
                style={{
                  color: '#00f0ff',
                  textShadow:
                    '0 0 22px rgba(0, 240, 255, 0.95), 0 0 50px rgba(255, 216, 77, 0.58), -3px -3px 0 #090612, 3px -3px 0 #090612, -3px 3px 0 #090612, 3px 3px 0 #090612, 0 8px 26px rgba(0, 0, 0, 0.88)',
                }}
              >
                {cinematicBanner.title || 'ARRESTED'}
              </div>
            )}

            {cinematicBanner.subtitle && (
              <div
                className="mt-4 px-5 py-2 rounded-full border"
                style={
                  cinematicBanner.type === 'wasted'
                    ? {
                        backgroundColor: 'rgba(15, 5, 18, 0.90)',
                        borderColor: 'rgba(255, 95, 162, 0.65)',
                        boxShadow: '0 0 22px rgba(255, 42, 133, 0.35)',
                      }
                    : {
                        backgroundColor: 'rgba(6, 12, 28, 0.90)',
                        borderColor: 'rgba(255, 216, 77, 0.70)',
                        boxShadow: '0 0 22px rgba(0, 240, 255, 0.38)',
                      }
                }
              >
                <span
                  className={`font-display text-xs sm:text-sm font-bold uppercase tracking-[0.16em] ${
                    cinematicBanner.type === 'wasted' ? 'text-pink-100' : 'text-[#ffd84d]'
                  }`}
                >
                  {cinematicBanner.subtitle}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* FALLBACK ARRESTED / KNOCKED OUT OVERLAY (if wastedState active without cinematicBanner) */}
      {wastedState.seconds > 0 && !cinematicBanner && (
        <div
          className="fixed inset-0 z-30 flex flex-col items-center justify-center"
          style={{ backgroundColor: 'rgba(26, 5, 24, 0.72)' }}
        >
          <div
            className={`font-display text-5xl sm:text-7xl font-black uppercase tracking-widest ${
              wastedState.busted ? 'text-[#00f0ff] neon-text-cyan' : 'text-[#ff2a85] neon-text-pink'
            }`}
          >
            {wastedState.busted ? 'ARRESTED' : 'KNOCKED OUT'}
          </div>
          <div className="mt-3 px-4 py-1.5 rounded-full bg-black/60 border border-[#00f0ff]/40 font-mono text-sm text-cyan-200">
            Respawning at Palmetto Beach in {wastedState.seconds}s...
          </div>
        </div>
      )}
    </div>
  );
}
