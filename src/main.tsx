import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Ignore noise injected by unrelated third-party browser extensions
function isExternalExtensionError(source?: string, message?: string, stack?: string): boolean {
  const combined = `${source ?? ''} ${message ?? ''} ${stack ?? ''}`;
  return (
    combined.includes('chrome-extension://') ||
    combined.includes('moz-extension://') ||
    combined.includes('safari-extension://')
  );
}

window.addEventListener('error', (event) => {
  const stack = event.error instanceof Error ? event.error.stack : undefined;
  if (isExternalExtensionError(event.filename, event.message, stack)) {
    event.preventDefault();
    return;
  }
  const detail = event.message || (event.error instanceof Error ? event.error.message : 'Unknown error');
  console.error(`[App error] ${detail}`);
});

window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason;
  const reasonName = (reason as { name?: string } | null | undefined)?.name ?? '';
  if (reasonName === 'AbortError') {
    event.preventDefault();
    return;
  }
  const text =
    reason instanceof Error
      ? `${reason.stack ?? ''} ${reason.message}`
      : typeof reason === 'string'
        ? reason
        : reason && typeof reason === 'object'
          ? (() => {
              try {
                return JSON.stringify(reason);
              } catch {
                return String(reason);
              }
            })()
          : String(reason ?? '');
  if (isExternalExtensionError('', text)) {
    event.preventDefault();
    return;
  }
  const summary = (reason instanceof Error ? reason.message || reason.name : text).trim().slice(0, 300);
  console.error(`[App unhandledrejection] ${summary || 'Unknown promise rejection'}`);
});

createRoot(document.getElementById('root')!).render(<App />);
