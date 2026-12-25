import { useState } from 'react';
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
  { value: 'huile', label: 'Huiles et acryliques' },
  { value: 'aquarelle', label: 'Aquarelles' },
];

function ArtworkCard({
  work,
  onSelect,
  onVisitWork3D,
}: {
  work: Work;
  onSelect: (work: Work) => void;
  onVisitWork3D?: (workId: string) => void;
}) {
  const { ref, visible } = useReveal<HTMLElement>(0.08);
  const year = formatYear(work);
  const isLandscapeOrSquare = work.ratio >= 1;

  return (
    <figure
      ref={ref}
      className={`reveal group flex flex-col ${visible ? 'reveal-visible' : ''}`}
    >
      <button
        type="button"
        onClick={() => onSelect(work)}
        className="block w-full cursor-pointer text-left"
        aria-label={`Voir en grand : ${work.title}`}
      >
        <div className="flex aspect-square w-full items-center justify-center bg-surface p-6 transition-colors duration-300 group-hover:bg-[#EFEFED] sm:p-8">
          <ArtworkImage
            work={work}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            bleedCrop={getMediumCategory(work.medium) === 'huile'}
            className={
              isLandscapeOrSquare
                ? 'w-full max-h-full plate-artwork-shadow'
                : 'h-full max-w-full plate-artwork-shadow'
            }
            imgClassName="transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />
        </div>
      </button>

      <figcaption className="mt-4 flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => onSelect(work)}
          className="flex min-w-0 cursor-pointer flex-col gap-0.5 text-left"
        >
          <span className="truncate text-[16px] font-medium leading-snug text-ink transition-colors duration-200 group-hover:text-accent">
            {work.title}
            {year ? <span className="font-normal text-muted">, {year}</span> : null}
          </span>
          <span className="text-[13.5px] leading-relaxed text-muted">
            {work.medium}
            {work.dimensions ? ` · ${work.dimensions}` : ''}
          </span>
        </button>

        {onVisitWork3D && (
          <button
            type="button"
            onClick={() => onVisitWork3D(work.id)}
            aria-label={`Voir « ${work.title} » dans la galerie 3D`}
            className="mt-0.5 hidden shrink-0 cursor-pointer items-center gap-1 text-[12.5px] font-medium text-muted opacity-0 transition-all duration-200 hover:text-accent focus-visible:opacity-100 group-hover:opacity-100 md:inline-flex"
          >
            <span>3D</span>
            <span aria-hidden="true">→</span>
          </button>
        )}
      </figcaption>
    </figure>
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
  const [activeRoomId, setActiveRoomId] = useState<string>('all');

  const mediumFiltered =
    activeMedium === 'all'
      ? works
      : works.filter((w) => getMediumCategory(w.medium) === activeMedium);

  const displayedWorks =
    activeRoomId === 'all'
      ? mediumFiltered
      : mediumFiltered.filter((w) => w.room === activeRoomId);

  const activeRoom = rooms.find((r) => r.id === activeRoomId);

  return (
    <section id="oeuvres" className="border-t border-line bg-bg">
      <div className="mx-auto max-w-[1360px] px-6 py-20 sm:px-10 sm:py-24 lg:px-14">
        {/* Clean 1-row header + compact segmented technique toggle */}
        <div className="flex flex-col gap-6 pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-serif text-[clamp(2rem,3.6vw,3rem)] font-medium leading-[1.06] tracking-[-0.03em] text-ink">
              Œuvres
            </h2>
            <p className="mt-1.5 text-[14px] text-muted tabular-nums">
              {displayedWorks.length} {displayedWorks.length > 1 ? 'œuvres' : 'œuvre'}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filtrer par technique"
            className="flex w-full items-center bg-surface p-1 sm:inline-flex sm:w-fit"
          >
            {MEDIUM_OPTIONS.map((opt) => {
              const isActive = activeMedium === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onMediumChange(opt.value)}
                  className={`min-h-[40px] flex-1 cursor-pointer whitespace-nowrap px-2.5 text-[12.5px] transition-all sm:flex-none sm:px-4 sm:text-[13.5px] ${
                    isActive
                      ? 'bg-white font-medium text-ink shadow-xs'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Single unified horizontal series tab bar with subtle mobile scroll fade */}
        <div className="flex flex-col justify-between gap-3 border-y border-line sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <div
              role="tablist"
              aria-label="Filtrer par série"
              className="flex items-center gap-6 overflow-x-auto pr-10 [scrollbar-width:none] sm:pr-0 [&::-webkit-scrollbar]:hidden"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeRoomId === 'all'}
                onClick={() => setActiveRoomId('all')}
                className={`relative flex min-h-[52px] shrink-0 cursor-pointer items-center whitespace-nowrap text-[14px] transition-colors ${
                  activeRoomId === 'all' ? 'font-medium text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                Toutes
                <span className="ml-1.5 text-[12px] text-muted tabular-nums">
                  {mediumFiltered.length}
                </span>
                {activeRoomId === 'all' && (
                  <span aria-hidden="true" className="absolute bottom-0 left-0 right-0 h-[2px] bg-ink" />
                )}
              </button>

              {rooms.map((room) => {
                const count = mediumFiltered.filter((w) => w.room === room.id).length;
                const isActive = activeRoomId === room.id;
                return (
                  <button
                    key={room.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveRoomId(room.id)}
                    className={`relative flex min-h-[52px] shrink-0 cursor-pointer items-center whitespace-nowrap text-[14px] transition-colors ${
                      isActive ? 'font-medium text-ink' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {room.name}
                    <span className="ml-1.5 text-[12px] text-muted tabular-nums">{count}</span>
                    {isActive && (
                      <span aria-hidden="true" className="absolute bottom-0 left-0 right-0 h-[2px] bg-ink" />
                    )}
                  </button>
                );
              })}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 right-0 top-0 w-10 bg-gradient-to-l from-bg to-transparent sm:hidden"
            />
          </div>

          {activeRoom && (
            <button
              type="button"
              onClick={() => onVisitRoom3D(activeRoom.id)}
              className="mb-2 inline-flex min-h-[40px] w-fit shrink-0 cursor-pointer items-center gap-1.5 text-[13.5px] font-medium text-accent transition-opacity hover:opacity-75 sm:mb-0"
            >
              <span>Visiter « {activeRoom.name} » en 3D</span>
              <span aria-hidden="true">→</span>
            </button>
          )}
        </div>

        {/* Strictly aligned 3-column museum wall grid */}
        {displayedWorks.length > 0 ? (
          <div className="mt-12 grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {displayedWorks.map((work) => (
              <ArtworkCard
                key={work.id}
                work={work}
                onSelect={onSelectWork}
                onVisitWork3D={onVisitWork3D}
              />
            ))}
          </div>
        ) : (
          <div className="py-24 text-center">
            <p className="font-serif text-xl font-medium text-ink">
              Aucune œuvre pour cette sélection
            </p>
            <button
              type="button"
              onClick={() => {
                onMediumChange('all');
                setActiveRoomId('all');
              }}
              className="mt-6 inline-flex min-h-[44px] cursor-pointer items-center border border-ink px-6 text-[14px] font-medium text-ink transition-colors hover:bg-surface"
            >
              Réinitialiser les filtres
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
