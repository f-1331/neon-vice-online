import React, { useEffect, useRef } from 'react';
import {
  BRIDGES,
  BUILDINGS,
  CITY_FILLER_BUILDINGS,
  INITIAL_PICKUPS,
  ISLAND_POLYGONS,
  PAY_N_SPRAY,
  ROADS,
} from '../config/worldData';
import { isBoatModel } from '../config/vehicleSpecs';
import { CITY_PLACES } from '../config/cityPlaces';
import { OUTER_ISLAND_FILLS, drawPlaceIcon } from './mapPlaces';
import { RAMPAGE_MISSIONS, STREET_RACES } from '../config/sideActivities';

const SIZE = 176;
const RADIUS = SIZE / 2;
const SCALE_FOOT = 0.68;
const SCALE_FAST = 0.44;
const MAX_RADAR_KMH = 160;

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

function traceWorldPolygon(ctx, points) {
  if (!points || points.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i][0], points[i][1]);
  }
  ctx.closePath();
}

function drawWorldRunway(ctx, x0, z0, x1, z1, scale) {
  const dx = x1 - x0;
  const dy = z1 - z0;
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  const rwWidth = 15;

  ctx.save();
  ctx.translate(x0, z0);
  ctx.rotate(ang);

  ctx.fillStyle = '#475569';
  ctx.fillRect(0, -rwWidth / 2 - 1.4, len, rwWidth + 2.8);
  ctx.fillStyle = '#1f242e';
  ctx.fillRect(0, -rwWidth / 2, len, rwWidth);

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = Math.max(1.2, 1.5 / scale);
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(len - 8, 0);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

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

function drawRampageSkullBadge(ctx, x, y, pulse = 0) {
  ctx.save();
  ctx.translate(x, y);

  // Subtle neon hot-pink outer glow diamond
  const r = 7.4 + pulse * 0.9;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r, 0);
  ctx.closePath();
  ctx.fillStyle = '#24071e';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#ff2a85';
  ctx.stroke();

  // Crisp white skull silhouette inside diamond
  ctx.fillStyle = '#fff5fa';
  ctx.beginPath();
  ctx.arc(0, -1.0, 3.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-1.8, 1.0, 3.6, 2.2);

  // Crimson skull eyes
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(-1.9, -1.8, 1.2, 1.3);
  ctx.fillRect(0.7, -1.8, 1.2, 1.3);

  ctx.restore();
}

function drawRaceFlagBadge(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);

  // Bright yellow/dark-navy circular race gate badge
  ctx.beginPath();
  ctx.arc(0, 0, 7.6, 0, Math.PI * 2);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.lineWidth = 1.7;
  ctx.strokeStyle = '#fde047';
  ctx.stroke();

  // Crisp 4x2 checkered flag grid
  const sq = 2.1;
  const startX = -sq * 2;
  const startY = -sq * 1.1;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#ffffff' : '#1e293b';
      ctx.fillRect(startX + col * sq, startY + row * sq, sq, sq);
    }
  }
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 0.7;
  ctx.strokeRect(startX, startY, sq * 4, sq * 2);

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
        sideJob,
        customWaypoint,
        gpsRoute,
        driving,
        helicopter,
        wantedStars = 0,
      } = data;

      // Dynamic speed-based radar zoom-out (0.68 on foot -> 0.44 at high speed)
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

      // Deep Caribbean Solmar Bay & Atlantic Turquoise Water Backdrop
      ctx.fillStyle = '#0e7da3';
      ctx.fillRect(0, 0, SIZE, SIZE);

      // World-space geometry layer
      ctx.save();
      ctx.translate(RADIUS, RADIUS);
      ctx.rotate(camYaw);
      ctx.scale(scale, scale);
      ctx.translate(-self.x, -self.z);

      const shorelineW = 1.6 / scale;

      // Shallow-water turquoise shoreline glow around all organic ISLAND_POLYGONS + Fairway Cay link
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(56, 240, 232, 0.42)';
      ctx.lineWidth = 11;
      for (let i = 0; i < ISLAND_POLYGONS.length; i++) {
        traceWorldPolygon(ctx, ISLAND_POLYGONS[i].points);
        ctx.stroke();
      }
      traceWorldPolygon(ctx, LEAF_LINKS_CONNECTOR);
      ctx.stroke();
      ctx.restore();

      // Fairway Cay Golf Fairway Connector
      traceWorldPolygon(ctx, LEAF_LINKS_CONNECTOR);
      ctx.fillStyle = '#43a84a';
      ctx.fill();
      ctx.strokeStyle = '#256b2e';
      ctx.lineWidth = shorelineW;
      ctx.stroke();

      // Authentic Organic 1986 Solmar Island Polygons
      for (let i = 0; i < ISLAND_POLYGONS.length; i++) {
        const poly = ISLAND_POLYGONS[i];

        if (poly.id === 'east-island') {
          traceWorldPolygon(ctx, poly.points);
          ctx.fillStyle = '#cbbba3';
          ctx.fill();

          // Clip Emerald Lummus Park (x: 315..327) & Curved Golden Solmar Beach Sand along full 1.8km East Coast
          ctx.save();
          traceWorldPolygon(ctx, poly.points);
          ctx.clip();
          ctx.fillStyle = '#4ca649';
          ctx.fillRect(315, -795, 12, 1520);
          ctx.fillStyle = '#edd29b';
          ctx.fillRect(327, -395, 84, 810);
          ctx.fillRect(422, -795, 95, 1520);
          ctx.restore();

          traceWorldPolygon(ctx, poly.points);
          ctx.strokeStyle = '#6e6357';
          ctx.lineWidth = shorelineW;
          ctx.lineJoin = 'round';
          ctx.stroke();
        } else if (poly.id === 'west-island') {
          traceWorldPolygon(ctx, poly.points);
          ctx.fillStyle = '#c5b59d';
          ctx.fill();

          // Clip Halloran Int'l Airport apron, X-Runways & Fort Calder Air Base tarmac inside West Mainland
          ctx.save();
          traceWorldPolygon(ctx, poly.points);
          ctx.clip();
          ctx.fillStyle = '#3b4250';
          ctx.fillRect(-445, 316, 200, 130);
          ctx.fillStyle = '#7a828f';
          ctx.fillRect(-398, 298, 88, 28);
          for (let r = 0; r < ESCOBAR_RUNWAYS.length; r++) {
            const rw = ESCOBAR_RUNWAYS[r];
            drawWorldRunway(ctx, rw.x0, rw.z0, rw.x1, rw.z1, scale);
          }
          // Fort Calder Air Base olive tarmac apron & yellow military heli-pad rings
          ctx.fillStyle = '#46513d';
          ctx.fillRect(-608, 339, 136, 212);
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2.0 / scale;
          ctx.beginPath();
          ctx.arc(-540, 425, 11, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(-598, 510, 11, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          traceWorldPolygon(ctx, poly.points);
          ctx.strokeStyle = '#6e6357';
          ctx.lineWidth = shorelineW;
          ctx.lineJoin = 'round';
          ctx.stroke();
        } else if (poly.id === 'starfish-island') {
          traceWorldPolygon(ctx, poly.points);
          ctx.fillStyle = '#4ea654';
          ctx.fill();

          ctx.save();
          traceWorldPolygon(ctx, poly.points);
          ctx.clip();
          ctx.beginPath();
          ctx.ellipse(0, 74, 56, 48, 0, 0, Math.PI * 2);
          ctx.fillStyle = '#65bf67';
          ctx.fill();
          ctx.restore();

          traceWorldPolygon(ctx, poly.points);
          ctx.strokeStyle = '#2c6a32';
          ctx.lineWidth = shorelineW;
          ctx.lineJoin = 'round';
          ctx.stroke();
        } else if (poly.id === 'leaf-links-north' || poly.id === 'leaf-links-south') {
          traceWorldPolygon(ctx, poly.points);
          ctx.fillStyle = '#43a84a';
          ctx.fill();

          ctx.save();
          traceWorldPolygon(ctx, poly.points);
          ctx.clip();
          ctx.fillStyle = '#f3dca8';
          if (poly.id === 'leaf-links-north') {
            ctx.beginPath();
            ctx.ellipse(-24, -182, 8, 5, 0.25, 0, Math.PI * 2);
            ctx.ellipse(28, -178, 7.5, 4.8, -0.2, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.ellipse(-26, -98, 8.2, 5, -0.22, 0, Math.PI * 2);
            ctx.ellipse(30, -86, 7.5, 4.8, 0.25, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          traceWorldPolygon(ctx, poly.points);
          ctx.strokeStyle = '#256b2e';
          ctx.lineWidth = shorelineW;
          ctx.lineJoin = 'round';
          ctx.stroke();
        } else if (poly.id === 'prawn-island') {
          traceWorldPolygon(ctx, poly.points);
          ctx.fillStyle = '#c6b39d';
          ctx.fill();
          ctx.strokeStyle = '#746455';
          ctx.lineWidth = shorelineW;
          ctx.lineJoin = 'round';
          ctx.stroke();
        } else if (poly.id === 'key-vice-island') {
          traceWorldPolygon(ctx, poly.points);
          ctx.fillStyle = '#4ea654';
          ctx.fill();

          ctx.save();
          traceWorldPolygon(ctx, poly.points);
          ctx.clip();
          ctx.fillStyle = '#f3e3ce';
          ctx.fillRect(-29, 537, 58, 14);
          ctx.fillStyle = '#00f0ff';
          ctx.fillRect(-23, 619, 46, 6);
          ctx.restore();

          traceWorldPolygon(ctx, poly.points);
          ctx.strokeStyle = '#2c6a32';
          ctx.lineWidth = shorelineW;
          ctx.lineJoin = 'round';
          ctx.stroke();
        } else if (poly.id === 'cortez-pier') {
          traceWorldPolygon(ctx, poly.points);
          ctx.fillStyle = '#9b7250';
          ctx.fill();
          ctx.strokeStyle = '#5e432c';
          ctx.lineWidth = shorelineW;
          ctx.stroke();
        } else if (poly.id === 'atlantic-paradise-key') {
          traceWorldPolygon(ctx, poly.points);
          ctx.fillStyle = '#d4c3ab';
          ctx.fill();
          ctx.save();
          traceWorldPolygon(ctx, poly.points);
          ctx.clip();
          ctx.fillStyle = '#edd29b';
          ctx.fillRect(1135, -490, 140, 980);
          ctx.restore();
          traceWorldPolygon(ctx, poly.points);
          ctx.strokeStyle = '#6e6357';
          ctx.lineWidth = shorelineW;
          ctx.stroke();
        } else if (poly.id === 'west-industrial-island') {
          traceWorldPolygon(ctx, poly.points);
          ctx.fillStyle = '#b4aca1';
          ctx.fill();
          traceWorldPolygon(ctx, poly.points);
          ctx.strokeStyle = '#5c554d';
          ctx.lineWidth = shorelineW;
          ctx.stroke();
        } else if (poly.id === 'north-bay-keys') {
          traceWorldPolygon(ctx, poly.points);
          ctx.fillStyle = '#d2c2aa';
          ctx.fill();
          traceWorldPolygon(ctx, poly.points);
          ctx.strokeStyle = '#6e6357';
          ctx.lineWidth = shorelineW;
          ctx.stroke();
        } else if (['south-vice-keys', 'windward-key', 'mangrove-cay', 'harvest-island'].includes(poly.id)) {
          traceWorldPolygon(ctx, poly.points);
          ctx.fillStyle = OUTER_ISLAND_FILLS[poly.id] || '#4ea654';
          ctx.fill();
          traceWorldPolygon(ctx, poly.points);
          ctx.strokeStyle = '#2c6a32';
          ctx.lineWidth = shorelineW;
          ctx.stroke();
        }
      }

      // Docked White the Harbor Master Yacht at (76, 256) beside Palmetto Beach Marina Pier 2
      {
        ctx.save();
        ctx.translate(76, 256);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0c4a6e';
        ctx.lineWidth = 1.6 / scale;
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.quadraticCurveTo(-11, -8, 16, -6.8);
        ctx.lineTo(21, 0);
        ctx.lineTo(16, 6.8);
        ctx.quadraticCurveTo(-11, 8, -22, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(-7, -3, 12, 6);
        ctx.restore();
      }

      // Palmetto Beach Lighthouse Beacon at (332, 405)
      {
        ctx.beginPath();
        ctx.arc(332, 405, 8.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 216, 77, 0.35)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(332, 405, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.8 / scale;
        ctx.stroke();
      }

      // All 14 Causeway & Skyway Bridges (Horizontal & Vertical) over turquoise water
      for (let i = 0; i < BRIDGES.length; i++) {
        const br = BRIDGES[i];
        if (br.orientation === 'vertical') {
          const spanZ = br.maxZ - br.minZ;
          ctx.fillStyle = '#d8d0c3';
          ctx.fillRect(br.x - br.width / 2 - 1.8, br.minZ, br.width + 3.6, spanZ);
          ctx.fillStyle = '#393d47';
          ctx.fillRect(br.x - br.width / 2 + 1.2, br.minZ, br.width - 2.4, spanZ);
        } else {
          const span = br.maxX - br.minX;
          ctx.fillStyle = '#d8d0c3';
          ctx.fillRect(br.minX, br.z - br.width / 2 - 1.8, span, br.width + 3.6);
          ctx.fillStyle = '#393d47';
          ctx.fillRect(br.minX, br.z - br.width / 2 + 1.2, span, br.width - 2.4);
        }
      }

      // Roads (classic sunlit Solmar asphalt + golden centerlines)
      ctx.fillStyle = '#3e424c';
      for (let i = 0; i < ROADS.vertical.length; i++) {
        const r = ROADS.vertical[i];
        ctx.fillRect(r.x - r.width / 2, r.minZ, r.width, r.maxZ - r.minZ);
      }
      for (let i = 0; i < ROADS.horizontal.length; i++) {
        const r = ROADS.horizontal[i];
        ctx.fillRect(r.minX, r.z - r.width / 2, r.maxX - r.minX, r.width);
      }
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      ctx.lineWidth = 1.1 / scale;
      for (let i = 0; i < ROADS.vertical.length; i++) {
        const r = ROADS.vertical[i];
        ctx.beginPath();
        ctx.moveTo(r.x, r.minZ);
        ctx.lineTo(r.x, r.maxZ);
        ctx.stroke();
      }
      for (let i = 0; i < ROADS.horizontal.length; i++) {
        const r = ROADS.horizontal[i];
        ctx.beginPath();
        ctx.moveTo(r.minX, r.z);
        ctx.lineTo(r.maxX, r.z);
        ctx.stroke();
      }

      // Google Maps-Style Shortest Road GPS Polyline on the rotating circular radar!
      if (gpsRoute && Array.isArray(gpsRoute.points) && gpsRoute.points.length >= 2) {
        const pts = gpsRoute.points;
        const routeColor = gpsRoute.isCustom ? '#ff2e97' : gpsRoute.colorHex || '#ffd84d';

        const traceGps = () => {
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].z);
          for (let i = 1; i < pts.length; i++) {
            ctx.lineTo(pts[i].x, pts[i].z);
          }
        };

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Crisp dark casing
        traceGps();
        ctx.strokeStyle = 'rgba(9, 6, 22, 0.90)';
        ctx.lineWidth = 7.4 / scale;
        ctx.stroke();

        // Bright street-following GPS ribbon
        traceGps();
        ctx.strokeStyle = routeColor;
        ctx.lineWidth = 4.4 / scale;
        ctx.stroke();

        // Moving white/cyan directional pulses along the road
        traceGps();
        ctx.strokeStyle = gpsRoute.isCustom ? '#80ecff' : '#ffffff';
        ctx.lineWidth = 1.6 / scale;
        ctx.setLineDash([7 / scale, 9 / scale]);
        ctx.lineDashOffset = -((now * 0.045) / scale);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Lightweight muted silhouettes of all 125 city filler blocks
      ctx.fillStyle = 'rgba(218, 206, 190, 0.72)';
      for (let i = 0; i < CITY_FILLER_BUILDINGS.length; i++) {
        const fb = CITY_FILLER_BUILDINGS[i];
        if (Math.abs(fb.x - self.x) > 330 || Math.abs(fb.z - self.z) > 330) continue;
        ctx.fillRect(fb.x - fb.w / 2, fb.z - fb.d / 2, fb.w, fb.d);
      }

      // All 40 Art Deco Buildings & Landmark Footprints
      ctx.strokeStyle = '#2d2638';
      ctx.lineWidth = 1.4 / scale;
      for (let i = 0; i < BUILDINGS.length; i++) {
        const b = BUILDINGS[i];
        if (b.id === 'si-vercetti' || b.id === 'kv-resort') ctx.fillStyle = '#ffe8b8';
        else if (b.id === 'ei-oceanview') ctx.fillStyle = '#ffd4e5';
        else if (b.id === 'ei-malibu') ctx.fillStyle = '#f3d0ff';
        else if (b.id === 'wi-baxter-hq' || b.id === 'wi-baxter-hangar') ctx.fillStyle = '#6b7a5e';
        else if (b.deco === 'vcpd') ctx.fillStyle = '#dcfce7';
        else if (b.id === 'wi-stadium') ctx.fillStyle = '#bae6fd';
        else if (b.deco === 'skyscraper') ctx.fillStyle = '#5a6c85';
        else if (b.deco === 'airport') ctx.fillStyle = '#cbd5e1';
        else ctx.fillStyle = '#e8dac8';
        ctx.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d);
        ctx.strokeRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d);

        if (b.id === 'wi-stadium') {
          ctx.beginPath();
          ctx.ellipse(b.x, b.z, b.w * 0.36, b.d * 0.34, 0, 0, Math.PI * 2);
          ctx.strokeStyle = '#0369a1';
          ctx.stroke();
          ctx.strokeStyle = '#2d2638';
        }
      }

      // Named places: an upright icon each, and the name of the closest one
      {
        let closest = null;
        let closestDist = 110;
        for (const p of CITY_PLACES) {
          const dist = Math.hypot(p.x - self.x, p.z - self.z);
          if (dist > RADIUS / scale) continue;
          if (dist < closestDist) {
            closest = p;
            closestDist = dist;
          }
          ctx.save();
          ctx.translate(p.x, p.z);
          ctx.rotate(-camYaw);
          ctx.scale(1 / scale, 1 / scale);
          drawPlaceIcon(ctx, p.kind, 0, 0, 11);
          ctx.restore();
        }
        if (closest) {
          ctx.save();
          ctx.translate(closest.x, closest.z);
          ctx.rotate(-camYaw);
          ctx.scale(1 / scale, 1 / scale);
          ctx.font = '700 9px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(9, 6, 22, 0.9)';
          ctx.strokeText(closest.name, 0, 14);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(closest.name, 0, 14);
          ctx.restore();
        }
      }

      // Vehicles (distinct Heron cyan diamond & Marlin hot-pink boat triangle icons)
      const vehHalf = 3.2;
      const vehSize = 6.4;
      ctx.strokeStyle = '#090616';
      ctx.lineWidth = 1.1 / scale;
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        const isMaverick =
          v.model === 'maverick' || (typeof v.id === 'string' && v.id.startsWith('heli-'));
        const isSqualo =
          isBoatModel(v.model) || (typeof v.id === 'string' && v.id.startsWith('boat-'));
        if (isMaverick) {
          ctx.save();
          ctx.translate(v.x, v.z);
          ctx.beginPath();
          ctx.moveTo(0, -5.2);
          ctx.lineTo(5.2, 0);
          ctx.lineTo(0, 5.2);
          ctx.lineTo(-5.2, 0);
          ctx.closePath();
          ctx.fillStyle = v.occupied ? '#ffd84d' : '#00f0ff';
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (isSqualo) {
          ctx.save();
          ctx.translate(v.x, v.z);
          ctx.beginPath();
          ctx.moveTo(0, -5.4);
          ctx.lineTo(4.8, 4.2);
          ctx.lineTo(-4.8, 4.2);
          ctx.closePath();
          ctx.fillStyle = v.occupied ? '#ffd84d' : '#ff2a85';
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.fillStyle = v.occupied ? '#ffb347' : '#38bdf8';
          ctx.fillRect(v.x - vehHalf, v.z - vehHalf, vehSize, vehSize);
          ctx.strokeRect(v.x - vehHalf, v.z - vehHalf, vehSize, vehSize);
        }
      }

      // SPD Police Units (Cruisers/Officers + Cyan/Blue Barracuda Police Boats)
      const policeBlink = Math.floor(now / 200) % 2 === 0;
      for (let i = 0; i < police.length; i++) {
        const cop = police[i];
        if (cop.kind === 'boat') {
          const r = 6.2 / Math.max(0.65, scale * 1.05);
          ctx.save();
          ctx.translate(cop.x, cop.z);
          if (cop.sirenOn) {
            ctx.beginPath();
            ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
            ctx.fillStyle = policeBlink ? 'rgba(255, 30, 66, 0.42)' : 'rgba(0, 162, 255, 0.42)';
            ctx.fill();
            ctx.lineWidth = 1.6 / scale;
            ctx.strokeStyle = policeBlink ? '#ff1e42' : '#00a2ff';
            ctx.stroke();
          }
          ctx.rotate(Number.isFinite(cop.yaw) ? Math.PI - cop.yaw : 0);
          ctx.beginPath();
          ctx.moveTo(0, -r * 1.15);
          ctx.lineTo(r * 0.82, r * 0.2);
          ctx.lineTo(0, r * 0.92);
          ctx.lineTo(-r * 0.82, r * 0.2);
          ctx.closePath();
          ctx.fillStyle = cop.sirenOn ? (policeBlink ? '#38bdf8' : '#00f0ff') : '#0284c7';
          ctx.fill();
          ctx.lineWidth = 1.6 / scale;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(cop.x, cop.z, 4.8 / Math.max(0.65, scale * 1.1), 0, Math.PI * 2);
          ctx.fillStyle = cop.sirenOn ? (policeBlink ? '#ff1e42' : '#00a2ff') : '#16a34a';
          ctx.fill();
          ctx.lineWidth = 1.6 / scale;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
        }
      }

      // Other Players
      for (let i = 0; i < others.length; i++) {
        const p = others[i];
        ctx.beginPath();
        ctx.arc(p.x, p.z, 4.4 / Math.max(0.65, scale * 1.1), 0, Math.PI * 2);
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

      // Quick Coat Marker (always upright crisp cyan-gold "P" wrench badge)
      const pns = project(PAY_N_SPRAY.x, PAY_N_SPRAY.z);
      if (Math.hypot(pns.rx, pns.ry) <= RADIUS + 8) {
        drawPayNSprayBadge(ctx, pns.x, pns.y);
      }

      // Golden Police Bribe Stars (★) & Neon Shirt Wardrobe Pickups (👕) on Radar
      for (let i = 0; i < INITIAL_PICKUPS.length; i++) {
        const pk = INITIAL_PICKUPS[i];
        if (pk.type !== 'bribe' && pk.type !== 'outfit') continue;
        const pkp = project(pk.x, pk.z);
        if (Math.hypot(pkp.rx, pkp.ry) > RADIUS + 6) continue;
        ctx.save();
        ctx.translate(pkp.x, pkp.y);
        ctx.beginPath();
        ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
        ctx.fillStyle = pk.type === 'bribe' ? '#2c1e04' : '#240b38';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = pk.type === 'bribe' ? '#ffd84d' : '#c84bff';
        ctx.stroke();
        ctx.fillStyle = pk.type === 'bribe' ? '#ffd84d' : '#38bdf8';
        ctx.font = '900 7.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pk.type === 'bribe' ? '★' : 'T', 0, 0.5);
        ctx.restore();
      }

      // 3 Rampage Skull Missions (neon pink/crimson diamond skull icons when on radar)
      const rampagePulse = 0.5 + 0.5 * Math.sin(now * 0.006);
      for (let i = 0; i < RAMPAGE_MISSIONS.length; i++) {
        const rm = RAMPAGE_MISSIONS[i];
        const rp = project(rm.x, rm.z);
        if (Math.hypot(rp.rx, rp.ry) <= RADIUS + 8) {
          drawRampageSkullBadge(ctx, rp.x, rp.y, rampagePulse);
        }
      }

      // 2 Street Race Start Gates (bright yellow/white checkered flag icons when on radar)
      for (let i = 0; i < STREET_RACES.length; i++) {
        const sr = STREET_RACES[i];
        const sp = project(sr.startX, sr.startZ);
        if (Math.hypot(sp.rx, sp.ry) <= RADIUS + 8) {
          drawRaceFlagBadge(ctx, sp.x, sp.y);
        }
      }

      // 2 Ringing The Operator Payphone Booths (glowing cyan phone badges on radar)
      const payphones = radarData?.payphones || [
        { x: 284, z: 62 },
        { x: -322, z: 96 },
      ];
      for (let i = 0; i < payphones.length; i++) {
        const pb = payphones[i];
        const pp = project(pb.x, pb.z);
        if (Math.hypot(pp.rx, pp.ry) <= RADIUS + 8) {
          ctx.save();
          ctx.translate(pp.x, pp.y);
          ctx.beginPath();
          ctx.arc(0, 0, 7.6, 0, Math.PI * 2);
          ctx.fillStyle = '#062030';
          ctx.fill();
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = '#00f0ff';
          ctx.stroke();
          ctx.fillStyle = '#80ecff';
          ctx.font = '900 8.5px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('☎', 0, 0.5);
          ctx.restore();
        }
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
        ctx.arc(mx, my, clamped ? 5.6 : 6.4, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd84d';
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#ff2a85';
        ctx.stroke();
        ctx.fillStyle = '#090616';
        ctx.font = '900 8px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', mx, my + 0.4);
      }

      // Active Side Job Waypoint (pulsing yellow "T" for Taxi or crimson "V" target for Vigilante, rim-clamped!)
      if (
        sideJob &&
        Number.isFinite(sideJob.targetX) &&
        Number.isFinite(sideJob.targetZ)
      ) {
        const sp = project(sideJob.targetX, sideJob.targetZ);
        const dist = Math.hypot(sp.rx, sp.ry);
        const maxR = RADIUS - 12;
        const clamped = dist > maxR;
        const sx = clamped ? RADIUS + (sp.rx / dist) * maxR : sp.x;
        const sy = clamped ? RADIUS + (sp.ry / dist) * maxR : sp.y;
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.009);

        if (sideJob.kind === 'taxi') {
          ctx.beginPath();
          ctx.arc(sx, sy, 6.4 + pulse * 3.8, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(250, 204, 21, ${(0.75 - pulse * 0.45).toFixed(2)})`;
          ctx.lineWidth = 1.7;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(sx, sy, clamped ? 5.8 : 6.5, 0, Math.PI * 2);
          ctx.fillStyle = '#facc15';
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = '#090616';
          ctx.stroke();

          ctx.fillStyle = '#090616';
          ctx.font = '900 8.2px Orbitron, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('T', sx, sy + 0.5);
        } else {
          ctx.beginPath();
          ctx.arc(sx, sy, 6.6 + pulse * 4.0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(244, 63, 94, ${(0.80 - pulse * 0.48).toFixed(2)})`;
          ctx.lineWidth = 1.9;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(sx, sy, clamped ? 5.8 : 6.6, 0, Math.PI * 2);
          ctx.fillStyle = '#e11d48';
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.font = '900 8px Orbitron, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('V', sx, sy + 0.5);
        }
      }

      const hot = data.hot;
      if (hot && hot.phase !== 'won' && !hot.mine) {
        const hp = project(hot.x, hot.z);
        const d = Math.hypot(hp.rx, hp.ry);
        const edge = RADIUS - 10;
        const far = d > edge;
        ctx.beginPath();
        ctx.arc(far ? RADIUS + (hp.rx / d) * edge : hp.x, far ? RADIUS + (hp.ry / d) * edge : hp.y, 6 + Math.sin(now * 0.01) * 1.5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd23f';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#1a1020';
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

      // Patrolling Armored Solmar Vaultline Cash Van (glowing emerald $ diamond blip!)
      const securicar = data?.securicar;
      if (securicar?.alive && Number.isFinite(securicar.x) && Number.isFinite(securicar.z)) {
        const sp = project(securicar.x, securicar.z);
        if (Math.hypot(sp.rx, sp.ry) <= RADIUS - 8) {
          ctx.save();
          ctx.translate(sp.x, sp.y);
          ctx.beginPath();
          ctx.moveTo(0, -6.5);
          ctx.lineTo(6.5, 0);
          ctx.lineTo(0, 6.5);
          ctx.lineTo(-6.5, 0);
          ctx.closePath();
          ctx.fillStyle = '#10b981';
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = '#fde047';
          ctx.stroke();
          ctx.fillStyle = '#052e16';
          ctx.font = '900 8px Orbitron, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('$', 0, 0.5);
          ctx.restore();
        }
      }

      // SPD Helicopter (rotating white/cyan heli icon, rim-clamped if outside radar range)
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

      // Outer Rim: Pulsing Red-Blue Wanted Heat Ring when wantedStars > 0, else classic metallic bezel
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
        // Classic Solmar thick black & metallic silver circular radar bezel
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
        className={`rounded-full p-1 backdrop-blur-md transition-shadow duration-200 ${
          isWanted
            ? 'shadow-[0_0_22px_rgba(255,30,66,0.55),0_0_12px_rgba(0,162,255,0.45)]'
            : 'shadow-neon-cyan'
        }`}
        style={{ backgroundColor: 'rgba(0, 0, 0, 0.55)' }}
      >
        <canvas
          ref={canvasRef}
          style={{ width: SIZE, height: SIZE }}
          className="block rounded-full"
        />
      </div>
      <div
        className="mt-1.5 flex items-center justify-center gap-2 text-[9px] font-mono text-cyan-200/80 px-2.5 py-0.5 rounded-full border border-white/10"
        style={{ backgroundColor: 'rgba(0, 0, 0, 0.65)' }}
      >
        <span className="inline-flex items-center gap-1">
          <span className="text-[#ffd84d] leading-none">★</span> Mission
        </span>
        {radarData?.customWaypoint && (
          <span className="inline-flex items-center gap-1 text-pink-200">
            <span className="w-2 h-2 rotate-45 bg-[#ff2e97]" /> GPS
          </span>
        )}
        {radarData?.sideJob && (
          <span
            className={`inline-flex items-center gap-1 ${
              radarData.sideJob.kind === 'taxi' ? 'text-yellow-300' : 'text-rose-300'
            }`}
          >
            <span
              className={`font-bold leading-none ${
                radarData.sideJob.kind === 'taxi' ? 'text-yellow-400' : 'text-rose-400'
              }`}
            >
              {radarData.sideJob.kind === 'taxi' ? 'T' : 'V'}
            </span>
            {radarData.sideJob.kind === 'taxi' ? 'Taxi' : 'Vig'}
          </span>
        )}
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#16a34a] border border-white" /> SPD
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="font-bold text-[#ffd166]">P</span> Spray
        </span>
      </div>
    </div>
  );
}
