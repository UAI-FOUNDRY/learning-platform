import React, { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icon';

const TONES = {
  success: { box: 'border-emerald-200 bg-emerald-50 text-emerald-900', icon: 'checkCircle' },
  error: { box: 'border-red-200 bg-red-50 text-red-900', icon: 'alert' },
  info: { box: 'border-mocha-border bg-mocha-card text-brown-soft', icon: 'bell' },
};

/**
 * Lightweight page-level toasts.
 *   const { toasts, showToast, dismissToast } = useToasts();
 *   showToast('Saved', 'success');
 *   <ToastStack toasts={toasts} onDismiss={dismissToast} />
 */
export function useToasts(timeoutMs = 5000) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef({});

  const dismissToast = useCallback((id) => {
    clearTimeout(timers.current[id]);
    delete timers.current[id];
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, tone = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((list) => [...list.slice(-3), { id, message, tone }]);
      timers.current[id] = setTimeout(() => dismissToast(id), timeoutMs);
    },
    [dismissToast, timeoutMs]
  );

  useEffect(() => {
    const pending = timers.current;
    return () => Object.values(pending).forEach(clearTimeout);
  }, []);

  return { toasts, showToast, dismissToast };
}

export function ToastStack({ toasts, onDismiss }) {
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
      {toasts.map((t) => {
        const tone = TONES[t.tone] || TONES.info;
        return (
          <div
            key={t.id}
            role={t.tone === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm shadow-warm-lg ${tone.box}`}
          >
            <Icon name={tone.icon} className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="flex-1">{t.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="rounded p-0.5 opacity-70 hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40"
              aria-label="Dismiss notification"
            >
              <Icon name="close" className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
