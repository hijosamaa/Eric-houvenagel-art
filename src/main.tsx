import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
