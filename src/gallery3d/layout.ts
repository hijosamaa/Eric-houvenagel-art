import type { GalleryData, RoomMeta, Work } from '../types';

export const EYE_Y = 1.58;
export const WALL_HEIGHT = 4.25;
export const ROOM_WIDTH = 7.8;
export const WALL_THICKNESS = 0.44;
export const DOOR_WIDTH = 3.0;
export const ARCH_SPRING_Y = 2.05;
export const DOOR_HEIGHT = ARCH_SPRING_Y + DOOR_WIDTH / 2; // 3.55 m apex
export const MIN_ROOM_LENGTH = 9.0;

export interface Rect2D {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export interface GalleryRoom {
  meta: RoomMeta;
  index: number;
  zStart: number; // closer to entrance (larger Z)
  zEnd: number;   // further inside (smaller Z)
  length: number;
  centerZ: number;
  hasBench: boolean;
  hasFrontWall: boolean;
  hasBackWall: boolean;
  firstWorkIndex: number;
  workCount: number;
}

export interface PlacedWork {
  index: number;
  work: Work;
  roomIndex: number;
  roomName: string;
  /** Real-world artwork dimensions in meters (without frame/mat) */
  width: number;
  height: number;
  /** Center position on the wall face */
  x: number;
  y: number;
  z: number;
  /** Y rotation so local +Z faces into the room */
  rotY: number;
  /** Ideal 3/4 camera standing position when viewing this work */
  viewX: number;
  viewZ: number;
  /** Yaw angle aiming directly at the painting from a gentle 3/4 angle */
  viewYaw: number;
  side: 'left' | 'right';
}

export interface GalleryLayout {
  rooms: GalleryRoom[];
  placed: PlacedWork[];
  walkable: Rect2D[];
  totalLength: number;
  entrancePose: { x: number; z: number; yaw: number };
  roomWidth: number;
  wallHeight: number;
}

function getWorkMeters(work: Work): { w: number; h: number } {
  const ratio = work.ratio > 0 ? work.ratio : 1;
  if (work.size && work.size.w > 0 && work.size.h > 0) {
    let w = work.size.w / 100;
    let h = work.size.h / 100;
    if (ratio > 0 && Math.abs(w / h - ratio) > 0.12) {
      const area = w * h;
      h = Math.sqrt(area / ratio);
      w = h * ratio;
    }
    const maxH = 1.65;
    const minH = 0.54;
    if (h > maxH) {
      const s = maxH / h;
      h *= s;
      w *= s;
    } else if (h < minH) {
      const s = minH / h;
      h *= s;
      w *= s;
    }
    return { w, h };
  }
  const h = 0.95;
  return { w: h * ratio, h };
}

function isWatercolorWork(work: Work): boolean {
  return work.medium.toLowerCase().includes('aquarelle');
}

/**
 * Generates an enfilade of sunlit Mediterranean lime-plaster gallery rooms with rounded archways.
 * Works are viewed from a gentle 3/4 architectural angle showing room depth, light patches, and arches.
 */
export function computeGalleryLayout(data: GalleryData): GalleryLayout {
  const sortedRooms = [...data.rooms].sort((a, b) => a.order - b.order);
  const rooms: GalleryRoom[] = [];
  const placed: PlacedWork[] = [];
  const walkable: Rect2D[] = [];

  const halfW = ROOM_WIDTH / 2;
  const marginX = 0.68;
  let cursorZ = 0;

  sortedRooms.forEach((meta, rIdx) => {
    const roomWorks = data.works
      .filter((w) => w.room === meta.id)
      .sort((a, b) => a.order - b.order);

    const leftWorks: Work[] = [];
    const rightWorks: Work[] = [];
    roomWorks.forEach((w, i) => {
      if (i % 2 === 0) leftWorks.push(w);
      else rightWorks.push(w);
    });

    const measureWall = (wallWorks: Work[]): number => {
      if (wallWorks.length === 0) return 0;
      const gap = 2.15;
      const pad = 2.35;
      let sum = pad * 2;
      wallWorks.forEach((w, i) => {
        const dim = getWorkMeters(w);
        const frameExtra = isWatercolorWork(w) ? 0.28 : 0.1;
        sum += dim.w + frameExtra;
        if (i < wallWorks.length - 1) sum += gap;
      });
      return sum;
    };

    const length = Math.max(MIN_ROOM_LENGTH, measureWall(leftWorks), measureWall(rightWorks));
    const zStart = cursorZ;
    const zEnd = cursorZ - length;
    const centerZ = (zStart + zEnd) / 2;
    const hasBench = length >= 9.0;

    const firstWorkIndex = placed.length;

    const maxLen = Math.max(leftWorks.length, rightWorks.length);
    const orderedEntries: { work: Work; side: 'left' | 'right'; sideIdx: number; sideCount: number }[] = [];
    for (let i = 0; i < maxLen; i++) {
      if (i < leftWorks.length) {
        orderedEntries.push({ work: leftWorks[i], side: 'left', sideIdx: i, sideCount: leftWorks.length });
      }
      if (i < rightWorks.length) {
        orderedEntries.push({ work: rightWorks[i], side: 'right', sideIdx: i, sideCount: rightWorks.length });
      }
    }

    orderedEntries.forEach(({ work, side, sideIdx, sideCount }) => {
      const { w, h } = getWorkMeters(work);
      const isWater = isWatercolorWork(work);
      const frameH = h + (isWater ? 0.28 : 0.1);
      const usableStart = zStart - 2.35;
      const usableEnd = zEnd + 2.35;
      const span = Math.max(0.1, usableStart - usableEnd);
      const t = sideCount === 1 ? 0.5 : sideIdx / (sideCount - 1);
      const z = usableStart - t * span;
      const x = side === 'left' ? -halfW + 0.01 : halfW - 0.01;
      const rotY = side === 'left' ? Math.PI / 2 : -Math.PI / 2;

      const fovRad = (50 * Math.PI) / 180;
      const distForHeight = (frameH * 1.62) / (2 * Math.tan(fovRad / 2));
      const distForWidth = ((w + 0.7) * 1.08) / (2 * Math.tan(fovRad / 2) * 1.3);
      const viewDist = Math.min(3.55, Math.max(2.35, Math.max(distForHeight, distForWidth)));

      const viewX = side === 'left' ? x + viewDist : x - viewDist;
      // Gentle 3/4 architectural approach looking slightly forward toward the arched doorway
      const desiredOffsetZ = 0.88;
      const viewZ = Math.min(zStart - 1.25, Math.max(zEnd + 1.45, z + desiredOffsetZ));
      // Three.js camera forward vector at pitch=0 is (-sin(yaw), 0, -cos(yaw))
      const viewYaw = Math.atan2(-(x - viewX), -(z - viewZ));
      const y = Math.max(1.52, Math.min(1.66, EYE_Y));

      placed.push({
        index: placed.length,
        work,
        roomIndex: rIdx,
        roomName: meta.name,
        width: w,
        height: h,
        x,
        y,
        z,
        rotY,
        viewX,
        viewZ,
        viewYaw,
        side,
      });
    });

    rooms.push({
      meta,
      index: rIdx,
      zStart,
      zEnd,
      length,
      centerZ,
      hasBench,
      hasFrontWall: rIdx === 0,
      hasBackWall: rIdx === sortedRooms.length - 1,
      firstWorkIndex,
      workCount: roomWorks.length,
    });

    walkable.push({
      x0: -halfW + marginX,
      x1: halfW - marginX,
      z0: zEnd + marginX,
      z1: zStart - marginX,
    });

    if (rIdx < sortedRooms.length - 1) {
      walkable.push({
        x0: -DOOR_WIDTH / 2 + 0.45,
        x1: DOOR_WIDTH / 2 - 0.45,
        z0: zEnd - WALL_THICKNESS - marginX - 0.1,
        z1: zEnd + marginX + 0.1,
      });
    }

    cursorZ = zEnd - WALL_THICKNESS;
  });

  const totalLength = Math.abs(cursorZ);

  return {
    rooms,
    placed,
    walkable,
    totalLength,
    entrancePose: {
      x: 0.4,
      z: -1.4,
      yaw: 0.06,
    },
    roomWidth: ROOM_WIDTH,
    wallHeight: WALL_HEIGHT,
  };
}

export function isPointWalkable(layout: GalleryLayout, x: number, z: number): boolean {
  for (const r of layout.walkable) {
    if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) {
      return true;
    }
  }
  return false;
}

export function moveWithCollision(
  layout: GalleryLayout,
  curX: number,
  curZ: number,
  nextX: number,
  nextZ: number,
): { x: number; z: number } {
  if (isPointWalkable(layout, nextX, nextZ)) {
    return { x: nextX, z: nextZ };
  }
  if (isPointWalkable(layout, nextX, curZ)) {
    return { x: nextX, z: curZ };
  }
  if (isPointWalkable(layout, curX, nextZ)) {
    return { x: curX, z: nextZ };
  }
  return { x: curX, z: curZ };
}

export function roomAtZ(layout: GalleryLayout, z: number): GalleryRoom {
  for (const r of layout.rooms) {
    if (z <= r.zStart + WALL_THICKNESS / 2 && z >= r.zEnd - WALL_THICKNESS / 2) {
      return r;
    }
  }
  if (z > 0) return layout.rooms[0];
  return layout.rooms[layout.rooms.length - 1];
}
