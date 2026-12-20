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
  computeGalleryLayout,
  moveWithCollision,
  roomAtZ,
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

  const [webglError, setWebglError] = useState(false);
  const [loadedRatio, setLoadedRatio] = useState(0);
  const [mode, setMode] = useState<Mode>('guided');
  const [currentIdx, setCurrentIdx] = useState(initialIndex);
  const [activeRoomIdx, setActiveRoomIdx] = useState(
    layout.placed[initialIndex]?.roomIndex ?? 0,
  );
  const [playerPos, setPlayerPos] = useState({
    x: layout.placed[initialIndex]?.viewX ?? layout.entrancePose.x,
    z: layout.placed[initialIndex]?.viewZ ?? layout.entrancePose.z,
    yaw: layout.placed[initialIndex]?.viewYaw ?? layout.entrancePose.yaw,
  });

  const modeRef = useRef<Mode>(mode);
  modeRef.current = mode;
  const targetRef = useRef({
    x: layout.placed[initialIndex]?.viewX ?? layout.entrancePose.x,
    z: layout.placed[initialIndex]?.viewZ ?? layout.entrancePose.z,
    yaw: layout.placed[initialIndex]?.viewYaw ?? layout.entrancePose.yaw,
    pitch: 0,
  });
  const camStateRef = useRef({ ...targetRef.current });
  const keysRef = useRef(new Set<string>());
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number; dist: number } | null>(null);

  const goToWork = (idx: number) => {
    const safeIdx = ((idx % layout.placed.length) + layout.placed.length) % layout.placed.length;
    const p = layout.placed[safeIdx];
    if (!p) return;
    setMode('guided');
    setCurrentIdx(safeIdx);
    setActiveRoomIdx(p.roomIndex);
    targetRef.current = { x: p.viewX, z: p.viewZ, yaw: p.viewYaw, pitch: 0 };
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

    // Check WebGL support cleanly
    let ok = false;
    try {
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      ok = Boolean(gl);
    } catch {
      ok = false;
    }
    if (!ok) {
      setWebglError(true);
      return;
    }

    const handle = createGalleryScene(canvas, layout, (done, total) => {
      setLoadedRatio(total > 0 ? done / total : 1);
    });

    const { renderer, scene, camera, paintingMeshes } = handle;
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
      if (dragRef.current) {
        const dx = e.clientX - dragRef.current.x;
        const dy = e.clientY - dragRef.current.y;
        dragRef.current.dist = Math.hypot(e.clientX - dragRef.current.ox, e.clientY - dragRef.current.oy);
        dragRef.current.x = e.clientX;
        dragRef.current.y = e.clientY;

        if (modeRef.current === 'free' && dragRef.current.dist > 4) {
          targetRef.current.yaw -= dx * 0.0045;
          targetRef.current.pitch = Math.max(
            -0.55,
            Math.min(0.55, targetRef.current.pitch - dy * 0.0038),
          );
        }
      } else {
        const rect = canvas.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(meshes, false);
        canvas.style.cursor = hits.length > 0 ? 'pointer' : modeRef.current === 'free' ? 'grab' : 'default';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const drag = dragRef.current;
      dragRef.current = null;
      if (!drag || drag.dist > 10) return;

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
      }

      // Smooth damping
      const smooth = 1 - Math.exp(-5.5 * dt);
      camStateRef.current.x += (targetRef.current.x - camStateRef.current.x) * smooth;
      camStateRef.current.z += (targetRef.current.z - camStateRef.current.z) * smooth;
      camStateRef.current.yaw = lerpAngle(camStateRef.current.yaw, targetRef.current.yaw, smooth);
      camStateRef.current.pitch += (targetRef.current.pitch - camStateRef.current.pitch) * smooth;

      camera.position.set(camStateRef.current.x, EYE_Y, camStateRef.current.z);
      camera.rotation.set(camStateRef.current.pitch, camStateRef.current.yaw, 0);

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
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      handle.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout]);

  const currentIdxRef = useRef(currentIdx);
  currentIdxRef.current = currentIdx;

  const currentPlaced = layout.placed[currentIdx];

  // Minimap coordinate mapping
  const mapW = 72;
  const mapH = 148;
  const pad = 8;
  const minZ = -layout.totalLength;
  const maxZ = 0;
  const toMapX = (wx: number) =>
    pad + ((wx + layout.roomWidth / 2) / layout.roomWidth) * (mapW - pad * 2);
  const toMapY = (wz: number) =>
    pad + ((wz - minZ) / Math.max(1, maxZ - minZ)) * (mapH - pad * 2);

  if (webglError) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-paper p-6 text-center">
        <div className="max-w-md border border-line bg-surface p-8">
          <h2 className="font-serif text-3xl text-ink">Galerie 3D indisponible</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Votre navigateur ou appareil ne prend pas en charge WebGL. Vous pouvez parcourir
            l’ensemble des œuvres depuis le catalogue principal.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="mt-6 cursor-pointer bg-ink px-5 py-2.5 text-sm font-medium text-surface"
          >
            Retour au catalogue
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in fixed inset-0 z-50 overflow-hidden bg-[#F2EDE4]">
      <canvas ref={canvasRef} className="block h-full w-full touch-none" />

      {/* Loading hairline */}
      {loadedRatio < 1 && (
        <div className="pointer-events-none fixed inset-x-0 top-0 z-20 h-0.5 bg-line">
          <div
            className="h-full bg-accent transition-all duration-300"
            style={{ width: `${Math.round(loadedRatio * 100)}%` }}
          />
        </div>
      )}

      {/* Top HUD */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-3 p-4 sm:p-6">
        <button
          id="gallery-back-home"
          type="button"
          onClick={onClose}
          className="pointer-events-auto inline-flex cursor-pointer items-center gap-2 border border-line bg-surface/92 px-3.5 py-2 text-[12.5px] font-medium text-ink shadow-sm backdrop-blur-md transition-colors hover:border-ink"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          <span>Retour au site</span>
        </button>

        <nav
          aria-label="Salles de la galerie 3D"
          className="pointer-events-auto hidden items-center gap-1 border border-line bg-surface/92 p-1 shadow-sm backdrop-blur-md md:flex"
        >
          {layout.rooms.map((room) => {
            const active = room.index === activeRoomIdx;
            return (
              <button
                key={room.meta.id}
                type="button"
                onClick={() => goToRoom(room.index)}
                className={`cursor-pointer px-3 py-1.5 text-[12px] font-medium transition-colors ${
                  active ? 'bg-accent text-surface' : 'text-muted hover:text-ink'
                }`}
              >
                {room.meta.name}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => setMode((m) => (m === 'guided' ? 'free' : 'guided'))}
          className="pointer-events-auto inline-flex cursor-pointer items-center gap-2 border border-line bg-surface/92 px-3.5 py-2 text-[12.5px] font-medium text-ink shadow-sm backdrop-blur-md transition-colors hover:border-accent hover:text-accent"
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

      {/* Free mode hint */}
      {mode === 'free' && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-10 -translate-x-1/2 border border-line bg-surface/88 px-3.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted shadow-sm backdrop-blur-md">
          Glisser pour regarder · ZQSD / Flèches pour marcher
        </div>
      )}

      {/* Bottom HUD: Cartel + Minimap */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex items-end justify-between gap-4 p-4 sm:p-6">
        {currentPlaced && (
          <div className="pointer-events-auto w-full max-w-sm border border-line bg-surface/94 p-3.5 shadow-[0_14px_38px_-18px_rgba(29,33,38,0.28)] backdrop-blur-md sm:p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent">
                  Salle {currentPlaced.roomIndex + 1}/{layout.rooms.length} ·{' '}
                  {currentPlaced.roomName}
                </p>
                <h2 className="mt-0.5 truncate font-serif text-2xl font-medium text-ink">
                  {currentPlaced.work.title}
                </h2>
                <p className="mt-0.5 font-mono text-[11px] text-muted">
                  {currentPlaced.work.medium}
                  {currentPlaced.work.dimensions ? ` · ${currentPlaced.work.dimensions}` : ''}
                </p>
              </div>
              <span className="shrink-0 font-mono text-[11px] text-muted">
                {String(currentIdx + 1).padStart(2, '0')}/{String(layout.placed.length).padStart(2, '0')}
              </span>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => goToWork(currentIdx - 1)}
                  aria-label="Œuvre précédente"
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-line-strong text-ink transition-colors hover:border-ink"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => goToWork(currentIdx + 1)}
                  aria-label="Œuvre suivante"
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-line-strong text-ink transition-colors hover:border-ink"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => onSelectWork(currentPlaced.work)}
                className="inline-flex cursor-pointer items-center gap-1.5 border border-ink bg-ink px-3.5 py-2 text-[12px] font-medium text-surface transition-colors hover:border-accent hover:bg-accent"
              >
                <Info className="h-3.5 w-3.5" />
                <span>Voir la fiche</span>
              </button>
            </div>
          </div>
        )}

        {/* Interactive SVG Minimap */}
        <div className="pointer-events-auto hidden border border-line bg-surface/92 p-2.5 shadow-sm backdrop-blur-md sm:block">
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
                    fill={active ? '#EAE3D6' : '#FAF7F2'}
                    stroke={active ? '#2E526B' : '#CFC6B7'}
                    strokeWidth={active ? 1.5 : 1}
                  />
                  <text
                    x={mapW / 2}
                    y={y + h / 2 + 3}
                    textAnchor="middle"
                    fontSize="9"
                    fontFamily="monospace"
                    fill={active ? '#2E526B' : '#6B655B'}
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
                  fill={active ? '#2E526B' : '#8A8174'}
                  className="cursor-pointer"
                  onClick={() => goToWork(p.index)}
                />
              );
            })}

            {/* Visitor marker */}
            <circle
              cx={toMapX(playerPos.x)}
              cy={toMapY(playerPos.z)}
              r={4}
              fill="#1D2126"
              stroke="#FFFDF9"
              strokeWidth={1.5}
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
