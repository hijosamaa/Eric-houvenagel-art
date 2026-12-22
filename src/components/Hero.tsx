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
  roomCount,
  onSelectWork,
  onOpenGallery,
}: HeroProps) {
  const year = featuredWork ? formatYear(featuredWork) : null;

  return (
    <section
      id="accueil"
      className="relative mx-auto flex min-h-[calc(100svh-72px)] max-w-[1360px] flex-col justify-center px-6 py-14 sm:px-10 sm:py-20 lg:px-14"
    >
      <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="order-2 lg:order-1 lg:col-span-5">
          <p className="text-[12.5px] uppercase tracking-[0.18em] text-muted sm:text-[13px] sm:tracking-[0.2em]">
            Catalogue &amp; Rotonde 3D&nbsp;·&nbsp;<span className="whitespace-nowrap">{workCount} œuvres</span>
          </p>

          <h1 className="mt-5 font-serif text-[clamp(3rem,6vw,5.25rem)] leading-[0.98] tracking-[-0.02em] text-ink">
            {artistName}
          </h1>

          <div className="mt-4 flex items-center gap-5">
            <p className="font-serif text-[clamp(1.45rem,2.4vw,2rem)] italic leading-snug text-ink/85">
              {tagline}
            </p>
            <span aria-hidden="true" className="hidden h-px w-14 bg-line sm:block" />
          </div>

          <p className="mt-6 max-w-[38ch] text-[15px] leading-[1.7] text-muted">
            Marines, architectures, paysages et figures présentés en {roomCount} chapitres ou dans une galerie circulaire lumineuse.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
            <a
              href="#oeuvres"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('oeuvres')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="inline-flex min-h-[48px] items-center justify-center bg-ink px-7 text-[14px] font-medium tracking-[0.02em] text-bg transition-colors duration-300 hover:bg-accent"
            >
              Explorer les œuvres
            </a>

            <button
              type="button"
              onClick={onOpenGallery}
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center border border-ink px-7 text-[14px] font-medium tracking-[0.02em] text-ink transition-colors duration-300 hover:border-accent hover:text-accent"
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
              <div className="gallery-frame-shadow mx-auto max-w-[640px] border border-line bg-wall p-3 transition-transform duration-700 ease-out group-hover:-translate-y-1 sm:p-4">
                <ArtworkImage
                  work={featuredWork}
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  priority
                  bleedCrop
                  imgClassName="transition-transform duration-[900ms] ease-out group-hover:scale-[1.05]"
                />
              </div>

              <figcaption className="mx-auto mt-4 flex max-w-[640px] flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-line/70 pt-3">
                <span className="font-serif text-[20px] leading-snug text-ink transition-colors group-hover:text-accent">
                  {featuredWork.title}
                  {year ? <span className="text-muted">, {year}</span> : null}
                </span>
                <span className="text-[13px] text-muted">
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
