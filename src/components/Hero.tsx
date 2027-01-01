import { useEffect, useState } from "react";
import SearchBar from "@/components/SearchBar";
import { Badge, Spinner } from "@/components/ui";
import { MEDIA_TYPES, SUGGESTIONS, compactNumber, countQuery } from "@/lib/archive";

const STAT_QUERIES = [
  { key: "texts", label: "Testi & libri", icon: "📚" },
  { key: "audio", label: "Audio & concerti", icon: "🎧" },
  { key: "movies", label: "Film & video", icon: "🎬" },
  { key: "software", label: "Software", icon: "💾" },
  { key: "images", label: "Immagini", icon: "🖼" },
  { key: "data", label: "Dataset", icon: "🧬" },
];

type Props = {
  query: string;
  onQueryChange: (v: string) => void;
  onSubmit: (v: string) => void;
  loading: boolean;
  recents: string[];
  onClearRecents: () => void;
  onMediatype: (mt: string) => void;
  mediatype: string;
};

const STATS_KEY = "deepvault.stats";
const STATS_TTL = 1000 * 60 * 60 * 6; // 6 ore

type StatsCache = { counts: Record<string, number>; total: number; at: number };

/** Legge i contatori dalla cache locale se non sono ancora scaduti. */
function readStatsCache(): StatsCache | null {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StatsCache;
    if (!parsed?.at || Date.now() - parsed.at > STATS_TTL) return null;
    return parsed;
  } catch {
    return null;
  }
}

export default function Hero({
  query,
  onQueryChange,
  onSubmit,
  loading,
  recents,
  onClearRecents,
  onMediatype,
  mediatype,
}: Props) {
  const [stats, setStats] = useState<StatsCache | null>(() => readStatsCache());
  const counts = stats?.counts ?? {};
  const total = stats?.total ?? 0;
  const loadingStats = stats === null;

  useEffect(() => {
    if (readStatsCache()) return; // cache ancora valida: nessuna richiesta
    const ac = new AbortController();
    (async () => {
      const [typeCounts, grandTotal] = await Promise.all([
        Promise.all(
          STAT_QUERIES.map(async (s) => {
            try {
              return [s.key, await countQuery(`mediatype:${s.key}`, ac.signal)] as const;
            } catch {
              return [s.key, 0] as const;
            }
          }),
        ),
        countQuery("*:*", ac.signal).catch(() => 0),
      ]);
      if (ac.signal.aborted) return;
      const next: StatsCache = {
        counts: Object.fromEntries(typeCounts),
        total: grandTotal || typeCounts.reduce((a, [, b]) => a + b, 0),
        at: Date.now(),
      };
      setStats(next);
      try {
        localStorage.setItem(STATS_KEY, JSON.stringify(next));
      } catch {
        /* quota di storage esaurita: ignora */
      }
    })();
    return () => ac.abort();
  }, []);

  return (
    <section className="relative overflow-hidden pb-14 pt-16 sm:pt-24">
      <div className="aurora left-[6%] top-[-10%] h-64 w-64 bg-violet-glow/30" />
      <div className="aurora right-[4%] top-[6%] h-72 w-72 bg-aqua-400/20" style={{ animationDelay: "-6s" }} />
      <div className="aurora left-[38%] top-[26%] h-56 w-56 bg-gold-400/20" style={{ animationDelay: "-11s" }} />

      <div className="relative mx-auto max-w-5xl px-4 text-center sm:px-6">
        <div className="fade-up mb-6 flex justify-center">
          <Badge tone="gold" className="px-3 py-1.5 text-[11px]">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold-300 opacity-70" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-gold-300" />
            </span>
            Potenza di Internet Archive · {loadingStats ? <Spinner className="h-3 w-3" /> : `${compactNumber(total)} item indicizzati`}
          </Badge>
        </div>

        <h1
          className="fade-up font-display text-[clamp(2.1rem,6vw,4.1rem)] font-bold leading-[1.03] tracking-tight text-white"
          style={{ animationDelay: "40ms" }}
        >
          Trova <span className="gold-text">qualsiasi file</span>
          <br className="hidden sm:block" /> dentro l'archivio più grande del web.
        </h1>

        <p
          className="fade-up mx-auto mt-5 max-w-2xl text-[15px] leading-relaxed text-slate-400 sm:text-base"
          style={{ animationDelay: "90ms" }}
        >
          Una interfaccia moderna e veloce per esplorare <strong className="font-medium text-slate-300">Internet Archive</strong>:
          cerca tra milioni di item, apri un archivio e naviga{" "}
          <strong className="font-medium text-slate-300">tutti i file al suo interno</strong>, con
          anteprima audio, video, immagini, PDF e testo — e download diretto.
        </p>

        <div className="fade-up mx-auto mt-9 max-w-3xl" style={{ animationDelay: "140ms" }}>
          <SearchBar
            value={query}
            onChange={onQueryChange}
            onSubmit={onSubmit}
            loading={loading}
            recents={recents}
            onClearRecents={onClearRecents}
          />
        </div>

        <div
          className="fade-up mt-4 flex flex-wrap items-center justify-center gap-2"
          style={{ animationDelay: "190ms" }}
        >
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-600">
            Ispirazioni
          </span>
          {SUGGESTIONS.slice(0, 6).map((s) => (
            <button
              key={s.label}
              onClick={() => onSubmit(s.q)}
              className="ring-focus rounded-full border border-white/8 bg-white/4 px-3 py-1.5 text-[12px] font-medium text-slate-300 transition hover:border-gold-400/40 hover:bg-gold-400/10 hover:text-gold-100"
            >
              {s.label}
            </button>
          ))}
        </div>

        <div
          className="fade-up mt-10 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6"
          style={{ animationDelay: "240ms" }}
        >
          {STAT_QUERIES.map((s) => (
            <button
              key={s.key}
              onClick={() => {
                onMediatype(s.key);
                onSubmit(query);
              }}
              className="glass-soft card-hover group rounded-xl p-3.5 text-left"
            >
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-base opacity-90">{s.icon}</span>
                <span className="font-mono text-[13px] font-semibold text-gold-200">
                  {loadingStats ? "—" : compactNumber(counts[s.key])}
                </span>
              </div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 transition group-hover:text-slate-300">
                {s.label}
              </div>
            </button>
          ))}
        </div>

        <div className="fade-up mt-8 flex flex-wrap items-center justify-center gap-1.5" style={{ animationDelay: "300ms" }}>
          {MEDIA_TYPES.slice(1).map((m) => (
            <button
              key={m.id}
              onClick={() => {
                onMediatype(mediatype === m.id ? "all" : m.id);
                onSubmit(query);
              }}
              className={`ring-focus rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                mediatype === m.id
                  ? "bg-gold-400/15 text-gold-100 ring-1 ring-inset ring-gold-400/40"
                  : "text-slate-500 hover:bg-white/5 hover:text-slate-300"
              }`}
            >
              {m.icon} {m.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
