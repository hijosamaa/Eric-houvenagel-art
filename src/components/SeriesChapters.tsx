import type { MediumCategory, RoomMeta, Work } from '../types';
import { formatYear, getMediumCategory } from '../lib/data';
import { useReveal } from '../hooks/useReveal';
import { ArtworkImage } from './ArtworkImage';

interface SeriesChaptersProps {
  rooms: RoomMeta[];
  works: Work[];
  activeMedium: MediumCategory;
  onMediumChange: (medium: MediumCategory) => void;
  onSelectWork: (work: Work) => void;
  onVisitRoom3D: (roomId: string) => void;
  onVisitWork3D?: (workId: string) => void;
}

const MEDIUM_OPTIONS: { value: MediumCategory; label: string }[] = [
  { value: 'all', label: 'Toutes' },
  { value: 'huile', label: 'Huiles' },
  { value: 'aquarelle', label: 'Aquarelles' },
];

function ArtworkPlate({
  work,
  sizes,
  onSelect,
  onVisitWork3D,
}: {
  work: Work;
  sizes: string;
  onSelect: (work: Work) => void;
  onVisitWork3D?: (workId: string) => void;
}) {
  const { ref, visible } = useReveal<HTMLElement>(0.1);
  const year = formatYear(work);

  return (
    <figure
      ref={ref}
      className={`reveal group ${visible ? 'reveal-visible' : ''}`}
    >
      <button
        type="button"
        onClick={() => onSelect(work)}
        className="block w-full cursor-pointer text-left"
        aria-label={`Voir en grand : ${work.title}`}
      >
        <div className="border border-line bg-wall p-2.5 transition-all duration-500 group-hover:border-ink/40 group-hover:shadow-[0_14px_30px_-20px_rgba(30,29,27,0.28)] sm:p-3">
          <ArtworkImage
            work={work}
            sizes={sizes}
            bleedCrop={getMediumCategory(work.medium) === 'huile'}
            imgClassName={
              getMediumCategory(work.medium) === 'huile'
                ? 'transition-transform duration-[900ms] ease-out group-hover:scale-[1.055]'
                : 'transition-transform duration-[900ms] ease-out group-hover:scale-[1.028]'
            }
          />
        </div>
      </button>
      <figcaption className="mt-3.5 flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => onSelect(work)}
          className="flex cursor-pointer flex-col gap-0.5 text-left"
        >
          <span className="font-serif text-[21px] leading-snug text-ink transition-colors duration-300 group-hover:text-accent">
            {work.title}
            {year ? <span className="text-muted">, {year}</span> : null}
          </span>
          <span className="text-[13px] leading-relaxed text-muted">
            {work.medium}
            {work.dimensions ? ` · ${work.dimensions}` : ''}
          </span>
        </button>

        {onVisitWork3D && (
          <button
            type="button"
            onClick={() => onVisitWork3D(work.id)}
            aria-label={`Voir « ${work.title} » dans la galerie 3D`}
            className="mt-1 hidden shrink-0 cursor-pointer items-center gap-1 text-[12px] tracking-[0.04em] text-muted opacity-0 transition-all duration-300 hover:text-accent focus-visible:opacity-100 group-hover:opacity-100 md:inline-flex"
          >
            <span>Voir en 3D</span>
            <span aria-hidden="true">→</span>
          </button>
        )}
      </figcaption>
    </figure>
  );
}

/** Asymmetric museum wall hanging rhythm preserving true aspect ratios. */
function ChapterGrid({
  works,
  reversed,
  onSelectWork,
  onVisitWork3D,
}: {
  works: Work[];
  reversed: boolean;
  onSelectWork: (work: Work) => void;
  onVisitWork3D?: (workId: string) => void;
}) {
  if (works.length === 1) {
    return (
      <div className="mx-auto max-w-[680px]">
        <ArtworkPlate
          work={works[0]}
          sizes="(max-width: 768px) 100vw, 680px"
          onSelect={onSelectWork}
          onVisitWork3D={onVisitWork3D}
        />
      </div>
    );
  }

  if (works.length === 2) {
    return (
      <div className="grid items-start gap-10 md:grid-cols-12 md:gap-12">
        <div className={reversed ? 'md:col-span-5 md:mt-14' : 'md:col-span-7'}>
          <ArtworkPlate
            work={works[0]}
            sizes={reversed ? '(max-width: 768px) 100vw, 40vw' : '(max-width: 768px) 100vw, 56vw'}
            onSelect={onSelectWork}
            onVisitWork3D={onVisitWork3D}
          />
        </div>
        <div className={reversed ? 'md:col-span-7' : 'md:col-span-5 md:mt-14'}>
          <ArtworkPlate
            work={works[1]}
            sizes={reversed ? '(max-width: 768px) 100vw, 56vw' : '(max-width: 768px) 100vw, 40vw'}
            onSelect={onSelectWork}
            onVisitWork3D={onVisitWork3D}
          />
        </div>
      </div>
    );
  }

  const [lead, ...rest] = works;
  return (
    <div className="space-y-14 sm:space-y-16">
      <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
        <div className={reversed ? 'lg:order-2 lg:col-span-7' : 'lg:col-span-7'}>
          <ArtworkPlate
            work={lead}
            sizes="(max-width: 1024px) 100vw, 58vw"
            onSelect={onSelectWork}
            onVisitWork3D={onVisitWork3D}
          />
        </div>
        <div className={`grid gap-10 sm:grid-cols-2 lg:grid-cols-1 lg:gap-12 ${reversed ? 'lg:order-1 lg:col-span-5' : 'lg:col-span-5'}`}>
          {rest.slice(0, 2).map((w) => (
            <ArtworkPlate
              key={w.id}
              work={w}
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 40vw"
              onSelect={onSelectWork}
              onVisitWork3D={onVisitWork3D}
            />
          ))}
        </div>
      </div>

      {rest.length > 2 && (
        <div className="grid items-start gap-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-12">
          {rest.slice(2).map((w, idx) => (
            <div key={w.id} className={idx % 2 === 1 ? 'sm:mt-10 lg:mt-12' : ''}>
              <ArtworkPlate
                work={w}
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 32vw"
                onSelect={onSelectWork}
                onVisitWork3D={onVisitWork3D}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SeriesChapters({
  rooms,
  works,
  activeMedium,
  onMediumChange,
  onSelectWork,
  onVisitRoom3D,
  onVisitWork3D,
}: SeriesChaptersProps) {
  const filteredWorks =
    activeMedium === 'all'
      ? works
      : works.filter((w) => getMediumCategory(w.medium) === activeMedium);

  const chapters = rooms
    .map((room, index) => ({
      room,
      chapterNumber: String(index + 1).padStart(2, '0'),
      items: filteredWorks.filter((w) => w.room === room.id),
    }))
    .filter((ch) => ch.items.length > 0);

  return (
    <section id="oeuvres" className="border-t border-line bg-bg">
      <div className="mx-auto max-w-[1360px] px-6 py-16 sm:px-10 sm:py-24 lg:px-14">
        <div className="flex flex-col gap-8 border-b border-line pb-10 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[13px] uppercase tracking-[0.2em] text-muted">
              Parcours d’exposition
            </p>
            <h2 className="mt-3 font-serif text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.06] tracking-[-0.015em] text-ink">
              Les séries
            </h2>
          </div>

          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-10">
            <div role="tablist" aria-label="Filtrer par technique" className="flex items-center gap-6">
              {MEDIUM_OPTIONS.map((opt) => {
                const isActive = activeMedium === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onMediumChange(opt.value)}
                    className={`relative flex min-h-[44px] cursor-pointer items-center text-[14px] transition-colors ${
                      isActive ? 'font-medium text-accent' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {opt.label}
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-1.5 left-0 right-0 h-px bg-accent"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <p className="text-[14px] text-muted tabular-nums">
              {filteredWorks.length} {filteredWorks.length > 1 ? 'œuvres' : 'œuvre'}
            </p>
          </div>
        </div>

        <nav
          aria-label="Accès rapide aux séries"
          className="flex flex-wrap items-center gap-x-8 gap-y-2 border-b border-line py-3"
        >
          {chapters.map((ch) => (
            <button
              key={ch.room.id}
              type="button"
              onClick={() => {
                document.getElementById(`serie-${ch.room.id}`)?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-[14px] text-muted transition-colors hover:text-ink"
            >
              <span className="text-[12px] tracking-[0.14em] tabular-nums">{ch.chapterNumber}</span>
              <span>{ch.room.name}</span>
            </button>
          ))}
        </nav>

        <div className="divide-y divide-line">
          {chapters.map((ch, idx) => (
            <article
              key={ch.room.id}
              id={`serie-${ch.room.id}`}
              className="scroll-mt-24 py-16 sm:py-24"
            >
              <div className="mb-12 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="text-[13px] tracking-[0.18em] text-muted tabular-nums">
                    {ch.chapterNumber} / {String(rooms.length).padStart(2, '0')}
                    <span className="mx-3 text-line">—</span>
                    {ch.items.length} {ch.items.length > 1 ? 'œuvres' : 'œuvre'}
                  </p>
                  <h3 className="mt-2.5 font-serif text-[clamp(2rem,3.4vw,3rem)] leading-[1.08] tracking-[-0.015em] text-ink">
                    {ch.room.name}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => onVisitRoom3D(ch.room.id)}
                  className="inline-flex min-h-[44px] w-fit cursor-pointer items-center gap-2.5 border border-line px-5 text-[14px] text-ink transition-colors duration-300 hover:border-accent hover:text-accent"
                >
                  <span>Visiter cette salle en 3D</span>
                  <span aria-hidden="true">→</span>
                </button>
              </div>

              <ChapterGrid
                works={ch.items}
                reversed={idx % 2 === 1}
                onSelectWork={onSelectWork}
                onVisitWork3D={onVisitWork3D}
              />
            </article>
          ))}
        </div>

        {chapters.length === 0 && (
          <div className="py-20 text-center">
            <p className="font-serif text-2xl text-ink">Aucune œuvre pour ce filtre</p>
            <button
              type="button"
              onClick={() => onMediumChange('all')}
              className="mt-6 inline-flex min-h-[44px] cursor-pointer items-center border border-ink px-6 text-[14px] text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Afficher toutes les œuvres
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
