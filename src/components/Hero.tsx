import { ArrowDownRight, Box } from 'lucide-react';
import type { Work } from '../types';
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
  return (
    <section
      id="top"
      className="relative mx-auto max-w-7xl px-5 pb-16 pt-10 sm:px-8 sm:pb-24 sm:pt-14 lg:px-12 lg:pb-28 lg:pt-16"
    >
      <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-14">
        <div className="animate-fade-in-up lg:col-span-6">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
            {tagline || 'Huile sur toile & aquarelle'}
          </p>

          <h1 className="mt-4 font-serif text-5xl font-medium leading-[1.02] tracking-[-0.02em] text-ink sm:text-6xl lg:text-[72px]">
            {artistName}
          </h1>

          <p className="mt-6 max-w-lg text-base leading-relaxed text-muted sm:text-[17px]">
            Une peinture de lumière, d’eau et d’architectures silencieuses. Marines bretonnes,
            paysages en réserve et figures d’été — à parcourir ici en grand format, ou au fil des
            salles dans la galerie virtuelle.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3.5">
            <a
              id="hero-explore-works"
              href="#oeuvres"
              className="inline-flex items-center gap-2 border border-ink bg-ink px-6 py-3.5 text-sm font-medium text-surface transition-colors hover:border-accent hover:bg-accent"
            >
              <span>Explorer les œuvres</span>
              <ArrowDownRight className="h-4 w-4" strokeWidth={1.75} />
            </a>

            <button
              id="hero-open-gallery"
              type="button"
              onClick={onOpenGallery}
              className="inline-flex cursor-pointer items-center gap-2 border border-line-strong bg-surface px-6 py-3.5 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              <Box className="h-4 w-4" strokeWidth={1.65} />
              <span>Visiter la galerie 3D</span>
            </button>
          </div>

          <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-line pt-6">
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                Catalogue
              </dt>
              <dd className="mt-1 whitespace-nowrap font-serif text-2xl font-medium text-ink">
                {workCount} œuvres
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                Parcours
              </dt>
              <dd className="mt-1 whitespace-nowrap font-serif text-2xl font-medium text-ink">
                {roomCount} séries
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                Supports
              </dt>
              <dd className="mt-1 whitespace-nowrap font-serif text-2xl font-medium text-ink">
                Huile &amp; papier
              </dd>
            </div>
          </dl>
        </div>

        {featuredWork && (
          <div className="animate-fade-in lg:col-span-6 lg:pl-6">
            <figure className="group">
              <button
                id="hero-featured-work"
                type="button"
                onClick={() => onSelectWork(featuredWork)}
                className="block w-full cursor-pointer border border-line bg-surface p-4 text-left shadow-[0_24px_60px_-28px_rgba(29,33,38,0.22)] transition-all duration-500 hover:border-line-strong hover:shadow-[0_32px_70px_-26px_rgba(29,33,38,0.28)] sm:p-6"
              >
                <ArtworkImage
                  work={featuredWork}
                  sizes="(max-width: 1024px) 100vw, 48vw"
                  priority
                  imgClassName="transition-transform duration-700 ease-out group-hover:scale-[1.02]"
                />
                <figcaption className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-line/70 pt-3.5">
                  <span className="font-serif text-xl font-medium text-ink group-hover:text-accent">
                    {featuredWork.title}
                  </span>
                  <span className="font-mono text-[11px] text-muted">
                    {featuredWork.medium}
                    {featuredWork.dimensions ? ` · ${featuredWork.dimensions}` : ''}
                  </span>
                </figcaption>
              </button>
            </figure>
          </div>
        )}
      </div>
    </section>
  );
}
