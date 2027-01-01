import { memo, useState } from "react";
import { clsx } from "clsx";
import type { SearchDoc } from "@/types";
import {
  asArray,
  compactNumber,
  detailsUrl,
  firstLine,
  formatBytes,
  thumbUrl,
} from "@/lib/archive";
import { tagChipClass } from "@/lib/tags";
import { Badge, Stars } from "@/components/ui";

const NO_TAGS: string[] = [];

/** Riga dei tag personali: pulsante "Tag" + chip colorati. */
function TagRow({ tags, onEdit }: { tags: string[]; onEdit: () => void }) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      <button
        onClick={onEdit}
        className="ring-focus inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-0.5 text-[10.5px] font-medium text-slate-400 transition hover:border-gold-400/35 hover:text-gold-100"
        aria-label="Gestisci i tag"
        title="Gestisci i tag"
      >
        <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0l-8-8V4h8l8 8a2 2 0 0 1 0 2.8z" />
          <circle cx="7.5" cy="7.5" r="1" />
        </svg>
        {tags.length > 0 ? tags.length : "Tag"}
      </button>
      {tags.map((t) => (
        <span
          key={t}
          className={clsx(
            "rounded-full border px-2 py-0.5 text-[10.5px] font-medium",
            tagChipClass(t),
          )}
        >
          {t}
        </span>
      ))}
    </div>
  );
}

const TYPE_TONE: Record<string, "gold" | "aqua" | "violet" | "neutral"> = {
  audio: "aqua",
  etree: "aqua",
  movies: "violet",
  texts: "gold",
  software: "violet",
  images: "neutral",
  data: "neutral",
  collection: "neutral",
};

function ResultCard({
  doc,
  index,
  onOpen,
  favorite,
  onToggleFavorite,
  variant = "grid",
  tags = NO_TAGS,
  onEditTags,
}: {
  doc: SearchDoc;
  index: number;
  onOpen: (id: string) => void;
  favorite: boolean;
  onToggleFavorite: (doc: SearchDoc) => void;
  variant?: "grid" | "list";
  /** Tag personali dell'item (mostrati solo nella vista preferiti). */
  tags?: string[];
  /** Se presente, abilita la gestione dei tag per questo item. */
  onEditTags?: (doc: SearchDoc) => void;
}) {
  const [imgOk, setImgOk] = useState(true);
  const title = asArray(doc.title)[0] || doc.identifier;
  const creator = asArray(doc.creator).slice(0, 3).join(", ");
  const formats = asArray(doc.format).slice(0, 4);
  const year = doc.year || (doc.date ? String(doc.date).slice(0, 4) : "");
  const desc = asArray(doc.description)[0] || "";
  const rating = Number(doc.avg_rating || 0);
  const delay = `${Math.min(index, 12) * 22}ms`;

  if (variant === "list") {
    return (
      <article
        className="cv-row fade-up card-hover group relative flex gap-3 overflow-hidden rounded-2xl border border-white/8 bg-ink-850/70 p-2.5 backdrop-blur-sm"
        style={{ animationDelay: delay }}
      >
        <button
          onClick={() => onOpen(doc.identifier)}
          className="ring-focus relative h-[84px] w-[130px] shrink-0 overflow-hidden rounded-xl bg-ink-800"
          aria-label={`Apri ${title}`}
        >
          {imgOk ? (
            <img
              src={thumbUrl(doc.identifier)}
              alt=""
              loading="lazy"
              onError={() => setImgOk(false)}
              className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.06]"
            />
          ) : (
            <div className="grid h-full w-full place-items-center bg-[radial-gradient(circle_at_30%_20%,rgba(124,108,245,0.25),transparent_60%),radial-gradient(circle_at_75%_80%,rgba(239,181,63,0.18),transparent_55%)] text-2xl opacity-70">
              {doc.mediatype === "audio" || doc.mediatype === "etree" ? "🎧" : doc.mediatype === "texts" ? "📚" : "🗂"}
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-950/70 to-transparent" />
        </button>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h3 className="truncate font-display text-[14px] font-semibold text-white">{title}</h3>
              {creator && (
                <p className="truncate text-[11.5px] font-medium text-aqua-300/90" title={creator}>
                  {creator}
                </p>
              )}
            </div>
            <button
              onClick={() => onToggleFavorite(doc)}
              className={clsx(
                "ring-focus grid h-7 w-7 shrink-0 place-items-center rounded-lg border transition",
                favorite
                  ? "border-gold-400/50 bg-gold-400/20 text-gold-200"
                  : "border-white/10 text-slate-500 hover:text-gold-200",
              )}
              aria-label="Salva nei preferiti"
              title={favorite ? "Rimuovi dai preferiti" : "Aggiungi ai preferiti"}
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill={favorite ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
                <path d="M12 3.6l2.6 5.3 5.9.9-4.2 4.1 1 5.9-5.3-2.8-5.3 2.8 1-5.9L3.5 9.8l5.9-.9z" />
              </svg>
            </button>
          </div>

          {desc && (
            <p className="truncate-2 mt-1 text-[11.5px] leading-relaxed text-slate-400">
              {firstLine(String(desc), 160)}
            </p>
          )}

          <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-1.5 text-[11px] text-slate-500">
            {doc.mediatype && <Badge tone={TYPE_TONE[doc.mediatype] || "neutral"}>{doc.mediatype}</Badge>}
            {year && <span className="font-mono">{year}</span>}
            <span className="inline-flex items-center gap-1.5" title="Download totali">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3v12m0 0 4-4m-4 4-4-4M4 19h16" />
              </svg>
              {compactNumber(doc.downloads)}
            </span>
            <span className="font-mono">{formatBytes(Number(doc.item_size))}</span>
            {rating > 0 && <Stars value={rating} />}
            <a
              href={detailsUrl(doc.identifier)}
              target="_blank"
              rel="noreferrer"
              className="ring-focus ml-auto rounded-md px-1.5 py-0.5 font-medium text-slate-500 transition hover:text-gold-200"
              title="Apri su archive.org"
            >
              archive.org ↗
            </a>
          </div>
          {onEditTags && <TagRow tags={tags} onEdit={() => onEditTags(doc)} />}
        </div>
      </article>
    );
  }

  return (
    <article
      className="cv-card fade-up card-hover group relative flex flex-col overflow-hidden rounded-2xl border border-white/8 bg-ink-850/70 backdrop-blur-sm"
      style={{ animationDelay: delay }}
    >
      <button
        onClick={() => onOpen(doc.identifier)}
        className="ring-focus relative block aspect-[16/10] w-full overflow-hidden bg-ink-800 text-left"
        aria-label={`Apri ${title}`}
      >
        {imgOk ? (
          <img
            src={thumbUrl(doc.identifier)}
            alt=""
            loading="lazy"
            onError={() => setImgOk(false)}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.06]"
          />
        ) : (
          <div className="grid h-full w-full place-items-center bg-[radial-gradient(circle_at_30%_20%,rgba(124,108,245,0.25),transparent_60%),radial-gradient(circle_at_75%_80%,rgba(239,181,63,0.18),transparent_55%)] text-4xl opacity-70">
            {doc.mediatype === "audio" || doc.mediatype === "etree" ? "🎧" : doc.mediatype === "texts" ? "📚" : "🗂"}
          </div>
        )}

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-950/92 via-ink-950/25 to-transparent" />

        <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
          {doc.mediatype && (
            <Badge tone={TYPE_TONE[doc.mediatype] || "neutral"}>{doc.mediatype}</Badge>
          )}
          {year && <Badge>{year}</Badge>}
        </div>

        <div className="absolute inset-x-0 bottom-0 p-3">
          <h3 className="truncate-2 font-display text-[15px] font-semibold leading-snug text-white drop-shadow">
            {title}
          </h3>
        </div>

        <div className="absolute inset-0 flex items-center justify-center opacity-0 transition duration-300 group-hover:opacity-100">
          <span className="btn-gold flex items-center gap-2 rounded-xl px-4 py-2 text-[13px] font-semibold">
            Sfoglia i file
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h13M13 6l6 6-6 6" />
            </svg>
          </span>
        </div>
      </button>

      <button
        onClick={() => onToggleFavorite(doc)}
        className={clsx(
          "ring-focus hover-reveal absolute right-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-lg border backdrop-blur-md transition",
          favorite
            ? "border-gold-400/50 bg-gold-400/20 text-gold-200"
            : "border-white/10 bg-ink-950/50 text-slate-400 opacity-0 group-hover:opacity-100 hover:text-gold-200",
        )}
        aria-label="Salva nei preferiti"
        title={favorite ? "Rimuovi dai preferiti" : "Aggiungi ai preferiti"}
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill={favorite ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
          <path d="M12 3.6l2.6 5.3 5.9.9-4.2 4.1 1 5.9-5.3-2.8-5.3 2.8 1-5.9L3.5 9.8l5.9-.9z" />
        </svg>
      </button>

      <div className="flex flex-1 flex-col gap-2.5 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {creator && (
              <p className="truncate text-[12px] font-medium text-aqua-300/90" title={creator}>
                {creator}
              </p>
            )}
            <p className="truncate font-mono text-[10.5px] text-slate-600" title={doc.identifier}>
              {doc.identifier}
            </p>
          </div>
          {rating > 0 && <Stars value={rating} />}
        </div>

        {desc && (
          <p className="truncate-2 text-[12px] leading-relaxed text-slate-400">
            {firstLine(String(desc), 150)}
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
          {formats.map((f) => (
            <span
              key={f}
              className="rounded-md bg-white/4 px-1.5 py-0.5 font-mono text-[10px] text-slate-400"
            >
              {f}
            </span>
          ))}
        </div>

        <div className="flex items-center justify-between border-t border-white/6 pt-2.5 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5" title="Download totali">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3v12m0 0 4-4m-4 4-4-4M4 19h16" />
            </svg>
            {compactNumber(doc.downloads)}
          </span>
          <span className="font-mono">{formatBytes(Number(doc.item_size))}</span>
          <a
            href={detailsUrl(doc.identifier)}
            target="_blank"
            rel="noreferrer"
            className="ring-focus rounded-md px-1.5 py-0.5 font-medium text-slate-500 transition hover:text-gold-200"
            title="Apri su archive.org"
          >
            archive.org ↗
          </a>
        </div>
        {onEditTags && <TagRow tags={tags} onEdit={() => onEditTags(doc)} />}
      </div>
    </article>
  );
}

export default memo(ResultCard);
