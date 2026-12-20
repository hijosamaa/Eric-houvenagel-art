import { useState } from 'react';
import type { Work } from '../types';
import { getMediumCategory } from '../lib/data';
import { ArtworkImage } from './ArtworkImage';

interface HeroProps {
  artistName: string;
  featuredWorks: Work[];
  onSelectWork: (work: Work) => void;
  onOpenGallery: () => void;
}

export function Hero({
  artistName,
  featuredWorks,
  onSelectWork,
  onOpenGallery,
}: HeroProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const activeWork = featuredWorks[activeIdx] ?? featuredWorks[0];

  return (
    <section
      id="top"
      className="mx-auto flex max-w-7xl items-center px-6 py-12 sm:px-10 sm:py-16 lg:min-h-[calc(100svh-72px)] lg:px-12 lg:py-12"
    >
      <div className="grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
        {/* Left column: calm, dignified, direct */}
        <div className="animate-fade-in-up lg:col-span-5">
          <h1 className="font-serif text-[clamp(2.85rem,5.2vw,4.25rem)] font-normal leading-[1.04] tracking-[-0.02em] text-ink">
            {artistName}
          </h1>

          <p className="mt-3 text-[18px] font-normal text-muted">
            Huile sur toile et aquarelle
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3.5">
            <a
              id="hero-explore-works"
              href="#oeuvres"
              className="inline-flex items-center justify-center rounded-[3px] bg-ink px-6 py-3 text-[15px] font-medium text-white transition-colors hover:bg-[#2C2C2C]"
            >
              Voir les œuvres
            </a>
            <button
              id="hero-open-gallery"
              type="button"
              onClick={onOpenGallery}
              className="inline-flex cursor-pointer items-center justify-center rounded-[3px] border border-line-strong bg-white px-6 py-3 text-[15px] font-medium text-ink transition-colors hover:border-ink"
            >
              Visiter la galerie 3D
            </button>
          </div>
        </div>

        {/* Right column: huge unframed artwork + 3 clean selector thumbnails */}
        {activeWork && (
          <div className="animate-fade-in lg:col-span-7">
            <figure className="flex flex-col items-center lg:items-end">
              <button
                id="hero-featured-work"
                type="button"
                onClick={() => onSelectWork(activeWork)}
                className="group w-full max-w-[540px] cursor-pointer text-left"
              >
                <div className="mx-auto w-full overflow-hidden">
                  <ArtworkImage
                    key={activeWork.id}
                    work={activeWork}
                    sizes="(max-width: 1024px) 92vw, 540px"
                    priority
                    bleedCrop={getMediumCategory(activeWork.medium) !== 'aquarelle'}
                    className="max-h-[60vh] w-full"
                    imgClassName="transition-transform duration-700 ease-out group-hover:scale-[1.035]"
                  />
                </div>
                <figcaption className="mt-3 text-center text-[14px] text-muted">
                  <span className="font-serif text-[16px] text-ink">{activeWork.title}</span>
                  <span>
                    {' '}
                    — {activeWork.medium}
                    {activeWork.dimensions ? `, ${activeWork.dimensions}` : ''}
                  </span>
                </figcaption>
              </button>

              {featuredWorks.length > 1 && (
                <div
                  className="mt-4 flex w-full max-w-[540px] items-center justify-center gap-3"
                  role="tablist"
                  aria-label="Sélection d’œuvres phares"
                >
                  {featuredWorks.map((w, i) => {
                    const isActive = i === activeIdx;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={`Afficher ${w.title}`}
                        onClick={() => setActiveIdx(i)}
                        className={`cursor-pointer pb-1.5 transition-opacity ${
                          isActive
                            ? 'border-b-2 border-ink opacity-100'
                            : 'border-b-2 border-transparent opacity-60 hover:opacity-95'
                        }`}
                      >
                        <div className="h-14 w-14 overflow-hidden bg-surface-soft">
                          <ArtworkImage
                            work={w}
                            sizes="56px"
                            bleedCrop={getMediumCategory(w.medium) !== 'aquarelle'}
                            className="h-full w-full"
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </figure>
          </div>
        )}
      </div>
    </section>
  );
}
