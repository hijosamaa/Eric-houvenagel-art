import { MapPin } from 'lucide-react';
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
    <section id="artiste" className="border-t border-line bg-surface-soft py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-6 sm:px-10 lg:px-12">
        <div className="grid grid-cols-1 gap-14 lg:grid-cols-12 lg:gap-16">
          {/* Left column: L'artiste */}
          <div className="lg:col-span-7">
            <h2 className="font-serif text-4xl font-normal tracking-[-0.015em] text-ink sm:text-[42px]">
              L’artiste
            </h2>

            {place && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-[15px] text-muted">
                <MapPin className="h-4 w-4 text-ink" strokeWidth={1.6} />
                <span>{place}</span>
              </p>
            )}

            {statement && (
              <p className="mt-6 font-serif text-2xl italic leading-snug text-ink">
                « {statement} »
              </p>
            )}

            <div className="mt-6 max-w-2xl space-y-4 text-[16px] leading-[1.7] text-muted">
              {hasBio ? (
                bio.map((paragraph, i) => <p key={i}>{paragraph}</p>)
              ) : (
                <>
                  <p>
                    Eric Houvenagel travaille principalement à l’huile sur toile et à l’aquarelle
                    sur papier. Ses thèmes de prédilection réunissent marines bretonnes, paysages
                    de littoral ou de neige, figures d’été et architectures méridionales.
                  </p>
                  <p>
                    La biographie complète et le parcours d’exposition seront ajoutés prochainement.
                  </p>
                </>
              )}
            </div>

            {portraitSrc && (
              <figure className="mt-8 max-w-sm">
                <img
                  src={withBase(portraitSrc)}
                  alt={portraitAlt}
                  className="w-full object-cover"
                  loading="lazy"
                />
                {portraitCaption && (
                  <figcaption className="mt-2 text-[13.5px] text-muted">
                    {portraitCaption}
                  </figcaption>
                )}
              </figure>
            )}

            {(exhibitions.length > 0 || press.length > 0) && (
              <div className="mt-10 grid grid-cols-1 gap-8 border-t border-line pt-8 sm:grid-cols-2">
                {exhibitions.length > 0 && (
                  <div>
                    <h3 className="font-serif text-2xl font-normal text-ink">Expositions</h3>
                    <ul className="mt-4 divide-y divide-line text-[15px] text-ink">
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
                    <h3 className="font-serif text-2xl font-normal text-ink">Presse</h3>
                    <ul className="mt-4 divide-y divide-line text-[15px] text-ink">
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

          {/* Right column: Contact */}
          <div id="contact" className="lg:col-span-5">
            <h2 className="font-serif text-4xl font-normal tracking-[-0.015em] text-ink sm:text-[42px]">
              Contact
            </h2>
            <p className="mt-6 text-[16px] leading-[1.7] text-muted">
              Pour toute demande de renseignement sur une œuvre, une disponibilité ou une visite
              d’atelier, vous pouvez écrire directement à l’artiste.
            </p>

            {contactMention && <p className="mt-4 text-[15px] font-medium text-ink">{contactMention}</p>}

            <div className="mt-7 flex flex-col items-start gap-3.5">
              {contactEmail ? (
                <a
                  href={`mailto:${contactEmail}?subject=${encodeURIComponent(`Contact — ${artistName}`)}`}
                  className="inline-flex items-center justify-center rounded-[3px] bg-ink px-6 py-3 text-[15px] font-medium text-white transition-colors hover:bg-[#2C2C2C]"
                >
                  {contactEmail}
                </a>
              ) : (
                <p className="text-[15px] text-muted">
                  L’adresse e-mail de l’atelier sera ajoutée prochainement.
                </p>
              )}

              <button
                type="button"
                onClick={onOpenGallery}
                className="inline-flex cursor-pointer items-center justify-center rounded-[3px] border border-line-strong bg-white px-6 py-3 text-[15px] font-medium text-ink transition-colors hover:border-ink"
              >
                Visiter la galerie 3D
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
