import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Compass,
  Info,
  Navigation,
} from 'lucide-react';
import type { GalleryData, Work } from '../types';
import {
  EYE_Y,
  buildTransitionWaypoints,
  computeGalleryLayout,
  isPointWalkable,
  moveWithCollision,
  roomAtZ,
  type CameraWaypoint,
} from './layout';
import { createGalleryScene } from './scene';

interface VirtualGalleryProps {
  data: GalleryData;
  initialWorkId?: string;
  initialRoomId?: string;
  onClose: () => void;
  onSelectWork: (work: Work) => void;
}

type Mode = 'guided' | 'free';

function lerpAngle(a: number, b: number, t: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export default function VirtualGallery({
  data,
  initialWorkId,
  initialRoomId,
  onClose,
  onSelectWork,
}: VirtualGalleryProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const layout = useMemo(() => computeGalleryLayout(data), [data]);

  const initialIndex = useMemo(() => {
    if (initialWorkId) {
      const idx = layout.placed.findIndex((p) => p.work.id === initialWorkId);
      if (idx >= 0) return idx;
    }
    if (initialRoomId) {
      const idx = layout.placed.findIndex((p) => p.work.room === initialRoomId);
      if (idx >= 0) return idx;
    }
    return 0;
  }, [layout, initialWorkId, initialRoomId]);

  const firstTarget = layout.placed[initialIndex];
  const initialRoom = layout.rooms[firstTarget?.roomIndex ?? 0];
  // Start slightly back in the room center so the camera gracefully glides into position on open
  const startCam = useMemo(() => {
    if (!firstTarget || !initialRoom) {
      return {
        x: layout.entrancePose.x,
        z: layout.entrancePose.z,
        yaw: layout.entrancePose.yaw,
        pitch: 0,
      };
    }
    return {
      x: 0,
      z: Math.min(initialRoom.zStart - 1.2, firstTarget.viewZ + 1.4),
      yaw: firstTarget.viewYaw * 0.4,
      pitch: 0,
    };
  }, [firstTarget, initialRoom, layout.entrancePose]);

  const [webglError, setWebglError] = useState<null | 'unsupported' | 'context-lost'>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [loadedRatio, setLoadedRatio] = useState(0);
  const [mode, setMode] = useState<Mode>('guided');
  const [currentIdx, setCurrentIdx] = useState(initialIndex);
  const [activeRoomIdx, setActiveRoomIdx] = useState(firstTarget?.roomIndex ?? 0);
  const [playerPos, setPlayerPos] = useState({
    x: firstTarget?.viewX ?? layout.entrancePose.x,
    z: firstTarget?.viewZ ?? layout.entrancePose.z,
    yaw: firstTarget?.viewYaw ?? layout.entrancePose.yaw,
  });

  const modeRef = useRef<Mode>(mode);
  modeRef.current = mode;
  const currentIdxRef = useRef(currentIdx);
  currentIdxRef.current = currentIdx;

  const targetRef = useRef({
    x: firstTarget?.viewX ?? layout.entrancePose.x,
    z: firstTarget?.viewZ ?? layout.entrancePose.z,
    yaw: firstTarget?.viewYaw ?? layout.entrancePose.yaw,
    pitch: 0,
  });
  const camStateRef = useRef({ ...startCam });
  const waypointQueueRef = useRef<CameraWaypoint[]>([]);
  const parallaxRef = useRef({ yaw: 0, pitch: 0 });
  const keysRef = useRef(new Set<string>());
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number; dist: number } | null>(null);
  const wheelLockRef = useRef<{ accum: number; lastStep: number; lastEvent: number }>({
    accum: 0,
    lastStep: 0,
    lastEvent: 0,
  });

  const goToWork = (idx: number) => {
    const safeIdx = ((idx % layout.placed.length) + layout.placed.length) % layout.placed.length;
    const p = layout.placed[safeIdx];
    if (!p) return;

    const currentRoom = roomAtZ(layout, camStateRef.current.z).index;
    const prevWork = layout.placed[currentIdxRef.current];
    const fromSide =
      modeRef.current === 'guided' && prevWork?.roomIndex === p.roomIndex
        ? prevWork.side
        : undefined;

    const waypoints = buildTransitionWaypoints(layout, currentRoom, p, fromSide);
    waypointQueueRef.current = waypoints;

    const nextWp = waypoints[0];
    if (nextWp) {
      targetRef.current = { x: nextWp.x, z: nextWp.z, yaw: nextWp.yaw, pitch: 0 };
    }

    setMode('guided');
    setCurrentIdx(safeIdx);
    setActiveRoomIdx(p.roomIndex);
  };

  const goToRoom = (roomIdx: number) => {
    const room = layout.rooms[roomIdx];
    if (!room) return;
    if (room.workCount > 0) {
      goToWork(room.firstWorkIndex);
    }
  };

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    if (reducedMotion && firstTarget) {
      camStateRef.current = {
        x: firstTarget.viewX,
        z: firstTarget.viewZ,
        yaw: firstTarget.viewYaw,
        pitch: 0,
      };
    }

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('context-lost');
    };
    const onContextRestored = () => {
      setWebglError(null);
      setRetryKey((k) => k + 1);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    let handle: ReturnType<typeof createGalleryScene>;
    try {
      handle = createGalleryScene(canvas, layout, (done, total) => {
        setLoadedRatio(total > 0 ? done / total : 1);
      });
    } catch {
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      setWebglError('unsupported');
      return;
    }

    const { renderer, scene, camera, paintingMeshes, floorMeshes, floorMarker } = handle;
    camera.position.set(camStateRef.current.x, EYE_Y, camStateRef.current.z);
    camera.rotation.set(camStateRef.current.pitch, camStateRef.current.yaw, 0);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const meshes = paintingMeshes.map((p) => p.mesh);

    const onResize = () => {
      const w = canvas.clientWidth || window.innerWidth;
      const h = Math.max(1, canvas.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', onResize);

    const onPointerDown = (e: PointerEvent) => {
      dragRef.current = { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, dist: 0 };
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (!isTouch && !reducedMotion && modeRef.current === 'guided') {
        // Ultra-subtle breathing parallax (±1.2°) for living architectural depth
        parallaxRef.current.yaw = -pointer.x * 0.022;
        parallaxRef.current.pitch = pointer.y * 0.015;
      } else {
        parallaxRef.current.yaw = 0;
        parallaxRef.current.pitch = 0;
      }

      if (dragRef.current) {
        const dx = e.clientX - dragRef.current.x;
        const dy = e.clientY - dragRef.current.y;
        dragRef.current.dist = Math.hypot(
          e.clientX - dragRef.current.ox,
          e.clientY - dragRef.current.oy,
        );
        dragRef.current.x = e.clientX;
        dragRef.current.y = e.clientY;

        if (modeRef.current === 'free' && dragRef.current.dist > 4) {
          waypointQueueRef.current = [];
          targetRef.current.yaw -= dx * 0.0045;
          targetRef.current.pitch = Math.max(
            -0.5,
            Math.min(0.5, targetRef.current.pitch - dy * 0.0036),
          );
        }
      } else {
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(meshes, false);
        if (hits.length > 0) {
          canvas.style.cursor = 'pointer';
          floorMarker.visible = false;
        } else if (modeRef.current === 'free') {
          const floorHits = raycaster.intersectObjects(floorMeshes, false);
          if (floorHits.length > 0) {
            const pt = floorHits[0].point;
            if (isPointWalkable(layout, pt.x, pt.z)) {
              floorMarker.position.set(pt.x, 0.015, pt.z);
              floorMarker.visible = true;
              canvas.style.cursor = 'pointer';
            } else {
              floorMarker.visible = false;
              canvas.style.cursor = 'grab';
            }
          } else {
            floorMarker.visible = false;
            canvas.style.cursor = 'grab';
          }
        } else {
          floorMarker.visible = false;
          canvas.style.cursor = 'default';
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const drag = dragRef.current;
      dragRef.current = null;
      if (!drag) return;

      // Mobile / touch swipe navigation in guided mode
      if (modeRef.current === 'guided' && drag.dist > 55) {
        const dx = e.clientX - drag.ox;
        if (Math.abs(dx) > 45) {
          goToWork(currentIdxRef.current + (dx < 0 ? 1 : -1));
        }
        return;
      }
      if (drag.dist > 10) return;

      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(meshes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.workIndex;
        if (typeof idx === 'number') {
          if (modeRef.current === 'guided' && idx === currentIdxRef.current) {
            onSelectWork(layout.placed[idx].work);
          } else {
            goToWork(idx);
          }
        }
        return;
      }

      // Free mode click-to-walk on the travertine floor
      if (modeRef.current === 'free') {
        const floorHits = raycaster.intersectObjects(floorMeshes, false);
        if (floorHits.length > 0) {
          const pt = floorHits[0].point;
          if (isPointWalkable(layout, pt.x, pt.z)) {
            waypointQueueRef.current = [];
            targetRef.current.x = pt.x;
            targetRef.current.z = pt.z;
          }
        }
      }
    };

    // Wheel/trackpad navigation in guided mode (smoothly advances wall-by-wall)
    const onWheel = (e: WheelEvent) => {
      if (modeRef.current !== 'guided') return;
      e.preventDefault();
      const now = performance.now();
      const state = wheelLockRef.current;
      // Clear stale trackpad inertia after a brief pause
      if (now - state.lastEvent > 220) {
        state.accum = 0;
      }
      state.lastEvent = now;
      if (now - state.lastStep < 520) return;
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      state.accum += delta;
      if (Math.abs(state.accum) >= 60) {
        goToWork(currentIdxRef.current + (state.accum > 0 ? 1 : -1));
        state.accum = 0;
        state.lastStep = now;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current.add(e.code);
      if (e.key === 'Escape') {
        onClose();
      } else if (modeRef.current === 'guided') {
        if (e.key === 'ArrowRight') goToWork(currentIdxRef.current + 1);
        else if (e.key === 'ArrowLeft') goToWork(currentIdxRef.current - 1);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let raf = 0;
    let lastTime = performance.now();
    let hudTimer = 0;

    const animate = (now: number) => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Advance along multi-waypoint arch transitions seamlessly
      if (modeRef.current === 'guided' && waypointQueueRef.current.length > 1) {
        const curWp = waypointQueueRef.current[0];
        const dist = Math.hypot(curWp.x - camStateRef.current.x, curWp.z - camStateRef.current.z);
        if (dist < 1.05) {
          waypointQueueRef.current.shift();
          const next = waypointQueueRef.current[0];
          if (next) {
            targetRef.current = { x: next.x, z: next.z, yaw: next.yaw, pitch: 0 };
          }
        }
      }

      // Free walk movement with simple 2D AABB sliding collision
      if (modeRef.current === 'free') {
        const keys = keysRef.current;
        let forward = 0;
        let strafe = 0;
        if (keys.has('KeyW') || keys.has('KeyZ') || keys.has('ArrowUp')) forward += 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) forward -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) strafe += 1;
        if (keys.has('KeyA') || keys.has('KeyQ') || keys.has('ArrowLeft')) strafe -= 1;

        if (forward !== 0 || strafe !== 0) {
          const speed = 3.2 * dt;
          const len = Math.hypot(forward, strafe);
          const f = (forward / len) * speed;
          const s = (strafe / len) * speed;
          const sin = Math.sin(targetRef.current.yaw);
          const cos = Math.cos(targetRef.current.yaw);
          const dx = -sin * f + cos * s;
          const dz = -cos * f - sin * s;
          const moved = moveWithCollision(
            layout,
            targetRef.current.x,
            targetRef.current.z,
            targetRef.current.x + dx,
            targetRef.current.z + dz,
          );
          targetRef.current.x = moved.x;
          targetRef.current.z = moved.z;
        }
      } else {
        floorMarker.visible = false;
      }

      // Smooth damped camera motion (gentle glide, brisk through arch waypoints)
      const isPassingWaypoint = waypointQueueRef.current.length > 1;
      const posRate = reducedMotion ? 1 : 1 - Math.exp(-(isPassingWaypoint ? 5.2 : 4.6) * dt);
      const angRate = reducedMotion ? 1 : 1 - Math.exp(-(isPassingWaypoint ? 3.8 : 4.8) * dt);

      camStateRef.current.x += (targetRef.current.x - camStateRef.current.x) * posRate;
      camStateRef.current.z += (targetRef.current.z - camStateRef.current.z) * posRate;
      camStateRef.current.yaw = lerpAngle(
        camStateRef.current.yaw,
        targetRef.current.yaw + parallaxRef.current.yaw,
        angRate,
      );
      camStateRef.current.pitch +=
        (targetRef.current.pitch + parallaxRef.current.pitch - camStateRef.current.pitch) * angRate;

      camera.position.set(camStateRef.current.x, EYE_Y, camStateRef.current.z);
      camera.rotation.set(camStateRef.current.pitch, camStateRef.current.yaw, 0);

      handle.updateLighting(camStateRef.current.x, camStateRef.current.z);

      renderer.render(scene, camera);

      hudTimer += dt;
      if (hudTimer > 0.12) {
        hudTimer = 0;
        setPlayerPos({
          x: camStateRef.current.x,
          z: camStateRef.current.z,
          yaw: camStateRef.current.yaw,
        });
        if (modeRef.current === 'free') {
          const r = roomAtZ(layout, camStateRef.current.z);
          setActiveRoomIdx(r.index);
        }
      }
    };

    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      handle.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, retryKey]);

  const currentPlaced = layout.placed[currentIdx];

  // Minimap coordinate mapping
  const mapW = 78;
  const mapH = 148;
  const pad = 8;
  const minZ = -layout.totalLength;
  const maxZ = 0;
  const toMapX = (wx: number) =>
    pad + ((wx + layout.roomWidth / 2) / layout.roomWidth) * (mapW - pad * 2);
  const toMapY = (wz: number) =>
    pad + ((wz - minZ) / Math.max(1, maxZ - minZ)) * (mapH - pad * 2);

  if (webglError) {
    const isContextLost = webglError === 'context-lost';
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white p-6 text-center">
        <div className="max-w-md border border-line bg-white p-8">
          <h2 className="font-serif text-3xl text-ink">
            {isContextLost ? 'Affichage 3D interrompu' : 'Galerie 3D indisponible'}
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">
            {isContextLost
              ? 'La mémoire graphique de votre appareil a interrompu le rendu 3D. Vous pouvez relancer la galerie ou parcourir le catalogue principal.'
              : 'Votre navigateur ou appareil ne prend pas en charge WebGL (ou WebGL est désactivé dans les paramètres). Vous pouvez parcourir l’ensemble des œuvres depuis le catalogue principal.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {isContextLost && (
              <button
                type="button"
                onClick={() => {
                  setWebglError(null);
                  setRetryKey((k) => k + 1);
                }}
                className="cursor-pointer rounded-[3px] border border-line px-5 py-2.5 text-[14px] font-medium text-ink"
              >
                Réessayer
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-[3px] bg-ink px-5 py-2.5 text-[14px] font-medium text-white"
            >
              Retour au catalogue
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in fixed inset-0 z-50 overflow-hidden bg-[#E8E0D4]">
      <canvas ref={canvasRef} className="block h-full w-full touch-none" />

      {/* Loading hairline */}
      {loadedRatio < 1 && (
        <div className="pointer-events-none fixed inset-x-0 top-0 z-20 h-0.5 bg-black/10">
          <div
            className="h-full bg-ink transition-all duration-300"
            style={{ width: `${Math.round(loadedRatio * 100)}%` }}
          />
        </div>
      )}

      {/* Top HUD — clean, legible, white translucent matching Visuel 3 */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-3 p-4 sm:p-6">
        <button
          id="gallery-back-home"
          type="button"
          onClick={onClose}
          className="pointer-events-auto inline-flex cursor-pointer items-center gap-2 rounded-[4px] border border-black/10 bg-white/92 px-4 py-2 text-[14px] font-medium text-ink shadow-sm backdrop-blur-md transition-colors hover:bg-white"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.7} />
          <span>Quitter la galerie</span>
        </button>

        <nav
          aria-label="Salles de la galerie 3D"
          className="pointer-events-auto hidden items-center gap-1 rounded-[4px] border border-black/10 bg-white/92 p-1 shadow-sm backdrop-blur-md md:flex"
        >
          {layout.rooms.map((room) => {
            const active = room.index === activeRoomIdx;
            return (
              <button
                key={room.meta.id}
                type="button"
                onClick={() => goToRoom(room.index)}
                className={`cursor-pointer rounded-[3px] px-3.5 py-1.5 text-[13.5px] transition-colors ${
                  active ? 'bg-ink font-medium text-white' : 'text-muted hover:text-ink'
                }`}
              >
                {room.meta.name}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => {
            waypointQueueRef.current = [];
            parallaxRef.current = { yaw: 0, pitch: 0 };
            if (modeRef.current === 'guided') {
              targetRef.current = { ...camStateRef.current };
              setActiveRoomIdx(roomAtZ(layout, camStateRef.current.z).index);
              setMode('free');
            } else {
              goToWork(currentIdxRef.current);
            }
          }}
          className="pointer-events-auto inline-flex cursor-pointer items-center gap-2 rounded-[4px] border border-black/10 bg-white/92 px-4 py-2 text-[14px] font-medium text-ink shadow-sm backdrop-blur-md transition-colors hover:bg-white"
        >
          {mode === 'guided' ? (
            <>
              <Compass className="h-4 w-4" strokeWidth={1.7} />
              <span>Visite libre</span>
            </>
          ) : (
            <>
              <Navigation className="h-4 w-4" strokeWidth={1.7} />
              <span>Visite guidée</span>
            </>
          )}
        </button>
      </div>

      {/* Mode hint */}
      {mode === 'free' && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-10 -translate-x-1/2 whitespace-nowrap rounded-[4px] border border-black/10 bg-white/90 px-4 py-1.5 text-[13px] text-ink shadow-sm backdrop-blur-md">
          Cliquez au sol pour avancer · Glissez pour regarder · Flèches / ZQSD
        </div>
      )}

      {/* Bottom HUD: Clean legible Cartel + Minimap */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex items-end justify-between gap-4 p-4 sm:p-6">
        {currentPlaced && (
          <div className="pointer-events-auto w-full max-w-sm rounded-[4px] border border-black/10 bg-white/94 p-4 shadow-sm backdrop-blur-md sm:p-5">
            <p className="text-[13px] text-muted">
              {currentPlaced.roomName} · {currentPlaced.side === 'left' ? 'mur gauche' : 'mur droit'}
            </p>
            <h2 className="mt-0.5 truncate font-serif text-[24px] font-normal leading-tight text-ink">
              {currentPlaced.work.title}
            </h2>
            <p className="mt-0.5 text-[14px] text-muted">
              {currentPlaced.work.medium}
              {currentPlaced.work.dimensions ? `, ${currentPlaced.work.dimensions}` : ''}
            </p>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => goToWork(currentIdx - 1)}
                  aria-label="Œuvre précédente"
                  className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-[3px] border border-line-strong px-2.5 text-[13.5px] font-medium text-ink transition-colors hover:border-ink"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.7} />
                  <span>Préc.</span>
                </button>
                <button
                  type="button"
                  onClick={() => goToWork(currentIdx + 1)}
                  aria-label="Œuvre suivante"
                  className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-[3px] border border-line-strong px-2.5 text-[13.5px] font-medium text-ink transition-colors hover:border-ink"
                >
                  <span>Suiv.</span>
                  <ChevronRight className="h-4 w-4" strokeWidth={1.7} />
                </button>
              </div>

              <button
                type="button"
                onClick={() => onSelectWork(currentPlaced.work)}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[3px] bg-ink px-3.5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#2C2C2C]"
              >
                <Info className="h-3.5 w-3.5" strokeWidth={1.7} />
                <span>Voir la fiche</span>
              </button>
            </div>
          </div>
        )}

        {/* Interactive SVG Minimap */}
        <div className="pointer-events-auto hidden rounded-[4px] border border-black/10 bg-white/92 p-2.5 shadow-sm backdrop-blur-md sm:block">
          <svg
            width={mapW}
            height={mapH}
            viewBox={`0 0 ${mapW} ${mapH}`}
            aria-label="Plan de la galerie"
            className="block"
          >
            {layout.rooms.map((r) => {
              const x = toMapX(-layout.roomWidth / 2);
              const w = toMapX(layout.roomWidth / 2) - x;
              const y = toMapY(r.zEnd);
              const h = toMapY(r.zStart) - y;
              const active = r.index === activeRoomIdx;
              return (
                <g
                  key={r.meta.id}
                  className="cursor-pointer"
                  onClick={() => goToRoom(r.index)}
                >
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={Math.max(4, h)}
                    fill={active ? '#F0F0EE' : '#FFFFFF'}
                    stroke={active ? '#141414' : '#CCCCCC'}
                    strokeWidth={active ? 1.5 : 1}
                  />
                  <text
                    x={mapW / 2}
                    y={y + h / 2 + 4}
                    textAnchor="middle"
                    fontSize="10"
                    fontFamily="DM Sans, sans-serif"
                    fill={active ? '#141414' : '#737373'}
                  >
                    {r.index + 1}
                  </text>
                </g>
              );
            })}

            {layout.placed.map((p) => {
              const px = toMapX(p.x);
              const py = toMapY(p.z);
              const active = p.index === currentIdx && mode === 'guided';
              return (
                <circle
                  key={p.work.id}
                  cx={px}
                  cy={py}
                  r={active ? 3.5 : 2.1}
                  fill={active ? '#141414' : '#A3A3A3'}
                  className="cursor-pointer"
                  onClick={() => goToWork(p.index)}
                />
              );
            })}

            <circle
              cx={toMapX(playerPos.x)}
              cy={toMapY(playerPos.z)}
              r={4}
              fill="#141414"
              stroke="#FFFFFF"
              strokeWidth={1.6}
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
