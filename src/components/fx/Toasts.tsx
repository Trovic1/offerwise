"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

type Toast = { id: number; text: string; tone: "error" | "ok"; leaving?: boolean };
const Ctx = createContext<(text: string, tone?: Toast["tone"]) => void>(() => {});

export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((t) => t.map((x) => (x.id === id ? { ...x, leaving: true } : x)));
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 220);
  }, []);

  const push = useCallback(
    (text: string, tone: Toast["tone"] = "error") => {
      const id = next.current++;
      setToasts((t) => [...t.slice(-2), { id, text, tone }]);
      setTimeout(() => dismiss(id), 6000);
    },
    [dismiss],
  );

  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[80] flex flex-col items-center gap-2 px-3 sm:inset-x-auto sm:right-4 sm:top-4 sm:items-end" aria-live="polite">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onDismiss={() => dismiss(t.id)} />
        ))}
      </div>
    </Ctx.Provider>
  );
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; dx: number } | null>(null);

  // Swipe sideways to dismiss.
  useEffect(() => {
    const el = ref.current!;
    const down = (e: PointerEvent) => {
      drag.current = { x: e.clientX, dx: 0 };
      el.setPointerCapture(e.pointerId);
      el.style.transition = "none";
    };
    const move = (e: PointerEvent) => {
      if (!drag.current) return;
      drag.current.dx = e.clientX - drag.current.x;
      el.style.transform = `translateX(${drag.current.dx}px)`;
      el.style.opacity = String(1 - Math.min(1, Math.abs(drag.current.dx) / 200));
    };
    const up = () => {
      if (!drag.current) return;
      const { dx } = drag.current;
      drag.current = null;
      el.style.transition = "";
      if (Math.abs(dx) > 80) onDismiss();
      else {
        el.style.transform = "";
        el.style.opacity = "";
      }
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [onDismiss]);

  return (
    <div
      ref={ref}
      role={toast.tone === "error" ? "alert" : "status"}
      style={{ touchAction: "pan-y" }}
      className={`toast glass pointer-events-auto flex w-full max-w-sm cursor-grab items-start gap-3 rounded-xl px-4 py-3 text-sm shadow-lg ${toast.leaving ? "toast-out" : "toast-in"}`}
    >
      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${toast.tone === "error" ? "bg-debt" : "bg-win"}`} aria-hidden />
      <span className="flex-1">{toast.text}</span>
      <button onClick={onDismiss} className="press -mr-1 text-muted hover:text-ink" aria-label="Dismiss">
        ×
      </button>
    </div>
  );
}
