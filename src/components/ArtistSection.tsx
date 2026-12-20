import { Box, Mail, MapPin } from 'lucide-react';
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
      className="border-t border-line bg-surface-warm/55 py-16 sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Left column: Artist & statement */}
          <div className="lg:col-span-7">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
              L’artiste &amp; la démarche
            </p>
            <h2 className="mt-2 font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
              {artistName}
            </h2>

            {place && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-muted">
                <MapPin className="h-4 w-4 text-accent" strokeWidth={1.6} />
                <span>{place}</span>
              </p>
            )}

            <blockquote className="mt-7 border-l-2 border-accent pl-5 font-serif text-2xl italic leading-snug text-ink sm:text-[26px]">
              {statement ??
                'Saisir l’équilibre exact entre la lumière d’un rivage, le silence d’une façade et la transparence du papier.'}
            </blockquote>

            <div className="mt-7 space-y-4 text-[15.5px] leading-relaxed text-muted">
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
              <figure className="mt-9 max-w-sm border border-line bg-surface p-3">
                <img
                  src={withBase(portraitSrc)}
                  alt={portraitAlt}
                  className="w-full object-cover"
                  loading="lazy"
                />
                {portraitCaption && (
                  <figcaption className="mt-2 font-mono text-[11px] text-muted">
                    {portraitCaption}
                  </figcaption>
                )}
              </figure>
            )}

            {(exhibitions.length > 0 || press.length > 0) && (
              <div className="mt-10 grid grid-cols-1 gap-8 border-t border-line pt-8 sm:grid-cols-2">
                {exhibitions.length > 0 && (
                  <div>
                    <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
                      Expositions
                    </h3>
                    <ul className="mt-3 space-y-2 text-sm text-ink">
                      {exhibitions.map((ex, i) => (
                        <li key={i} className="border-b border-line/60 pb-2">
                          {ex}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {press.length > 0 && (
                  <div>
                    <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
                      Presse
                    </h3>
                    <ul className="mt-3 space-y-2 text-sm text-ink">
                      {press.map((item, i) => (
                        <li key={i} className="border-b border-line/60 pb-2">
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right column: Contact card */}
          <div id="contact" className="lg:col-span-5">
            <div className="border border-line bg-surface p-7 shadow-[0_20px_50px_-30px_rgba(29,33,38,0.18)] sm:p-9">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
                Atelier &amp; Contact
              </p>
              <h3 className="mt-2 font-serif text-3xl font-medium text-ink">
                Se renseigner sur une œuvre
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Pour connaître la disponibilité d’un tableau, organiser une visite d’atelier ou
                échanger autour d’une exposition, prenez contact directement.
              </p>

              {contactMention && (
                <p className="mt-4 border-l border-accent/60 pl-3 font-mono text-[11.5px] text-ink">
                  {contactMention}
                </p>
              )}

              <div className="mt-7 space-y-3">
                {contactEmail ? (
                  <a
                    href={`mailto:${contactEmail}?subject=${encodeURIComponent(`Contact — ${artistName}`)}`}
                    className="inline-flex w-full items-center justify-center gap-2 bg-ink px-5 py-3.5 text-sm font-medium text-surface transition-colors hover:bg-accent"
                  >
                    <Mail className="h-4 w-4" strokeWidth={1.75} />
                    <span>{contactEmail}</span>
                  </a>
                ) : (
                  <div className="border border-line bg-paper px-4 py-3.5 text-sm text-muted">
                    Les coordonnées directes de l’atelier seront ajoutées prochainement.
                  </div>
                )}

                <button
                  type="button"
                  onClick={onOpenGallery}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 border border-line-strong bg-paper px-5 py-3.5 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                >
                  <Box className="h-4 w-4" strokeWidth={1.7} />
                  <span>Parcourir la galerie virtuelle 3D</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
