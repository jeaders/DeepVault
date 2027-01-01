import { useEffect, useMemo, useRef, useState } from "react";
import { clsx } from "clsx";
import { MAX_TAGS, normalizeTag, tagChipClass } from "@/lib/tags";

/**
 * Editor dei tag di un preferito: dialogo centrato (su mobile ancorato in basso)
 * in cui assegnare etichette colorate all'item, scegliendo tra i tag già usati
 * o scrivendone di nuovi.
 */
export default function TagEditor({
  open,
  title,
  tags,
  suggestions,
  onChange,
  onClose,
}: {
  open: boolean;
  title: string;
  tags: string[];
  suggestions: string[];
  onChange: (tags: string[]) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setDraft("");
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => inputRef.current?.focus(), 60);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      clearTimeout(t);
    };
  }, [open, onClose]);

  const pool = useMemo(
    () => suggestions.filter((s) => !tags.includes(s)).slice(0, 12),
    [suggestions, tags],
  );

  if (!open) return null;

  const add = (raw: string) => {
    const tag = normalizeTag(raw);
    setDraft("");
    if (!tag || tags.includes(tag) || tags.length >= MAX_TAGS) return;
    onChange([...tags, tag]);
  };

  const remove = (tag: string) => onChange(tags.filter((t) => t !== tag));

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-ink-950/80 backdrop-blur-md sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Organizza i tag"
        className="pop-in glass flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-white/10 shadow-panel sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/8 px-5 py-4">
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-semibold text-white">Organizza i tag</h2>
            <p className="mt-0.5 truncate text-[12px] text-slate-400" title={title}>
              {title}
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

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Tag assegnati
            </p>
            {tags.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {tags.map((t) => (
                  <button
                    key={t}
                    onClick={() => remove(t)}
                    className={clsx(
                      "ring-focus inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition hover:brightness-110",
                      tagChipClass(t),
                    )}
                    title={`Rimuovi «${t}»`}
                  >
                    {t}
                    <span aria-hidden="true" className="text-[13px] leading-none opacity-70">×</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-[12px] text-slate-500">
                Nessun tag. Aggiungine uno qui sotto o scegli tra i suggerimenti.
              </p>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              add(draft);
            }}
            className="flex gap-2"
          >
            <input
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Nuovo tag…"
              maxLength={24}
              disabled={tags.length >= MAX_TAGS}
              className="ring-focus min-w-0 flex-1 rounded-xl border border-white/10 bg-white/4 px-3 py-2 text-[13px] text-slate-100 placeholder:text-slate-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!draft.trim() || tags.length >= MAX_TAGS}
              className="ring-focus rounded-xl border border-gold-400/40 bg-gold-400/12 px-3.5 py-2 text-[13px] font-semibold text-gold-100 transition hover:bg-gold-400/20 disabled:opacity-40"
            >
              Aggiungi
            </button>
          </form>

          {pool.length > 0 && (
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Tag già usati
              </p>
              <div className="flex flex-wrap gap-1.5">
                {pool.map((t) => (
                  <button
                    key={t}
                    onClick={() => add(t)}
                    className="ring-focus inline-flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1 text-[11px] font-medium text-slate-400 transition hover:border-gold-400/35 hover:text-gold-100"
                  >
                    + {t}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div
          className="shrink-0 border-t border-white/8 bg-ink-950/85 px-5 py-3"
          style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 0.75rem)" }}
        >
          <button
            onClick={onClose}
            className="ring-focus w-full rounded-xl border border-white/10 bg-white/4 py-2.5 text-[13px] font-semibold text-slate-100 transition hover:border-aqua-400/40 hover:text-aqua-200"
          >
            Fatto
          </button>
        </div>
      </div>
    </div>
  );
}
