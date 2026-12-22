import { withBase } from '../lib/data';
import { useReveal } from '../hooks/useReveal';

interface RotundaBannerProps {
  workCount: number;
  roomCount: number;
  onOpenGallery: () => void;
}

/**
 * High-contrast dark obsidian architectural interlude showcasing the 3D Rotunda
 * between the bright white catalogue and the artist biography.
 */
export function RotundaBanner({ workCount, roomCount, onOpenGallery }: RotundaBannerProps) {
  const { ref, visible } = useReveal<HTMLElement>(0.12);

  return (
    <section
      ref={ref}
      id="rotonde"
      aria-label="Aperçu de la galerie virtuelle 3D"
      className="bg-[#141413] text-white"
    >
      <div
        className={`reveal mx-auto max-w-[1360px] px-6 py-24 sm:px-10 sm:py-32 lg:px-14 ${
          visible ? 'reveal-visible' : ''
        }`}
      >
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-7">
            <button
              type="button"
              onClick={onOpenGallery}
              aria-label="Entrer dans la galerie virtuelle 3D"
              className="group relative block w-full cursor-pointer overflow-hidden border border-white/12 bg-[#1D1D1B] text-left"
            >
              <div className="aspect-[16/10] w-full overflow-hidden">
                <img
                  src={withBase('og/rotonde-preview.webp')}
                  alt="Vue intérieure de la galerie circulaire virtuelle 3D — parquet chêne naturel huilé, cylindre central, plafond lumineux à spots encastrés, olivier, céramiques et tableaux encadrés"
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-[1100ms] ease-out group-hover:scale-[1.03]"
                />
              </div>
            </button>
          </div>

          <div className="lg:col-span-5">
            <p className="text-[12px] font-medium uppercase tracking-[0.18em] text-white/60">
              Galerie virtuelle 3D
            </p>
            <h2 className="mt-4 font-serif text-[clamp(2rem,3.6vw,3rem)] font-medium leading-[1.06] tracking-[-0.03em] text-white">
              Visiter l’exposition à échelle réelle
            </h2>
            <p className="mt-5 max-w-[38ch] text-[15.5px] leading-[1.7] text-white/72">
              Parcourez les {workCount} œuvres réparties en {roomCount} séries dans une rotonde lumineuse, sur ordinateur comme sur mobile.
            </p>

            <button
              type="button"
              onClick={onOpenGallery}
              className="mt-8 inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2.5 bg-white px-7 text-[14px] font-medium text-[#111111] transition-colors duration-200 hover:bg-[#E6E6E2]"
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
