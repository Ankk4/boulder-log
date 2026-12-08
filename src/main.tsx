import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { setUpdateReady } from './utils/appUpdate';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Dev and tests never register a service worker. A new version only shows the update banner;
// nothing reloads until the user taps Update.
if (import.meta.env.PROD) {
  void import('virtual:pwa-register').then(({ registerSW }) => {
    const update = registerSW({
      onNeedRefresh: () => {
        setUpdateReady(() => {
          void update(true);
        });
      },
    });
  });
}
