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

function ArtworkCard({
  work,
  roomName,
  onSelect,
}: {
  work: Work;
  roomName: string;
  onSelect: (w: Work) => void;
}) {
  const isWatercolor = getMediumCategory(work.medium) === 'aquarelle';
  const { ref, visible } = useReveal<HTMLElement>(0.08);
  const meta = [work.medium, work.dimensions].filter(Boolean).join(', ');

  return (
    <article
      ref={ref}
      className={`group transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-5 opacity-0'
      }`}
    >
      <button
        type="button"
        onClick={() => onSelect(work)}
        className="block w-full cursor-pointer text-left"
      >
        <div className={isWatercolor ? 'bg-surface-soft p-5 sm:p-6' : ''}>
          <ArtworkImage
            work={work}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 32vw"
            bleedCrop={!isWatercolor}
            imgClassName={`transition-transform duration-700 ease-out ${
              !isWatercolor ? 'group-hover:scale-[1.045]' : 'group-hover:scale-[1.02]'
            }`}
          />
        </div>

        <h3 className="mt-3.5 font-serif text-[21px] font-normal leading-snug text-ink transition-colors group-hover:text-muted">
          {work.title}
        </h3>
        <p className="mt-0.5 text-[14px] text-muted">
          {meta || roomName}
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
  onSelectWork,
}: CatalogueProps) {
  const mediumOptions: { id: MediumCategory; label: string }[] = [
    { id: 'all', label: 'Toutes techniques' },
    { id: 'huile', label: 'Huiles' },
    { id: 'aquarelle', label: 'Aquarelles' },
  ];

  const filtered = works.filter((w) => {
    const matchRoom = activeRoom === 'all' || w.room === activeRoom;
    const matchMedium = activeMedium === 'all' || getMediumCategory(w.medium) === activeMedium;
    return matchRoom && matchMedium;
  });

  const sortedRooms = [...rooms].sort((a, b) => a.order - b.order);

  return (
    <section id="oeuvres" className="border-t border-line bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-6 sm:px-10 lg:px-12">
        <h2 className="font-serif text-4xl font-normal tracking-[-0.015em] text-ink sm:text-[42px]">
          Œuvres
        </h2>

        {/* Clean single-line filter bar */}
        <div className="mt-8 flex flex-col gap-4 border-b border-line pb-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="flex flex-wrap items-center gap-x-6 gap-y-2"
            role="tablist"
            aria-label="Filtrer par série"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeRoom === 'all'}
              onClick={() => onRoomChange('all')}
              className={`-mb-[15px] cursor-pointer border-b-2 pb-3 text-[15px] transition-colors ${
                activeRoom === 'all'
                  ? 'border-ink font-medium text-ink'
                  : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              Toutes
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
                  className={`-mb-[15px] cursor-pointer border-b-2 pb-3 text-[15px] transition-colors ${
                    active
                      ? 'border-ink font-medium text-ink'
                      : 'border-transparent text-muted hover:text-ink'
                  }`}
                >
                  {room.name}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-2 lg:pt-0" aria-label="Filtrer par technique">
            {mediumOptions.map((opt) => {
              const active = activeMedium === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onMediumChange(opt.id)}
                  className={`cursor-pointer text-[14.5px] transition-colors ${
                    active ? 'font-medium text-ink underline underline-offset-4' : 'text-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Calm, generous, aligned grid */}
        {filtered.length === 0 ? (
          <div className="py-20 text-center">
            <p className="font-serif text-2xl text-ink">Aucune œuvre pour cette sélection.</p>
            <button
              type="button"
              onClick={() => {
                onRoomChange('all');
                onMediumChange('all');
              }}
              className="mt-5 cursor-pointer rounded-[3px] border border-line-strong px-5 py-2.5 text-[14px] font-medium text-ink transition-colors hover:border-ink"
            >
              Tout afficher
            </button>
          </div>
        ) : viewMode === 'grouped' ? (
          <div className="mt-14 space-y-20">
            {sortedRooms
              .filter((r) => activeRoom === 'all' || activeRoom === r.id)
              .map((room) => {
                const roomWorks = filtered.filter((w) => w.room === room.id);
                if (roomWorks.length === 0) return null;
                return (
                  <div key={room.id}>
                    <h3 className="mb-8 border-b border-line pb-3 font-serif text-3xl font-normal text-ink">
                      {room.name}
                    </h3>
                    <div className="grid grid-cols-1 items-start gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
                      {roomWorks.map((work) => (
                        <ArtworkCard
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
        ) : (
          <div className="mt-12 grid grid-cols-1 items-start gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((work) => (
              <ArtworkCard
                key={work.id}
                work={work}
                roomName={getRoomName(rooms, work.room)}
                onSelect={onSelectWork}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
