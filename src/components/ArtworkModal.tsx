import { useEffect, useState } from 'react';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Mail,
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

export function ArtworkModal({
  work,
  works,
  rooms,
  contactEmail,
  onClose,
  onNavigate,
  onOpenInGallery,
}: ArtworkModalProps) {
  const [zoomed, setZoomed] = useState(false);
  const [useFallbackOnly, setUseFallbackOnly] = useState(false);

  const index = works.findIndex((w) => w.id === work.id);
  const prevWork = works[(index - 1 + works.length) % works.length];
  const nextWork = works[(index + 1) % works.length];
  const roomName = getRoomName(rooms, work.room);
  const year = formatYear(work);
  const availability = formatAvailability(work);

  useEffect(() => {
    setZoomed(false);
    setUseFallbackOnly(false);
  }, [work.id]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (zoomed) setZoomed(false);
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
  }, [zoomed, onClose, onNavigate, prevWork, nextWork]);

  const mailSubject = encodeURIComponent(`Renseignement — ${work.title}`);
  const mailBody = encodeURIComponent(
    `Bonjour,\n\nJe souhaiterais obtenir des informations concernant l'œuvre « ${work.title} » (${work.medium}${work.dimensions ? `, ${work.dimensions}` : ''}).\n\nMerci,`,
  );

  const avifSrcSet = getSrcSet(work, 'avif');
  const webpSrcSet = getSrcSet(work, 'webp');
  const fallback = getFallbackSrc(work);

  if (zoomed) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${work.title} — vue plein écran`}
        className="animate-fade-in fixed inset-0 z-50 flex flex-col bg-[#14171B]/96 text-surface"
      >
        <div className="flex items-center justify-between px-5 py-4 sm:px-8">
          <div>
            <p className="font-serif text-xl font-medium text-surface">{work.title}</p>
            <p className="font-mono text-[11px] text-surface/65">
              {work.medium}
              {work.dimensions ? ` · ${work.dimensions}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZoomed(false)}
              aria-label="Réduire"
              className="inline-flex h-10 cursor-pointer items-center gap-2 border border-surface/25 px-3 text-xs font-medium text-surface transition-colors hover:border-surface hover:bg-surface/10"
            >
              <Minimize2 className="h-4 w-4" />
              <span className="hidden sm:inline">Réduire</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center border border-surface/25 text-surface transition-colors hover:border-surface hover:bg-surface/10"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="relative flex flex-1 items-center justify-center overflow-hidden p-4 sm:p-10">
          <button
            type="button"
            onClick={() => prevWork && onNavigate(prevWork)}
            aria-label="Œuvre précédente"
            className="absolute left-3 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-surface/25 bg-[#14171B]/70 text-surface transition-colors hover:border-surface hover:bg-surface/15 sm:left-6"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <picture className="flex max-h-full max-w-full items-center justify-center">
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
              className="max-h-[80vh] max-w-[90vw] object-contain shadow-2xl"
              onClick={() => setZoomed(false)}
            />
          </picture>

          <button
            type="button"
            onClick={() => nextWork && onNavigate(nextWork)}
            aria-label="Œuvre suivante"
            className="absolute right-3 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-surface/25 bg-[#14171B]/70 text-surface transition-colors hover:border-surface hover:bg-surface/15 sm:right-6"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="artwork-modal-title"
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-3 backdrop-blur-[3px] sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden border border-line bg-paper shadow-2xl lg:grid lg:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top mobile bar */}
        <div className="flex items-center justify-between border-b border-line px-4 py-3 lg:hidden">
          <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
            {index >= 0 ? formatWorkIndex(index, works.length) : ''} · {roomName}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fiche"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Left: Artwork image */}
        <div className="relative flex items-center justify-center bg-surface-warm p-5 sm:p-8 lg:col-span-7 lg:min-h-[540px] lg:p-10">
          <button
            type="button"
            onClick={() => setZoomed(true)}
            className="group relative block max-h-[52vh] cursor-zoom-in overflow-hidden border border-line bg-surface p-2.5 shadow-[0_18px_45px_-22px_rgba(29,33,38,0.28)] sm:p-3.5 lg:max-h-[76vh]"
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
                className="max-h-[48vh] w-auto max-w-full object-contain lg:max-h-[70vh]"
              />
            </picture>
            <span className="absolute bottom-5 right-5 inline-flex items-center gap-1.5 border border-line bg-surface/92 px-2.5 py-1.5 text-[11px] font-medium text-ink opacity-90 shadow-sm backdrop-blur-sm transition-opacity group-hover:opacity-100">
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Agrandir</span>
            </span>
          </button>
        </div>

        {/* Right: Metadata & actions */}
        <div className="flex flex-col justify-between overflow-y-auto p-6 sm:p-8 lg:col-span-5 lg:p-9">
          <div>
            <div className="hidden items-center justify-between border-b border-line pb-4 lg:flex">
              <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
                {index >= 0 ? formatWorkIndex(index, works.length) : ''} · {roomName}
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer la fiche"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center text-muted transition-colors hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-accent lg:mt-6">
              {roomName}
            </p>
            <h2
              id="artwork-modal-title"
              className="mt-1.5 font-serif text-3xl font-medium leading-tight text-ink sm:text-4xl"
            >
              {work.title}
            </h2>

            {work.description && (
              <p className="mt-4 text-[15px] leading-relaxed text-muted">{work.description}</p>
            )}

            <dl className="mt-7 divide-y divide-line border-y border-line">
              {work.medium && (
                <div className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">
                    Technique
                  </dt>
                  <dd className="text-right text-[13.5px] font-medium text-ink">{work.medium}</dd>
                </div>
              )}
              {work.dimensions && (
                <div className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">
                    Dimensions
                  </dt>
                  <dd className="text-right font-mono text-[12.5px] text-ink">{work.dimensions}</dd>
                </div>
              )}
              {year && (
                <div className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">
                    Année
                  </dt>
                  <dd className="text-right font-mono text-[12.5px] text-ink">{year}</dd>
                </div>
              )}
              {availability && (
                <div className="flex items-baseline justify-between gap-4 py-3">
                  <dt className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">
                    Disponibilité
                  </dt>
                  <dd className="text-right text-[13.5px] font-medium text-accent">
                    {availability}
                  </dd>
                </div>
              )}
            </dl>

            <div className="mt-7 flex flex-col gap-2.5">
              <button
                id="modal-open-3d"
                type="button"
                onClick={() => onOpenInGallery(work)}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 bg-accent px-5 py-3 text-sm font-medium text-surface transition-colors hover:bg-accent-dark"
              >
                <Box className="h-4 w-4" strokeWidth={1.75} />
                <span>Voir dans la galerie 3D</span>
              </button>

              {contactEmail ? (
                <a
                  href={`mailto:${contactEmail}?subject=${mailSubject}&body=${mailBody}`}
                  className="inline-flex w-full items-center justify-center gap-2 border border-line-strong bg-surface px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-ink"
                >
                  <Mail className="h-4 w-4" strokeWidth={1.65} />
                  <span>Se renseigner sur cette œuvre</span>
                </a>
              ) : (
                <a
                  href="#contact"
                  onClick={onClose}
                  className="inline-flex w-full items-center justify-center gap-2 border border-line-strong bg-surface px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-ink"
                >
                  <Mail className="h-4 w-4" strokeWidth={1.65} />
                  <span>Se renseigner sur cette œuvre</span>
                </a>
              )}
            </div>
          </div>

          {/* Prev / Next footer */}
          <div className="mt-8 flex items-center justify-between border-t border-line pt-4">
            <button
              type="button"
              onClick={() => prevWork && onNavigate(prevWork)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-medium text-muted transition-colors hover:text-ink"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Précédente</span>
            </button>
            <button
              type="button"
              onClick={() => nextWork && onNavigate(nextWork)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-medium text-muted transition-colors hover:text-ink"
            >
              <span>Suivante</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
