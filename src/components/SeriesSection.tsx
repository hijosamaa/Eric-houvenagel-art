import { ArrowUpRight, Box } from 'lucide-react';
import type { RoomMeta, Work } from '../types';
import { ArtworkImage } from './ArtworkImage';

interface SeriesSectionProps {
  rooms: RoomMeta[];
  works: Work[];
  onFilterRoom: (roomId: string) => void;
  onVisitRoom3D: (roomId: string) => void;
}

const ROOM_DESCRIPTIONS: Record<string, string> = {
  marines: 'Voiliers au mouillage, reflets du port et côtes bretonnes saisies dans la brume et le bleu.',
  paysages: 'Sous la neige ou face à la grève, des paysages calmes où le papier et la lumière respirent.',
  figures: 'Silhouettes estivales et présences baignées d’eau claire, peintes à grands aplats francs.',
  architectures: 'Façades chaulées, ombres géométriques et murs ocres sous une lumière méridienne.',
};

export function SeriesSection({
  rooms,
  works,
  onFilterRoom,
  onVisitRoom3D,
}: SeriesSectionProps) {
  const sorted = [...rooms].sort((a, b) => a.order - b.order);

  return (
    <section id="series" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24 lg:px-12 lg:py-28">
      <div className="flex flex-col justify-between gap-6 border-b border-line pb-8 md:flex-row md:items-end">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
            Thématiques &amp; salles
          </p>
          <h2 className="mt-2 font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
            Quatre séries à parcourir
          </h2>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-muted">
          Chaque série rassemble des œuvres en résonance et forme une salle dédiée dans la galerie
          virtuelle en trois dimensions.
        </p>
      </div>

      <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-2 lg:gap-10">
        {sorted.map((room, idx) => {
          const roomWorks = works.filter((w) => w.room === room.id);
          const cover = roomWorks[0];
          const description = ROOM_DESCRIPTIONS[room.id];

          return (
            <article
              key={room.id}
              className="group flex flex-col border border-line bg-surface transition-colors hover:border-line-strong"
            >
              {cover && (
                <button
                  type="button"
                  onClick={() => onFilterRoom(room.id)}
                  className="block w-full cursor-pointer overflow-hidden border-b border-line bg-surface-warm p-5 text-left sm:p-6"
                >
                  <div className="mx-auto max-h-72 overflow-hidden" style={{ aspectRatio: '4 / 3' }}>
                    <ArtworkImage
                      work={cover}
                      sizes="(max-width: 768px) 100vw, 45vw"
                      className="h-full w-full"
                      imgClassName="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                    />
                  </div>
                </button>
              )}

              <div className="flex flex-1 flex-col justify-between p-6 sm:p-7">
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">
                      Salle {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="font-mono text-[11px] text-muted">
                      {roomWorks.length} {roomWorks.length > 1 ? 'œuvres' : 'œuvre'}
                    </span>
                  </div>
                  <h3 className="mt-2 font-serif text-3xl font-medium text-ink">{room.name}</h3>
                  {description && (
                    <p className="mt-2.5 text-sm leading-relaxed text-muted">{description}</p>
                  )}
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line/70 pt-5">
                  <button
                    type="button"
                    onClick={() => onFilterRoom(room.id)}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-medium text-ink transition-colors hover:text-accent"
                  >
                    <span>Voir dans le catalogue</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                  <span className="text-line-strong">·</span>
                  <button
                    type="button"
                    onClick={() => onVisitRoom3D(room.id)}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-medium text-accent transition-colors hover:text-accent-dark"
                  >
                    <Box className="h-3.5 w-3.5" strokeWidth={1.7} />
                    <span>Visiter en 3D</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
