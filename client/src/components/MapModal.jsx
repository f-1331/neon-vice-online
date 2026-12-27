import React, { useEffect, useRef, useState } from 'react';
import { Compass, Crosshair, MapPin, Navigation, Trash2, X } from 'lucide-react';
import {
  BRIDGES,
  BUILDINGS,
  PAY_N_SPRAY,
  ROADS,
  getDistrictAt,
} from '../config/worldData';
import { HIDDEN_PACKAGES, STUNT_RAMPS } from '../config/sideActivities';
import { EASTER_EGGS } from '../config/easterEggs';
import { MISSION_START_MARKERS, PROPERTIES } from '../config/economy';
import { loadSaveData } from '../net/SaveManager';

// Map world projection bounds covering the entire 1986 Two-Island + Starfish + Leaf Links + Prawn archipelago
const MAP_MIN_X = -212;
const MAP_MAX_X = 212;
const MAP_MIN_Z = -202;
const MAP_MAX_Z = 202;
const CANVAS_W = 848;
const CANVAS_H = 620;

const QUICK_LANDMARKS = [
  { id: 'ocean-view', label: 'Ocean View Hotel', x: 122, z: 46, color: '#ff5fa2' },
  { id: 'vercetti', label: 'Vercetti Estate (Starfish)', x: 0, z: 12, color: '#ffd84d' },
  { id: 'malibu', label: 'Malibu Club', x: 122, z: -55, color: '#c084fc' },
  { id: 'cortez-pier', label: "Cortez's Yacht Pier", x: 44, z: 140, color: '#00f0ff' },
  { id: 'pay-n-spray', label: "Pay 'n' Spray", x: 60, z: 58, color: '#f59e0b' },
  { id: 'hyman-stadium', label: 'Hyman Stadium', x: -144, z: -124, color: '#38bdf8' },
  { id: 'sunshine-autos', label: 'Sunshine Autos', x: -144, z: 62, color: '#52e685' },
  { id: 'escobar-airport', label: "Escobar Int'l Airport", x: -150, z: 168, color: '#94a3b8' },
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
    x: Math.max(-196, Math.min(196, Math.round(wx))),
    z: Math.max(-188, Math.min(188, Math.round(wz))),
  };
}

export default function MapModal({
  radarData,
  ownedProperties,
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

    let rafId = 0;

    const drawMap = (now) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. Deep Turquoise Atlantic Ocean & Vice Bay Backdrop
    const waterGrad = ctx.createLinearGradient(0, 0, CANVAS_W, 0);
    waterGrad.addColorStop(0.0, '#0a4870');
    waterGrad.addColorStop(0.32, '#0f6c96');
    waterGrad.addColorStop(0.5, '#1393b3');
    waterGrad.addColorStop(0.75, '#159fc0');
    waterGrad.addColorStop(1.0, '#0c7fa6');
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Subtle nautical chart grid across ocean & bay
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < CANVAS_W; gx += 42) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, CANVAS_H);
      ctx.stroke();
    }
    for (let gy = 0; gy < CANVAS_H; gy += 42) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(CANVAS_W, gy);
      ctx.stroke();
    }

    const rectWorld = (x0, z0, x1, z1, fill, stroke = null, strokeW = 1.5) => {
      const a = worldToCanvas(x0, z0);
      const b = worldToCanvas(x1, z1);
      ctx.fillStyle = fill;
      ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = strokeW;
        ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
      }
    };

    const drawIslandHalo = (x0, z0, x1, z1) => {
      const a = worldToCanvas(x0, z0);
      const b = worldToCanvas(x1, z1);
      ctx.fillStyle = 'rgba(94, 234, 245, 0.24)';
      ctx.fillRect(a.x - 4, a.y - 4, b.x - a.x + 8, b.y - a.y + 8);
    };

    // Subtle turquoise shallow-water halos around all 5 islands
    drawIslandHalo(52, -190, 198, 190);
    drawIslandHalo(-198, -190, -52, 190);
    drawIslandHalo(-38, -26, 38, 56);
    drawIslandHalo(-32, -116, 32, -54);
    drawIslandHalo(-28, -182, 28, -138);

    // 2. Iconic 1986 GTA Vice City Archipelago Landmasses
    // === WEST ISLAND (Downtown, Little Haiti, Little Havana, Viceport, Escobar Int'l) ===
    rectWorld(-198, -190, -52, 190, '#c8baa5', '#6e6357', 1.6);

    // Escobar International Airport Tarmac & Runway (-196..-120, 154..186)
    rectWorld(-196, 154, -120, 186, '#2b303a', '#475569', 1.2);
    // Runway centerline dashes & threshold markings
    {
      const rStart = worldToCanvas(-193, 170);
      const rEnd = worldToCanvas(-123, 170);
      ctx.save();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(rStart.x, rStart.y);
      ctx.lineTo(rEnd.x, rEnd.y);
      ctx.stroke();
      ctx.setLineDash([]);
      // Threshold bars on west & east ends
      ctx.fillStyle = '#e2e8f0';
      const thW = worldToCanvas(-194, 158);
      const thE = worldToCanvas(-124, 158);
      const thH = worldToCanvas(-194, 182).y - thW.y;
      for (let i = 0; i < 4; i++) {
        const yy = thW.y + (thH / 4) * i + 2;
        ctx.fillRect(thW.x, yy, 6, 2.2);
        ctx.fillRect(thE.x - 4, yy, 6, 2.2);
      }
      ctx.restore();
    }

    // === EAST ISLAND (Vice Point, Ocean Beach, Washington Beach, Lummus Park, Vice Beach) ===
    rectWorld(52, -190, 146, 190, '#c8baa5', '#6e6357', 1.5);
    // Lush Emerald Lummus Park Strip (146..154)
    rectWorld(146, -190, 154, 190, '#4ca649');
    // Golden Vice Beach Sand (154..198)
    rectWorld(154, -190, 198, 190, '#edd299', '#a68d5b', 1.2);
    // White ocean surf foam along eastern shoreline
    {
      const surfTop = worldToCanvas(198, -190);
      const surfBot = worldToCanvas(198, 190);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(surfTop.x + 1.5, surfTop.y);
      ctx.lineTo(surfBot.x + 1.5, surfBot.y);
      ctx.stroke();
    }

    // Ocean Beach Marina Pier 2 (24..54, 132..148) + Colonel Cortez's White Docked Yacht
    rectWorld(24, 132, 54, 148, '#9b7250', '#5e432c', 1.3);
    {
      // White luxury yacht silhouette docked along Pier 2
      const yp = worldToCanvas(35, 154);
      ctx.save();
      ctx.translate(yp.x, yp.y);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0e4c78';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.quadraticCurveTo(-8, -6, 12, -5);
      ctx.lineTo(15, 0);
      ctx.lineTo(12, 5);
      ctx.quadraticCurveTo(-8, 6, -16, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-5, -2.5, 11, 5);
      ctx.restore();
    }

    // === CENTER ISLANDS ===
    // Starfish Island (-38..38, -26..56): Lush green estate park
    rectWorld(-38, -26, 38, 56, '#56a852', '#3a7038', 1.6);
    // Estate central courtyard lawn accent
    rectWorld(-24, -22, 24, 24, '#79bf6c');

    // Leaf Links Golf Course (-32..32, -116..-54): Vibrant emerald fairway + sand traps
    rectWorld(-32, -116, 32, -54, '#3ab556', '#2a7a3e', 1.5);
    // Mowed fairway stripes & tiny sand traps
    rectWorld(-26, -110, 26, -96, '#4cc967');
    rectWorld(-26, -74, 26, -60, '#4cc967');
    const sandTraps = [
      { x: -16, z: -102, rx: 5, rz: 3.5 },
      { x: 18, z: -100, rx: 4.5, rz: 3 },
      { x: -14, z: -66, rx: 5, rz: 3.5 },
      { x: 15, z: -68, rx: 4.5, rz: 3 },
    ];
    for (const trap of sandTraps) {
      const tp = worldToCanvas(trap.x, trap.z);
      ctx.beginPath();
      ctx.ellipse(tp.x, tp.y, trap.rx, trap.rz, 0.2, 0, Math.PI * 2);
      ctx.fillStyle = '#f3dca8';
      ctx.fill();
      ctx.strokeStyle = '#bfa26b';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    // Prawn Island (-28..28, -182..-138): Film Studio Island
    rectWorld(-28, -182, 28, -138, '#c8b49e', '#746455', 1.5);

    // 3. 4 Iconic Vice Bay Causeway Bridges (z = -160, -85, 15, 110)
    for (const br of BRIDGES) {
      // Concrete bridge outer deck rails
      rectWorld(br.minX, br.z - br.width / 2 - 1.5, br.maxX, br.z + br.width / 2 + 1.5, '#d6cfc2', '#475569', 1.2);
      // Dark asphalt roadway
      rectWorld(br.minX, br.z - br.width / 2 + 1, br.maxX, br.z + br.width / 2 - 1, '#3b3e48');
    }

    // 4. All Vice City Roads & Avenues
    for (const r of ROADS.vertical) {
      rectWorld(r.x - r.width / 2, r.minZ, r.x + r.width / 2, r.maxZ, '#3a3e47');
    }
    for (const r of ROADS.horizontal) {
      rectWorld(r.minX, r.z - r.width / 2, r.maxX, r.z + r.width / 2, '#3a3e47');
    }

    // Subtle golden-yellow centerlines on avenues & causeways
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 1.1;
    for (const r of ROADS.vertical) {
      const p1 = worldToCanvas(r.x, r.minZ);
      const p2 = worldToCanvas(r.x, r.maxZ);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
    for (const r of ROADS.horizontal) {
      const p1 = worldToCanvas(r.minX, r.z);
      const p2 = worldToCanvas(r.maxX, r.z);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }

    // 5. All 22 Iconic Art Deco Buildings & Landmark Footprints
    for (const b of BUILDINGS) {
      const a = worldToCanvas(b.x - b.w / 2, b.z - b.d / 2);
      const c = worldToCanvas(b.x + b.w / 2, b.z + b.d / 2);
      const w = c.x - a.x;
      const h = c.y - a.y;

      let fill = '#efe3d2';
      let border = '#1e1b2e';
      let textColor = '#150d26';

      if (b.id === 'si-vercetti') {
        fill = '#ffe8b8';
        border = '#d97706';
      } else if (b.id === 'ei-oceanview') {
        fill = '#ffd4e5';
        border = '#db2777';
      } else if (b.id === 'ei-malibu') {
        fill = '#f3d0ff';
        border = '#9333ea';
      } else if (b.id === 'wi-stadium') {
        fill = '#bae6fd';
        border = '#0369a1';
      } else if (b.id === 'wi-vcpd') {
        fill = '#dcfce7';
        border = '#15803d';
      } else if (b.deco === 'skyscraper') {
        fill = '#5f7189';
        textColor = '#f8fafc';
      } else if (b.deco === 'airport') {
        fill = '#cbd5e1';
        border = '#0284c7';
      }

      ctx.fillStyle = fill;
      ctx.fillRect(a.x, a.y, w, h);
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(a.x, a.y, w, h);

      // Stadium inner oval detail
      if (b.id === 'wi-stadium') {
        ctx.beginPath();
        ctx.ellipse(a.x + w / 2, a.y + h / 2, w * 0.38, h * 0.34, 0, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(3, 105, 161, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      if (b.sign) {
        ctx.fillStyle = textColor;
        ctx.font = '700 7.2px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.sign, a.x + w / 2, a.y + h / 2);
      }
    }

    // Vercetti Estate Golden Crown emblem on Starfish Island
    {
      const crown = worldToCanvas(0, -19);
      ctx.save();
      ctx.translate(crown.x, crown.y);
      ctx.fillStyle = '#ffd84d';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-7, 4);
      ctx.lineTo(-8, -4);
      ctx.lineTo(-3, 0);
      ctx.lineTo(0, -6);
      ctx.lineTo(3, 0);
      ctx.lineTo(8, -4);
      ctx.lineTo(7, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Ocean Beach Lighthouse Icon at (184, 180)
    {
      const lh = worldToCanvas(184, 180);
      ctx.save();
      ctx.beginPath();
      ctx.arc(lh.x, lh.y, 11, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 216, 77, 0.30)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(lh.x, lh.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ef4444';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(lh.x, lh.y, 2.3, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd84d';
      ctx.fill();
      ctx.restore();
    }

    // 6. Classic Bold GTA Vice City District Watermarks
    const districts = [
      { label: 'VICE POINT', x: 102, z: -101 },
      { label: 'OCEAN BEACH', x: 102, z: 26 },
      { label: 'WASHINGTON BEACH', x: 102, z: 101 },
      { label: 'VICE BEACH', x: 176, z: -22 },
      { label: 'STARFISH ISLAND', x: 0, z: 50 },
      { label: 'LEAF LINKS', x: 0, z: -64 },
      { label: 'PRAWN ISLAND', x: 0, z: -172 },
      { label: 'DOWNTOWN', x: -102, z: -101 },
      { label: 'LITTLE HAITI', x: -166, z: -72 },
      { label: 'LITTLE HAVANA', x: -166, z: 30 },
      { label: 'VICEPORT', x: -102, z: 174 },
      { label: "ESCOBAR INT'L", x: -158, z: 183 },
    ];
    ctx.save();
    ctx.font = '900 10.5px Orbitron, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const d of districts) {
      const pt = worldToCanvas(d.x, d.z);
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(9, 6, 22, 0.85)';
      ctx.strokeText(d.label, pt.x, pt.y);
      ctx.fillStyle = '#ffe8f5';
      ctx.fillText(d.label, pt.x, pt.y);
    }
    ctx.restore();

    // 7. Optional Stunt Ramps (8) & Hidden Packages (20) overlay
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
        ctx.arc(pt.x, pt.y, 2.7, 0, Math.PI * 2);
        ctx.fill();
      }
      const discoveredEggs = new Set(radarData?.secrets?.ids || []);
      for (const egg of EASTER_EGGS) {
        if (egg.trigger === 'shoot_moon') continue;
        const pt = worldToCanvas(egg.x, egg.z);
        const found = discoveredEggs.has(egg.id);
        ctx.save();
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 8.5, 0, Math.PI * 2);
        ctx.fillStyle = found ? 'rgba(255, 216, 77, 0.25)' : 'rgba(192, 132, 252, 0.28)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 5.8, 0, Math.PI * 2);
        ctx.fillStyle = found ? '#291c05' : '#24103a';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = found ? '#ffd84d' : '#c084fc';
        ctx.stroke();
        ctx.fillStyle = found ? '#ffd84d' : '#e9d5ff';
        ctx.font = '900 8.5px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(found ? '✓' : '?', pt.x, pt.y + 0.5);
        ctx.restore();
      }
    }

    // 8. Pay 'n' Spray Marker ("P")
    const pns = worldToCanvas(PAY_N_SPRAY.x, PAY_N_SPRAY.z);
    ctx.beginPath();
    ctx.arc(pns.x, pns.y, 9.5, 0, Math.PI * 2);
    ctx.fillStyle = '#090616';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffd84d';
    ctx.stroke();
    ctx.fillStyle = '#00f0ff';
    ctx.font = '900 10.5px Orbitron, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', pns.x, pns.y + 0.5);

    // 8b. 5 Iconic Glowing Pink Mission Start Letters (L, C, M, D, V)
    for (const mk of MISSION_START_MARKERS) {
      const mp = worldToCanvas(mk.x, mk.z);
      ctx.save();
      ctx.beginPath();
      ctx.arc(mp.x, mp.y, 13.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 42, 133, 0.30)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(mp.x, mp.y, 9.2, 0, Math.PI * 2);
      ctx.fillStyle = '#1b0724';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#ff2a85';
      ctx.stroke();
      ctx.fillStyle = '#ff99cc';
      ctx.font = '900 10.5px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(mk.letter, mp.x, mp.y + 0.5);
      ctx.restore();
    }

    // 8c. Owned Vice City Empire Properties (Emerald "$" Asset Icons)
    const ownedPropList = Array.isArray(radarData?.ownedProperties)
      ? radarData.ownedProperties
      : Array.isArray(ownedProperties)
      ? ownedProperties
      : loadSaveData().ownedProperties || [];
    const ownedPropSet = new Set(ownedPropList);
    for (const prop of PROPERTIES) {
      if (!ownedPropSet.has(prop.id)) continue;
      const pp = worldToCanvas(prop.x, prop.z);
      ctx.save();
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, 9.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.28)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, 6.4, 0, Math.PI * 2);
      ctx.fillStyle = '#064e3b';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#34d399';
      ctx.stroke();
      ctx.fillStyle = '#6ee7b7';
      ctx.font = '900 9px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', pp.x, pp.y + 0.5);
      ctx.restore();
    }

    // 9. Vehicles, Flyable Mavericks (cyan diamond+rotor), Squalo Speedboat (pink triangle), VCPD & Players
    for (const v of radarData?.vehicles || []) {
      const pt = worldToCanvas(v.x, v.z);
      const isMaverick = v.model === 'maverick' || (typeof v.id === 'string' && v.id.startsWith('heli-'));
      const isSqualo = v.model === 'squalo' || (typeof v.id === 'string' && v.id.startsWith('boat-'));

      if (isMaverick) {
        // Bright cyan diamond + rotor cross icon for flyable Maverick helicopters
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.beginPath();
        ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 240, 255, 0.22)';
        ctx.fill();
        // Rotor X blades
        ctx.strokeStyle = '#80ecff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-7.5, -7.5);
        ctx.lineTo(7.5, 7.5);
        ctx.moveTo(7.5, -7.5);
        ctx.lineTo(-7.5, 7.5);
        ctx.stroke();
        // Cyan diamond fuselage
        ctx.beginPath();
        ctx.moveTo(0, -6.5);
        ctx.lineTo(6.5, 0);
        ctx.lineTo(0, 6.5);
        ctx.lineTo(-6.5, 0);
        ctx.closePath();
        ctx.fillStyle = v.occupied ? '#ffd84d' : '#00f0ff';
        ctx.fill();
        ctx.strokeStyle = '#090616';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      } else if (isSqualo) {
        // Hot pink speedboat triangle icon for Squalo
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 42, 133, 0.22)';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(6.2, 5.5);
        ctx.lineTo(-6.2, 5.5);
        ctx.closePath();
        ctx.fillStyle = v.occupied ? '#ffd84d' : '#ff2a85';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.fillStyle = v.occupied ? '#ffb347' : '#38bdf8';
        ctx.fillRect(pt.x - 3, pt.y - 3, 6, 6);
        ctx.strokeStyle = '#090616';
        ctx.lineWidth = 1;
        ctx.strokeRect(pt.x - 3, pt.y - 3, 6, 6);
      }
    }

    for (const cop of radarData?.police || []) {
      const pt = worldToCanvas(cop.x, cop.z);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = cop.sirenOn ? '#ff1e42' : '#16a34a';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    if (radarData?.helicopter) {
      const hp = worldToCanvas(radarData.helicopter.x, radarData.helicopter.z);
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 240, 255, 0.28)';
      ctx.fill();
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 9px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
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

    // 10. Active Story Mission Marker (Big Gold Circle + "★")
    if (radarData?.mission?.waypoint) {
      const wp = worldToCanvas(radarData.mission.waypoint.x, radarData.mission.waypoint.z);
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, 13.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 216, 77, 0.30)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, 8.8, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd84d';
      ctx.fill();
      ctx.strokeStyle = '#ff2a85';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#090616';
      ctx.font = '900 10px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', wp.x, wp.y + 0.5);
    }

    // 10b. Active Side Job Marker (Pulsing Yellow "T" for Taxi or Crimson "V" Target for Vigilante)
    if (
      radarData?.sideJob &&
      Number.isFinite(radarData.sideJob.targetX) &&
      Number.isFinite(radarData.sideJob.targetZ)
    ) {
      const sj = radarData.sideJob;
      const sp = worldToCanvas(sj.targetX, sj.targetZ);
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.008);
      ctx.save();
      if (sj.kind === 'taxi') {
        // Pulsing yellow halo
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 11 + pulse * 5.5, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(250, 204, 21, ${(0.85 - pulse * 0.5).toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 8.8, 0, Math.PI * 2);
        ctx.fillStyle = '#facc15';
        ctx.fill();
        ctx.strokeStyle = '#090616';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#090616';
        ctx.font = '900 10.5px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('T', sp.x, sp.y + 0.5);
      } else {
        // Pulsing crimson Vigilante target reticle
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 11.5 + pulse * 6, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(244, 63, 94, ${(0.88 - pulse * 0.5).toFixed(2)})`;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 9, 0, Math.PI * 2);
        ctx.fillStyle = '#e11d48';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Crosshair ticks
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sp.x - 13, sp.y);
        ctx.lineTo(sp.x - 9.5, sp.y);
        ctx.moveTo(sp.x + 9.5, sp.y);
        ctx.lineTo(sp.x + 13, sp.y);
        ctx.moveTo(sp.x, sp.y - 13);
        ctx.lineTo(sp.x, sp.y - 9.5);
        ctx.moveTo(sp.x, sp.y + 9.5);
        ctx.lineTo(sp.x, sp.y + 13);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 10px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('V', sp.x, sp.y + 0.5);
      }
      ctx.restore();
    }

    // 11. Custom Pink GPS Waypoint Pin
    if (customWaypoint) {
      const gp = worldToCanvas(customWaypoint.x, customWaypoint.z);
      ctx.beginPath();
      ctx.arc(gp.x, gp.y, 13, 0, Math.PI * 2);
      ctx.strokeStyle = '#ff2e97';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(gp.x, gp.y, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ff2e97';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // 12. Local Player Arrow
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
    };

    const hasPulse = Boolean(
      radarData?.sideJob &&
        Number.isFinite(radarData.sideJob.targetX) &&
        Number.isFinite(radarData.sideJob.targetZ)
    );

    if (hasPulse) {
      const tick = (now) => {
        drawMap(now);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(rafId);
    }

    drawMap(performance.now());
    return undefined;
  }, [radarData, ownedProperties, customWaypoint, showCollectibles]);

  const handleCanvasClick = (e) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const cy = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
    const pt = canvasToWorld(cx, cy);
    onSetWaypoint?.({ x: pt.x, z: pt.z, label: `${getDistrictAt(pt.x, pt.z)} (${pt.x}, ${pt.z})` });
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
          className="px-5 py-2.5 border-b border-white/15 flex flex-wrap items-center justify-between gap-3"
          style={{
            background:
              'linear-gradient(90deg, rgba(255,42,133,0.28) 0%, rgba(22,12,46,0.98) 55%, rgba(0,240,255,0.18) 100%)',
          }}
        >
          <div className="flex items-center gap-3">
            <Compass className="w-6 h-6 text-[#ffd84d] shrink-0" />
            <div>
              <h2 className="font-script text-2xl sm:text-3xl text-[#ff5fa2] vc-outline leading-snug">
                Vice City — Two-Island Map
              </h2>
              <p className="text-[11px] text-cyan-200 mt-0.5">
                East Island, Starfish Island, Leaf Links &amp; Mainland &bull; Click map to drop pink 3D GPS &bull;{' '}
                <span className="font-mono text-[#ffd84d]">M</span> /{' '}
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
                  : 'bg-black/40 border-white/20 text-white/60'
              }`}
            >
              {showCollectibles ? 'Hide Ramps & Pkgs' : 'Show Ramps & Pkgs'}
            </button>
            {customWaypoint && (
              <button
                type="button"
                onClick={() => onSetWaypoint?.(null)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 text-xs font-semibold transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear GPS
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-white/10 hover:bg-[#ff2a85]/30 text-white transition"
              aria-label="Close Map"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-3 grid grid-cols-1 lg:grid-cols-12 gap-3 overflow-y-auto">
          {/* Interactive Map Canvas */}
          <div className="lg:col-span-9 flex flex-col gap-2">
            <div className="relative rounded-xl overflow-hidden border-2 border-[#00f0ff]/50 bg-[#0c5d85] shadow-xl flex items-center justify-center">
              <canvas
                ref={canvasRef}
                onClick={handleCanvasClick}
                onMouseMove={handleCanvasMove}
                onMouseLeave={() => setHoverWorld(null)}
                style={{
                  maxHeight: '61vh',
                  maxWidth: '100%',
                  aspectRatio: `${CANVAS_W} / ${CANVAS_H}`,
                  width: 'auto',
                  height: 'auto',
                  display: 'block',
                }}
                className="cursor-crosshair"
              />
              {hoverWorld && (
                <div
                  className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg border border-white/20 text-[11px] font-mono text-cyan-200 pointer-events-none"
                  style={{ backgroundColor: 'rgba(9, 6, 22, 0.92)' }}
                >
                  {getDistrictAt(hoverWorld.x, hoverWorld.z)} &bull; X {hoverWorld.x} &bull; Z{' '}
                  {hoverWorld.z} (Click for GPS)
                </div>
              )}
              <div className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-[#ff2a85] border-2 border-white flex items-center justify-center font-display font-black text-xs text-white shadow">
                N
              </div>
            </div>

            {/* Map Legend */}
            <div
              className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2 rounded-xl border border-white/10 text-[11px] text-white/80"
              style={{ backgroundColor: 'rgba(5, 3, 14, 0.65)' }}
            >
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-white border border-[#ff2a85]" /> You
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#ffd84d] border border-[#ff2a85]" /> Story Mission
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-full bg-[#1b0724] border border-[#ff2a85] text-[9px] font-black text-pink-200 inline-flex items-center justify-center">
                  L
                </span>{' '}
                Mission Givers
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-full bg-emerald-950 border border-emerald-400 text-[9px] font-black text-emerald-300 inline-flex items-center justify-center">
                  $
                </span>{' '}
                Owned Assets
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#ff2e97] border border-white" /> Custom GPS
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="font-mono font-bold text-[#ffd84d]">P</span> Pay 'n' Spray
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#38bdf8]" /> Cars
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#00f0ff] rotate-45 border border-black" /> Maverick Heli
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block w-0 h-0"
                  style={{
                    borderLeft: '5px solid transparent',
                    borderRight: '5px solid transparent',
                    borderBottom: '9px solid #ff2a85',
                  }}
                />{' '}
                Squalo Boat
              </span>
              {radarData?.sideJob && (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={`w-3.5 h-3.5 rounded-full text-[9px] font-black inline-flex items-center justify-center ${
                      radarData.sideJob.kind === 'taxi'
                        ? 'bg-yellow-400 text-black'
                        : 'bg-rose-600 text-white border border-white'
                    }`}
                  >
                    {radarData.sideJob.kind === 'taxi' ? 'T' : 'V'}
                  </span>
                  {radarData.sideJob.kind === 'taxi' ? 'Taxi Fare' : 'Vigilante Target'}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#16a34a] border border-white" /> VCPD
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#00f0ff] rotate-45" /> Ramps (8)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#ff5fa2]" /> Packages ({radarData?.packages?.collected || 0}/20)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-full bg-purple-950 border border-purple-400 text-[9px] font-bold text-purple-200 inline-flex items-center justify-center">
                  ?
                </span>{' '}
                Secrets ({radarData?.secrets?.found ?? radarData?.secrets?.discovered ?? radarData?.secrets?.ids?.length ?? 0}/{radarData?.secrets?.total ?? EASTER_EGGS.length})
              </span>
            </div>
          </div>

          {/* Right Sidebar: Vice City Landmarks & GPS */}
          <div className="lg:col-span-3 flex flex-col gap-2">
            <div
              className="rounded-xl border border-white/10 p-2.5"
              style={{ backgroundColor: 'rgba(5, 3, 14, 0.65)' }}
            >
              <div className="text-[11px] font-display uppercase tracking-wider text-[#ffd84d] mb-2 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                Vice City Landmarks
              </div>
              <div className="space-y-1">
                {QUICK_LANDMARKS.map((lm) => (
                  <div
                    key={lm.id}
                    className="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] transition"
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
                      <span className="text-white/90 font-medium leading-tight">{lm.label}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSetWaypoint?.({ x: lm.x, z: lm.z, label: lm.label });
                        onClose?.();
                      }}
                      className="p-1 rounded bg-[#00f0ff]/20 hover:bg-[#00f0ff]/30 text-[#00f0ff] shrink-0"
                      title="Track GPS & close map"
                    >
                      <Navigation className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {radarData?.mission && (
              <div
                className="rounded-xl border border-[#ffd84d]/50 p-2.5 text-xs space-y-1"
                style={{ backgroundColor: 'rgba(255, 216, 77, 0.12)' }}
              >
                <div className="font-display font-bold uppercase text-[10px] text-[#ffd84d]">
                  Active Story Objective
                </div>
                <div className="font-bold text-white">
                  Ch.{radarData.mission.number}: {radarData.mission.title}
                </div>
                <div className="text-white/80 leading-snug">{radarData.mission.objective}</div>
                <div className="font-mono text-[11px] text-[#00f0ff]">
                  Distance: {radarData.mission.distMeters}m
                </div>
              </div>
            )}

            {customWaypoint && (
              <div
                className="rounded-xl border border-[#ff5fa2]/60 p-2.5 text-xs space-y-1.5"
                style={{ backgroundColor: 'rgba(255, 42, 133, 0.16)' }}
              >
                <div className="flex items-center gap-1.5 font-display font-bold uppercase text-[10px] text-[#ff70b8]">
                  <Crosshair className="w-3.5 h-3.5" />
                  Active GPS Waypoint
                </div>
                <div className="text-white font-semibold leading-snug">{customWaypoint.label}</div>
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
