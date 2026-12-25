import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type WheelEvent,
} from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  RotateCcw,
  Share2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { RoomMeta, Work } from '../types';
import {
  cleanText,
  formatAvailability,
  formatWorkIndex,
  formatYear,
  getBestTextureUrl,
  getFallbackSrc,
  getMediumCategory,
  getRoomName,
} from '../lib/data';

interface ArtworkModalProps {
  work: Work;
  works: Work[];
  rooms: RoomMeta[];
  contactEmail: string | null;
  fromGallery?: boolean;
  onClose: () => void;
  onNavigate: (work: Work) => void;
  onOpenInGallery: (work: Work) => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.5;
const SETTLE_MS = 300;
const SNAP_BACK_MS = 260;

// Module-level cache of URLs that have already finished loading/decoding
const loadedModalUrls = new Set<string>();
const pendingPreloads = new Set<string>();

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function getModalImageSrc(work: Work, useFallback = false): string {
  return useFallback ? getFallbackSrc(work) : getBestTextureUrl(work, 2000);
}

function preloadWorkImage(work: Work): void {
  const url = getModalImageSrc(work, false);
  if (!url || loadedModalUrls.has(url) || pendingPreloads.has(url)) return;
  pendingPreloads.add(url);
  const img = new Image();
  img.src = url;
  const finish = () => {
    pendingPreloads.delete(url);
    loadedModalUrls.add(url);
  };
  if (typeof img.decode === 'function') {
    img.decode().then(finish).catch(() => {
      if (img.complete && img.naturalWidth > 0) finish();
      else pendingPreloads.delete(url);
    });
  } else {
    img.onload = finish;
    img.onerror = () => {
      pendingPreloads.delete(url);
    };
  }
}

interface ArtworkSlideProps {
  work: Work;
  slot: 'prev' | 'curr' | 'next';
  zoom: number;
  pan: { x: number; y: number };
  isDragging: boolean;
}

function ArtworkSlide({ work, slot, zoom, pan, isDragging }: ArtworkSlideProps) {
  const isActive = slot === 'curr';
  const [useFallback, setUseFallback] = useState(false);
  const src = getModalImageSrc(work, useFallback);
  const [loaded, setLoaded] = useState(() => loadedModalUrls.has(src));
  const imgRef = useRef<HTMLImageElement | null>(null);
  const isOil = getMediumCategory(work.medium) === 'huile';

  useEffect(() => {
    setUseFallback(false);
  }, [work.id]);

  useLayoutEffect(() => {
    if (loadedModalUrls.has(src)) {
      setLoaded(true);
      return;
    }
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      loadedModalUrls.add(src);
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  const handleLoad = () => {
    loadedModalUrls.add(src);
    setLoaded(true);
  };

  const handleError = () => {
    if (!useFallback) setUseFallback(true);
  };

  const slotPositionClass =
    slot === 'prev'
      ? 'absolute inset-0 -translate-x-full flex items-center justify-center px-4 pb-[92px] pt-[72px] sm:px-20 sm:pb-[88px] sm:pt-[76px]'
      : slot === 'next'
        ? 'absolute inset-0 translate-x-full flex items-center justify-center px-4 pb-[92px] pt-[72px] sm:px-20 sm:pb-[88px] sm:pt-[76px]'
        : 'relative flex h-full w-full items-center justify-center px-4 pb-[92px] pt-[72px] sm:px-20 sm:pb-[88px] sm:pt-[76px]';

  const ratio = work.ratio > 0 ? work.ratio : 1;

  return (
    <div
      data-carousel-slot={slot}
      aria-hidden={!isActive}
      className={slotPositionClass}
    >
      <div
        className="relative flex max-h-full max-w-full items-center justify-center"
        style={
          isActive && (zoom !== 1 || pan.x !== 0 || pan.y !== 0)
            ? {
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                transition: isDragging
                  ? 'none'
                  : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
              }
            : undefined
        }
      >
        <div className="overflow-hidden bg-white shadow-[0_18px_48px_-14px_rgba(17,17,17,0.24),0_4px_14px_-4px_rgba(17,17,17,0.12)]">
          <div
            className="relative w-[min(90vw,calc(68vh*var(--art-ratio)))] overflow-hidden bg-[#EFEDE8] sm:w-[min(78vw,calc(74vh*var(--art-ratio)))]"
            style={{
              aspectRatio: String(ratio),
              ['--art-ratio' as string]: String(ratio),
            }}
          >
            {work.lqip && !loaded && (
              <img
                src={work.lqip}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover blur-md"
              />
            )}
            <img
              ref={imgRef}
              src={src}
              alt={`${work.title} — ${work.medium}${work.dimensions ? `, ${work.dimensions}` : ''}`}
              draggable={false}
              onLoad={handleLoad}
              onError={handleError}
              className={`relative block h-full w-full object-cover text-transparent ${
                isOil ? 'scale-[1.03]' : ''
              } ${loaded ? 'opacity-100' : 'opacity-0 transition-opacity duration-200'}`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ArtworkModal({
  work,
  works,
  rooms,
  contactEmail,
  fromGallery = false,
  onClose,
  onNavigate,
  onOpenInGallery,
}: ArtworkModalProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [swipeOffsetX, setSwipeOffsetX] = useState(0);
  const [settlingDir, setSettlingDir] = useState<-1 | 0 | 1>(0);
  const [skipTrackTransition, setSkipTrackTransition] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const swipeRef = useRef<{
    startX: number;
    startY: number;
    startTime: number;
    pointerId: number;
    axis: 'none' | 'x' | 'y';
  } | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ dist: number; startZoom: number } | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const raf2Ref = useRef<number | null>(null);

  const currentIndex = works.findIndex((w) => w.id === work.id);
  const prevWork = works.length > 1 ? works[(currentIndex - 1 + works.length) % works.length] : null;
  const nextWork = works.length > 1 ? works[(currentIndex + 1) % works.length] : null;

  const roomName = getRoomName(rooms, work.room);
  const year = formatYear(work);
  const availability = formatAvailability(work);
  const description = cleanText(work.description);
  const isZoomed = zoom > 1.05;
  const isTransformed = zoom > MIN_ZOOM || pan.x !== 0 || pan.y !== 0;

  // Preload current work and neighbors (±1, ±2) so swipes are instant
  useEffect(() => {
    preloadWorkImage(work);
    if (works.length <= 1 || currentIndex < 0) return;
    const offsets = works.length > 3 ? [-2, -1, 1, 2] : [-1, 1];
    for (const offset of offsets) {
      const idx = (currentIndex + offset + works.length) % works.length;
      const neighbor = works[idx];
      if (neighbor) preloadWorkImage(neighbor);
    }
  }, [work, works, currentIndex]);

  // Clean up pending settle timers and animation frames on unmount
  useEffect(() => {
    return () => {
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (raf2Ref.current !== null) window.cancelAnimationFrame(raf2Ref.current);
    };
  }, []);

  const handleShare = useCallback(async () => {
    const shareUrl = new URL(window.location.href);
    shareUrl.searchParams.set('oeuvre', work.id);
    const urlStr = shareUrl.toString();

    const isCoarse = window.matchMedia('(pointer: coarse)').matches;
    if (isCoarse && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${work.title} — Eric Houvenagel`,
          url: urlStr,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(urlStr);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      const input = document.createElement('input');
      input.value = urlStr;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  }, [work.id, work.title]);

  const navigateWithDir = useCallback(
    (target: Work, dir: -1 | 1) => {
      if (settlingDir !== 0) return;

      // If zoomed in, reset zoom immediately and switch cleanly
      if (zoom > 1.05) {
        setZoom(1);
        setPan({ x: 0, y: 0 });
        setSwipeOffsetX(0);
        onNavigate(target);
        return;
      }

      setSettlingDir(dir);
      setIsDragging(false);

      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = window.setTimeout(() => {
        settleTimerRef.current = null;
        setSkipTrackTransition(true);
        setSettlingDir(0);
        setSwipeOffsetX(0);
        onNavigate(target);

        if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
        if (raf2Ref.current !== null) window.cancelAnimationFrame(raf2Ref.current);
        rafRef.current = window.requestAnimationFrame(() => {
          raf2Ref.current = window.requestAnimationFrame(() => {
            setSkipTrackTransition(false);
          });
        });
      }, SETTLE_MS + 10);
    },
    [settlingDir, zoom, onNavigate],
  );

  const clampPan = useCallback((x: number, y: number, z: number) => {
    if (z <= 1) return { x: 0, y: 0 };
    const stage = stageRef.current;
    if (!stage) return { x, y };
    const maxX = (z - 1) * stage.clientWidth * 0.52;
    const maxY = (z - 1) * stage.clientHeight * 0.52;
    return {
      x: clamp(x, -maxX, maxX),
      y: clamp(y, -maxY, maxY),
    };
  }, []);

  const applyZoom = useCallback(
    (nextZoom: number) => {
      const z = clamp(Number(nextZoom.toFixed(2)), MIN_ZOOM, MAX_ZOOM);
      setZoom(z);
      setPan((p) => clampPan(p.x, p.y, z));
      if (z <= 1.05) setSwipeOffsetX(0);
    },
    [clampPan],
  );

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSwipeOffsetX(0);
  }, []);

  // Reset zoom/pan, swipe offset, and close info popover when changing artwork
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSwipeOffsetX(0);
    setInfoOpen(false);
    setCopied(false);
  }, [work.id]);

  // Lock background scroll (html + body prevents double scrollbar on mobile) and focus return button
  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    closeBtnRef.current?.focus();
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, []);

  // Keyboard navigation (Escape, ArrowLeft/Right, +, -, 0)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (infoOpen) {
          setInfoOpen(false);
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowLeft' && prevWork) {
        e.preventDefault();
        navigateWithDir(prevWork, -1);
      } else if (e.key === 'ArrowRight' && nextWork) {
        e.preventDefault();
        navigateWithDir(nextWork, 1);
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        applyZoom(zoom + ZOOM_STEP);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        applyZoom(zoom - ZOOM_STEP);
      } else if (e.key === '0') {
        e.preventDefault();
        resetView();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [infoOpen, onClose, navigateWithDir, prevWork, nextWork, applyZoom, resetView, zoom]);

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (settlingDir !== 0) return;
    const delta = e.deltaY < 0 ? 0.35 : -0.35;
    applyZoom(zoom + delta);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (settlingDir !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchRef.current = { dist, startZoom: zoom };
      dragRef.current = null;
      swipeRef.current = null;
      setSwipeOffsetX(0);
      setIsDragging(false);
    } else if (pointersRef.current.size === 1) {
      if (zoom > 1.05) {
        dragRef.current = {
          startX: e.clientX,
          startY: e.clientY,
          origX: pan.x,
          origY: pan.y,
        };
        swipeRef.current = null;
        setIsDragging(true);
      } else if (works.length > 1) {
        swipeRef.current = {
          startX: e.clientX,
          startY: e.clientY,
          startTime: performance.now(),
          pointerId: e.pointerId,
          axis: 'none',
        };
        dragRef.current = null;
        setIsDragging(true);
      }
    }
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && pinchRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (pinchRef.current.dist > 10) {
        applyZoom(pinchRef.current.startZoom * (dist / pinchRef.current.dist));
      }
      return;
    }

    if (dragRef.current && zoom > 1.05) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      setPan(clampPan(dragRef.current.origX + dx, dragRef.current.origY + dy, zoom));
      return;
    }

    const sw = swipeRef.current;
    if (sw && sw.pointerId === e.pointerId && zoom <= 1.05 && settlingDir === 0) {
      const dx = e.clientX - sw.startX;
      const dy = e.clientY - sw.startY;
      if (sw.axis === 'none') {
        if (Math.hypot(dx, dy) > 8) {
          sw.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
        } else {
          return;
        }
      }
      if (sw.axis === 'x') {
        const stageW = stageRef.current?.clientWidth || window.innerWidth || 1;
        setSwipeOffsetX(clamp(dx, -stageW, stageW));
      }
    }
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const sw = swipeRef.current;
    let triggered = false;

    if (sw && sw.pointerId === e.pointerId && zoom <= 1.05 && !pinchRef.current && sw.axis === 'x') {
      const dx = e.clientX - sw.startX;
      const dt = Math.max(1, performance.now() - sw.startTime);
      const velocity = Math.abs(dx) / dt; // px / ms
      const stageW = stageRef.current?.clientWidth || window.innerWidth || 1;
      const distanceThreshold = Math.min(80, stageW * 0.18);
      const shouldAdvance =
        Math.abs(dx) > distanceThreshold || (Math.abs(dx) > 30 && velocity > 0.35);

      if (shouldAdvance) {
        if (dx < 0 && nextWork) {
          triggered = true;
          navigateWithDir(nextWork, 1);
        } else if (dx > 0 && prevWork) {
          triggered = true;
          navigateWithDir(prevWork, -1);
        }
      }
      swipeRef.current = null;
      if (!triggered) {
        setSwipeOffsetX(0);
      }
    } else if (sw && sw.pointerId === e.pointerId) {
      swipeRef.current = null;
      setSwipeOffsetX(0);
    }

    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
    if (pointersRef.current.size === 0) {
      dragRef.current = null;
      swipeRef.current = null;
      if (!triggered) setSwipeOffsetX(0);
      setIsDragging(false);
    }
  };

  const handleDoubleClick = () => {
    if (settlingDir !== 0) return;
    if (isZoomed) resetView();
    else applyZoom(2.25);
  };

  const handleMobileZoomToggle = () => {
    if (settlingDir !== 0) return;
    if (isZoomed) resetView();
    else applyZoom(2.25);
  };

  const specSummary = [work.medium, work.dimensions].filter(Boolean).join(' · ');
  const showNeighbors = !isZoomed && works.length > 1 && prevWork && nextWork;
  const distinctKeys = prevWork && nextWork && prevWork.id !== nextWork.id;
  const trackTransform =
    settlingDir === 1
      ? 'translate3d(-100%, 0, 0)'
      : settlingDir === -1
        ? 'translate3d(100%, 0, 0)'
        : `translate3d(${swipeOffsetX}px, 0, 0)`;
  const trackTransition =
    isDragging || skipTrackTransition
      ? 'none'
      : settlingDir !== 0
        ? `transform ${SETTLE_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
        : `transform ${SNAP_BACK_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Voir en grand : ${work.title}`}
      className="fixed inset-0 z-[60] overflow-hidden bg-[#F6F5F1] text-ink"
    >
      {/* Full-bleed HD artwork carousel stage (prev | curr | next) */}
      <div
        ref={stageRef}
        data-allow-pinch="true"
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        className={`absolute inset-0 touch-none select-none overflow-hidden ${
          isZoomed ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
        }`}
      >
        <div
          className="relative h-full w-full will-change-transform"
          style={{
            transform: trackTransform,
            transition: trackTransition,
          }}
        >
          {showNeighbors && (
            <ArtworkSlide
              key={distinctKeys ? prevWork.id : `prev-${prevWork.id}`}
              work={prevWork}
              slot="prev"
              zoom={1}
              pan={{ x: 0, y: 0 }}
              isDragging={false}
            />
          )}
          <ArtworkSlide
            key={distinctKeys ? work.id : `curr-${work.id}`}
            work={work}
            slot="curr"
            zoom={zoom}
            pan={pan}
            isDragging={isDragging}
          />
          {showNeighbors && (
            <ArtworkSlide
              key={distinctKeys ? nextWork.id : `next-${nextWork.id}`}
              work={nextWork}
              slot="next"
              zoom={1}
              pan={{ x: 0, y: 0 }}
              isDragging={false}
            />
          )}
        </div>
      </div>

      {/* Top floating architectural controls */}
      <div className="pointer-events-none fixed left-0 right-0 top-0 z-20 flex items-center justify-between p-4 sm:p-6">
        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          className="pointer-events-auto inline-flex min-h-[42px] cursor-pointer items-center gap-2 border border-black/[0.1] bg-[#FAF9F6]/92 px-4 text-[13.5px] font-medium text-ink shadow-[0_2px_10px_rgba(17,17,17,0.05)] backdrop-blur-md transition-colors hover:border-ink hover:bg-white"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.7} />
          <span>{fromGallery ? 'Galerie 3D' : 'Catalogue'}</span>
        </button>

        <div className="pointer-events-auto flex items-center gap-2">
          {currentIndex >= 0 && (
            <span
              className="inline-flex min-h-[42px] items-center border border-black/[0.1] bg-[#FAF9F6]/92 px-3.5 text-[13px] font-medium text-ink shadow-[0_2px_10px_rgba(17,17,17,0.05)] backdrop-blur-md tabular-nums"
              aria-label={`Œuvre ${currentIndex + 1} sur ${works.length}`}
            >
              {formatWorkIndex(currentIndex, works.length)}
            </span>
          )}

          <button
            type="button"
            onClick={handleShare}
            aria-label={copied ? 'Lien copié' : 'Copier le lien de l’œuvre'}
            title={copied ? 'Lien copié' : 'Copier le lien de l’œuvre'}
            className="hidden h-[42px] w-[42px] cursor-pointer items-center justify-center border border-black/[0.1] bg-[#FAF9F6]/92 text-ink shadow-[0_2px_10px_rgba(17,17,17,0.05)] backdrop-blur-md transition-colors hover:border-ink hover:bg-white sm:inline-flex"
          >
            {copied ? (
              <Check className="h-4 w-4 text-[#15803D]" strokeWidth={2} />
            ) : (
              <Share2 className="h-4 w-4 text-muted" strokeWidth={1.7} />
            )}
          </button>

          <button
            type="button"
            onClick={() => setInfoOpen((v) => !v)}
            aria-expanded={infoOpen}
            aria-label={infoOpen ? 'Fermer les informations' : 'Afficher les informations'}
            className={`inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 border px-3.5 text-[13.5px] font-medium shadow-[0_2px_10px_rgba(17,17,17,0.05)] backdrop-blur-md transition-all ${
              infoOpen
                ? 'border-ink bg-white text-ink'
                : 'border-black/[0.1] bg-[#FAF9F6]/92 text-ink hover:border-ink hover:bg-white'
            }`}
          >
            {infoOpen ? (
              <X className="h-4 w-4" strokeWidth={1.7} />
            ) : (
              <Info className="h-4 w-4 text-muted" strokeWidth={1.7} />
            )}
            <span>Infos</span>
          </button>
        </div>
      </div>

      {/* Desktop quiet square side arrows */}
      {prevWork && (
        <button
          type="button"
          onClick={() => navigateWithDir(prevWork, -1)}
          aria-label={`Œuvre précédente : ${prevWork.title}`}
          className="fixed left-6 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center border border-black/[0.1] bg-[#FAF9F6]/90 text-ink shadow-[0_2px_10px_rgba(17,17,17,0.05)] backdrop-blur-md transition-colors hover:border-ink hover:bg-white sm:inline-flex"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={1.6} />
        </button>
      )}
      {nextWork && (
        <button
          type="button"
          onClick={() => navigateWithDir(nextWork, 1)}
          aria-label={`Œuvre suivante : ${nextWork.title}`}
          className="fixed right-6 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center border border-black/[0.1] bg-[#FAF9F6]/90 text-ink shadow-[0_2px_10px_rgba(17,17,17,0.05)] backdrop-blur-md transition-colors hover:border-ink hover:bg-white sm:inline-flex"
        >
          <ChevronRight className="h-5 w-5" strokeWidth={1.6} />
        </button>
      )}

      {/* Click-outside backdrop when Infos popover is open */}
      {infoOpen && (
        <div
          aria-hidden="true"
          onClick={() => setInfoOpen(false)}
          className="fixed inset-0 z-20"
        />
      )}

      {/* Floating Infos popover card */}
      {infoOpen && (
        <aside
          aria-label="Informations sur l’œuvre"
          className="fixed right-4 top-[68px] z-30 max-h-[calc(100vh-160px)] w-[calc(100vw-32px)] max-w-[340px] overflow-y-auto border border-black/[0.1] bg-[#FAF9F6]/96 p-5 shadow-[0_12px_32px_rgba(17,17,17,0.1)] backdrop-blur-md sm:right-6 sm:top-[76px]"
        >
          <button
            type="button"
            onClick={() => setInfoOpen(false)}
            aria-label="Fermer les informations"
            className="absolute right-3 top-3 inline-flex h-8 w-8 cursor-pointer items-center justify-center text-muted transition-colors hover:bg-black/[0.05] hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.7} />
          </button>

          <p className="pr-8 text-[11px] font-medium uppercase tracking-[0.16em] text-muted">
            {roomName}
          </p>
          <h2 className="mt-1 pr-6 font-serif text-[23px] font-medium leading-[1.15] tracking-[-0.02em] text-ink">
            {work.title}
            {year ? <span className="font-normal text-muted">, {year}</span> : null}
          </h2>

          <dl className="mt-4 space-y-2 border-y border-black/[0.08] py-3.5 text-[13.5px]">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Technique</dt>
              <dd className="text-right font-medium text-ink">{work.medium}</dd>
            </div>
            {work.dimensions && (
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Format</dt>
                <dd className="text-right font-medium text-ink tabular-nums">{work.dimensions}</dd>
              </div>
            )}
            {year && (
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Année</dt>
                <dd className="text-right font-medium text-ink tabular-nums">{year}</dd>
              </div>
            )}
            {availability && (
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Statut</dt>
                <dd className="text-right font-medium text-ink">{availability}</dd>
              </div>
            )}
          </dl>

          {description && (
            <p className="mt-4 text-[14px] leading-[1.65] text-ink/85">{description}</p>
          )}

          <div className="mt-4 flex flex-col gap-2">
            {!fromGallery && (
              <button
                type="button"
                onClick={() => onOpenInGallery(work)}
                className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center bg-ink px-5 text-[13.5px] font-medium text-white transition-colors hover:bg-accent"
              >
                Voir dans la galerie 3D
              </button>
            )}
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 border border-black/[0.12] bg-white px-5 text-[13.5px] font-medium text-ink transition-colors hover:border-ink"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-[#15803D]" strokeWidth={2} />
                  <span className="text-[#15803D]">Lien copié</span>
                </>
              ) : (
                <>
                  <Share2 className="h-4 w-4 text-muted" strokeWidth={1.7} />
                  <span>Partager ce tableau</span>
                </>
              )}
            </button>
            {contactEmail && (
              <a
                href={`mailto:${contactEmail}?subject=${encodeURIComponent(`Demande d'information — ${work.title}`)}`}
                className="inline-flex min-h-[42px] w-full items-center justify-center border border-black/[0.12] bg-white px-5 text-[13.5px] font-medium text-ink transition-colors hover:border-ink"
              >
                Demander des informations
              </a>
            )}
          </div>
        </aside>
      )}

      {/* Desktop: Unified bottom floating bar with magnifying glass zoom icons */}
      <div className="fixed bottom-5 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-4 border border-black/[0.1] bg-[#FAF9F6]/94 py-1.5 pl-5 pr-2 shadow-[0_4px_20px_rgba(17,17,17,0.07)] backdrop-blur-md sm:flex">
        <button
          type="button"
          onClick={() => setInfoOpen((v) => !v)}
          className="flex cursor-pointer items-baseline gap-2.5 whitespace-nowrap text-left transition-opacity hover:opacity-80"
          aria-label="Afficher les détails de l’œuvre"
        >
          <span className="text-[14px] font-medium text-ink">
            {work.title}
            {year ? <span className="font-normal text-muted">, {year}</span> : null}
          </span>
          {specSummary && (
            <span className="text-[13.5px] text-muted">{specSummary}</span>
          )}
        </button>

        <span aria-hidden="true" className="h-5 w-px bg-black/10" />

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => applyZoom(zoom - ZOOM_STEP)}
            disabled={zoom <= MIN_ZOOM}
            aria-label="Dézoomer"
            title="Dézoomer"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center text-ink transition-colors hover:bg-black/[0.05] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ZoomOut className="h-[17px] w-[17px]" strokeWidth={1.7} />
          </button>

          <span
            aria-live="polite"
            className="min-w-[50px] text-center text-[13px] font-medium text-ink tabular-nums"
          >
            {Math.round(zoom * 100)}&nbsp;%
          </span>

          <button
            type="button"
            onClick={() => applyZoom(zoom + ZOOM_STEP)}
            disabled={zoom >= MAX_ZOOM}
            aria-label="Zoomer en haute définition"
            title="Zoomer"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center text-ink transition-colors hover:bg-black/[0.05] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ZoomIn className="h-[17px] w-[17px]" strokeWidth={1.7} />
          </button>

          {isTransformed && (
            <button
              type="button"
              onClick={resetView}
              aria-label="Réinitialiser le zoom"
              title="Réinitialiser le zoom"
              className="ml-0.5 inline-flex h-9 w-9 cursor-pointer items-center justify-center text-ink transition-colors hover:bg-black/[0.05]"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.7} />
            </button>
          )}
        </div>
      </div>

      {/* Mobile: Single compact floating architectural bar */}
      <div className="fixed bottom-[max(14px,env(safe-area-inset-bottom))] left-3 right-3 z-20 mx-auto flex max-w-[400px] items-center justify-between gap-1.5 border border-black/[0.1] bg-[#FAF9F6]/95 px-1.5 py-1.5 shadow-[0_4px_20px_rgba(17,17,17,0.08)] backdrop-blur-md sm:hidden">
        {prevWork ? (
          <button
            type="button"
            onClick={() => navigateWithDir(prevWork, -1)}
            aria-label={`Œuvre précédente : ${prevWork.title}`}
            className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center text-ink transition-colors hover:bg-black/[0.05]"
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={1.7} />
          </button>
        ) : (
          <span className="h-10 w-10 shrink-0" />
        )}

        <button
          type="button"
          onClick={() => setInfoOpen((v) => !v)}
          className="min-w-0 flex-1 cursor-pointer px-1 text-center"
          aria-label="Afficher les détails de l’œuvre"
        >
          <p className="truncate text-[14.5px] font-medium leading-tight text-ink">
            {work.title}
            {year ? <span className="font-normal text-muted">, {year}</span> : null}
          </p>
          {specSummary && (
            <p className="mt-0.5 truncate text-[12px] text-muted">{specSummary}</p>
          )}
        </button>

        <button
          type="button"
          onClick={handleMobileZoomToggle}
          aria-label={isZoomed ? 'Revenir à 100 %' : 'Zoomer sur le tableau'}
          title={isZoomed ? 'Revenir à 100 %' : 'Zoomer'}
          className={`inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1 transition-colors ${
            isZoomed
              ? 'bg-black/[0.07] px-2.5 text-[12px] font-medium text-ink tabular-nums'
              : 'w-9 bg-black/[0.04] text-ink hover:bg-black/[0.08]'
          }`}
        >
          {isZoomed ? (
            <>
              <ZoomOut className="h-[16px] w-[16px]" strokeWidth={1.8} />
              <span>{Math.round(zoom * 100)}%</span>
            </>
          ) : (
            <ZoomIn className="h-[17px] w-[17px]" strokeWidth={1.8} />
          )}
        </button>

        {nextWork ? (
          <button
            type="button"
            onClick={() => navigateWithDir(nextWork, 1)}
            aria-label={`Œuvre suivante : ${nextWork.title}`}
            className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center text-ink transition-colors hover:bg-black/[0.05]"
          >
            <ChevronRight className="h-5 w-5" strokeWidth={1.7} />
          </button>
        ) : (
          <span className="h-10 w-10 shrink-0" />
        )}
      </div>
    </div>
  );
}
