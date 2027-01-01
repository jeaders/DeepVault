import clsx from "clsx";
import { CURATED, type CuratedCollection } from "@/lib/collections";

/**
 * Sezione "Esplora": vetrine tematiche curate che avviano una ricerca predefinita
 * su Internet Archive. Mostrata nella home, sotto la Hero.
 */
export default function Explore({
  onExplore,
}: {
  onExplore: (collection: CuratedCollection) => void;
}) {
  return (
    <section className="mx-auto max-w-[1500px] px-4 pt-14 sm:px-6">
      <div className="mb-5">
        <h2 className="font-display text-xl font-bold text-white">Esplora</h2>
        <p className="mt-1 text-[13px] text-slate-400">
          Vetrine tematiche per partire da un punto di partenza curato.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CURATED.map((c) => (
          <button
            key={c.id}
            onClick={() => onExplore(c)}
            className="ring-focus card-hover group relative overflow-hidden rounded-2xl border border-white/8 bg-ink-850/70 p-5 text-left backdrop-blur-sm transition"
          >
            <div
              className={clsx(
                "pointer-events-none absolute inset-0 bg-gradient-to-br opacity-70",
                c.accent,
              )}
            />
            <div className="relative">
              <span className="grid h-11 w-11 place-items-center rounded-xl border border-white/10 bg-ink-950/50 text-xl">
                {c.icon}
              </span>
              <h3 className="mt-3.5 font-display text-[15px] font-semibold text-white">{c.title}</h3>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-400">{c.blurb}</p>
              <span className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-gold-200/90">
                Esplora
                <svg
                  viewBox="0 0 24 24"
                  className="h-3.5 w-3.5 transition group-hover:translate-x-0.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M5 12h13M13 6l6 6-6 6" />
                </svg>
              </span>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
