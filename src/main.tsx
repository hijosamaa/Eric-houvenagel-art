import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

if (import.meta.env.PROD) {
  import('@vercel/analytics').then((m) => m.inject()).catch(() => undefined);
  import('@vercel/speed-insights').then((m) => m.injectSpeedInsights()).catch(() => undefined);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
