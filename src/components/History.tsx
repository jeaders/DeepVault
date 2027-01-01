import { useMemo } from "react";
import clsx from "clsx";
import type { SearchDoc } from "@/types";
import { MEDIA_TYPES } from "@/lib/archive";
import ResultCard from "@/components/ResultCard";
import { EmptyState } from "@/components/ui";

/** Voce di cronologia: un item aperto, con il momento di apertura. */
export type HistEntry = SearchDoc & { openedAt: number };

function timeAgo(ts: number): string {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return "adesso";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min fa`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h fa`;
  const d = Math.floor(h / 24);
  if (d === 1) return "ieri";
  if (d < 7) return `${d} giorni fa`;
  return new Date(ts).toLocaleDateString("it-IT", { day: "numeric", month: "short" });
}

const typeLabel = (id: string) => MEDIA_TYPES.find((m) => m.id === id)?.label || id;
const typeIcon = (id: string) => MEDIA_TYPES.find((m) => m.id === id)?.icon || "🗂";

/**
 * Vista "Cronologia": statistiche locali (derivate dall'attività sul dispositivo)
 * e gli item aperti di recente, riutilizzando le card dei risultati.
 */
export default function History({
  entries,
  favoritesCount,
  recentsCount,
  view,
  isFavorite,
  onOpen,
  onToggleFavorite,
  onClear,
}: {
  entries: HistEntry[];
  favoritesCount: number;
  recentsCount: number;
  view: "grid" | "list";
  isFavorite: (id: string) => boolean;
  onOpen: (id: string) => void;
  onToggleFavorite: (doc: SearchDoc) => void;
  onClear: () => void;
}) {
  const byType = useMemo(() => {
    const m = new Map<string, number>();
    entries.forEach((e) => {
      const t = e.mediatype || "altro";
      m.set(t, (m.get(t) || 0) + 1);
    });
    const total = entries.length || 1;
    return [...m.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([type, n]) => ({ type, n, pct: Math.round((n / total) * 100) }));
  }, [entries]);

  const uniqueTypes = byType.length ? new Set(entries.map((e) => e.mediatype || "altro")).size : 0;

  const tiles = [
    { icon: "🧭", value: entries.length, label: "Item esplorati" },
    { icon: "★", value: favoritesCount, label: "Preferiti salvati" },
    { icon: "🔎", value: recentsCount, label: "Ricerche recenti" },
    { icon: "🗂", value: uniqueTypes, label: "Tipi diversi" },
  ];

  return (
    <div className="space-y-6">
      {/* Statistiche locali */}
      <section className="glass-soft rounded-2xl p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-white">Le tue statistiche</h2>
            <p className="mt-0.5 text-[12px] text-slate-500">
              Calcolate solo sul dispositivo, senza inviare nulla in rete.
            </p>
          </div>
          {entries.length > 0 && (
            <button
              onClick={onClear}
              className="ring-focus shrink-0 rounded-xl border border-white/10 bg-white/4 px-3 py-2 text-[12px] font-medium text-slate-200 transition hover:border-rose-400/40 hover:text-rose-200"
            >
              Svuota cronologia
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {tiles.map((t) => (
            <div key={t.label} className="rounded-2xl border border-white/8 bg-ink-850/60 p-4">
              <div className="text-lg">{t.icon}</div>
              <div className="mt-2 font-display text-2xl font-bold text-white">
                {t.value}
              </div>
              <div className="text-[11.5px] text-slate-400">{t.label}</div>
            </div>
          ))}
        </div>

        {byType.length > 0 && (
          <div className="mt-5">
            <h3 className="mb-2.5 text-[12px] font-semibold uppercase tracking-wider text-slate-500">
              Tipi più esplorati
            </h3>
            <div className="space-y-2.5">
              {byType.map(({ type, n, pct }) => (
                <div key={type}>
                  <div className="flex items-center justify-between text-[11.5px]">
                    <span className="text-slate-300">
                      {typeIcon(type)} {typeLabel(type)}
                    </span>
                    <span className="font-mono text-slate-500">
                      {n} · {pct}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/6">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-gold-400 to-aqua-400"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Item aperti di recente */}
      {entries.length === 0 ? (
        <EmptyState
          title="Nessun item aperto di recente"
          hint="Gli item che apri compariranno qui, così potrai ritrovarli in un tocco."
        />
      ) : (
        <section>
          <h3 className="mb-3 font-display text-[13px] font-semibold text-white">
            Aperti di recente
          </h3>
          <div
            className={clsx(
              view === "list"
                ? "flex flex-col gap-3"
                : "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4",
            )}
          >
            {entries.map((e, i) => (
              <div key={e.identifier} className="relative">
                <ResultCard
                  doc={e}
                  index={i % 12}
                  variant={view}
                  onOpen={onOpen}
                  favorite={isFavorite(e.identifier)}
                  onToggleFavorite={onToggleFavorite}
                />
                <span className="pointer-events-none absolute bottom-2 right-2 rounded-md bg-ink-950/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 backdrop-blur">
                  {timeAgo(e.openedAt)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
