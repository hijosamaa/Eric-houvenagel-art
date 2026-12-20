import { LayoutGrid, Rows3 } from 'lucide-react';
import type { MediumCategory, RoomMeta, Work } from '../types';
import { getMediumCategory, getRoomName } from '../lib/data';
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

function WorkCard({
  work,
  roomName,
  onSelect,
}: {
  work: Work;
  roomName: string;
  onSelect: (w: Work) => void;
}) {
  const isWatercolor = getMediumCategory(work.medium) === 'aquarelle';

  return (
    <article className="group break-inside-avoid">
      <button
        type="button"
        onClick={() => onSelect(work)}
        className="block w-full cursor-pointer text-left"
      >
        <div
          className={`border border-line bg-surface transition-all duration-300 group-hover:border-line-strong group-hover:shadow-[0_18px_40px_-24px_rgba(29,33,38,0.24)] ${
            isWatercolor ? 'p-4 sm:p-5' : 'p-2.5 sm:p-3'
          }`}
        >
          <ArtworkImage
            work={work}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            imgClassName="transition-transform duration-700 ease-out group-hover:scale-[1.025]"
          />
        </div>

        <div className="mt-3 flex items-baseline justify-between gap-3">
          <h3 className="font-serif text-[21px] font-medium leading-tight text-ink transition-colors group-hover:text-accent">
            {work.title}
          </h3>
          {work.dimensions && (
            <span className="shrink-0 font-mono text-[10.5px] text-muted">{work.dimensions}</span>
          )}
        </div>
        <p className="mt-0.5 text-[13px] text-muted">
          {work.medium}
          <span className="mx-1.5 text-line-strong">·</span>
          <span>{roomName}</span>
        </p>
      </button>
    </article>
  );
}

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
    { id: 'all', label: 'Toutes techniques' },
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

  return (
    <section
      id="oeuvres"
      className="border-t border-line bg-surface/60 py-16 sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col justify-between gap-6 border-b border-line pb-8 lg:flex-row lg:items-end">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
              Catalogue complet
            </p>
            <h2 className="mt-2 font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
              Les œuvres
            </h2>
          </div>

          <p className="font-mono text-[12px] text-muted">
            {filtered.length} {filtered.length > 1 ? 'œuvres affichées' : 'œuvre affichée'}
          </p>
        </div>

        {/* Filters */}
        <div className="mt-7 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filtrer par série">
            <button
              type="button"
              role="tab"
              aria-selected={activeRoom === 'all'}
              onClick={() => onRoomChange('all')}
              className={`cursor-pointer border px-3.5 py-2 text-[12.5px] font-medium transition-colors ${
                activeRoom === 'all'
                  ? 'border-ink bg-ink text-surface'
                  : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink'
              }`}
            >
              Toutes <span className="ml-1 font-mono text-[11px] opacity-70">{roomCount('all')}</span>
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
                  className={`cursor-pointer border px-3.5 py-2 text-[12.5px] font-medium transition-colors ${
                    active
                      ? 'border-ink bg-ink text-surface'
                      : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink'
                  }`}
                >
                  {room.name}{' '}
                  <span className="ml-1 font-mono text-[11px] opacity-70">{roomCount(room.id)}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center border border-line bg-surface p-0.5">
              {mediumOptions.map((opt) => {
                const active = activeMedium === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onMediumChange(opt.id)}
                    className={`cursor-pointer px-3 py-1.5 text-[12px] font-medium transition-colors ${
                      active ? 'bg-surface-warm text-ink' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="hidden items-center border border-line bg-surface p-0.5 sm:flex">
              <button
                type="button"
                aria-label="Vue grille libre"
                title="Vue grille libre"
                onClick={() => onViewModeChange('grid')}
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center transition-colors ${
                  viewMode === 'grid' ? 'bg-surface-warm text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                <LayoutGrid className="h-4 w-4" strokeWidth={1.6} />
              </button>
              <button
                type="button"
                aria-label="Vue par séries"
                title="Vue par séries"
                onClick={() => onViewModeChange('grouped')}
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center transition-colors ${
                  viewMode === 'grouped' ? 'bg-surface-warm text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                <Rows3 className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>
          </div>
        </div>

        {/* Results */}
        {filtered.length === 0 ? (
          <div className="mt-16 border border-line bg-paper px-6 py-14 text-center">
            <p className="font-serif text-2xl text-ink">Aucune œuvre pour ces filtres.</p>
            <button
              type="button"
              onClick={() => {
                onRoomChange('all');
                onMediumChange('all');
              }}
              className="mt-5 cursor-pointer border border-ink px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-ink hover:text-surface"
            >
              Réinitialiser les filtres
            </button>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="mt-12 columns-1 gap-8 space-y-10 sm:columns-2 lg:columns-3">
            {filtered.map((work) => (
              <WorkCard
                key={work.id}
                work={work}
                roomName={getRoomName(rooms, work.room)}
                onSelect={onSelectWork}
              />
            ))}
          </div>
        ) : (
          <div className="mt-12 space-y-16">
            {sortedRooms
              .filter((r) => activeRoom === 'all' || activeRoom === r.id)
              .map((room) => {
                const roomWorks = filtered.filter((w) => w.room === room.id);
                if (roomWorks.length === 0) return null;
                return (
                  <div key={room.id}>
                    <div className="mb-8 flex items-baseline justify-between border-b border-line pb-3">
                      <h3 className="font-serif text-3xl font-medium text-ink">{room.name}</h3>
                      <span className="font-mono text-[11px] uppercase tracking-[0.15em] text-muted">
                        {roomWorks.length} {roomWorks.length > 1 ? 'œuvres' : 'œuvre'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 items-start gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                      {roomWorks.map((work) => (
                        <WorkCard
                          key={work.id}
                          work={work}
                          roomName={room.name}
                          onSelect={onSelectWork}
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
