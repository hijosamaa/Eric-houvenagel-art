import { withBase } from '../lib/data';
import { useReveal } from '../hooks/useReveal';

interface RotundaBannerProps {
  workCount: number;
  roomCount: number;
  onOpenGallery: () => void;
}

/**
 * Editorial architectural interlude showcasing the real upgraded 3D Rotunda
 * between the catalogue chapters and the artist biography.
 */
export function RotundaBanner({ workCount, roomCount, onOpenGallery }: RotundaBannerProps) {
  const { ref, visible } = useReveal<HTMLElement>(0.12);

  return (
    <section
      ref={ref}
      id="rotonde"
      aria-label="Aperçu de la galerie virtuelle 3D"
      className="border-t border-line bg-surface"
    >
      <div
        className={`reveal mx-auto max-w-[1360px] px-6 py-20 sm:px-10 sm:py-28 lg:px-14 ${
          visible ? 'reveal-visible' : ''
        }`}
      >
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-7">
            <button
              type="button"
              onClick={onOpenGallery}
              aria-label="Entrer dans la galerie virtuelle 3D"
              className="group relative block w-full cursor-pointer overflow-hidden border border-line bg-wall text-left"
            >
              <div className="gallery-frame-shadow aspect-[16/10] w-full overflow-hidden bg-[#EAE3D7]">
                <img
                  src={withBase('og/rotonde-preview.webp')}
                  alt="Vue intérieure de la galerie circulaire virtuelle 3D — parquet chêne clair, oliviers et tableaux encadrés"
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-[1100ms] ease-out group-hover:scale-[1.035]"
                />
              </div>
              <span className="pointer-events-none absolute bottom-4 right-4 inline-flex min-h-[38px] items-center gap-2 border border-line bg-bg/92 px-3.5 text-[12.5px] uppercase tracking-[0.14em] text-ink backdrop-blur-sm transition-colors group-hover:border-ink group-hover:text-accent">
                Visite 3D interactive →
              </span>
            </button>
          </div>

          <div className="lg:col-span-5">
            <p className="text-[12.5px] uppercase tracking-[0.2em] text-muted">
              Galerie virtuelle · Lumière du jour
            </p>
            <h2 className="mt-4 font-serif text-[clamp(2.2rem,4vw,3.35rem)] leading-[1.06] tracking-[-0.015em] text-ink">
              Déambuler au cœur des œuvres
            </h2>
            <p className="mt-5 max-w-[40ch] text-[15px] leading-[1.75] text-muted">
              Une rotonde lumineuse où les {workCount} tableaux répartis en {roomCount} séries se découvrent à hauteur de regard, autour d’un jardin d’oliviers et d’une bibliothèque de monographies.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line/80 pt-5 text-[13px] text-muted">
              <span>{workCount} œuvres accrochées</span>
              <span aria-hidden="true" className="text-line">·</span>
              <span>PC &amp; mobile</span>
              <span aria-hidden="true" className="text-line">·</span>
              <span>Navigation guidée ou libre</span>
            </div>

            <button
              type="button"
              onClick={onOpenGallery}
              className="mt-8 inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2.5 bg-ink px-7 text-[14px] font-medium tracking-[0.02em] text-bg transition-colors duration-300 hover:bg-accent"
            >
              <span>Entrer dans la galerie 3D</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
