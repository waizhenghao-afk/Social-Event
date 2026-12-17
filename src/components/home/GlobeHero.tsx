import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, Map as MapIcon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
  CAMPUS_LAT_SCALE,
  CAMPUS_LON_SCALE,
  campusUVToLatLon,
  GLOBE_CAMPUS_NODES,
  GlobeCampusNode,
  QUADRANT_ANCHORS,
  QuadrantSlotId,
  UM_CAMPUS_BUILDINGS,
  UM_CAMPUS_TERRAIN,
  UM_CAMPUS_TREES,
  UM_HUB_COORDINATES,
  UM_MAP_ANNOTATIONS,
  UM_ROAD_NETWORK,
} from '../../data/globeNodes';
import { Event } from '../../types/event';
import { GlobeEventCard } from './GlobeEventCard';
import { HandscrollCampusStage, HeroScrollPhase } from './HandscrollCampusStage';

interface GlobeHeroProps {
  events: Event[];
  onExploreClick: () => void;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface SynchronizedNodeState {
  node: GlobeCampusNode;
  x: number;
  y: number;
  nz: number;
  dotOpacity: number;
  lineProgress: number;
  cardProgress: number;
}

const STAGE_WIDTH = 860;
const STAGE_HEIGHT = 460;
const GLOBE_CENTER_X = STAGE_WIDTH / 2;
const GLOBE_CENTER_Y = STAGE_HEIGHT / 2;
const GLOBE_RADIUS = 162;
const PLANET_AXIAL_TILT_RAD = 0.16;
/**
 * Initial yaw faces directly toward Universiti Malaya (101.6544° E)
 * so the central-western valley (Varsity Lake, Library, Perdanasiswa, DTC),
 * eastern sector (Rimba Ilmu, FSKTM), and southeastern UM Arena are all visible.
 */
const INITIAL_PLANET_YAW_RAD = -(UM_HUB_COORDINATES.centerLonDeg * Math.PI) / 180;

function clamp01(val: number): number {
  return Math.max(0, Math.min(1, val));
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgba(
  light: [number, number, number, number],
  dark: [number, number, number, number],
  t: number
): string {
  const r = Math.round(lerp(light[0], dark[0], t));
  const g = Math.round(lerp(light[1], dark[1], t));
  const b = Math.round(lerp(light[2], dark[2], t));
  const a = lerp(light[3], dark[3], t).toFixed(3);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function dot3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function normalize3(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function projectSphereLocal(
  latDeg: number,
  lonDeg: number,
  yawRad: number,
  tiltRad: number,
  radius: number
): Vec3 {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180 + yawRad;

  const x = radius * Math.cos(lat) * Math.sin(lon);
  const y0 = -radius * Math.sin(lat);
  const z0 = radius * Math.cos(lat) * Math.cos(lon);

  const y = y0 * Math.cos(tiltRad) - z0 * Math.sin(tiltRad);
  const z = y0 * Math.sin(tiltRad) + z0 * Math.cos(tiltRad);

  return { x, y, z };
}

function projectCampusUV(
  u: number,
  v: number,
  altitude: number,
  yawRad: number,
  tiltRad: number
): Vec3 {
  const { latDeg, lonDeg } = campusUVToLatLon(u, v);
  return projectSphereLocal(latDeg, lonDeg, yawRad, tiltRad, GLOBE_RADIUS + altitude);
}

function subdividePolygonRing(
  points: Array<[number, number]>,
  maxStep = 1.6
): Array<[number, number]> {
  const result: Array<[number, number]> = [];
  for (let i = 0; i < points.length; i++) {
    const [u1, v1] = points[i];
    const [u2, v2] = points[(i + 1) % points.length];
    const dist = Math.hypot(u2 - u1, v2 - v1);
    const steps = Math.max(1, Math.ceil(dist / maxStep));
    for (let s = 0; s < steps; s++) {
      const f = s / steps;
      result.push([lerp(u1, u2, f), lerp(v1, v2, f)]);
    }
  }
  return result;
}

const SUBDIVIDED_TERRAIN = UM_CAMPUS_TERRAIN.map((layer) => ({
  ...layer,
  ring: subdividePolygonRing(layer.points, 1.5),
}));

function clipPolygonToFrontHemisphere(points: Vec3[]): Vec3[] {
  const output: Vec3[] = [];
  if (points.length === 0) return output;

  for (let i = 0; i < points.length; i++) {
    const current = points[i];
    const prev = points[(i + points.length - 1) % points.length];
    const currInside = current.z >= 0;
    const prevInside = prev.z >= 0;

    if (currInside !== prevInside) {
      const denom = prev.z - current.z;
      const t = Math.abs(denom) < 1e-6 ? 0 : prev.z / denom;
      output.push({
        x: prev.x + t * (current.x - prev.x),
        y: prev.y + t * (current.y - prev.y),
        z: 0,
      });
    }

    if (currInside) {
      output.push(current);
    }
  }

  return output;
}

function traceClippedSphericalPolygon(
  ctx: CanvasRenderingContext2D,
  clipped: Vec3[]
): void {
  ctx.beginPath();
  clipped.forEach((v, idx) => {
    const sx = GLOBE_CENTER_X + v.x;
    const sy = GLOBE_CENTER_Y + v.y;
    if (idx === 0) {
      ctx.moveTo(sx, sy);
    } else {
      const prev = clipped[idx - 1];
      const bothOnHorizon = Math.abs(prev.z) < 0.05 && Math.abs(v.z) < 0.05;
      if (bothOnHorizon) {
        const a1 = Math.atan2(prev.y, prev.x);
        const a2 = Math.atan2(v.y, v.x);
        const diff = ((a2 - a1 + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        ctx.arc(GLOBE_CENTER_X, GLOBE_CENTER_Y, GLOBE_RADIUS, a1, a2, diff < 0);
      } else {
        ctx.lineTo(sx, sy);
      }
    }
  });
  ctx.closePath();
}

/**
 * Renders the full-globe 3D Universiti Malaya campus environment:
 * Pantai Valley parkland, Varsity Lake, Rimba Ilmu, UM Arena athletics field,
 * mapped campus roads, depth-sorted 3D buildings, trees, and map labels.
 */
function renderUnifiedUmCampus(
  ctx: CanvasRenderingContext2D,
  yawRad: number,
  tiltRad: number,
  themeMix: number
): void {
  // 1. Campus Terrain Layers (Full-Sphere Pantai Valley Ground, Parkland, Rimba Ilmu, Varsity Lake, Sports Fields)
  SUBDIVIDED_TERRAIN.forEach((layer) => {
    const localVerts = layer.ring.map(([u, v]) =>
      projectCampusUV(u, v, 0.05, yawRad, tiltRad)
    );
    const clipped = clipPolygonToFrontHemisphere(localVerts);
    if (clipped.length < 3) return;

    traceClippedSphericalPolygon(ctx, clipped);

    switch (layer.kind) {
      case 'campus-base':
        ctx.fillStyle = lerpRgba([222, 232, 223, 0.62], [17, 32, 46, 0.65], themeMix);
        ctx.fill();
        break;
      case 'parkland':
        ctx.fillStyle = lerpRgba([154, 188, 162, 0.48], [16, 120, 92, 0.24], themeMix);
        ctx.fill();
        break;
      case 'rimba-ilmu':
        ctx.fillStyle = lerpRgba([114, 164, 132, 0.58], [16, 152, 112, 0.3], themeMix);
        ctx.fill();
        ctx.lineWidth = 0.75;
        ctx.strokeStyle = lerpRgba([76, 130, 98, 0.36], [52, 211, 153, 0.26], themeMix);
        ctx.stroke();
        break;
      case 'lake':
        ctx.fillStyle = lerpRgba([108, 180, 188, 0.72], [14, 165, 233, 0.38], themeMix);
        ctx.fill();
        ctx.lineWidth = 0.9;
        ctx.strokeStyle = lerpRgba([70, 142, 154, 0.52], [56, 189, 248, 0.45], themeMix);
        ctx.stroke();
        break;
      case 'sports-turf':
        ctx.fillStyle = lerpRgba([108, 174, 124, 0.66], [16, 185, 129, 0.3], themeMix);
        ctx.fill();
        ctx.lineWidth = 0.85;
        ctx.strokeStyle = lerpRgba([196, 164, 132, 0.6], [148, 163, 184, 0.4], themeMix);
        ctx.stroke();
        break;
      case 'pool':
        ctx.fillStyle = lerpRgba([92, 174, 212, 0.76], [56, 189, 248, 0.46], themeMix);
        ctx.fill();
        ctx.lineWidth = 0.7;
        ctx.strokeStyle = lerpRgba([255, 255, 255, 0.7], [186, 230, 253, 0.5], themeMix);
        ctx.stroke();
        break;
    }
  });

  // 2. Mapped Universiti Malaya Road Network (Continuous Surface Roads)
  UM_ROAD_NETWORK.forEach((road) => {
    const isRing = road.tier === 'ring';

    ctx.beginPath();
    let started = false;
    for (let i = 0; i < road.points.length - 1; i++) {
      const [u1, v1] = road.points[i];
      const [u2, v2] = road.points[i + 1];
      const steps = Math.max(2, Math.ceil(Math.hypot(u2 - u1, v2 - v1) / 1.4));
      for (let s = 0; s <= steps; s++) {
        const f = s / steps;
        const pt3 = projectCampusUV(
          lerp(u1, u2, f),
          lerp(v1, v2, f),
          0.12,
          yawRad,
          tiltRad
        );
        if (pt3.z > 2) {
          const sx = GLOBE_CENTER_X + pt3.x;
          const sy = GLOBE_CENTER_Y + pt3.y;
          if (!started) {
            ctx.moveTo(sx, sy);
            started = true;
          } else {
            ctx.lineTo(sx, sy);
          }
        } else {
          started = false;
        }
      }
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = isRing ? 2.4 : 1.85;
    ctx.strokeStyle = lerpRgba([144, 154, 164, 0.44], [15, 23, 42, 0.68], themeMix);
    ctx.stroke();

    ctx.lineWidth = isRing ? 1.35 : 1.0;
    ctx.strokeStyle = lerpRgba([250, 251, 253, 0.9], [148, 163, 184, 0.58], themeMix);
    ctx.stroke();
  });

  // 3. Depth-Sorted 3D Campus Buildings & Botanical Trees (Projected onto Curved Sphere)
  type SceneObject =
    | { type: 'building'; depthZ: number; data: (typeof UM_CAMPUS_BUILDINGS)[number] }
    | { type: 'tree'; depthZ: number; data: (typeof UM_CAMPUS_TREES)[number] };

  const visibleObjects: SceneObject[] = [];

  UM_CAMPUS_BUILDINGS.forEach((b) => {
    const center3 = projectCampusUV(b.u, b.v, b.height * 0.5, yawRad, tiltRad);
    const normalZ = center3.z / (GLOBE_RADIUS + b.height * 0.5);
    if (normalZ > 0.12) {
      visibleObjects.push({ type: 'building', depthZ: center3.z, data: b });
    }
  });

  UM_CAMPUS_TREES.forEach((tr) => {
    const center3 = projectCampusUV(tr.u, tr.v, tr.radius * 0.5, yawRad, tiltRad);
    const normalZ = center3.z / (GLOBE_RADIUS + tr.radius * 0.5);
    if (normalZ > 0.12) {
      visibleObjects.push({ type: 'tree', depthZ: center3.z, data: tr });
    }
  });

  visibleObjects.sort((a, b) => a.depthZ - b.depthZ);

  const lightDir = normalize3({ x: -0.55, y: -0.55, z: 0.62 });
  const toScreen = (w: Vec3): { x: number; y: number } => ({
    x: GLOBE_CENTER_X + w.x,
    y: GLOBE_CENTER_Y + w.y,
  });

  visibleObjects.forEach((item) => {
    if (item.type === 'tree') {
      const tr = item.data;
      const base3 = projectCampusUV(tr.u, tr.v, 0.1, yawRad, tiltRad);
      const normalZ = base3.z / GLOBE_RADIUS;
      const alpha = easeOutCubic((normalZ - 0.12) / 0.22);
      if (alpha <= 0.01) return;

      const crown3 = projectCampusUV(tr.u, tr.v, tr.radius * 0.72, yawRad, tiltRad);
      const basePt = toScreen(base3);
      const crownPt = toScreen(crown3);
      const rPx = tr.radius * (0.76 + 0.24 * normalZ);

      ctx.save();
      ctx.globalAlpha = alpha;

      ctx.beginPath();
      ctx.arc(basePt.x + 0.9, basePt.y + 0.7, rPx * 0.92, 0, Math.PI * 2);
      ctx.fillStyle = lerpRgba([24, 48, 36, 0.18], [2, 6, 12, 0.36], themeMix);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(crownPt.x, crownPt.y, rPx, 0, Math.PI * 2);
      ctx.fillStyle =
        tr.shade === 0
          ? lerpRgba([45, 114, 78, 0.9], [16, 185, 129, 0.8], themeMix)
          : lerpRgba([66, 138, 98, 0.88], [5, 150, 105, 0.78], themeMix);
      ctx.fill();

      ctx.restore();
      return;
    }

    const b = item.data;
    const baseCenter3 = projectCampusUV(b.u, b.v, 0.08, yawRad, tiltRad);
    const normal = normalize3(baseCenter3);
    const alpha = easeOutCubic((normal.z - 0.12) / 0.22);
    if (alpha <= 0.01) return;

    const du = (b.width * 0.5) / (GLOBE_RADIUS * ((CAMPUS_LON_SCALE * Math.PI) / 180));
    const dv = (b.depth * 0.5) / (GLOBE_RADIUS * ((CAMPUS_LAT_SCALE * Math.PI) / 180));

    const b0 = projectCampusUV(b.u - du, b.v - dv, 0.08, yawRad, tiltRad);
    const b1 = projectCampusUV(b.u + du, b.v - dv, 0.08, yawRad, tiltRad);
    const b2 = projectCampusUV(b.u + du, b.v + dv, 0.08, yawRad, tiltRad);
    const b3 = projectCampusUV(b.u - du, b.v + dv, 0.08, yawRad, tiltRad);

    const t0 = projectCampusUV(b.u - du, b.v - dv, b.height, yawRad, tiltRad);
    const t1 = projectCampusUV(b.u + du, b.v - dv, b.height, yawRad, tiltRad);
    const t2 = projectCampusUV(b.u + du, b.v + dv, b.height, yawRad, tiltRad);
    const t3 = projectCampusUV(b.u - du, b.v + dv, b.height, yawRad, tiltRad);

    const eastEdge = normalize3({ x: b1.x - b0.x, y: b1.y - b0.y, z: b1.z - b0.z });
    const northEdge = normalize3({ x: b3.x - b0.x, y: b3.y - b0.y, z: b3.z - b0.z });

    ctx.save();
    ctx.globalAlpha = alpha;

    // Ground shadow cast toward southeast
    const shadowDu = du * (0.45 + b.height * 0.09);
    const shadowDv = -dv * (0.38 + b.height * 0.07);
    const s0 = toScreen(projectCampusUV(b.u - du + shadowDu, b.v - dv + shadowDv, 0.06, yawRad, tiltRad));
    const s1 = toScreen(projectCampusUV(b.u + du + shadowDu, b.v - dv + shadowDv, 0.06, yawRad, tiltRad));
    const s2 = toScreen(projectCampusUV(b.u + du + shadowDu, b.v + dv + shadowDv, 0.06, yawRad, tiltRad));
    const s3 = toScreen(projectCampusUV(b.u - du + shadowDu, b.v + dv + shadowDv, 0.06, yawRad, tiltRad));

    ctx.beginPath();
    ctx.moveTo(s0.x, s0.y);
    ctx.lineTo(s1.x, s1.y);
    ctx.lineTo(s2.x, s2.y);
    ctx.lineTo(s3.x, s3.y);
    ctx.closePath();
    ctx.fillStyle = lerpRgba([24, 42, 34, 0.2], [2, 6, 12, 0.44], themeMix);
    ctx.fill();

    // Visible extruded wall faces
    const wallFaces: Array<{ verts: [Vec3, Vec3, Vec3, Vec3]; outward: Vec3 }> = [
      { verts: [b0, b1, t1, t0], outward: { x: -northEdge.x, y: -northEdge.y, z: -northEdge.z } },
      { verts: [b1, b2, t2, t1], outward: eastEdge },
      { verts: [b2, b3, t3, t2], outward: northEdge },
      { verts: [b3, b0, t0, t3], outward: { x: -eastEdge.x, y: -eastEdge.y, z: -eastEdge.z } },
    ];

    const isContext = b.kind === 'context';
    wallFaces.forEach(({ verts, outward }) => {
      if (outward.z <= -0.05) return;
      const pts = verts.map(toScreen);
      const sunFactor = clamp01(0.5 + 0.5 * dot3(outward, lightDir));

      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[1].x, pts[1].y);
      ctx.lineTo(pts[2].x, pts[2].y);
      ctx.lineTo(pts[3].x, pts[3].y);
      ctx.closePath();

      const lightWall: [number, number, number, number] = isContext
        ? [
            Math.round(lerp(178, 218, sunFactor)),
            Math.round(lerp(184, 222, sunFactor)),
            Math.round(lerp(190, 228, sunFactor)),
            0.88,
          ]
        : [
            Math.round(lerp(184, 234, sunFactor)),
            Math.round(lerp(190, 238, sunFactor)),
            Math.round(lerp(196, 242, sunFactor)),
            0.96,
          ];
      const darkWall: [number, number, number, number] = isContext
        ? [
            Math.round(lerp(64, 114, sunFactor)),
            Math.round(lerp(76, 130, sunFactor)),
            Math.round(lerp(92, 150, sunFactor)),
            0.88,
          ]
        : [
            Math.round(lerp(74, 138, sunFactor)),
            Math.round(lerp(86, 156, sunFactor)),
            Math.round(lerp(104, 178, sunFactor)),
            0.96,
          ];

      ctx.fillStyle = lerpRgba(lightWall, darkWall, themeMix);
      ctx.fill();

      ctx.lineWidth = 0.42;
      ctx.strokeStyle = lerpRgba([130, 140, 150, 0.5], [40, 50, 66, 0.68], themeMix);
      ctx.stroke();
    });

    // Roof top face
    const roofPts = [t0, t1, t2, t3].map(toScreen);
    ctx.beginPath();
    ctx.moveTo(roofPts[0].x, roofPts[0].y);
    ctx.lineTo(roofPts[1].x, roofPts[1].y);
    ctx.lineTo(roofPts[2].x, roofPts[2].y);
    ctx.lineTo(roofPts[3].x, roofPts[3].y);
    ctx.closePath();

    if (b.kind === 'landmark-tower') {
      ctx.fillStyle = lerpRgba([21, 128, 61, 0.94], [52, 211, 153, 0.94], themeMix);
    } else if (b.kind === 'hall') {
      ctx.fillStyle = lerpRgba([240, 243, 247, 0.98], [168, 184, 204, 0.95], themeMix);
    } else if (b.kind === 'faculty') {
      ctx.fillStyle = lerpRgba([248, 250, 252, 0.98], [148, 163, 184, 0.94], themeMix);
    } else {
      ctx.fillStyle = lerpRgba([232, 236, 240, 0.9], [120, 136, 158, 0.88], themeMix);
    }
    ctx.fill();

    ctx.lineWidth = 0.48;
    ctx.strokeStyle = lerpRgba([148, 163, 184, 0.6], [226, 232, 240, 0.42], themeMix);
    ctx.stroke();

    // Central Chancellery tower finial spire
    if (b.kind === 'landmark-tower') {
      const spireBase = toScreen(projectCampusUV(b.u, b.v, b.height, yawRad, tiltRad));
      const spireTip = toScreen(projectCampusUV(b.u, b.v, b.height + 3.0, yawRad, tiltRad));
      ctx.beginPath();
      ctx.moveTo(spireBase.x, spireBase.y);
      ctx.lineTo(spireTip.x, spireTip.y);
      ctx.strokeStyle = lerpRgba([21, 128, 61, 0.95], [52, 211, 153, 0.95], themeMix);
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    ctx.restore();
  });

  // 4. Restrained Geographical Map Labels (Precincts, Varsity Lake, Rimba Ilmu & Gates)
  UM_MAP_ANNOTATIONS.forEach((ann) => {
    const pos3 = projectCampusUV(ann.u, ann.v, 0.3, yawRad, tiltRad);
    const normalZ = pos3.z / GLOBE_RADIUS;
    const minZ = ann.kind === 'precinct' ? 0.38 : 0.48;
    if (normalZ <= minZ) return;

    const alpha = easeOutCubic((normalZ - minZ) / 0.25);
    const pt = toScreen(pos3);

    ctx.save();
    ctx.globalAlpha = alpha * (ann.kind === 'precinct' ? 0.92 : 0.72);
    ctx.textAlign = 'center';

    if (ann.kind === 'precinct') {
      ctx.font = '600 8px "Plus Jakarta Sans", Inter, sans-serif';
      ctx.fillStyle = lerpRgba([27, 67, 50, 0.95], [241, 245, 249, 0.95], themeMix);
    } else if (ann.kind === 'landmark') {
      ctx.font = 'italic 500 7.5px Inter, sans-serif';
      ctx.fillStyle = lerpRgba([36, 94, 82, 0.88], [125, 211, 252, 0.88], themeMix);
    } else {
      ctx.font = '600 7px Inter, sans-serif';
      ctx.fillStyle = lerpRgba([100, 116, 139, 0.88], [148, 163, 184, 0.88], themeMix);
    }

    ctx.fillText(ann.label, pt.x, pt.y);
    ctx.restore();
  });
}

function computeSynchronizedNodes(yawRad: number): SynchronizedNodeState[] {
  const rawStates = GLOBE_CAMPUS_NODES.map((node) => {
    const localPt = projectSphereLocal(
      node.latDeg,
      node.lonDeg,
      yawRad,
      PLANET_AXIAL_TILT_RAD,
      GLOBE_RADIUS
    );
    const x = GLOBE_CENTER_X + localPt.x;
    const y = GLOBE_CENTER_Y + localPt.y;
    const nx = localPt.x / GLOBE_RADIUS;
    const nz = localPt.z / GLOBE_RADIUS;
    const anchor = QUADRANT_ANCHORS[node.quadrant];

    const dotOpacity = easeOutCubic((nz - 0.08) / 0.18);

    const sideCoordinate = anchor.side === 'left' ? -nx : nx;
    const limbEnvelope = clamp01((nz - 0.34) / 0.22);
    const meridianEnvelope = clamp01((sideCoordinate - 0.04) / 0.2);
    const envelope = Math.min(limbEnvelope, meridianEnvelope);

    const lineProgress = easeInOutCubic((envelope - 0.04) / 0.48);
    const cardProgress = easeOutCubic((envelope - 0.5) / 0.38);

    return {
      node,
      x,
      y,
      nz,
      dotOpacity,
      lineProgress,
      cardProgress,
      envelope,
    };
  });

  const chosenByQuadrant = new Map<QuadrantSlotId, string>();
  const activeCandidates = rawStates
    .filter((s) => s.envelope > 0)
    .sort((a, b) => b.envelope - a.envelope);

  for (const item of activeCandidates) {
    if (chosenByQuadrant.size >= 4) break;
    if (!chosenByQuadrant.has(item.node.quadrant)) {
      chosenByQuadrant.set(item.node.quadrant, item.node.id);
    }
  }

  return rawStates.map((item) => {
    const isChosen = chosenByQuadrant.get(item.node.quadrant) === item.node.id;
    return {
      node: item.node,
      x: item.x,
      y: item.y,
      nz: item.nz,
      dotOpacity: item.dotOpacity,
      lineProgress: isChosen ? item.lineProgress : 0,
      cardProgress: isChosen ? item.cardProgress : 0,
    };
  });
}

export const GlobeHero: React.FC<GlobeHeroProps> = ({ events, onExploreClick }) => {
  const { theme } = useTheme();
  const navigate = useNavigate();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const yawRef = useRef<number>(INITIAL_PLANET_YAW_RAD);
  const themeMixRef = useRef<number>(theme === 'dark' ? 1 : 0);
  const isDraggingRef = useRef<boolean>(false);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const didDragMoveRef = useRef<boolean>(false);
  const lastPointerXRef = useRef<number>(0);
  const phaseTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const [scrollPhase, setScrollPhase] = useState<HeroScrollPhase>('globe');
  const [isGlobeHovered, setIsGlobeHovered] = useState(false);
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const [syncNodes, setSyncNodes] = useState<SynchronizedNodeState[]>(() =>
    computeSynchronizedNodes(INITIAL_PLANET_YAW_RAD)
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => {
      mediaQuery.removeEventListener('change', handleChange);
      if (phaseTimerRef.current !== null) {
        window.clearTimeout(phaseTimerRef.current);
      }
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const eventMap = useMemo(() => {
    const map = new Map<string, Event>();
    events.forEach((evt) => map.set(evt.id, evt));
    return map;
  }, [events]);

  const liveEventCount = events.length > 0 ? events.length : 18;
  const isScrollModeActive = scrollPhase !== 'globe';
  const isRotationPaused = isGlobeHovered || hoveredCardId !== null || isScrollModeActive;

  const handleUnrollScroll = () => {
    if (scrollPhase !== 'globe') return;
    if (phaseTimerRef.current !== null) {
      window.clearTimeout(phaseTimerRef.current);
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }

    if (prefersReducedMotion) {
      setScrollPhase('scroll');
      return;
    }

    setScrollPhase('unfolding');
    // Double-rAF guarantees the initial closed roller frame paints before GPU transition starts
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = window.requestAnimationFrame(() => {
        setScrollPhase('scroll');
      });
    });
  };

  const handleCollapseToGlobe = () => {
    if (scrollPhase === 'globe') return;
    if (phaseTimerRef.current !== null) {
      window.clearTimeout(phaseTimerRef.current);
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }

    if (prefersReducedMotion) {
      setScrollPhase('globe');
      return;
    }

    setScrollPhase('collapsing');
    phaseTimerRef.current = window.setTimeout(() => {
      setScrollPhase('globe');
    }, 760);
  };

  useEffect(() => {
    if (isScrollModeActive) return;
    let animationFrameId = 0;

    const renderFrame = () => {
      const targetMix = theme === 'dark' ? 1 : 0;
      themeMixRef.current += (targetMix - themeMixRef.current) * 0.16;
      const t = themeMixRef.current;

      if (!isRotationPaused && !isDraggingRef.current && !prefersReducedMotion) {
        yawRef.current += 0.0022;
      }

      const nextSyncStates = computeSynchronizedNodes(yawRef.current);
      setSyncNodes(nextSyncStates);

      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        const isMobileStage = window.innerWidth < 768;
        const viewW = isMobileStage ? STAGE_HEIGHT : STAGE_WIDTH;
        const viewH = STAGE_HEIGHT;
        const targetW = Math.round(viewW * dpr);
        const targetH = Math.round(viewH * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.clearRect(0, 0, viewW, viewH);
          if (isMobileStage) {
            ctx.translate(-(STAGE_WIDTH - viewW) / 2, 0);
          }

          // 1. Subtle Atmospheric Edge Glow
          const outerHalo = ctx.createRadialGradient(
            GLOBE_CENTER_X,
            GLOBE_CENTER_Y,
            GLOBE_RADIUS * 0.86,
            GLOBE_CENTER_X,
            GLOBE_CENTER_Y,
            GLOBE_RADIUS * 1.34
          );
          outerHalo.addColorStop(
            0,
            lerpRgba([196, 222, 209, 0.46], [56, 189, 248, 0.22], t)
          );
          outerHalo.addColorStop(
            0.55,
            lerpRgba([176, 212, 202, 0.14], [16, 185, 129, 0.07], t)
          );
          outerHalo.addColorStop(
            1,
            lerpRgba([250, 249, 246, 0], [11, 13, 16, 0], t)
          );
          ctx.fillStyle = outerHalo;
          ctx.beginPath();
          ctx.arc(GLOBE_CENTER_X, GLOBE_CENTER_Y, GLOBE_RADIUS * 1.34, 0, Math.PI * 2);
          ctx.fill();

          // 2. Soft Ambient Ground Shadow Beneath Campus Sphere
          const baseShadow = ctx.createRadialGradient(
            GLOBE_CENTER_X + 10,
            GLOBE_CENTER_Y + GLOBE_RADIUS * 0.96,
            8,
            GLOBE_CENTER_X + 10,
            GLOBE_CENTER_Y + GLOBE_RADIUS * 0.96,
            GLOBE_RADIUS * 0.82
          );
          baseShadow.addColorStop(0, lerpRgba([28, 36, 32, 0.1], [0, 0, 0, 0.44], t));
          baseShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = baseShadow;
          ctx.beginPath();
          ctx.ellipse(
            GLOBE_CENTER_X + 10,
            GLOBE_CENTER_Y + GLOBE_RADIUS * 0.96,
            GLOBE_RADIUS * 0.82,
            19,
            0,
            0,
            Math.PI * 2
          );
          ctx.fill();

          // 3. Base 3D Botanical Campus Sphere (Continuous Campus Ground Across All 360°)
          const sphereGrad = ctx.createRadialGradient(
            GLOBE_CENTER_X - GLOBE_RADIUS * 0.36,
            GLOBE_CENTER_Y - GLOBE_RADIUS * 0.36,
            GLOBE_RADIUS * 0.08,
            GLOBE_CENTER_X,
            GLOBE_CENTER_Y,
            GLOBE_RADIUS
          );
          sphereGrad.addColorStop(0, lerpRgba([244, 249, 242, 1], [23, 44, 54, 1], t));
          sphereGrad.addColorStop(0.56, lerpRgba([226, 236, 226, 1], [15, 29, 39, 1], t));
          sphereGrad.addColorStop(1, lerpRgba([198, 212, 202, 1], [9, 18, 28, 1], t));

          ctx.beginPath();
          ctx.arc(GLOBE_CENTER_X, GLOBE_CENTER_Y, GLOBE_RADIUS, 0, Math.PI * 2);
          ctx.fillStyle = sphereGrad;
          ctx.fill();

          // Clip graticules, terrain, and roads inside the sphere
          ctx.save();
          ctx.beginPath();
          ctx.arc(GLOBE_CENTER_X, GLOBE_CENTER_Y, GLOBE_RADIUS - 0.5, 0, Math.PI * 2);
          ctx.clip();

          // 4. Subtle Spherical Coordinate Grid
          ctx.strokeStyle = lerpRgba([27, 67, 50, 0.055], [56, 189, 248, 0.075], t);
          ctx.lineWidth = 0.85;

          for (let lon = -180; lon < 180; lon += 30) {
            ctx.beginPath();
            let started = false;
            for (let lat = -85; lat <= 85; lat += 5) {
              const p = projectSphereLocal(
                lat,
                lon,
                yawRef.current,
                PLANET_AXIAL_TILT_RAD,
                GLOBE_RADIUS
              );
              if (p.z >= 0) {
                const sx = GLOBE_CENTER_X + p.x;
                const sy = GLOBE_CENTER_Y + p.y;
                if (!started) {
                  ctx.moveTo(sx, sy);
                  started = true;
                } else {
                  ctx.lineTo(sx, sy);
                }
              } else {
                started = false;
              }
            }
            ctx.stroke();
          }

          for (let lat = -60; lat <= 60; lat += 30) {
            ctx.beginPath();
            let started = false;
            for (let lon = -180; lon <= 180; lon += 5) {
              const p = projectSphereLocal(
                lat,
                lon,
                yawRef.current,
                PLANET_AXIAL_TILT_RAD,
                GLOBE_RADIUS
              );
              if (p.z >= 0) {
                const sx = GLOBE_CENTER_X + p.x;
                const sy = GLOBE_CENTER_Y + p.y;
                if (!started) {
                  ctx.moveTo(sx, sy);
                  started = true;
                } else {
                  ctx.lineTo(sx, sy);
                }
              } else {
                started = false;
              }
            }
            ctx.stroke();
          }

          // 5. Full-Globe 3D Universiti Malaya Campus (Terrain, Roads, Buildings & Labels)
          renderUnifiedUmCampus(ctx, yawRef.current, PLANET_AXIAL_TILT_RAD, t);

          // 6. Natural 3D Spherical Lighting & Terminator Shading
          const terminatorShade = ctx.createRadialGradient(
            GLOBE_CENTER_X - GLOBE_RADIUS * 0.32,
            GLOBE_CENTER_Y - GLOBE_RADIUS * 0.32,
            GLOBE_RADIUS * 0.35,
            GLOBE_CENTER_X + GLOBE_RADIUS * 0.18,
            GLOBE_CENTER_Y + GLOBE_RADIUS * 0.18,
            GLOBE_RADIUS * 1.15
          );
          terminatorShade.addColorStop(0, 'rgba(255, 255, 255, 0)');
          terminatorShade.addColorStop(
            0.72,
            lerpRgba([62, 78, 70, 0.04], [4, 8, 16, 0.16], t)
          );
          terminatorShade.addColorStop(
            1,
            lerpRgba([45, 62, 54, 0.16], [3, 6, 13, 0.44], t)
          );
          ctx.fillStyle = terminatorShade;
          ctx.beginPath();
          ctx.arc(GLOBE_CENTER_X, GLOBE_CENTER_Y, GLOBE_RADIUS, 0, Math.PI * 2);
          ctx.fill();

          // 7. Inner Fresnel Atmospheric Rim Glow
          const innerRim = ctx.createRadialGradient(
            GLOBE_CENTER_X,
            GLOBE_CENTER_Y,
            GLOBE_RADIUS * 0.82,
            GLOBE_CENTER_X,
            GLOBE_CENTER_Y,
            GLOBE_RADIUS
          );
          innerRim.addColorStop(0, 'rgba(255, 255, 255, 0)');
          innerRim.addColorStop(
            1,
            lerpRgba([255, 253, 248, 0.48], [56, 189, 248, 0.24], t)
          );
          ctx.fillStyle = innerRim;
          ctx.beginPath();
          ctx.arc(GLOBE_CENTER_X, GLOBE_CENTER_Y, GLOBE_RADIUS, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();

          // Crisp Outer Sphere Rim
          ctx.beginPath();
          ctx.arc(GLOBE_CENTER_X, GLOBE_CENTER_Y, GLOBE_RADIUS, 0, Math.PI * 2);
          ctx.lineWidth = 1.1;
          ctx.strokeStyle = lerpRgba([118, 138, 129, 0.32], [56, 189, 248, 0.28], t);
          ctx.stroke();

          // 8. Synchronized On-Campus Event Location Dots
          nextSyncStates.forEach((item) => {
            if (item.dotOpacity <= 0.01) return;

            ctx.save();
            ctx.globalAlpha = item.dotOpacity;

            const isConnected = item.lineProgress > 0.05;
            const haloRadius = isConnected ? 9.5 : 6;
            const coreRadius = isConnected ? 4 : 2.8;

            ctx.beginPath();
            ctx.arc(item.x, item.y, haloRadius, 0, Math.PI * 2);
            ctx.fillStyle = lerpRgba(
              [21, 128, 61, isConnected ? 0.22 : 0.12],
              [52, 211, 153, isConnected ? 0.26 : 0.14],
              t
            );
            ctx.fill();

            ctx.beginPath();
            ctx.arc(item.x, item.y, coreRadius, 0, Math.PI * 2);
            ctx.fillStyle = lerpRgba([21, 128, 61, 1], [52, 211, 153, 1], t);
            ctx.fill();

            ctx.beginPath();
            ctx.arc(item.x, item.y, 1.5, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();

            ctx.restore();
          });

          ctx.restore();
        }
      }

      animationFrameId = window.requestAnimationFrame(renderFrame);
    };

    animationFrameId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(animationFrameId);
  }, [isRotationPaused, isScrollModeActive, prefersReducedMotion, theme]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    isDraggingRef.current = true;
    didDragMoveRef.current = false;
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
    lastPointerXRef.current = e.clientX;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    if (pointerDownPosRef.current) {
      const dist = Math.hypot(
        e.clientX - pointerDownPosRef.current.x,
        e.clientY - pointerDownPosRef.current.y
      );
      if (dist >= 6) {
        didDragMoveRef.current = true;
      }
    }
    const deltaX = e.clientX - lastPointerXRef.current;
    lastPointerXRef.current = e.clientX;
    yawRef.current += deltaX * 0.008;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const wasTapOrClick =
      isDraggingRef.current &&
      !didDragMoveRef.current &&
      !(e.target as HTMLElement).closest('button');

    isDraggingRef.current = false;
    pointerDownPosRef.current = null;

    if (wasTapOrClick && scrollPhase === 'globe') {
      handleUnrollScroll();
    }
  };

  const visibleMobileNodes = useMemo(
    () => [...syncNodes].sort((a, b) => b.nz - a.nz).slice(0, 3),
    [syncNodes]
  );

  return (
    <section className="relative flex min-h-screen flex-col items-center justify-between overflow-x-clip px-4 pb-10 pt-12 sm:px-6 sm:pt-14">
      {/* Top Editorial Header */}
      <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#D5DAE2] bg-white px-3.5 py-1.5 text-xs font-medium text-[#6E6E73] shadow-card dark:border-[#2E3746] dark:bg-[#151921] dark:text-[#9CA3AF]">
          <span className="h-2 w-2 rounded-full bg-[#15803D] dark:bg-[#10B981]" />
          <span>{liveEventCount} live on-campus events at Universiti Malaya</span>
        </div>

        <h1 className="mt-5 font-display text-4xl font-bold tracking-[-0.03em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
          Every UM event, alive in one place
        </h1>

        <p className="mt-3.5 max-w-xl text-sm leading-relaxed text-[#6E6E73] dark:text-[#9CA3AF] sm:text-base">
          Discover campus workshops, cultural nights, and club activities across Universiti Malaya
          — curated for you.
        </p>
      </div>

      {/* Centerpiece Stage: Smooth GPU Handoff Between 3D Globe and Unfolding Handscroll */}
      <div className="relative my-2 flex w-full flex-col items-center justify-center">
        {/* State A: Original 3D Universiti Malaya Globe + Synchronized Liquid Glass Cards */}
        {!isScrollModeActive && (
          <div className="relative flex w-full max-w-[860px] flex-col items-center">
            <div
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleUnrollScroll();
                }
              }}
              onMouseEnter={() => setIsGlobeHovered(true)}
              onMouseLeave={() => {
                setIsGlobeHovered(false);
                isDraggingRef.current = false;
              }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={() => {
                isDraggingRef.current = false;
                pointerDownPosRef.current = null;
              }}
              className="relative mx-auto aspect-square w-full max-w-[min(100%,340px,58svh)] cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]/40 active:cursor-grabbing md:aspect-[860/460] md:max-h-[460px] md:min-h-[290px] md:max-w-[860px]"
              aria-label="Interactive Full-Globe 3D Universiti Malaya Campus Map — click or tap to unroll the real UM campus scroll"
            >
              <canvas ref={canvasRef} className="h-full w-full" />

              {/* Synchronized Curved Connectors Growing Outward From Each Campus Precinct Dot */}
              <svg
                viewBox={`0 0 ${STAGE_WIDTH} ${STAGE_HEIGHT}`}
                className="pointer-events-none absolute inset-0 hidden h-full w-full md:block"
                aria-hidden="true"
              >
                {syncNodes.map((item) => {
                  if (item.lineProgress <= 0.01) return null;

                  const anchor = QUADRANT_ANCHORS[item.node.quadrant];
                  const startX = item.x;
                  const startY = item.y;
                  const endX = anchor.cardAnchor.x;
                  const endY = anchor.cardAnchor.y;

                  const cp1X = startX + (anchor.side === 'left' ? -30 : 30);
                  const cp1Y = startY - (endY - startY) * 0.12;
                  const cp2X = endX + anchor.tangentDx;
                  const cp2Y = endY;

                  const pathD = `M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${cp1X.toFixed(
                    1
                  )} ${cp1Y.toFixed(1)}, ${cp2X.toFixed(1)} ${cp2Y.toFixed(1)}, ${endX} ${endY}`;

                  const strokeColor =
                    theme === 'dark' ? 'rgba(52, 211, 153, 0.5)' : 'rgba(21, 128, 61, 0.4)';
                  const endpointColor =
                    theme === 'dark' ? 'rgba(52, 211, 153, 0.92)' : 'rgba(21, 128, 61, 0.88)';

                  const dashOffset = 1 - item.lineProgress;

                  return (
                    <g key={item.node.id} style={{ opacity: Math.min(1, item.lineProgress * 1.4) }}>
                      <path
                        d={pathD}
                        pathLength={1}
                        strokeDasharray="1"
                        strokeDashoffset={dashOffset}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth="1.4"
                        strokeLinecap="round"
                      />
                      <circle cx={startX} cy={startY} r="2.5" fill={endpointColor} />
                      {item.lineProgress > 0.88 && (
                        <circle
                          cx={endX}
                          cy={endY}
                          r="2.4"
                          fill={endpointColor}
                          style={{ opacity: (item.lineProgress - 0.88) / 0.12 }}
                        />
                      )}
                    </g>
                  );
                })}
              </svg>

              {/* Desktop & Tablet Synchronized Event Cards */}
              <div className="pointer-events-none absolute inset-0 hidden md:block">
                {syncNodes.map((item) => {
                  if (item.cardProgress <= 0.01) return null;

                  const anchor = QUADRANT_ANCHORS[item.node.quadrant];
                  const positionStyle: React.CSSProperties = {
                    width: `${anchor.widthPct}%`,
                    ...(anchor.leftPct !== undefined ? { left: `${anchor.leftPct}%` } : {}),
                    ...(anchor.rightPct !== undefined ? { right: `${anchor.rightPct}%` } : {}),
                    ...(anchor.topPct !== undefined ? { top: `${anchor.topPct}%` } : {}),
                    ...(anchor.bottomPct !== undefined ? { bottom: `${anchor.bottomPct}%` } : {}),
                  };

                  return (
                    <div key={item.node.id} style={positionStyle} className="absolute">
                      <GlobeEventCard
                        node={item.node}
                        event={eventMap.get(item.node.eventId)}
                        revealProgress={item.cardProgress}
                        emergeOffset={anchor.emergeOffset}
                        reducedMotion={prefersReducedMotion}
                        onSelect={(eventId) => navigate(`/events/${eventId}`)}
                        onHoverChange={(hovered) =>
                          setHoveredCardId(hovered ? item.node.id : null)
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Refined Geographical Identity Annotation + Unroll Handscroll Trigger */}
            <div
              aria-label="Campus Origin: Universiti Malaya, Pantai Valley, Kuala Lumpur"
              className="mt-1 flex flex-col items-center text-center"
            >
              <div className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#15803D] dark:text-[#34D399]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#15803D] dark:bg-[#34D399]" />
                <span>{UM_HUB_COORDINATES.caption}</span>
              </div>

              <p className="mt-1 font-display text-[13px] font-semibold tracking-[0.14em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                {UM_HUB_COORDINATES.institution}
              </p>

              <p className="mt-0.5 text-[11px] tabular-nums text-[#6E6E73] dark:text-[#9CA3AF]">
                {UM_HUB_COORDINATES.city} <span className="mx-1.5 opacity-45">·</span>{' '}
                {UM_HUB_COORDINATES.coordinatesLabel}
              </p>

              <button
                type="button"
                onClick={handleUnrollScroll}
                className="surface-titanium surface-titanium-interactive mt-2.5 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium text-[#1D1D1F] transition hover:border-[#15803D]/50 hover:text-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/35 dark:text-[#F5F5F7] dark:hover:border-[#34D399]/50 dark:hover:text-[#34D399]"
              >
                <MapIcon className="h-3.5 w-3.5 text-[#15803D] dark:text-[#34D399]" />
                <span>Unroll UM Campus Map Scroll</span>
              </button>
            </div>

            {/* Mobile Responsive Event Cards */}
            <div className="mt-4 grid w-full grid-cols-1 gap-3 sm:grid-cols-3 md:hidden">
              {visibleMobileNodes.map((item) => (
                <GlobeEventCard
                  key={item.node.id}
                  node={item.node}
                  event={eventMap.get(item.node.eventId)}
                  revealProgress={1}
                  emergeOffset={{ x: 0, y: 0 }}
                  reducedMotion={prefersReducedMotion}
                  onSelect={(eventId) => navigate(`/events/${eventId}`)}
                  onHoverChange={(hovered) => setHoveredCardId(hovered ? item.node.id : null)}
                  className="max-w-none"
                />
              ))}
            </div>
          </div>
        )}

        {/* State B: Persistent GPU-Accelerated Handscroll Stage */}
        <HandscrollCampusStage
          phase={scrollPhase}
          events={events}
          reducedMotion={prefersReducedMotion}
          onCollapseToGlobe={handleCollapseToGlobe}
          onSelectEvent={(eventId) => navigate(`/events/${eventId}`)}
        />
      </div>

      {/* Bottom Feature Summary & Scroll Trigger */}
      <div className="mt-2 flex flex-col items-center gap-2.5 text-center">
        <p className="text-xs text-[#6E6E73] dark:text-[#9CA3AF]">
          {isScrollModeActive
            ? 'Unrolled UM Pantai Valley map — click any green event marker or return to the 3D globe'
            : isGlobeHovered
            ? 'Click globe to unroll real UM campus map — or drag to inspect 3D landmarks'
            : hoveredCardId
            ? 'Event preview paused — click to open event details'
            : 'Click the globe to unroll UM campus map • Drag to rotate • Instant registration'}
        </p>

        <button
          type="button"
          onClick={onExploreClick}
          className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium text-[#6E6E73] transition duration-200 hover:bg-black/5 hover:text-[#1D1D1F] dark:text-[#9CA3AF] dark:hover:bg-white/10 dark:hover:text-[#F5F5F7]"
        >
          <span>Scroll down to explore</span>
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      </div>
    </section>
  );
};
