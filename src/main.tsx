import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import App from './App';
import { catalog, contentIssues } from './content/registry';
import { DexieProgressStore } from './storage/dexie-store';
import { ProgressProvider } from './storage/progress-context';

const store = new DexieProgressStore();

// Handy for debugging content from the browser console.
(window as unknown as { __DERIVE__: unknown }).__DERIVE__ = { catalog, contentIssues };

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  registerSW({ immediate: true });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ProgressProvider store={store} catalog={catalog}>
        <App />
      </ProgressProvider>
    </BrowserRouter>
  </StrictMode>,
);
