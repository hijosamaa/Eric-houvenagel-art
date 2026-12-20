import { ArrowUpRight } from 'lucide-react';
import type { MediumCategory, RoomMeta, Work } from '../types';
import { getMediumCategory, getRoomName } from '../lib/data';
import { useReveal } from '../hooks/useReveal';
import { ArtworkImage } from './ArtworkImage';

interface CatalogueProps {
  works: Work[];
  rooms: RoomMeta[];
  activeRoom: string;
  activeMedium: MediumCategory;
  viewMode: 'grid' | 'grouped';
  onRoomChange: (roomId: string) => void;
  onMediumChange: (medium: MediumCategory) => void;
  onViewModeChange: (mode: 'grid' | 'grouped') => void;
  onSelectWork: (work: Work) => void;
}

function EditorialWork({
  work,
  index,
  total,
  roomName,
  onSelect,
  className = '',
  sizes = '(max-width: 768px) 100vw, 50vw',
}: {
  work: Work;
  index: number;
  total: number;
  roomName: string;
  onSelect: (w: Work) => void;
  className?: string;
  sizes?: string;
}) {
  const isWatercolor = getMediumCategory(work.medium) === 'aquarelle';
  const { ref, visible } = useReveal<HTMLElement>(0.1);

  return (
    <article
      ref={ref}
      className={`group transition-all duration-[800ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
      } ${className}`}
    >
      <button
        type="button"
        onClick={() => onSelect(work)}
        className="block w-full cursor-pointer text-left"
      >
        <div className={isWatercolor ? 'bg-surface-warm/55 p-6 sm:p-9' : ''}>
          <ArtworkImage
            work={work}
            sizes={sizes}
            bleedCrop={!isWatercolor}
            imgClassName={`transition-transform duration-[900ms] ease-out ${
              !isWatercolor ? 'group-hover:scale-[1.05]' : 'group-hover:scale-[1.022]'
            }`}
          />
        </div>

        <div className="mt-3.5 flex items-baseline justify-between gap-4 border-b border-line/60 pb-2.5 transition-colors group-hover:border-ink/40">
          <div className="min-w-0">
            <h3 className="inline-flex items-center gap-1.5 font-serif text-[23px] font-normal leading-tight text-ink transition-colors group-hover:text-accent">
              <span>{work.title}</span>
              <ArrowUpRight
                className="h-3.5 w-3.5 opacity-0 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-80"
                strokeWidth={1.6}
              />
            </h3>
            <p className="mt-0.5 font-mono text-[10.5px] text-muted">
              {work.medium}
              {work.dimensions ? ` · ${work.dimensions}` : ''}
              <span className="mx-1.5 opacity-45">/</span>
              <span>{roomName}</span>
            </p>
          </div>
          <span className="shrink-0 font-mono text-[10px] tracking-[0.14em] text-muted/75">
            {String(index + 1).padStart(2, '0')}/{String(total).padStart(2, '0')}
          </span>
        </div>
      </button>
    </article>
  );
}

/**
 * Asymmetric art-book cadence across a 12-column grid (zero boxed cards, generous negative space).
 */
const EDITORIAL_SLOTS: { span: string; sizes: string }[] = [
  { span: 'lg:col-span-7', sizes: '(max-width: 1024px) 100vw, 56vw' },
  { span: 'lg:col-span-4 lg:col-start-9 lg:mt-20', sizes: '(max-width: 1024px) 100vw, 32vw' },
  { span: 'lg:col-span-5 lg:mt-4', sizes: '(max-width: 1024px) 100vw, 40vw' },
  { span: 'lg:col-span-6 lg:col-start-7 lg:-mt-4', sizes: '(max-width: 1024px) 100vw, 48vw' },
  { span: 'lg:col-span-4', sizes: '(max-width: 1024px) 100vw, 32vw' },
  { span: 'lg:col-span-7 lg:col-start-6 lg:mt-14', sizes: '(max-width: 1024px) 100vw, 56vw' },
];

export function Catalogue({
  works,
  rooms,
  activeRoom,
  activeMedium,
  viewMode,
  onRoomChange,
  onMediumChange,
  onViewModeChange,
  onSelectWork,
}: CatalogueProps) {
  const mediumOptions: { id: MediumCategory; label: string }[] = [
    { id: 'all', label: 'Toutes' },
    { id: 'huile', label: 'Huiles' },
    { id: 'aquarelle', label: 'Aquarelles' },
  ];

  const roomCount = (roomId: string) =>
    works.filter((w) => {
      const matchRoom = roomId === 'all' || w.room === roomId;
      const matchMedium = activeMedium === 'all' || getMediumCategory(w.medium) === activeMedium;
      return matchRoom && matchMedium;
    }).length;

  const filtered = works.filter((w) => {
    const matchRoom = activeRoom === 'all' || w.room === activeRoom;
    const matchMedium = activeMedium === 'all' || getMediumCategory(w.medium) === activeMedium;
    return matchRoom && matchMedium;
  });

  const sortedRooms = [...rooms].sort((a, b) => a.order - b.order);
  const hasOddTail = filtered.length > 1 && filtered.length % 2 === 1;

  return (
    <section id="oeuvres" className="border-t border-line py-20 sm:py-28 lg:py-36">
      <div className="mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-14">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-muted">
              Catalogue raisonné
            </p>
            <h2 className="mt-2 font-serif text-4xl font-normal tracking-[-0.02em] text-ink sm:text-6xl">
              Les œuvres
            </h2>
          </div>

          <p className="font-mono text-[11px] text-muted">
            {filtered.length} {filtered.length > 1 ? 'œuvres présentées' : 'œuvre présentée'}
          </p>
        </div>

        {/* Minimalist hairline typographic filters */}
        <div className="mt-10 flex flex-col gap-6 border-b border-line pb-5 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="flex flex-wrap items-center gap-x-6 gap-y-2.5"
            role="tablist"
            aria-label="Filtrer par série"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeRoom === 'all'}
              onClick={() => onRoomChange('all')}
              className={`cursor-pointer border-b pb-1 text-[13px] transition-colors ${
                activeRoom === 'all'
                  ? 'border-ink font-medium text-ink'
                  : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              Toutes
              <sup className="ml-1 font-mono text-[9.5px] text-muted">{roomCount('all')}</sup>
            </button>
            {sortedRooms.map((room) => {
              const active = activeRoom === room.id;
              return (
                <button
                  key={room.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onRoomChange(room.id)}
                  className={`cursor-pointer border-b pb-1 text-[13px] transition-colors ${
                    active
                      ? 'border-ink font-medium text-ink'
                      : 'border-transparent text-muted hover:text-ink'
                  }`}
                >
                  {room.name}
                  <sup className="ml-1 font-mono text-[9.5px] text-muted">{roomCount(room.id)}</sup>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[12.5px]">
            <div className="flex items-center gap-3.5" aria-label="Filtrer par technique">
              {mediumOptions.map((opt) => {
                const active = activeMedium === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onMediumChange(opt.id)}
                    className={`cursor-pointer transition-colors ${
                      active
                        ? 'font-medium text-accent underline underline-offset-4'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <span className="hidden h-3 w-px bg-line-strong sm:block" aria-hidden="true" />

            <div className="hidden items-center gap-3 sm:flex" aria-label="Disposition">
              <button
                type="button"
                onClick={() => onViewModeChange('grid')}
                className={`cursor-pointer font-mono text-[10.5px] uppercase tracking-[0.14em] transition-colors ${
                  viewMode === 'grid'
                    ? 'text-ink underline underline-offset-4'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Éditorial
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange('grouped')}
                className={`cursor-pointer font-mono text-[10.5px] uppercase tracking-[0.14em] transition-colors ${
                  viewMode === 'grouped'
                    ? 'text-ink underline underline-offset-4'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Par séries
              </button>
            </div>
          </div>
        </div>

        {/* Results */}
        {filtered.length === 0 ? (
          <div className="py-24 text-center">
            <p className="font-serif text-3xl font-normal text-ink">
              Aucune œuvre ne correspond à ces filtres.
            </p>
            <button
              type="button"
              onClick={() => {
                onRoomChange('all');
                onMediumChange('all');
              }}
              className="mt-6 cursor-pointer border-b border-ink pb-0.5 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Tout afficher
            </button>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="mt-16 grid grid-cols-1 items-start gap-x-8 gap-y-16 sm:grid-cols-2 lg:mt-20 lg:grid-cols-12 lg:gap-y-24">
            {filtered.map((work, i) => {
              const isClosingPlate = hasOddTail && i === filtered.length - 1;
              const slot = isClosingPlate
                ? {
                    span: 'sm:col-span-2 lg:col-span-6 lg:col-start-4 lg:mt-8',
                    sizes: '(max-width: 1024px) 92vw, 48vw',
                  }
                : EDITORIAL_SLOTS[i % EDITORIAL_SLOTS.length];
              return (
                <EditorialWork
                  key={work.id}
                  work={work}
                  index={works.findIndex((w) => w.id === work.id)}
                  total={works.length}
                  roomName={getRoomName(rooms, work.room)}
                  onSelect={onSelectWork}
                  className={slot.span}
                  sizes={slot.sizes}
                />
              );
            })}
          </div>
        ) : (
          <div className="mt-16 space-y-24">
            {sortedRooms
              .filter((r) => activeRoom === 'all' || activeRoom === r.id)
              .map((room) => {
                const roomWorks = filtered.filter((w) => w.room === room.id);
                if (roomWorks.length === 0) return null;
                return (
                  <div key={room.id}>
                    <div className="mb-10 flex items-baseline justify-between border-b border-line pb-3">
                      <h3 className="font-serif text-3xl font-normal text-ink sm:text-4xl">
                        {room.name}
                      </h3>
                      <span className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">
                        {roomWorks.length} {roomWorks.length > 1 ? 'œuvres' : 'œuvre'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 items-start gap-x-10 gap-y-16 sm:grid-cols-2 lg:grid-cols-3">
                      {roomWorks.map((work) => (
                        <EditorialWork
                          key={work.id}
                          work={work}
                          index={works.findIndex((w) => w.id === work.id)}
                          total={works.length}
                          roomName={room.name}
                          onSelect={onSelectWork}
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 31vw"
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>
    </section>
  );
}
