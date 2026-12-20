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
      className="mx-auto flex max-w-[1440px] flex-col justify-between px-6 pb-12 pt-5 sm:px-10 sm:pb-16 sm:pt-7 lg:min-h-[calc(100svh-72px)] lg:px-14 lg:pb-10 lg:pt-6"
    >
      {/* Monumental quiet monograph masthead */}
      <div className="animate-fade-in-up grid grid-cols-1 items-end gap-5 border-b border-line pb-5 lg:grid-cols-12 lg:pb-6">
        <div className="lg:col-span-8">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
            {tagline || 'Huile sur toile & aquarelle'} — {workCount} œuvres · {roomCount} séries
          </p>
          <h1 className="mt-2 font-serif text-[clamp(3rem,7.2vw,6.2rem)] font-normal leading-[0.94] tracking-[-0.028em] text-ink">
            {artistName}
          </h1>
        </div>

        <div className="flex flex-col gap-3.5 lg:col-span-4 lg:items-end lg:pb-1.5 lg:text-right">
          <p className="max-w-sm text-[14px] leading-relaxed text-muted">
            Peintures de lumière, d’eau et d’architectures silencieuses — à parcourir à cru sur le
            papier, ou dans la galerie virtuelle.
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

      {/* Featured painting completely visible above the fold on 1440×900 with its museum caption */}
      {featuredWork && (
        <figure className="animate-fade-in mt-7 flex flex-1 flex-col items-center justify-center lg:mt-6">
          <button
            id="hero-featured-work"
            type="button"
            onClick={() => onSelectWork(featuredWork)}
            className="group flex w-full cursor-pointer flex-col items-center text-left"
          >
            <div
              className="w-full max-w-[min(560px,55vh)] overflow-hidden lg:max-w-[min(600px,54vh)]"
            >
              <ArtworkImage
                work={featuredWork}
                sizes="(max-width: 768px) 92vw, 560px"
                priority
                bleedCrop
                imgClassName="transition-transform duration-[900ms] ease-out group-hover:scale-[1.05]"
              />
            </div>

            <figcaption className="mt-3.5 flex w-full max-w-[min(560px,55vh)] flex-wrap items-baseline justify-between gap-x-5 gap-y-1 lg:max-w-[min(600px,54vh)]">
              <span className="font-serif text-[20px] font-normal text-ink transition-colors group-hover:text-accent">
                {featuredWork.title}
              </span>
              <span className="font-mono text-[10.5px] text-muted">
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
