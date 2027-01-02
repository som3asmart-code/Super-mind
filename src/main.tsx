import { Component, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

interface BoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { hasError: true, message: error?.message || '' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App render error:', error, info);
  }

  private handleReload = async () => {
    try {
      if ('caches' in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((k) => window.caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {
      // ignore cleanup errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="flex min-h-dvh items-center justify-center bg-slate-950 p-6 text-center text-white"
        >
          <div className="w-full max-w-sm rounded-3xl border border-amber-400/40 bg-slate-900 p-6 shadow-2xl">
            <h1 className="text-xl font-extrabold text-amber-300">حدث خطأ أثناء عرض التطبيق</h1>
            <p className="mt-2 text-sm text-slate-300">
              اضغط الزر بالأسفل لإعادة تحميل أحدث نسخة من البرنامج بشكل سليم.
            </p>
            <button
              type="button"
              onClick={() => void this.handleReload()}
              className="mt-5 inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-2xl bg-amber-400 px-5 text-sm font-extrabold text-slate-950 hover:bg-amber-300"
            >
              إعادة تحميل التطبيق
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const host = window.location.hostname || '';
  const isPreviewEnv =
    host.includes('ais-dev-') ||
    host.includes('ais-pre-') ||
    (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

  if (isPreviewEnv) {
    // Unregister stale preview service workers so old hashed JS bundles never cause a white screen
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => undefined);
    if ('caches' in window) {
      window.caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => window.caches.delete(k))))
        .catch(() => undefined);
    }
  } else {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        window.dispatchEvent(new CustomEvent('supermind:sw-update'));
      },
      onRegisterError() {
        // Ignore registration errors in restricted WebViews
      },
    });
    window.__supermindUpdateSW = updateSW;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
