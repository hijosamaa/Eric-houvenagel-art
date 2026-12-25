import type { ArtistContent } from '../types';
import { cleanText, withBase } from '../lib/data';

interface ArtistSectionProps {
  artistName: string;
  tagline: string;
  workCount: number;
  roomCount: number;
  artist: ArtistContent | null;
  onOpenGallery: () => void;
}

export function ArtistSection({
  artistName,
  tagline,
  workCount: _workCount,
  roomCount: _roomCount,
  artist,
  onOpenGallery,
}: ArtistSectionProps) {
  const place = cleanText(artist?.place);
  const statement = cleanText(artist?.statement);
  const bio = (artist?.bio ?? []).map((p) => cleanText(p)).filter((p): p is string => Boolean(p));
  const portraitSrc = cleanText(artist?.portrait?.src);
  const portraitAlt = cleanText(artist?.portrait?.alt) ?? `Portrait de ${artistName}`;
  const portraitCaption = cleanText(artist?.portrait?.caption);
  const exhibitions = (artist?.exhibitions ?? []).map((e) => cleanText(e)).filter((e): e is string => Boolean(e));
  const press = (artist?.press ?? []).map((p) => cleanText(p)).filter((p): p is string => Boolean(p));
  const email = cleanText(artist?.contact?.email);
  const contactMention = cleanText(artist?.contact?.mention);

  const hasRichBio = Boolean(statement || bio.length > 0 || portraitSrc || place);

  return (
    <section id="artiste" className="border-t border-line bg-bg">
      <div className="mx-auto max-w-[1360px] px-6 py-24 sm:px-10 sm:py-32 lg:px-14">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-5">
            <p className="text-[12px] font-medium uppercase tracking-[0.18em] text-muted">
              L’artiste
            </p>
            <h2 className="mt-3 font-serif text-[clamp(2rem,3.6vw,3rem)] font-medium leading-[1.06] tracking-[-0.03em] text-ink">
              {artistName}
            </h2>
            <p className="mt-2 text-[16px] text-muted">
              {tagline}
              {place ? ` — ${place}` : ''}
            </p>

            {portraitSrc && (
              <figure className="mt-10 max-w-[360px]">
                <div className="bg-surface p-3">
                  <img
                    src={withBase(portraitSrc)}
                    alt={portraitAlt}
                    loading="lazy"
                    className="block h-auto w-full object-cover"
                  />
                </div>
                {portraitCaption && (
                  <figcaption className="mt-2.5 text-[13px] text-muted">{portraitCaption}</figcaption>
                )}
              </figure>
            )}
          </div>

          <div className="flex flex-col justify-between lg:col-span-7">
            <div>
              {statement && (
                <blockquote className="font-serif text-[clamp(1.4rem,2.4vw,1.9rem)] font-medium leading-[1.35] tracking-[-0.02em] text-ink">
                  «&nbsp;{statement}&nbsp;»
                </blockquote>
              )}

              {bio.length > 0 && (
                <div className={`${statement ? 'mt-8' : ''} space-y-5 text-[15.5px] leading-[1.8] text-ink/85`}>
                  {bio.map((paragraph, i) => (
                    <p key={i} className="max-w-[62ch]">
                      {paragraph}
                    </p>
                  ))}
                </div>
              )}

              {!hasRichBio && (
                <div className="space-y-4">
                  <p className="font-serif text-[clamp(1.4rem,2.2vw,1.85rem)] font-medium leading-[1.38] tracking-[-0.02em] text-ink">
                    Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.
                  </p>
                  <p className="max-w-[58ch] text-[15.5px] leading-[1.75] text-muted">
                    Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore.
                  </p>
                </div>
              )}

              {(exhibitions.length > 0 || press.length > 0) && (
                <div className="mt-12 grid gap-10 border-t border-line pt-10 sm:grid-cols-2">
                  {exhibitions.length > 0 && (
                    <div>
                      <h3 className="text-[12px] font-medium uppercase tracking-[0.18em] text-muted">
                        Expositions
                      </h3>
                      <ul className="mt-4 space-y-2.5 text-[14.5px] leading-relaxed text-ink">
                        {exhibitions.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {press.length > 0 && (
                    <div>
                      <h3 className="text-[12px] font-medium uppercase tracking-[0.18em] text-muted">
                        Presse
                      </h3>
                      <ul className="mt-4 space-y-2.5 text-[14.5px] leading-relaxed text-ink">
                        {press.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="mt-12 flex flex-col gap-4 border-t border-line pt-8 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={onOpenGallery}
                className="inline-flex min-h-[48px] w-fit cursor-pointer items-center justify-center bg-ink px-7 text-[14px] font-medium text-white transition-colors duration-200 hover:bg-accent"
              >
                Entrer dans la galerie 3D
              </button>

              {(email || contactMention) && (
                <div className="flex flex-col gap-1 sm:items-end">
                  {email && (
                    <a
                      href={`mailto:${email}`}
                      className="inline-flex min-h-[44px] items-center text-[14px] font-medium text-ink underline decoration-line underline-offset-4 transition-colors hover:text-accent hover:decoration-accent"
                    >
                      {email}
                    </a>
                  )}
                  {contactMention && (
                    <p className="text-[13px] text-muted">{contactMention}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
