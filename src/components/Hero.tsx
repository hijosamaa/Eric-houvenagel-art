import { ArrowDown, ArrowUpRight } from 'lucide-react';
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
      className="mx-auto max-w-[1440px] px-6 pb-20 pt-8 sm:px-10 sm:pb-28 sm:pt-12 lg:px-14 lg:pb-36 lg:pt-14"
    >
      {/* Monumental quiet monograph masthead */}
      <div className="animate-fade-in-up grid grid-cols-1 items-end gap-8 border-b border-line pb-8 lg:grid-cols-12 lg:pb-12">
        <div className="lg:col-span-8">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-muted">
            {tagline || 'Huile sur toile & aquarelle'} — {workCount} œuvres · {roomCount} séries
          </p>
          <h1 className="mt-3 font-serif text-[clamp(3.2rem,8.4vw,7.4rem)] font-normal leading-[0.94] tracking-[-0.028em] text-ink">
            {artistName}
          </h1>
        </div>

        <div className="flex flex-col gap-5 lg:col-span-4 lg:items-end lg:pb-2 lg:text-right">
          <p className="max-w-sm text-[14.5px] leading-relaxed text-muted">
            Peintures de lumière, d’eau et d’architectures silencieuses — à contempler ici à cru sur
            le papier, ou au fil des salles de la galerie virtuelle.
          </p>
          <div className="flex flex-wrap items-center gap-6 lg:justify-end">
            <a
              id="hero-explore-works"
              href="#oeuvres"
              className="group inline-flex items-center gap-1.5 border-b border-ink pb-0.5 text-[13px] font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              <span>Explorer le catalogue</span>
              <ArrowDown
                className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-y-0.5"
                strokeWidth={1.6}
              />
            </a>
            <button
              id="hero-open-gallery"
              type="button"
              onClick={onOpenGallery}
              className="group inline-flex cursor-pointer items-center gap-1.5 border-b border-accent pb-0.5 text-[13px] font-medium text-accent transition-colors hover:border-ink hover:text-ink"
            >
              <span>Visiter la galerie 3D</span>
              <ArrowUpRight
                className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                strokeWidth={1.6}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Featured painting resting bare on the alabaster ground — zero card box */}
      {featuredWork && (
        <figure className="animate-fade-in mt-12 sm:mt-16 lg:mt-20">
          <button
            id="hero-featured-work"
            type="button"
            onClick={() => onSelectWork(featuredWork)}
            className="group block w-full cursor-pointer text-left"
          >
            <div className="mx-auto max-w-[780px] overflow-hidden lg:max-w-[820px]">
              <ArtworkImage
                work={featuredWork}
                sizes="(max-width: 768px) 100vw, 820px"
                priority
                imgClassName="transition-transform duration-[900ms] ease-out group-hover:scale-[1.018]"
              />
            </div>

            <figcaption className="mx-auto mt-4 flex max-w-[820px] flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <span className="font-serif text-xl font-normal text-ink transition-colors group-hover:text-accent">
                {featuredWork.title}
              </span>
              <span className="font-mono text-[11px] text-muted">
                01 / {String(workCount).padStart(2, '0')} — {featuredWork.medium}
                {featuredWork.dimensions ? `, ${featuredWork.dimensions}` : ''}
              </span>
            </figcaption>
          </button>
        </figure>
      )}
    </section>
  );
}
