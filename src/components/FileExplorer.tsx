import { useMemo, useRef, useState } from "react";
import { clsx } from "clsx";
import type { FileKind, ItemFile } from "@/types";
import { KIND_ICON, KIND_LABEL, fileKind, fileUrl, formatBytes } from "@/lib/archive";

type SortField = "name" | "format" | "size";
type SortDir = "asc" | "desc";

const SORT_FIELDS: { field: SortField; label: string }[] = [
  { field: "name", label: "Nome" },
  { field: "format", label: "Formato" },
  { field: "size", label: "Dimensione" },
];

const PAGE = 250;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Avvia il download di un file tramite iframe nascosto: nessuna navigazione, nessun popup. */
function triggerDownload(url: string) {
  const iframe = document.createElement("iframe");
  iframe.style.display = "none";
  iframe.src = url;
  document.body.appendChild(iframe);
  window.setTimeout(() => iframe.remove(), 60_000);
}

export default function FileExplorer({
  identifier,
  files,
  activeName,
  onSelect,
}: {
  identifier: string;
  files: ItemFile[];
  activeName?: string;
  onSelect: (file: ItemFile) => void;
}) {
  const [filter, setFilter] = useState("");
  const [formatFilter, setFormatFilter] = useState("");
  const [kindFilter, setKindFilter] = useState<FileKind | "">("");
  const [onlyOriginal, setOnlyOriginal] = useState(false);
  const [sort, setSort] = useState<{ field: SortField; dir: SortDir }>({ field: "name", dir: "asc" });
  const [limit, setLimit] = useState(PAGE);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  // Selezione multipla + coda di download (una funzionalità tipica da PC, ora anche su mobile).
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [queue, setQueue] = useState<{ done: number; total: number } | null>(null);
  const cancelRef = useRef(false);

  const formats = useMemo(() => {
    const set = new Map<string, number>();
    files.forEach((f) => {
      if (f.format) set.set(f.format, (set.get(f.format) || 0) + 1);
    });
    return [...set.entries()].sort((a, b) => b[1] - a[1]);
  }, [files]);

  const kinds = useMemo(() => {
    const set = new Map<FileKind, number>();
    files.forEach((f) => {
      const k = fileKind(f);
      set.set(k, (set.get(k) || 0) + 1);
    });
    return [...set.entries()].sort((a, b) => b[1] - a[1]);
  }, [files]);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    let out = files.filter((f) => {
      if (q && !f.name.toLowerCase().includes(q)) return false;
      if (formatFilter && f.format !== formatFilter) return false;
      if (kindFilter && fileKind(f) !== kindFilter) return false;
      if (onlyOriginal && f.source !== "original") return false;
      return true;
    });
    const cmp: Record<SortField, (a: ItemFile, b: ItemFile) => number> = {
      name: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }),
      format: (a, b) => (a.format || "").localeCompare(b.format || ""),
      size: (a, b) => Number(a.size || 0) - Number(b.size || 0),
    };
    out = [...out].sort((a, b) => {
      const r = cmp[sort.field](a, b);
      return sort.dir === "asc" ? r : -r;
    });
    return out;
  }, [files, filter, formatFilter, kindFilter, onlyOriginal, sort]);

  const visible = filtered.slice(0, limit);

  const groups = useMemo(() => {
    const map = new Map<string, ItemFile[]>();
    visible.forEach((f) => {
      const idx = f.name.lastIndexOf("/");
      const dir = idx > 0 ? f.name.slice(0, idx) : "•  File principali";
      if (!map.has(dir)) map.set(dir, []);
      map.get(dir)!.push(f);
    });
    return [...map.entries()];
  }, [visible]);

  const allSelected = filtered.length > 0 && filtered.every((f) => selected.has(f.name));

  const toggle = (name: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  const toggleAll = () =>
    setSelected(allSelected ? new Set() : new Set(filtered.map((f) => f.name)));

  /** Tap su un'intestazione: cambia campo o inverte la direzione (asc/desc). */
  const toggleSort = (field: SortField) =>
    setSort((s) =>
      s.field === field
        ? { field, dir: s.dir === "asc" ? "desc" : "asc" }
        : { field, dir: field === "name" ? "asc" : "desc" },
    );

  /** Scarica in sequenza i file indicati, con pausa tra un file e l'altro. */
  const runQueue = async (names: string[]) => {
    if (!names.length) return;
    cancelRef.current = false;
    setQueue({ done: 0, total: names.length });
    for (let i = 0; i < names.length; i++) {
      if (cancelRef.current) break;
      triggerDownload(fileUrl(identifier, names[i], true));
      setQueue({ done: i + 1, total: names.length });
      if (i < names.length - 1) await sleep(1200);
    }
    setQueue(null);
    cancelRef.current = false;
    setSelected(new Set());
    setSelectMode(false);
  };

  return (
    <div className="glass flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl">
      <div className="border-b border-white/6 p-3.5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-white">
            File all'interno dell'item
          </h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setSelectMode((v) => !v);
                setSelected(new Set());
              }}
              disabled={!!queue}
              className={clsx(
                "ring-focus rounded-lg border px-2.5 py-1 text-[11px] font-medium transition disabled:opacity-50",
                selectMode
                  ? "border-gold-400/40 bg-gold-400/12 text-gold-100"
                  : "border-white/8 text-slate-400 hover:text-slate-200",
              )}
            >
              {selectMode ? "Annulla" : "Seleziona"}
            </button>
            <span className="rounded-full bg-white/5 px-2.5 py-1 font-mono text-[11px] text-slate-400">
              {filtered.length}/{files.length}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-ink-900/70 px-3 py-2 transition focus-within:border-gold-400/40">
          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-slate-500" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.2-3.2" />
          </svg>
          <input
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setLimit(PAGE);
            }}
            placeholder="Filtra per nome file…"
            spellCheck={false}
            className="ring-focus min-w-0 flex-1 bg-transparent font-mono text-[12px] text-slate-200 placeholder:font-sans placeholder:text-slate-500 focus:outline-none"
          />
          {filter && (
            <button
              onClick={() => setFilter("")}
              className="ring-focus rounded-md text-slate-500 transition hover:text-slate-200"
              aria-label="Cancella filtro"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <select
            value={kindFilter}
            onChange={(e) => {
              setKindFilter(e.target.value as FileKind | "");
              setLimit(PAGE);
            }}
            className="ring-focus max-w-[46%] flex-1 rounded-lg border border-white/8 bg-ink-900/70 px-2.5 py-1.5 text-[11.5px] text-slate-300 outline-none transition focus:border-gold-400/40"
          >
            <option value="">Tutti i tipi</option>
            {kinds.map(([k, n]) => (
              <option key={k} value={k}>
                {KIND_ICON[k]} {KIND_LABEL[k]} ({n})
              </option>
            ))}
          </select>
          <select
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value)}
            className="ring-focus max-w-[46%] flex-1 rounded-lg border border-white/8 bg-ink-900/70 px-2.5 py-1.5 text-[11.5px] text-slate-300 outline-none transition focus:border-gold-400/40"
          >
            <option value="">Tutti i formati</option>
            {formats.map(([f, n]) => (
              <option key={f} value={f}>
                {f} ({n})
              </option>
            ))}
          </select>
          <button
            onClick={() => setOnlyOriginal((v) => !v)}
            className={clsx(
              "ring-focus rounded-lg border px-2.5 py-1.5 text-[11.5px] font-medium transition",
              onlyOriginal
                ? "border-gold-400/40 bg-gold-400/12 text-gold-100"
                : "border-white/8 text-slate-400 hover:text-slate-200",
            )}
            title="Mostra solo i file caricati dall'utente"
          >
            Solo originali
          </button>
        </div>

        {/* Barra di selezione multipla / coda di download */}
        {selectMode && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-gold-400/25 bg-gold-400/8 px-3 py-2">
            <label className="flex items-center gap-2 text-[11.5px] font-medium text-slate-200">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleAll}
                className="h-4 w-4 accent-gold-400"
              />
              {selected.size} selezionati
            </label>
            <button
              onClick={() => void runQueue([...selected])}
              disabled={!selected.size || !!queue}
              className="ring-focus btn-gold ml-auto rounded-lg px-3 py-1.5 text-[11.5px] font-semibold disabled:opacity-40"
            >
              ↓ Scarica selezionati
            </button>
            {selected.size > 0 && (
              <button
                onClick={() => setSelected(new Set())}
                className="ring-focus rounded-lg border border-white/10 bg-white/4 px-2.5 py-1.5 text-[11.5px] text-slate-300 transition active:bg-white/10"
              >
                Deseleziona
              </button>
            )}
          </div>
        )}

        {queue && (
          <div className="mt-2.5 flex items-center gap-2.5 rounded-xl border border-aqua-400/25 bg-white/4 px-3 py-2 text-[11.5px] text-aqua-200">
            <span className="min-w-0 flex-1">
              Scaricamento {queue.done}/{queue.total}…
            </span>
            <span className="hidden font-mono text-[10px] text-slate-500 sm:block">
              pausa 1,2s tra i file
            </span>
            <button
              onClick={() => {
                cancelRef.current = true;
              }}
              className="ring-focus shrink-0 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11.5px] font-medium text-slate-200 transition active:bg-white/10"
            >
              Annulla
            </button>
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        {/* Intestazioni ordinabili: tap per cambiare campo o invertire la direzione. */}
        <div className="sticky top-0 z-10 mb-1.5 flex items-center gap-1 rounded-lg border border-white/6 bg-ink-900/90 px-1 py-1 backdrop-blur">
          {SORT_FIELDS.map(({ field, label }) => {
            const activeField = sort.field === field;
            return (
              <button
                key={field}
                onClick={() => toggleSort(field)}
                aria-label={`Ordina per ${label}`}
                aria-pressed={activeField}
                className={clsx(
                  "ring-focus flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium transition",
                  field === "name" ? "flex-[2] justify-start" : "flex-1 justify-center",
                  activeField
                    ? "bg-gold-400/12 text-gold-100"
                    : "text-slate-400 hover:bg-white/5 hover:text-slate-200",
                )}
              >
                {label}
                <span className={clsx("font-mono text-[10px]", !activeField && "text-slate-600")}>
                  {activeField ? (sort.dir === "asc" ? "↑" : "↓") : "↕"}
                </span>
              </button>
            );
          })}
        </div>

        {filtered.length === 0 && (
          <p className="py-10 text-center text-[13px] text-slate-500">
            Nessun file corrisponde ai filtri correnti.
          </p>
        )}

        {groups.map(([dir, list]) => {
          const isRoot = dir === "•  File principali";
          const isCollapsed = collapsed[dir];
          return (
            <div key={dir} className="mb-1.5">
              {!isRoot && (
                <button
                  onClick={() => setCollapsed((c) => ({ ...c, [dir]: !c[dir] }))}
                  className="ring-focus mb-1 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition hover:bg-white/5"
                >
                  <span className="text-[12px] text-gold-300">{isCollapsed ? "▸" : "▾"}</span>
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-slate-500" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path d="M4 7V5a1 1 0 0 1 1-1h4l2 2h8a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />
                  </svg>
                  <span className="truncate font-mono text-[11px] text-slate-400">{dir}/</span>
                  <span className="ml-auto font-mono text-[10px] text-slate-600">{list.length}</span>
                </button>
              )}

              {!isCollapsed && (
                <ul className={clsx(isRoot ? "" : "ml-3 border-l border-white/6 pl-1")}>
                  {list.map((f) => {
                    const kind = fileKind(f);
                    const active = f.name === activeName;
                    const short = f.name.split("/").pop() || f.name;
                    return (
                      <li key={f.name} className="cv-row">
                        <div
                          role="button"
                          tabIndex={0}
                          aria-pressed={selectMode ? selected.has(f.name) : undefined}
                          onClick={() => (selectMode ? toggle(f.name) : onSelect(f))}
                          onKeyDown={(e) => {
                            if (e.key !== "Enter") return;
                            if (selectMode) toggle(f.name);
                            else onSelect(f);
                          }}
                          className={clsx(
                            "ring-focus group mb-0.5 flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 transition",
                            (selectMode && selected.has(f.name)) || (active && !selectMode)
                              ? "bg-gold-400/12 ring-1 ring-inset ring-gold-400/30"
                              : "hover:bg-white/5",
                          )}
                        >
                          {selectMode && (
                            <input
                              type="checkbox"
                              checked={selected.has(f.name)}
                              onChange={() => toggle(f.name)}
                              onClick={(e) => e.stopPropagation()}
                              aria-label={`Seleziona ${short}`}
                              className="h-4 w-4 shrink-0 accent-gold-400"
                            />
                          )}
                          <span
                            className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-white/5 text-[12px]"
                            title={KIND_LABEL[kind]}
                          >
                            {KIND_ICON[kind]}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p
                              className={clsx(
                                "truncate font-mono text-[11.5px]",
                                active ? "text-gold-100" : "text-slate-300",
                              )}
                              title={f.name}
                            >
                              {short}
                            </p>
                            <p className="truncate text-[10px] text-slate-600">
                              {f.format || "—"} · {formatBytes(Number(f.size))}
                              {f.length ? ` · ${f.length}` : ""}
                            </p>
                          </div>
                          {f.source === "original" && (
                            <span className="hidden shrink-0 rounded bg-white/5 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-slate-500 sm:block">
                              orig
                            </span>
                          )}
                          <a
                            href={fileUrl(identifier, f.name, true)}
                            onClick={(e) => e.stopPropagation()}
                            title="Scarica questo file"
                            className="ring-focus hover-reveal grid h-9 w-9 shrink-0 place-items-center rounded-md text-slate-500 opacity-0 transition hover:bg-white/10 hover:text-gold-200 group-hover:opacity-100"
                          >
                            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                              <path d="M12 3v12m0 0 4-4m-4 4-4-4M4 19h16" />
                            </svg>
                          </a>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}

        {filtered.length > limit && (
          <button
            onClick={() => setLimit((l) => l + PAGE)}
            className="ring-focus mt-2 w-full rounded-xl border border-white/8 bg-white/4 py-2.5 text-[12px] font-medium text-slate-300 transition hover:border-gold-400/35 hover:text-gold-100"
          >
            Mostra altri {Math.min(PAGE, filtered.length - limit)} file
          </button>
        )}
      </div>
    </div>
  );
}
