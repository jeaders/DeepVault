import { useEffect, useRef, useState, type ReactNode } from "react";
import { clsx } from "clsx";

const DEFAULT_DETENTS = [0.88];

/**
 * Pannello a scomparsa dal basso (bottom sheet) in stile Material: usato su
 * smartphone/tablet per i filtri, dove il layout desktop mostra la sidebar.
 * Si chiude con il tap sul backdrop, il tasto Esc o trascinando la maniglia.
 *
 * Con più di un valore in `detents` (frazioni dell'altezza viewport) il pannello
 * diventa "a scatti": trascinando cambia altezza e al rilascio si aggancia al
 * punto più vicino (es. [0.6, 0.88] → mezzo / intero); trascinandolo sotto il
 * minimo si chiude.
 */
export default function BottomSheet({
  open,
  onClose,
  title,
  children,
  footer,
  detents = DEFAULT_DETENTS,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  detents?: number[];
}) {
  const snap = detents.length > 1;
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [detent, setDetent] = useState(detents.length - 1);
  const [dragH, setDragH] = useState<number | null>(null);
  const startY = useRef<number | null>(null);
  const startH = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      setDragY(0);
      setDragging(false);
      setDragH(null);
      setDetent(detents.length - 1);
      startY.current = null;
      startH.current = null;
    }
  }, [open, detents.length]);

  if (!open) return null;

  const onTouchStart = (e: React.TouchEvent) => {
    startY.current = e.touches[0]?.clientY ?? null;
    setDragging(true);
    if (snap) {
      const h = detents[detent] * window.innerHeight;
      startH.current = h;
      setDragH(h);
    }
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (startY.current === null) return;
    const dy = (e.touches[0]?.clientY ?? startY.current) - startY.current;
    if (!snap) {
      setDragY(dy > 0 ? dy : 0);
      return;
    }
    if (startH.current === null) return;
    const vh = window.innerHeight;
    const minH = detents[0] * vh * 0.6;
    const maxH = Math.max(...detents) * vh;
    setDragH(Math.min(maxH, Math.max(minH, startH.current - dy)));
  };

  const onTouchEnd = () => {
    setDragging(false);
    startY.current = null;
    if (!snap) {
      if (dragY > 110) onClose();
      else setDragY(0);
      return;
    }
    const h = dragH;
    startH.current = null;
    setDragH(null);
    if (h === null) return;
    const vh = window.innerHeight;
    if (h < detents[0] * vh * 0.7) {
      onClose();
      return;
    }
    let best = 0;
    let bestDist = Infinity;
    detents.forEach((d, i) => {
      const dist = Math.abs(d * vh - h);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    });
    setDetent(best);
  };

  const heightStyle = snap
    ? { height: dragH ?? detents[detent] * window.innerHeight }
    : undefined;

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div
        className="absolute inset-0 bg-ink-950/75 backdrop-blur-sm transition-opacity"
        style={{ opacity: Math.max(0.15, 1 - dragY / 300) }}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={clsx(
          "pop-in absolute inset-x-0 bottom-0 flex flex-col overflow-hidden rounded-t-3xl border-t border-white/10 bg-ink-900 shadow-panel",
          !snap && "max-h-[88dvh]",
        )}
        style={{
          ...heightStyle,
          transform: snap ? undefined : `translateY(${dragY}px)`,
          transition: dragging
            ? "none"
            : "transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), height 0.28s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <div
          className="shrink-0 cursor-grab touch-none px-4 pt-2.5 active:cursor-grabbing"
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onTouchCancel={onTouchEnd}
        >
          <div className="mx-auto h-1.5 w-11 rounded-full bg-white/20" />
          <div className="mt-2.5 flex items-center justify-between">
            <h2 className="font-display text-[15px] font-semibold text-white">{title}</h2>
            <button
              onClick={onClose}
              aria-label="Chiudi"
              className="ring-focus grid h-9 w-9 place-items-center rounded-xl border border-white/10 text-slate-400 transition active:bg-white/10 active:text-slate-100"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>

        {footer && (
          <div
            className="shrink-0 border-t border-white/8 bg-ink-950/85 px-4 py-3"
            style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 0.75rem)" }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
