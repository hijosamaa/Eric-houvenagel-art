import type { RoomMeta, Work } from '../types';
import { getMediumCategory } from '../lib/data';
import { useReveal } from '../hooks/useReveal';
import { ArtworkImage } from './ArtworkImage';

interface SeriesSectionProps {
  rooms: RoomMeta[];
  works: Work[];
  onFilterRoom: (roomId: string) => void;
  onVisitRoom3D: (roomId: string) => void;
}

const ROOM_DESCRIPTIONS: Record<string, string> = {
  marines: 'Voiliers au mouillage, reflets du port et côtes bretonnes.',
  paysages: 'Sous la neige ou en bord de grève, paysages peints sur le motif.',
  figures: 'Silhouettes d’été et présences baignées d’eau claire.',
  architectures: 'Façades chaulées, murs ocres et ombres nettes.',
};

function SeriesCard({
  room,
  cover,
  count,
  onFilterRoom,
  onVisitRoom3D,
}: {
  room: RoomMeta;
  cover?: Work;
  count: number;
  onFilterRoom: (roomId: string) => void;
  onVisitRoom3D: (roomId: string) => void;
}) {
  const { ref, visible } = useReveal<HTMLElement>(0.1);
  const description = ROOM_DESCRIPTIONS[room.id];

  return (
    <article
      ref={ref}
      className={`group flex flex-col transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-5 opacity-0'
      }`}
    >
      {cover && (
        <button
          type="button"
          onClick={() => onFilterRoom(room.id)}
          className="block w-full cursor-pointer overflow-hidden bg-surface-soft"
          style={{ aspectRatio: '4 / 3' }}
        >
          <ArtworkImage
            work={cover}
            sizes="(max-width: 768px) 100vw, 48vw"
            bleedCrop={getMediumCategory(cover.medium) !== 'aquarelle'}
            className="h-full w-full"
            imgClassName="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.035]"
          />
        </button>
      )}

      <div className="mt-4 flex items-baseline justify-between gap-4">
        <h3 className="font-serif text-[26px] font-normal text-ink">{room.name}</h3>
        <span className="shrink-0 text-[14px] text-muted">
          {count} {count > 1 ? 'œuvres' : 'œuvre'}
        </span>
      </div>

      {description && <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{description}</p>}

      <div className="mt-4 flex flex-wrap items-center gap-6 text-[14.5px]">
        <button
          type="button"
          onClick={() => onFilterRoom(room.id)}
          className="cursor-pointer font-medium text-ink underline underline-offset-4 transition-colors hover:text-muted"
        >
          Voir la série
        </button>
        <button
          type="button"
          onClick={() => onVisitRoom3D(room.id)}
          className="cursor-pointer font-medium text-muted transition-colors hover:text-ink"
        >
          Visiter la salle 3D
        </button>
      </div>
    </article>
  );
}

export function SeriesSection({
  rooms,
  works,
  onFilterRoom,
  onVisitRoom3D,
}: SeriesSectionProps) {
  const sorted = [...rooms].sort((a, b) => a.order - b.order);

  return (
    <section id="series" className="border-t border-line bg-white py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-6 sm:px-10 lg:px-12">
        <h2 className="font-serif text-4xl font-normal tracking-[-0.015em] text-ink sm:text-[42px]">
          Séries
        </h2>

        <div className="mt-10 grid grid-cols-1 gap-x-10 gap-y-14 md:grid-cols-2">
          {sorted.map((room) => {
            const roomWorks = works.filter((w) => w.room === room.id);
            return (
              <SeriesCard
                key={room.id}
                room={room}
                cover={roomWorks[0]}
                count={roomWorks.length}
                onFilterRoom={onFilterRoom}
                onVisitRoom3D={onVisitRoom3D}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}
