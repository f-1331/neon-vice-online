import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Car,
  Check,
  Compass,
  Crosshair,
  Crown,
  FastForward,
  Flame,
  Heart,
  Link2,
  Lock,
  Map as MapIcon,
  MapPin,
  Maximize2,
  MessageSquare,
  Moon,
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
  Wifi,
  Zap,
} from 'lucide-react';
import Minimap from './Minimap';
import { CharacterPortrait } from './StoryModal';
import { CAR_DEALERSHIPS, GAS_STATIONS, getDistrictAt } from '../config/worldData';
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

      // 1. Subtle topographic green/amber contour rings for Mt. Vice Highlands when near northern highland sector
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

      // 2b. 10 Vice Petrol & Metan-Gaz Stations (emerald dots) + 2 Car Dealerships (cyan diamonds)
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
  { id: 'pistol', key: '2', label: '9mm' },
  { id: 'smg', key: '3', label: 'SMG' },
  { id: 'shotgun', key: '4', label: 'Shotgun' },
  { id: 'rpg', key: '5', label: 'RPG' },
  { id: 'sniper', key: '6', label: 'Sniper' },
];

function computeViceCriminalRating({
  cash = 0,
  kills = 0,
  storyIndex = 0,
  storyCompletedAll = false,
  packagesCount = 0,
  propertiesCount = 0,
  secretsCount = 0,
}) {
  const storyDone = storyCompletedAll ? 7 : Math.min(7, Math.max(0, storyIndex || 0));
  const completionPct = Math.min(
    100,
    Math.round(
      (storyDone / 7) * 35 +
        (Math.min(30, packagesCount || 0) / 30) * 25 +
        (Math.min(9, propertiesCount || 0) / 9) * 25 +
        (Math.min(7, secretsCount || 0) / 7) * 15
    )
  );
  const score =
    Math.floor((cash || 0) / 250) +
    (kills || 0) * 18 +
    storyDone * 90 +
    (packagesCount || 0) * 25 +
    (propertiesCount || 0) * 110 +
    (secretsCount || 0) * 45;

  let rank = 'Street Thug';
  if (score >= 4500) rank = 'Godfather 1986';
  else if (score >= 3200) rank = 'Don of Vice City';
  else if (score >= 2200) rank = 'Neon Kingpin';
  else if (score >= 1400) rank = 'Vice Underboss';
  else if (score >= 800) rank = 'Syndicate Capo';
  else if (score >= 400) rank = 'Street Enforcer';
  else if (score >= 150) rank = 'Vice Hustler';

  return { rank, completionPct, score };
}

function getOrdinalSuffix(n) {
  const num = Math.abs(Math.floor(Number(n) || 1));
  const mod100 = num % 100;
  if (mod100 >= 11 && mod100 <= 13) return 'th';
  if (num % 10 === 1) return 'st';
  if (num % 10 === 2) return 'nd';
  if (num % 10 === 3) return 'rd';
  return 'th';
}

function getActionTagBadgeClass(tag) {
  switch (tag) {
    case 'BOSS FIGHT':
      return 'bg-red-500/30 border-red-400/80 text-red-200';
    case 'BANK HEIST':
      return 'bg-amber-400/20 border-[#ffd84d]/80 text-[#ffd84d]';
    case 'AI RACE':
      return 'bg-[#00f0ff]/20 border-[#00f0ff]/80 text-[#80ecff]';
    case 'CONVOY CHASE':
      return 'bg-orange-500/20 border-orange-400/80 text-orange-200';
    case 'ASSAULT':
      return 'bg-fuchsia-500/20 border-fuchsia-400/80 text-fuchsia-200';
    case 'GUNFIGHT':
      return 'bg-[#ff2a85]/20 border-[#ff5fa2]/80 text-pink-200';
    case 'AMBUSH':
    default:
      return 'bg-[#ff2a85]/20 border-[#ff5fa2]/80 text-pink-200';
  }
}

function ViceWeaponIcon({ weaponId, driving }) {
  if (driving) {
    return (
      <svg viewBox="0 0 64 64" className="w-12 h-12 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
        <circle cx="32" cy="32" r="20" fill="none" stroke="#ff70b8" strokeWidth="5" />
        <circle cx="32" cy="32" r="5" fill="#7ee8fa" />
        <line x1="14" y1="32" x2="50" y2="32" stroke="#ff70b8" strokeWidth="4" />
        <line x1="32" y1="32" x2="32" y2="50" stroke="#ff70b8" strokeWidth="4" />
      </svg>
    );
  }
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
        {/* Long Precision PSG-1 Barrel + Muzzle Brake */}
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
  const [missionBannerTitle, setMissionBannerTitle] = useState('');
  const inputRef = useRef(null);
  const feedRef = useRef(null);

  useEffect(() => {
    if (storyDialogue?.type === 'started' && storyDialogue?.chapter?.title) {
      setMissionBannerTitle(storyDialogue.chapter.title);
      const t = setTimeout(() => setMissionBannerTitle(''), 3600);
      return () => clearTimeout(t);
    }
    setMissionBannerTitle('');
    return undefined;
  }, [storyDialogue]);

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

  useEffect(() => {
    if (chatOpen) setTimeout(() => inputRef.current?.focus(), 0);
  }, [chatOpen]);

  useEffect(() => {
    if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight;
  }, [messages]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (text) onSendChat(text);
    setDraft('');
    onCloseChat();
  };

  const health = selfPlayer?.health ?? 100;
  const armor = selfPlayer?.armor ?? 0;
  const cash = selfPlayer?.cash ?? 500;
  const wantedStars = selfPlayer?.wantedStars ?? 0;
  const isHost = roomMeta?.hostId && selfPlayer?.id === roomMeta.hostId;
  const weapon = radarData?.weapon || { id: 'fists', name: 'Fists', slot: 1, ammo: Infinity, magSize: 0 };
  const driving = radarData?.driving;
  const stamina = Math.max(0, Math.min(100, Math.round(radarData?.stamina ?? 100)));
  const staminaExhausted = Boolean(radarData?.staminaExhausted);
  const superSprinting = Boolean(radarData?.superSprinting);
  const nearbyVehicle = radarData?.nearbyVehicle;
  const frame = hud || radarData;
  const mission = frame?.mission;
  const missionHud = frame?.missionHud || null;
  const sideJob = frame?.sideJob;
  const introActive = Boolean(frame?.introActive);
  const activeGps = customWaypoint || frame?.customWaypoint || null;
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
  const hasTopCenterAction = Boolean(bossHud || holdProgress !== null || rampageHud || bustProgress > 0);
  const anyModalOpen = Boolean(paused || shopOpen || mapOpen || storyOpen);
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
        : 'Vice City')
    : '';
  const sideJobNumber = sideJob ? sideJob.level ?? sideJob.fare ?? sideJob.count ?? 1 : 1;
  const sideJobTimeLeft =
    sideJob && sideJob.timeLeft != null ? Math.max(0, Math.ceil(sideJob.timeLeft)) : null;
  const fpsValue = radarData?.fps ?? 60;
  const activeGraphics = radarData?.graphicsQuality || graphics || 'balanced';
  const qualityTag = activeGraphics === 'low' ? 'LOW' : activeGraphics === 'high' ? 'HIGH' : 'BAL';
  const fpsToneClass =
    fpsValue >= 50
      ? 'text-emerald-300 border-emerald-400/50 bg-emerald-500/10 hover:bg-emerald-500/20'
      : fpsValue >= 35
      ? 'text-amber-300 border-amber-400/50 bg-amber-500/10 hover:bg-amber-500/20'
      : 'text-rose-300 border-rose-400/50 bg-rose-500/10 hover:bg-rose-500/20';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* RED DAMAGE FLASH */}
      <div
        className={`fixed inset-0 transition-opacity duration-200 ${damageFlash ? 'opacity-100' : 'opacity-0'}`}
        style={{ boxShadow: 'inset 0 0 110px 35px rgba(255, 25, 85, 0.75)' }}
      />

      {/* DEEP UNDERWATER SUBMERGED BLUE SCREEN TINT */}
      {radarData?.isSubmerged && !anyModalOpen && !introActive && (
        <div
          className="pointer-events-none fixed inset-0 z-10 transition-opacity duration-300"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(4, 52, 82, 0.28) 0%, rgba(2, 28, 56, 0.62) 100%)',
            boxShadow: 'inset 0 0 120px 28px rgba(0, 185, 225, 0.35)',
          }}
        />
      )}

      {/* TROPICAL MIAMI STORM LIGHTNING FLASH */}
      {(radarData?.lightningFlash || 0) > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0 z-30"
          style={{
            backgroundColor: `rgba(224, 242, 254, ${Math.min(0.42, (radarData?.lightningFlash || 0) * 0.48).toFixed(3)})`,
          }}
        />
      )}

      {/* NITRO HIGH-SPEED RADIAL CYAN/PINK EDGE VIGNETTE */}
      <div
        className={`fixed inset-0 pointer-events-none transition-opacity duration-300 ${
          driving?.nitroActive && driving.kmh > 105 && !introActive && !anyModalOpen
            ? 'opacity-100'
            : 'opacity-0'
        }`}
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(0, 240, 255, 0) 52%, rgba(0, 240, 255, 0.22) 82%, rgba(255, 42, 133, 0.36) 100%)',
          boxShadow:
            'inset 0 0 95px 18px rgba(0, 240, 255, 0.35), inset 0 0 150px 32px rgba(255, 42, 133, 0.28)',
        }}
      />

      {/* TOP-LEFT: Ultra-clean Vice City Chat + Compact Mission Card (unobtrusive, leaves 90% screen pure 3D Miami!) */}
      {!introActive && (
      <div className="absolute top-12 left-4 w-60 lg:w-68 max-w-[calc(100vw-2rem)] space-y-1.5">
        <div>
          <div
            ref={feedRef}
            className={`max-h-36 overflow-y-auto space-y-1 rounded-xl px-3 py-2 transition backdrop-blur-md ${
              chatOpen
                ? 'border border-[#00f0ff]/60 pointer-events-auto'
                : 'border border-white/15'
            }`}
            style={{ backgroundColor: chatOpen ? 'rgba(9, 6, 22, 0.92)' : 'rgba(9, 6, 22, 0.78)' }}
          >
            {messages.length === 0 ? (
              <div className="text-xs text-white/50">
                <span className="font-mono text-cyan-300">M</span> Map &bull;{' '}
                <span className="font-mono text-cyan-300">Q</span> Story &bull;{' '}
                <span className="font-mono text-cyan-300">F</span> Car &bull;{' '}
                <span className="font-mono text-cyan-300">B</span> Shop &bull;{' '}
                <span className="font-mono text-cyan-300">T</span> Chat
              </div>
            ) : (
              messages.map((m) =>
                m.system ? (
                  <div key={m.id} className="text-xs text-[#ffb347] leading-snug">
                    &bull; {m.text}
                  </div>
                ) : (
                  <div key={m.id} className="text-xs leading-snug break-words">
                    {m.isHost && (
                      <span className="inline-block mr-1 text-[10px] font-bold text-[#ffb347]">
                        [HOST]
                      </span>
                    )}
                    <span className="font-semibold text-[#00f0ff]">{m.senderName}: </span>
                    <span className="text-white/90">{m.text}</span>
                  </div>
                )
              )
            )}
          </div>

          {chatOpen ? (
            <form
              onSubmit={handleSubmit}
              className="pointer-events-auto mt-1.5 flex items-center gap-1.5 rounded-xl bg-[#090616]/90 border border-[#ff2a85]/60 p-1.5 backdrop-blur-md"
            >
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
                className="flex-1 bg-transparent px-2 py-1 text-xs text-white placeholder-white/40 focus:outline-none"
              />
              <button
                type="submit"
                className="p-1.5 rounded-lg bg-[#ff2a85] hover:bg-[#ff4294] text-white transition"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          ) : (
            <div
              className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-white/20 shadow-md backdrop-blur-md text-[10px] text-white"
              style={{ backgroundColor: 'rgba(9, 6, 22, 0.90)' }}
            >
              <MessageSquare className="w-3 h-3 text-[#00f0ff] shrink-0" />
              <span>
                <span className="font-mono font-bold text-[#7ee8fa]">M</span> Map &bull;{' '}
                <span className="font-mono font-bold text-[#7ee8fa]">Q</span> Story &bull;{' '}
                <span className="font-mono font-bold text-[#7ee8fa]">B</span> Shop &bull;{' '}
                <span className="font-mono font-bold text-[#7ee8fa]">F</span> Car &bull;{' '}
                <span className="font-mono font-bold text-[#7ee8fa]">V</span> Cam &bull;{' '}
                <span className="font-mono font-bold text-[#7ee8fa]">K</span> Rain &bull;{' '}
                <span className="font-mono font-bold text-[#7ee8fa]">J</span> Radio &bull;{' '}
                <span className="font-mono font-bold text-[#7ee8fa]">T</span> Chat &bull;{' '}
                <span className="font-mono font-bold text-[#7ee8fa]">N</span> Mute
              </span>
            </div>
          )}
        </div>

        {/* Active Story Mission Tracker Card (Multi-Stage + Action Tag) */}
        {mission && (
          <div
            className="rounded-xl border border-[#ffb347]/70 backdrop-blur-md p-2.5 shadow-lg"
            style={{ backgroundColor: 'rgba(9, 6, 22, 0.88)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-display font-bold uppercase tracking-wider text-[#ffb347]">
              <span className="flex items-center gap-1 min-w-0 truncate">
                <Compass className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  Ch.{mission.number}/{mission.total}: {mission.title}
                </span>
              </span>
              {mission.timeLeft !== null && (
                <span className="font-mono px-1.5 py-0.5 rounded bg-[#ff2a85]/30 text-pink-200 shrink-0">
                  {mission.timeLeft}s
                </span>
              )}
            </div>
            {(missionActionTag || missionTotalStages > 1) && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {missionActionTag && (
                  <span
                    className={`px-1.5 py-0.5 rounded border text-[9px] font-display font-black uppercase tracking-wider leading-none ${getActionTagBadgeClass(
                      missionActionTag
                    )}`}
                  >
                    {missionActionTag}
                  </span>
                )}
                <span className="px-1.5 py-0.5 rounded border border-[#00f0ff]/60 bg-[#00f0ff]/10 font-mono text-[9px] font-bold uppercase tracking-wider text-[#80ecff] leading-none">
                  STAGE {missionStageNum}/{missionTotalStages}
                </span>
              </div>
            )}
            <div className="mt-1.5 flex items-start justify-between gap-2 text-xs text-white/95 leading-snug">
              <span className="line-clamp-2 pr-1">{missionStageObjective}</span>
              <span className="font-mono text-[11px] font-bold text-[#00f0ff] shrink-0">
                {mission.distMeters}m
              </span>
            </div>
          </div>
        )}

        {/* Live Vice Challenge Tracker + Active Tactical Buff Pills */}
        {!anyModalOpen && (radarData?.challenge || (radarData?.bodyguardSec || 0) > 0 || (radarData?.colaBuffSec || 0) > 0) && (
          <div className="space-y-1.5">
            {radarData?.challenge && (() => {
              const ch = radarData.challenge;
              const cur = Math.max(0, Number(ch.cur ?? ch.current ?? ch.progress ?? 0));
              const goal = Math.max(1, Number(ch.goal ?? ch.target ?? 1));
              const pct = Math.max(0, Math.min(100, Math.round((cur / goal) * 100)));
              const reward = Number(ch.reward ?? 0);
              const unit = ch.unit || '';
              return (
                <div
                  className="rounded-xl border border-[#ffd84d]/70 backdrop-blur-md p-2.5 shadow-lg"
                  style={{
                    backgroundColor: 'rgba(18, 8, 28, 0.86)',
                    boxShadow: '0 0 18px rgba(255, 216, 77, 0.22)',
                  }}
                >
                  <div className="flex items-center justify-between gap-1.5 text-[10px] font-display font-black uppercase tracking-wider">
                    <span className="text-[#ffd84d] truncate">⚡ LIVE VICE CHALLENGE</span>
                    {reward > 0 && (
                      <span className="font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 shrink-0">
                        +${reward.toLocaleString()}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-xs text-white/95">
                    <span className="truncate font-semibold">{ch.title || ch.name}</span>
                    <span className="font-mono text-[11px] font-bold text-[#ff70b8] shrink-0 tabular-nums">
                      {Math.min(Math.round(cur), goal)}{unit}/{goal}{unit}
                    </span>
                  </div>
                  <div className="mt-1.5 w-full h-1.5 rounded-full bg-black/75 border border-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{
                        width: `${pct}%`,
                        background: 'linear-gradient(90deg, #ffd84d 0%, #ff5fa2 100%)',
                        boxShadow: '0 0 8px rgba(255, 95, 162, 0.75)',
                      }}
                    />
                  </div>
                </div>
              );
            })()}

            {((radarData?.bodyguardSec || 0) > 0 || (radarData?.colaBuffSec || 0) > 0) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {(radarData?.bodyguardSec || 0) > 0 && (
                  <span
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-emerald-400/80 text-[10px] font-display font-black uppercase tracking-wider text-emerald-200 backdrop-blur-md"
                    style={{
                      backgroundColor: 'rgba(6, 36, 24, 0.90)',
                      boxShadow: '0 0 14px rgba(16, 185, 129, 0.45)',
                    }}
                  >
                    🕶️ LANCE BODYGUARD: {Math.ceil(radarData.bodyguardSec)}s
                  </span>
                )}
                {(radarData?.colaBuffSec || 0) > 0 && (
                  <span
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#00f0ff]/80 text-[10px] font-display font-black uppercase tracking-wider text-[#80ecff] backdrop-blur-md"
                    style={{
                      backgroundColor: 'rgba(6, 28, 42, 0.90)',
                      boxShadow: '0 0 14px rgba(0, 240, 255, 0.40)',
                    }}
                  >
                    ⚡ VICE COLA +25% SPD: {Math.ceil(radarData.colaBuffSec)}s
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Active Side Job Card (Taxi Fare / Vigilante / Mr. Black Payphone Contract) */}
        {sideJob && (
          <div
            className={`rounded-xl border backdrop-blur-md p-2.5 shadow-lg ${
              sideJob.kind === 'taxi'
                ? 'border-yellow-400/80'
                : sideJob.kind === 'hit'
                  ? 'border-[#00f0ff]/80'
                  : 'border-rose-500/80'
            }`}
            style={{
              backgroundColor:
                sideJob.kind === 'taxi'
                  ? 'rgba(30, 22, 6, 0.88)'
                  : sideJob.kind === 'hit'
                    ? 'rgba(6, 28, 42, 0.90)'
                    : 'rgba(26, 8, 24, 0.88)',
              boxShadow:
                sideJob.kind === 'hit'
                  ? '0 0 16px rgba(0, 240, 255, 0.35), inset 0 0 0 1px rgba(0, 240, 255, 0.30)'
                  : sideJob.kind === 'vigilante'
                    ? '0 0 14px rgba(59, 130, 246, 0.35), inset 0 0 0 1px rgba(59, 130, 246, 0.35)'
                    : undefined,
            }}
          >
            <div className="flex items-center justify-between gap-2 text-[10px] font-display font-black uppercase tracking-wider">
              {sideJob.kind === 'taxi' ? (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-yellow-400/20 border border-yellow-400/60 text-yellow-300">
                  🚕 TAXI FARE #{sideJobNumber}
                </span>
              ) : sideJob.kind === 'courier' ? (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-400/20 border border-emerald-400/70 text-emerald-200">
                  🍕 COURIER #{sideJobNumber}
                </span>
              ) : sideJob.kind === 'hit' ? (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-cyan-400/20 border border-[#00f0ff]/70 text-[#80ecff]">
                  ☎ MR. BLACK HIT #{sideJobNumber}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/20 border border-sky-400/70 text-rose-200">
                  🚨 VIGILANTE LV.{sideJobNumber}
                </span>
              )}
              {sideJobTimeLeft !== null && (
                <span
                  className={`font-mono px-1.5 py-0.5 rounded font-bold ${
                    sideJob.kind === 'taxi'
                      ? 'bg-yellow-400/20 text-yellow-200'
                      : sideJob.kind === 'courier'
                        ? 'bg-emerald-500/30 text-emerald-200'
                        : sideJob.kind === 'hit'
                          ? 'bg-cyan-500/30 text-cyan-200'
                          : 'bg-sky-500/30 text-sky-200'
                  }`}
                >
                  {sideJobTimeLeft}s
                </span>
              )}
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs text-white/90">
              <span className="truncate pr-2 font-medium">{sideJobLabel}</span>
              <span
                className={`font-mono text-[11px] font-bold shrink-0 ${
                  sideJob.kind === 'taxi'
                    ? 'text-yellow-300'
                    : sideJob.kind === 'courier'
                      ? 'text-emerald-300'
                      : sideJob.kind === 'hit'
                        ? 'text-[#00f0ff]'
                        : 'text-sky-300'
                }`}
              >
                {sideJobDist}m
              </span>
            </div>
          </div>
        )}

        {/* Active Custom GPS Waypoint Tracker */}
        {activeGps && radarData?.self && (
          <div
            className="rounded-xl border border-[#ff2e97]/60 backdrop-blur-md px-2.5 py-1.5 shadow-lg flex items-center justify-between text-xs"
            style={{ backgroundColor: 'rgba(9, 6, 22, 0.86)' }}
          >
            <span className="inline-flex items-center gap-1.5 truncate pr-2 text-pink-200 font-medium">
              <MapPin className="w-3.5 h-3.5 text-[#ff2e97] shrink-0" />
              <span className="truncate">{activeGps.label}</span>
            </span>
            <span className="font-mono text-[11px] text-[#ff70b8] shrink-0">
              {Math.round(Math.hypot(activeGps.x - radarData.self.x, activeGps.z - radarData.self.z))}m
            </span>
          </div>
        )}

        {/* Active Cheat Code Pills */}
        {(radarData?.activeCheats?.seaways ||
          radarData?.activeCheats?.flyingCars ||
          radarData?.activeCheats?.nutterTools) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {radarData.activeCheats.seaways && (
              <span
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-[#00f0ff]/80 text-[10px] font-display font-black uppercase tracking-wider text-[#80ecff] shadow-neon-cyan backdrop-blur-md"
                style={{ backgroundColor: 'rgba(6, 26, 46, 0.90)' }}
              >
                SEAWAYS
              </span>
            )}
            {radarData.activeCheats.flyingCars && (
              <span
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-[#ff5fa2]/80 text-[10px] font-display font-black uppercase tracking-wider text-[#ffb3d9] shadow-neon-pink backdrop-blur-md"
                style={{ backgroundColor: 'rgba(38, 10, 44, 0.90)' }}
              >
                FLYING CARS
              </span>
            )}
            {radarData.activeCheats.nutterTools && (
              <span
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-[#ffd84d]/80 text-[10px] font-display font-black uppercase tracking-wider text-[#ffd84d] shadow-lg backdrop-blur-md"
                style={{ backgroundColor: 'rgba(42, 26, 8, 0.90)' }}
              >
                NUTTERTOOLS
              </span>
            )}
          </div>
        )}

        {/* Kill Feed */}
        {killFeed.length > 0 && (
          <div className="space-y-1">
            {killFeed.map((k) => (
              <div
                key={k.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#090616]/90 border border-[#ff2a85]/50 text-xs backdrop-blur-md"
              >
                <Skull className="w-3.5 h-3.5 text-[#ff2a85] shrink-0" />
                <span className="font-semibold text-[#00f0ff]">{k.killerName}</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-[#ffb347]">
                  {k.weapon}
                </span>
                <span className="font-semibold text-pink-200">{k.victimName}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      )}

      {/* TOP-CENTER: Google Maps-Style Live Turn-by-Turn GPS Navigation Pill (when Custom GPS Pin is set) */}
      {customWaypoint &&
        radarData?.gpsRoute &&
        !introActive &&
        !anyModalOpen &&
        !radarData?.sniperZoom &&
        wastedState.seconds === 0 && (
          <div className="pointer-events-auto fixed left-1/2 -translate-x-1/2 top-14 z-20 flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl border-2 border-[#ff2e97]/80 shadow-xl backdrop-blur-md max-w-[92vw]"
            style={{
              backgroundColor: 'rgba(13, 6, 28, 0.92)',
              boxShadow: '0 0 22px rgba(255, 46, 151, 0.35), 0 0 12px rgba(0, 240, 255, 0.25)',
            }}
          >
            <div className="w-8 h-8 rounded-lg bg-[#ff2e97]/25 border border-[#ff5fa2]/80 flex items-center justify-center text-base font-black text-[#80ecff] shrink-0">
              {radarData.gpsRoute.nextTurn?.action === 'left'
                ? '↰'
                : radarData.gpsRoute.nextTurn?.action === 'right'
                  ? '↱'
                  : radarData.gpsRoute.nextTurn?.action === 'uturn'
                    ? '↩'
                    : radarData.gpsRoute.nextTurn?.action === 'arrive'
                      ? '🏁'
                      : '↑'}
            </div>
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-2 text-[11px] font-display font-bold text-white truncate">
                <span className="truncate">
                  {radarData.gpsRoute.nextTurn?.label || `Route to ${customWaypoint.label}`}
                </span>
                {radarData.gpsRoute.nextTurn?.distMeters > 0 && (
                  <span className="font-mono text-[#ffd84d] shrink-0">
                    in {radarData.gpsRoute.nextTurn.distMeters}m
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-[10px] font-mono text-cyan-200 mt-0.5 truncate">
                <span className="text-pink-300 font-semibold truncate">{customWaypoint.label}</span>
                <span>&bull;</span>
                <span className="text-[#80ecff] font-bold shrink-0">
                  {radarData.gpsRoute.totalMeters}m
                </span>
                <span>&bull;</span>
                <span className="text-emerald-300 shrink-0">~{radarData.gpsRoute.etaSec}s</span>
              </div>
            </div>
            {onClearWaypoint && (
              <button
                type="button"
                onClick={onClearWaypoint}
                className="ml-1 px-1.5 py-0.5 rounded-md bg-white/10 hover:bg-rose-500/40 text-white/80 hover:text-white text-xs font-bold transition shrink-0"
                title="Clear GPS Route"
              >
                ×
              </button>
            )}
          </div>
        )}

      {/* TOP-CENTER: Toast Notification Only (zero overlap with GPS bar, VIP header, or top-right server bar!) */}
      {toastText && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 flex flex-col items-center ${
            radioBanner && !introActive && !anyModalOpen
              ? 'top-3'
              : (customWaypoint && radarData?.gpsRoute) || radarData?.inMalibuVip
                ? 'top-28'
                : 'top-14'
          }`}
        >
          <div
            className="px-4 py-1.5 rounded-full border border-[#ff5fa2]/80 text-xs font-display font-bold tracking-wide text-[#ffd84d] shadow-xl backdrop-blur-md"
            style={{ backgroundColor: 'rgba(9, 6, 22, 0.92)' }}
          >
            {toastText}
          </div>
        </div>
      )}

      {/* TOP-CENTER ACTION MISSION WIDGETS: Boss Health Bar, Bank Vault Crack Meter & Rampage Frenzy (hidden while scoped) */}
      {hasTopCenterAction && !introActive && !anyModalOpen && !radarData?.sniperZoom && wastedState.seconds === 0 && (
        <div
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 w-[380px] max-w-[calc(100vw-2rem)] transition-all duration-200 ${
            radioBanner
              ? 'top-44'
              : missionBannerTitle || cinematicBanner?.type === 'mission_passed'
              ? 'top-48'
              : toastText
              ? 'top-24'
              : 'top-14'
          }`}
        >
          {/* BUSTED ARREST WARNING BAR */}
          {bustProgress > 0 && (
            <div
              className="w-full rounded-xl border-2 border-rose-500/90 px-3.5 py-2.5 backdrop-blur-md animate-pulse"
              style={{
                backgroundColor: 'rgba(20, 6, 28, 0.92)',
                boxShadow:
                  '0 0 26px rgba(255, 30, 66, 0.65), 0 0 18px rgba(0, 162, 255, 0.55), inset 0 0 12px rgba(255, 30, 66, 0.25)',
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="font-display text-xs font-black uppercase tracking-wider text-white">
                  🚨 VCPD ARRESTING — RUN OR DRIVE AWAY!
                </span>
                <span className="font-mono text-xs font-black tabular-nums text-[#80ecff] shrink-0">
                  {Math.round(bustProgress * 100)}%
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-black/80 border border-sky-400/60 overflow-hidden p-0.5">
                <div
                  className="h-full rounded-full transition-all duration-100"
                  style={{
                    width: `${Math.round(bustProgress * 100)}%`,
                    background:
                      'linear-gradient(90deg, #ff1e42 0%, #ff2a85 45%, #00a2ff 100%)',
                    boxShadow: '0 0 12px rgba(0, 162, 255, 0.85)',
                  }}
                />
              </div>
            </div>
          )}

          {/* Boss / Convoy Target Health Bar */}
          {bossHud && (
            <div
              className="w-full rounded-xl border-2 border-[#ffd84d]/80 px-3.5 py-2.5 backdrop-blur-md"
              style={{
                backgroundColor: 'rgba(26, 6, 16, 0.92)',
                boxShadow:
                  '0 0 24px rgba(239, 68, 68, 0.50), inset 0 0 14px rgba(255, 216, 77, 0.16)',
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1.5 font-display text-xs font-black uppercase tracking-widest text-[#ffd84d] truncate">
                  <Skull className="w-4 h-4 text-red-400 shrink-0" />
                  <span className="truncate">{bossHud.name}</span>
                </span>
                <span className="font-mono text-xs font-black tabular-nums text-red-200 shrink-0">
                  {Math.max(0, Math.round(bossHud.hp))} / {bossHud.maxHp} HP
                </span>
              </div>
              <div className="w-full h-3.5 rounded-full bg-black/80 border border-[#ffd84d]/50 overflow-hidden p-0.5">
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, (bossHud.hp / bossHud.maxHp) * 100)
                    )}%`,
                    background:
                      'linear-gradient(90deg, #dc2626 0%, #ef4444 55%, #f59e0b 85%, #ffd84d 100%)',
                    boxShadow: '0 0 12px rgba(239, 68, 68, 0.85)',
                  }}
                />
              </div>
            </div>
          )}

          {/* Bank Vault Hold Progress Bar */}
          {holdProgress !== null && (
            <div
              className="w-full rounded-xl border-2 border-[#ffd84d]/90 px-3.5 py-2.5 backdrop-blur-md"
              style={{
                backgroundColor: 'rgba(28, 18, 6, 0.92)',
                boxShadow:
                  '0 0 26px rgba(255, 216, 77, 0.45), inset 0 0 14px rgba(255, 216, 77, 0.18)',
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="font-display text-xs font-black uppercase tracking-wider text-[#ffd84d]">
                  🔓 CRACKING BANK VAULT &mdash; {Math.round(holdProgress)}%
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-black/80 border border-[#ffd84d]/50 overflow-hidden p-0.5">
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{
                    width: `${Math.round(holdProgress)}%`,
                    background:
                      'linear-gradient(90deg, #f59e0b 0%, #ffd84d 60%, #fef08a 100%)',
                    boxShadow: '0 0 14px rgba(255, 216, 77, 0.85)',
                  }}
                />
              </div>
            </div>
          )}

          {/* Rampage Frenzy HUD */}
          {rampageHud && (
            <div
              className="w-full rounded-xl border-2 border-[#ff2a85]/90 px-3.5 py-2.5 backdrop-blur-md"
              style={{
                backgroundColor: 'rgba(34, 6, 22, 0.92)',
                boxShadow:
                  '0 0 26px rgba(255, 42, 133, 0.55), inset 0 0 14px rgba(255, 42, 133, 0.20)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xs sm:text-sm font-black uppercase tracking-wider text-[#ff70b8] animate-pulse">
                  💀 RAMPAGE: {rampageHud.kills} / {rampageHud.target} KILLS &bull;{' '}
                  {Math.max(0, Math.ceil(rampageHud.timeLeft))}s
                </span>
              </div>
              {rampageHud.name && (
                <div className="mt-1 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-pink-200/80">
                  <span className="truncate">{rampageHud.name}</span>
                  <span>
                    {Math.min(
                      100,
                      Math.round((rampageHud.kills / Math.max(1, rampageHud.target)) * 100)
                    )}
                    %
                  </span>
                </div>
              )}
              <div className="mt-1.5 w-full h-2 rounded-full bg-black/80 border border-[#ff2a85]/50 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-150"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((rampageHud.kills / Math.max(1, rampageHud.target)) * 100)
                    )}%`,
                    background: 'linear-gradient(90deg, #dc2626 0%, #ff2a85 60%, #ff70b8 100%)',
                    boxShadow: '0 0 10px rgba(255, 42, 133, 0.85)',
                  }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ICONIC 1986 GTA VICE CITY TOP-CENTER NEON RADIO STATION BANNER */}
      {radioBanner && !introActive && !anyModalOpen && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 pointer-events-none flex flex-col items-center px-4">
          <style>{`
            @keyframes vcRadioEq {
              0%, 100% { transform: scaleY(0.28); }
              50% { transform: scaleY(1); }
            }
          `}</style>
          <div
            className="px-6 py-2.5 rounded-2xl border backdrop-blur-md flex flex-col items-center text-center shadow-2xl"
            style={{
              backgroundColor: 'rgba(9, 6, 22, 0.86)',
              borderColor: radioBanner.color || '#ff5fa2',
              boxShadow: `0 0 24px ${radioBanner.color || '#ff5fa2'}55, inset 0 0 14px ${
                radioBanner.color || '#ff5fa2'
              }26`,
            }}
          >
            <div className="flex items-center gap-3">
              {radioBanner.id !== 'off' ? (
                <div className="flex items-end gap-1 h-5" aria-hidden="true">
                  {[
                    { dur: '0.52s', delay: '0s' },
                    { dur: '0.68s', delay: '0.12s' },
                    { dur: '0.46s', delay: '0.06s' },
                    { dur: '0.62s', delay: '0.18s' },
                    { dur: '0.55s', delay: '0.09s' },
                  ].map((bar, idx) => (
                    <span
                      key={idx}
                      className="w-1 h-5 rounded-full origin-bottom"
                      style={{
                        backgroundColor: radioBanner.color || '#ff5fa2',
                        boxShadow: `0 0 8px ${radioBanner.color || '#ff5fa2'}`,
                        animation: `vcRadioEq ${bar.dur} ease-in-out ${bar.delay} infinite`,
                      }}
                    />
                  ))}
                </div>
              ) : (
                <Radio className="w-4 h-4 text-slate-400" />
              )}
              <div
                className="font-script text-3xl sm:text-4xl vc-outline leading-none tracking-wide"
                style={{
                  color: radioBanner.color || '#ff5fa2',
                  textShadow: `0 0 14px ${radioBanner.color || '#ff5fa2'}99, -2px -2px 0 #090612, 2px -2px 0 #090612, -2px 2px 0 #090612, 2px 2px 0 #090612`,
                }}
              >
                {radioBanner.name}
              </div>
            </div>
            <div className="mt-1 flex items-center gap-2 text-[11px] font-display font-bold uppercase tracking-wider text-white/80">
              <span>{radioBanner.genre || 'Vice City FM'}</span>
              <span className="text-white/30">&bull;</span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-[#80ecff]">
                [J] Tune
              </span>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER: High-Contrast Mouse Lock Pill (never collides with top bar or archway!) */}
      {!pointerLocked && !anyModalOpen && !chatOpen && !introActive && !storyDialogue && wastedState.seconds === 0 && (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2">
          <button
            type="button"
            onClick={onRequestPointerLock}
            className="pointer-events-auto px-4 py-1.5 rounded-full border border-[#00f0ff]/80 hover:border-[#ff5fa2] text-[11px] font-display font-bold uppercase tracking-wider text-[#80ecff] hover:text-white shadow-neon-cyan backdrop-blur-md transition"
            style={{ backgroundColor: 'rgba(9, 6, 22, 0.90)' }}
          >
            Click to Lock Mouse &bull; Right-Drag Look
          </button>
        </div>
      )}

      {/* CLASSIC GTA VICE CITY UPPER-CENTER MISSION TITLE BANNER */}
      {missionBannerTitle && !anyModalOpen && !introActive && (
        <div
          className={`fixed inset-x-0 flex flex-col items-center pointer-events-none px-4 text-center ${
            radioBanner ? 'top-36' : 'top-24'
          }`}
        >
          <div className="text-[11px] font-display font-extrabold uppercase tracking-[0.35em] text-[#80ecff] vc-outline-sm">
            {storyDialogue?.chapter?.number ? `Chapter ${storyDialogue.chapter.number}` : 'Mission Started'}
          </div>
          <div className="mt-0.5 font-script text-5xl sm:text-6xl text-[#ff5fa2] vc-outline drop-shadow-[0_6px_24px_rgba(255,42,133,0.85)]">
            {missionBannerTitle}
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER: Parachute Skydiving Indicator Pill */}
      {radarData?.self?.parachute && !driving && !anyModalOpen && !chatOpen && !introActive && wastedState.seconds === 0 && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
            storyDialogue ? 'bottom-32' : !pointerLocked ? 'bottom-16' : 'bottom-8'
          }`}
        >
          <div
            className="px-4 py-1.5 rounded-full border-2 border-[#ff5fa2]/90 text-xs font-display font-bold tracking-wider text-[#ffd84d] backdrop-blur-md whitespace-nowrap"
            style={{
              backgroundColor: 'rgba(26, 8, 36, 0.90)',
              boxShadow: '0 0 20px rgba(255, 42, 133, 0.55)',
            }}
          >
            🪂 PARACHUTE GLIDE &bull; ALT {Math.max(0, Math.round(radarData.self.y || 0))}m &bull; WASD Steer
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER: Active Button-Controlled Swimming & O2 Oxygen Breath Bar */}
      {radarData?.self?.swimming && !driving && !anyModalOpen && !chatOpen && !introActive && wastedState.seconds === 0 && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
            storyDialogue ? 'bottom-32' : !pointerLocked ? 'bottom-16' : 'bottom-8'
          }`}
        >
          <div
            className={`px-4 py-2 rounded-2xl border-2 text-xs font-display font-bold tracking-wider backdrop-blur-md whitespace-nowrap flex flex-col items-center gap-1 ${
              (radarData.swimOxygen ?? 100) <= 30 || radarData.isSinking
                ? 'border-red-400/90 text-red-200 animate-pulse'
                : 'border-[#00f0ff]/80 text-[#80ecff] shadow-neon-cyan'
            }`}
            style={{
              backgroundColor:
                (radarData.swimOxygen ?? 100) <= 30 || radarData.isSinking
                  ? 'rgba(48, 8, 18, 0.92)'
                  : 'rgba(6, 32, 48, 0.90)',
            }}
          >
            <div>
              {radarData.isSinking
                ? '🫧 SINKING! HOLD [SPACE] TO RISE FOR AIR!'
                : '🌊 SWIMMING • [SPACE] Tread/Rise • [WASD] Swim • [C] Dive'}
            </div>
            <div className="w-56 flex items-center gap-2">
              <span className="font-mono text-[10px] text-white/80">O2 {radarData.swimOxygen ?? 100}%</span>
              <div className="flex-1 h-1.5 rounded-full bg-black/60 overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ${
                    (radarData.swimOxygen ?? 100) <= 30
                      ? 'bg-red-500'
                      : (radarData.swimOxygen ?? 100) <= 60
                        ? 'bg-amber-400'
                        : 'bg-[#00f0ff]'
                  }`}
                  style={{ width: `${Math.max(0, Math.min(100, radarData.swimOxygen ?? 100))}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER: Ringing Mr. Black Payphone Interaction Prompt */}
      {radarData?.nearPayphone && !driving && !anyModalOpen && !chatOpen && !introActive && wastedState.seconds === 0 && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
            storyDialogue ? 'bottom-36' : !pointerLocked ? 'bottom-20' : 'bottom-12'
          }`}
        >
          <div
            className="px-4 py-2 rounded-full border-2 border-[#00f0ff]/90 text-xs font-display font-bold tracking-wider text-[#80ecff] backdrop-blur-md whitespace-nowrap animate-pulse"
            style={{
              backgroundColor: 'rgba(6, 28, 42, 0.92)',
              boxShadow: '0 0 22px rgba(0, 240, 255, 0.55)',
            }}
          >
            ☎ Press <span className="text-[#ffd84d]">E</span> or <span className="text-[#ffd84d]">F</span> &bull; Answer Mr. Black&apos;s Payphone (+$650 Contract)
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER: 3D Vice Petrol & Metan-Gaz Refueling Station Prompt */}
      {radarData?.nearGasStation && !anyModalOpen && !chatOpen && !introActive && wastedState.seconds === 0 && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
            storyDialogue ? 'bottom-36' : !pointerLocked ? 'bottom-20' : 'bottom-12'
          }`}
        >
          <div
            className="px-4 py-2 rounded-full border-2 border-emerald-400/90 text-xs font-display font-bold tracking-wider text-emerald-100 backdrop-blur-md whitespace-nowrap"
            style={{
              backgroundColor: 'rgba(6, 28, 22, 0.94)',
              boxShadow: '0 0 22px rgba(16, 185, 129, 0.5)',
            }}
          >
            {radarData.nearGasStation.hasVehicle ? (
              radarData.nearGasStation.estCost > 0 ? (
                <>
                  ⛽ Press <span className="text-[#ffd84d]">E</span> or <span className="text-[#ffd84d]">R</span> &bull; Refuel {radarData.nearGasStation.fuelLabel} at {radarData.nearGasStation.name} (
                  <span className="text-emerald-300">${radarData.nearGasStation.estCost}</span>)
                </>
              ) : (
                <>⛽ {radarData.nearGasStation.name} &bull; Tank 100% Full!</>
              )
            ) : (
              <>⛽ {radarData.nearGasStation.name} &bull; Drive a vehicle here to refuel Benzin / Gaz / Dizel</>
            )}
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER: 3D Car Dealership Showroom Prompt */}
      {radarData?.nearDealership && !radarData?.nearGasStation && !anyModalOpen && !chatOpen && !introActive && wastedState.seconds === 0 && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
            storyDialogue ? 'bottom-36' : !pointerLocked ? 'bottom-20' : 'bottom-12'
          }`}
        >
          <div
            className="px-4 py-2 rounded-full border-2 border-[#00f0ff]/90 text-xs font-display font-bold tracking-wider text-cyan-100 backdrop-blur-md whitespace-nowrap"
            style={{
              backgroundColor: 'rgba(8, 22, 38, 0.94)',
              boxShadow: '0 0 22px rgba(0, 240, 255, 0.5)',
            }}
          >
            🚗 Press <span className="text-[#ffd84d]">E</span> or <span className="text-[#ffd84d]">F</span> &bull; Enter {radarData.nearDealership.name} (Buy Cars, SUVs, Bikes &amp; Aircraft)
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER: 3D Walk-Up AMMU-NATION Weapon Storefront Prompt */}
      {radarData?.nearAmmuNation && !radarData?.nearPayphone && !driving && !anyModalOpen && !chatOpen && !introActive && wastedState.seconds === 0 && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
            storyDialogue ? 'bottom-36' : !pointerLocked ? 'bottom-20' : 'bottom-12'
          }`}
        >
          <div
            className="px-4 py-2 rounded-full border-2 border-[#ff5fa2]/90 text-xs font-display font-bold tracking-wider text-pink-100 backdrop-blur-md whitespace-nowrap"
            style={{
              backgroundColor: 'rgba(34, 6, 24, 0.92)',
              boxShadow: '0 0 20px rgba(255, 42, 133, 0.5)',
            }}
          >
            🔫 Press <span className="text-[#ffd84d]">E</span> or <span className="text-[#ffd84d]">F</span> &bull; Enter {radarData.nearAmmuNation.name} (Weapons, Ammo &amp; Work Guide)
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER: Off-Road Street Race Registration Kiosk Prompt (Teleports to Starting Grid!) */}
      {radarData?.nearStreetRace && !radarData?.nearPayphone && !anyModalOpen && !chatOpen && !introActive && wastedState.seconds === 0 && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
            storyDialogue ? 'bottom-36' : !pointerLocked ? 'bottom-20' : 'bottom-12'
          }`}
        >
          <div
            className="px-4 py-2 rounded-full border-2 border-[#fde047]/90 text-xs font-display font-bold tracking-wider text-[#fde047] backdrop-blur-md whitespace-nowrap"
            style={{
              backgroundColor: 'rgba(14, 16, 42, 0.94)',
              boxShadow: '0 0 22px rgba(0, 240, 255, 0.48), 0 0 12px rgba(253, 224, 71, 0.35)',
            }}
          >
            🏁 Press <span className="text-white">E</span> or <span className="text-white">F</span> &bull; Enter {radarData.nearStreetRace.name}{' '}
            {(radarData.nearStreetRace.entryFee || 0) > 0 ? (
              <span className="text-emerald-300">
                (<span className="text-amber-200">Entry ${radarData.nearStreetRace.entryFee}</span> &rarr; Win +${radarData.nearStreetRace.reward})
              </span>
            ) : (
              <span>(+${radarData.nearStreetRace.reward})</span>
            )}{' '}
            &bull; Teleports to {radarData.nearStreetRace.gridLabel}
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER: 1986 Malibu Club VIP Penthouse Lounge Prompts & Inside Badge */}
      {radarData?.inMalibuVip && !anyModalOpen && !introActive && wastedState.seconds === 0 && (
        <div className="pointer-events-none fixed left-1/2 -translate-x-1/2 top-14 z-20">
          <div
            className="px-4 py-1 rounded-full border-2 border-[#ff2a85]/90 text-[11px] font-display font-black uppercase tracking-widest text-[#ffd84d] backdrop-blur-md shadow-xl"
            style={{
              backgroundColor: 'rgba(28, 6, 36, 0.90)',
              boxShadow: '0 0 22px rgba(255, 42, 133, 0.45)',
            }}
          >
            ✨ MALIBU CLUB — 1986 VIP PENTHOUSE LOUNGE
          </div>
        </div>
      )}

      {radarData?.nearVipAction && !radarData?.nearPayphone && !driving && !anyModalOpen && !chatOpen && !introActive && wastedState.seconds === 0 && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
            storyDialogue ? 'bottom-36' : !pointerLocked ? 'bottom-20' : 'bottom-12'
          }`}
        >
          <div
            className="px-4 py-2 rounded-full border-2 border-[#ff2a85]/90 text-xs font-display font-bold tracking-wider text-pink-100 backdrop-blur-md whitespace-nowrap"
            style={{
              backgroundColor: 'rgba(34, 6, 36, 0.94)',
              boxShadow: '0 0 22px rgba(255, 42, 133, 0.55)',
            }}
          >
            ✨ Press <span className="text-[#ffd84d]">E</span> or <span className="text-[#ffd84d]">F</span> &bull; {radarData.nearVipAction.label}
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER: 1986 Neon Casino Entrance Prompt */}
      {radarData?.nearCasino && !radarData?.nearPayphone && !driving && !anyModalOpen && !chatOpen && !introActive && wastedState.seconds === 0 && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
            storyDialogue ? 'bottom-36' : !pointerLocked ? 'bottom-20' : 'bottom-12'
          }`}
        >
          <div
            className="px-4 py-2 rounded-full border-2 border-[#ffd84d]/90 text-xs font-display font-bold tracking-wider text-[#ffd84d] backdrop-blur-md whitespace-nowrap animate-pulse"
            style={{
              backgroundColor: 'rgba(28, 12, 36, 0.92)',
              boxShadow: '0 0 22px rgba(255, 216, 77, 0.5)',
            }}
          >
            🎰 Press <span className="text-white">E</span> or <span className="text-white">K</span> &bull; Enter {radarData.nearCasino.name} (Slots, Roulette &amp; Blackjack)
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER: Active Manual Tow-Rope Pulling Banner OR Hook Tow Rope Prompt */}
      {radarData?.towingVehicle && !driving && !anyModalOpen && !chatOpen && !introActive && wastedState.seconds === 0 && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
            storyDialogue ? 'bottom-48' : !pointerLocked ? 'bottom-32' : 'bottom-24'
          }`}
        >
          <div
            className="px-4 py-2 rounded-full border-2 border-[#ffd84d]/90 text-xs font-display font-bold tracking-wider text-[#ffd84d] backdrop-blur-md whitespace-nowrap"
            style={{
              backgroundColor: 'rgba(32, 20, 6, 0.92)',
              boxShadow: '0 0 22px rgba(255, 216, 77, 0.45)',
            }}
          >
            🪝 PULLING <span className="text-white">{radarData.towingVehicle.name}</span> &bull; Swim to shore ({radarData.towingVehicle.distToShore}m) &bull; <span className="text-[#80ecff]">[WASD]+[SPACE]</span> &bull; <span className="text-rose-300">[R] Release</span>
          </div>
        </div>
      )}

      {!radarData?.towingVehicle && radarData?.nearSubmergedVehicle && !driving && !anyModalOpen && !chatOpen && !introActive && wastedState.seconds === 0 && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
            storyDialogue ? 'bottom-48' : !pointerLocked ? 'bottom-32' : 'bottom-24'
          }`}
        >
          <div
            className="px-4 py-2 rounded-full border-2 border-[#00f0ff]/90 text-xs font-display font-bold tracking-wider text-[#80ecff] backdrop-blur-md whitespace-nowrap"
            style={{
              backgroundColor: 'rgba(6, 26, 44, 0.92)',
              boxShadow: '0 0 20px rgba(0, 240, 255, 0.45)',
            }}
          >
            🪝 Press <span className="text-[#ffd84d]">R</span> &bull; Hook Tow Rope to Pull {radarData.nearSubmergedVehicle.name} Ashore
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER: Snack / Pizza Heal Kiosk Prompt */}
      {radarData?.nearHealKiosk && !radarData?.nearPayphone && !driving && !anyModalOpen && !chatOpen && !introActive && wastedState.seconds === 0 && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
            storyDialogue ? 'bottom-36' : !pointerLocked ? 'bottom-20' : 'bottom-12'
          }`}
        >
          <div
            className="px-4 py-2 rounded-full border-2 border-emerald-400/90 text-xs font-display font-bold tracking-wider text-emerald-200 backdrop-blur-md whitespace-nowrap"
            style={{
              backgroundColor: 'rgba(6, 36, 22, 0.92)',
              boxShadow: '0 0 20px rgba(74, 222, 128, 0.45)',
            }}
          >
            🍕 Press <span className="text-[#ffd84d]">E</span> or <span className="text-[#ffd84d]">F</span> &bull; {radarData.nearHealKiosk.name} (Full HP &bull; $200)
          </div>
        </div>
      )}

      {/* UNIQUE STUNT JUMP SLOW-MOTION INDICATOR */}
      {radarData?.stuntSlowMo && !anyModalOpen && !introActive && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 pointer-events-none z-20">
          <div
            className="px-5 py-1.5 rounded-full border-2 border-[#ffd84d]/90 font-display text-xs font-black uppercase tracking-[0.25em] text-[#ffd84d] backdrop-blur-md whitespace-nowrap"
            style={{
              backgroundColor: 'rgba(24, 6, 32, 0.85)',
              boxShadow: '0 0 24px rgba(255, 42, 133, 0.6), 0 0 14px rgba(255, 216, 77, 0.45)',
            }}
          >
            ⚡ UNIQUE STUNT JUMP &bull; SLOW-MO
          </div>
        </div>
      )}

      {/* ICONIC 1986 GTA VICE CITY FLOATING MISSION PASSED BANNER (non-blocking upper-middle so player can keep driving!) */}
      {cinematicBanner?.type === 'mission_passed' && !anyModalOpen && !introActive && (
        <div
          className={`fixed inset-x-0 z-30 pointer-events-none flex flex-col items-center px-4 text-center ${
            radioBanner ? 'top-40' : 'top-24 sm:top-28'
          }`}
        >
          <style>{`
            @keyframes vcMissionPop {
              0% { opacity: 0; transform: translateY(-14px) scale(0.92); }
              100% { opacity: 1; transform: translateY(0) scale(1); }
            }
          `}</style>
          <div
            className="px-7 sm:px-10 py-4 rounded-2xl border-2 border-[#ffd84d]/80 backdrop-blur-md flex flex-col items-center"
            style={{
              backgroundColor: 'rgba(12, 6, 26, 0.84)',
              boxShadow:
                '0 0 36px rgba(255, 42, 133, 0.48), 0 0 64px rgba(255, 216, 77, 0.30), inset 0 0 22px rgba(255, 95, 162, 0.18)',
              animation: 'vcMissionPop 0.38s cubic-bezier(0.16, 1, 0.3, 1) forwards',
            }}
          >
            <div
              className="font-script text-5xl sm:text-7xl vc-outline leading-none tracking-wide"
              style={{
                color: '#ffd84d',
                textShadow:
                  '0 0 18px rgba(255, 42, 133, 0.92), 0 0 38px rgba(255, 216, 77, 0.55), -2px -2px 0 #090612, 2px -2px 0 #090612, -2px 2px 0 #090612, 2px 2px 0 #090612, 0 6px 18px rgba(0, 0, 0, 0.82)',
              }}
            >
              {cinematicBanner.title || 'MISSION PASSED!'}
            </div>
            {cinematicBanner.subtitle && (
              <div className="mt-1.5 font-display text-xs sm:text-sm font-extrabold uppercase tracking-[0.26em] text-[#ff85c0] vc-outline-sm">
                {cinematicBanner.subtitle}
              </div>
            )}
            {cinematicBanner.reward && (
              <div
                className="mt-3 inline-flex items-center px-5 py-1.5 rounded-full border-2 border-emerald-400/90 font-display text-lg sm:text-2xl font-black tracking-wider text-[#52e685] vc-outline-sm"
                style={{
                  backgroundColor: 'rgba(6, 30, 20, 0.90)',
                  boxShadow:
                    '0 0 24px rgba(82, 230, 133, 0.55), inset 0 0 12px rgba(82, 230, 133, 0.22)',
                }}
              >
                {cinematicBanner.reward}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOP-RIGHT: Slim Translucent Action Strip + Authentic Iconic 1986 GTA Vice City HUD Cluster */}
      {!introActive && (
      <div className="absolute top-2.5 right-4 flex flex-col items-end gap-2">
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {/* Compact translucent game shortcuts so the 3D Vice City world dominates the screen */}
          <button
            type="button"
            onClick={onOpenMap}
            className="pointer-events-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#00f0ff]/60 hover:border-[#ff5fa2] text-[#80ecff] hover:text-white font-display font-bold text-[10px] uppercase tracking-wider shadow backdrop-blur-sm transition"
            style={{ backgroundColor: 'rgba(9, 6, 22, 0.72)' }}
            title="Open Full-Screen Interactive Vice City Map (M)"
          >
            <MapIcon className="w-3 h-3 text-[#00f0ff]" />
            <span>MAP</span>
            <span className="font-mono text-[9px] text-[#ffd84d]">[M]</span>
          </button>
          <button
            type="button"
            onClick={onOpenStory}
            className="pointer-events-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#ffd84d]/60 hover:border-[#ff5fa2] text-[#ffd84d] hover:text-white font-display font-bold text-[10px] uppercase tracking-wider shadow backdrop-blur-sm transition"
            style={{ backgroundColor: 'rgba(9, 6, 22, 0.72)' }}
            title="Open 7-Chapter Vice City Story Journal (Q)"
          >
            <BookOpen className="w-3 h-3 text-[#ff70b8]" />
            <span>STORY</span>
            <span className="font-mono text-[9px] text-pink-200">[Q]</span>
          </button>
          <button
            type="button"
            onClick={onOpenShop}
            className="pointer-events-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-400/70 hover:border-[#ffd84d] text-emerald-300 hover:text-white font-display font-bold text-[10px] uppercase tracking-wider shadow backdrop-blur-sm transition"
            style={{ backgroundColor: 'rgba(8, 26, 22, 0.74)' }}
            title="Open Vice City Empire Shop — Properties, VIP Cars & Ammu-Nation (B)"
          >
            <ShoppingBag className="w-3 h-3 text-[#ffd84d]" />
            <span>SHOP</span>
            <span className="font-mono text-[9px] text-[#ffd84d]">[B]</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenFeedback?.('bug')}
            className="pointer-events-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#ff5fa2]/70 hover:border-[#ffd84d] text-pink-200 hover:text-white font-display font-bold text-[10px] uppercase tracking-wider shadow backdrop-blur-sm transition"
            style={{ backgroundColor: 'rgba(34, 8, 28, 0.78)' }}
            title="Report Bugs (Video/Images) & Suggest New Ideas"
          >
            <span>🐛</span>
            <span>BUGS / IDEAS</span>
          </button>

          <div
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-white/15 backdrop-blur-sm text-[11px] shadow"
            style={{ backgroundColor: 'rgba(9, 6, 22, 0.70)' }}
          >
            {roomMeta?.isPrivate && <Lock className="w-3.5 h-3.5 text-[#ff2a85]" />}
            <span className="font-display font-bold tracking-wide text-white max-w-[165px] truncate">
              {roomMeta?.name || 'Neon Vice'}
            </span>
            {roomMeta?.id && roomMeta.id !== 'SOLO' && (roomMeta.code || roomMeta.maxPlayers > 1) && (
              <button
                type="button"
                onClick={() => {
                  const inviteId = roomMeta.code || roomMeta.id;
                  const url = `${window.location.origin}/?room=${encodeURIComponent(inviteId)}`;
                  navigator.clipboard?.writeText(url).catch(() => {});
                  setCopiedInvite(true);
                  setTimeout(() => setCopiedInvite(false), 2000);
                }}
                className="pointer-events-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 hover:bg-[#00f0ff]/20 border border-white/20 hover:border-[#00f0ff]/60 text-[11px] font-medium text-cyan-200 hover:text-[#00f0ff] transition"
                title="Copy direct invite link for friends"
              >
                {copiedInvite ? <Check className="w-3 h-3 text-emerald-300" /> : <Link2 className="w-3 h-3" />}
                <span>{copiedInvite ? 'Copied' : 'Invite'}</span>
              </button>
            )}
            {isHost && <Crown className="w-3.5 h-3.5 text-[#ffb347]" />}
            <span className="text-white/25">|</span>
            <span className="flex items-center gap-1 font-mono text-[#00f0ff]">
              <Users className="w-3.5 h-3.5" />
              {roomMeta?.playerCount ?? 1}/{roomMeta?.maxPlayers ?? 12}
            </span>
            <span className="hidden lg:inline text-white/25">|</span>
            <span className="hidden lg:inline-flex items-center gap-1 font-mono text-emerald-300">
              <Wifi className="w-3 h-3" />
              {ping}ms
            </span>
            <span className="hidden sm:inline text-white/25">|</span>
            <button
              type="button"
              onClick={onCycleGraphics}
              className={`pointer-events-auto hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[11px] font-bold transition ${fpsToneClass}`}
              title="Click to cycle Graphics Quality (Low / Balanced / High)"
            >
              <span>{fpsValue} FPS</span>
              <span className="opacity-60">&bull;</span>
              <span>{qualityTag}</span>
            </button>
            <button
              type="button"
              onClick={onOpenShop}
              className="pointer-events-auto p-1 rounded-md hover:bg-white/10 text-emerald-300 transition"
              title="Vice Stash Shop (B)"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onCycleRadio}
              className={`pointer-events-auto p-1 rounded-md hover:bg-white/10 transition ${
                radioStation?.id !== 'off' && !muted ? 'text-[#ff70b8]' : 'text-white/60 hover:text-[#ff70b8]'
              }`}
              title={`Radio: ${radioStation?.name || 'Off'} (Press J to switch)`}
            >
              <Radio className={`w-3.5 h-3.5 ${radioStation?.id !== 'off' && !muted ? 'animate-pulse' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="pointer-events-auto p-1 rounded-md hover:bg-white/10 text-white/80 hover:text-[#00f0ff] transition"
              title="Mute SFX (N)"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="pointer-events-auto p-1 rounded-md hover:bg-white/10 text-white/80 hover:text-[#00f0ff] transition"
              title="Toggle Fullscreen"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* ICONIC 1986 GTA VICE CITY TOP-RIGHT HUD CLUSTER */}
        <div className="flex items-start gap-3 pr-1">
          {/* Left Column: Clock, Armor + Health, Emerald Cash */}
          <div className="flex flex-col items-end leading-none">
            {/* Live 24h Vice City Clock (1:1 synced with 3D Sun / Sunset / Moon cycle) */}
            <button
              type="button"
              onClick={() => onAtmosphereHint?.()}
              className="pointer-events-auto group inline-flex items-center gap-1.5 focus:outline-none"
              title="Atmosphere [L] — Press L to cycle Day / Sunset / Neon Night"
            >
              {isNightTime ? (
                <Moon className="w-4 h-4 text-[#a5b4fc] drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)] group-hover:scale-110 transition-transform" />
              ) : isSunsetOrDawn ? (
                <Sunset className="w-4 h-4 text-[#ffb347] drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)] group-hover:scale-110 transition-transform" />
              ) : (
                <Sun className="w-4 h-4 text-[#ffd84d] drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)] group-hover:scale-110 transition-transform" />
              )}
              <span className="font-display text-2xl font-black tracking-wider text-[#80ecff] vc-outline tabular-nums">
                {clockStr}
              </span>
            </button>

            {/* Armor (Blue Shield) + Health (Pink Heart) */}
            <div className="mt-1.5 flex items-center gap-3">
              <div className="flex items-center gap-1">
                <Shield className="w-4 h-4 fill-[#5cc8ff] text-[#090612] drop-shadow" />
                <span className="font-display text-xl font-black tabular-nums text-[#67d8ff] vc-outline">
                  {String(armor).padStart(3, '0')}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Heart
                  className={`w-4 h-4 fill-[#ff5fa2] text-[#090612] drop-shadow ${
                    health <= 30 ? 'animate-pulse' : ''
                  }`}
                />
                <span
                  className={`font-display text-xl font-black tabular-nums vc-outline ${
                    health > 30 ? 'text-[#ff6eb4]' : 'text-rose-400 animate-pulse'
                  }`}
                >
                  {String(health).padStart(3, '0')}
                </span>
              </div>
            </div>

            {/* Ultra-clean outlined mini Armor & Health bars */}
            <div className="mt-1 flex items-center gap-2 w-40">
              <div className="flex-1 h-1.5 rounded-full bg-black/75 border border-black overflow-hidden">
                <div
                  className="h-full bg-[#5cc8ff] transition-all duration-200"
                  style={{ width: `${Math.max(0, Math.min(100, armor > 100 ? (armor / 150) * 100 : armor))}%` }}
                />
              </div>
              <div className="flex-1 h-1.5 rounded-full bg-black/75 border border-black overflow-hidden">
                <div
                  className="h-full bg-[#ff5fa2] transition-all duration-200"
                  style={{ width: `${Math.max(0, Math.min(100, health))}%` }}
                />
              </div>
            </div>

            {/* On-Foot Stamina Bar & Classic Vice City Exhaustion ('zadihatsa') Warning */}
            {!driving && !introActive && wastedState.seconds === 0 && (
              <div className="mt-1.5 w-40 flex flex-col items-end">
                <div className="w-full flex items-center justify-between text-[9px] font-display font-black uppercase tracking-wider leading-none mb-0.5">
                  {staminaExhausted ? (
                    <span className="text-rose-400 animate-pulse vc-outline">WINDED</span>
                  ) : superSprinting ? (
                    <span className="text-[#ff70b8] animate-pulse vc-outline">⚡ TURBO SPRINT</span>
                  ) : (
                    <span className="text-[#80ecff] vc-outline">STAMINA</span>
                  )}
                  <span
                    className={`font-mono font-bold tabular-nums vc-outline ${
                      staminaExhausted
                        ? 'text-amber-300 animate-pulse'
                        : superSprinting
                          ? 'text-[#00f0ff]'
                          : 'text-emerald-300'
                    }`}
                  >
                    {stamina}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-black/80 border border-black overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${
                      staminaExhausted || superSprinting ? 'animate-pulse' : ''
                    }`}
                    style={{
                      width: `${stamina}%`,
                      background: staminaExhausted
                        ? 'linear-gradient(90deg, #f43f5e 0%, #f59e0b 100%)'
                        : superSprinting
                          ? 'linear-gradient(90deg, #ff2a85 0%, #00f0ff 100%)'
                          : 'linear-gradient(90deg, #00f0ff 0%, #52e685 100%)',
                      boxShadow: staminaExhausted
                        ? '0 0 8px rgba(244, 63, 94, 0.80)'
                        : superSprinting
                          ? '0 0 9px rgba(255, 42, 133, 0.85)'
                          : '0 0 6px rgba(0, 240, 255, 0.55)',
                    }}
                  />
                </div>
                {staminaExhausted && (
                  <div
                    className="mt-1 px-2 py-0.5 rounded-full border border-rose-500/80 text-[9px] font-display font-black uppercase tracking-wider text-amber-200 animate-pulse whitespace-nowrap shadow"
                    style={{
                      backgroundColor: 'rgba(48, 10, 18, 0.90)',
                      boxShadow: '0 0 12px rgba(244, 63, 94, 0.45)',
                    }}
                  >
                    😮‍💨 WINDED! CATCHING BREATH...
                  </div>
                )}
              </div>
            )}

            {/* Classic Vice City Green Cash Counter */}
            <div className="mt-1.5 font-display text-2xl font-black tracking-wider text-[#52e685] vc-outline tabular-nums">
              ${String(cash).padStart(8, '0')}
            </div>

            {/* 5 Iconic Golden-Yellow Vice City Wanted Stars */}
            <div
              className="mt-1.5 flex items-center gap-1"
              title={`Wanted Level: ${wantedStars}/5`}
            >
              {[1, 2, 3, 4, 5].map((star) => {
                const active = star <= wantedStars;
                return (
                  <Star
                    key={star}
                    className={`w-5 h-5 transition ${
                      active
                        ? 'fill-[#ffd84d] text-[#090612] animate-pulse drop-shadow-[0_0_8px_rgba(255,216,77,0.95)]'
                        : 'fill-black/45 text-black/75'
                    }`}
                  />
                );
              })}
            </div>

            {/* Vice City Criminal Rating & 100% Completion Pill */}
            {(() => {
              const rating = computeViceCriminalRating({
                cash,
                kills: selfPlayer?.kills || 0,
                storyIndex: radarData?.storyIndex || 0,
                storyCompletedAll: Boolean(radarData?.storyCompletedAll),
                packagesCount: radarData?.packages?.collected || 0,
                propertiesCount: radarData?.ownedProperties?.length || 0,
                secretsCount: radarData?.secrets?.found || 0,
              });
              return (
                <div
                  className="mt-1 px-2 py-0.5 rounded-md border border-[#ffd84d]/50 text-[9px] font-display font-bold uppercase tracking-wider text-[#ffe8a3] shadow"
                  style={{ backgroundColor: 'rgba(11, 7, 24, 0.78)' }}
                  title={`Criminal Rating Score: ${rating.score} • Vice City Completion: ${rating.completionPct}%`}
                >
                  ★ {rating.rank} &bull; <span className="text-[#80ecff]">{rating.completionPct}%</span>
                </div>
              );
            })()}
          </div>

            {/* Right Square Weapon Icon Box (Signature GTA Vice City Square) */}
          <div className="flex flex-col items-center">
            <div
              className="w-[78px] h-[78px] rounded-xl border-2 border-[#ff5fa2] shadow-[0_4px_16px_rgba(0,0,0,0.65)] backdrop-blur-sm flex flex-col items-center justify-center relative"
              style={{ backgroundColor: 'rgba(11, 7, 24, 0.72)' }}
            >
              <ViceWeaponIcon weaponId={weapon.id} driving={Boolean(driving)} />
              {!driving && (
                <div className="absolute -bottom-2.5 px-2 py-0.5 rounded bg-[#090612]/90 border border-[#7ee8fa]/60 font-mono text-[10px] font-bold text-[#80ecff]">
                  {weapon.reloading
                    ? 'RELOAD'
                    : weapon.magSize > 0
                    ? `${weapon.ammo}/${weapon.infinite ? '∞' : (weapon.reserve ?? 0)}`
                    : 'MELEE'}
                </div>
              )}
            </div>
            {weapon.reloading && !driving && (
              <div className="mt-3.5 w-[74px] h-1.5 rounded-full bg-black/70 overflow-hidden">
                <div
                  className="h-full bg-[#00f0ff]"
                  style={{ width: `${Math.round((weapon.reloadProgress || 0) * 100)}%` }}
                />
              </div>
            )}
            <div className="mt-3.5 flex items-center gap-0.5">
              {WEAPON_SLOTS.map((slot) => {
                const active = !driving && weapon.id === slot.id;
                const ownedList = selfPlayer?.ownedWeapons || radarData?.ownedWeapons || ['fists'];
                const owned = slot.id === 'fists' || Boolean(weapon.infinite) || ownedList.includes(slot.id);
                return (
                  <span
                    key={slot.id}
                    title={owned ? `${slot.key}: ${slot.label}` : `${slot.key}: ${slot.label} (Buy at Ammu-Nation [B])`}
                    className={`px-1 py-0.5 rounded text-[9px] font-mono font-bold border leading-none ${
                      active
                        ? 'bg-[#ff5fa2] border-white text-white shadow'
                        : owned
                          ? 'bg-black/60 border-white/25 text-white/80'
                          : 'bg-black/40 border-white/10 text-white/30'
                    }`}
                  >
                    {slot.key}
                  </span>
                );
              })}
            </div>
            {!driving && weapon.id === 'sniper' && !radarData?.sniperZoom && (
              <div className="mt-1 px-1.5 py-0.5 rounded bg-black/75 border border-[#00f0ff]/60 font-mono text-[9px] font-bold text-[#80ecff]">
                [RMB / Z] 6x Scope
              </div>
            )}
          </div>
        </div>

        {/* Kill / Stunt Combo Multiplier Badge + Hostile VCPD Air 1 Warning */}
        {radarData?.combo?.count >= 2 && (
          <div
            className="mt-1 px-3 py-1 rounded-xl border border-[#ffd84d]/80 backdrop-blur-md shadow-lg"
            style={{ backgroundColor: 'rgba(34, 8, 28, 0.90)' }}
          >
            <div className="font-display text-xs font-black uppercase tracking-wider text-[#ffd84d]">
              🔥 {radarData.combo.count}x VICE COMBO!
            </div>
            <div className="mt-1 w-full h-1 rounded-full bg-black/70 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#ff2a85] to-[#ffd84d]"
                style={{
                  width: `${Math.max(0, Math.min(100, ((radarData.combo.timeLeft || 0) / 9) * 100))}%`,
                }}
              />
            </div>
          </div>
        )}
        {radarData?.helicopter?.hostile && radarData.helicopter.alive && !bossHud && (
          <div
            className="mt-1 px-3 py-1 rounded-xl border border-rose-500/80 backdrop-blur-md shadow-lg font-display text-[10px] font-black uppercase tracking-wider text-rose-200"
            style={{ backgroundColor: 'rgba(30, 6, 18, 0.90)' }}
          >
            🚁 VCPD AIR 1 LOCKED ON &bull; {Math.round(radarData.helicopter.hp || 0)}/{radarData.helicopter.maxHp || 220} HP
          </div>
        )}
      </div>
      )}

      {/* BOTTOM-LEFT: Clickable Radar Minimap -> Opens Full Vice City Map */}
      {!introActive && (
      <div className="absolute bottom-5 left-5">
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
          className="pointer-events-auto cursor-pointer group relative inline-flex flex-col items-center focus:outline-none"
          title="Click or press M to open Full-Screen Interactive Vice City Map"
          aria-label="Open Full-Screen Vice City Map"
        >
          <div className="relative">
            <Minimap radarData={radarData} />
            <MinimapRadarOverlay radarData={radarData} />
          </div>
          <div
            className="mt-1 px-2.5 py-0.5 rounded-full border border-[#00f0ff]/60 group-hover:border-[#ff5fa2] text-[9px] font-display font-bold uppercase tracking-widest text-[#80ecff] group-hover:text-white transition shadow"
            style={{ backgroundColor: 'rgba(9, 6, 22, 0.90)' }}
          >
            M &bull; FULL MAP
          </div>
        </div>
      </div>
      )}

      {/* BOTTOM-CENTER: Classic GTA Story Dialogue Subtitles with Character Portrait */}
      {storyDialogue && !anyModalOpen && !introActive && (
        <div
          className="absolute bottom-6 left-1/2 -translate-x-1/2 w-[580px] max-w-[calc(100vw-24rem)] rounded-2xl border border-[#ffb347]/60 px-4 py-3.5 shadow-2xl backdrop-blur-md flex items-center gap-3.5"
          style={{ backgroundColor: 'rgba(9, 6, 22, 0.90)' }}
        >
          <CharacterPortrait
            portrait={storyDialogue.portrait || storyDialogue.chapter?.portrait || 'ken'}
            size="md"
          />
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="font-display text-xs font-extrabold uppercase tracking-wider truncate"
                  style={{ color: storyDialogue.speakerColor || '#00f0ff' }}
                >
                  {storyDialogue.speaker}
                </span>
                {(storyDialogue.giverRole || storyDialogue.chapter?.giverRole) && (
                  <span className="text-[10px] font-mono text-white/60 truncate">
                    &bull; {storyDialogue.giverRole || storyDialogue.chapter?.giverRole}
                  </span>
                )}
              </div>
              {storyDialogue.type === 'completed' && (
                <span className="font-mono text-xs font-bold text-emerald-400 shrink-0">
                  MISSION PASSED! +${storyDialogue.rewardCash}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-white/95 leading-relaxed">{storyDialogue.text}</p>
          </div>
        </div>
      )}

      {/* BOTTOM-RIGHT: Live AI Street Race Pill + Speedometer + Nitro Bar (Driving) & Real Vice City District Tag */}
      {!introActive && (
      <div className="absolute bottom-5 right-5 flex flex-col items-end gap-2">
        {/* AI Street Race Live Position Pill */}
        {raceHud && !anyModalOpen && wastedState.seconds === 0 && (
          <div
            className="pointer-events-none px-3.5 py-2 rounded-xl border-2 border-[#00f0ff]/80 backdrop-blur-md text-right"
            style={{
              backgroundColor: 'rgba(8, 14, 34, 0.90)',
              boxShadow:
                '0 0 20px rgba(0, 240, 255, 0.38), inset 0 0 10px rgba(255, 42, 133, 0.16)',
            }}
          >
            {raceHud.name && (
              <div className="text-[9px] font-display font-extrabold uppercase tracking-[0.2em] text-[#80ecff]">
                {raceHud.name}
              </div>
            )}
            <div className="mt-0.5 font-display text-sm font-black uppercase tracking-wider tabular-nums">
              <span className={raceHud.place === 1 ? 'text-[#ffd84d]' : 'text-white'}>
                🏁 {raceHud.place}
                {getOrdinalSuffix(raceHud.place)} / {raceHud.total}
              </span>
              <span className="mx-1.5 text-white/40">&bull;</span>
              <span className="font-mono text-xs text-[#ff70b8]">
                CP {raceHud.cp}/{raceHud.totalCp}
              </span>
            </div>
          </div>
        )}
        {driving ? (
          <>
            {radarData?.self && (
              <div className="text-right pr-1">
                <div className="font-script text-2xl text-[#ff5fa2] vc-outline leading-none">
                  {getDistrictAt(radarData.self.x, radarData.self.z)}
                </div>
              </div>
            )}
            <div
              className="w-64 rounded-2xl border border-[#ff2a85]/60 backdrop-blur-md p-4 shadow-neon-pink"
              style={{ backgroundColor: 'rgba(9, 6, 22, 0.88)' }}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="flex items-center gap-1.5 text-[11px] font-display font-bold uppercase tracking-wider text-[#00f0ff] truncate pr-1">
                  <Car className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{driving.name}</span>
                </span>
                {driving.model === 'maverick' ? (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#00f0ff]/20 border border-[#00f0ff]/70 text-[10px] font-mono font-black uppercase text-[#80ecff] shrink-0">
                    ALT {altitudeMeters}m
                  </span>
                ) : driving.model === 'squalo' ? (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#ff2a85]/20 border border-[#ff5fa2]/70 text-[10px] font-display font-black uppercase text-pink-200 shrink-0">
                    WATERCRAFT
                  </span>
                ) : driving.nitroActive ? (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#00f0ff] text-[10px] font-display font-black uppercase text-slate-950 animate-pulse shrink-0">
                    <Zap className="w-3 h-3" /> NITRO
                  </span>
                ) : driving.drifting ? (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#ff2a85] text-[10px] font-display font-black uppercase text-white animate-pulse shrink-0">
                    <Flame className="w-3 h-3" /> DRIFT
                  </span>
                ) : (
                  <span className="text-[10px] font-mono text-white/60 shrink-0">
                    {driving.reverse ? 'REV' : 'DRIVE'}
                  </span>
                )}
              </div>

              <div className="flex items-baseline justify-between my-1">
                <span className="font-display text-4xl font-black tracking-tight bg-gradient-to-r from-[#00f0ff] via-white to-[#ff70b8] bg-clip-text text-transparent">
                  {String(driving.kmh).padStart(3, '0')}
                </span>
                <span className="font-mono text-xs text-white/60 uppercase">KM/H</span>
              </div>

              <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden mb-2">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#00f0ff] via-[#ffb347] to-[#ff2a85] transition-all duration-75"
                  style={{ width: `${speedPct}%` }}
                />
              </div>

              {/* Nitro Fuel Bar */}
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-[9px] font-mono uppercase text-cyan-300 w-7">NOS</span>
                <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#00f0ff] transition-all duration-75"
                    style={{ width: `${driving.nitroPct}%` }}
                  />
                </div>
                <span className="text-[9px] font-mono text-white/60 w-8 text-right">{driving.nitroPct}%</span>
              </div>

              {/* Real Fuel Gauge (Benzin 95 / Metan Gaz / Dizel / Avia-Kerosen) */}
              {(() => {
                const fuelVal = Number.isFinite(driving.fuel) ? driving.fuel : 100;
                const lowFuel = fuelVal <= 15;
                return (
                  <div className="flex items-center gap-2 mb-2">
                    <span
                      className={`text-[9px] font-mono font-bold uppercase truncate max-w-[66px] ${
                        lowFuel ? 'text-rose-400 animate-pulse' : 'text-emerald-300'
                      }`}
                    >
                      ⛽ {driving.fuelLabel || 'FUEL'}
                    </span>
                    <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-150 ${
                          lowFuel
                            ? 'bg-rose-500 animate-pulse'
                            : fuelVal <= 35
                              ? 'bg-amber-400'
                              : 'bg-emerald-400'
                        }`}
                        style={{ width: `${Math.max(0, Math.min(100, fuelVal))}%` }}
                      />
                    </div>
                    <span
                      className={`text-[9px] font-mono w-9 text-right font-bold ${
                        lowFuel ? 'text-rose-400 animate-pulse' : 'text-emerald-200'
                      }`}
                    >
                      {fuelVal <= 0 ? 'EMPTY' : `${fuelVal}%`}
                    </span>
                  </div>
                );
              })()}

              {/* Headlights, Siren, Flat Tires & Radio Status Row */}
              <div className="flex items-center justify-between gap-1.5 mb-2">
                {driving.flatTires ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-400/90 bg-red-600/35 text-[10px] font-mono font-black text-amber-200 animate-pulse">
                    ⚠ FLAT TIRES
                  </span>
                ) : driving.sirenOn ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-rose-400/90 bg-rose-600/30 text-[10px] font-mono font-black text-rose-100 animate-pulse">
                    🚨 SIREN [H]
                  </span>
                ) : (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-mono font-bold transition ${
                      driving.headlightsOn !== false
                        ? 'bg-amber-400/20 border-amber-300/70 text-[#ffd84d]'
                        : 'bg-white/10 border-white/20 text-white/50'
                    }`}
                  >
                    [X] Lights: {driving.headlightsOn !== false ? 'ON' : 'OFF'}
                  </span>
                )}
                {(radioStation?.name || driving.radioName) && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#ff5fa2]/60 bg-[#ff2a85]/15 text-[10px] font-mono font-bold text-pink-200 truncate max-w-[118px]">
                    📻 [J] {radioStation?.id && radioStation.id !== 'off' ? radioStation.name : (driving.radioName || 'Radio Off')}
                  </span>
                )}
              </div>

              {/* Live 1986 Car Radio Track Title + 5-Bar Synth Equalizer */}
              {((radioStation?.id && radioStation.id !== 'off' && radioStation.trackTitle) ||
                (driving.radioName && driving.radioName !== 'Radio Off' && driving.radioTrack)) && (
                <div className="flex items-center justify-between gap-2 mb-2 px-2 py-1 rounded-lg bg-black/50 border border-white/10">
                  <span
                    className="text-[10px] font-display font-bold truncate tracking-wide"
                    style={{
                      color:
                        (radioStation?.id && radioStation.id !== 'off' && radioStation.color) ||
                        driving.radioColor ||
                        '#ff5fa2',
                    }}
                  >
                    ♪ {(radioStation?.id && radioStation.id !== 'off' && radioStation.trackTitle) || driving.radioTrack}
                  </span>
                  <span className="inline-flex items-end gap-0.5 h-3 shrink-0" aria-hidden="true">
                    <span className="w-0.5 h-2 bg-[#00f0ff] animate-pulse" />
                    <span className="w-0.5 h-3 bg-[#ff5fa2] animate-bounce" />
                    <span className="w-0.5 h-1.5 bg-[#ffd84d] animate-pulse" />
                    <span className="w-0.5 h-2.5 bg-[#00f0ff] animate-bounce" />
                    <span className="w-0.5 h-2 bg-[#ff5fa2] animate-pulse" />
                  </span>
                </div>
              )}

              {/* Vehicle Armor / Condition bar + Engine Fire Critical Alert */}
              {typeof driving.hp === 'number' && driving.hp > 0 && driving.hp <= 18 && (
                <div className="mb-2 px-2 py-1 rounded-lg bg-red-600/35 border border-rose-400 text-center font-display text-[10px] font-black uppercase tracking-wider text-amber-200 animate-pulse">
                  🔥 ENGINE ON FIRE! BAIL OUT [F]
                </div>
              )}
              {typeof driving.hp === 'number' && driving.hp < (driving.maxHp || 100) && (
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[9px] font-mono uppercase text-rose-300">HP</span>
                  <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-150 ${
                        driving.hp > 35 ? 'bg-emerald-400' : 'bg-rose-500 animate-pulse'
                      }`}
                      style={{
                        width: `${Math.max(
                          0,
                          Math.min(100, Math.round((driving.hp / (driving.maxHp || 100)) * 100))
                        )}%`,
                      }}
                    />
                  </div>
                  <span className="text-[9px] font-mono text-white/60">{driving.hp}</span>
                </div>
              )}

              {driving.seatRole === 'passenger' ? (
                <div className="mt-1 pt-1.5 border-t border-white/10 text-center text-[10px] font-mono font-bold text-[#80ecff] leading-relaxed">
                  🤝 CO-OP PASSENGER SEAT
                  <br />
                  <span className="text-[#ffd84d]">[Click] Drive-By &bull; [U] Hijack Wheel &bull; [F] Exit</span>
                </div>
              ) : driving.model === 'skimmer' ? (
                <>
                  {driving.planeStall && (
                    <div className="mb-1.5 px-2 py-0.5 rounded bg-red-600/40 border border-red-400 text-center font-display text-[10px] font-black uppercase text-amber-200 animate-pulse">
                      ⚠ STALL WARNING — HOLD [W] &amp; DIVE!
                    </div>
                  )}
                  <div className="flex items-center justify-between text-[10px] font-mono mb-1.5">
                    <span className="text-[#80ecff] font-bold">ALT {altitudeMeters}m</span>
                    <span className="text-[#ffd84d]">TAKEOFF &ge; 94 KM/H</span>
                  </div>
                  <div className="mt-1 pt-1.5 border-t border-white/10 text-center text-[10px] font-mono font-bold text-[#80ecff] leading-relaxed">
                    [W] Thrust &bull; [Space] Pitch Up &bull; [Shift] Dive
                  </div>
                </>
              ) : driving.model === 'maverick' ? (
                <>
                  {driving.heliOverheated && (
                    <div className="mb-1.5 px-2 py-0.5 rounded bg-red-600/40 border border-red-400 text-center font-display text-[10px] font-black uppercase text-amber-200 animate-pulse">
                      🔥 ROTOR OVERHEAT — DESCEND TO COOL!
                    </div>
                  )}
                  <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                    <span className={driving.canLand ? 'text-emerald-300 font-bold' : 'text-amber-300 font-bold'}>
                      {driving.heliMode || 'HOVER'} &bull; AGL {driving.agl ?? altitudeMeters}m
                    </span>
                    <span className={(driving.heliHeat || 0) >= 75 ? 'text-red-400 font-bold' : 'text-[#80ecff]'}>
                      HEAT {driving.heliHeat ?? 0}%
                    </span>
                  </div>
                  <div className="w-full h-1 rounded-full bg-white/15 overflow-hidden mb-1.5">
                    <div
                      className={`h-full transition-all ${(driving.heliHeat || 0) >= 80 ? 'bg-red-500' : (driving.heliHeat || 0) >= 55 ? 'bg-amber-400' : 'bg-[#00f0ff]'}`}
                      style={{ width: `${Math.min(100, Math.max(0, driving.heliHeat || 0))}%` }}
                    />
                  </div>
                  <div className="mt-1 pt-1.5 border-t border-white/10 text-center text-[10px] font-mono font-bold text-[#80ecff] leading-relaxed">
                    [Space] Climb &bull; [Shift] Land &bull; [Click] Nose Guns
                    <br />
                    <span className="text-[#ffd84d]">[F] Exit / Mid-Air Parachute</span>
                  </div>
                </>
              ) : driving.model === 'squalo' ? (
                <div className="mt-1.5 pt-1.5 border-t border-white/10 text-center text-[10px] font-mono font-bold text-pink-200">
                  [W/S] Throttle &bull; Vice Bay &amp; Ocean
                </div>
              ) : (
                <>
                  <div className="flex justify-between text-[10px] font-mono text-white/60">
                    <span>[Shift] Nitro</span>
                    <span>[V] Cam</span>
                    <span>[C] Rear</span>
                    <span>[H] Horn</span>
                  </div>
                  <div className="mt-1.5 pt-1.5 border-t border-white/10 flex items-center justify-center text-[10px] font-mono font-bold">
                    {driving.model === 'rhino' ? (
                      <span className="text-[#ffd84d]">[Click] Tank Cannon &bull; [G] Vigilante</span>
                    ) : driving.model === 'taxi' ? (
                      <span className="text-yellow-300">[G] Taxi Fare Job</span>
                    ) : (
                      <span className="text-[#80ecff]">[Click] Drive-By</span>
                    )}
                  </div>
                </>
              )}
            </div>
          </>
        ) : (
          radarData?.self && (
            <div className="text-right pr-1">
              <div className="font-script text-3xl text-[#ff5fa2] vc-outline leading-none">
                {getDistrictAt(radarData.self.x, radarData.self.z)}
              </div>
              <div className="text-[11px] font-mono font-bold text-white vc-outline-sm mt-1">
                X {Math.round(radarData.self.x)} &bull; Z {Math.round(radarData.self.z)}
                {radarData.packages && (
                  <span className="ml-2 text-[#ffd84d]">
                    &bull; Pkgs {radarData.packages.collected}/{radarData.packages.total}
                  </span>
                )}
                {radarData.secrets && (
                  <span className="ml-2 text-purple-300">
                    &bull; 🥚 {radarData.secrets.found ?? radarData.secrets.discovered ?? radarData.secrets.ids?.length ?? 0}/
                    {radarData.secrets.total ?? 7}
                  </span>
                )}
              </div>
            </div>
          )
        )}
      </div>
      )}

      {/* CONTEXTUAL VEHICLE ENTER PROMPT */}
      {nearbyVehicle && !driving && !anyModalOpen && !chatOpen && !introActive && wastedState.seconds === 0 && (
        <div className="absolute inset-x-0 bottom-20 flex justify-center">
          <div
            className={`flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-medium text-white backdrop-blur-md ${
              nearbyVehicle.isTraffic
                ? 'border-[#ff2a85]/90 shadow-neon-pink'
                : 'border-[#00f0ff]/80 shadow-neon-cyan'
            }`}
            style={{ backgroundColor: 'rgba(9, 6, 22, 0.92)' }}
          >
            <Car className={`w-4 h-4 ${nearbyVehicle.isTraffic ? 'text-[#ff5fa2]' : 'text-[#00f0ff]'}`} />
            {nearbyVehicle.isTraffic ? (
              <span>
                Press <span className="font-mono font-bold text-[#ffb347]">F</span> or{' '}
                <span className="font-mono font-bold text-[#ffb347]">E</span> to{' '}
                <strong className="font-display font-black uppercase tracking-wider text-[#ff5fa2]">
                  CARJACK
                </strong>{' '}
                <strong className="text-[#00f0ff]">{nearbyVehicle.name}</strong>
              </span>
            ) : nearbyVehicle.occupied ? (
              <span>
                Press <span className="font-mono font-bold text-[#ffb347]">F</span> to ride{' '}
                <strong className="text-emerald-300">PASSENGER</strong> in{' '}
                <strong className="text-[#00f0ff]">{nearbyVehicle.name}</strong> &bull;{' '}
                <span className="font-mono font-bold text-[#ff5fa2]">[U]</span> Pull Driver Out
              </span>
            ) : (
              <span>
                Press <span className="font-mono font-bold text-[#ffb347]">F</span> or{' '}
                <span className="font-mono font-bold text-[#ffb347]">E</span> to drive{' '}
                <strong className="text-[#00f0ff]">{nearbyVehicle.name}</strong>
              </span>
            )}
          </div>
        </div>
      )}

      {/* FULL-SCREEN 1986 NEON PSG-1 6x SNIPER SCOPE OVERLAY */}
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
              className="absolute -top-9 px-3 py-1 rounded-full border border-[#ff5fa2]/70 font-mono text-[10px] font-bold tracking-widest uppercase flex items-center gap-2"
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
              className="absolute -bottom-9 px-3 py-1 rounded-full border border-[#00f0ff]/70 font-mono text-[10px] font-bold tracking-widest uppercase text-[#80ecff]"
              style={{ backgroundColor: 'rgba(6, 4, 16, 0.90)' }}
            >
              PSG-1 &bull; 6x OPTIC &bull; [CLICK] FIRE &bull; [Z / RMB] EXIT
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

      {/* 1986 VICE CITY 3D STORY MISSION CUTSCENE LETTERBOX OVERLAY */}
      {!introActive && !paused && radarData?.cutscene && (
        <div className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between">
          <div className="h-14 sm:h-16 w-full bg-black/95 border-b border-[#ffd84d]/50 flex flex-col justify-between">
            <div className="flex-1 flex items-center justify-between px-6">
              <span className="font-display text-xs uppercase tracking-[0.25em] text-[#ffd84d]">
                {radarData.cutscene.title}
              </span>
              <div className="flex items-center gap-3">
                <span
                  className="px-2.5 py-0.5 rounded-full border border-[#ffd84d]/60 font-mono text-[10px] font-bold uppercase tracking-widest text-[#ffd84d]"
                  style={{ backgroundColor: 'rgba(255, 216, 77, 0.14)' }}
                >
                  SHOT {radarData.cutscene.shot || 1}/3
                </span>
                <span className="font-mono text-[11px] uppercase tracking-widest text-[#80ecff]">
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
              className="max-w-2xl px-6 py-4 rounded-2xl border border-white/15 backdrop-blur-md shadow-2xl"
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

      {/* 1986 VICE CITY CINEMATIC INTRO CUTSCENE OVERLAY */}
      {introActive && !paused && (
        <div className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between">
          {/* Top Letterbox Bar */}
          <div className="h-14 sm:h-16 w-full bg-black/95 border-b border-[#ff5fa2]/50 flex items-center justify-between px-6">
            <span className="font-display text-[11px] uppercase tracking-[0.3em] text-[#80ecff]">
              NEON VICE ONLINE &bull; 1986
            </span>
            <span className="font-mono text-[11px] uppercase tracking-widest text-[#ffd84d]">
              LIVE AERIAL INTRO
            </span>
          </div>

          {/* Center-Bottom Title Card */}
          <div className="flex-1 flex flex-col items-center justify-end pb-10 px-4 text-center">
            <div className="font-script text-4xl sm:text-6xl text-[#ff5fa2] vc-outline drop-shadow-[0_6px_26px_rgba(255,42,133,0.75)]">
              Ocean Beach, Vice City — 1986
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

      {/* ICONIC 1986 GTA VICE CITY FULL-SCREEN WASTED / BUSTED CINEMATIC OVERLAY */}
      {(cinematicBanner?.type === 'wasted' || cinematicBanner?.type === 'busted') && (
        <div
          className="fixed inset-0 z-30 pointer-events-none flex flex-col items-center justify-center px-4 overflow-hidden"
          style={
            cinematicBanner.type === 'wasted'
              ? {
                  background:
                    'radial-gradient(ellipse at center, rgba(15, 5, 18, 0.55) 26%, rgba(180, 20, 75, 0.25) 72%, rgba(10, 3, 14, 0.82) 100%)',
                  backdropFilter: 'saturate(0.45) contrast(1.08) blur(2px)',
                  WebkitBackdropFilter: 'saturate(0.45) contrast(1.08) blur(2px)',
                }
              : {
                  background:
                    'radial-gradient(ellipse at center, rgba(6, 10, 26, 0.50) 30%, rgba(6, 10, 26, 0.84) 100%)',
                  backdropFilter: 'saturate(0.62) contrast(1.06) blur(2px)',
                  WebkitBackdropFilter: 'saturate(0.62) contrast(1.06) blur(2px)',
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

          {/* Alternating Red / Blue VCPD Police Flash Edge Vignette for BUSTED */}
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
              <div className="mb-1 font-mono text-[11px] font-bold uppercase tracking-[0.38em] text-[#ffd84d] vc-outline-sm">
                VICE CITY POLICE DEPARTMENT
              </div>
            )}

            {cinematicBanner.type === 'wasted' ? (
              <div
                className="font-script text-7xl sm:text-8xl md:text-9xl vc-outline leading-none tracking-wide"
                style={{
                  color: '#ff5b99',
                  textShadow:
                    '0 0 24px rgba(255, 42, 133, 0.95), 0 0 56px rgba(255, 112, 166, 0.58), -3px -3px 0 #090612, 3px -3px 0 #090612, -3px 3px 0 #090612, 3px 3px 0 #090612, 0 8px 26px rgba(0, 0, 0, 0.88)',
                }}
              >
                {cinematicBanner.title || 'WASTED'}
              </div>
            ) : (
              <div
                className="font-display text-7xl sm:text-8xl md:text-9xl font-black uppercase tracking-[0.14em] vc-outline leading-none"
                style={{
                  color: '#00f0ff',
                  textShadow:
                    '0 0 22px rgba(0, 240, 255, 0.95), 0 0 50px rgba(255, 216, 77, 0.58), -3px -3px 0 #090612, 3px -3px 0 #090612, -3px 3px 0 #090612, 3px 3px 0 #090612, 0 8px 26px rgba(0, 0, 0, 0.88)',
                }}
              >
                {cinematicBanner.title || 'BUSTED'}
              </div>
            )}

            {cinematicBanner.subtitle && (
              <div
                className="mt-4 px-5 py-2 rounded-full border backdrop-blur-md"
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

      {/* FALLBACK BUSTED / WASTED OVERLAY (if wastedState active without cinematicBanner) */}
      {wastedState.seconds > 0 && !cinematicBanner && (
        <div
          className="fixed inset-0 z-30 backdrop-blur-sm flex flex-col items-center justify-center"
          style={{ backgroundColor: 'rgba(26, 5, 24, 0.72)' }}
        >
          <div
            className={`font-display text-5xl sm:text-7xl font-black uppercase tracking-widest ${
              wastedState.busted ? 'text-[#00f0ff] neon-text-cyan' : 'text-[#ff2a85] neon-text-pink'
            }`}
          >
            {wastedState.busted ? 'BUSTED' : 'WASTED'}
          </div>
          <div className="mt-3 px-4 py-1.5 rounded-full bg-black/60 border border-[#00f0ff]/40 font-mono text-sm text-cyan-200">
            Respawning at Ocean Beach in {wastedState.seconds}s...
          </div>
        </div>
      )}
    </div>
  );
}
