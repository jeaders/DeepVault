import { useEffect, useState } from "react";
import { clsx } from "clsx";
import {
  clearDiagnostics,
  getDiagnostics,
  subscribeDiagnostics,
  type MonitorEvent,
} from "@/lib/monitor";

const KIND_META: Record<MonitorEvent["kind"], { icon: string; label: string }> = {
  error: { icon: "⛔", label: "Errore" },
  network: { icon: "🌐", label: "Rete" },
};

/** Formattazione compatta del tempo trascorso, in italiano. */
function timeAgo(ts: number): string {
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return "adesso";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min fa`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h fa`;
  return new Date(ts).toLocaleDateString("it-IT", { day: "2-digit", month: "short" });
}

/**
 * Pannello di diagnostica: mostra gli errori runtime e le richieste di rete
 * fallite registrati localmente (registro circolare). Utile per il supporto e
 * per verificare i problemi in produzione senza aprire la console.
 */
export default function Diagnostics({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [events, setEvents] = useState<MonitorEvent[]>(() => getDiagnostics());

  useEffect(() => subscribeDiagnostics(setEvents), []);

  useEffect(() => {
    if (!open) return;
    setEvents(getDiagnostics());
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

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-ink-950/80 backdrop-blur-md sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Diagnostica"
        className="pop-in glass flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-white/10 shadow-panel sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/8 px-5 py-4">
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-semibold text-white">Diagnostica</h2>
            <p className="mt-0.5 text-[12px] text-slate-400">
              {events.length > 0
                ? `${events.length} eventi recenti registrati sul dispositivo.`
                : "Nessun errore registrato."}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Chiudi"
            className="ring-focus grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 text-slate-400 transition hover:text-slate-100"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {events.length === 0 ? (
            <p className="px-1 py-8 text-center text-[13px] text-slate-500">
              Tutto tranquillo: qui compariranno gli errori e le richieste di rete fallite.
            </p>
          ) : (
            <ul className="space-y-2">
              {events.map((e) => {
                const meta = KIND_META[e.kind];
                return (
                  <li
                    key={e.id}
                    className="rounded-xl border border-white/8 bg-white/4 px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2 text-[11px]">
                      <span aria-hidden="true">{meta.icon}</span>
                      <span
                        className={clsx(
                          "font-semibold",
                          e.kind === "error" ? "text-rose-300" : "text-aqua-300",
                        )}
                      >
                        {meta.label}
                      </span>
                      {e.context && <span className="text-slate-500">· {e.context}</span>}
                      <span className="ml-auto shrink-0 text-slate-500">{timeAgo(e.at)}</span>
                    </div>
                    <p className="mt-1 break-words font-mono text-[11px] leading-relaxed text-slate-300">
                      {e.message}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div
          className="flex shrink-0 items-center gap-2 border-t border-white/8 bg-ink-950/85 px-5 py-3"
          style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 0.75rem)" }}
        >
          <button
            onClick={clearDiagnostics}
            disabled={events.length === 0}
            className="ring-focus rounded-xl border border-white/10 bg-white/4 px-4 py-2.5 text-[13px] font-medium text-slate-200 transition hover:border-rose-400/40 hover:text-rose-200 disabled:opacity-40"
          >
            Svuota registro
          </button>
          <button
            onClick={onClose}
            className="ring-focus btn-gold flex-1 rounded-xl px-4 py-2.5 text-[13px] font-semibold"
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
}
