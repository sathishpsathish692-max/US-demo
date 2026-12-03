"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";

type ToastKind = "success" | "error" | "info" | "warning";

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  kind: ToastKind;
}

interface ToastContextValue {
  pushToast: (toast: Omit<ToastItem, "id">) => void;
}

const ToastContext = createContext<ToastContextValue>({
  pushToast: () => {},
});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div
        role="region"
        aria-label="Notifications"
        aria-live="polite"
        className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      >
        {toasts.map((t) => {
          const Icon =
            t.kind === "success"
              ? CheckCircle2
              : t.kind === "error" || t.kind === "warning"
                ? AlertTriangle
                : Info;
          const tone =
            t.kind === "success"
              ? "border-emerald-500/35 bg-slate-900/95 text-emerald-100"
              : t.kind === "error"
                ? "border-rose-500/40 bg-slate-900/95 text-rose-100"
                : t.kind === "warning"
                  ? "border-amber-500/40 bg-slate-900/95 text-amber-100"
                  : "border-cyan-500/35 bg-slate-900/95 text-slate-100";
          const iconTone =
            t.kind === "success"
              ? "text-emerald-400"
              : t.kind === "error"
                ? "text-rose-400"
                : t.kind === "warning"
                  ? "text-amber-400"
                  : "text-cyan-400";

          return (
            <div
              key={t.id}
              className={`pointer-events-auto rounded-xl border px-4 py-3 shadow-2xl backdrop-blur-xl flex items-start gap-3 transition-all ${tone}`}
            >
              <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconTone}`} />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-white">{t.title}</div>
                {t.description && (
                  <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">{t.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Close notification"
                className="text-slate-400 hover:text-white p-0.5 rounded"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
