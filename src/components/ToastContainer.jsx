import React from 'react';
import { Bell, CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

const STYLES = {
  success: {
    wrap: 'bg-emerald-950/95 text-white border-emerald-500/40',
    icon: <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />,
  },
  alert: {
    wrap: 'bg-slate-950/95 text-white border-orange-500/50',
    icon: <Bell className="h-4 w-4 text-orange-400 shrink-0" />,
  },
  error: {
    wrap: 'bg-rose-950/95 text-white border-rose-500/50',
    icon: <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />,
  },
  info: {
    wrap: 'bg-slate-900/95 text-white border-slate-700',
    icon: <Info className="h-4 w-4 text-sky-400 shrink-0" />,
  },
};

export default function ToastContainer({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none">
      {toasts.map((t) => {
        const s = STYLES[t.tone] || STYLES.info;
        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 shadow-xl backdrop-blur-md transition-all ${s.wrap}`}
          >
            <div className="mt-0.5">{s.icon}</div>
            <div className="min-w-0 flex-1">
              {t.title && <p className="text-xs font-bold leading-tight">{t.title}</p>}
              {t.message && <p className="text-xs text-slate-300 mt-0.5 leading-snug">{t.message}</p>}
            </div>
            <button
              onClick={() => onDismiss(t.id)}
              className="text-slate-400 hover:text-white p-0.5 -mr-1 rounded-md cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
