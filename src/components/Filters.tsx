import { clsx } from "clsx";
import { FORMAT_PRESETS, MEDIA_TYPES, SORTS } from "@/lib/archive";
import type { SearchParams } from "@/types";

type Props = {
  params: SearchParams;
  setParams: (patch: Partial<SearchParams>) => void;
  onReset: () => void;
};

const DECADES = ["1930", "1950", "1970", "1990", "2000", "2010", "2020"];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-white/6 px-4 py-4 first:border-t-0">
      <h3 className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">{title}</h3>
      {children}
    </div>
  );
}

export default function Filters({ params, setParams, onReset }: Props) {
  return (
    <div className="glass sticky top-[76px] max-h-[calc(100vh-96px)] overflow-y-auto rounded-2xl">
      <div className="flex items-center justify-between px-4 pt-4">
        <h2 className="font-display text-sm font-semibold text-white">Filtri</h2>
        <button
          onClick={onReset}
          className="ring-focus rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-white/6 hover:text-rose-300"
        >
          Azzera
        </button>
      </div>

      <Section title="Tipo di media">
        <div className="grid gap-1">
          {MEDIA_TYPES.map((m) => {
            const active = params.mediatype === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setParams({ mediatype: m.id, page: 1 })}
                className={clsx(
                  "ring-focus flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition",
                  active
                    ? "bg-gold-400/12 text-gold-100 ring-1 ring-inset ring-gold-400/30"
                    : "text-slate-400 hover:bg-white/5 hover:text-slate-200",
                )}
              >
                <span className="w-5 text-center text-[13px]">{m.icon}</span>
                <span className="font-medium">{m.label}</span>
                {active && <span className="ml-auto text-gold-300">✓</span>}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Formato file">
        <select
          value={params.format}
          onChange={(e) => setParams({ format: e.target.value, page: 1 })}
          className="ring-focus w-full rounded-xl border border-white/10 bg-ink-850 px-3 py-2 text-[13px] text-slate-200 outline-none transition focus:border-gold-400/40"
        >
          <option value="">Tutti i formati</option>
          {FORMAT_PRESETS.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          Filtra gli item che contengono almeno un file nel formato scelto.
        </p>
      </Section>

      <Section title="Anno">
        <div className="flex items-center gap-2">
          <input
            type="number"
            inputMode="numeric"
            placeholder="da"
            value={params.yearFrom}
            onChange={(e) => setParams({ yearFrom: e.target.value, page: 1 })}
            className="ring-focus w-full rounded-xl border border-white/10 bg-ink-850 px-3 py-2 text-[13px] text-slate-200 outline-none transition focus:border-gold-400/40"
          />
          <span className="text-slate-600">–</span>
          <input
            type="number"
            inputMode="numeric"
            placeholder="a"
            value={params.yearTo}
            onChange={(e) => setParams({ yearTo: e.target.value, page: 1 })}
            className="ring-focus w-full rounded-xl border border-white/10 bg-ink-850 px-3 py-2 text-[13px] text-slate-200 outline-none transition focus:border-gold-400/40"
          />
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {DECADES.map((d) => (
            <button
              key={d}
              onClick={() => setParams({ yearFrom: d, yearTo: String(Number(d) + 9), page: 1 })}
              className="ring-focus rounded-lg border border-white/8 px-2 py-1 text-[11px] font-medium text-slate-400 transition hover:border-gold-400/35 hover:text-gold-200"
            >
              {d}s
            </button>
          ))}
        </div>
      </Section>

      <Section title="Ordina per">
        <select
          value={params.sort}
          onChange={(e) => setParams({ sort: e.target.value, page: 1 })}
          className="ring-focus w-full rounded-xl border border-white/10 bg-ink-850 px-3 py-2 text-[13px] text-slate-200 outline-none transition focus:border-gold-400/40"
        >
          {SORTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </Section>

      <Section title="Risultati per pagina">
        <div className="flex gap-1.5">
          {[24, 48, 96].map((r) => (
            <button
              key={r}
              onClick={() => setParams({ rows: r, page: 1 })}
              className={clsx(
                "ring-focus flex-1 rounded-lg border px-2 py-1.5 text-[12px] font-semibold transition",
                params.rows === r
                  ? "border-gold-400/40 bg-gold-400/12 text-gold-100"
                  : "border-white/8 text-slate-400 hover:text-slate-200",
              )}
            >
              {r}
            </button>
          ))}
        </div>
      </Section>

      <div className="px-4 pb-4 pt-1">
        <a
          href="https://archive.org/advancedsearch.php"
          target="_blank"
          rel="noreferrer"
          className="block rounded-xl border border-white/8 bg-white/3 px-3 py-2.5 text-[11px] leading-relaxed text-slate-500 transition hover:border-aqua-400/30 hover:text-aqua-300"
        >
          🔗 Sintassi Solr completa nella{" "}
          <span className="font-semibold">ricerca avanzata</span> ufficiale di Internet Archive.
        </a>
      </div>
    </div>
  );
}
