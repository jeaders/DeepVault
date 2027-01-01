import { clsx } from "clsx";
import { useEffect, useRef, useState } from "react";
import { SUGGESTIONS } from "@/lib/archive";
import { Spinner } from "@/components/ui";

type Props = {
  value: string;
  onChange: (v: string) => void;
  onSubmit: (v: string) => void;
  loading?: boolean;
  size?: "lg" | "sm";
  recents: string[];
  onClearRecents?: () => void;
};

export default function SearchBar({
  value,
  onChange,
  onSubmit,
  loading,
  size = "lg",
  recents,
  onClearRecents,
}: Props) {
  const [focused, setFocused] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setFocused(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT") {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const big = size === "lg";
  const recentsMatch = recents.filter((r) => r.toLowerCase() !== value.toLowerCase()).slice(0, 5);
  const tips = SUGGESTIONS.filter(
    (s) => value.trim() && s.label.toLowerCase().includes(value.toLowerCase()),
  ).slice(0, 3);
  const showPanel = focused && (recentsMatch.length > 0 || tips.length > 0 || !value);

  return (
    <div ref={wrapRef} className="relative w-full">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setFocused(false);
          inputRef.current?.blur();
          onSubmit(value);
        }}
        className={clsx(
          "group relative flex items-center gap-2 rounded-2xl border transition-all duration-300",
          big
            ? "glass px-3 py-2.5 sm:px-4 sm:py-3"
            : "border-white/10 bg-ink-850/80 px-3 py-2 backdrop-blur-xl",
          focused
            ? "border-gold-400/45 shadow-[0_0_0_4px_rgba(239,181,63,0.10),0_28px_60px_-30px_rgba(0,0,0,0.9)]"
            : "border-white/10 hover:border-white/20",
        )}
      >
        <svg
          viewBox="0 0 24 24"
          className={clsx("shrink-0 transition-colors", big ? "h-5 w-5" : "h-4 w-4", focused ? "text-gold-300" : "text-slate-500")}
          fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.2-3.2" />
        </svg>

        <input
          ref={inputRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          placeholder={big ? "Cerca libri, audio, film, software, dataset, file…" : "Nuova ricerca…"}
          spellCheck={false}
          className={clsx(
            "ring-focus min-w-0 flex-1 bg-transparent text-white placeholder:text-slate-500 focus:outline-none",
            big ? "text-[15px] sm:text-base" : "text-sm",
          )}
        />

        {value && (
          <button
            type="button"
            onClick={() => {
              onChange("");
              inputRef.current?.focus();
            }}
            className="ring-focus grid h-7 w-7 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-white/8 hover:text-slate-200"
            aria-label="Cancella"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        )}

        <button
          type="submit"
          disabled={loading}
          className={clsx(
            "ring-focus btn-gold flex shrink-0 items-center gap-2 rounded-xl font-semibold transition",
            big ? "px-4 py-2.5 text-sm sm:px-5" : "px-3 py-1.5 text-xs",
          )}
        >
          {loading ? <Spinner className="h-4 w-4 text-ink-950" /> : (
            <svg viewBox="0 0 24 24" className={big ? "h-4 w-4" : "h-3.5 w-3.5"} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h13M13 6l6 6-6 6" />
            </svg>
          )}
          <span className={clsx(big && "hidden sm:inline")}>Cerca</span>
        </button>
      </form>

      {showPanel && (
        <div className="pop-in absolute left-0 right-0 top-[calc(100%+8px)] z-40 overflow-hidden rounded-2xl border border-white/10 bg-ink-900/95 p-2 shadow-panel backdrop-blur-2xl">
          {recentsMatch.length > 0 && (
            <div className="mb-1">
              <div className="flex items-center justify-between px-2 py-1">
                <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                  Ricerche recenti
                </span>
                {onClearRecents && recents.length > 0 && (
                  <button
                    className="text-[10px] font-medium text-slate-500 transition hover:text-rose-300"
                    onClick={onClearRecents}
                    type="button"
                  >
                    Svuota
                  </button>
                )}
              </div>
              {recentsMatch.map((r) => (
                <button
                  key={r}
                  type="button"
                  onPointerDown={() => onSubmit(r)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm text-slate-300 transition hover:bg-white/6 hover:text-white"
                >
                  <span className="text-slate-500">⏱</span>
                  <span className="truncate">{r}</span>
                </button>
              ))}
            </div>
          )}

          {tips.length > 0 && (
            <div className="mt-1 border-t border-white/6 pt-1">
              <span className="block px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                Suggerimenti
              </span>
              {tips.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onPointerDown={() => onSubmit(s.q)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm text-slate-300 transition hover:bg-white/6 hover:text-white"
                >
                  <span className="text-gold-300">✦</span>
                  <span className="truncate">{s.label}</span>
                </button>
              ))}
            </div>
          )}

          {!value && (
            <div className="border-t border-white/6 px-2 py-2">
              <p className="text-[11px] leading-relaxed text-slate-500">
                Sintassi avanzata:{" "}
                <code className="rounded bg-white/6 px-1 py-0.5 font-mono text-[10px] text-aqua-300">
                  creator:mozart
                </code>{" "}
                ·{" "}
                <code className="rounded bg-white/6 px-1 py-0.5 font-mono text-[10px] text-aqua-300">
                  format:"Flac"
                </code>{" "}
                ·{" "}
                <code className="rounded bg-white/6 px-1 py-0.5 font-mono text-[10px] text-aqua-300">
                  year:[1960 TO 1969]
                </code>
                <br />
                Incolla un URL archive.org per aprire direttamente tutti i suoi file.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
