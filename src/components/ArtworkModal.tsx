import { useCallback, useEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
} from 'lucide-react';
import type { RoomMeta, Work } from '../types';
import {
  cleanText,
  formatAvailability,
  formatWorkIndex,
  formatYear,
  getFallbackSrc,
  getMediumCategory,
  getRoomName,
  withBase,
} from '../lib/data';

interface ArtworkModalProps {
  work: Work;
  works: Work[];
  rooms: RoomMeta[];
  contactEmail: string | null;
  onClose: () => void;
  onNavigate: (work: Work) => void;
  onOpenInGallery: (work: Work) => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.5;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function ArtworkModal({
  work,
  works,
  rooms,
  contactEmail,
  onClose,
  onNavigate,
  onOpenInGallery,
}: ArtworkModalProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [contemplationOnly, setContemplationOnly] = useState(false);
  const [mobileDetailsOpen, setMobileDetailsOpen] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [useFallback, setUseFallback] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ dist: number; startZoom: number } | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const currentIndex = works.findIndex((w) => w.id === work.id);
  const prevWork = works.length > 1 ? works[(currentIndex - 1 + works.length) % works.length] : null;
  const nextWork = works.length > 1 ? works[(currentIndex + 1) % works.length] : null;

  const roomName = getRoomName(rooms, work.room);
  const roomIdx = rooms.findIndex((r) => r.id === work.room);
  const chapterNum = roomIdx >= 0 ? String(roomIdx + 1).padStart(2, '0') : '';
  const year = formatYear(work);
  const availability = formatAvailability(work);
  const description = cleanText(work.description);
  const isOil = getMediumCategory(work.medium) === 'huile';

  const hdSrc = useFallback ? getFallbackSrc(work) : withBase(work.imageFull || work.image);

  const clampPan = useCallback((x: number, y: number, z: number) => {
    if (z <= 1) return { x: 0, y: 0 };
    const stage = stageRef.current;
    if (!stage) return { x, y };
    const maxX = ((z - 1) * stage.clientWidth) * 0.52;
    const maxY = ((z - 1) * stage.clientHeight) * 0.52;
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
    },
    [clampPan],
  );

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  // Reset zoom/pan and collapse mobile details drawer when changing artwork
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setMobileDetailsOpen(false);
    setImgLoaded(false);
    setUseFallback(false);
  }, [work.id]);

  // Lock background scroll (html + body prevents double scrollbar on mobile) and focus close button on open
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
        onClose();
      } else if (e.key === 'ArrowLeft' && prevWork) {
        e.preventDefault();
        onNavigate(prevWork);
      } else if (e.key === 'ArrowRight' && nextWork) {
        e.preventDefault();
        onNavigate(nextWork);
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
  }, [onClose, onNavigate, prevWork, nextWork, applyZoom, resetView, zoom]);

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.35 : -0.35;
    applyZoom(zoom + delta);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchRef.current = { dist, startZoom: zoom };
      dragRef.current = null;
      setIsDragging(false);
    } else if (pointersRef.current.size === 1 && zoom > 1) {
      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        origX: pan.x,
        origY: pan.y,
      };
      setIsDragging(true);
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

    if (dragRef.current && zoom > 1) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      setPan(clampPan(dragRef.current.origX + dx, dragRef.current.origY + dy, zoom));
    }
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
    if (pointersRef.current.size === 0) {
      dragRef.current = null;
      setIsDragging(false);
    }
  };

  const handleDoubleClick = () => {
    if (zoom > 1.05) resetView();
    else applyZoom(2.25);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Voir en grand : ${work.title}`}
      className="fixed inset-0 z-50 flex flex-col bg-bg text-ink"
    >
      {/* Top Bar */}
      <header className="flex h-[64px] shrink-0 items-center justify-between border-b border-line bg-bg px-4 sm:px-8">
        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 pr-3 text-[14px] text-ink transition-colors hover:text-accent"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
          <span>Catalogue</span>
        </button>

        <div className="hidden items-center gap-3 text-[13px] text-muted sm:flex">
          {currentIndex >= 0 && (
            <span className="tabular-nums">{formatWorkIndex(currentIndex, works.length)}</span>
          )}
          <span aria-hidden="true" className="text-line">·</span>
          <span>{roomName}</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {prevWork && (
            <button
              type="button"
              onClick={() => onNavigate(prevWork)}
              aria-label={`Œuvre précédente : ${prevWork.title}`}
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1 border border-line px-2.5 text-[14px] text-ink transition-colors hover:border-ink sm:px-3.5"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.6} />
              <span className="hidden md:inline">Précédent</span>
            </button>
          )}
          {nextWork && (
            <button
              type="button"
              onClick={() => onNavigate(nextWork)}
              aria-label={`Œuvre suivante : ${nextWork.title}`}
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1 border border-line px-2.5 text-[14px] text-ink transition-colors hover:border-ink sm:px-3.5"
            >
              <span className="hidden md:inline">Suivant</span>
              <ChevronRight className="h-4 w-4" strokeWidth={1.6} />
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        {/* Artwork Contemplation & HD Zoom Stage */}
        <div className="relative flex min-h-0 flex-1 flex-col bg-surface/55">
          <div
            ref={stageRef}
            data-allow-pinch="true"
            onWheel={handleWheel}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onDoubleClick={handleDoubleClick}
            className={`relative flex flex-1 touch-none select-none items-center justify-center overflow-hidden p-4 sm:p-8 lg:p-12 ${
              zoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
            }`}
          >
            <div
              className="relative flex max-h-full max-w-full items-center justify-center"
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                transition: isDragging ? 'none' : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <div className="gallery-frame-shadow overflow-hidden border border-line bg-wall p-2 sm:p-3">
                <div
                  className={`relative overflow-hidden bg-surface ${
                    contemplationOnly
                      ? 'w-[min(88vw,calc(62vh*var(--art-ratio)))] lg:w-[min(86vw,calc(74vh*var(--art-ratio)))]'
                      : 'w-[min(88vw,calc(62vh*var(--art-ratio)))] lg:w-[min(56vw,calc(68vh*var(--art-ratio)))]'
                  }`}
                  style={{
                    aspectRatio: String(work.ratio > 0 ? work.ratio : 1),
                    ['--art-ratio' as string]: String(work.ratio > 0 ? work.ratio : 1),
                  }}
                >
                  {work.lqip && !imgLoaded && (
                    <img
                      src={work.lqip}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 h-full w-full scale-105 object-cover blur-md"
                    />
                  )}
                  <img
                    src={hdSrc}
                    alt={`${work.title} — ${work.medium}${work.dimensions ? `, ${work.dimensions}` : ''}`}
                    draggable={false}
                    onLoad={() => setImgLoaded(true)}
                    onError={() => {
                      if (!useFallback) setUseFallback(true);
                    }}
                    className={`relative block h-full w-full object-cover transition-opacity duration-500 ${
                      isOil ? 'scale-[1.03]' : ''
                    } ${imgLoaded ? 'opacity-100' : 'opacity-0'}`}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Accessible Zoom Toolbar (ultra-compact on mobile: reset appears only when zoomed) */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-line bg-bg px-4 py-2 sm:px-8">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => applyZoom(zoom - ZOOM_STEP)}
                disabled={zoom <= MIN_ZOOM}
                aria-label="Dézoomer"
                className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border border-line text-ink transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Minus className="h-4 w-4" strokeWidth={1.6} />
              </button>

              <span
                aria-live="polite"
                className="min-w-[54px] text-center text-[14px] text-ink tabular-nums"
              >
                {Math.round(zoom * 100)}&nbsp;%
              </span>

              <button
                type="button"
                onClick={() => applyZoom(zoom + ZOOM_STEP)}
                disabled={zoom >= MAX_ZOOM}
                aria-label="Zoomer en haute définition"
                className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border border-line text-ink transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Plus className="h-4 w-4" strokeWidth={1.6} />
              </button>

              {(zoom > MIN_ZOOM || pan.x !== 0 || pan.y !== 0) && (
                <button
                  type="button"
                  onClick={resetView}
                  aria-label="Réinitialiser le zoom"
                  className="ml-1 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 border border-line px-3 text-[13px] text-ink transition-colors hover:border-ink sm:text-[14px]"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span className="hidden sm:inline">Réinitialiser</span>
                </button>
              )}
            </div>

            <span className="text-[13px] text-muted tabular-nums lg:hidden">
              {currentIndex >= 0 ? formatWorkIndex(currentIndex, works.length) : ''}
            </span>

            <button
              type="button"
              onClick={() => setContemplationOnly((v) => !v)}
              className="hidden min-h-[44px] cursor-pointer items-center gap-2 border border-line px-4 text-[14px] text-ink transition-colors hover:border-accent hover:text-accent lg:inline-flex"
            >
              {contemplationOnly ? (
                <>
                  <Minimize2 className="h-4 w-4" strokeWidth={1.6} />
                  <span>Afficher la fiche</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-4 w-4" strokeWidth={1.6} />
                  <span>Plein écran</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Collapsed Bottom Bar / Expandable Details Drawer */}
        <div className="shrink-0 border-t border-line bg-bg lg:hidden">
          {mobileDetailsOpen && (
            <div className="max-h-[54vh] overflow-y-auto border-b border-line px-5 pb-5 pt-4">
              <p className="text-[12px] uppercase tracking-[0.18em] text-muted">
                {chapterNum ? `${chapterNum} · ` : ''}
                {roomName}
              </p>

              <dl className="mt-4 space-y-2 border-y border-line py-3.5 text-[14px]">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Technique</dt>
                  <dd className="text-right text-ink">{work.medium}</dd>
                </div>
                {work.dimensions && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">Format</dt>
                    <dd className="text-right text-ink tabular-nums">{work.dimensions}</dd>
                  </div>
                )}
                {year && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">Année</dt>
                    <dd className="text-right text-ink tabular-nums">{year}</dd>
                  </div>
                )}
                {availability && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">Statut</dt>
                    <dd className="text-right text-ink">{availability}</dd>
                  </div>
                )}
              </dl>

              {description && (
                <p className="mt-4 text-[14px] leading-[1.7] text-ink/85">{description}</p>
              )}

              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenInGallery(work)}
                  className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center bg-ink px-6 text-[14px] font-medium tracking-[0.02em] text-bg transition-colors hover:bg-accent"
                >
                  Voir dans la galerie 3D
                </button>
                {contactEmail && (
                  <a
                    href={`mailto:${contactEmail}?subject=${encodeURIComponent(`Demande d'information — ${work.title}`)}`}
                    className="inline-flex min-h-[44px] w-full items-center justify-center border border-line px-6 text-[14px] text-ink"
                  >
                    Demander des informations
                  </a>
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            aria-expanded={mobileDetailsOpen}
            onClick={() => setMobileDetailsOpen((v) => !v)}
            className="flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-4 px-5 pb-[env(safe-area-inset-bottom)] text-left"
          >
            <span className="truncate font-serif text-[22px] leading-tight text-ink">
              {work.title}
              {year ? <span className="text-muted">, {year}</span> : null}
            </span>
            <span className="inline-flex shrink-0 items-center gap-1.5 border border-line px-3 py-1.5 text-[13px] font-medium text-ink">
              <span>{mobileDetailsOpen ? 'Fermer' : 'Détails & 3D'}</span>
              {mobileDetailsOpen ? (
                <ChevronDown className="h-4 w-4 text-muted" strokeWidth={1.6} />
              ) : (
                <ChevronUp className="h-4 w-4 text-muted" strokeWidth={1.6} />
              )}
            </span>
          </button>
        </div>

        {/* Desktop Museum Cartel Side Panel */}
        {!contemplationOnly && (
          <aside className="hidden shrink-0 flex-col justify-between overflow-y-auto border-l border-line bg-bg px-10 py-12 lg:flex lg:w-[390px]">
            <div>
              <p className="text-[13px] uppercase tracking-[0.18em] text-muted">
                {chapterNum ? `${chapterNum} · ` : ''}
                {roomName}
              </p>

              <h2 className="mt-3 font-serif text-[clamp(2rem,3vw,2.65rem)] leading-[1.08] tracking-[-0.015em] text-ink">
                {work.title}
                {year ? <span className="text-muted">, {year}</span> : null}
              </h2>

              <dl className="mt-6 space-y-2.5 border-y border-line py-5 text-[14px]">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Technique</dt>
                  <dd className="text-right text-ink">{work.medium}</dd>
                </div>
                {work.dimensions && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">Format</dt>
                    <dd className="text-right text-ink tabular-nums">{work.dimensions}</dd>
                  </div>
                )}
                {year && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">Année</dt>
                    <dd className="text-right text-ink tabular-nums">{year}</dd>
                  </div>
                )}
                {availability && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">Statut</dt>
                    <dd className="text-right text-ink">{availability}</dd>
                  </div>
                )}
              </dl>

              {description && (
                <p className="mt-6 text-[15px] leading-[1.75] text-ink/85">{description}</p>
              )}

              <p className="mt-6 text-[13px] leading-relaxed text-muted">
                Utilisez les boutons <strong className="font-medium text-ink">+</strong> / <strong className="font-medium text-ink">−</strong>, la molette ou le pincement pour observer la touche et la matière.
              </p>
            </div>

            <div className="mt-9 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => onOpenInGallery(work)}
                className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center bg-ink px-6 text-[14px] font-medium tracking-[0.02em] text-bg transition-colors duration-300 hover:bg-accent"
              >
                Voir dans la galerie 3D
              </button>

              {contactEmail && (
                <a
                  href={`mailto:${contactEmail}?subject=${encodeURIComponent(`Demande d'information — ${work.title}`)}`}
                  className="inline-flex min-h-[44px] w-full items-center justify-center border border-line px-6 text-[14px] text-ink transition-colors hover:border-accent hover:text-accent"
                >
                  Demander des informations
                </a>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
