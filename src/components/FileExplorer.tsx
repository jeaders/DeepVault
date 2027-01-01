import { useMemo, useState } from "react";
import { clsx } from "clsx";
import type { FileKind, ItemFile } from "@/types";
import { KIND_ICON, KIND_LABEL, fileKind, fileUrl, formatBytes } from "@/lib/archive";

type SortMode = "name" | "size-desc" | "size-asc" | "format";

const PAGE = 250;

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
  const [sort, setSort] = useState<SortMode>("name");
  const [limit, setLimit] = useState(PAGE);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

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
    const cmp: Record<SortMode, (a: ItemFile, b: ItemFile) => number> = {
      name: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }),
      "size-desc": (a, b) => Number(b.size || 0) - Number(a.size || 0),
      "size-asc": (a, b) => Number(a.size || 0) - Number(b.size || 0),
      format: (a, b) => (a.format || "").localeCompare(b.format || ""),
    };
    out = [...out].sort(cmp[sort]);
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

  return (
    <div className="glass flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl">
      <div className="border-b border-white/6 p-3.5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-white">
            File all'interno dell'item
          </h3>
          <span className="rounded-full bg-white/5 px-2.5 py-1 font-mono text-[11px] text-slate-400">
            {filtered.length}/{files.length}
          </span>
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
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortMode)}
            className="ring-focus flex-1 rounded-lg border border-white/8 bg-ink-900/70 px-2.5 py-1.5 text-[11.5px] text-slate-300 outline-none transition focus:border-gold-400/40"
          >
            <option value="name">Nome</option>
            <option value="size-desc">Dimensione ↓</option>
            <option value="size-asc">Dimensione ↑</option>
            <option value="format">Formato</option>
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
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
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
                          onClick={() => onSelect(f)}
                          onKeyDown={(e) => e.key === "Enter" && onSelect(f)}
                          className={clsx(
                            "ring-focus group mb-0.5 flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 transition",
                            active
                              ? "bg-gold-400/12 ring-1 ring-inset ring-gold-400/30"
                              : "hover:bg-white/5",
                          )}
                        >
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
