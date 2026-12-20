import { ArrowUpRight, MapPin } from 'lucide-react';
import type { ArtistContent } from '../types';
import { cleanText, withBase } from '../lib/data';

interface ArtistSectionProps {
  artistName: string;
  artist: ArtistContent | null;
  onOpenGallery: () => void;
}

export function ArtistSection({ artistName, artist, onOpenGallery }: ArtistSectionProps) {
  const place = cleanText(artist?.place);
  const statement = cleanText(artist?.statement);
  const bio = (artist?.bio ?? []).map(cleanText).filter((p): p is string => Boolean(p));
  const exhibitions = (artist?.exhibitions ?? [])
    .map(cleanText)
    .filter((item): item is string => Boolean(item));
  const press = (artist?.press ?? [])
    .map(cleanText)
    .filter((item): item is string => Boolean(item));
  const portraitSrc = cleanText(artist?.portrait?.src);
  const portraitAlt = cleanText(artist?.portrait?.alt) ?? artistName;
  const portraitCaption = cleanText(artist?.portrait?.caption);
  const contactEmail = cleanText(artist?.contact?.email);
  const contactMention = cleanText(artist?.contact?.mention);

  const hasBio = bio.length > 0;

  return (
    <section
      id="artiste"
      className="border-t border-line py-20 sm:py-28 lg:py-36"
    >
      <div className="mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-14">
        <div className="grid grid-cols-1 gap-16 lg:grid-cols-12 lg:gap-14">
          {/* Left: Artist statement & biography */}
          <div className="lg:col-span-7">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-muted">
              L’artiste &amp; la démarche
            </p>
            <h2 className="mt-2 font-serif text-4xl font-normal tracking-[-0.02em] text-ink sm:text-6xl">
              {artistName}
            </h2>

            {place && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-muted">
                <MapPin className="h-3.5 w-3.5 text-accent" strokeWidth={1.6} />
                <span>{place}</span>
              </p>
            )}

            <blockquote className="mt-10 font-serif text-[clamp(1.65rem,2.6vw,2.2rem)] font-normal italic leading-[1.3] text-ink">
              « {statement ??
                'Saisir l’équilibre exact entre la lumière d’un rivage, le silence d’une façade et la transparence du papier.'} »
            </blockquote>

            <div className="mt-8 max-w-2xl space-y-5 text-[15.5px] leading-[1.75] text-muted">
              {hasBio ? (
                bio.map((paragraph, i) => <p key={i}>{paragraph}</p>)
              ) : (
                <>
                  <p>
                    Le travail d’Eric Houvenagel s’articule autour de deux médiums complémentaires :
                    la peinture à l’huile sur toile ou panneau, où les aplats francs et les bleus
                    profonds structurent l’espace, et l’aquarelle sur papier, plus immédiate, qui
                    laisse le blanc de la feuille porter la lumière.
                  </p>
                  <p>
                    Entre ports bretons, architectures solaires, villages sous la neige et figures
                    baignées d’eau claire, chaque toile cherche une économie de moyens et une
                    justesse d’atmosphère.
                  </p>
                </>
              )}
            </div>

            {portraitSrc && (
              <figure className="mt-10 max-w-sm">
                <img
                  src={withBase(portraitSrc)}
                  alt={portraitAlt}
                  className="w-full object-cover"
                  loading="lazy"
                />
                {portraitCaption && (
                  <figcaption className="mt-2 font-mono text-[10.5px] text-muted">
                    {portraitCaption}
                  </figcaption>
                )}
              </figure>
            )}

            {(exhibitions.length > 0 || press.length > 0) && (
              <div className="mt-12 grid grid-cols-1 gap-10 border-t border-line pt-8 sm:grid-cols-2">
                {exhibitions.length > 0 && (
                  <div>
                    <h3 className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                      Expositions
                    </h3>
                    <ul className="mt-4 divide-y divide-line/70 text-sm text-ink">
                      {exhibitions.map((ex, i) => (
                        <li key={i} className="py-2.5">
                          {ex}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {press.length > 0 && (
                  <div>
                    <h3 className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-muted">
                      Presse
                    </h3>
                    <ul className="mt-4 divide-y divide-line/70 text-sm text-ink">
                      {press.map((item, i) => (
                        <li key={i} className="py-2.5">
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Open unboxed contact column separated by a hairline */}
          <div id="contact" className="border-t border-line pt-12 lg:col-span-4 lg:col-start-9 lg:border-l lg:border-t-0 lg:pl-12 lg:pt-0">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-muted">
              Atelier &amp; Contact
            </p>
            <h3 className="mt-2 font-serif text-3xl font-normal leading-tight text-ink sm:text-4xl">
              Se renseigner sur une œuvre
            </h3>
            <p className="mt-4 text-[14.5px] leading-relaxed text-muted">
              Pour connaître la disponibilité d’un tableau, convenir d’une visite d’atelier ou
              échanger autour d’une exposition, prenez contact directement.
            </p>

            {contactMention && (
              <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.14em] text-accent">
                {contactMention}
              </p>
            )}

            <div className="mt-8 flex flex-col items-start gap-5 border-t border-line pt-6">
              {contactEmail ? (
                <a
                  href={`mailto:${contactEmail}?subject=${encodeURIComponent(`Contact — ${artistName}`)}`}
                  className="inline-flex items-center gap-1.5 border-b border-ink pb-0.5 text-[15px] font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                >
                  <span>{contactEmail}</span>
                  <ArrowUpRight className="h-4 w-4" strokeWidth={1.6} />
                </a>
              ) : (
                <p className="text-sm text-muted">
                  Les coordonnées directes de l’atelier seront renseignées prochainement.
                </p>
              )}

              <button
                type="button"
                onClick={onOpenGallery}
                className="group inline-flex cursor-pointer items-center gap-1.5 border-b border-accent pb-0.5 text-[14px] font-medium text-accent transition-colors hover:border-ink hover:text-ink"
              >
                <span>Parcourir la galerie virtuelle 3D</span>
                <ArrowUpRight
                  className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  strokeWidth={1.6}
                />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
