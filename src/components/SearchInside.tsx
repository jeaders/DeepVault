import { useState } from "react";
import { clsx } from "clsx";
import { Spinner } from "@/components/ui";

type Match = {
  text: string;
  par?: { page?: number; l?: number; t?: number; r?: number; b?: number }[];
};

function Highlighted({ text }: { text: string }) {
  const parts = text.split(/<\/?IA_FTS_MATCH>/g);
  return (
    <span>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <mark
            key={i}
            className="rounded bg-gold-400/25 px-0.5 font-medium text-gold-100"
          >
            {p}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </span>
  );
}

export default function SearchInside({
  identifier,
  host,
  dir,
}: {
  identifier: string;
  host?: string;
  dir?: string;
}) {
  const [q, setQ] = useState("");
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [indexed, setIndexed] = useState(true);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const run = async () => {
    const term = q.trim();
    if (!term || !host || !dir) return;
    setLoading(true);
    setMatches(null);
    try {
      const params = new URLSearchParams({
        item_id: identifier,
        doc: identifier,
        path: dir,
        q: term,
      });
      const res = await fetch(`https://${host}/fulltext/inside.php?${params}`);
      const json = await res.json();
      setIndexed(Boolean(json?.indexed));
      setMatches((json?.matches || []) as Match[]);
    } catch {
      setMatches([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-soft mb-2.5 rounded-xl">
      <button
        onClick={() => setOpen((v) => !v)}
        className="ring-focus flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left"
      >
        <span className="text-[13px] text-aqua-300">{open ? "▾" : "▸"}</span>
        <svg viewBox="0 0 24 24" className="h-4 w-4 text-aqua-300" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
          <path d="M4 6h16M7 11h10M10 16h4" />
        </svg>
        <span className="text-[12.5px] font-semibold text-slate-200">
          Cerca dentro il testo del documento
        </span>
        <span className="ml-auto text-[10.5px] text-slate-500">
          {matches ? `${matches.length} corrispondenze` : "full-text"}
        </span>
      </button>

      {open && (
        <div className="px-3.5 pb-3.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run();
            }}
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-ink-900/70 px-3 py-2 transition focus-within:border-aqua-400/40"
          >
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Parola o frase nel contenuto del documento…"
              spellCheck={false}
              className="ring-focus min-w-0 flex-1 bg-transparent text-[12.5px] text-slate-200 placeholder:text-slate-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !q.trim()}
              className={clsx(
                "ring-focus flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] font-semibold transition",
                loading || !q.trim() ? "bg-white/6 text-slate-500" : "btn-gold",
              )}
            >
              {loading ? <Spinner className="h-3.5 w-3.5 text-ink-950" /> : null}
              Trova
            </button>
          </form>

          {matches && matches.length === 0 && (
            <p className="mt-2.5 text-[12px] text-slate-500">
              {indexed
                ? "Nessuna corrispondenza trovata nel testo indicizzato."
                : "Questo item non ha un indice full-text (disponibile soprattutto per libri e testi scansionati)."}
            </p>
          )}

          {matches && matches.length > 0 && (
            <ul className="mt-2.5 max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {matches.slice(0, 40).map((m, i) => {
                const page = Number(m.par?.[0]?.page ?? 0) + 1;
                return (
                  <li key={i}>
                    <a
                      href={`https://archive.org/details/${identifier}/page/${page}/mode/2up`}
                      target="_blank"
                      rel="noreferrer"
                      className="ring-focus group flex items-start gap-2.5 rounded-lg border border-white/6 bg-white/3 px-2.5 py-2 transition hover:border-gold-400/30 hover:bg-gold-400/6"
                    >
                      <span className="shrink-0 rounded bg-white/6 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 group-hover:text-gold-200">
                        p.{page}
                      </span>
                      <span className="line-clamp-3 text-[11.5px] leading-relaxed text-slate-300">
                        <Highlighted text={m.text} />
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
