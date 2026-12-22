import type { Work } from '../types';
import { formatYear } from '../lib/data';
import { ArtworkImage } from './ArtworkImage';

interface HeroProps {
  artistName: string;
  tagline: string;
  featuredWork: Work | undefined;
  workCount: number;
  roomCount: number;
  onSelectWork: (work: Work) => void;
  onOpenGallery: () => void;
}

export function Hero({
  artistName,
  tagline,
  featuredWork,
  workCount,
  onSelectWork,
  onOpenGallery,
}: HeroProps) {
  const year = featuredWork ? formatYear(featuredWork) : null;

  return (
    <section
      id="accueil"
      className="relative mx-auto flex min-h-[calc(100svh-72px)] max-w-[1360px] flex-col justify-center bg-bg px-6 py-14 sm:px-10 sm:py-20 lg:px-14"
    >
      <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="order-2 lg:order-1 lg:col-span-5">
          <p className="text-[12px] font-medium uppercase tracking-[0.16em] text-muted">
            {tagline}&nbsp;·&nbsp;<span className="whitespace-nowrap">{workCount} œuvres</span>
          </p>

          <h1 className="mt-4 font-serif text-[clamp(2.8rem,5.4vw,4.6rem)] font-medium leading-[1.02] tracking-[-0.035em] text-ink">
            {artistName}
          </h1>

          <p className="mt-5 max-w-[36ch] text-[16px] leading-[1.65] text-muted">
            Marines, paysages, figures et architectures à explorer en catalogue ou dans une rotonde virtuelle 3D.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <a
              href="#oeuvres"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('oeuvres')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="inline-flex min-h-[48px] items-center justify-center bg-ink px-7 text-[14px] font-medium text-white transition-colors duration-200 hover:bg-accent"
            >
              Voir les œuvres
            </a>

            <button
              type="button"
              onClick={onOpenGallery}
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center border border-ink px-7 text-[14px] font-medium text-ink transition-colors duration-200 hover:bg-surface"
            >
              Entrer dans la galerie 3D
            </button>
          </div>
        </div>

        {featuredWork && (
          <figure className="order-1 lg:order-2 lg:col-span-7">
            <button
              type="button"
              onClick={() => onSelectWork(featuredWork)}
              className="group block w-full cursor-pointer text-left"
              aria-label={`Voir en grand : ${featuredWork.title}`}
            >
              <div className="gallery-frame-shadow mx-auto max-w-[600px] transition-transform duration-700 ease-out group-hover:-translate-y-1">
                <ArtworkImage
                  work={featuredWork}
                  sizes="(max-width: 1024px) 100vw, 48vw"
                  priority
                  bleedCrop
                  imgClassName="transition-transform duration-[900ms] ease-out group-hover:scale-[1.03]"
                />
              </div>

              <figcaption className="mx-auto mt-4 flex max-w-[600px] flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-line pt-3">
                <span className="text-[15px] font-medium text-ink transition-colors group-hover:text-accent">
                  {featuredWork.title}
                  {year ? <span className="font-normal text-muted">, {year}</span> : null}
                </span>
                <span className="text-[13.5px] text-muted">
                  {featuredWork.medium}
                  {featuredWork.dimensions ? ` · ${featuredWork.dimensions}` : ''}
                </span>
              </figcaption>
            </button>
          </figure>
        )}
      </div>
    </section>
  );
}
