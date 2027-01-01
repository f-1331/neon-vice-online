import React, { useEffect, useRef, useState } from 'react';
import { CITY_PLACES } from '../config/cityPlaces';
import { OUTER_ISLAND_FILLS, drawPlaceIcon } from './mapPlaces';
import { Compass, Crosshair, MapPin, Navigation, Trash2, X } from 'lucide-react';
import {
  BRIDGES,
  BUILDINGS,
  CAR_DEALERSHIPS,
  CITY_FILLER_BUILDINGS,
  GAS_STATIONS,
  GUN_SHOPS,
  INITIAL_PICKUPS,
  ISLAND_POLYGONS,
  OCEAN_BOUNDS,
  PAY_N_SPRAY,
  ROADS,
  getDistrictAt,
} from '../config/worldData';
import { isBoatModel } from '../config/vehicleSpecs';
import {
  HIDDEN_PACKAGES,
  RAMPAGE_MISSIONS,
  STREET_RACES,
  STUNT_RAMPS,
} from '../config/sideActivities';
import { EASTER_EGGS } from '../config/easterEggs';
import { CASINO_LOCATIONS, MISSION_START_MARKERS, PROPERTIES } from '../config/economy';
import { loadSaveData } from '../net/SaveManager';
import { placeLabel } from './hudFeed';
import { computeShortestRoadRoute } from '../game/RoadNavigator';

// Square 1:1 world projection bounds framing the ENTIRE 3.2km (±1520) 13-Island, 20-Bridge Solmar Mega-Archipelago + ocean
const MAP_EXTENT = 1520;
const MAP_MIN_X = -MAP_EXTENT;
const MAP_MAX_X = MAP_EXTENT;
const MAP_MIN_Z = -MAP_EXTENT;
const MAP_MAX_Z = MAP_EXTENT;
const CANVAS_W = 640;
const CANVAS_H = 640;

// Uniform pixels-per-meter scale so all 13 islands, ovals, and diagonal runways have ZERO stretch
const PX_PER_UNIT = Math.min(
  CANVAS_W / (MAP_MAX_X - MAP_MIN_X),
  CANVAS_H / (MAP_MAX_Z - MAP_MIN_Z)
);
const ORIGIN_X = CANVAS_W * 0.5 - ((MAP_MIN_X + MAP_MAX_X) * 0.5) * PX_PER_UNIT;
const ORIGIN_Y = CANVAS_H * 0.5 - ((MAP_MIN_Z + MAP_MAX_Z) * 0.5) * PX_PER_UNIT;

const QUICK_LANDMARKS = [
  { id: 'ocean-view', label: 'Ocean View Hotel', x: 288, z: 148, color: '#ff5fa2' },
  { id: 'starlight-casino', label: '🎰 Starlight Ocean Casino', x: 282, z: 42, color: '#ffd84d' },
  { id: 'mt-vice-summit', label: '🏔️ Mt. Solmar Highlands Summit', x: -450, z: -1140, color: '#34d399' },
  { id: 'vercetti', label: 'Marlow House (Orchid)', x: 0, z: 68, color: '#ffd84d' },
  { id: 'malibu-vip', label: '✨ Meridian VIP Lounge', x: 277, z: -102, color: '#ff2a85' },
  { id: 'race-ocean', label: '🏁 Ocean Drive Midnight GP', x: 326, z: 48, color: '#fde047' },
  { id: 'race-paradise', label: '🏁 Paradise Grand Prix', x: 924, z: -132, color: '#00f0ff' },
  { id: 'malibu', label: 'Club Meridian', x: 286, z: -102, color: '#c084fc' },
  { id: 'stunt-park', label: 'Solmar Stunt Park (12 Ramps)', x: 24, z: -1124, color: '#ffd84d' },
  { id: 'paradise-casino', label: 'Solmar Grand Casino (Paradise)', x: 938, z: -275, color: '#ff2a85' },
  { id: 'royal-casino', label: 'Royal Solmar Casino (North Keys)', x: 305, z: -1004, color: '#f472b6' },
  { id: 'sunshine-speedway', label: 'Sunshine Speedway (West)', x: -1196, z: 85, color: '#38bdf8' },
  { id: 'south-keys-naval', label: 'Solmar Keys Naval HQ (South)', x: 6, z: 1020, color: '#4ade80' },
  { id: 'cortez-pier', label: "Marina Yacht & Marlin", x: 124, z: 256, color: '#00f0ff' },
  { id: 'key-vice', label: 'Key Solmar Island', x: 0, z: 548, color: '#22d3ee' },
  { id: 'pay-n-spray', label: "Quick Coat", x: 170, z: 185, color: '#f59e0b' },
  { id: 'hyman-stadium', label: 'Gulfstream Stadium', x: -322, z: -355, color: '#38bdf8' },
  { id: 'sunshine-autos', label: '🚗 Gulfside Motors Dealership', x: -322, z: 148, color: '#00f0ff' },
  { id: 'ocean-exotics', label: '🚗 Ocean Drive Exotic Motors', x: 284, z: -230, color: '#00f0ff' },
  { id: 'gas-ocean-beach', label: '⛽ Palmetto Beach Petrol & Gas', x: 172, z: 120, color: '#10b981' },
  { id: 'escobar-airport', label: "Halloran Int'l Airport", x: -340, z: 332, color: '#94a3b8' },
  { id: 'fort-baxter', label: 'Fort Calder Air Base', x: -540, z: 324, color: '#a3e635' },
  { id: 'cape-lighthouse', label: 'Cape Solmar Lighthouse', x: 404, z: 642, color: '#fb7185' },
  ...GUN_SHOPS.map((g) => ({ id: g.id, label: `🎯 ${g.name}`, x: g.x, z: g.z, color: '#fb923c' })),
  ...CITY_PLACES.map((p) => ({ id: `place-${p.id}`, label: p.name, x: p.x, z: p.z, color: '#34d399' })),
];

const LEAF_LINKS_CONNECTOR = [
  [-16, -145],
  [16, -145],
  [16, -112],
  [-16, -112],
];

const ESCOBAR_RUNWAYS = [
  { x0: -415, z0: 345, x1: -265, z1: 412 },
  { x0: -415, z0: 408, x1: -275, z1: 342 },
];

function worldToCanvas(wx, wz) {
  return {
    x: ORIGIN_X + wx * PX_PER_UNIT,
    y: ORIGIN_Y + wz * PX_PER_UNIT,
  };
}

function canvasToWorld(cx, cy) {
  const wx = (cx - ORIGIN_X) / PX_PER_UNIT;
  const wz = (cy - ORIGIN_Y) / PX_PER_UNIT;
  return {
    x: Math.max(OCEAN_BOUNDS.minX + 20, Math.min(OCEAN_BOUNDS.maxX - 20, Math.round(wx))),
    z: Math.max(OCEAN_BOUNDS.minZ + 20, Math.min(OCEAN_BOUNDS.maxZ - 20, Math.round(wz))),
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
  const [showCollectibles, setShowCollectibles] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  const zoomFactor = zoomed ? 2.0 : 1.0;
  const focusX = zoomed && radarData?.self ? radarData.self.x : 0;
  const focusZ = zoomed && radarData?.self ? radarData.self.z : 0;

  // Instant Google Maps-style shortest road route computation (updates live even while Map is paused!)
  const liveRouteTarget = customWaypoint
    ? { x: customWaypoint.x, z: customWaypoint.z, isCustom: true, label: customWaypoint.label }
    : radarData?.mission?.waypoint
      ? {
          x: radarData.mission.waypoint.x,
          z: radarData.mission.waypoint.z,
          isCustom: false,
          label: radarData.mission.title || 'Story Objective',
        }
      : null;

  const liveRoute =
    radarData?.self && liveRouteTarget
      ? computeShortestRoadRoute(
          radarData.self.x,
          radarData.self.z,
          liveRouteTarget.x,
          liveRouteTarget.z,
          { speedMps: 26, headingYaw: radarData.self.yaw }
        )
      : null;

  const projectToCanvas = (wx, wz) => ({
    x: CANVAS_W * 0.5 + (wx - focusX) * PX_PER_UNIT * zoomFactor,
    y: CANVAS_H * 0.5 + (wz - focusZ) * PX_PER_UNIT * zoomFactor,
  });

  const unprojectFromCanvas = (cx, cy) => {
    const wx = focusX + (cx - CANVAS_W * 0.5) / (PX_PER_UNIT * zoomFactor);
    const wz = focusZ + (cy - CANVAS_H * 0.5) / (PX_PER_UNIT * zoomFactor);
    return {
      x: Math.max(OCEAN_BOUNDS.minX + 20, Math.min(OCEAN_BOUNDS.maxX - 20, Math.round(wx))),
      z: Math.max(OCEAN_BOUNDS.minZ + 20, Math.min(OCEAN_BOUNDS.maxZ - 20, Math.round(wz))),
    };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = CANVAS_W * dpr;
    canvas.height = CANVAS_H * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;

    const tracePolygon = (points) => {
      if (!points || points.length === 0) return;
      const p0 = worldToCanvas(points[0][0], points[0][1]);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      for (let i = 1; i < points.length; i++) {
        const pt = worldToCanvas(points[i][0], points[i][1]);
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
    };

    const rectWorld = (x0, z0, x1, z1, fill, stroke = null, strokeW = 1.4) => {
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

    const drawRunway = (x0, z0, x1, z1) => {
      const a = worldToCanvas(x0, z0);
      const b = worldToCanvas(x1, z1);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const rwWidth = Math.max(9, 14 * PX_PER_UNIT);

      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(ang);

      // Runway outer shoulder & dark tarmac surface
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, -rwWidth / 2 - 1.2, len, rwWidth + 2.4);
      ctx.fillStyle = '#1f242e';
      ctx.fillRect(0, -rwWidth / 2, len, rwWidth);

      // Crisp white centerline dashes
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 4.5]);
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(len - 8, 0);
      ctx.stroke();
      ctx.setLineDash([]);

      // Runway threshold piano-key markings on both ends
      ctx.fillStyle = '#e2e8f0';
      for (let i = -1; i <= 1; i++) {
        ctx.fillRect(2, i * 2.4 - 0.7, 4.5, 1.4);
        ctx.fillRect(len - 6.5, i * 2.4 - 0.7, 4.5, 1.4);
      }
      ctx.restore();
    };

    const drawMap = (now) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Apply clean 2x player-centered camera transform when zoomed in
      if (zoomed) {
        const fp = worldToCanvas(focusX, focusZ);
        ctx.translate(CANVAS_W * 0.5, CANVAS_H * 0.5);
        ctx.scale(zoomFactor, zoomFactor);
        ctx.translate(-fp.x, -fp.y);
      }

      // 1. Deep Caribbean Turquoise Atlantic Ocean & Solmar Bay Backdrop
      const waterGrad = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
      waterGrad.addColorStop(0.0, '#07486d');
      waterGrad.addColorStop(0.25, '#0b6e98');
      waterGrad.addColorStop(0.5, '#1297b8');
      waterGrad.addColorStop(0.76, '#14a3c4');
      waterGrad.addColorStop(1.0, '#097099');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Subtle brighter Caribbean turquoise bloom in central Solmar Bay
      const bayCenter = worldToCanvas(0, 20);
      const bayGrad = ctx.createRadialGradient(
        bayCenter.x,
        bayCenter.y,
        24,
        bayCenter.x,
        bayCenter.y,
        280
      );
      bayGrad.addColorStop(0, 'rgba(56, 240, 232, 0.22)');
      bayGrad.addColorStop(0.65, 'rgba(20, 184, 212, 0.08)');
      bayGrad.addColorStop(1, 'rgba(7, 72, 109, 0)');
      ctx.fillStyle = bayGrad;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Faint nautical chart coordinate grid across the expanded 3.2km archipelago
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.065)';
      ctx.lineWidth = 1;
      for (let wx = -1600; wx <= 1600; wx += 250) {
        const pt = worldToCanvas(wx, 0);
        if (pt.x < 0 || pt.x > CANVAS_W) continue;
        ctx.beginPath();
        ctx.moveTo(pt.x, 0);
        ctx.lineTo(pt.x, CANVAS_H);
        ctx.stroke();
      }
      for (let wz = -1600; wz <= 1600; wz += 250) {
        const pt = worldToCanvas(0, wz);
        if (pt.y < 0 || pt.y > CANVAS_H) continue;
        ctx.beginPath();
        ctx.moveTo(0, pt.y);
        ctx.lineTo(CANVAS_W, pt.y);
        ctx.stroke();
      }

      // 2. Soft Shallow-Water Cyan Shoreline Glow around EVERY Organic Island Polygon
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      for (const poly of ISLAND_POLYGONS) {
        tracePolygon(poly.points);
        ctx.strokeStyle = 'rgba(56, 240, 232, 0.18)';
        ctx.lineWidth = 18;
        ctx.stroke();

        tracePolygon(poly.points);
        ctx.strokeStyle = 'rgba(56, 240, 232, 0.45)';
        ctx.lineWidth = 10;
        ctx.stroke();
      }
      tracePolygon(LEAF_LINKS_CONNECTOR);
      ctx.strokeStyle = 'rgba(56, 240, 232, 0.45)';
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.restore();

      // Fairway Cay Golf Fairway Connector between North & South islets
      tracePolygon(LEAF_LINKS_CONNECTOR);
      ctx.fillStyle = '#43a84a';
      ctx.fill();
      ctx.strokeStyle = '#266d2e';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 3. Exact Organic 1986 Solmar Island Polygons
      for (const poly of ISLAND_POLYGONS) {
        if (poly.id === 'east-island') {
          tracePolygon(poly.points);
          ctx.fillStyle = '#cbbba3';
          ctx.fill();

          // Clip Lummus Park & Sweeping Curved Golden Solmar Beach Sand strictly inside East Island polygon
          ctx.save();
          tracePolygon(poly.points);
          ctx.clip();

          // Sweeping Emerald Lummus Park strip (x: 315..327)
          rectWorld(315, -795, 327, 725, '#4ca649');
          rectWorld(318, -795, 323, 725, '#5ec25a');

          // Wide Curved Golden Solmar Beach Sand along core strip & full 1.8km Atlantic shore
          rectWorld(327, -395, 412, 420, '#edd29b');
          rectWorld(422, -795, 515, 725, '#edd29b');

          // Soft beach sand berm contour line
          const bermTop = worldToCanvas(422, -775);
          const bermBot = worldToCanvas(422, 700);
          ctx.strokeStyle = 'rgba(166, 141, 91, 0.55)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(bermTop.x, bermTop.y);
          ctx.lineTo(bermBot.x, bermBot.y);
          ctx.stroke();
          ctx.restore();

          // Crisp Atlantic ocean surf foam highlight hugging the full curved eastern shoreline
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
          ctx.lineWidth = 2.0;
          ctx.lineJoin = 'round';
          ctx.beginPath();
          for (let i = 2; i <= 11; i++) {
            const pt = worldToCanvas(poly.points[i][0] + 3.0, poly.points[i][1]);
            if (i === 2) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          }
          ctx.stroke();
          ctx.restore();

          tracePolygon(poly.points);
          ctx.strokeStyle = '#6e6357';
          ctx.lineWidth = 1.6;
          ctx.lineJoin = 'round';
          ctx.stroke();
        } else if (poly.id === 'west-island') {
          tracePolygon(poly.points);
          ctx.fillStyle = '#c5b59d';
          ctx.fill();

          // Clip Halloran International Airport tarmac apron & diagonal X-runways inside West Island
          ctx.save();
          tracePolygon(poly.points);
          ctx.clip();

          // Southwest Airport Peninsula Apron Pad
          rectWorld(-445, 316, -246, 445, '#3b4250');
          // Subtle taxiway concrete apron right in front of Terminal
          rectWorld(-398, 298, -310, 326, '#7a828f');

          // Crisscrossing Diagonal X-Runways
          for (const rw of ESCOBAR_RUNWAYS) {
            drawRunway(rw.x0, rw.z0, rw.x1, rw.z1);
          }

          // Re-draw crisp intersection center patch so both runways cross cleanly
          const xMid = worldToCanvas(-343, 376);
          ctx.fillStyle = '#1f242e';
          ctx.beginPath();
          ctx.arc(xMid.x, xMid.y, 4.2, 0, Math.PI * 2);
          ctx.fill();

          // Fort Calder Air Base olive military tarmac apron & yellow heli-pad rings
          rectWorld(-608, 339, -472, 551, '#46513d');
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 1.4;
          for (const [hx, hz] of [[-540, 425], [-598, 510]]) {
            const hp = worldToCanvas(hx, hz);
            ctx.beginPath();
            ctx.arc(hp.x, hp.y, Math.max(4.5, 11 * PX_PER_UNIT), 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();

          tracePolygon(poly.points);
          ctx.strokeStyle = '#6e6357';
          ctx.lineWidth = 1.6;
          ctx.lineJoin = 'round';
          ctx.stroke();
        } else if (poly.id === 'starfish-island') {
          tracePolygon(poly.points);
          ctx.fillStyle = '#4ea654';
          ctx.fill();

          // Lush central estate park oval inside Orchid Key
          ctx.save();
          tracePolygon(poly.points);
          ctx.clip();
          const sc = worldToCanvas(0, 74);
          ctx.beginPath();
          ctx.ellipse(sc.x, sc.y, 56 * PX_PER_UNIT, 48 * PX_PER_UNIT, 0, 0, Math.PI * 2);
          ctx.fillStyle = '#65bf67';
          ctx.fill();
          // Mansion grand circular driveway
          const dv = worldToCanvas(0, 62);
          ctx.beginPath();
          ctx.ellipse(dv.x, dv.y, 18 * PX_PER_UNIT, 9 * PX_PER_UNIT, 0, 0, Math.PI * 2);
          ctx.strokeStyle = '#dfd3be';
          ctx.lineWidth = 2.6;
          ctx.stroke();
          ctx.restore();

          tracePolygon(poly.points);
          ctx.strokeStyle = '#2c6a32';
          ctx.lineWidth = 1.6;
          ctx.lineJoin = 'round';
          ctx.stroke();
        } else if (poly.id === 'leaf-links-north' || poly.id === 'leaf-links-south') {
          tracePolygon(poly.points);
          ctx.fillStyle = '#43a84a';
          ctx.fill();

          ctx.save();
          tracePolygon(poly.points);
          ctx.clip();

          // Mowed emerald fairway bands & classic beige golf sand traps
          const traps =
            poly.id === 'leaf-links-north'
              ? [
                  { x: -24, z: -182, rx: 5.5, ry: 3.4, rot: 0.25 },
                  { x: 28, z: -178, rx: 5.0, ry: 3.2, rot: -0.2 },
                  { x: 14, z: -148, rx: 4.5, ry: 2.8, rot: 0.15 },
                ]
              : [
                  { x: -26, z: -98, rx: 5.6, ry: 3.4, rot: -0.22 },
                  { x: 30, z: -86, rx: 5.2, ry: 3.2, rot: 0.25 },
                  { x: -10, z: -60, rx: 4.8, ry: 3.0, rot: -0.1 },
                ];

          const stripeY = poly.id === 'leaf-links-north' ? [-202, -172, -144] : [-114, -84, -56];
          for (const sy of stripeY) {
            rectWorld(-70, sy, 70, sy + 13, 'rgba(116, 224, 120, 0.28)');
          }
          for (const trap of traps) {
            const tp = worldToCanvas(trap.x, trap.z);
            ctx.beginPath();
            ctx.ellipse(tp.x, tp.y, trap.rx, trap.ry, trap.rot, 0, Math.PI * 2);
            ctx.fillStyle = '#f3dca8';
            ctx.fill();
            ctx.strokeStyle = '#bfa26b';
            ctx.lineWidth = 0.9;
            ctx.stroke();
          }
          ctx.restore();

          tracePolygon(poly.points);
          ctx.strokeStyle = '#256b2e';
          ctx.lineWidth = 1.5;
          ctx.lineJoin = 'round';
          ctx.stroke();
        } else if (poly.id === 'prawn-island') {
          tracePolygon(poly.points);
          ctx.fillStyle = '#c6b39d';
          ctx.fill();
          ctx.strokeStyle = '#746455';
          ctx.lineWidth = 1.5;
          ctx.lineJoin = 'round';
          ctx.stroke();
        } else if (poly.id === 'key-vice-island') {
          tracePolygon(poly.points);
          ctx.fillStyle = '#4ea654';
          ctx.fill();

          ctx.save();
          tracePolygon(poly.points);
          ctx.clip();
          rectWorld(-29, 537, 29, 551, '#f3e3ce');
          const poolPt = worldToCanvas(0, 544);
          ctx.beginPath();
          ctx.arc(poolPt.x, poolPt.y, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = '#22d3ee';
          ctx.fill();
          rectWorld(-23, 618, 23, 626, '#00f0ff');
          ctx.restore();

          tracePolygon(poly.points);
          ctx.strokeStyle = '#2c6a32';
          ctx.lineWidth = 1.5;
          ctx.lineJoin = 'round';
          ctx.stroke();
        } else if (poly.id === 'atlantic-paradise-key') {
          tracePolygon(poly.points);
          ctx.fillStyle = '#d4c3ab';
          ctx.fill();
          ctx.save();
          tracePolygon(poly.points);
          ctx.clip();
          rectWorld(1135, -490, 1265, 490, '#edd29b');
          rectWorld(1118, -480, 1136, 480, '#52b855');
          ctx.restore();
          tracePolygon(poly.points);
          ctx.strokeStyle = '#6e6357';
          ctx.lineWidth = 1.5;
          ctx.lineJoin = 'round';
          ctx.stroke();
        } else if (poly.id === 'west-industrial-island') {
          tracePolygon(poly.points);
          ctx.fillStyle = '#b4aca1';
          ctx.fill();
          tracePolygon(poly.points);
          ctx.strokeStyle = '#5c554d';
          ctx.lineWidth = 1.5;
          ctx.lineJoin = 'round';
          ctx.stroke();
        } else if (poly.id === 'north-bay-keys') {
          tracePolygon(poly.points);
          ctx.fillStyle = '#d2c2aa';
          ctx.fill();
          tracePolygon(poly.points);
          ctx.strokeStyle = '#6e6357';
          ctx.lineWidth = 1.5;
          ctx.lineJoin = 'round';
          ctx.stroke();
        } else if (['south-vice-keys', 'windward-key', 'mangrove-cay', 'harvest-island'].includes(poly.id)) {
          tracePolygon(poly.points);
          ctx.fillStyle = OUTER_ISLAND_FILLS[poly.id] || '#4ea654';
          ctx.fill();
          tracePolygon(poly.points);
          ctx.strokeStyle = '#2c6a32';
          ctx.lineWidth = 1.5;
          ctx.lineJoin = 'round';
          ctx.stroke();
        } else if (poly.id === 'cortez-pier') {
          tracePolygon(poly.points);
          ctx.fillStyle = '#9b7250';
          ctx.fill();
          ctx.strokeStyle = '#5e432c';
          ctx.lineWidth = 1.4;
          ctx.stroke();

          // Subtle wooden plank lines on Palmetto Beach Marina Pier 2
          ctx.strokeStyle = 'rgba(72, 46, 26, 0.45)';
          ctx.lineWidth = 0.9;
          for (let px = 110; px <= 150; px += 8) {
            const top = worldToCanvas(px, 245);
            const bot = worldToCanvas(px, 267);
            ctx.beginPath();
            ctx.moveTo(top.x, top.y);
            ctx.lineTo(bot.x, bot.y);
            ctx.stroke();
          }
        }
      }

      // 3b. Mt. Solmar Highlands Mountain Peninsula (x: -690..-210, z: -1360..-775)
      {
        const mtPts = [
          [-690, -775],
          [-690, -1220],
          [-620, -1330],
          [-450, -1360],
          [-265, -1330],
          [-210, -1210],
          [-210, -775],
        ];
        // Shallow-water turquoise shoreline glow
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        tracePolygon(mtPts);
        ctx.strokeStyle = 'rgba(56, 240, 232, 0.36)';
        ctx.lineWidth = 10;
        ctx.stroke();

        // Base sandy-emerald peninsula footprint
        tracePolygon(mtPts);
        ctx.fillStyle = '#3a8f58';
        ctx.fill();
        ctx.strokeStyle = '#245e3a';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Clip layered topographic elevation contour ellipses inside the mountain landmass
        tracePolygon(mtPts);
        ctx.clip();

        const drawContourEllipse = (wx, wz, rxW, rzW, fill, stroke, lineW = 1.1) => {
          const c = worldToCanvas(wx, wz);
          ctx.beginPath();
          ctx.ellipse(c.x, c.y, rxW * PX_PER_UNIT, rzW * PX_PER_UNIT, 0, 0, Math.PI * 2);
          if (fill) {
            ctx.fillStyle = fill;
            ctx.fill();
          }
          if (stroke) {
            ctx.strokeStyle = stroke;
            ctx.lineWidth = lineW;
            ctx.stroke();
          }
        };

        // Emerald foothills -> mid green terrace -> terracotta ridge -> alpine crest
        drawContourEllipse(-450, -1080, 224, 268, '#2d8a56', 'rgba(52, 211, 153, 0.72)', 1.2);
        drawContourEllipse(-450, -1105, 182, 212, '#3d9d62', 'rgba(110, 231, 183, 0.65)', 1.1);
        drawContourEllipse(-450, -1125, 138, 156, '#c86b56', 'rgba(251, 146, 60, 0.85)', 1.3);
        drawContourEllipse(-590, -1180, 58, 52, '#a85549', 'rgba(253, 186, 116, 0.75)', 1.0);
        drawContourEllipse(-295, -1080, 50, 46, '#b05a4d', 'rgba(253, 186, 116, 0.75)', 1.0);
        drawContourEllipse(-450, -1140, 84, 86, '#7f6ca3', 'rgba(255, 216, 77, 0.82)', 1.25);

        // Winding switchback mountain road line from Downtown (z=-775) up to Summit Plaza (z=-1118)
        const getSwitchbackX = (z) => {
          const t = Math.max(0, Math.min(1, (-775 - z) / 335));
          return -450 + Math.sin(t * Math.PI * 2) * 38;
        };
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let z = -772; z >= -1118; z -= 6) {
          const rp = worldToCanvas(getSwitchbackX(z), z);
          if (z === -772) ctx.moveTo(rp.x, rp.y);
          else ctx.lineTo(rp.x, rp.y);
        }
        ctx.strokeStyle = '#1f242e';
        ctx.lineWidth = Math.max(3.6, 13 * PX_PER_UNIT);
        ctx.stroke();

        ctx.beginPath();
        for (let z = -772; z >= -1118; z -= 6) {
          const rp = worldToCanvas(getSwitchbackX(z), z);
          if (z === -772) ctx.moveTo(rp.x, rp.y);
          else ctx.lineTo(rp.x, rp.y);
        }
        ctx.strokeStyle = '#ffd84d';
        ctx.lineWidth = 1.05;
        ctx.setLineDash([4, 3.5]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Glowing cyan-gold Summit Plaza at (-450, -1140)
        const sp = worldToCanvas(-450, -1140);
        const plazaR = Math.max(7.5, 43 * PX_PER_UNIT);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, plazaR + 3.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 240, 255, 0.34)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, plazaR, 0, Math.PI * 2);
        ctx.fillStyle = '#2b243b';
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#00f0ff';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, plazaR * 0.56, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd84d';
        ctx.fill();
        ctx.strokeStyle = '#ff2a85';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Turquoise Crystal Waterfall splash badge at (-275, -1060)
        const wfTopPt = worldToCanvas(-288, -1072);
        const wfPt = worldToCanvas(-275, -1060);
        const wfBotPt = worldToCanvas(-244, -1032);
        ctx.beginPath();
        ctx.moveTo(wfTopPt.x, wfTopPt.y);
        ctx.lineTo(wfBotPt.x, wfBotPt.y);
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
        ctx.lineWidth = 3.6;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(wfPt.x, wfPt.y, 7.6, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(34, 211, 238, 0.36)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(wfPt.x, wfPt.y, 4.6, 0, Math.PI * 2);
        ctx.fillStyle = '#22d3ee';
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.restore();
      }

      // Docked White the Harbor Master Yacht at (76, 256) right beside Palmetto Beach Marina Pier 2!
      {
        const yp = worldToCanvas(76, 256);
        ctx.save();
        ctx.translate(yp.x, yp.y);

        // Soft cyan harbor water wake around the hull
        ctx.beginPath();
        ctx.ellipse(0, 0, 21, 9, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.20)';
        ctx.fill();

        // Luxury white yacht hull silhouette
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0c4a6e';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.quadraticCurveTo(-9, -6.5, 13, -5.5);
        ctx.lineTo(17, 0);
        ctx.lineTo(13, 5.5);
        ctx.quadraticCurveTo(-9, 6.5, -18, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Upper deck cabin & sky-blue bridge glass
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(-7, -3.2, 16, 6.4);
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(-5, -2.2, 8, 4.4);
        ctx.restore();
      }

      // 4. All 14 Sweeping Causeway & Skyway Bridges (Horizontal & Vertical)
      for (const br of BRIDGES) {
        if (br.orientation === 'vertical') {
          rectWorld(
            br.x - br.width / 2 - 2.2,
            br.minZ,
            br.x + br.width / 2 + 2.2,
            br.maxZ,
            '#d8d0c3',
            '#475569',
            1.1
          );
          rectWorld(br.x - br.width / 2 + 1.2, br.minZ, br.x + br.width / 2 - 1.2, br.maxZ, '#393d47');
        } else {
          // Concrete outer bridge guardrails
          rectWorld(
            br.minX,
            br.z - br.width / 2 - 2.2,
            br.maxX,
            br.z + br.width / 2 + 2.2,
            '#d8d0c3',
            '#475569',
            1.1
          );
          // Dark asphalt bridge deck
          rectWorld(br.minX, br.z - br.width / 2 + 1.2, br.maxX, br.z + br.width / 2 - 1.2, '#393d47');
        }
      }

      // 5. All Solmar Avenues & Crosstown Roads
      for (const r of ROADS.vertical) {
        rectWorld(r.x - r.width / 2, r.minZ, r.x + r.width / 2, r.maxZ, '#3a3e48');
      }
      for (const r of ROADS.horizontal) {
        rectWorld(r.minX, r.z - r.width / 2, r.maxX, r.z + r.width / 2, '#3a3e48');
      }

      // Golden-yellow centerlines on all avenues & causeways
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.58)';
      ctx.lineWidth = 1.05;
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

      // 5a. Dedicated Solmar Stunt Park Arena Pad (x: 30..106, z: -1205..-1043)
      rectWorld(30, -1205, 106, -1043, '#1a152e', '#ff2a85', 1.2);

      // 5b. Lightweight Muted Silhouettes of all 125 Instanced City Filler Blocks
      ctx.fillStyle = 'rgba(218, 206, 190, 0.72)';
      ctx.strokeStyle = 'rgba(45, 38, 56, 0.38)';
      ctx.lineWidth = 0.6;
      for (let i = 0; i < CITY_FILLER_BUILDINGS.length; i++) {
        const fb = CITY_FILLER_BUILDINGS[i];
        const fa = worldToCanvas(fb.x - fb.w / 2, fb.z - fb.d / 2);
        const fc = worldToCanvas(fb.x + fb.w / 2, fb.z + fb.d / 2);
        ctx.fillRect(fa.x, fa.y, fc.x - fa.x, fc.y - fa.y);
        ctx.strokeRect(fa.x, fa.y, fc.x - fa.x, fc.y - fa.y);
      }

      // 6. All 40 Iconic 1986 Solmar Buildings & Landmarks
      for (const b of BUILDINGS) {
        const a = worldToCanvas(b.x - b.w / 2, b.z - b.d / 2);
        const c = worldToCanvas(b.x + b.w / 2, b.z + b.d / 2);
        const w = c.x - a.x;
        const h = c.y - a.y;

        let fill = '#efe3d2';
        let border = '#1e1b2e';
        let textColor = '#150d26';

        if (b.id === 'si-vercetti' || b.id === 'kv-resort') {
          fill = '#ffe8b8';
          border = '#d97706';
        } else if (b.id === 'ei-oceanview') {
          fill = '#ffd4e5';
          border = '#db2777';
        } else if (b.id === 'ei-malibu') {
          fill = '#f3d0ff';
          border = '#9333ea';
        } else if (b.id === 'wi-baxter-hq' || b.id === 'wi-baxter-hangar') {
          fill = '#6b7a5e';
          border = '#facc15';
          textColor = '#fef9c3';
        } else if (b.id === 'wi-stadium') {
          fill = '#bae6fd';
          border = '#0369a1';
        } else if (b.deco === 'vcpd') {
          fill = '#dcfce7';
          border = '#15803d';
        } else if (b.deco === 'skyscraper') {
          fill = '#52647d';
          border = '#0f172a';
          textColor = '#f8fafc';
        } else if (b.deco === 'airport') {
          fill = '#cbd5e1';
          border = '#0284c7';
        } else if (b.deco === 'mall') {
          fill = '#ffe4d6';
          border = '#ea580c';
        } else if (b.deco === 'showroom') {
          fill = '#fce7f3';
          border = '#0284c7';
        } else if (b.deco === 'villa') {
          fill = '#f6e1cd';
          border = '#b45309';
        }

        ctx.fillStyle = fill;
        ctx.fillRect(a.x, a.y, w, h);
        ctx.strokeStyle = border;
        ctx.lineWidth = 1.25;
        ctx.strokeRect(a.x, a.y, w, h);

        // Gulfstream Memorial Stadium inner arena oval detail
        if (b.id === 'wi-stadium') {
          ctx.beginPath();
          ctx.ellipse(a.x + w / 2, a.y + h / 2, w * 0.39, h * 0.36, 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(3, 105, 161, 0.7)';
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }

        // Crisp building label for major buildings (skip tiny villas to avoid clutter)
        if (b.sign && w >= 18) {
          ctx.fillStyle = textColor;
          ctx.font = '700 5.4px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(b.sign, a.x + w / 2, a.y + h / 2);
        }
      }

      // Golden Crown Emblem on Marlow House (Orchid Key)
      {
        const crown = worldToCanvas(0, 23);
        ctx.save();
        ctx.translate(crown.x, crown.y);
        ctx.fillStyle = '#ffd84d';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-6.5, 3.8);
        ctx.lineTo(-7.5, -3.5);
        ctx.lineTo(-2.8, 0);
        ctx.lineTo(0, -5.8);
        ctx.lineTo(2.8, 0);
        ctx.lineTo(7.5, -3.5);
        ctx.lineTo(6.5, 3.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Palmetto Beach Lighthouse Beacon at (332, 405)
      {
        const lh = worldToCanvas(332, 405);
        ctx.save();
        ctx.beginPath();
        ctx.arc(lh.x, lh.y, 11.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 216, 77, 0.34)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(lh.x, lh.y, 5.8, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ef4444';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(lh.x, lh.y, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd84d';
        ctx.fill();
        ctx.restore();
      }

      // Named places
      ctx.save();
      for (const p of CITY_PLACES) {
        const pt = worldToCanvas(p.x, p.z);
        // The canvas is shown at about half size: big icons at 1x, names once zoomed in
        drawPlaceIcon(ctx, p.kind, pt.x, pt.y, zoomed ? 10 : 14);
        if (!zoomed) continue;
        ctx.font = '700 11px system-ui, sans-serif';
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = 'rgba(9, 6, 22, 0.85)';
        ctx.fillStyle = '#ffffff';
        // Two lines, or neighbours' names run into each other
        const [first, ...rest] = p.name.split(' ');
        [first, rest.join(' ')].forEach((line, i) => {
          ctx.strokeText(line, pt.x, pt.y + 14 + i * 11);
          ctx.fillText(line, pt.x, pt.y + 14 + i * 11);
        });
      }
      ctx.restore();

      // 8. Optional Collectibles: 8 Stunt Ramps, 20 Hidden Packages & 7 Easter Egg "?" Rumors
      if (showCollectibles) {
        for (const r of STUNT_RAMPS) {
          const pt = worldToCanvas(r.x, r.z);
          ctx.fillStyle = '#00f0ff';
          ctx.strokeStyle = '#090616';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y - 4.8);
          ctx.lineTo(pt.x + 4.8, pt.y + 3.8);
          ctx.lineTo(pt.x - 4.8, pt.y + 3.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        for (const pkg of HIDDEN_PACKAGES) {
          const pt = worldToCanvas(pkg.x, pkg.z);
          ctx.fillStyle = '#ff5fa2';
          ctx.strokeStyle = '#090616';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        const discoveredEggs = new Set(radarData?.secrets?.ids || []);
        for (const egg of EASTER_EGGS) {
          const pt = worldToCanvas(egg.x, egg.z);
          const found = discoveredEggs.has(egg.id);
          ctx.save();
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 8.0, 0, Math.PI * 2);
          ctx.fillStyle = found ? 'rgba(255, 216, 77, 0.24)' : 'rgba(192, 132, 252, 0.28)';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 5.4, 0, Math.PI * 2);
          ctx.fillStyle = found ? '#291c05' : '#24103a';
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = found ? '#ffd84d' : '#c084fc';
          ctx.stroke();
          ctx.fillStyle = found ? '#ffd84d' : '#e9d5ff';
          ctx.font = '900 8px Orbitron, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(found ? '✓' : '?', pt.x, pt.y + 0.5);
          ctx.restore();
        }
      }

      // 9. Quick Coat Marker ("P")
      {
        const pns = worldToCanvas(PAY_N_SPRAY.x, PAY_N_SPRAY.z);
        ctx.beginPath();
        ctx.arc(pns.x, pns.y, 9, 0, Math.PI * 2);
        ctx.fillStyle = '#090616';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffd84d';
        ctx.stroke();
        ctx.fillStyle = '#00f0ff';
        ctx.font = '900 10px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('P', pns.x, pns.y + 0.5);
      }

      // 9a. 2 Glowing Cyan The Operator Payphone Booths (Assassination Contracts)
      const payphones = radarData?.payphones || [
        { x: 284, z: 62 },
        { x: -322, z: 96 },
      ];
      for (const pb of payphones) {
        const pp = worldToCanvas(pb.x, pb.z);
        ctx.save();
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, 11.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 240, 255, 0.24)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, 8.2, 0, Math.PI * 2);
        ctx.fillStyle = '#062030';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#00f0ff';
        ctx.stroke();
        ctx.fillStyle = '#80ecff';
        ctx.font = '900 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('☎', pp.x, pp.y + 0.5);
        ctx.restore();
      }

      // 9b. 5 Iconic Glowing Pink Mission Start Givers (L, C, M, D, V)
      for (const mk of MISSION_START_MARKERS) {
        const mp = worldToCanvas(mk.x, mk.z);
        ctx.save();
        ctx.beginPath();
        ctx.arc(mp.x, mp.y, 12.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 42, 133, 0.30)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(mp.x, mp.y, 8.6, 0, Math.PI * 2);
        ctx.fillStyle = '#1b0724';
        ctx.fill();
        ctx.lineWidth = 2.1;
        ctx.strokeStyle = '#ff2a85';
        ctx.stroke();
        ctx.fillStyle = '#ff99cc';
        ctx.font = '900 10px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(mk.letter, mp.x, mp.y + 0.5);
        ctx.restore();
      }

      // 9b-ii. 3 Rampage Skull Missions (Neon Hot-Pink / Crimson Skull Diamond Icons)
      for (const rm of RAMPAGE_MISSIONS) {
        const rp = worldToCanvas(rm.x, rm.z);
        ctx.save();
        ctx.translate(rp.x, rp.y);
        ctx.beginPath();
        ctx.arc(0, 0, 12.0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 42, 133, 0.28)';
        ctx.fill();

        const r = 8.4;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(r, 0);
        ctx.lineTo(0, r);
        ctx.lineTo(-r, 0);
        ctx.closePath();
        ctx.fillStyle = '#24071e';
        ctx.fill();
        ctx.lineWidth = 1.9;
        ctx.strokeStyle = '#ff2a85';
        ctx.stroke();

        // Crisp white vector skull silhouette + crimson eyes
        ctx.fillStyle = '#fff5fa';
        ctx.beginPath();
        ctx.arc(0, -1.1, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-1.9, 1.0, 3.8, 2.4);
        ctx.fillStyle = '#e11d48';
        ctx.fillRect(-2.0, -1.9, 1.3, 1.4);
        ctx.fillRect(0.7, -1.9, 1.3, 1.4);
        ctx.restore();
      }

      // 9b-iii. 2 Street Race Start Gates (Bright Yellow/White Checkered Flag Icons)
      for (const sr of STREET_RACES) {
        const sp = worldToCanvas(sr.startX, sr.startZ);
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.beginPath();
        ctx.arc(0, 0, 11.8, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.26)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
        ctx.fillStyle = '#0f172a';
        ctx.fill();
        ctx.lineWidth = 2.0;
        ctx.strokeStyle = '#fde047';
        ctx.stroke();

        // Crisp 4x2 checkered flag grid
        const sq = 2.3;
        const gx = -sq * 2;
        const gy = -sq * 1.1;
        for (let row = 0; row < 2; row++) {
          for (let col = 0; col < 4; col++) {
            ctx.fillStyle = (row + col) % 2 === 0 ? '#ffffff' : '#1e293b';
            ctx.fillRect(gx + col * sq, gy + row * sq, sq, sq);
          }
        }
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(gx, gy, sq * 4, sq * 2);
        ctx.restore();
      }

      // 9c. Owned Solmar Empire Properties (Emerald "$" Asset Icons)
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
        ctx.arc(pp.x, pp.y, 8.8, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(16, 185, 129, 0.28)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(pp.x, pp.y, 6.2, 0, Math.PI * 2);
        ctx.fillStyle = '#064e3b';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#34d399';
        ctx.stroke();
        ctx.fillStyle = '#6ee7b7';
        ctx.font = '900 8.8px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', pp.x, pp.y + 0.5);
        ctx.restore();
      }

      // 9d. All 3 1986 Neon Casinos (Gleaming Gold-Pink Diamond / Chip Badges)
      for (const casino of CASINO_LOCATIONS) {
        const cp = worldToCanvas(casino.x, casino.z);
        ctx.save();
        ctx.translate(cp.x, cp.y);

        // Soft gold-pink neon aura
        ctx.beginPath();
        ctx.arc(0, 0, 12.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 216, 77, 0.28)';
        ctx.fill();

        // Gold-pink diamond badge
        const r = 9.0;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(r, 0);
        ctx.lineTo(0, r);
        ctx.lineTo(-r, 0);
        ctx.closePath();
        ctx.fillStyle = '#24082c';
        ctx.fill();
        ctx.lineWidth = 2.0;
        ctx.strokeStyle = '#ffd84d';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, -(r - 2.3));
        ctx.lineTo(r - 2.3, 0);
        ctx.lineTo(0, r - 2.3);
        ctx.lineTo(-(r - 2.3), 0);
        ctx.closePath();
        ctx.lineWidth = 1.0;
        ctx.strokeStyle = '#ff2a85';
        ctx.stroke();

        ctx.font = '9.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🎰', 0, 0.8);
        ctx.restore();
      }

      // 9e. All 10 Solmar Petrol & Metan-Gaz Stations (⛽ Emerald Badges) & 2 Car Dealerships (🚗 Cyan Badges)
      for (const gs of GAS_STATIONS) {
        const gp = worldToCanvas(gs.x, gs.z);
        ctx.save();
        ctx.translate(gp.x, gp.y);
        ctx.beginPath();
        ctx.arc(0, 0, 7.6, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(6, 36, 26, 0.92)';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#34d399';
        ctx.stroke();
        ctx.font = '8.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⛽', 0, 0.6);
        ctx.restore();
      }
      for (const shop of GUN_SHOPS) {
        const sp = worldToCanvas(shop.x, shop.z);
        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.beginPath();
        ctx.arc(0, 0, 7.6, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(48, 22, 8, 0.94)';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#fb923c';
        ctx.stroke();
        ctx.font = '8.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🎯', 0, 0.6);
        ctx.restore();
      }
      for (const dl of CAR_DEALERSHIPS) {
        const dp = worldToCanvas(dl.x, dl.z);
        ctx.save();
        ctx.translate(dp.x, dp.y);
        ctx.beginPath();
        ctx.roundRect(-8.5, -8.5, 17, 17, 4);
        ctx.fillStyle = 'rgba(8, 28, 46, 0.94)';
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#00f0ff';
        ctx.stroke();
        ctx.font = '9.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🚗', 0, 0.6);
        ctx.restore();
      }

      // 10. All Vehicles: Cars/Bikes, Helicopters (Heron & Kestrel), Airplanes & Marlin Boats!
      for (const v of radarData?.vehicles || []) {
        const pt = worldToCanvas(v.x, v.z);
        const isMaverick =
          v.model === 'maverick' || v.model === 'hunter' || (typeof v.id === 'string' && v.id.startsWith('heli-'));
        const isSqualo =
          isBoatModel(v.model) || (typeof v.id === 'string' && v.id.startsWith('boat-'));

        if (isMaverick) {
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.beginPath();
          ctx.arc(0, 0, 9.2, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(0, 240, 255, 0.24)';
          ctx.fill();
          ctx.strokeStyle = '#80ecff';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-7, -7);
          ctx.lineTo(7, 7);
          ctx.moveTo(7, -7);
          ctx.lineTo(-7, 7);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, -6.2);
          ctx.lineTo(6.2, 0);
          ctx.lineTo(0, 6.2);
          ctx.lineTo(-6.2, 0);
          ctx.closePath();
          ctx.fillStyle = v.occupied ? '#ffd84d' : '#00f0ff';
          ctx.fill();
          ctx.strokeStyle = '#090616';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.restore();
        } else if (isSqualo) {
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.beginPath();
          ctx.arc(0, 0, 8.8, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 42, 133, 0.24)';
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(0, -6.8);
          ctx.lineTo(6.0, 5.2);
          ctx.lineTo(-6.0, 5.2);
          ctx.closePath();
          ctx.fillStyle = v.occupied ? '#ffd84d' : '#ff2a85';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.restore();
        } else if (zoomed || v.occupied) {
          // Parked cars bury the place names on the whole-map view, so they wait for the zoom
          ctx.fillStyle = v.occupied ? '#ffb347' : '#38bdf8';
          ctx.fillRect(pt.x - 2.8, pt.y - 2.8, 5.6, 5.6);
          ctx.strokeStyle = '#090616';
          ctx.lineWidth = 1;
          ctx.strokeRect(pt.x - 2.8, pt.y - 2.8, 5.6, 5.6);
        }
      }

      // 10b. Submerged Vehicles (Pulsing Cyan Salvage Anchor Rings 🪝)
      if (radarData?.submergedVehicles?.length > 0) {
        const salvagePulse = 0.5 + 0.5 * Math.sin(now * 0.008);
        for (const sv of radarData.submergedVehicles) {
          if (!Number.isFinite(sv.x) || !Number.isFinite(sv.z)) continue;
          const sp = worldToCanvas(sv.x, sv.z);
          ctx.save();
          ctx.translate(sp.x, sp.y);
          ctx.beginPath();
          ctx.arc(0, 0, 10.5 + salvagePulse * 4.8, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(0, 240, 255, ${(0.88 - salvagePulse * 0.52).toFixed(2)})`;
          ctx.lineWidth = 2.0;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
          ctx.fillStyle = '#062030';
          ctx.fill();
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = '#00f0ff';
          ctx.stroke();

          ctx.font = '9.5px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🪝', 0, 0.8);
          ctx.restore();
        }
      }

      // SPD Police Units (Cruisers/Officers + Cyan/Blue Barracuda Police Boats)
      const policeBlink = Math.floor(now / 220) % 2 === 0;
      for (const cop of radarData?.police || []) {
        const pt = worldToCanvas(cop.x, cop.z);
        if (cop.kind === 'boat') {
          ctx.save();
          ctx.translate(pt.x, pt.y);
          if (cop.sirenOn) {
            ctx.beginPath();
            ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
            ctx.fillStyle = policeBlink ? 'rgba(255, 30, 66, 0.36)' : 'rgba(0, 162, 255, 0.36)';
            ctx.fill();
            ctx.strokeStyle = policeBlink ? '#ff1e42' : '#00a2ff';
            ctx.lineWidth = 1.7;
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(0, 240, 255, 0.20)';
            ctx.fill();
          }
          ctx.rotate(Number.isFinite(cop.yaw) ? Math.PI - cop.yaw : 0);
          ctx.beginPath();
          ctx.moveTo(0, -7.2);
          ctx.lineTo(5.4, 1.2);
          ctx.lineTo(0, 5.8);
          ctx.lineTo(-5.4, 1.2);
          ctx.closePath();
          ctx.fillStyle = cop.sirenOn ? (policeBlink ? '#38bdf8' : '#00f0ff') : '#0284c7';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 4.8, 0, Math.PI * 2);
          ctx.fillStyle = cop.sirenOn ? (policeBlink ? '#ff1e42' : '#00a2ff') : '#16a34a';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      // SPD Police Helicopter ("H")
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

      // Other Multiplayer Players
      for (const p of radarData?.others || []) {
        const pt = worldToCanvas(p.x, p.z);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = p.isHost ? '#ffb347' : p.color || '#00f0ff';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Golden Police Bribe Stars (★) & Neon Shirt Wardrobe Pickups (👕)
      if (showCollectibles) {
        for (let i = 0; i < INITIAL_PICKUPS.length; i++) {
          const pk = INITIAL_PICKUPS[i];
          if (pk.type !== 'bribe' && pk.type !== 'outfit') continue;
          const pt = worldToCanvas(pk.x, pk.z);
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.beginPath();
          ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
          ctx.fillStyle = pk.type === 'bribe' ? '#2c1e04' : '#240b38';
          ctx.fill();
          ctx.strokeStyle = pk.type === 'bribe' ? '#ffd84d' : '#c84bff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = pk.type === 'bribe' ? '#ffd84d' : '#38bdf8';
          ctx.font = '900 8px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(pk.type === 'bribe' ? '★' : 'T', 0, 0.5);
          ctx.restore();
        }
      }

      // 11. Active Story Mission Marker (Big Gold Circle + "★")
      if (radarData?.mission?.waypoint) {
        const wp = worldToCanvas(radarData.mission.waypoint.x, radarData.mission.waypoint.z);
        ctx.beginPath();
        ctx.arc(wp.x, wp.y, 13, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 216, 77, 0.30)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(wp.x, wp.y, 8.5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd84d';
        ctx.fill();
        ctx.strokeStyle = '#ff2a85';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.fillStyle = '#090616';
        ctx.font = '900 9.8px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', wp.x, wp.y + 0.5);
      }

      // 11b. Active Side Job Marker (Pulsing Yellow "T" for Taxi or Crimson "V" for Vigilante)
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
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 10.5 + pulse * 5.2, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(250, 204, 21, ${(0.85 - pulse * 0.5).toFixed(2)})`;
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 8.5, 0, Math.PI * 2);
          ctx.fillStyle = '#facc15';
          ctx.fill();
          ctx.strokeStyle = '#090616';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#090616';
          ctx.font = '900 10px Orbitron, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('T', sp.x, sp.y + 0.5);
        } else {
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 11 + pulse * 5.6, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(244, 63, 94, ${(0.88 - pulse * 0.5).toFixed(2)})`;
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 8.6, 0, Math.PI * 2);
          ctx.fillStyle = '#e11d48';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(sp.x - 12.5, sp.y);
          ctx.lineTo(sp.x - 9, sp.y);
          ctx.moveTo(sp.x + 9, sp.y);
          ctx.lineTo(sp.x + 12.5, sp.y);
          ctx.moveTo(sp.x, sp.y - 12.5);
          ctx.lineTo(sp.x, sp.y - 9);
          ctx.moveTo(sp.x, sp.y + 9);
          ctx.lineTo(sp.x, sp.y + 12.5);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 9.8px Orbitron, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('V', sp.x, sp.y + 0.5);
        }
        ctx.restore();
      }

      // 11c. Patrolling Armored Solmar Vaultline Cash Van ($2,000 Heist Blip!)
      if (
        radarData?.securicar?.alive &&
        Number.isFinite(radarData.securicar.x) &&
        Number.isFinite(radarData.securicar.z)
      ) {
        const sc = worldToCanvas(radarData.securicar.x, radarData.securicar.z);
        ctx.save();
        ctx.translate(sc.x, sc.y);
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(8, 0);
        ctx.lineTo(0, 8);
        ctx.lineTo(-8, 0);
        ctx.closePath();
        ctx.fillStyle = '#10b981';
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#052e16';
        ctx.font = '900 9px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', 0, 0.5);
        ctx.restore();
      }

      // 7. Classic Bold 1986 Solmar District & Ocean Watermarks (3.2km 10-Island Mega-Archipelago)
      const landDistricts = [
        { label: 'MT. SOLMAR HIGHLANDS', x: -450, z: -1245 },
        { label: 'NORTH BAY RESORT KEYS', x: 0, z: -1285 },
        { label: 'PARADISE ISLAND', x: 965, z: -435 },
        { label: 'WEST INDUSTRIAL', x: -1120, z: -520 },
        { label: 'SOUTH SOLMAR KEYS', x: 0, z: 1280 },
        { label: 'NORTH LANTERN POINT', x: 318, z: -685 },
        { label: 'NORTHGATE', x: 250, z: -404 },
        { label: 'LANTERN POINT', x: 250, z: -165 },
        { label: 'FLAMINGO ROW', x: 250, z: 86 },
        { label: 'PALMETTO BEACH', x: 250, z: 325 },
        { label: 'SOUTH MARINA', x: 315, z: 675 },
        { label: 'SOLMAR BEACH', x: 462, z: -15 },
        { label: 'ORCHID KEY', x: 0, z: 128 },
        { label: 'KEY SOLMAR ISLAND', x: 0, z: 602 },
        { label: 'FAIRWAY CAY', x: 0, z: -134 },
        { label: 'STUDIO CAY', x: 0, z: -302 },
        { label: 'FINANCIAL DISTRICT', x: -430, z: -670 },
        { label: 'DOWNTOWN', x: -320, z: -294 },
        { label: 'SAFFRON QUARTER', x: -420, z: -165 },
        { label: 'TAMARIND HEIGHTS', x: -420, z: 86 },
        { label: 'PORT SOLMAR', x: -206, z: 356 },
        { label: "HALLORAN INT'L", x: -346, z: 432 },
        { label: 'FORT CALDER AIR BASE', x: -570, z: 625 },
        { label: 'WINDWARD KEY', x: 940, z: -1215 },
        { label: 'MANGROVE CAY', x: 940, z: 1255 },
        { label: 'HARVEST ISLAND', x: -960, z: 1255 },
      ];
      ctx.save();
      // Sizes are divided by the zoom, which the canvas transform multiplies back
      const px = (n) => n / zoomFactor;
      ctx.font = `800 ${px(zoomed ? 16 : 14)}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // Small cays and streets crowd the middle of the whole-map view, so they wait for the zoom
      const crowded = new Set(['FAIRWAY CAY', 'STUDIO CAY', 'ORCHID KEY', 'NORTHGATE', 'KEY SOLMAR ISLAND', 'LANTERN POINT', 'SOUTH MARINA']);
      const placed = [];
      for (const d of landDistricts) {
        if (!zoomed && crowded.has(d.label)) continue;
        const pt = worldToCanvas(d.x, d.z);
        const w = ctx.measureText(d.label).width;
        const y = placeLabel(placed, pt.x, pt.y, w, px(1));
        if (y === null) continue;
        ctx.lineWidth = px(3.5);
        ctx.strokeStyle = 'rgba(9, 6, 22, 0.9)';
        ctx.strokeText(d.label, pt.x, y);
        ctx.fillStyle = '#ffe8f5';
        ctx.fillText(d.label, pt.x, y);
      }

      // Coastline Watermarks: SOLMAR BAY, ATLANTIC OCEAN & WEST SEA
      const waterLabels = [
        { label: 'SOLMAR BAY', x: -4, z: 365, angle: 0 },
        { label: 'EAST SEA', x: 1385, z: 0, angle: -Math.PI / 2 },
        { label: 'WEST SEA', x: -1450, z: 0, angle: Math.PI / 2 },
      ];
      ctx.font = `italic 900 ${px(15)}px Orbitron, sans-serif`;
      for (const wl of waterLabels) {
        // The bay's name lies across the port and beach names until the map is zoomed
        if (!zoomed && wl.label === 'SOLMAR BAY') continue;
        const pt = worldToCanvas(wl.x, wl.z);
        ctx.save();
        ctx.translate(pt.x, pt.y);
        if (wl.angle) ctx.rotate(wl.angle);
        ctx.lineWidth = px(2.6);
        ctx.strokeStyle = 'rgba(6, 40, 68, 0.72)';
        ctx.strokeText(wl.label, 0, 0);
        ctx.fillStyle = 'rgba(186, 245, 255, 0.78)';
        ctx.fillText(wl.label, 0, 0);
        ctx.restore();
      }
      ctx.restore();

      // 11d. Google Maps-Style Shortest Road-Network GPS Route Polyline (follows roads & bridges!)
      if (liveRoute && liveRoute.points && liveRoute.points.length >= 2) {
        const pts = liveRoute.points;
        const routeStroke = liveRouteTarget?.isCustom ? '#ff2e97' : '#ffd84d';
        const routeGlow = liveRouteTarget?.isCustom
          ? 'rgba(255, 46, 151, 0.38)'
          : 'rgba(255, 216, 77, 0.34)';

        const traceRoute = () => {
          ctx.beginPath();
          const p0 = worldToCanvas(pts[0].x, pts[0].z);
          ctx.moveTo(p0.x, p0.y);
          for (let i = 1; i < pts.length; i++) {
            const p = worldToCanvas(pts[i].x, pts[i].z);
            ctx.lineTo(p.x, p.y);
          }
        };

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Outer neon halo
        traceRoute();
        ctx.strokeStyle = routeGlow;
        ctx.lineWidth = 10.5 / zoomFactor;
        ctx.stroke();

        // Dark Google Maps casing outline for crisp legibility over sunlit streets & bridges
        traceRoute();
        ctx.strokeStyle = '#090616';
        ctx.lineWidth = 6.6 / zoomFactor;
        ctx.stroke();

        // Core vibrant GPS route ribbon
        traceRoute();
        ctx.strokeStyle = routeStroke;
        ctx.lineWidth = 3.8 / zoomFactor;
        ctx.stroke();

        // Animated flowing cyan/white directional dashes along the road
        traceRoute();
        ctx.strokeStyle = liveRouteTarget?.isCustom ? '#80ecff' : '#ffffff';
        ctx.lineWidth = 1.6 / zoomFactor;
        ctx.setLineDash([7 / zoomFactor, 9 / zoomFactor]);
        ctx.lineDashOffset = -((now * 0.032) % (16 / zoomFactor));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 12. Custom Pink GPS Waypoint Pin (works on land OR open ocean water!)
      if (customWaypoint) {
        const gp = worldToCanvas(customWaypoint.x, customWaypoint.z);
        ctx.beginPath();
        ctx.arc(gp.x, gp.y, 12.5, 0, Math.PI * 2);
        ctx.strokeStyle = '#ff2e97';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(gp.x, gp.y, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = '#ff2e97';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // 13. Local Player Arrow
      if (radarData?.self) {
        const me = worldToCanvas(radarData.self.x, radarData.self.z);
        ctx.save();
        ctx.translate(me.x, me.y);
        ctx.rotate(-(radarData.self.camYaw || 0));
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#ff2a85';
        ctx.lineWidth = 2.3;
        ctx.beginPath();
        ctx.moveTo(0, -9.5);
        ctx.lineTo(7, 7);
        ctx.lineTo(0, 3.2);
        ctx.lineTo(-7, 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    };

    const hasPulse = Boolean(
      liveRoute ||
        (radarData?.sideJob &&
          Number.isFinite(radarData.sideJob.targetX) &&
          Number.isFinite(radarData.sideJob.targetZ)) ||
        radarData?.police?.some((cop) => cop.sirenOn) ||
        (radarData?.submergedVehicles?.length || 0) > 0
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
  }, [radarData, ownedProperties, customWaypoint, showCollectibles, zoomed]);

  const handleCanvasClick = (e) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const cy = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
    const pt = zoomed ? unprojectFromCanvas(cx, cy) : canvasToWorld(cx, cy);
    onSetWaypoint?.({
      x: pt.x,
      z: pt.z,
      label: `${getDistrictAt(pt.x, pt.z)} (${pt.x}, ${pt.z})`,
    });
  };

  const handleCanvasMove = (e) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const cy = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
    setHoverWorld(zoomed ? unprojectFromCanvas(cx, cy) : canvasToWorld(cx, cy));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 pointer-events-auto"
      style={{ backgroundColor: 'rgba(5, 3, 14, 0.84)' }}
    >
      <div
        role="dialog" aria-modal="true" aria-label="City map" tabIndex={-1} className="w-full max-w-6xl rounded-xl border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[94vh]"
        style={{ backgroundColor: 'rgba(13, 8, 28, 0.97)' }}
      >
        {/* Header */}
        <div
          className="win-head px-5 py-2.5 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <Compass className="w-6 h-6 text-[#ffd84d] shrink-0" />
            <div>
              <h2 className="win-title">
                Solmar — 1986 Archipelago Map
              </h2>
              <p className="text-xs text-cyan-200 mt-0.5">
                Click the map to set a pink GPS pin &bull;{' '}
                <span className="font-mono text-[#ffd84d]">M</span> /{' '}
                <span className="font-mono text-[#ffd84d]">ESC</span> to close
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZoomed((z) => !z)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                zoomed
                  ? 'bg-[#00f0ff]/25 border-[#00f0ff] text-[#80ecff]'
                  : 'bg-black/40 border-white/20 text-white/80 hover:border-[#00f0ff]/60'
              }`}
            >
              {zoomed ? '🗺️ 1x Full 3.2km' : '🔍 2x Zoom'}
            </button>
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
          <div className="lg:col-span-9 flex min-w-0 flex-col gap-2 lg:flex-row lg:justify-center">
            {/* As tall as the window lets it be: header and padding take the rest of 94vh */}
            <div
              className="relative min-w-0 self-center rounded-xl overflow-hidden border-2 border-[#00f0ff]/50 bg-[#08557c] shadow-xl lg:self-start"
              style={{ width: 'min(100%, calc(94vh - 6.5rem))' }}
            >
              <canvas
                ref={canvasRef}
                onClick={handleCanvasClick}
                onContextMenu={(e) => {
                  e.preventDefault();
                  onSetWaypoint?.(null);
                }}
                onMouseMove={handleCanvasMove}
                onMouseLeave={() => setHoverWorld(null)}
                style={{
                  width: '100%',
                  aspectRatio: '1',
                  display: 'block',
                }}
                className="cursor-crosshair"
              />
              {hoverWorld && (
                <div
                  className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg border border-white/20 text-xs font-mono text-cyan-200 pointer-events-none"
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
              className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2 rounded-xl border border-white/10 text-xs text-white/80 lg:max-h-[calc(94vh-6.5rem)] lg:w-44 lg:shrink-0 lg:flex-col lg:flex-nowrap lg:items-start lg:overflow-y-auto"
              style={{ backgroundColor: 'rgba(5, 3, 14, 0.65)' }}
            >
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-white border border-[#ff2a85]" /> You
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-[#ffd84d] border border-[#ff2a85]" /> Story Mission
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-full bg-[#1b0724] border border-[#ff2a85] text-xs font-black text-pink-200 inline-flex items-center justify-center">
                  L
                </span>{' '}
                Mission Givers
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rotate-45 bg-[#24071e] border border-[#ff2a85] inline-flex items-center justify-center">
                  <span className="-rotate-45 w-1.5 h-1.5 rounded-full bg-white" />
                </span>{' '}
                Rampage ({RAMPAGE_MISSIONS.length})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-3.5 h-3.5 rounded-full border border-[#fde047] inline-block"
                  style={{
                    backgroundImage:
                      'repeating-conic-gradient(#ffffff 0% 25%, #0f172a 0% 50%)',
                    backgroundSize: '6px 6px',
                  }}
                />{' '}
                Street Races ({STREET_RACES.length})
              </span>
              <span>🎯 Weapon Shops ({GUN_SHOPS.length})</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-full bg-emerald-950 border border-emerald-400 text-xs font-black text-emerald-300 inline-flex items-center justify-center">
                  $
                </span>{' '}
                Owned Assets
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rotate-45 bg-[#24082c] border border-[#ffd84d] text-xs inline-flex items-center justify-center">
                  <span className="-rotate-45">🎰</span>
                </span>{' '}
                Casinos ({CASINO_LOCATIONS.length})
              </span>
              {radarData?.submergedVehicles?.length > 0 && (
                <span className="inline-flex items-center gap-1.5 text-cyan-200">
                  <span className="w-3.5 h-3.5 rounded-full bg-[#062030] border border-[#00f0ff] text-xs inline-flex items-center justify-center">
                    🪝
                  </span>{' '}
                  Sunken ({radarData.submergedVehicles.length})
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#ff2e97] border border-white" /> Custom GPS
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="font-mono font-bold text-[#ffd84d]">P</span> Quick Coat
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-full bg-[#062030] border border-[#00f0ff] text-xs text-[#80ecff] inline-flex items-center justify-center">
                  ☎
                </span>{' '}
                The Operator Phone
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#38bdf8]" /> Cars
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#00f0ff] rotate-45 border border-black" /> Heron Heli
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
                Marlin Boat
              </span>
              {radarData?.sideJob && (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={`w-3.5 h-3.5 rounded-full text-xs font-black inline-flex items-center justify-center ${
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
                <span className="w-2.5 h-2.5 rounded-full bg-[#16a34a] border border-white" /> SPD
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rotate-45 bg-[#0284c7] border border-white" /> SPD Boat
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rotate-45 bg-emerald-500 border border-[#fde047] text-xs font-black text-emerald-950 inline-flex items-center justify-center">
                  <span className="-rotate-45">$</span>
                </span>{' '}
                Vaultline
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#00f0ff] rotate-45" /> Ramps ({STUNT_RAMPS.length})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#ff5fa2]" /> Packages ({radarData?.packages?.collected || 0}/{HIDDEN_PACKAGES.length})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-full bg-purple-950 border border-purple-400 text-xs font-bold text-purple-200 inline-flex items-center justify-center">
                  ?
                </span>{' '}
                Secrets ({radarData?.secrets?.found ?? radarData?.secrets?.discovered ?? radarData?.secrets?.ids?.length ?? 0}/{radarData?.secrets?.total ?? EASTER_EGGS.length})
              </span>
            </div>
          </div>

          {/* Right Sidebar: Solmar Landmarks & GPS */}
          <div className="lg:col-span-3 flex flex-col gap-2 lg:max-h-[calc(94vh-6.5rem)] lg:overflow-y-auto">
            <div
              className="rounded-xl border border-white/10 p-2.5"
              style={{ backgroundColor: 'rgba(5, 3, 14, 0.65)' }}
            >
              <div className="text-xs font-display uppercase tracking-wider text-[#ffd84d] mb-2 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                Solmar Landmarks
              </div>
              <div className="space-y-1">
                {QUICK_LANDMARKS.map((lm) => (
                  <div
                    key={lm.id}
                    className="flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs transition"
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

            {/* Owned Empire & Home Safehouse 1-Click Fast Travel */}
            {onTeleportLandmark && (
              <div
                className="rounded-xl border border-emerald-400/40 p-2.5 space-y-1.5"
                style={{ backgroundColor: 'rgba(6, 26, 20, 0.70)' }}
              >
                <div className="font-display font-bold uppercase text-xs tracking-wider text-emerald-300">
                  Empire Fast Travel (1-Click)
                </div>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onTeleportLandmark({ x: 288, z: 148, label: 'Ocean View Hotel' });
                      onClose?.();
                    }}
                    className="px-2 py-1 rounded-md bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 text-xs font-semibold text-emerald-100 transition"
                  >
                    Ocean View
                  </button>
                  {PROPERTIES.filter((p) => (ownedProperties || []).includes(p.id)).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        onTeleportLandmark({ x: p.x, z: p.z, label: p.name });
                        onClose?.();
                      }}
                      className="px-2 py-1 rounded-md bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/50 text-xs font-semibold text-emerald-100 transition"
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {radarData?.mission && (
              <div
                className="rounded-xl border border-[#ffd84d]/50 p-2.5 text-xs space-y-1"
                style={{ backgroundColor: 'rgba(255, 216, 77, 0.12)' }}
              >
                <div className="font-display font-bold uppercase text-xs text-[#ffd84d]">
                  Active Story Objective
                </div>
                <div className="font-bold text-white">
                  Ch.{radarData.mission.number}: {radarData.mission.title}
                </div>
                <div className="text-white/80 leading-snug">{radarData.mission.objective}</div>
                <div className="font-mono text-xs text-[#00f0ff]">
                  Distance: {radarData.mission.distMeters}m
                </div>
              </div>
            )}

            {customWaypoint && (
              <div
                className="rounded-xl border border-[#ff5fa2]/60 p-2.5 text-xs space-y-1.5"
                style={{ backgroundColor: 'rgba(255, 42, 133, 0.16)' }}
              >
                <div className="flex items-center gap-1.5 font-display font-bold uppercase text-xs text-[#ff70b8]">
                  <Crosshair className="w-3.5 h-3.5" />
                  Active GPS Waypoint
                </div>
                <div className="text-white font-semibold leading-snug">{customWaypoint.label}</div>
                <div className="font-mono text-xs text-cyan-200">
                  X {customWaypoint.x} &bull; Z {customWaypoint.z}
                </div>
                {liveRoute && (
                  <div className="rounded-lg bg-black/50 border border-[#00f0ff]/40 px-2 py-1.5 space-y-0.5 text-xs">
                    <div className="flex items-center justify-between font-mono text-[#80ecff] font-bold">
                      <span>🛣️ {liveRoute.totalMeters}m</span>
                      <span>⏱️ ~{liveRoute.etaSec}s</span>
                    </div>
                    {liveRoute.nextTurn?.label && (
                      <div className="text-xs text-pink-200 leading-tight">
                        {liveRoute.nextTurn.label}
                      </div>
                    )}
                  </div>
                )}
                {onTeleportLandmark && (
                  <button
                    type="button"
                    onClick={() => {
                      onTeleportLandmark(customWaypoint);
                      onClose?.();
                    }}
                    className="w-full py-1.5 rounded-lg bg-[#ff2a85] hover:bg-[#ff4294] text-white font-display font-bold text-xs uppercase tracking-wider transition"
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
