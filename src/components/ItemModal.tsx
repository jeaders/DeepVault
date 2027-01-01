import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import type { ItemFile, ItemMetadata } from "@/types";
import {
  KIND_LABEL,
  asArray,
  canShare,
  compactNumber,
  detailsUrl,
  fileKind,
  fileUrl,
  firstLine,
  formatBytes,
  getItemMetadata,
  isPreviewable,
  shareOrCopy,
  shareUrl,
  stripHtml,
  thumbUrl,
} from "@/lib/archive";
import FileExplorer from "@/components/FileExplorer";
import Preview from "@/components/Preview";
import SearchInside from "@/components/SearchInside";
import { Badge, Spinner } from "@/components/ui";

const META_LABELS: Record<string, string> = {
  identifier: "Identificativo",
  title: "Titolo",
  creator: "Autore",
  date: "Data",
  year: "Anno",
  publisher: "Editore",
  language: "Lingua",
  mediatype: "Tipo media",
  subject: "Argomenti",
  collection: "Collezioni",
  licenseurl: "Licenza",
  description: "Descrizione",
  downloads: "Download",
  avg_rating: "Valutazione",
  num_reviews: "Recensioni",
  runtime: "Durata",
  country: "Paese",
  contributor: "Contributore",
  scanner: "Scanner",
  external_identifier: "Identificativo esterno",
  volume: "Volume",
  issue: "Numero",
  pages: "Pagine",
  addeddate: "Aggiunto il",
  publicdate: "Pubblicato il",
  iso_checksum: "ISO checksum",
  origination: "Origine",
  author: "Autore",
  keywords: "Parole chiave",
  notes: "Note",
};

const KIND_PREF: Record<string, string[]> = {
  audio: ["audio"],
  etree: ["audio"],
  movies: ["video", "image"],
  texts: ["pdf", "text", "image", "code"],
  images: ["image"],
  software: ["image", "text", "code", "archive"],
  data: ["code", "text", "image"],
};

function pickBestFile(files: ItemFile[], mediatype?: string): ItemFile | undefined {
  const prefs = KIND_PREF[mediatype || ""] || ["image", "video", "audio", "pdf", "text", "code"];
  const order = [...prefs, "image", "audio", "video", "pdf", "text", "code"];
  for (const kind of order) {
    const cands = files.filter((f) => fileKind(f) === kind && isPreviewable(kind));
    const original = cands.find((f) => f.source === "original");
    if (original) return original;
    if (cands.length) return cands[0];
  }
  return files[0];
}

export default function ItemModal({
  identifier,
  initialFile,
  onFileSelect,
  onClose,
  docked = false,
}: {
  identifier: string;
  initialFile?: string;
  onFileSelect?: (name: string) => void;
  onClose: () => void;
  docked?: boolean;
}) {
  const [meta, setMeta] = useState<ItemMetadata | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ItemFile | null>(null);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<"preview" | "files" | "info">("files");
  const scrollRef = useRef<HTMLDivElement>(null);
  // File iniziale richiesto via deep link: letto una sola volta, alla prima fetch.
  const initialFileRef = useRef(initialFile);

  // Trascinamento del pannello verso il basso per chiuderlo (feel nativo Android).
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef<number | null>(null);

  const onHandleStart = (e: React.TouchEvent) => {
    dragStart.current = e.touches[0]?.clientY ?? null;
    setDragging(true);
  };
  const onHandleMove = (e: React.TouchEvent) => {
    if (dragStart.current === null) return;
    const dy = (e.touches[0]?.clientY ?? dragStart.current) - dragStart.current;
    setDragY(dy > 0 ? dy : 0);
  };
  const onHandleEnd = () => {
    setDragging(false);
    if (dragY > 130) onClose();
    else setDragY(0);
    dragStart.current = null;
  };

  useEffect(() => {
    const ac = new AbortController();
    setMeta(null);
    setError(null);
    setSelected(null);
    (async () => {
      try {
        const data = await getItemMetadata(identifier, ac.signal);
        if (ac.signal.aborted) return;
        setMeta(data);
        const files = data.files || [];
        const itemMeta = (data.metadata || {}) as Record<string, unknown>;
        const wanted = initialFileRef.current
          ? files.find((f) => f.name === initialFileRef.current)
          : undefined;
        setSelected(wanted || pickBestFile(files, String(itemMeta.mediatype || "")) || null);
        if (wanted && (docked || window.innerWidth < 1024)) setTab("preview");
      } catch (e) {
        if (!ac.signal.aborted)
          setError(e instanceof Error ? e.message : "Errore di rete sconosciuto.");
      }
    })();
    return () => ac.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identifier]);

  useEffect(() => {
    if (docked) return;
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
  }, [onClose, docked]);

  // Focus trap: porta il focus nel dialogo e lo mantiene al suo interno con Tab.
  useEffect(() => {
    if (docked) return;
    const el = scrollRef.current;
    if (!el) return;
    const getFocusable = () =>
      Array.from(
        el.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
    el.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const focusable = getFocusable();
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!el.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
        return;
      }
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    el.addEventListener("keydown", onKey);
    return () => el.removeEventListener("keydown", onKey);
  }, [docked]);

  const files = useMemo(() => meta?.files || [], [meta]);
  const itemMeta = useMemo(() => (meta?.metadata || {}) as Record<string, unknown>, [meta]);
  const torrent = files.find((f) => f.format === "Archive BitTorrent");
  const torrentUrl = torrent ? fileUrl(identifier, torrent.name) : null;

  const stats = useMemo(() => {
    const kinds = new Map<string, number>();
    files.forEach((f) => {
      const k = KIND_LABEL[fileKind(f)];
      kinds.set(k, (kinds.get(k) || 0) + 1);
    });
    return [...kinds.entries()].sort((a, b) => b[1] - a[1]);
  }, [files]);

  const navigate = (dir: -1 | 1) => {
    if (!selected || files.length === 0) return;
    const i = files.findIndex((f) => f.name === selected.name);
    const next = (i + dir + files.length) % files.length;
    setSelected(files[next]);
    onFileSelect?.(files[next].name);
  };

  /** Condivide (foglio di sistema) o copia un deep link all'item/file selezionato. */
  const copyShareLink = async () => {
    const itemTitle = asArray(itemMeta.title as string | string[])[0] || identifier;
    const result = await shareOrCopy(shareUrl(identifier, selected?.name), itemTitle);
    if (result === "failed") return;
    setShareMsg(result === "shared" ? "Condiviso ✓" : "Copiato ✓");
    window.setTimeout(() => setShareMsg(null), 1600);
  };

  const title = asArray(itemMeta.title as string | string[])[0] || identifier;
  const creator = asArray(itemMeta.creator as string | string[]).slice(0, 4).join(", ");
  const desc = firstLine(String(asArray(itemMeta.description as string | string[])[0] || ""), 420);
  const mediatypeLabel = String(itemMeta.mediatype || "");
  const yearLabel = String(itemMeta.year || "");
  const langLabel = String(itemMeta.language || "");
  const downloadCount = Number(itemMeta.downloads || 0);

  const renderBody = () => {
    if (error)
      return (
        <div className="grid h-full place-items-center p-10 text-center">
          <div>
            <div className="mb-3 text-3xl">⚠️</div>
            <p className="text-sm font-medium text-rose-200">{error}</p>
          </div>
        </div>
      );

    if (!meta)
      return (
        <div className="flex h-full flex-col items-center justify-center gap-4 p-10 text-slate-500">
          <Spinner className="h-7 w-7 text-gold-300" />
          <p className="text-xs uppercase tracking-[0.18em]">Analisi dell'archivio…</p>
        </div>
      );

    return (
      <div
        className={clsx(
          "grid min-h-0 flex-1 grid-cols-1 overflow-hidden",
          !docked && "lg:grid-cols-[minmax(0,1.45fr)_minmax(360px,1fr)]",
          !docked && tab === "info" && "lg:hidden",
        )}
      >
        {/* Preview */}
        <div className={clsx("min-h-0 flex-col overflow-hidden p-3", tab === "preview" ? "flex" : docked ? "hidden" : "hidden lg:flex")}>
          {selected ? (
            <Preview
              identifier={identifier}
              file={selected}
              kind={fileKind(selected)}
              artwork={thumbUrl(identifier)}
              onNav={navigate}
            />
          ) : (
            <div className="glass grid flex-1 place-items-center rounded-2xl p-8 text-center text-sm text-slate-500">
              Nessun file trovato in questo item.
            </div>
          )}
        </div>

        {/* Files */}
        <div className={clsx("min-h-0 flex-col overflow-hidden p-3", !docked && "pt-0 lg:pt-3", tab === "files" ? "flex" : docked ? "hidden" : "hidden lg:flex")}>
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {stats.slice(0, 6).map(([k, n]) => (
              <span
                key={k}
                className="rounded-full border border-white/8 bg-white/4 px-2 py-0.5 text-[10.5px] text-slate-400"
              >
                {k} <span className="font-mono text-gold-200/80">{n}</span>
              </span>
            ))}
          </div>

          <SearchInside
            identifier={identifier}
            host={meta.d1 || meta.server}
            dir={meta.dir}
          />
          <FileExplorer
            identifier={identifier}
            files={files}
            activeName={selected?.name}
            onSelect={(f) => {
              setSelected(f);
              onFileSelect?.(f.name);
              if (docked || window.innerWidth < 1024) setTab("preview");
              scrollRef.current?.scrollTo({ top: 0 });
            }}
          />
        </div>

        {/* Info */}
        <div
          className={clsx(
            "min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 pt-2",
            !docked && "lg:col-span-2 lg:hidden",
            tab === "info" ? "flex flex-col" : "hidden",
          )}
        >
          {/* Azioni rapide: su mobile i pulsanti dell'header sono compressi, qui sono sempre raggiungibili. */}
          <div className="mb-3 grid grid-cols-2 gap-2">
            <button
              onClick={() => void copyShareLink()}
              className="ring-focus rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-[12.5px] font-medium text-slate-200 transition active:bg-white/10"
            >
              {shareMsg ?? (canShare() ? "🔗 Condividi" : "🔗 Copia link")}
            </button>
            <a
              href={detailsUrl(identifier)}
              target="_blank"
              rel="noreferrer"
              className="ring-focus rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-center text-[12.5px] font-medium text-slate-200 transition active:bg-white/10"
            >
              Dettagli ↗
            </a>
            {torrentUrl && (
              <a
                href={torrentUrl}
                className="ring-focus col-span-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-center text-[12.5px] font-medium text-slate-200 transition active:bg-white/10"
              >
                🧲 Scarica il torrent dell'item
              </a>
            )}
          </div>
          {infoPanel}
        </div>
      </div>
    );
  };

  const infoPanel = (
    <div className="space-y-3">
      {desc && (
        <div className="glass-soft rounded-xl p-4">
          <h4 className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
            Descrizione
          </h4>
          <p className="text-[13px] leading-relaxed text-slate-300">{desc}</p>
        </div>
      )}
      <div className="glass-soft rounded-xl p-4">
        <h4 className="mb-2.5 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
          Metadati
        </h4>
        <dl className="grid gap-1.5">
          {Object.entries(itemMeta)
            .filter(([k]) => k !== "description")
            .map(([k, v]) => {
              const val = Array.isArray(v) ? v.join(", ") : typeof v === "string" ? stripHtml(v).slice(0, 400) : String(v);
              if (!val) return null;
              return (
                <div key={k} className="grid grid-cols-[130px_1fr] gap-3 border-b border-white/5 pb-1.5 last:border-0">
                  <dt className="text-[11.5px] font-medium text-slate-500">
                    {META_LABELS[k] || k}
                  </dt>
                  <dd className="break-words text-[12px] text-slate-300">{val}</dd>
                </div>
              );
            })}
        </dl>
      </div>
    </div>
  );

  return (
    <div
      className={
        docked
          ? "sticky top-[5.5rem]"
          : "fixed inset-0 z-50 flex items-end justify-center bg-ink-950/80 p-0 backdrop-blur-md sm:items-center sm:p-4"
      }
      onMouseDown={docked ? undefined : (e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={scrollRef}
        role={docked ? "region" : "dialog"}
        aria-modal={docked ? undefined : true}
        aria-labelledby={docked ? undefined : "item-modal-title"}
        aria-label={docked ? title : undefined}
        tabIndex={-1}
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition: dragging ? "none" : "transform 0.3s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
        className={clsx(
          "pop-in glass flex flex-col overflow-hidden shadow-panel outline-none",
          docked
            ? "h-[calc(100dvh-6.5rem)] min-h-0 rounded-3xl"
            : "h-[95vh] w-full max-w-[1500px] rounded-t-3xl sm:h-[92vh] sm:rounded-3xl",
        )}
      >
        {/* Header */}
        <div className="relative border-b border-white/8 bg-ink-900/70 px-4 py-3.5 sm:px-5">
          <div
            className="ring-focus -mx-1 -mt-1 mb-2 flex cursor-grab touch-none justify-center py-1.5 active:cursor-grabbing lg:hidden"
            onTouchStart={onHandleStart}
            onTouchMove={onHandleMove}
            onTouchEnd={onHandleEnd}
            onTouchCancel={onHandleEnd}
            aria-hidden="true"
          >
            <div className="h-1.5 w-11 rounded-full bg-white/25" />
          </div>
          <div className="flex items-start gap-3.5">
            <img
              src={thumbUrl(identifier)}
              alt=""
              className="hidden h-16 w-16 shrink-0 rounded-xl object-cover ring-1 ring-white/10 sm:block"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {mediatypeLabel && <Badge tone="gold">{mediatypeLabel}</Badge>}
                {meta?.files_count !== undefined && (
                  <Badge tone="aqua">
                    <span className="font-mono">{meta.files_count}</span> file
                  </Badge>
                )}
                {meta?.item_size !== undefined && (
                  <Badge>{formatBytes(Number(meta.item_size))}</Badge>
                )}
                {yearLabel && <Badge>{yearLabel}</Badge>}
              </div>
              <h2
                id="item-modal-title"
                className="mt-1.5 truncate-2 font-display text-[16px] font-bold leading-snug text-white sm:text-lg"
              >
                {title}
              </h2>
              {creator && (
                <p className="truncate text-[12px] text-aqua-300/90" title={creator}>
                  {creator}
                </p>
              )}
              <p className="truncate font-mono text-[10.5px] text-slate-600">{identifier}</p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                onClick={() => void copyShareLink()}
                className="ring-focus hidden rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[12px] font-medium text-slate-200 transition hover:border-gold-400/40 hover:text-gold-200 sm:block"
                title="Copia un link condivisibile a questo item (e al file selezionato)"
              >
                {shareMsg ?? (canShare() ? "🔗 Condividi" : "🔗 Copia link")}
              </button>
              <a
                href={detailsUrl(identifier)}
                target="_blank"
                rel="noreferrer"
                className="ring-focus hidden rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[12px] font-medium text-slate-200 transition hover:border-aqua-400/40 hover:text-aqua-200 sm:block"
              >
                Dettagli ↗
              </a>
              {torrentUrl && (
                <a
                  href={torrentUrl}
                  className="ring-focus hidden rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[12px] font-medium text-slate-200 transition hover:border-gold-400/40 hover:text-gold-200 sm:block"
                  title="Scarica il torrent dell'intero item"
                >
                  🧲 Torrent
                </a>
              )}
              <a
                href={`https://archive.org/download/${identifier}/`}
                target="_blank"
                rel="noreferrer"
                className="ring-focus btn-gold rounded-xl px-3 py-2 text-[12px] font-semibold"
                title="Directory completa dei file"
              >
                Download tutti
              </a>
              <button
                onClick={onClose}
                className="ring-focus grid h-9 w-9 place-items-center rounded-xl border border-white/10 text-slate-400 transition hover:border-rose-400/40 hover:bg-rose-500/10 hover:text-rose-200"
                aria-label="Chiudi"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Tabs (mobile/tablet e pannello ancorato) */}
          <div className={clsx("mt-3 flex gap-1 rounded-xl border border-white/8 bg-ink-950/50 p-1", !docked && "lg:hidden")}>
            {(
              [
                ["files", `File (${meta?.files_count ?? "…"})`],
                ["preview", "Anteprima"],
                ["info", "Info"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={clsx(
                  "ring-focus flex-1 rounded-lg px-2 py-1.5 text-[12px] font-semibold transition",
                  tab === id ? "bg-gold-400/15 text-gold-100" : "text-slate-400 hover:text-slate-200",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Desktop info bar */}
        {!docked && meta && tab !== "info" && (
          <div className="hidden border-b border-white/6 bg-ink-950/40 px-5 py-2 lg:flex lg:items-center lg:gap-4">
            <span className="text-[11px] text-slate-500">
              <span className="font-semibold text-slate-300">{compactNumber(downloadCount)}</span> download
              {langLabel ? ` · ${langLabel}` : ""}
            </span>
            <button
              onClick={() => setTab("info")}
              className="ring-focus ml-auto text-[11px] font-medium text-aqua-300 transition hover:text-aqua-200"
            >
              Mostra tutti i metadati →
            </button>
          </div>
        )}

        {!docked && meta && tab === "info" && (
          <div className="hidden min-h-0 flex-1 overflow-y-auto px-4 py-3 lg:block">
            <button
              onClick={() => setTab("files")}
              className="ring-focus mb-3 rounded-xl border border-white/10 bg-white/4 px-3 py-1.5 text-[12px] font-medium text-slate-200 transition hover:border-gold-400/40 hover:text-gold-100"
            >
              ← Torna ai file
            </button>
            {infoPanel}
          </div>
        )}

        {renderBody()}
      </div>
    </div>
  );
}
