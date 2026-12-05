import { createRoot } from 'react-dom/client';
import '@fontsource-variable/dm-sans';
import { App } from './App';
import './styles.css';

const root = document.getElementById('root');
if (root) createRoot(root).render(<App />);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      // The game remains playable when browser settings block offline caching.
    });
  });
}

if (import.meta.env.DEV && 'serviceWorker' in navigator) {
  const worker = new URL(`${import.meta.env.BASE_URL}sw.js`, window.location.href).href;
  void navigator.serviceWorker.getRegistration().then((registration) => {
    if (registration?.active?.scriptURL === worker) return registration.update();
  }).catch(() => {
    // The development server can still load when service workers are blocked.
  });
}
