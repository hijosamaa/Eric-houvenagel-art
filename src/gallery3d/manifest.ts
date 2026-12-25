import type { Work } from '../types';
import { withBase } from '../lib/data';

export interface ManifestArc {
  a0: number;
  a1: number;
}

export interface ManifestBench {
  type: 'straight' | 'curved';
  center?: [number, number, number];
  halfSize?: [number, number];
  radius?: number;
  depth?: number;
  a0?: number;
  a1?: number;
}

export interface ManifestObstacle {
  x: number;
  z: number;
  radius: number;
}

export interface ManifestRoom {
  id: string;
  name: string;
  startAngle: number;
  endAngle: number;
  centerAngle: number;
  count: number;
}

export interface ManifestSlot {
  surface: 'outer' | 'inner';
  workId: string;
  room: string;
  angle: number;
  width: number;
  height: number;
  mountRadius: number;
  position: [number, number, number];
  normal: [number, number, number];
  spotPosition: [number, number, number];
}

export interface ManifestOliveAnchor {
  pos: [number, number, number];
  radius: number;
  tree: number;
  scale?: number;
}

export interface RotundaManifest {
  version: number;
  count: number;
  outerCount: number;
  innerCount: number;
  solidCore?: boolean;
  rOuter: number;
  rInner: number;
  rCeil: number;
  walkwayWidth: number;
  ceilingH: number;
  coveWidth: number;
  coveRise: number;
  islandThick: number;
  arcs: ManifestArc[];
  revealAngles?: number[];
  rooms: ManifestRoom[];
  benches: ManifestBench[];
  obstacles?: ManifestObstacle[];
  oliveAnchors?: ManifestOliveAnchor[];
  slots: ManifestSlot[];
  assets: {
    glb: string;
    lightmapDay: string;
  };
}

export interface CameraPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

export const EYE_Y = 1.56;
// Generous safety margins prevent touching or clipping through paintings on either wall
const OUTER_CLEARANCE = 0.85;
const ISLAND_CLEARANCE = 0.85;
const BENCH_CLEARANCE = 0.68;
const OBSTACLE_CLEARANCE = 0.55;

export async function fetchRotundaManifest(): Promise<RotundaManifest> {
  const res = await fetch(withBase('models/rotunda-manifest.json'));
  if (!res.ok) {
    throw new Error(`Impossible de charger le plan de la rotonde (${res.status}).`);
  }
  return (await res.json()) as RotundaManifest;
}

export function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

export function lerpAngle(a: number, b: number, t: number): number {
  return a + normalizeAngle(b - a) * t;
}

/**
 * Computes distance from point (x, z) to an inner curved island arc in Three.js Y-up space.
 * Blender angle theta maps to Three.js (x = r cos(theta), z = -r sin(theta)).
 */
function closestPointOnArcXZ(x: number, z: number, arc: ManifestArc, rMid: number): [number, number] {
  const theta = Math.atan2(-z, x);
  let bestT = arc.a0;
  let minDiff = Infinity;
  const checkAngle = (a: number) => {
    const d = Math.abs(normalizeAngle(theta - a));
    if (d < minDiff) {
      minDiff = d;
      bestT = a;
    }
  };
  const span = arc.a1 - arc.a0;
  const delta = ((theta - arc.a0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  if (delta <= span) {
    bestT = arc.a0 + delta;
  } else {
    checkAngle(arc.a0);
    checkAngle(arc.a1);
  }
  return [rMid * Math.cos(bestT), -rMid * Math.sin(bestT)];
}

/**
 * Keeps camera safely inside the circular gallery, generously clear of the solid central drum
 * (or legacy inner island arcs), benches, planters, and plinths.
 */
export function resolveCollision(x: number, z: number, manifest: RotundaManifest): [number, number] {
  let px = x;
  let pz = z;

  // 1) Outer circular wall
  const maxR = manifest.rOuter - OUTER_CLEARANCE;
  const r = Math.hypot(px, pz);
  if (r > maxR && r > 1e-4) {
    px = (px / r) * maxR;
    pz = (pz / r) * maxR;
  }

  // 2) Solid central drum (v4+) OR legacy inner curved island arcs
  if (manifest.solidCore) {
    const minR = manifest.rInner + ISLAND_CLEARANCE;
    const rc = Math.hypot(px, pz);
    if (rc < minR) {
      if (rc > 1e-4) {
        px = (px / rc) * minR;
        pz = (pz / rc) * minR;
      } else {
        px = minR;
        pz = 0;
      }
    }
  } else if (manifest.innerCount > 0 && manifest.arcs.length > 0) {
    const rMid = manifest.rInner - manifest.islandThick * 0.5;
    const minDist = manifest.islandThick * 0.5 + ISLAND_CLEARANCE;
    for (const arc of manifest.arcs) {
      const [cx, cz] = closestPointOnArcXZ(px, pz, arc, rMid);
      const dx = px - cx;
      const dz = pz - cz;
      const d = Math.hypot(dx, dz);
      if (d < minDist) {
        if (d > 1e-4) {
          px = cx + (dx / d) * minDist;
          pz = cz + (dz / d) * minDist;
        } else {
          const cr = Math.hypot(cx, cz) || 1;
          px = cx + (cx / cr) * minDist;
          pz = cz + (cz / cr) * minDist;
        }
      }
    }
  }

  // 3) Sculptural benches
  for (const b of manifest.benches) {
    if (b.type === 'straight' && b.center && b.halfSize) {
      const hx = b.halfSize[0] + BENCH_CLEARANCE;
      const hz = b.halfSize[1] + BENCH_CLEARANCE;
      const dx = px - b.center[0];
      const dz = pz - b.center[2];
      if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
        const pushX = hx - Math.abs(dx);
        const pushZ = hz - Math.abs(dz);
        if (pushX < pushZ) px += dx >= 0 ? pushX : -pushX;
        else pz += dz >= 0 ? pushZ : -pushZ;
      }
    } else if (b.type === 'curved' && b.radius && b.depth && b.a0 !== undefined && b.a1 !== undefined) {
      const [cx, cz] = closestPointOnArcXZ(px, pz, { a0: b.a0, a1: b.a1 }, b.radius);
      const dx = px - cx;
      const dz = pz - cz;
      const d = Math.hypot(dx, dz);
      const minD = b.depth * 0.5 + BENCH_CLEARANCE;
      if (d < minD && d > 1e-4) {
        px = cx + (dx / d) * minD;
        pz = cz + (dz / d) * minD;
      }
    }
  }

  // 4) Planters & plinths circular obstacles
  if (manifest.obstacles) {
    for (const obs of manifest.obstacles) {
      const dx = px - obs.x;
      const dz = pz - obs.z;
      const d = Math.hypot(dx, dz);
      const minD = obs.radius + OBSTACLE_CLEARANCE;
      if (d < minD && d > 1e-4) {
        px = obs.x + (dx / d) * minD;
        pz = obs.z + (dz / d) * minD;
      }
    }
  }

  return [px, pz];
}

export function isPointWalkable(x: number, z: number, manifest: RotundaManifest): boolean {
  const [rx, rz] = resolveCollision(x, z, manifest);
  return Math.hypot(rx - x, rz - z) < 0.08;
}

/**
 * Computes the ideal museum-reading pose squarely facing an artwork slot.
 * Generous distance shows floor parquet, curved alabaster wall, ceiling lighting track, and cove.
 */
export function slotFocusPose(
  slot: ManifestSlot,
  manifest: RotundaManifest,
  fovDeg: number,
  aspect: number,
  displayWidth = slot.width,
  displayHeight = slot.height,
  artWidth = displayWidth,
  artHeight = displayHeight,
): CameraPose {
  const vFov = (fovDeg * Math.PI) / 180;
  const tanHalfV = Math.tan(vFov * 0.5);
  const hFov = 2 * Math.atan(tanHalfV * Math.max(0.45, aspect));
  const tanHalfH = Math.tan(hFov * 0.5);

  const isPortrait = aspect < 0.85;
  const artFillV = isPortrait ? 0.40 : 0.55;
  const artFillH = isPortrait ? 0.72 : 0.45;
  const frameFillV = isPortrait ? 0.48 : 0.68;
  const frameFillH = isPortrait ? 0.88 : 0.52;

  const dArtV = artHeight / (2 * tanHalfV * artFillV);
  const dArtH = artWidth / (2 * tanHalfH * artFillH);
  const dFrameV = displayHeight / (2 * tanHalfV * frameFillV);
  const dFrameH = displayWidth / (2 * tanHalfH * frameFillH);

  const maxDist = Math.min(3.6, Math.max(2.4, manifest.walkwayWidth - 1.5));
  const minDist = isPortrait ? 1.05 : 0.95;
  const dist = Math.max(minDist, Math.min(maxDist, Math.max(dArtV, dArtH, dFrameV, dFrameH)));

  const [px, py, pz] = slot.position;
  const [nx, , nz] = slot.normal;

  let cx = px + nx * dist;
  let cz = pz + nz * dist;
  [cx, cz] = resolveCollision(cx, cz, manifest);

  // Three.js camera looks along (-sin(yaw), 0, -cos(yaw)); match -normal
  const yaw = Math.atan2(nx, nz);
  return { x: cx, y: py || EYE_Y, z: cz, yaw, pitch: isPortrait ? -0.075 : -0.012 };
}

/**
 * Opening corridor pose looking down the curved rotunda (outer paintings on the LEFT,
 * central cylinder on the RIGHT) so visitors immediately perceive the gallery space
 * before gliding forward and pivoting left onto the first painting.
 */
export function buildArrivalPose(
  targetSlot: ManifestSlot,
  manifest: RotundaManifest,
  fovDeg: number,
  aspect: number,
  displayWidth = targetSlot.width,
  displayHeight = targetSlot.height,
  artWidth = displayWidth,
  artHeight = displayHeight,
): CameraPose {
  const focus = slotFocusPose(
    targetSlot,
    manifest,
    fovDeg,
    aspect,
    displayWidth,
    displayHeight,
    artWidth,
    artHeight,
  );
  const rStart = manifest.rInner + manifest.walkwayWidth * 0.42;
  const curTheta = Math.atan2(-focus.z, focus.x);
  // Stepping to +theta walks along decreasing theta: outer wall paintings sit on the LEFT
  const offsetTheta = curTheta + 0.85;
  let x = rStart * Math.cos(offsetTheta);
  let z = -rStart * Math.sin(offsetTheta);
  [x, z] = resolveCollision(x, z, manifest);

  // Forward corridor tangent along decreasing theta: (dx, dz) = (sin(theta), cos(theta))
  const tx = Math.sin(offsetTheta);
  const tz = Math.cos(offsetTheta);
  const corridorYaw = Math.atan2(-tx, -tz);
  // Subtle ~4.5 deg inward glance reveals the curved room, bench, and plants alongside the corridor
  const yaw = corridorYaw - 0.08;

  return { x, y: EYE_Y + 0.04, z, yaw, pitch: -0.015 };
}

/**
 * Two-phase opening promenade:
 *  - First ~45%: glide down the curved corridor keeping the wide rotunda view.
 *  - From 35% -> 100%: smoothly pivot LEFT to settle squarely facing the first painting.
 */
export function sampleArrivalTransition(
  from: CameraPose,
  to: CameraPose,
  t: number,
  manifest: RotundaManifest,
): CameraPose {
  const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  const rFrom = Math.hypot(from.x, from.z);
  const rTo = Math.hypot(to.x, to.z);
  const thFrom = Math.atan2(-from.z, from.x);
  const thTo = Math.atan2(-to.z, to.x);
  const dTheta = normalizeAngle(thTo - thFrom);

  const rWalkMid = manifest.rInner + manifest.walkwayWidth * 0.44;
  const arcBell = Math.sin(e * Math.PI);
  const rLinear = rFrom + (rTo - rFrom) * e;
  const r = rLinear + (rWalkMid - rLinear) * arcBell * 0.65;
  const theta = thFrom + dTheta * e;

  const [x, z] = resolveCollision(r * Math.cos(theta), -r * Math.sin(theta), manifest);

  // Live corridor tangent along decreasing theta (outer paintings on LEFT)
  const dirSign = dTheta >= 0 ? 1 : -1;
  const tx = -Math.sin(theta) * dirSign;
  const tz = -Math.cos(theta) * dirSign;
  const corridorLookYaw = Math.atan2(-tx, -tz) - 0.06;

  // Smoothstep pivot from 0.35 -> 1.0 turns the gaze naturally to the LEFT onto the painting
  const rawPivot = Math.max(0, Math.min(1, (t - 0.35) / 0.65));
  const pivotT = rawPivot * rawPivot * (3 - 2 * rawPivot);
  const yaw = lerpAngle(corridorLookYaw, to.yaw, pivotT);

  return {
    x,
    y: from.y + (to.y - from.y) * e,
    z,
    yaw,
    pitch: from.pitch + (to.pitch - from.pitch) * pivotT,
  };
}

/**
 * Distance-scaled promenade duration:
 *   neighbor artwork (<= 0.7 rad) -> ~1.25 s
 *   half-rotunda sweep (pi rad)   -> ~3.6 s
 */
export function computeTransitionDurationMs(from: CameraPose, to: CameraPose): number {
  const thFrom = Math.atan2(-from.z, from.x);
  const thTo = Math.atan2(-to.z, to.x);
  const dTheta = Math.abs(normalizeAngle(thTo - thFrom));
  if (dTheta <= 0.7) return 1250;
  const t = Math.min(1, (dTheta - 0.7) / (Math.PI - 0.7));
  return Math.round(1250 + t * 2350);
}

/**
 * Smooth circular-arc promenade around the gallery ring.
 * Steps into the corridor and clearly looks down the curved rotunda during sweeps
 * (|dTheta| > 0.45 rad) so category changes feel like walking inside the gallery.
 */
export function sampleArcTransition(
  from: CameraPose,
  to: CameraPose,
  t: number,
  manifest: RotundaManifest,
): CameraPose {
  // Gentle ease-in-out cubic
  const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  const rFrom = Math.hypot(from.x, from.z);
  const rTo = Math.hypot(to.x, to.z);
  const thFrom = Math.atan2(-from.z, from.x);
  const thTo = Math.atan2(-to.z, to.x);
  const dTheta = normalizeAngle(thTo - thFrom);
  const absD = Math.abs(dTheta);

  // Step gracefully into the heart of the circular corridor (never clips inner island)
  const rWalkMid = manifest.rInner + manifest.walkwayWidth * 0.44;
  const bowStrength = Math.min(1, Math.max(0, (absD - 0.24) / 0.55));
  const arcBell = Math.sin(e * Math.PI) * bowStrength;

  const rLinear = rFrom + (rTo - rFrom) * e;
  const r = rLinear + (rWalkMid - rLinear) * arcBell * 0.85;
  const theta = thFrom + dTheta * e;

  const rawX = r * Math.cos(theta);
  const rawZ = -r * Math.sin(theta);
  const [x, z] = resolveCollision(rawX, rawZ, manifest);

  // Base yaw interpolation
  const baseYaw = lerpAngle(from.yaw, to.yaw, e);
  let yaw = baseYaw;

  // Corridor-first promenade gaze: look down the curved walkway during category & multi-slot sweeps
  if (absD > 0.45) {
    const dirSign = dTheta >= 0 ? 1 : -1;
    // Tangent to circle (x = r cos th, z = -r sin th) along dirSign * d(theta)
    const tx = -Math.sin(theta) * dirSign;
    const tz = -Math.cos(theta) * dirSign;
    // Camera looks along (-sin(yaw), -cos(yaw)) => yaw = atan2(-tx, -tz)
    const tangentYaw = Math.atan2(-tx, -tz);
    const gazeWeight = Math.pow(Math.sin(e * Math.PI), 0.72) * Math.min(0.94, (absD - 0.4) / 0.52);
    yaw = lerpAngle(baseYaw, tangentYaw, gazeWeight);
  }

  return {
    x,
    y: from.y + (to.y - from.y) * e + 0.018 * arcBell,
    z,
    yaw,
    pitch: from.pitch + (to.pitch - from.pitch) * e,
  };
}

function makeDynamicSlot(
  work: Work,
  surface: 'outer' | 'inner',
  angle: number,
  manifest: RotundaManifest,
): ManifestSlot {
  const isOuter = surface === 'outer';
  const mountRadius = isOuter ? manifest.rOuter : manifest.rInner;
  const r = isOuter ? mountRadius - 0.048 : mountRadius + 0.048;
  const spotR = isOuter ? Math.max(manifest.rInner + 0.8, mountRadius - 1.48) : mountRadius + 1.48;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  const wM = work.size?.w && work.size.w > 0 ? Math.min(1.5, Math.max(0.35, work.size.w / 100)) : 0.9;
  const hM = work.size?.h && work.size.h > 0 ? Math.min(1.5, Math.max(0.35, work.size.h / 100)) : 0.9;

  return {
    surface,
    workId: work.id,
    room: work.room,
    angle,
    width: Number(wM.toFixed(3)),
    height: Number(hM.toFixed(3)),
    mountRadius,
    position: [Number((r * cos).toFixed(4)), EYE_Y, Number((-r * sin).toFixed(4))],
    normal: isOuter
      ? [Number((-cos).toFixed(4)), 0, Number(sin.toFixed(4))]
      : [Number(cos.toFixed(4)), 0, Number((-sin).toFixed(4))],
    spotPosition: [Number((spotR * cos).toFixed(4)), manifest.ceilingH - 0.04, Number((-spotR * sin).toFixed(4))],
  };
}

function getRoomArcBounds(
  roomIdx: number,
  manifest: RotundaManifest,
): { start: number; end: number; span: number } {
  const reveals = manifest.revealAngles ?? [];
  const roomCount = manifest.rooms.length;
  if (reveals.length === roomCount && roomCount > 0) {
    const end = reveals[roomIdx];
    let start = reveals[(roomIdx - 1 + roomCount) % roomCount];
    while (start <= end) start += Math.PI * 2;
    const span = start - end;
    if (span > 0.4 && span < Math.PI * 2) {
      return { start, end, span };
    }
  }
  const room = manifest.rooms[roomIdx];
  const fallbackStart = room?.startAngle ?? Math.PI * 0.5;
  const fallbackEnd = room?.endAngle ?? 0;
  let s = fallbackStart;
  while (s <= fallbackEnd) s += Math.PI * 2;
  return { start: s, end: fallbackEnd, span: Math.max(0.5, s - fallbackEnd) };
}

/**
 * Assigns every work in `works` to a 3D wall slot.
 * - Preserves the exact baked `manifest.slots` layout whenever each room fits within its baked slots.
 * - Dynamically distributes works across the room's outer wall arc and inner rotunda cylinder when
 *   additions via /admin push a room (or total catalog) past 15 paintings.
 */
export function resolveSlotsForWorks(
  manifest: RotundaManifest,
  works: Work[],
): Array<{ work: Work; slot: ManifestSlot }> {
  const bakedByRoom = new Map<string, ManifestSlot[]>();
  for (const s of manifest.slots) {
    const list = bakedByRoom.get(s.room) ?? [];
    list.push(s);
    bakedByRoom.set(s.room, list);
  }

  const worksByRoom = new Map<string, Work[]>();
  for (const w of works) {
    const list = worksByRoom.get(w.room) ?? [];
    list.push(w);
    worksByRoom.set(w.room, list);
  }

  // Fast path: every room fits within its baked slots and all rooms are known
  const allRoomsKnown = works.every((w) => bakedByRoom.has(w.room));
  const everyRoomFits = manifest.rooms.every((r) => {
    const rWorks = worksByRoom.get(r.id) ?? [];
    const rBaked = bakedByRoom.get(r.id) ?? [];
    return rWorks.length <= rBaked.length;
  });

  if (allRoomsKnown && everyRoomFits && works.length <= manifest.slots.length) {
    const result: Array<{ work: Work; slot: ManifestSlot }> = [];
    const usedIds = new Set<string>();
    for (const slot of manifest.slots) {
      const work =
        works.find((w) => !usedIds.has(w.id) && w.room === slot.room) ??
        works.find((w) => !usedIds.has(w.id));
      if (!work) continue;
      usedIds.add(work.id);
      result.push({ work, slot });
    }
    return result;
  }

  // Dynamic path: keep baked slots for rooms that still fit, reflow any expanded room evenly across its arc
  const result: Array<{ work: Work; slot: ManifestSlot }> = [];
  const placedIds = new Set<string>();

  manifest.rooms.forEach((room, roomIdx) => {
    const roomWorks = worksByRoom.get(room.id) ?? [];
    if (roomWorks.length === 0) return;

    const roomBaked = bakedByRoom.get(room.id) ?? [];
    if (roomWorks.length <= roomBaked.length) {
      roomWorks.forEach((w, idx) => {
        placedIds.add(w.id);
        result.push({ work: w, slot: roomBaked[idx] });
      });
      return;
    }

    const bounds = getRoomArcBounds(roomIdx, manifest);
    const outerPad = Math.min(0.16, bounds.span * 0.14);
    const outerStart = bounds.start - outerPad;
    const outerEnd = bounds.end + outerPad;
    const outerSpan = Math.max(0.25, outerStart - outerEnd);

    const bakedOuterCount = roomBaked.filter((s) => s.surface === 'outer').length;
    const minOuterStep = 0.21; // ~2.35m center-to-center on rOuter=11.2m
    const maxOuterByArc = Math.max(1, Math.floor(outerSpan / minOuterStep) + 1);
    const maxOuter = Math.max(bakedOuterCount, maxOuterByArc);

    const minInnerStep = 0.56; // ~2.6m center-to-center on rInner=4.65m
    const innerPad = Math.min(0.18, bounds.span * 0.15);
    const innerStart = bounds.start - innerPad;
    const innerEnd = bounds.end + innerPad;
    const innerSpan = Math.max(0.25, innerStart - innerEnd);
    const maxInner = Math.max(1, Math.floor(innerSpan / minInnerStep) + 1);

    // Fill outer wall comfortably first, then inner cylinder, else spread all evenly on outer
    let outerWorks: Work[];
    let innerWorks: Work[];
    if (roomWorks.length <= maxOuter) {
      outerWorks = roomWorks;
      innerWorks = [];
    } else if (roomWorks.length <= maxOuter + maxInner) {
      outerWorks = roomWorks.slice(0, maxOuter);
      innerWorks = roomWorks.slice(maxOuter);
    } else {
      const innerCount = Math.min(maxInner, Math.floor(roomWorks.length * 0.3));
      outerWorks = roomWorks.slice(0, roomWorks.length - innerCount);
      innerWorks = roomWorks.slice(roomWorks.length - innerCount);
    }

    outerWorks.forEach((w, idx) => {
      const a =
        outerWorks.length === 1
          ? (outerStart + outerEnd) * 0.5
          : outerStart - (outerSpan * idx) / (outerWorks.length - 1);
      placedIds.add(w.id);
      result.push({ work: w, slot: makeDynamicSlot(w, 'outer', a, manifest) });
    });

    innerWorks.forEach((w, idx) => {
      const a =
        innerWorks.length === 1
          ? (innerStart + innerEnd) * 0.5
          : innerStart - (innerSpan * idx) / (innerWorks.length - 1);
      placedIds.add(w.id);
      result.push({ work: w, slot: makeDynamicSlot(w, 'inner', a, manifest) });
    });
  });

  // Append any works belonging to unexpected room IDs so nothing is ever lost
  const extras = works.filter((w) => !placedIds.has(w.id));
  if (extras.length > 0) {
    extras.forEach((w, idx) => {
      const a = (Math.PI * 2 * idx) / extras.length;
      result.push({ work: w, slot: makeDynamicSlot(w, 'outer', a, manifest) });
    });
  }

  return result;
}

