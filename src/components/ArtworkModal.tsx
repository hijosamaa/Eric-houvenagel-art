import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react';
import type { RoomMeta, Work } from '../types';
import {
  formatAvailability,
  formatWorkIndex,
  formatYear,
  getFallbackSrc,
  getMediumCategory,
  getRoomName,
  getSrcSet,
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

/**
 * Architectural real-scale comparator SVG: shows the actual painting size in cm
 * hung at museum eye level next to a 170 cm human silhouette.
 */
function ScaleComparator({ work }: { work: Work }) {
  if (!work.size || work.size.w <= 0 || work.size.h <= 0) return null;

  const wCm = work.size.w;
  const hCm = work.size.h;
  const svgW = 240;
  const svgH = 148;
  const floorY = 132;
  const scale = 0.5; // px per cm (170 cm person ≈ 85 px tall)

  const artW = Math.max(10, wCm * scale);
  const artH = Math.max(10, hCm * scale);
  const eyeLineY = floorY - 155 * scale;
  const artY = eyeLineY - artH / 2;
  const artX = 132 - artW / 2;
  const personX = 52;

  return (
    <div className="mt-6 border-t border-line pt-5">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-muted">
          Échelle réelle
        </span>
        <span className="font-mono text-[10px] text-muted">
          {wCm} × {hCm} cm / repère 170 cm
        </span>
      </div>
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        aria-label={`Comparaison d’échelle : œuvre ${wCm} × ${hCm} cm face à une silhouette de 170 cm`}
        className="mt-2.5 h-auto w-full text-ink"
      >
        {/* Floor line */}
        <line x1="8" y1={floorY} x2={svgW - 8} y2={floorY} stroke="#CEC5B6" strokeWidth="1" />

        {/* Subtle eye-level dashed reference */}
        <line
          x1={personX + 12}
          y1={eyeLineY}
          x2={svgW - 12}
          y2={eyeLineY}
          stroke="#DCD4C7"
          strokeDasharray="2 3"
          strokeWidth="0.8"
        />

        {/* Minimalist human silhouette (170 cm) */}
        <g transform={`translate(${personX}, ${floorY})`} fill="none" stroke="#9A9285" strokeWidth="1.2">
          <circle cx="0" cy={-162 * scale} r={7.5 * scale} />
          <path
            d={`M -11 ${-145 * scale} Q -13 ${-110 * scale} -9 ${-78 * scale} L -7 0 M 11 ${-145 * scale} Q 13 ${-110 * scale} 9 ${-78 * scale} L 7 0 M -11 ${-145 * scale} Q 0 ${-150 * scale} 11 ${-145 * scale}`}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Painting scaled rectangle */}
        <rect
          x={artX}
          y={artY}
          width={artW}
          height={artH}
          fill="#2B4E66"
          fillOpacity="0.12"
          stroke="#2B4E66"
          strokeWidth="1.2"
        />
        <text
          x={artX + artW / 2}
          y={artY - 5}
          textAnchor="middle"
          fontSize="8.5"
          fontFamily="monospace"
          fill="#6C665D"
        >
          {wCm} cm
        </text>
      </svg>
    </div>
  );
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
  const [fullscreen, setFullscreen] = useState(false);
  const [isMagnified, setIsMagnified] = useState(false);
  const [panOrigin, setPanOrigin] = useState({ x: 50, y: 50 });
  const [useFallbackOnly, setUseFallbackOnly] = useState(false);

  const index = works.findIndex((w) => w.id === work.id);
  const prevWork = works[(index - 1 + works.length) % works.length];
  const nextWork = works[(index + 1) % works.length];
  const roomName = getRoomName(rooms, work.room);
  const year = formatYear(work);
  const availability = formatAvailability(work);
  const isWatercolor = getMediumCategory(work.medium) === 'aquarelle';

  useEffect(() => {
    setFullscreen(false);
    setIsMagnified(false);
    setUseFallbackOnly(false);
  }, [work.id]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isMagnified) setIsMagnified(false);
        else if (fullscreen) setFullscreen(false);
        else onClose();
      } else if (e.key === 'ArrowLeft' && prevWork) {
        onNavigate(prevWork);
      } else if (e.key === 'ArrowRight' && nextWork) {
        onNavigate(nextWork);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [fullscreen, isMagnified, onClose, onNavigate, prevWork, nextWork]);

  const mailSubject = encodeURIComponent(`Renseignement — ${work.title}`);
  const mailBody = encodeURIComponent(
    `Bonjour,\n\nJe souhaiterais obtenir des informations concernant l'œuvre « ${work.title} » (${work.medium}${work.dimensions ? `, ${work.dimensions}` : ''}).\n\nMerci,`,
  );

  const avifSrcSet = getSrcSet(work, 'avif');
  const webpSrcSet = getSrcSet(work, 'webp');
  const fallback = getFallbackSrc(work);

  if (fullscreen) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${work.title} — vue plein écran`}
        className="animate-fade-in fixed inset-0 z-50 flex flex-col bg-[#141619]/96 text-surface"
      >
        <div className="flex items-center justify-between px-6 py-4 sm:px-10">
          <div>
            <p className="font-serif text-xl font-normal text-surface">{work.title}</p>
            <p className="font-mono text-[10.5px] text-surface/60">
              {work.medium}
              {work.dimensions ? ` · ${work.dimensions}` : ''}
              <span className="ml-3 hidden opacity-70 sm:inline">
                {isMagnified ? 'Cliquer pour dézoomer' : 'Cliquer sur la toile pour zoomer ×2'}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                setIsMagnified(false);
                setFullscreen(false);
              }}
              aria-label="Réduire"
              className="inline-flex cursor-pointer items-center gap-1.5 border-b border-surface/35 pb-0.5 text-xs font-medium text-surface transition-colors hover:border-surface"
            >
              <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span className="hidden sm:inline">Réduire</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center text-surface/80 transition-colors hover:text-surface"
            >
              <X className="h-5 w-5" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        <div
          className="relative flex flex-1 items-center justify-center overflow-hidden p-4 sm:p-10"
          onMouseMove={(e) => {
            if (!isMagnified) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const x = ((e.clientX - rect.left) / rect.width) * 100;
            const y = ((e.clientY - rect.top) / rect.height) * 100;
            setPanOrigin({ x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)) });
          }}
        >
          {!isMagnified && (
            <button
              type="button"
              onClick={() => prevWork && onNavigate(prevWork)}
              aria-label="Œuvre précédente"
              className="absolute left-3 top-1/2 z-10 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-surface/25 text-surface transition-colors hover:border-surface sm:left-8"
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={1.5} />
            </button>
          )}

          <picture
            className="flex max-h-full max-w-full items-center justify-center"
            style={{ cursor: isMagnified ? 'zoom-out' : 'zoom-in' }}
            onClick={() => setIsMagnified((z) => !z)}
          >
            {!useFallbackOnly && avifSrcSet && (
              <source type="image/avif" srcSet={avifSrcSet} sizes="92vw" />
            )}
            {!useFallbackOnly && webpSrcSet && (
              <source type="image/webp" srcSet={webpSrcSet} sizes="92vw" />
            )}
            <img
              src={fallback}
              alt={work.title}
              onError={() => {
                if (!useFallbackOnly) setUseFallbackOnly(true);
              }}
              style={{
                transform: isMagnified ? 'scale(2)' : 'scale(1)',
                transformOrigin: `${panOrigin.x}% ${panOrigin.y}%`,
              }}
              className="max-h-[82vh] max-w-[90vw] object-contain transition-transform duration-300 ease-out"
            />
          </picture>

          {!isMagnified && (
            <button
              type="button"
              onClick={() => nextWork && onNavigate(nextWork)}
              aria-label="Œuvre suivante"
              className="absolute right-3 top-1/2 z-10 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-surface/25 text-surface transition-colors hover:border-surface sm:right-8"
            >
              <ChevronRight className="h-5 w-5" strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="artwork-modal-title"
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-3 backdrop-blur-[4px] sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden border border-line bg-paper shadow-[0_32px_90px_-30px_rgba(23,26,30,0.35)] lg:grid lg:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile top bar */}
        <div className="flex items-center justify-between border-b border-line px-5 py-3 lg:hidden">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">
            {index >= 0 ? formatWorkIndex(index, works.length) : ''} · {roomName}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fiche"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center text-ink"
          >
            <X className="h-5 w-5" strokeWidth={1.5} />
          </button>
        </div>

        {/* Left: Artwork resting cleanly on warm paper */}
        <div className="relative flex items-center justify-center bg-surface-warm/50 p-6 sm:p-10 lg:col-span-7 lg:min-h-[580px] lg:p-12">
          <button
            type="button"
            onClick={() => setFullscreen(true)}
            className={`group relative block max-h-[50vh] cursor-zoom-in overflow-hidden lg:max-h-[78vh] ${
              isWatercolor ? 'bg-paper p-5 sm:p-7' : ''
            }`}
          >
            <picture className="block">
              {!useFallbackOnly && avifSrcSet && (
                <source type="image/avif" srcSet={avifSrcSet} sizes="(max-width: 1024px) 92vw, 54vw" />
              )}
              {!useFallbackOnly && webpSrcSet && (
                <source type="image/webp" srcSet={webpSrcSet} sizes="(max-width: 1024px) 92vw, 54vw" />
              )}
              <img
                src={fallback}
                alt={work.title}
                onError={() => {
                  if (!useFallbackOnly) setUseFallbackOnly(true);
                }}
                className={`max-h-[46vh] w-auto max-w-full object-contain lg:max-h-[72vh] ${
                  !isWatercolor ? 'scale-[1.025]' : ''
                }`}
              />
            </picture>
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 border border-ink/15 bg-paper/88 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-ink backdrop-blur-sm transition-opacity group-hover:bg-paper">
              <Maximize2 className="h-3 w-3" strokeWidth={1.5} />
              <span>Agrandir</span>
            </span>
          </button>
        </div>

        {/* Right: Quiet monograph cartel + scale comparator */}
        <div className="flex flex-col justify-between overflow-y-auto p-6 sm:p-9 lg:col-span-5 lg:border-l lg:border-line lg:p-10">
          <div>
            <div className="hidden items-center justify-between border-b border-line pb-4 lg:flex">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">
                {index >= 0 ? formatWorkIndex(index, works.length) : ''} · {roomName}
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer la fiche"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center text-muted transition-colors hover:text-ink"
              >
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </div>

            <h2
              id="artwork-modal-title"
              className="font-serif text-3xl font-normal leading-tight tracking-[-0.015em] text-ink sm:text-[40px] lg:mt-7"
            >
              {work.title}
            </h2>

            {work.description && (
              <p className="mt-4 text-[14.5px] leading-relaxed text-muted">{work.description}</p>
            )}

            <dl className="mt-7 divide-y divide-line border-y border-line">
              {work.medium && (
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                    Technique
                  </dt>
                  <dd className="text-right text-[13.5px] text-ink">{work.medium}</dd>
                </div>
              )}
              {work.dimensions && (
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                    Dimensions
                  </dt>
                  <dd className="text-right font-mono text-[12px] text-ink">{work.dimensions}</dd>
                </div>
              )}
              {year && (
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                    Année
                  </dt>
                  <dd className="text-right font-mono text-[12px] text-ink">{year}</dd>
                </div>
              )}
              {availability && (
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                    Statut
                  </dt>
                  <dd className="text-right text-[13px] font-medium text-accent">{availability}</dd>
                </div>
              )}
            </dl>

            <ScaleComparator work={work} />

            {/* Underlined monograph actions */}
            <div className="mt-7 flex flex-col items-start gap-4">
              <button
                id="modal-open-3d"
                type="button"
                onClick={() => onOpenInGallery(work)}
                className="group inline-flex cursor-pointer items-center gap-1.5 border-b border-accent pb-0.5 text-[14px] font-medium text-accent transition-colors hover:border-ink hover:text-ink"
              >
                <span>Voir dans la galerie 3D</span>
                <ArrowUpRight
                  className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  strokeWidth={1.6}
                />
              </button>

              {contactEmail ? (
                <a
                  href={`mailto:${contactEmail}?subject=${mailSubject}&body=${mailBody}`}
                  className="inline-flex items-center gap-1.5 border-b border-ink/50 pb-0.5 text-[13.5px] text-ink transition-colors hover:border-ink"
                >
                  <span>Se renseigner sur cette œuvre</span>
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </a>
              ) : (
                <a
                  href="#contact"
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 border-b border-ink/50 pb-0.5 text-[13.5px] text-ink transition-colors hover:border-ink"
                >
                  <span>Se renseigner sur cette œuvre</span>
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </a>
              )}
            </div>
          </div>

          {/* Prev / Next footer */}
          <div className="mt-8 flex items-center justify-between border-t border-line pt-4">
            <button
              type="button"
              onClick={() => prevWork && onNavigate(prevWork)}
              className="inline-flex cursor-pointer items-center gap-1 text-[13px] text-muted transition-colors hover:text-ink"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
              <span>Précédente</span>
            </button>
            <button
              type="button"
              onClick={() => nextWork && onNavigate(nextWork)}
              className="inline-flex cursor-pointer items-center gap-1 text-[13px] text-muted transition-colors hover:text-ink"
            >
              <span>Suivante</span>
              <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
