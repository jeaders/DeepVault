import { clsx } from "clsx";
import type { ReactNode } from "react";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={clsx("flex items-center gap-3", className)}>
      <span className="relative grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-gold-300 via-gold-500 to-gold-600 shadow-[0_10px_30px_-10px_rgba(239,181,63,0.7)]">
        <svg viewBox="0 0 24 24" className="h-6 w-6 text-ink-950" fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 7V5a1 1 0 0 1 1-1h5l2 2h7a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />
          <path d="M8 14h8M12 10v8" />
        </svg>
        <span className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-t from-transparent/40 to-white/30" />
      </span>
      <span className="leading-none">
        <span className="block font-display text-[17px] font-bold tracking-tight text-white">
          Deep<span className="gold-text">Vault</span>
        </span>
        <span className="block text-[10px] font-medium uppercase tracking-[0.22em] text-slate-500">
          Internet Archive Explorer
        </span>
      </span>
    </span>
  );
}

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: "neutral" | "gold" | "aqua" | "violet" | "danger";
  className?: string;
}) {
  const tones = {
    neutral: "bg-white/5 text-slate-300 ring-white/10",
    gold: "bg-gold-400/12 text-gold-200 ring-gold-400/30",
    aqua: "bg-aqua-400/12 text-aqua-300 ring-aqua-400/25",
    violet: "bg-violet-glow/15 text-indigo-200 ring-violet-glow/30",
    danger: "bg-rose-500/12 text-rose-300 ring-rose-400/30",
  } as const;
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={clsx("spin-slow h-4 w-4", className)} fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("shimmer rounded-lg", className)} />;
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <div className="pop-in mx-auto mt-10 max-w-xl rounded-2xl border border-rose-500/25 bg-rose-500/8 p-6 text-center">
      <div className="mb-2 text-2xl">⚠️</div>
      <p className="text-sm font-medium text-rose-200">{message}</p>
      <p className="mt-2 text-xs text-slate-400">
        Il servizio Internet Archive potrebbe essere momentaneamente occupato: riprova tra qualche
        istante.
      </p>
    </div>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="pop-in mx-auto mt-12 max-w-md text-center">
      <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl border border-white/8 bg-white/4 text-2xl">
        🔍
      </div>
      <h3 className="font-display text-lg font-semibold text-white">{title}</h3>
      {hint && <p className="mt-2 text-sm text-slate-400">{hint}</p>}
    </div>
  );
}

export function Stars({ value }: { value: number }) {
  const v = Math.round(value * 2) / 2;
  return (
    <span className="inline-flex items-center gap-0.5 text-[11px] text-gold-300" title={`${value.toFixed(1)}/5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= v ? "opacity-100" : "opacity-25"}>
          {i - 0.5 === v ? "⯪" : "★"}
        </span>
      ))}
    </span>
  );
}
