import { ROADS, getTerrainHeight, isPointOnLand } from '../config/worldData.js';

// Google Maps-style Shortest Road-Network GPS Navigator for 1986 Neon Vice City
// Builds a unified bidirectional street graph across ALL 10 islands, 14 causeway/skyway bridges,
// and the winding Mt. Vice Highlands mountain switchback highway (~150 nodes, <0.25ms Dijkstra).

let _cachedGraph = null;

function getMtViceSwitchbackX(z) {
  const t = Math.max(0, Math.min(1, (-775 - z) / 335));
  return -450 + Math.sin(t * Math.PI * 2) * 38;
}

function getRoadGraph() {
  if (_cachedGraph) return _cachedGraph;

  const nodes = [];
  const adj = [];
  const nodeKeyMap = new Map();

  const addNode = (x, z) => {
    const rx = Math.round(x * 2) / 2;
    const rz = Math.round(z * 2) / 2;
    const key = `${rx},${rz}`;
    const existing = nodeKeyMap.get(key);
    if (existing !== undefined) return existing;
    const id = nodes.length;
    nodes.push({ id, x: rx, z: rz });
    adj.push([]);
    nodeKeyMap.set(key, id);
    return id;
  };

  const segments = [];

  const addEdge = (a, b, roadName, weightMult = 1.0) => {
    if (a === b) return;
    const na = nodes[a];
    const nb = nodes[b];
    const dist = Math.hypot(nb.x - na.x, nb.z - na.z);
    if (dist < 0.5) return;
    const cost = dist * weightMult;
    // Prevent duplicate identical edges
    const listA = adj[a];
    for (let i = 0; i < listA.length; i++) {
      if (listA[i].to === b) {
        if (cost < listA[i].cost) {
          listA[i].cost = cost;
          listA[i].dist = dist;
          listA[i].roadName = roadName;
        }
        return;
      }
    }
    listA.push({ to: b, cost, dist, roadName });
    adj[b].push({ to: a, cost, dist, roadName });
    segments.push({ a, b, ax: na.x, az: na.z, bx: nb.x, bz: nb.z, dist, roadName });
  };

  const vRoads = ROADS.vertical || [];
  const hRoads = ROADS.horizontal || [];
  const TOL = 12;

  // 1. Collect all vertical-road intersections (sorted by z) & link consecutive intersections
  for (let vi = 0; vi < vRoads.length; vi++) {
    const vr = vRoads[vi];
    const stops = [vr.minZ, vr.maxZ];
    for (let hi = 0; hi < hRoads.length; hi++) {
      const hr = hRoads[hi];
      if (
        vr.x >= hr.minX - TOL &&
        vr.x <= hr.maxX + TOL &&
        hr.z >= vr.minZ - TOL &&
        hr.z <= vr.maxZ + TOL
      ) {
        stops.push(hr.z);
      }
    }
    stops.sort((a, b) => a - b);
    const dedup = [];
    for (let i = 0; i < stops.length; i++) {
      if (dedup.length === 0 || Math.abs(stops[i] - dedup[dedup.length - 1]) > 1.5) {
        dedup.push(stops[i]);
      }
    }
    for (let i = 0; i < dedup.length - 1; i++) {
      const idA = addNode(vr.x, dedup[i]);
      const idB = addNode(vr.x, dedup[i + 1]);
      addEdge(idA, idB, vr.name || 'Avenue');
    }
  }

  // 2. Collect all horizontal-road intersections (sorted by x) & link consecutive intersections
  for (let hi = 0; hi < hRoads.length; hi++) {
    const hr = hRoads[hi];
    const stops = [hr.minX, hr.maxX];
    for (let vi = 0; vi < vRoads.length; vi++) {
      const vr = vRoads[vi];
      if (
        vr.x >= hr.minX - TOL &&
        vr.x <= hr.maxX + TOL &&
        hr.z >= vr.minZ - TOL &&
        hr.z <= vr.maxZ + TOL
      ) {
        stops.push(vr.x);
      }
    }
    stops.sort((a, b) => a - b);
    const dedup = [];
    for (let i = 0; i < stops.length; i++) {
      if (dedup.length === 0 || Math.abs(stops[i] - dedup[dedup.length - 1]) > 1.5) {
        dedup.push(stops[i]);
      }
    }
    for (let i = 0; i < dedup.length - 1; i++) {
      const idA = addNode(dedup[i], hr.z);
      const idB = addNode(dedup[i + 1], hr.z);
      addEdge(idA, idB, hr.name || 'Boulevard');
    }
  }

  // 3. Connect nearby T-junctions where a road endpoint stops within 14m of an orthogonal road
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].z - nodes[j].z);
      if (d > 0.5 && d <= 14) {
        addEdge(i, j, 'Connector');
      }
    }
  }

  // 4. Add Mt. Vice Highlands Winding Switchback Highway from North Rim Blvd (z=-700, x=-460) up to Summit (-450, -1140)
  const baseNodeId = addNode(-460, -700);
  const trailEntryId = addNode(-450, -775);
  addEdge(baseNodeId, trailEntryId, 'Mt. Vice Trailhead');

  let prevMountainId = trailEntryId;
  for (let z = -810; z >= -1110; z -= 35) {
    const mx = getMtViceSwitchbackX(z);
    const id = addNode(mx, z);
    addEdge(prevMountainId, id, 'Mt. Vice Switchback Hwy');
    prevMountainId = id;
  }
  const summitId = addNode(-450, -1140);
  addEdge(prevMountainId, summitId, 'Mt. Vice Observatory Plaza');

  // 5. Connect Leaf Links Golf Island (center 0, -165 already on Leaf Links Bridge -> add South Golf Spur)
  const leafNorthId = addNode(0, -165);
  const leafBridgeWest = addNode(-195, -165);
  const leafBridgeEast = addNode(195, -165);
  // Insert node on Leaf Links Bridge at x=0 so golf course routes cleanly
  addEdge(leafBridgeWest, leafNorthId, 'Leaf Links Bridge');
  addEdge(leafNorthId, leafBridgeEast, 'Leaf Links Bridge');
  const leafSouthId = addNode(0, -90);
  addEdge(leafNorthId, leafSouthId, 'Leaf Links Fairway Path');

  // 6. Connect Starfish Island Vercetti Estate Driveway (x=0, z=78 on Starfish Causeway -> Mansion front 0, 56)
  const starfishMid = addNode(0, 78);
  const starfishWest = addNode(-195, 78);
  const starfishEast = addNode(195, 78);
  addEdge(starfishWest, starfishMid, 'Starfish Island Causeway');
  addEdge(starfishMid, starfishEast, 'Starfish Island Causeway');
  const vercettiFront = addNode(0, 56);
  addEdge(starfishMid, vercettiFront, 'Vercetti Estate Driveway');

  // 7. Connect Key Vice Island (x=0, z=560)
  const keyViceMid = addNode(0, 560);
  const keyViceWest = addNode(-195, 560);
  const keyViceEast = addNode(195, 560);
  addEdge(keyViceWest, keyViceMid, 'South Bay Causeway');
  addEdge(keyViceMid, keyViceEast, 'South Bay Causeway');

  // 8. Connect Prawn Island (x=0, z=-295)
  const prawnMid = addNode(0, -295);
  const prawnWest = addNode(-195, -295);
  const prawnEast = addNode(195, -295);
  addEdge(prawnWest, prawnMid, 'North Prawn Causeway');
  addEdge(prawnMid, prawnEast, 'North Prawn Causeway');

  _cachedGraph = { nodes, adj, segments };
  return _cachedGraph;
}

function closestPointOnRoadSegment(px, pz, seg) {
  const abx = seg.bx - seg.ax;
  const abz = seg.bz - seg.az;
  const lenSq = abx * abx + abz * abz;
  const t =
    lenSq > 1e-6 ? Math.max(0, Math.min(1, ((px - seg.ax) * abx + (pz - seg.az) * abz) / lenSq)) : 0;
  const x = seg.ax + abx * t;
  const z = seg.az + abz * t;
  const dx = px - x;
  const dz = pz - z;
  return { x, z, t, distSq: dx * dx + dz * dz, dist: Math.hypot(dx, dz), seg };
}

function projectToNearestRoad(px, pz, segments) {
  let best = null;
  let bestDistSq = Infinity;
  for (let i = 0; i < segments.length; i++) {
    const c = closestPointOnRoadSegment(px, pz, segments[i]);
    if (c.distSq < bestDistSq) {
      bestDistSq = c.distSq;
      best = c;
    }
  }
  return best;
}

function segmentCrossesWater(ax, az, bx, bz) {
  const dist = Math.hypot(bx - ax, bz - az);
  const steps = Math.max(2, Math.min(16, Math.ceil(dist / 18)));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = ax + (bx - ax) * t;
    const z = az + (bz - az) * t;
    if (!isPointOnLand(x, z, 0)) return true;
  }
  return false;
}

function simplifyPolyline(rawPoints) {
  if (rawPoints.length <= 2) return rawPoints;
  const cleaned = [rawPoints[0]];
  for (let i = 1; i < rawPoints.length; i++) {
    const prev = cleaned[cleaned.length - 1];
    const cur = rawPoints[i];
    if (Math.hypot(cur.x - prev.x, cur.z - prev.z) < 2.2 && i < rawPoints.length - 1) {
      continue;
    }
    cleaned.push(cur);
  }
  if (cleaned.length <= 2) return cleaned;

  const out = [cleaned[0]];
  for (let i = 1; i < cleaned.length - 1; i++) {
    const a = out[out.length - 1];
    const b = cleaned[i];
    const c = cleaned[i + 1];
    const v1x = b.x - a.x;
    const v1z = b.z - a.z;
    const v2x = c.x - b.x;
    const v2z = c.z - b.z;
    const l1 = Math.hypot(v1x, v1z);
    const l2 = Math.hypot(v2x, v2z);
    if (l1 < 0.01 || l2 < 0.01) continue;
    const dot = (v1x * v2x + v1z * v2z) / (l1 * l2);
    // Merge nearly collinear segments on the same road (or short 2-meter micro-kinks)
    if (dot > 0.996 && (b.roadName === c.roadName || l1 < 4)) {
      continue;
    }
    out.push(b);
  }
  out.push(cleaned[cleaned.length - 1]);
  return out;
}

function computeNextTurn(points, playerHeadingYaw = null) {
  if (!points || points.length < 2) {
    return {
      action: 'arrive',
      label: 'Arrive at destination',
      distMeters: 0,
      roadName: '',
    };
  }

  let accum = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.z - a.z);
    accum += segLen;

    if (i < points.length - 2) {
      const c = points[i + 2];
      const v1x = b.x - a.x;
      const v1z = b.z - a.z;
      const v2x = c.x - b.x;
      const v2z = c.z - b.z;
      const l1 = Math.hypot(v1x, v1z);
      const l2 = Math.hypot(v2x, v2z);
      if (l1 > 1.5 && l2 > 3.0) {
        // Right-handed Y-up: +X east, +Z south.
        // Cross product (v1x * v2z - v1z * v2x):
        // Forward (0, -1) [North] -> Right (1, 0) [East]: cross = 0*0 - (-1)*1 = +1 => RIGHT!
        // Forward (0, -1) [North] -> Left (-1, 0) [West]: cross = 0*0 - (-1)*(-1) = -1 => LEFT!
        const cross = (v1x * v2z - v1z * v2x) / (l1 * l2);
        const dot = (v1x * v2x + v1z * v2z) / (l1 * l2);
        const angleDeg = Math.acos(Math.max(-1, Math.min(1, dot))) * (180 / Math.PI);
        if (angleDeg >= 32) {
          const road = c.roadName || b.roadName || 'Destination';
          let action = 'straight';
          let verb = 'Continue';
          if (angleDeg >= 135) {
            action = 'uturn';
            verb = 'Make U-Turn';
          } else if (cross > 0) {
            action = 'right';
            verb = angleDeg > 60 ? 'Turn Right' : 'Bear Right';
          } else {
            action = 'left';
            verb = angleDeg > 60 ? 'Turn Left' : 'Bear Left';
          }
          return {
            action,
            label: road ? `${verb} onto ${road}` : verb,
            distMeters: Math.round(accum),
            roadName: road,
            x: b.x,
            z: b.z,
          };
        }
      }
    }
  }

  // Straight shot to destination — optionally check if player is facing backwards
  const firstRoad = points[1]?.roadName || '';
  if (Number.isFinite(playerHeadingYaw) && points.length >= 2) {
    const dx = points[1].x - points[0].x;
    const dz = points[1].z - points[0].z;
    const len = Math.hypot(dx, dz);
    if (len > 10) {
      const fx = Math.sin(playerHeadingYaw);
      const fz = Math.cos(playerHeadingYaw);
      const dot = (fx * dx + fz * dz) / len;
      if (dot < -0.55) {
        return {
          action: 'uturn',
          label: firstRoad ? `Turn around onto ${firstRoad}` : 'Turn around toward destination',
          distMeters: Math.round(accum),
          roadName: firstRoad,
          x: points[points.length - 1].x,
          z: points[points.length - 1].z,
        };
      }
    }
  }

  return {
    action: accum <= 28 ? 'arrive' : 'straight',
    label:
      accum <= 28
        ? 'Arriving at destination'
        : firstRoad
          ? `Continue on ${firstRoad}`
          : 'Head straight to destination',
    distMeters: Math.round(accum),
    roadName: firstRoad,
    x: points[points.length - 1].x,
    z: points[points.length - 1].z,
  };
}

function getLookaheadPoint(points, lookaheadDist = 28) {
  if (!points || points.length === 0) return null;
  if (points.length === 1) return { x: points[0].x, z: points[0].z };
  let rem = lookaheadDist;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len >= rem && len > 0.01) {
      const t = rem / len;
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    }
    rem -= len;
  }
  const last = points[points.length - 1];
  return { x: last.x, z: last.z };
}

/**
 * Computes the shortest Google Maps-style road route from (startX, startZ) to (destX, destZ).
 * Uses Dijkstra over the 10-island + 14-bridge + Mt. Vice Switchback road network.
 */
export function computeShortestRoadRoute(
  startX,
  startZ,
  destX,
  destZ,
  { speedMps = 26, headingYaw = null, isBoatOrAir = false } = {}
) {
  if (
    !Number.isFinite(startX) ||
    !Number.isFinite(startZ) ||
    !Number.isFinite(destX) ||
    !Number.isFinite(destZ)
  ) {
    return null;
  }

  const directDist = Math.hypot(destX - startX, destZ - startZ);
  const safeSpeed = Math.max(4.5, Number(speedMps) || 26);

  // Boats/Helicopters/Planes or very short unobstructed local hops route directly
  if (
    isBoatOrAir ||
    directDist < 42 ||
    (!isPointOnLand(destX, destZ, 0) && !isPointOnLand(startX, startZ, 0))
  ) {
    const points = [
      { x: startX, z: startZ, roadName: '' },
      { x: destX, z: destZ, roadName: isBoatOrAir ? 'Direct Air/Sea Route' : '' },
    ];
    return {
      points,
      totalMeters: Math.round(directDist),
      etaSec: Math.max(1, Math.round(directDist / safeSpeed)),
      nextTurn: computeNextTurn(points, headingYaw),
      nextPoint: getLookaheadPoint(points, 28),
      isDirect: true,
    };
  }

  const { nodes, adj, segments } = getRoadGraph();
  const startProj = projectToNearestRoad(startX, startZ, segments);
  const destProj = projectToNearestRoad(destX, destZ, segments);

  // If destination is far out in open ocean (>180m from any road), route to nearest coastal road then straight
  if (!startProj || !destProj) {
    const points = [
      { x: startX, z: startZ, roadName: '' },
      { x: destX, z: destZ, roadName: '' },
    ];
    return {
      points,
      totalMeters: Math.round(directDist),
      etaSec: Math.max(1, Math.round(directDist / safeSpeed)),
      nextTurn: computeNextTurn(points, headingYaw),
      nextPoint: getLookaheadPoint(points, 28),
      isDirect: true,
    };
  }

  // If on the same road segment and unobstructed, stay straight along that road
  if (startProj.seg === destProj.seg && !segmentCrossesWater(startX, startZ, destX, destZ)) {
    const pts = simplifyPolyline([
      { x: startX, z: startZ, roadName: '' },
      { x: startProj.x, z: startProj.z, roadName: startProj.seg.roadName },
      { x: destProj.x, z: destProj.z, roadName: destProj.seg.roadName },
      { x: destX, z: destZ, roadName: '' },
    ]);
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      total += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
    }
    return {
      points: pts,
      totalMeters: Math.round(total),
      etaSec: Math.max(1, Math.round(total / safeSpeed)),
      nextTurn: computeNextTurn(pts, headingYaw),
      nextPoint: getLookaheadPoint(pts, 28),
      isDirect: false,
    };
  }

  // Virtual start (N) and virtual destination (N+1) nodes spliced onto their nearest road segments
  const N = nodes.length;
  const startId = N;
  const destId = N + 1;
  const totalNodes = N + 2;

  const distArr = new Float64Array(totalNodes);
  distArr.fill(Infinity);
  const prevNode = new Int32Array(totalNodes);
  prevNode.fill(-1);
  const prevRoad = new Array(totalNodes).fill('');
  const visited = new Uint8Array(totalNodes);

  // Build temporary extra edges for startId -> (startSeg.a, startSeg.b) and (destSeg.a, destSeg.b) -> destId
  const sSeg = startProj.seg;
  const dSeg = destProj.seg;
  const startEdges = [
    {
      to: sSeg.a,
      cost: Math.hypot(nodes[sSeg.a].x - startProj.x, nodes[sSeg.a].z - startProj.z),
      roadName: sSeg.roadName,
    },
    {
      to: sSeg.b,
      cost: Math.hypot(nodes[sSeg.b].x - startProj.x, nodes[sSeg.b].z - startProj.z),
      roadName: sSeg.roadName,
    },
  ];
  const dCostA = Math.hypot(nodes[dSeg.a].x - destProj.x, nodes[dSeg.a].z - destProj.z);
  const dCostB = Math.hypot(nodes[dSeg.b].x - destProj.x, nodes[dSeg.b].z - destProj.z);

  distArr[startId] = 0;

  // Simple O(V^2) Dijkstra (V ~= 155 -> ~12,000 ops -> <0.18ms, zero GC allocations)
  for (let iter = 0; iter < totalNodes; iter++) {
    let u = -1;
    let bestD = Infinity;
    for (let i = 0; i < totalNodes; i++) {
      if (!visited[i] && distArr[i] < bestD) {
        bestD = distArr[i];
        u = i;
      }
    }
    if (u === -1 || u === destId) break;
    visited[u] = 1;

    if (u === startId) {
      for (let i = 0; i < startEdges.length; i++) {
        const e = startEdges[i];
        const nd = bestD + e.cost;
        if (nd < distArr[e.to]) {
          distArr[e.to] = nd;
          prevNode[e.to] = u;
          prevRoad[e.to] = e.roadName;
        }
      }
      continue;
    }

    const neighbors = adj[u];
    if (neighbors) {
      for (let i = 0; i < neighbors.length; i++) {
        const e = neighbors[i];
        if (visited[e.to]) continue;
        const nd = bestD + e.cost;
        if (nd < distArr[e.to]) {
          distArr[e.to] = nd;
          prevNode[e.to] = u;
          prevRoad[e.to] = e.roadName;
        }
      }
    }

    // Check direct connection into virtual destination node
    if (u === dSeg.a) {
      const nd = bestD + dCostA;
      if (nd < distArr[destId]) {
        distArr[destId] = nd;
        prevNode[destId] = u;
        prevRoad[destId] = dSeg.roadName;
      }
    } else if (u === dSeg.b) {
      const nd = bestD + dCostB;
      if (nd < distArr[destId]) {
        distArr[destId] = nd;
        prevNode[destId] = u;
        prevRoad[destId] = dSeg.roadName;
      }
    }
  }

  // Fallback if disconnected
  if (!Number.isFinite(distArr[destId])) {
    const points = [
      { x: startX, z: startZ, roadName: '' },
      { x: destX, z: destZ, roadName: '' },
    ];
    return {
      points,
      totalMeters: Math.round(directDist),
      etaSec: Math.max(1, Math.round(directDist / safeSpeed)),
      nextTurn: computeNextTurn(points, headingYaw),
      nextPoint: getLookaheadPoint(points, 28),
      isDirect: true,
    };
  }

  // Reconstruct path from startId -> ... -> destId
  const chain = [];
  let cur = destId;
  while (cur !== -1) {
    chain.push({ id: cur, roadName: prevRoad[cur] || '' });
    cur = prevNode[cur];
  }
  chain.reverse();

  const rawPoints = [{ x: startX, z: startZ, roadName: '' }];
  if (startProj.dist > 3) {
    rawPoints.push({ x: startProj.x, z: startProj.z, roadName: sSeg.roadName });
  }
  for (let i = 1; i < chain.length - 1; i++) {
    const n = nodes[chain[i].id];
    rawPoints.push({ x: n.x, z: n.z, roadName: chain[i].roadName });
  }
  if (destProj.dist > 3) {
    rawPoints.push({ x: destProj.x, z: destProj.z, roadName: dSeg.roadName });
  }
  rawPoints.push({ x: destX, z: destZ, roadName: '' });

  const points = simplifyPolyline(rawPoints);

  // If the road detour is way worse than an unobstructed short land hop (<120m with no water), prefer direct
  let totalMeters = 0;
  for (let i = 0; i < points.length - 1; i++) {
    totalMeters += Math.hypot(points[i + 1].x - points[i].x, points[i + 1].z - points[i].z);
  }
  if (directDist < 95 && totalMeters > directDist * 1.9 && !segmentCrossesWater(startX, startZ, destX, destZ)) {
    const directPts = [
      { x: startX, z: startZ, roadName: '' },
      { x: destX, z: destZ, roadName: '' },
    ];
    return {
      points: directPts,
      totalMeters: Math.round(directDist),
      etaSec: Math.max(1, Math.round(directDist / safeSpeed)),
      nextTurn: computeNextTurn(directPts, headingYaw),
      nextPoint: getLookaheadPoint(directPts, 28),
      isDirect: true,
    };
  }

  return {
    points,
    totalMeters: Math.round(totalMeters),
    etaSec: Math.max(1, Math.round(totalMeters / safeSpeed)),
    nextTurn: computeNextTurn(points, headingYaw),
    nextPoint: getLookaheadPoint(points, 30),
    isDirect: false,
  };
}

/**
 * Samples evenly-spaced 3D chevron positions & yaw angles along the upcoming road route
 * for the zero-PointLight InstancedMesh 3D street GPS guide!
 */
export function sampleRouteChevrons(points, { spacing = 10, maxCount = 22, phaseOffset = 0, startOffset = 7 } = {}) {
  const out = [];
  if (!points || points.length < 2) return out;
  let targetDist = startOffset + (phaseOffset % spacing);
  let traveled = 0;

  for (let i = 0; i < points.length - 1 && out.length < maxCount; i++) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.1) continue;
    const yaw = Math.atan2(dx, dz);

    while (traveled + len >= targetDist && out.length < maxCount) {
      const localDist = targetDist - traveled;
      const t = Math.max(0, Math.min(1, localDist / len));
      const x = a.x + dx * t;
      const z = a.z + dz * t;
      const y = getTerrainHeight(x, z);
      out.push({ x, y, z, yaw, progress: out.length / maxCount });
      targetDist += spacing;
    }
    traveled += len;
  }
  return out;
}

export function getRoadGraphStats() {
  const g = getRoadGraph();
  return {
    nodeCount: g.nodes.length,
    segmentCount: g.segments.length,
  };
}
