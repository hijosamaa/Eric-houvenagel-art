import { ArrowUpRight } from 'lucide-react';
import type { RoomMeta, Work } from '../types';
import { ArtworkImage } from './ArtworkImage';

interface SeriesSectionProps {
  rooms: RoomMeta[];
  works: Work[];
  onFilterRoom: (roomId: string) => void;
  onVisitRoom3D: (roomId: string) => void;
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

const ROOM_DESCRIPTIONS: Record<string, string> = {
  marines:
    'Voiliers au mouillage, reflets du port et côtes bretonnes saisies dans la brume et le bleu.',
  paysages:
    'Sous la neige ou face à la grève, des horizons calmes où le papier et la lumière respirent.',
  figures:
    'Silhouettes estivales et présences baignées d’eau claire, peintes à grands aplats francs.',
  architectures:
    'Façades chaulées, ombres géométriques et murs ocres sous une lumière méridienne.',
};

export function SeriesSection({
  rooms,
  works,
  onFilterRoom,
  onVisitRoom3D,
}: SeriesSectionProps) {
  const sorted = [...rooms].sort((a, b) => a.order - b.order);

  return (
    <section id="series" className="border-t border-line py-20 sm:py-28 lg:py-36">
      <div className="mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-14">
        <div className="flex flex-col justify-between gap-4 pb-10 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-muted">
              Chapitres &amp; Salles
            </p>
            <h2 className="mt-2 font-serif text-4xl font-normal tracking-[-0.02em] text-ink sm:text-6xl">
              Quatre séries
            </h2>
          </div>
          <p className="max-w-sm text-[14.5px] leading-relaxed text-muted">
            Chaque ensemble ouvre une salle dédiée dans la galerie virtuelle, baignée d’une lumière
            calme à la chaux.
          </p>
        </div>

        {/* Hairline monograph table of contents */}
        <div className="divide-y divide-line border-y border-line">
          {sorted.map((room, idx) => {
            const roomWorks = works.filter((w) => w.room === room.id);
            const cover = roomWorks[0];
            const description = ROOM_DESCRIPTIONS[room.id];

            return (
              <article
                key={room.id}
                className="group grid grid-cols-1 items-center gap-6 py-9 transition-colors sm:py-12 lg:grid-cols-12 lg:gap-10"
              >
                <div className="flex items-baseline gap-5 lg:col-span-5">
                  <span className="w-8 shrink-0 font-serif text-xl italic text-muted">
                    {ROMAN[idx] ?? idx + 1}.
                  </span>
                  <div>
                    <h3 className="font-serif text-3xl font-normal tracking-[-0.01em] text-ink transition-colors group-hover:text-accent sm:text-4xl">
                      {room.name}
                    </h3>
                    {description && (
                      <p className="mt-2 max-w-md text-[14px] leading-relaxed text-muted">
                        {description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-6 lg:col-span-4 lg:justify-center">
                  <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
                    {roomWorks.length} {roomWorks.length > 1 ? 'œuvres' : 'œuvre'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onFilterRoom(room.id)}
                    className="cursor-pointer border-b border-ink/60 pb-0.5 text-[13px] font-medium text-ink transition-colors hover:border-ink"
                  >
                    Parcourir
                  </button>
                  <button
                    type="button"
                    onClick={() => onVisitRoom3D(room.id)}
                    className="inline-flex cursor-pointer items-center gap-1 border-b border-accent pb-0.5 text-[13px] font-medium text-accent transition-colors hover:border-ink hover:text-ink"
                  >
                    <span>Salle 3D</span>
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.6} />
                  </button>
                </div>

                {cover && (
                  <div className="lg:col-span-3">
                    <button
                      type="button"
                      onClick={() => onFilterRoom(room.id)}
                      className="block w-full max-w-[260px] cursor-pointer overflow-hidden lg:ml-auto"
                    >
                      <ArtworkImage
                        work={cover}
                        sizes="(max-width: 1024px) 260px, 240px"
                        imgClassName="transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                      />
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
