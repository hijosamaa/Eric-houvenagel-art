import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { GalleryData, Work } from '../types';
import { formatYear, getRoomName } from '../lib/data';
import {
  EYE_Y,
  buildArrivalPose,
  computeTransitionDurationMs,
  fetchRotundaManifest,
  isPointWalkable,
  resolveCollision,
  sampleArcTransition,
  sampleArrivalTransition,
  slotFocusPose,
  type CameraPose,
  type RotundaManifest,
} from './manifest';
import { createRotundaScene, type GallerySceneHandle } from './scene';

interface VirtualGalleryProps {
  data: GalleryData;
  initialWorkId?: string;
  initialRoomId?: string;
  paused?: boolean;
  syncWorkId?: string;
  onClose: () => void;
  onSelectWork: (work: Work) => void;
}

const WALK_SPEED = 2.6; // m/s for gentle comfortable keyboard walking

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export default function VirtualGallery({
  data,
  initialWorkId,
  initialRoomId,
  paused = false,
  syncWorkId,
  onClose,
  onSelectWork,
}: VirtualGalleryProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<GallerySceneHandle | null>(null);
  const manifestRef = useRef<RotundaManifest | null>(null);
  const pausedRef = useRef(paused);

  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number>(0);
  const focusedIndexRef = useRef<number>(0);
  const [cartelVisible, setCartelVisible] = useState(false);
  const [showHint, setShowHint] = useState(true);
  const [mobileRoomsOpen, setMobileRoomsOpen] = useState(false);
  const [isTouch, setIsTouch] = useState(false);

  useEffect(() => {
    focusedIndexRef.current = focusedIndex;
  }, [focusedIndex]);

  // Live camera & animation refs (never trigger React re-renders per frame)
  const poseRef = useRef<CameraPose>({ x: 0, y: EYE_Y, z: 4, yaw: 0, pitch: 0 });
  const lookTargetRef = useRef<{ yaw: number; pitch: number } | null>(null);
  const lookVelRef = useRef({ yaw: 0, pitch: 0 });
  const animRef = useRef<{
    from: CameraPose;
    to: CameraPose;
    startMs: number;
    durationMs: number;
    targetIndex: number | null;
    revealCartel: boolean;
    isArrival?: boolean;
  } | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    lastTime: number;
    pointerId: number;
  } | null>(null);
  const markerFadeRef = useRef(0);
  const dirtyRef = useRef(true);

  const markDirty = useCallback(() => {
    dirtyRef.current = true;
  }, []);

  // Ordered artwork list matching the ring walk order (sorted by slot angle!)
  const orderedWorks = useMemo(() => data.works, [data.works]);
  const [ringWorks, setRingWorks] = useState<Work[]>(orderedWorks);

  useEffect(() => {
    const checkTouch = () =>
      window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
    setIsTouch(checkTouch());
    const prevBody = document.body.style.overflow;
    const prevHtml = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevHtml;
    };
  }, []);

  const dismissHint = useCallback(() => {
    setShowHint(false);
  }, []);

  const focusPlacedIndex = useCallback(
    (index: number, instant = false) => {
      const h = handleRef.current;
      const m = manifestRef.current;
      if (!h || !m || h.placed.length === 0) return;

      const safeIdx = ((index % h.placed.length) + h.placed.length) % h.placed.length;
      const item = h.placed[safeIdx];
      const to = slotFocusPose(
        item.slot,
        m,
        h.camera.fov,
        h.camera.aspect,
        item.displayWidth,
        item.displayHeight,
        item.artWidth,
        item.artHeight,
      );

      // Position dynamic warm gallery spotlight over the focused artwork
      const [sx, sy, sz] = item.slot.spotPosition;
      const [px, py, pz] = item.slot.position;
      h.activeSpot.position.set(sx, sy - 0.12, sz);
      h.activeSpotTarget.position.set(px, py, pz);

      // Cancel any residual free-look coast before scripted promenade
      lookTargetRef.current = null;
      lookVelRef.current = { yaw: 0, pitch: 0 };

      setFocusedIndex(safeIdx);
      setMobileRoomsOpen(false);
      dirtyRef.current = true;

      if (instant) {
        poseRef.current = { ...to };
        animRef.current = null;
        setCartelVisible(true);
        return;
      }

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const promenadeMs = computeTransitionDurationMs(poseRef.current, to);
      animRef.current = {
        from: { ...poseRef.current },
        to,
        startMs: performance.now(),
        durationMs: reducedMotion ? 160 : promenadeMs,
        targetIndex: safeIdx,
        revealCartel: true,
      };
      setCartelVisible(false);
    },
    [],
  );

  const jumpToRoom = useCallback(
    (roomId: string) => {
      dismissHint();
      const h = handleRef.current;
      if (!h) return;
      const idx = h.placed.findIndex((p) => p.work.room === roomId);
      if (idx >= 0) focusPlacedIndex(idx);
    },
    [dismissHint, focusPlacedIndex],
  );

  const stepPrev = useCallback(() => {
    dismissHint();
    focusPlacedIndex(focusedIndex - 1);
  }, [dismissHint, focusPlacedIndex, focusedIndex]);

  const stepNext = useCallback(() => {
    dismissHint();
    focusPlacedIndex(focusedIndex + 1);
  }, [dismissHint, focusPlacedIndex, focusedIndex]);

  // Mount Three.js hybrid rotunda
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let cancelled = false;
    let rafId = 0;
    let lastMs = performance.now();
    let resizeObserver: ResizeObserver | null = null;
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const init = async () => {
      try {
        const manifest = await fetchRotundaManifest();
        if (cancelled) return;
        manifestRef.current = manifest;

        const handle = await createRotundaScene(
          container,
          manifest,
          data.works,
          (pct) => {
            if (!cancelled) setProgress(pct);
          },
          markDirty,
        );
        if (cancelled) {
          handle.dispose();
          return;
        }

        handleRef.current = handle;
        setRingWorks(handle.placed.map((p) => p.work));

        // Choose starting artwork
        let startIdx = 0;
        if (initialWorkId) {
          const found = handle.placed.findIndex((p) => p.work.id === initialWorkId);
          if (found >= 0) startIdx = found;
        } else if (initialRoomId) {
          const found = handle.placed.findIndex((p) => p.work.room === initialRoomId);
          if (found >= 0) startIdx = found;
        }

        setFocusedIndex(startIdx);

        if (handle.placed.length > 0) {
          const first = handle.placed[startIdx];
          handle.activeSpot.position.set(
            first.slot.spotPosition[0],
            first.slot.spotPosition[1] - 0.12,
            first.slot.spotPosition[2],
          );
          handle.activeSpotTarget.position.set(
            first.slot.position[0],
            first.slot.position[1],
            first.slot.position[2],
          );
          const targetPose = slotFocusPose(
            first.slot,
            manifest,
            handle.camera.fov,
            handle.camera.aspect,
            first.displayWidth,
            first.displayHeight,
            first.artWidth,
            first.artHeight,
          );
          const arrivalPose = initialWorkId
            ? targetPose
            : buildArrivalPose(
                first.slot,
                manifest,
                handle.camera.fov,
                handle.camera.aspect,
                first.displayWidth,
                first.displayHeight,
                first.artWidth,
                first.artHeight,
              );

          poseRef.current = { ...arrivalPose };
          lookTargetRef.current = null;
          lookVelRef.current = { yaw: 0, pitch: 0 };
          const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          if (!initialWorkId && !reducedMotion) {
            animRef.current = {
              from: { ...arrivalPose },
              to: targetPose,
              startMs: performance.now() + 280,
              durationMs: 2600,
              targetIndex: startIdx,
              revealCartel: true,
              isArrival: true,
            };
          } else {
            setCartelVisible(true);
          }
        }

        setReady(true);

        // Resize observer
        resizeObserver = new ResizeObserver(() => {
          if (!mountRef.current || !handleRef.current) return;
          handleRef.current.resize(mountRef.current.clientWidth, mountRef.current.clientHeight);
          dirtyRef.current = true;
        });
        resizeObserver.observe(container);
        dirtyRef.current = true;

        // Pointer interactions on canvas (drag to look around, click painting to focus, click floor to walk)
        const dom = handle.renderer.domElement;

        const updateNdc = (clientX: number, clientY: number) => {
          const rect = dom.getBoundingClientRect();
          pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
          pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        };

        const onPointerDown = (e: PointerEvent) => {
          if (e.button !== 0 && e.pointerType === 'mouse') return;
          dragRef.current = {
            active: true,
            moved: false,
            startX: e.clientX,
            startY: e.clientY,
            lastX: e.clientX,
            lastY: e.clientY,
            lastTime: performance.now(),
            pointerId: e.pointerId,
          };
          lookTargetRef.current = { yaw: poseRef.current.yaw, pitch: poseRef.current.pitch };
          lookVelRef.current = { yaw: 0, pitch: 0 };
          dom.setPointerCapture(e.pointerId);
        };

        const onPointerMove = (e: PointerEvent) => {
          const d = dragRef.current;
          if (d && d.active && d.pointerId === e.pointerId) {
            const nowMs = performance.now();
            const dtSec = Math.max(0.004, Math.min(0.05, (nowMs - d.lastTime) / 1000));
            const dx = e.clientX - d.lastX;
            const dy = e.clientY - d.lastY;
            d.lastX = e.clientX;
            d.lastY = e.clientY;
            d.lastTime = nowMs;

            if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 6) {
              d.moved = true;
              animRef.current = null; // hand control smoothly to user
              lookTargetRef.current = { yaw: poseRef.current.yaw, pitch: poseRef.current.pitch };
              setCartelVisible(false);
              setShowHint(false);
            }
            if (d.moved && lookTargetRef.current) {
              const sensitivity = e.pointerType === 'touch' ? 0.0046 : 0.0036;
              // Intuitive Matterport / Street View feel: dragging "pulls the room" under your finger
              const dYaw = dx * sensitivity;
              const dPitch = dy * sensitivity * 0.85;
              lookTargetRef.current.yaw += dYaw;
              lookTargetRef.current.pitch = clamp(
                lookTargetRef.current.pitch + dPitch,
                -0.48,
                0.56,
              );
              // Smooth instantaneous angular velocity for gentle coast inertia on release
              const vYaw = clamp(dYaw / dtSec, -4.2, 4.2);
              const vPitch = clamp(dPitch / dtSec, -2.2, 2.2);
              lookVelRef.current.yaw = lookVelRef.current.yaw * 0.55 + vYaw * 0.45;
              lookVelRef.current.pitch = lookVelRef.current.pitch * 0.55 + vPitch * 0.45;
              dirtyRef.current = true;
            }
            return;
          }

          // Gentle floor hover marker on desktop mouse move
          if (e.pointerType === 'mouse') {
            updateNdc(e.clientX, e.clientY);
            raycaster.setFromCamera(pointerNdc, handle.camera);
            const artHits = raycaster.intersectObjects(handle.pickables, false);
            if (artHits.length > 0) {
              dom.style.cursor = 'pointer';
              if (markerFadeRef.current !== 0) {
                markerFadeRef.current = 0;
                dirtyRef.current = true;
              }
              return;
            }
            if (handle.floorMesh) {
              const floorHits = raycaster.intersectObject(handle.floorMesh, false);
              if (floorHits.length > 0) {
                const pt = floorHits[0].point;
                if (isPointWalkable(pt.x, pt.z, manifest)) {
                  dom.style.cursor = 'pointer';
                  handle.floorMarker.position.set(pt.x, 0.015, pt.z);
                  markerFadeRef.current = 0.55;
                  dirtyRef.current = true;
                  return;
                }
              }
            }
            dom.style.cursor = 'grab';
            if (markerFadeRef.current !== 0) {
              markerFadeRef.current = 0;
              dirtyRef.current = true;
            }
          }
        };

        const onPointerUp = (e: PointerEvent) => {
          const d = dragRef.current;
          dragRef.current = null;
          if (!d || d.pointerId !== e.pointerId) return;
          if (d.moved) {
            // If finger paused right before lift, drop residual coast velocity
            if (performance.now() - d.lastTime > 90) {
              lookVelRef.current = { yaw: 0, pitch: 0 };
            }
            dirtyRef.current = true;
            return;
          }

          lookTargetRef.current = null;
          lookVelRef.current = { yaw: 0, pitch: 0 };

          // Treat as intentional click/tap
          updateNdc(e.clientX, e.clientY);
          raycaster.setFromCamera(pointerNdc, handle.camera);

          // 1) Artwork click -> focus squarely on it
          const artHits = raycaster.intersectObjects(handle.pickables, false);
          if (artHits.length > 0) {
            const workId = artHits[0].object.userData?.workId as string | undefined;
            const idx = handle.placed.findIndex((p) => p.work.id === workId);
            if (idx >= 0) {
              setShowHint(false);
              focusPlacedIndex(idx);
              return;
            }
          }

          // 2) Floor click/tap -> clear destination ring + glide smoothly keeping current gaze
          if (handle.floorMesh) {
            const floorHits = raycaster.intersectObject(handle.floorMesh, false);
            if (floorHits.length > 0) {
              const pt = floorHits[0].point;
              if (isPointWalkable(pt.x, pt.z, manifest)) {
                setShowHint(false);
                setCartelVisible(false);
                const [tx, tz] = resolveCollision(pt.x, pt.z, manifest);
                handle.floorMarker.position.set(tx, 0.016, tz);
                markerFadeRef.current = 0.85;
                lookTargetRef.current = null;
                lookVelRef.current = { yaw: 0, pitch: 0 };
                const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                animRef.current = {
                  from: { ...poseRef.current },
                  to: {
                    x: tx,
                    y: EYE_Y,
                    z: tz,
                    yaw: poseRef.current.yaw,
                    pitch: 0,
                  },
                  startMs: performance.now(),
                  durationMs: reducedMotion ? 160 : 900,
                  targetIndex: null,
                  revealCartel: false,
                };
                dirtyRef.current = true;
              }
            }
          }
        };

        dom.addEventListener('pointerdown', onPointerDown);
        dom.addEventListener('pointermove', onPointerMove);
        dom.addEventListener('pointerup', onPointerUp);
        dom.addEventListener('pointercancel', onPointerUp);

        const tick = (now: number) => {
          if (cancelled) return;
          if (pausedRef.current) {
            lastMs = now;
            rafId = requestAnimationFrame(tick);
            return;
          }
          const dt = Math.min(0.05, Math.max(0.001, (now - lastMs) / 1000));
          lastMs = now;

          let shouldRender = dirtyRef.current;

          // Smooth arc camera animation
          const anim = animRef.current;
          if (anim) {
            if (now >= anim.startMs) {
              const rawT = clamp((now - anim.startMs) / anim.durationMs, 0, 1);
              poseRef.current = anim.isArrival
                ? sampleArrivalTransition(anim.from, anim.to, rawT, manifest)
                : sampleArcTransition(anim.from, anim.to, rawT, manifest);
              shouldRender = true;
              if (rawT >= 1) {
                const reveal = anim.revealCartel;
                animRef.current = null;
                if (reveal) setCartelVisible(true);
                else markerFadeRef.current = 0; // fade destination ring after arriving
              }
            }
          } else {
            // Smooth damped free-look & gentle coast inertia on touch/mouse release
            const lt = lookTargetRef.current;
            if (lt) {
              const isDragging = Boolean(dragRef.current?.active && dragRef.current.moved);
              if (!isDragging) {
                lt.yaw += lookVelRef.current.yaw * dt;
                lt.pitch = clamp(lt.pitch + lookVelRef.current.pitch * dt, -0.48, 0.56);
                const decay = Math.exp(-7.5 * dt);
                lookVelRef.current.yaw *= decay;
                lookVelRef.current.pitch *= decay;
              }
              const k = 1 - Math.exp((isDragging ? -20 : -16) * dt);
              const dYaw = lt.yaw - poseRef.current.yaw;
              const dPitch = lt.pitch - poseRef.current.pitch;
              if (Math.abs(dYaw) > 0.0002 || Math.abs(dPitch) > 0.0002) {
                poseRef.current.yaw += dYaw * k;
                poseRef.current.pitch += dPitch * k;
                shouldRender = true;
              } else if (!isDragging) {
                const velMag = Math.hypot(lookVelRef.current.yaw, lookVelRef.current.pitch);
                if (velMag < 0.002) {
                  poseRef.current.yaw = lt.yaw;
                  poseRef.current.pitch = lt.pitch;
                  lookTargetRef.current = null;
                  lookVelRef.current = { yaw: 0, pitch: 0 };
                } else {
                  shouldRender = true;
                }
              }
            }

            // Free gentle keyboard walking (ZQSD / WASD)
            const keys = keysRef.current;
            let fwd = 0;
            let strafe = 0;
            if (keys.has('KeyW') || keys.has('KeyZ')) fwd += 1;
            if (keys.has('KeyS')) fwd -= 1;
            if (keys.has('KeyA') || keys.has('KeyQ')) strafe -= 1;
            if (keys.has('KeyD')) strafe += 1;

            if (fwd !== 0 || strafe !== 0) {
              setCartelVisible(false);
              setShowHint(false);
              const len = Math.hypot(fwd, strafe) || 1;
              fwd /= len;
              strafe /= len;
              const sinY = Math.sin(poseRef.current.yaw);
              const cosY = Math.cos(poseRef.current.yaw);
              const fx = -sinY;
              const fz = -cosY;
              const rx = cosY;
              const rz = -sinY;
              const nx = poseRef.current.x + (fx * fwd + rx * strafe) * WALK_SPEED * dt;
              const nz = poseRef.current.z + (fz * fwd + rz * strafe) * WALK_SPEED * dt;
              const [cx, cz] = resolveCollision(nx, nz, manifest);
              poseRef.current.x = cx;
              poseRef.current.z = cz;
              shouldRender = true;
            }
          }

          // Smooth floor marker opacity (snaps cleanly when settled so idle frames stay 0% GPU)
          const mMat = handle.floorMarker.material as THREE.MeshBasicMaterial;
          if (Math.abs(markerFadeRef.current - mMat.opacity) > 0.005) {
            mMat.opacity += (markerFadeRef.current - mMat.opacity) * Math.min(1, dt * 10);
            shouldRender = true;
          } else {
            mMat.opacity = markerFadeRef.current;
          }

          if (shouldRender) {
            // Apply camera pose (YXZ order prevents horizon roll)
            handle.camera.position.set(poseRef.current.x, poseRef.current.y, poseRef.current.z);
            handle.camera.rotation.order = 'YXZ';
            handle.camera.rotation.y = poseRef.current.yaw;
            handle.camera.rotation.x = poseRef.current.pitch;
            handle.camera.rotation.z = 0;

            handle.render();
            dirtyRef.current = false;
          }

          rafId = requestAnimationFrame(tick);
        };

        rafId = requestAnimationFrame(tick);

        // Return DOM cleanup
        return () => {
          dom.removeEventListener('pointerdown', onPointerDown);
          dom.removeEventListener('pointermove', onPointerMove);
          dom.removeEventListener('pointerup', onPointerUp);
          dom.removeEventListener('pointercancel', onPointerUp);
        };
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Erreur de chargement de la galerie 3D.');
        }
        return undefined;
      }
    };

    let cleanupDom: (() => void) | undefined;
    init().then((fn) => {
      cleanupDom = fn;
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      cleanupDom?.();
      handleRef.current?.dispose();
      handleRef.current = null;
    };
  }, [data.works, initialRoomId, initialWorkId, focusPlacedIndex, markDirty]);

  // Sync paused state (clear keys when covered by ArtworkModal, force clean frame on resume)
  useEffect(() => {
    pausedRef.current = paused;
    if (paused) {
      keysRef.current.clear();
    } else {
      markDirty();
    }
  }, [paused, markDirty]);

  // If the user swipes to another painting inside ArtworkModal, snap the hidden 3D camera directly to it
  useEffect(() => {
    if (!ready || !syncWorkId) return;
    const h = handleRef.current;
    if (!h) return;
    const idx = h.placed.findIndex((p) => p.work.id === syncWorkId);
    if (idx >= 0 && idx !== focusedIndexRef.current) {
      focusPlacedIndex(idx, true);
    }
  }, [syncWorkId, ready, focusPlacedIndex]);

  // Keyboard shortcuts: ArrowLeft/Right = Prev/Next work, ZQSD/WASD = walk, Escape = return
  useEffect(() => {
    if (paused) return;
    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current.add(e.code);
      if (
        e.code === 'KeyW' ||
        e.code === 'KeyZ' ||
        e.code === 'KeyS' ||
        e.code === 'KeyA' ||
        e.code === 'KeyQ' ||
        e.code === 'KeyD'
      ) {
        markDirty();
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        if (mobileRoomsOpen) setMobileRoomsOpen(false);
        else onClose();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepNext();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [paused, markDirty, mobileRoomsOpen, onClose, stepNext, stepPrev]);

  const currentWork = ringWorks[focusedIndex];
  const catalogIndex = currentWork
    ? Math.max(0, data.works.findIndex((w) => w.id === currentWork.id))
    : focusedIndex;
  const currentRoomId = currentWork?.room ?? data.rooms[0]?.id ?? '';
  const currentRoomName = currentWork ? getRoomName(data.rooms, currentWork.room) : '';
  const currentYear = currentWork ? formatYear(currentWork) : null;

  return (
    <div
      role="dialog"
      aria-modal={!paused}
      aria-hidden={paused || undefined}
      aria-label="Galerie virtuelle 3D — La Rotonde"
      className="fixed inset-0 z-50 overflow-hidden bg-bg text-ink"
    >
      {/* 3D WebGL Viewport */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full touch-none select-none" />

      {/* Loading Curtain */}
      {!ready && !loadError && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-bg px-6 text-center">
          <p className="text-[12px] uppercase tracking-[0.22em] text-muted">Galerie virtuelle</p>
          <h2 className="mt-3 font-serif text-[clamp(2.2rem,4.5vw,3.2rem)] leading-tight text-ink">
            {data.artist}
          </h2>
          <div className="mt-8 h-px w-52 bg-line">
            <div
              className="h-full bg-accent transition-all duration-300"
              style={{ width: `${Math.max(6, progress)}%` }}
            />
          </div>
          <p className="mt-3 text-[13px] text-muted tabular-nums">
            Préparation de la rotonde · {progress}&nbsp;%
          </p>
        </div>
      )}

      {/* Load Error State */}
      {loadError && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#FAF9F6] px-6 text-center">
          <div className="max-w-md border border-black/[0.1] bg-white p-8 shadow-[0_4px_20px_rgba(17,17,17,0.06)]">
            <h2 className="font-serif text-3xl text-ink">Galerie 3D indisponible</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">{loadError}</p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 min-h-[44px] cursor-pointer bg-ink px-6 text-[14px] font-medium text-bg transition-colors hover:bg-accent"
            >
              Retour au catalogue
            </button>
          </div>
        </div>
      )}

      {/* HUD Zone 1: Minimal top-left return button */}
      {ready && (
        <div className="pointer-events-none fixed left-0 top-0 z-20 p-4 sm:p-6">
          <button
            type="button"
            onClick={onClose}
            className="pointer-events-auto inline-flex min-h-[42px] cursor-pointer items-center gap-2 border border-black/[0.1] bg-[#FAF9F6]/90 px-4 text-[13.5px] font-medium text-ink shadow-[0_2px_10px_rgba(17,17,17,0.05)] backdrop-blur-md transition-colors hover:border-ink hover:bg-white"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.7} />
            <span>Catalogue</span>
          </button>
        </div>
      )}

      {/* One-time gentle welcome hint (explicitly dismissible) */}
      {ready && showHint && (
        <div className="pointer-events-none fixed left-1/2 top-[68px] z-20 w-[calc(100%-32px)] max-w-xl -translate-x-1/2 text-center sm:top-6">
          <div className="pointer-events-auto inline-flex items-center gap-2 border border-black/[0.1] bg-[#FAF9F6]/94 py-1.5 pl-4 pr-1.5 text-[13px] text-ink shadow-[0_4px_16px_rgba(17,17,17,0.06)] backdrop-blur-md">
            <span>
              {isTouch
                ? 'Glissez pour regarder · Touchez le parquet pour marcher'
                : 'Glissez pour regarder · Cliquez au sol pour marcher · Flèches pour parcourir'}
            </span>
            <button
              type="button"
              onClick={dismissHint}
              aria-label="Fermer l’indication"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center text-muted transition-colors hover:bg-black/[0.05] hover:text-ink"
            >
              <X className="h-4 w-4" strokeWidth={1.7} />
            </button>
          </div>
        </div>
      )}

      {/* Contextual Museum Cartel (compact floating card, sharp architectural corners) */}
      {ready && cartelVisible && currentWork && (
        <aside
          aria-live="polite"
          className={`fixed bottom-[calc(82px+env(safe-area-inset-bottom))] left-4 right-4 z-20 mx-auto max-w-[380px] border border-black/[0.1] bg-[#FAF9F6]/94 p-4 shadow-[0_8px_24px_rgba(17,17,17,0.07)] backdrop-blur-md sm:p-5 md:bottom-[82px] md:left-auto md:right-6 md:mx-0 md:w-[300px] xl:bottom-5 xl:right-6 ${
            mobileRoomsOpen ? 'hidden md:block' : ''
          }`}
        >
          <button
            type="button"
            onClick={() => setCartelVisible(false)}
            aria-label="Masquer le cartel"
            className="absolute right-2.5 top-2.5 inline-flex h-8 w-8 cursor-pointer items-center justify-center text-muted transition-colors hover:bg-black/[0.05] hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.7} />
          </button>

          <p className="pr-8 text-[11px] font-medium uppercase tracking-[0.16em] text-muted">
            {currentRoomName}
            <span className="mx-1.5 text-black/20">·</span>
            <span className="font-normal tracking-[0.06em] text-muted/80 tabular-nums">
              {catalogIndex + 1} / {data.works.length}
            </span>
          </p>
          <h3 className="mt-1 pr-6 font-serif text-[22px] font-medium leading-[1.15] tracking-[-0.02em] text-ink">
            {currentWork.title}
            {currentYear ? <span className="font-normal text-muted">, {currentYear}</span> : null}
          </h3>
          <p className="mt-1 text-[13.5px] text-muted">
            {currentWork.medium}
            {currentWork.dimensions ? ` · ${currentWork.dimensions}` : ''}
          </p>

          <button
            type="button"
            onClick={() => onSelectWork(currentWork)}
            className="mt-4 inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center bg-ink px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-accent"
          >
            Voir en grand
          </button>
        </aside>
      )}

      {/* Mobile Series Picker Popover */}
      {ready && mobileRoomsOpen && (
        <div
          role="menu"
          aria-label="Choisir une série"
          className="fixed bottom-[calc(82px+env(safe-area-inset-bottom))] left-4 right-4 z-30 mx-auto max-w-[380px] overflow-hidden border border-black/[0.1] bg-[#FAF9F6]/96 p-1.5 shadow-[0_12px_32px_rgba(17,17,17,0.12)] backdrop-blur-md md:hidden"
        >
          <div className="space-y-0.5">
            {data.rooms.map((room) => {
              const active = room.id === currentRoomId;
              return (
                <button
                  key={room.id}
                  type="button"
                  role="menuitem"
                  onClick={() => jumpToRoom(room.id)}
                  className={`flex min-h-[46px] w-full cursor-pointer items-center justify-between px-3.5 text-left text-[14.5px] transition-colors ${
                    active
                      ? 'bg-white font-medium text-ink ring-1 ring-black/[0.08]'
                      : 'text-ink/85 hover:bg-white/60'
                  }`}
                >
                  <span>{room.name}</span>
                  {active && <span className="text-[12px] font-medium text-accent">Actuelle</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* HUD Zone 2 — Desktop: Centered floating architectural dock */}
      {ready && (
        <nav
          aria-label="Navigation dans la galerie 3D"
          className="fixed bottom-5 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-1 border border-black/[0.1] bg-[#FAF9F6]/90 p-1 shadow-[0_4px_20px_rgba(17,17,17,0.07)] backdrop-blur-md md:flex"
        >
          <button
            type="button"
            onClick={stepPrev}
            aria-label="Œuvre précédente (à gauche)"
            className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center text-ink transition-colors hover:bg-black/[0.05]"
          >
            <ChevronLeft className="h-[18px] w-[18px]" strokeWidth={1.7} />
          </button>

          <div className="flex items-center gap-0.5">
            {data.rooms.map((room) => {
              const active = room.id === currentRoomId;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => jumpToRoom(room.id)}
                  className={`min-h-[40px] cursor-pointer whitespace-nowrap px-4 text-[13.5px] transition-all ${
                    active
                      ? 'bg-white font-medium text-ink ring-1 ring-black/[0.08]'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {room.name}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={stepNext}
            aria-label="Œuvre suivante (à droite)"
            className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center text-ink transition-colors hover:bg-black/[0.05]"
          >
            <ChevronRight className="h-[18px] w-[18px]" strokeWidth={1.7} />
          </button>
        </nav>
      )}

      {/* HUD Zone 2 — Mobile: Compact floating architectural bar */}
      {ready && (
        <nav
          aria-label="Navigation dans la galerie 3D"
          className="fixed bottom-[max(14px,env(safe-area-inset-bottom))] left-4 right-4 z-20 mx-auto flex max-w-[380px] items-center justify-between gap-1 border border-black/[0.1] bg-[#FAF9F6]/94 p-1 shadow-[0_4px_20px_rgba(17,17,17,0.08)] backdrop-blur-md md:hidden"
        >
          <button
            type="button"
            onClick={stepPrev}
            aria-label="Œuvre précédente (à gauche)"
            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center text-ink transition-colors hover:bg-black/[0.05]"
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={1.7} />
          </button>

          <button
            type="button"
            onClick={() => setMobileRoomsOpen((v) => !v)}
            aria-expanded={mobileRoomsOpen}
            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 px-3 text-[14px] font-medium text-ink transition-colors hover:bg-white/70"
          >
            <span className="truncate">{currentRoomName}</span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-muted transition-transform ${
                mobileRoomsOpen ? 'rotate-180' : ''
              }`}
              strokeWidth={1.7}
            />
          </button>

          <button
            type="button"
            onClick={stepNext}
            aria-label="Œuvre suivante (à droite)"
            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center text-ink transition-colors hover:bg-black/[0.05]"
          >
            <ChevronRight className="h-5 w-5" strokeWidth={1.7} />
          </button>
        </nav>
      )}
    </div>
  );
}
