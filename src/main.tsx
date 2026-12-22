import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

const AdminPage = lazy(() => import('./admin/AdminPage'));

if (import.meta.env.PROD) {
  import('@vercel/analytics').then((m) => m.inject()).catch(() => undefined);
  import('@vercel/speed-insights').then((m) => m.injectSpeedInsights()).catch(() => undefined);
}

// Block iOS Safari native pinch-zoom and multi-touch page zoom (keeps custom HD pinch inside ArtworkModal)
const preventGesture = (e: Event) => {
  const target = e.target as HTMLElement | null;
  if (!target?.closest('[data-allow-pinch="true"]')) {
    e.preventDefault();
  }
};
document.addEventListener('gesturestart', preventGesture, { passive: false });
document.addEventListener('gesturechange', preventGesture, { passive: false });
document.addEventListener('gestureend', preventGesture, { passive: false });

document.addEventListener(
  'touchmove',
  (e) => {
    if (e.touches.length > 1) {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-allow-pinch="true"]')) {
        e.preventDefault();
      }
    }
  },
  { passive: false },
);

const isAdminRoute = /^\/admin(\/|$)/i.test(window.location.pathname);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isAdminRoute ? (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-bg px-6">
            <p className="text-[17px] text-muted">Ouverture de la gestion…</p>
          </div>
        }
      >
        <AdminPage />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
