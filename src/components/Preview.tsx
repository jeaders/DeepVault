import { useEffect, useMemo, useState } from "react";
import type { FileKind, ItemFile } from "@/types";
import { KIND_ICON, KIND_LABEL, canBrowserPreview, fileUrl, formatBytes } from "@/lib/archive";
import { Spinner } from "@/components/ui";

function ActionRow({
  url,
  dlUrl,
  name,
}: {
  url: string;
  dlUrl: string;
  name: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="ring-focus rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-[12px] font-medium text-slate-200 transition hover:border-aqua-400/40 hover:text-aqua-200"
      >
        Apri in nuova scheda ↗
      </a>
      <a
        href={dlUrl}
        className="ring-focus btn-gold flex items-center gap-2 rounded-xl px-3 py-1.5 text-[12px] font-semibold"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v12m0 0 4-4m-4 4-4-4M4 19h16" />
        </svg>
        Scarica
      </a>
      <span className="truncate font-mono text-[10.5px] text-slate-600" title={name}>
        {name}
      </span>
    </div>
  );
}

function TextPreview({ url }: { url: string }) {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    setText(null);
    setError(null);
    (async () => {
      try {
        const res = await fetch(url, { signal: ac.signal });
        if (!res.ok) throw new Error(String(res.status));
        const body = await res.text();
        setText(body.slice(0, 400_000));
      } catch {
        if (!ac.signal.aborted) setError("Impossibile caricare l'anteprima testuale.");
      }
    })();
    return () => ac.abort();
  }, [url]);

  if (error)
    return (
      <div className="grid h-full place-items-center p-8 text-center text-sm text-slate-500">
        {error}
      </div>
    );
  if (text === null)
    return (
      <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-3 text-slate-500">
        <Spinner className="h-6 w-6 text-gold-300" />
        <span className="text-xs">Caricamento contenuto…</span>
      </div>
    );

  return (
    <pre className="h-full overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-[11.5px] leading-relaxed text-slate-300">
      {text}
    </pre>
  );
}

export default function Preview({
  identifier,
  file,
  kind,
  artwork,
  onNav,
}: {
  identifier: string;
  file: ItemFile;
  kind: FileKind;
  artwork?: string;
  onNav?: (dir: -1 | 1) => void;
}) {
  const url = useMemo(() => fileUrl(identifier, file.name), [identifier, file.name]);
  const dlUrl = `${url}?download=1`;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!onNav) return;
      if (e.target instanceof HTMLElement && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName))
        return;
      if (e.key === "ArrowLeft") onNav(-1);
      if (e.key === "ArrowRight") onNav(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onNav]);

  const head = (
    <div className="flex items-center justify-between gap-3 border-b border-white/6 px-4 py-2.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/5 text-[13px]">
          {KIND_ICON[kind]}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-white">
            {file.title || file.name.split("/").pop()}
          </p>
          <p className="truncate text-[11px] text-slate-500">
            {KIND_LABEL[kind]} · {formatBytes(Number(file.size))} · {file.format || "—"}
          </p>
        </div>
      </div>
      {onNav && (
        <div className="flex shrink-0 items-center gap-1">
          <button
            onClick={() => onNav(-1)}
            className="ring-focus grid h-7 w-7 place-items-center rounded-lg border border-white/8 text-slate-400 transition hover:border-gold-400/35 hover:text-gold-200"
            title="File precedente (←)"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 6l-6 6 6 6" />
            </svg>
          </button>
          <button
            onClick={() => onNav(1)}
            className="ring-focus grid h-7 w-7 place-items-center rounded-lg border border-white/8 text-slate-400 transition hover:border-gold-400/35 hover:text-gold-200"
            title="File successivo (→)"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 6l6 6-6 6" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );

  const foot = (
    <div className="border-t border-white/6 bg-ink-900/60 px-4 py-3">
      <ActionRow url={url} dlUrl={dlUrl} name={file.name} />
    </div>
  );

  if (kind === "image") {
    return (
      <div className="flex h-full flex-col">
        {head}
        <div className="grid flex-1 place-items-center overflow-auto bg-[repeating-conic-gradient(#0a0e16_0%_25%,#0e1420_0%_50%)] bg-[length:22px_22px] p-3">
          <img
            src={url}
            alt={file.name}
            className="pop-in max-h-[62vh] max-w-full rounded-lg object-contain shadow-2xl"
          />
        </div>
        {foot}
      </div>
    );
  }

  if (kind === "audio" && canBrowserPreview(file, kind)) {
    return (
      <div className="flex h-full flex-col">
        {head}
        <div className="flex flex-1 flex-col items-center justify-center gap-5 p-6">
          <div className="relative">
            {artwork ? (
              <img
                src={artwork}
                alt=""
                className="h-40 w-40 rounded-2xl object-cover shadow-[0_30px_70px_-30px_rgba(0,0,0,0.9)] ring-1 ring-white/10"
              />
            ) : (
              <div className="grid h-40 w-40 place-items-center rounded-2xl bg-gradient-to-br from-ink-700 to-ink-850 text-5xl ring-1 ring-white/10">
                🎵
              </div>
            )}
            <span className="absolute -bottom-3 -right-3 grid h-12 w-12 place-items-center rounded-full bg-gradient-to-br from-gold-300 to-gold-600 text-ink-950 shadow-lg">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 18V6l10-2v12" />
                <circle cx="6.5" cy="18" r="2.5" />
                <circle cx="17" cy="16" r="2.5" />
              </svg>
            </span>
          </div>
          <div className="w-full max-w-xl">
            <p className="mb-3 truncate text-center text-[12px] text-slate-500">
              {file.artist || file.album || file.format}
            </p>
            <audio key={url} src={url} controls preload="metadata" className="h-9 w-full" />
          </div>
        </div>
        {foot}
      </div>
    );
  }

  if (kind === "video") {
    return (
      <div className="flex h-full flex-col">
        {head}
        <div className="grid flex-1 place-items-center bg-ink-950 p-2">
          <video
            key={url}
            src={url}
            controls
            preload="metadata"
            playsInline
            className="pop-in max-h-[62vh] w-full rounded-lg bg-black"
          />
        </div>
        {foot}
      </div>
    );
  }

  if (kind === "pdf") {
    return (
      <div className="flex h-full flex-col">
        {head}
        <iframe
          key={url}
          src={`${url}#view=FitH`}
          title={file.name}
          className="h-[62vh] w-full flex-1 bg-ink-950"
        />
        {foot}
      </div>
    );
  }

  if (kind === "text" || kind === "code") {
    return (
      <div className="flex h-full flex-col">
        {head}
        <div className="max-h-[62vh] flex-1 overflow-hidden">
          <TextPreview url={url} />
        </div>
        {foot}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {head}
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <div className="grid h-20 w-20 place-items-center rounded-2xl border border-white/8 bg-white/4 text-3xl">
          {KIND_ICON[kind]}
        </div>
        <div>
          <h4 className="font-display text-base font-semibold text-white">
            Anteprima non disponibile
          </h4>
          <p className="mx-auto mt-1.5 max-w-sm text-[13px] leading-relaxed text-slate-500">
            Questo file è un <strong className="font-medium text-slate-300">{KIND_LABEL[kind]}</strong>{" "}
            ({file.format || kind}): scaricalo per aprirlo con l'applicazione dedicata, oppure prendi
            il torrent per scaricare l'intero item in modo rapido.
          </p>
        </div>
        {file.md5 && (
          <p className="font-mono text-[10.5px] text-slate-600">md5: {file.md5}</p>
        )}
        <ActionRow url={url} dlUrl={dlUrl} name={file.name} />
      </div>
    </div>
  );
}
