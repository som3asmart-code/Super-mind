import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      window.dispatchEvent(new CustomEvent('supermind:sw-update'));
    },
    onRegisterError() {
      // Ignore registration errors in restricted preview iframes
    },
  });
  window.__supermindUpdateSW = updateSW;
}

createRoot(document.getElementById('root')!).render(<App />);
