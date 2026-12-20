import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react';
import type { RoomMeta, Work } from '../types';
import {
  formatAvailability,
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
 * Clean real-life scale comparator displaying the actual painting thumbnail
 * scaled accurately in cm next to a 170 cm human silhouette (matching Visuel 2).
 */
function ScaleComparator({ work, thumbSrc }: { work: Work; thumbSrc: string }) {
  if (!work.size || work.size.w <= 0 || work.size.h <= 0) return null;

  const wCm = work.size.w;
  const hCm = work.size.h;
  const svgW = 280;
  const svgH = 148;
  const floorY = 124;
  const scale = 0.56; // px per cm (170 cm silhouette ≈ 95 px)

  const artW = Math.max(12, wCm * scale);
  const artH = Math.max(12, hCm * scale);
  const eyeLineY = floorY - 140 * scale;
  const artY = Math.max(12, eyeLineY - artH / 2);
  const artX = 112 - artW / 2;
  const personX = 192;

  return (
    <div className="mt-7 border-t border-line pt-5">
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        aria-label={`Échelle réelle : œuvre ${wCm} × ${hCm} cm face à une silhouette de 170 cm`}
        className="mx-auto h-auto w-full max-w-[300px]"
      >
        {/* Floor baseline */}
        <line x1="16" y1={floorY} x2={svgW - 16} y2={floorY} stroke="#E0E0E0" strokeWidth="1" />

        {/* Real painting thumbnail inside scaled frame */}
        <rect
          x={artX - 2}
          y={artY - 2}
          width={artW + 4}
          height={artH + 4}
          fill="#FFFFFF"
          stroke="#C8C8C8"
          strokeWidth="1"
        />
        <image
          href={thumbSrc}
          x={artX}
          y={artY}
          width={artW}
          height={artH}
          preserveAspectRatio="xMidYMid slice"
        />
        <text
          x={artX + artW / 2}
          y={artY + artH + 16}
          textAnchor="middle"
          fontSize="10.5"
          fontFamily="DM Sans, sans-serif"
          fill="#525252"
        >
          {wCm} × {hCm} cm
        </text>

        {/* Minimalist human silhouette (170 cm) */}
        <g transform={`translate(${personX}, ${floorY})`} fill="none" stroke="#8C8C8C" strokeWidth="1.2">
          <circle cx="0" cy={-158 * scale} r={9 * scale} />
          <path
            d={`M -11 ${-141 * scale} Q -13 ${-108 * scale} -9 ${-74 * scale} L -7 0 M 11 ${-141 * scale} Q 13 ${-108 * scale} 9 ${-74 * scale} L 7 0 M -11 ${-141 * scale} Q 0 ${-146 * scale} 11 ${-141 * scale}`}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Height reference tick */}
        <line
          x1={personX + 22}
          y1={floorY - 170 * scale}
          x2={personX + 22}
          y2={floorY}
          stroke="#D4D4D4"
          strokeWidth="1"
        />
        <line x1={personX + 19} y1={floorY - 170 * scale} x2={personX + 25} y2={floorY - 170 * scale} stroke="#D4D4D4" strokeWidth="1" />
        <line x1={personX + 19} y1={floorY} x2={personX + 25} y2={floorY} stroke="#D4D4D4" strokeWidth="1" />
        <text
          x={personX + 30}
          y={floorY - 82 * scale}
          fontSize="10.5"
          fontFamily="DM Sans, sans-serif"
          fill="#525252"
        >
          170 cm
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
        e.preventDefault();
        if (isMagnified) setIsMagnified(false);
        else if (fullscreen) setFullscreen(false);
        else onClose();
      } else if (e.key === 'ArrowLeft' && prevWork && !isMagnified) {
        onNavigate(prevWork);
      } else if (e.key === 'ArrowRight' && nextWork && !isMagnified) {
        onNavigate(nextWork);
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown, true);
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
        className="animate-fade-in fixed inset-0 z-50 flex flex-col bg-[#111111] text-white"
      >
        <div className="flex items-center justify-between px-6 py-4 sm:px-10">
          <div>
            <p className="font-serif text-2xl font-normal text-white">{work.title}</p>
            <p className="text-[13.5px] text-white/70">
              {work.medium}
              {work.dimensions ? `, ${work.dimensions}` : ''}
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
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-white/25 px-3 py-1.5 text-[13.5px] text-white transition-colors hover:border-white"
            >
              <Minimize2 className="h-4 w-4" strokeWidth={1.6} />
              <span className="hidden sm:inline">Réduire</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center text-white/80 transition-colors hover:text-white"
            >
              <X className="h-5 w-5" strokeWidth={1.6} />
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
              className="absolute left-3 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/25 text-white transition-colors hover:border-white sm:left-8"
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={1.6} />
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
              className="absolute right-3 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/25 text-white transition-colors hover:border-white sm:right-8"
            >
              <ChevronRight className="h-5 w-5" strokeWidth={1.6} />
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
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 backdrop-blur-[3px] sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden bg-white shadow-2xl lg:grid lg:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-3 lg:hidden">
          <span className="text-[14px] text-muted">{roomName}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fiche"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center text-ink"
          >
            <X className="h-5 w-5" strokeWidth={1.6} />
          </button>
        </div>

        {/* Left: Artwork on calm soft neutral ground */}
        <div className="relative flex items-center justify-center bg-surface-soft p-6 sm:p-10 lg:col-span-7 lg:min-h-[560px] lg:p-12">
          <button
            type="button"
            onClick={() => setFullscreen(true)}
            className={`group relative block max-h-[48vh] cursor-zoom-in overflow-hidden lg:max-h-[76vh] ${
              isWatercolor ? 'bg-white p-5 sm:p-7' : ''
            }`}
          >
            <picture className="block">
              {!useFallbackOnly && avifSrcSet && (
                <source type="image/avif" srcSet={avifSrcSet} sizes="(max-width: 1024px) 92vw, 52vw" />
              )}
              {!useFallbackOnly && webpSrcSet && (
                <source type="image/webp" srcSet={webpSrcSet} sizes="(max-width: 1024px) 92vw, 52vw" />
              )}
              <img
                src={fallback}
                alt={work.title}
                onError={() => {
                  if (!useFallbackOnly) setUseFallbackOnly(true);
                }}
                className={`max-h-[46vh] w-auto max-w-full object-contain lg:max-h-[70vh] ${
                  !isWatercolor ? 'scale-[1.025]' : ''
                }`}
              />
            </picture>
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-[3px] border border-black/10 bg-white/92 px-3 py-1.5 text-[12.5px] font-medium text-ink shadow-sm transition-colors group-hover:bg-white">
              <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>Agrandir</span>
            </span>
          </button>
        </div>

        {/* Right: Clean pure-white artwork details */}
        <div className="flex flex-col justify-between overflow-y-auto bg-white p-6 sm:p-8 lg:col-span-5 lg:p-10">
          <div>
            <div className="hidden items-center justify-between lg:flex">
              <span className="text-[14px] text-muted">{roomName}</span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer la fiche"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center text-muted transition-colors hover:text-ink"
              >
                <X className="h-5 w-5" strokeWidth={1.6} />
              </button>
            </div>

            <h2
              id="artwork-modal-title"
              className="font-serif text-3xl font-normal leading-tight text-ink sm:text-[34px] lg:mt-4"
            >
              {work.title}
            </h2>

            {work.description && (
              <p className="mt-3 text-[15px] leading-relaxed text-muted">{work.description}</p>
            )}

            <dl className="mt-6 divide-y divide-line border-y border-line text-[14.5px]">
              {work.medium && (
                <div className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="text-muted">Technique</dt>
                  <dd className="text-right font-medium text-ink">{work.medium}</dd>
                </div>
              )}
              {work.dimensions && (
                <div className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="text-muted">Dimensions</dt>
                  <dd className="text-right font-medium text-ink">{work.dimensions}</dd>
                </div>
              )}
              {year && (
                <div className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="text-muted">Année</dt>
                  <dd className="text-right font-medium text-ink">{year}</dd>
                </div>
              )}
              {availability && (
                <div className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="text-muted">Statut</dt>
                  <dd className="text-right font-medium text-ink">{availability}</dd>
                </div>
              )}
            </dl>

            <ScaleComparator work={work} thumbSrc={fallback} />

            <div className="mt-7 flex flex-col gap-2.5">
              <button
                id="modal-open-3d"
                type="button"
                onClick={() => onOpenInGallery(work)}
                className="w-full cursor-pointer rounded-[3px] bg-ink px-5 py-3 text-[14.5px] font-medium text-white transition-colors hover:bg-[#2C2C2C]"
              >
                Voir dans la galerie 3D
              </button>

              {contactEmail ? (
                <a
                  href={`mailto:${contactEmail}?subject=${mailSubject}&body=${mailBody}`}
                  className="inline-flex w-full items-center justify-center rounded-[3px] border border-line-strong bg-white px-5 py-3 text-[14.5px] font-medium text-ink transition-colors hover:border-ink"
                >
                  Contacter l’artiste
                </a>
              ) : (
                <a
                  href="#contact"
                  onClick={onClose}
                  className="inline-flex w-full items-center justify-center rounded-[3px] border border-line-strong bg-white px-5 py-3 text-[14.5px] font-medium text-ink transition-colors hover:border-ink"
                >
                  Contacter l’artiste
                </a>
              )}
            </div>
          </div>

          <div className="mt-7 flex items-center justify-between border-t border-line pt-4 text-[14px]">
            <button
              type="button"
              onClick={() => prevWork && onNavigate(prevWork)}
              className="inline-flex cursor-pointer items-center gap-1 text-muted transition-colors hover:text-ink"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.6} />
              <span>Précédente</span>
            </button>
            <button
              type="button"
              onClick={() => nextWork && onNavigate(nextWork)}
              className="inline-flex cursor-pointer items-center gap-1 text-muted transition-colors hover:text-ink"
            >
              <span>Suivante</span>
              <ChevronRight className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
