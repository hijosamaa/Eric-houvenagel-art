import { Component, lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ArtistContent, GalleryData, MediumCategory, Work } from './types';
import { cleanText, fetchArtistData, fetchGalleryData } from './lib/data';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { SeriesChapters } from './components/SeriesChapters';
import { RotundaBanner } from './components/RotundaBanner';
import { ArtistSection } from './components/ArtistSection';
import { ArtworkModal } from './components/ArtworkModal';
import { Footer } from './components/Footer';

const VirtualGallery = lazy(() => import('./gallery3d/VirtualGallery'));

class GalleryErrorBoundary extends Component<
  { onClose: () => void; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-bg p-6 text-center">
          <div className="max-w-md border border-line bg-wall p-8">
            <h2 className="font-serif text-3xl text-ink">Galerie 3D indisponible</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">
              Le module 3D n’a pas pu être chargé. Vous pouvez réessayer ou revenir au catalogue.
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[44px] cursor-pointer bg-ink px-5 text-[14px] font-medium text-bg"
              >
                Recharger
              </button>
              <button
                type="button"
                onClick={this.props.onClose}
                className="min-h-[44px] cursor-pointer border border-ink px-5 text-[14px] font-medium text-ink"
              >
                Retour au catalogue
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [data, setData] = useState<GalleryData | null>(null);
  const [artist, setArtist] = useState<ArtistContent | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [activeMedium, setActiveMedium] = useState<MediumCategory>('all');
  const [selectedWork, setSelectedWork] = useState<Work | null>(null);

  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryInitialWorkId, setGalleryInitialWorkId] = useState<string | undefined>(undefined);
  const [galleryInitialRoomId, setGalleryInitialRoomId] = useState<string | undefined>(undefined);

  useEffect(() => {
    let active = true;
    fetchGalleryData()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Erreur de chargement.');
      });
    fetchArtistData().then((res) => {
      if (active) setArtist(res);
    });
    return () => {
      active = false;
    };
  }, []);

  const heroWork = useMemo(() => {
    if (!data || data.works.length === 0) return undefined;
    return data.works.find((w) => w.id === 'marina-bleue') ?? data.works[0];
  }, [data]);

  const secondaryHeroWork = useMemo(() => {
    if (!data || data.works.length < 2) return undefined;
    return (
      data.works.find((w) => w.room === 'architectures' && w.id !== heroWork?.id) ??
      data.works.find((w) => w.id === 'ferme-chaume') ??
      data.works.find((w) => w.id !== heroWork?.id)
    );
  }, [data, heroWork]);

  const contactEmail = cleanText(artist?.contact?.email);

  const openGallery = (opts?: { workId?: string; roomId?: string }) => {
    setSelectedWork(null);
    setGalleryInitialWorkId(opts?.workId);
    setGalleryInitialRoomId(opts?.roomId);
    setGalleryOpen(true);
  };

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg px-6 text-center">
        <div className="max-w-md border border-line bg-wall p-8">
          <h1 className="font-serif text-3xl text-ink">Catalogue indisponible</h1>
          <p className="mt-3 text-[15px] text-muted">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 min-h-[44px] cursor-pointer bg-ink px-6 text-[14px] font-medium text-bg"
          >
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg">
        <div className="text-center">
          <p className="font-serif text-3xl text-ink">Eric Houvenagel</p>
          <p className="mt-2 text-[14px] text-muted">Chargement du catalogue…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="paper-grain min-h-screen bg-bg text-ink">
      <Header artistName={data.artist} onOpenGallery={() => openGallery()} />

      <main>
        <Hero
          artistName={data.artist}
          tagline={data.tagline}
          featuredWork={heroWork}
          secondaryWork={secondaryHeroWork}
          workCount={data.works.length}
          roomCount={data.rooms.length}
          onSelectWork={setSelectedWork}
          onOpenGallery={() => openGallery()}
        />

        <SeriesChapters
          rooms={data.rooms}
          works={data.works}
          activeMedium={activeMedium}
          onMediumChange={setActiveMedium}
          onSelectWork={setSelectedWork}
          onVisitRoom3D={(roomId) => openGallery({ roomId })}
          onVisitWork3D={(workId) => openGallery({ workId })}
        />

        <RotundaBanner
          workCount={data.works.length}
          roomCount={data.rooms.length}
          onOpenGallery={() => openGallery()}
        />

        <ArtistSection
          artistName={data.artist}
          tagline={data.tagline}
          workCount={data.works.length}
          roomCount={data.rooms.length}
          artist={artist}
          onOpenGallery={() => openGallery()}
        />
      </main>

      <Footer
        artistName={data.artist}
        tagline={data.tagline}
        onOpenGallery={() => openGallery()}
      />

      {selectedWork && (
        <ArtworkModal
          work={selectedWork}
          works={data.works}
          rooms={data.rooms}
          contactEmail={contactEmail}
          onClose={() => setSelectedWork(null)}
          onNavigate={setSelectedWork}
          onOpenInGallery={(w) => openGallery({ workId: w.id })}
        />
      )}

      {galleryOpen && (
        <GalleryErrorBoundary onClose={() => setGalleryOpen(false)}>
          <Suspense
            fallback={
              <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-bg text-center">
                <p className="font-serif text-3xl text-ink">Galerie virtuelle</p>
                <p className="mt-2 text-[14px] text-muted">Préparation de la rotonde 3D…</p>
              </div>
            }
          >
            <VirtualGallery
              data={data}
              initialWorkId={galleryInitialWorkId}
              initialRoomId={galleryInitialRoomId}
              onClose={() => setGalleryOpen(false)}
              onSelectWork={(work) => {
                setGalleryOpen(false);
                setSelectedWork(work);
              }}
            />
          </Suspense>
        </GalleryErrorBoundary>
      )}
    </div>
  );
}
