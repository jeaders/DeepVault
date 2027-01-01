import { useState } from "react";
import { clsx } from "clsx";
import { FORMAT_PRESETS, MEDIA_TYPES, SORTS } from "@/lib/archive";
import { QUERY_OPS, appendCondition, type QueryOp } from "@/lib/query";
import { type SavedView, viewSummary } from "@/lib/views";
import type { SearchParams } from "@/types";

type Props = {
  params: SearchParams;
  setParams: (patch: Partial<SearchParams>) => void;
  onApplyQuery: (q: string) => void;
  onReset: () => void;
  /** Viste salvate dall'utente. */
  views: SavedView[];
  /** Salva i parametri correnti come nuova vista con il nome indicato. */
  onSaveView: (name: string) => void;
  /** Applica una vista salvata. */
  onApplyView: (view: SavedView) => void;
  /** Elimina una vista salvata per id. */
  onDeleteView: (id: string) => void;
  /** Quando true il pannello viene mostrato dentro un bottom sheet (mobile/tablet). */
  embedded?: boolean;
};

const DECADES = ["1930", "1950", "1970", "1990", "2000", "2010", "2020"];

const BUILDER_FIELDS = [
  { id: "title", label: "Titolo" },
  { id: "creator", label: "Autore / Creatore" },
  { id: "subject", label: "Argomento" },
  { id: "description", label: "Descrizione" },
  { id: "collection", label: "Collezione" },
  { id: "identifier", label: "Identificativo" },
  { id: "publisher", label: "Editore" },
  { id: "language", label: "Lingua" },
  { id: "date", label: "Data" },
  { id: "year", label: "Anno" },
];

const LANGUAGES = [
  ["ita", "Italiano"], ["eng", "Inglese"], ["fra", "Francese"], ["deu", "Tedesco"],
  ["spa", "Spagnolo"], ["por", "Portoghese"], ["rus", "Russo"], ["jpn", "Giapponese"],
  ["zho", "Cinese"], ["ara", "Arabo"], ["nld", "Olandese"], ["pol", "Polacco"],
  ["ell", "Greco"], ["lat", "Latino"], ["hin", "Hindi"], ["kor", "Coreano"],
  ["swe", "Svedese"], ["ces", "Ceco"], ["dan", "Danese"], ["fin", "Finlandese"],
] as const;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-white/6 px-4 py-4 first:border-t-0">
      <h3 className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">{title}</h3>
      {children}
    </div>
  );
}

const inputCls =
  "ring-focus w-full rounded-xl border border-white/10 bg-ink-850 px-3 py-2.5 text-[13px] text-slate-200 outline-none transition focus:border-gold-400/40";

/** Costruttore visuale: compone token Solr e li concatena alla query corrente. */
function QueryBuilder({ query, onApply }: { query: string; onApply: (q: string) => void }) {
  const [field, setField] = useState("title");
  const [op, setOp] = useState<QueryOp>("AND");
  const [value, setValue] = useState("");

  const add = () => {
    if (!value.trim()) return;
    onApply(appendCondition(query, op, field, value));
    setValue("");
  };

  return (
    <div className="space-y-2">
      <div className="grid gap-1.5">
        <div className="flex gap-1.5">
          <select value={field} onChange={(e) => setField(e.target.value)} className={clsx(inputCls, "flex-1")}>
            {BUILDER_FIELDS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
          <select
            value={op}
            onChange={(e) => setOp(e.target.value as QueryOp)}
            className={clsx(inputCls, "w-24 shrink-0 font-mono")}
            aria-label="Operatore logico"
          >
            {QUERY_OPS.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-1.5">
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
            placeholder="valore da cercare…"
            spellCheck={false}
            className={inputCls}
          />
          <button
            onClick={add}
            disabled={!value.trim()}
            className={clsx(
              "ring-focus shrink-0 rounded-xl px-3.5 py-2.5 text-[12px] font-semibold transition",
              value.trim() ? "btn-gold" : "bg-white/6 text-slate-500",
            )}
          >
            + Aggiungi
          </button>
        </div>
      </div>
      {query.trim() && (
        <div className="flex items-center gap-2 rounded-lg border border-white/8 bg-ink-900/60 px-2.5 py-1.5">
          <code className="min-w-0 flex-1 truncate font-mono text-[10.5px] text-aqua-300/90" title={query}>
            {query}
          </code>
          <button
            onClick={() => onApply("")}
            className="ring-focus shrink-0 text-[10.5px] font-medium text-slate-500 transition hover:text-rose-300"
            title="Svuota la query"
          >
            Svuota
          </button>
        </div>
      )}
      <p className="text-[11px] leading-relaxed text-slate-500">
        Combina le condizioni con <code className="font-mono text-aqua-300/80">AND</code>,{" "}
        <code className="font-mono text-aqua-300/80">OR</code> o <code className="font-mono text-aqua-300/80">NOT</code>.
        L'anteprima sopra mostra la query Solr risultante.
      </p>
    </div>
  );
}

/** Gestione delle ricerche salvate come "viste" riutilizzabili. */
function SavedViews({
  views,
  onSave,
  onApply,
  onDelete,
}: {
  views: SavedView[];
  onSave: (name: string) => void;
  onApply: (view: SavedView) => void;
  onDelete: (id: string) => void;
}) {
  const [name, setName] = useState("");

  const save = () => {
    onSave(name);
    setName("");
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-1.5">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              save();
            }
          }}
          placeholder="nome della vista…"
          spellCheck={false}
          className={inputCls}
        />
        <button
          onClick={save}
          className="ring-focus shrink-0 rounded-xl px-3.5 py-2.5 text-[12px] font-semibold btn-gold transition"
        >
          Salva
        </button>
      </div>
      {views.length > 0 ? (
        <ul className="grid gap-1.5">
          {views.map((v) => (
            <li
              key={v.id}
              className="flex items-center gap-1.5 rounded-xl border border-white/8 bg-ink-900/50 px-2.5 py-2"
            >
              <button
                onClick={() => onApply(v)}
                className="ring-focus min-w-0 flex-1 text-left"
                title="Applica questa vista"
              >
                <span className="block truncate text-[12.5px] font-medium text-slate-200">
                  {v.name}
                </span>
                <span className="block truncate text-[10.5px] text-slate-500">
                  {viewSummary(v.params)}
                </span>
              </button>
              <button
                onClick={() => onDelete(v.id)}
                aria-label={`Elimina vista ${v.name}`}
                className="ring-focus shrink-0 rounded-lg px-2 py-1 text-[13px] text-slate-500 transition hover:bg-white/6 hover:text-rose-300"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[11px] leading-relaxed text-slate-500">
          Salva l'insieme di filtri e query correnti per riapplicarli con un tocco.
        </p>
      )}
    </div>
  );
}

export default function Filters({ params, setParams, onApplyQuery, onReset, views, onSaveView, onApplyView, onDeleteView, embedded }: Props) {
  return (
    <div
      className={clsx(
        embedded
          ? "pb-2"
          : "glass sticky top-[76px] max-h-[calc(100dvh-96px)] overflow-y-auto rounded-2xl",
      )}
    >
      {!embedded && (
        <div className="flex items-center justify-between px-4 pt-4">
          <h2 className="font-display text-sm font-semibold text-white">Filtri</h2>
          <button
            onClick={onReset}
            className="ring-focus rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-white/6 hover:text-rose-300"
          >
            Azzera
          </button>
        </div>
      )}

      <Section title="Tipo di media">
        <div className="grid gap-1">
          {MEDIA_TYPES.map((m) => {
            const active = params.mediatype === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setParams({ mediatype: m.id, page: 1 })}
                className={clsx(
                  "ring-focus flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-left text-[13px] transition",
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

      <Section title="Costruttore di query">
        <QueryBuilder query={params.query} onApply={onApplyQuery} />
      </Section>

      <Section title="Viste salvate">
        <SavedViews
          views={views}
          onSave={onSaveView}
          onApply={onApplyView}
          onDelete={onDeleteView}
        />
      </Section>

      <Section title="Formato file">
        <select
          value={params.format}
          onChange={(e) => setParams({ format: e.target.value, page: 1 })}
          className={inputCls}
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

      <Section title="Lingua">
        <input
          list="dv-languages"
          value={params.language}
          onChange={(e) => setParams({ language: e.target.value, page: 1 })}
          placeholder="Tutte le lingue"
          spellCheck={false}
          className={inputCls}
        />
        <datalist id="dv-languages">
          {LANGUAGES.map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </datalist>
      </Section>

      <Section title="Collezione">
        <input
          value={params.collection}
          onChange={(e) => setParams({ collection: e.target.value, page: 1 })}
          placeholder="es. etree, nasaimages…"
          spellCheck={false}
          className={inputCls}
        />
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          Limita a una collezione di Internet Archive specificandone l'identificativo.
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
            className={inputCls}
          />
          <span className="text-slate-600">–</span>
          <input
            type="number"
            inputMode="numeric"
            placeholder="a"
            value={params.yearTo}
            onChange={(e) => setParams({ yearTo: e.target.value, page: 1 })}
            className={inputCls}
          />
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {DECADES.map((d) => (
            <button
              key={d}
              onClick={() => setParams({ yearFrom: d, yearTo: String(Number(d) + 9), page: 1 })}
              className="ring-focus rounded-lg border border-white/8 px-2.5 py-2 text-[11px] font-medium text-slate-400 transition hover:border-gold-400/35 hover:text-gold-200"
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
          className={inputCls}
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
                "ring-focus flex-1 rounded-lg border px-2 py-2.5 text-[12px] font-semibold transition",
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
