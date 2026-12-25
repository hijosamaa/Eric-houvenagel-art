import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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

interface OverlayHistoryState {
  ehaOverlay?: 'work' | 'gallery';
  workId?: string;
  roomId?: string;
  fromGallery?: boolean;
}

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
                className="min-h-[44px] cursor-pointer bg-ink px-5 text-[14px] font-medium text-white"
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
  const dataRef = useRef<GalleryData | null>(null);

  const [activeMedium, setActiveMedium] = useState<MediumCategory>('all');
  const [selectedWork, setSelectedWork] = useState<Work | null>(null);
  const [selectedFromGallery, setSelectedFromGallery] = useState(false);

  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryInitialWorkId, setGalleryInitialWorkId] = useState<string | undefined>(undefined);
  const [galleryInitialRoomId, setGalleryInitialRoomId] = useState<string | undefined>(undefined);
  const galleryOpenRef = useRef(false);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    galleryOpenRef.current = galleryOpen;
  }, [galleryOpen]);

  const buildWorkUrl = useCallback((workId?: string) => {
    const url = new URL(window.location.href);
    if (workId) url.searchParams.set('oeuvre', workId);
    else url.searchParams.delete('oeuvre');
    return `${url.pathname}${url.search}${url.hash}`;
  }, []);

  useEffect(() => {
    let active = true;
    fetchGalleryData()
      .then((res) => {
        if (!active) return;
        setData(res);
        // Deep-link support: open ArtworkModal directly if ?oeuvre=<id> is in the URL
        const requestedId = new URLSearchParams(window.location.search).get('oeuvre');
        if (requestedId) {
          const found = res.works.find((w) => w.id === requestedId);
          if (found) {
            setSelectedFromGallery(false);
            setSelectedWork(found);
            const cur = window.history.state as OverlayHistoryState | null;
            if (!cur?.ehaOverlay) {
              window.history.replaceState({}, '', buildWorkUrl(undefined));
              window.history.pushState(
                { ehaOverlay: 'work', workId: found.id, fromGallery: false } satisfies OverlayHistoryState,
                '',
                buildWorkUrl(found.id),
              );
            }
          }
        }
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
  }, [buildWorkUrl]);

  // Native-feeling Back navigation on mobile & desktop browsers via History API
  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      const st = (e.state ?? {}) as OverlayHistoryState;
      if (st.ehaOverlay === 'gallery') {
        setSelectedWork(null);
        setSelectedFromGallery(false);
        if (!galleryOpenRef.current) {
          setGalleryInitialWorkId(st.workId);
          setGalleryInitialRoomId(st.roomId);
        }
        setGalleryOpen(true);
      } else if (st.ehaOverlay === 'work' && st.workId) {
        const w = dataRef.current?.works.find((item) => item.id === st.workId) ?? null;
        setGalleryOpen(Boolean(st.fromGallery));
        setSelectedFromGallery(Boolean(st.fromGallery));
        setSelectedWork(w);
      } else {
        setSelectedWork(null);
        setSelectedFromGallery(false);
        setGalleryOpen(false);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const heroWork = useMemo(() => {
    if (!data || data.works.length === 0) return undefined;
    return data.works.find((w) => w.id === 'marina-bleue') ?? data.works[0];
  }, [data]);

  const contactEmail = cleanText(artist?.contact?.email);

  const openWork = useCallback(
    (work: Work, fromGallery = false) => {
      const nextState: OverlayHistoryState = {
        ehaOverlay: 'work',
        workId: work.id,
        fromGallery,
      };
      window.history.pushState(nextState, '', buildWorkUrl(work.id));
      setSelectedFromGallery(fromGallery);
      setSelectedWork(work);
    },
    [buildWorkUrl],
  );

  const navigateWork = useCallback(
    (work: Work) => {
      const prev = (window.history.state ?? {}) as OverlayHistoryState;
      window.history.replaceState(
        { ...prev, ehaOverlay: 'work', workId: work.id } satisfies OverlayHistoryState,
        '',
        buildWorkUrl(work.id),
      );
      setSelectedWork(work);
    },
    [buildWorkUrl],
  );

  const openGallery = useCallback(
    (opts?: { workId?: string; roomId?: string }, replaceCurrent = false) => {
      const nextState: OverlayHistoryState = {
        ehaOverlay: 'gallery',
        workId: opts?.workId,
        roomId: opts?.roomId,
      };
      const cur = window.history.state as OverlayHistoryState | null;
      const cleanUrl = buildWorkUrl(undefined);
      if (replaceCurrent && cur?.ehaOverlay) {
        window.history.replaceState(nextState, '', cleanUrl);
      } else {
        window.history.pushState(nextState, '', cleanUrl);
      }
      setSelectedWork(null);
      setSelectedFromGallery(false);
      setGalleryInitialWorkId(opts?.workId);
      setGalleryInitialRoomId(opts?.roomId);
      setGalleryOpen(true);
    },
    [buildWorkUrl],
  );

  const closeOverlay = useCallback(() => {
    const cur = window.history.state as OverlayHistoryState | null;
    if (cur?.ehaOverlay) {
      window.history.back();
    } else {
      window.history.replaceState({}, '', buildWorkUrl(undefined));
      setSelectedWork(null);
      setSelectedFromGallery(false);
      setGalleryOpen(false);
    }
  }, [buildWorkUrl]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg px-6 text-center">
        <div className="max-w-md border border-line bg-wall p-8">
          <h1 className="font-serif text-3xl text-ink">Catalogue indisponible</h1>
          <p className="mt-3 text-[15px] text-muted">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 min-h-[44px] cursor-pointer bg-ink px-6 text-[14px] font-medium text-white"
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
    <div className="min-h-screen bg-bg text-ink">
      <Header artistName={data.artist} onOpenGallery={() => openGallery()} />

      <main>
        <Hero
          artistName={data.artist}
          tagline={data.tagline}
          featuredWork={heroWork}
          workCount={data.works.length}
          roomCount={data.rooms.length}
          onSelectWork={(w) => openWork(w, false)}
          onOpenGallery={() => openGallery()}
        />

        <SeriesChapters
          rooms={data.rooms}
          works={data.works}
          activeMedium={activeMedium}
          onMediumChange={setActiveMedium}
          onSelectWork={(w) => openWork(w, false)}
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
          fromGallery={selectedFromGallery}
          onClose={closeOverlay}
          onNavigate={navigateWork}
          onOpenInGallery={(w) => openGallery({ workId: w.id }, true)}
        />
      )}

      {galleryOpen && (
        <GalleryErrorBoundary onClose={closeOverlay}>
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
              paused={Boolean(selectedWork)}
              syncWorkId={selectedFromGallery ? selectedWork?.id : undefined}
              onClose={closeOverlay}
              onSelectWork={(work) => openWork(work, true)}
            />
          </Suspense>
        </GalleryErrorBoundary>
      )}
    </div>
  );
}
