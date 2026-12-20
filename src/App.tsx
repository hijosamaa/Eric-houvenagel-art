import { Component, lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ArtistContent, GalleryData, MediumCategory, Work } from './types';
import { cleanText, fetchArtistData, fetchGalleryData } from './lib/data';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { Catalogue } from './components/Catalogue';
import { SeriesSection } from './components/SeriesSection';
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
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white p-6 text-center">
          <div className="max-w-md border border-line bg-white p-8">
            <h2 className="font-serif text-3xl text-ink">Galerie 3D momentanément indisponible</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">
              Le module 3D n’a pas pu être chargé. Vous pouvez réessayer ou revenir au catalogue.
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="cursor-pointer rounded-[3px] bg-ink px-5 py-2.5 text-[14px] font-medium text-white"
              >
                Recharger
              </button>
              <button
                type="button"
                onClick={this.props.onClose}
                className="cursor-pointer rounded-[3px] border border-line-strong px-5 py-2.5 text-[14px] font-medium text-ink"
              >
                Retour au site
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

  const [activeRoom, setActiveRoom] = useState<string>('all');
  const [activeMedium, setActiveMedium] = useState<MediumCategory>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'grouped'>('grid');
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

  const featuredWorks = useMemo(() => {
    if (!data || data.works.length === 0) return [];
    const preferredIds = ['marina-bleue', 'baigneuse-piscine', 'architecture-ocre'];
    const picked = preferredIds
      .map((id) => data.works.find((w) => w.id === id))
      .filter((w): w is Work => Boolean(w));
    if (picked.length >= 3) return picked;
    const seen = new Set(picked.map((w) => w.id));
    for (const w of data.works) {
      if (picked.length >= 3) break;
      if (!seen.has(w.id)) picked.push(w);
    }
    return picked;
  }, [data]);

  const contactEmail = cleanText(artist?.contact?.email);

  const openGallery = (opts?: { workId?: string; roomId?: string }) => {
    setSelectedWork(null);
    setGalleryInitialWorkId(opts?.workId);
    setGalleryInitialRoomId(opts?.roomId);
    setGalleryOpen(true);
  };

  const handleFilterRoom = (roomId: string) => {
    setActiveRoom(roomId);
    document.getElementById('oeuvres')?.scrollIntoView({ behavior: 'smooth' });
  };

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white px-6 text-center">
        <div className="max-w-md border border-line bg-white p-8">
          <h1 className="font-serif text-3xl text-ink">Catalogue indisponible</h1>
          <p className="mt-3 text-[15px] text-muted">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 cursor-pointer rounded-[3px] bg-ink px-5 py-2.5 text-[14px] font-medium text-white"
          >
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <div className="text-center">
          <p className="font-serif text-3xl text-ink">Eric Houvenagel</p>
          <p className="mt-2 text-[14px] text-muted">Chargement du catalogue…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-ink">
      <Header artistName={data.artist} onOpenGallery={() => openGallery()} />

      <main>
        <Hero
          artistName={data.artist}
          featuredWorks={featuredWorks}
          onSelectWork={setSelectedWork}
          onOpenGallery={() => openGallery()}
        />

        <Catalogue
          works={data.works}
          rooms={data.rooms}
          activeRoom={activeRoom}
          activeMedium={activeMedium}
          viewMode={viewMode}
          onRoomChange={setActiveRoom}
          onMediumChange={setActiveMedium}
          onViewModeChange={setViewMode}
          onSelectWork={setSelectedWork}
        />

        <SeriesSection
          rooms={data.rooms}
          works={data.works}
          onFilterRoom={handleFilterRoom}
          onVisitRoom3D={(roomId) => openGallery({ roomId })}
        />

        <ArtistSection
          artistName={data.artist}
          artist={artist}
          onOpenGallery={() => openGallery()}
        />
      </main>

      <Footer artistName={data.artist} onOpenGallery={() => openGallery()} />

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
              <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white text-center">
                <p className="font-serif text-3xl text-ink">Galerie virtuelle</p>
                <p className="mt-2 text-[14px] text-muted">Préparation de la visite 3D…</p>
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
