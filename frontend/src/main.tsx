import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { registerPwa } from './lib/pwa';
import './index.css';

const container = document.getElementById('root');

if (!container) {
  // Failing loudly beats a blank page with no explanation.
  throw new Error('Root element #root was not found in index.html');
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Registered after the first paint so the worker never competes with it, and it
// no-ops outside production and in browsers without service worker support.
registerPwa();
