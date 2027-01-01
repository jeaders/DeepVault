import type { FileKind, ItemFile, ItemMetadata, SearchDoc, SearchParams } from "@/types";
import { idbGet, idbPut } from "@/lib/offline";
import { reportNetwork } from "@/lib/monitor";

const ADV = "https://archive.org/advancedsearch.php";
const META = "https://archive.org/metadata";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Fetch con retry e backoff esponenziale: assorbe le intermittenze tipiche
 * delle API di Internet Archive (errori 5xx, 429 e timeout di rete).
 */
async function fetchWithRetry(
  input: string,
  init: RequestInit = {},
  retries = 2,
): Promise<Response> {
  const signal = init.signal ?? undefined;
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    try {
      const res = await fetch(input, init);
      if ((res.status >= 500 || res.status === 429) && attempt < retries) {
        await sleep(400 * 2 ** attempt);
        continue;
      }
      if (!res.ok) reportNetwork(input, res.status, "archive.org");
      return res;
    } catch (error) {
      if (signal?.aborted) throw error;
      lastError = error;
      if (attempt < retries) {
        await sleep(400 * 2 ** attempt);
        continue;
      }
      reportNetwork(input, 0, "rete non raggiungibile");
      throw error;
    }
  }
  throw lastError;
}

/* ---------- Cache in memoria (TTL) ---------- */

const CACHE_TTL = 5 * 60_000;
const CACHE_MAX = 80;

type CacheEntry<T> = { at: number; value: T };

/** Legge una voce valida dalla cache, scartando quelle scadute. */
function readCache<T>(store: Map<string, CacheEntry<T>>, key: string): T | undefined {
  const hit = store.get(key);
  if (!hit) return undefined;
  if (Date.now() - hit.at > CACHE_TTL) {
    store.delete(key);
    return undefined;
  }
  return hit.value;
}

/** Scrive in cache con limite di dimensione (FIFO), evitando crescita illimitata. */
function writeCache<T>(store: Map<string, CacheEntry<T>>, key: string, value: T) {
  if (store.size >= CACHE_MAX && !store.has(key)) {
    const oldest = store.keys().next().value;
    if (oldest !== undefined) store.delete(oldest);
  }
  store.set(key, { at: Date.now(), value });
}

const searchCache = new Map<string, CacheEntry<SearchResult>>();
const metaCache = new Map<string, CacheEntry<ItemMetadata>>();

/** Risultato di ricerca; `fromCache` indica che proviene dalla cache offline. */
export type SearchResult = {
  docs: SearchDoc[];
  numFound: number;
  q: string;
  fromCache?: boolean;
};

export const SEARCH_FIELDS = [
  "identifier",
  "title",
  "creator",
  "mediatype",
  "description",
  "year",
  "date",
  "publicdate",
  "downloads",
  "item_size",
  "avg_rating",
  "num_reviews",
  "language",
  "subject",
  "format",
  "collection",
  "publisher",
  "type",
  "licenseurl",
];

/** Costruisce la query Solr a partire dai filtri UI. */
export function buildSolrQuery(p: SearchParams): string {
  const parts: string[] = [];
  const raw = p.query.trim();
  const isAdvanced = /[:"]/.test(raw);

  if (raw) {
    if (isAdvanced) {
      parts.push(`(${raw})`);
    } else {
      const safe = raw.replace(/[+^~[\]{}()!&|]/g, " ").trim();
      parts.push(
        `(title:(${safe}) OR creator:(${safe}) OR identifier:(${safe}) OR description:(${safe}) OR subject:(${safe}))`,
      );
    }
  }
  if (p.mediatype && p.mediatype !== "all") parts.push(`mediatype:${p.mediatype}`);
  if (p.format) parts.push(`format:"${p.format}"`);
  if (p.language) parts.push(`language:${p.language.replace(/["\s]/g, "")}`);
  if (p.collection) parts.push(`collection:"${p.collection.replace(/"/g, "")}"`);
  if (p.yearFrom) parts.push(`year:[${p.yearFrom} TO *]`);
  if (p.yearTo) parts.push(`year:[* TO ${p.yearTo}]`);

  const q = parts.join(" AND ").trim();
  return q || "*:*";
}

export async function searchItems(
  p: SearchParams,
  signal?: AbortSignal,
): Promise<SearchResult> {
  const url = new URL(ADV);
  const sp = url.searchParams;
  sp.set("q", buildSolrQuery(p));
  SEARCH_FIELDS.forEach((f) => sp.append("fl[]", f));
  const sortSolr = SORTS.find((s) => s.id === p.sort)?.solr ?? "";
  if (sortSolr) sp.append("sort[]", sortSolr);
  sp.set("rows", String(p.rows));
  sp.set("page", String(Math.max(1, p.page)));
  sp.set("output", "json");

  const key = url.toString();
  const cached = readCache(searchCache, key);
  if (cached) return cached;

  try {
    const res = await fetchWithRetry(key, { signal });
    if (!res.ok) {
      let msg = `Ricerca non riuscita (HTTP ${res.status})`;
      try {
        const errJson = await res.json();
        const raw = errJson?.error || errJson?.responseHeader?.error;
        if (typeof raw === "string") msg = raw.replace(/\[?[A-Z_]+\]?\s*/g, "").slice(0, 160);
        else if (raw?.msg) msg = String(raw.msg).slice(0, 160);
      } catch {
        /* risposta non JSON */
      }
      throw new Error(msg);
    }
    const json = await res.json();
    if (json?.responseHeader?.status !== 0) {
      throw new Error(json?.error?.msg || "Query non valida per il motore di ricerca.");
    }
    const value: SearchResult = {
      docs: (json?.response?.docs || []) as SearchDoc[],
      numFound: Number(json?.response?.numFound || 0),
      q: String(json?.responseHeader?.params?.query || ""),
    };
    writeCache(searchCache, key, value);
    void idbPut(`search:${key}`, value);
    return value;
  } catch (error) {
    if (signal?.aborted) throw error;
    // Rete assente o servizio in errore: ripiega sulla cache persistente.
    const stored = await idbGet<SearchResult>(`search:${key}`);
    if (stored) return { ...stored, fromCache: true };
    throw error;
  }
}

export async function getItemMetadata(
  identifier: string,
  signal?: AbortSignal,
): Promise<ItemMetadata> {
  const key = `${META}/${encodeURIComponent(identifier)}`;
  const cached = readCache(metaCache, key);
  if (cached) return cached;
  try {
    const res = await fetchWithRetry(key, { signal });
    if (!res.ok) throw new Error(`Impossibile leggere i metadati dell'item (HTTP ${res.status}).`);
    const data = (await res.json()) as ItemMetadata;
    writeCache(metaCache, key, data);
    void idbPut(`meta:${identifier}`, data);
    return data;
  } catch (error) {
    if (signal?.aborted) throw error;
    const stored = await idbGet<ItemMetadata>(`meta:${identifier}`);
    if (stored) return stored;
    throw error;
  }
}

export async function countQuery(q: string, signal?: AbortSignal): Promise<number> {
  const url = new URL(ADV);
  const sp = url.searchParams;
  sp.set("q", q);
  sp.set("rows", "0");
  sp.set("page", "1");
  sp.set("output", "json");
  const res = await fetchWithRetry(url.toString(), { signal });
  if (!res.ok) return 0;
  const json = await res.json();
  return Number(json?.response?.numFound || 0);
}

/* ---------- URL helpers ---------- */

export const thumbUrl = (identifier: string) =>
  `https://archive.org/services/img/${encodeURIComponent(identifier)}`;

export const detailsUrl = (identifier: string) =>
  `https://archive.org/details/${encodeURIComponent(identifier)}`;

export function fileUrl(identifier: string, name: string, download = false) {
  const path = name.split("/").map(encodeURIComponent).join("/");
  const base = `https://archive.org/download/${encodeURIComponent(identifier)}/${path}`;
  return download ? `${base}?download=1` : base;
}

/* ---------- Sharing & export ---------- */

/** Deep link condivisibile verso un item e, opzionalmente, un file specifico. */
export function shareUrl(identifier: string, file?: string): string {
  const base = `${location.origin}${location.pathname}`;
  const params = new URLSearchParams({ id: identifier });
  if (file) params.set("file", file);
  return `${base}#${params.toString()}`;
}

/** Serializza righe in CSV (RFC 4180) con quoting dei campi ambigui. */
export function toCsv(rows: (string | number | undefined | null)[][]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const s = cell === undefined || cell === null ? "" : String(cell);
          return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(","),
    )
    .join("\r\n");
}

/** Avvia nel browser il download di un contenuto testuale. */
export function downloadText(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Copia testo negli appunti, con fallback silenzioso. */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** True se il dispositivo supporta il foglio di condivisione nativo. */
export function canShare(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.share === "function";
}

/**
 * Condivide un link col foglio di sistema (Android/iOS); se non disponibile o
 * non supportato, ricade sulla copia negli appunti. Un annullamento dell'utente
 * non è considerato un errore.
 */
export async function shareOrCopy(
  url: string,
  title?: string,
): Promise<"shared" | "copied" | "failed"> {
  if (canShare()) {
    try {
      await navigator.share(title ? { title, url } : { url });
      return "shared";
    } catch (error) {
      if ((error as DOMException)?.name === "AbortError") return "shared";
    }
  }
  return (await copyToClipboard(url)) ? "copied" : "failed";
}

/* ---------- File classification ---------- */

const EXT_MAP: Record<string, FileKind> = {
  jpg: "image", jpeg: "image", png: "image", gif: "image", webp: "image", bmp: "image",
  svg: "image",
  mp3: "audio", flac: "audio", ogg: "audio", wav: "audio", m4a: "audio", aiff: "audio",
  au: "audio", shn: "audio", midi: "audio", mid: "audio", ape: "audio", opus: "audio",
  mp4: "video", m4v: "video", ogv: "video", webm: "video", mkv: "video", avi: "video",
  mpg: "video", mpeg: "video", mov: "video", wmv: "video", "3gp": "video",
  txt: "text", md: "text", nfo: "text", srt: "text", vtt: "text", csv: "text", tsv: "text",
  json: "code", xml: "code", html: "code", htm: "code", css: "code", js: "code", ts: "code",
  py: "code", java: "code", c: "code", cpp: "code", sh: "code", yml: "code", yaml: "code",
  pdf: "pdf",
  zip: "archive", tar: "archive", gz: "archive", bz2: "archive", xz: "archive", rar: "archive",
  "7z": "archive", iso: "archive", cab: "archive", "sit": "archive", "hqx": "archive",
  torrent: "torrent",
  // Database dei metadati di Internet Archive: binari, mai anteprimabili come testo.
  sqlite: "binary", db: "binary",
};

export function fileKind(file: ItemFile): FileKind {
  const name = (file.name || "").toLowerCase();
  const ext = name.includes(".") ? name.split(".").pop()! : "";
  if (EXT_MAP[ext]) return EXT_MAP[ext];

  const fmt = (file.format || "").toUpperCase();
  if (fmt.includes("MP3") || fmt.includes("FLAC") || fmt.includes("OGG") || fmt.includes("WAVE"))
    return "audio";
  if (fmt.includes("MPEG") || fmt.includes("H.264") || fmt.includes("MATROSKA") || fmt.includes("OGG VIDEO"))
    return "video";
  if (fmt.includes("JPEG") || fmt.includes("PNG") || fmt.includes("GIF")) return "image";
  if (fmt.includes("TEXT") || fmt.includes("DJVUTXT")) return "text";
  if (fmt === "PDF") return "pdf";
  if (fmt.includes("ZIP") || fmt.includes("ARCHIVE")) return "archive";
  if (fmt.includes("TORRENT")) return "torrent";
  if (fmt === "METADATA" || fmt.includes("CHECKSUM")) return "text";
  return "binary";
}

export const KIND_LABEL: Record<FileKind, string> = {
  image: "Immagine",
  audio: "Audio",
  video: "Video",
  text: "Testo",
  pdf: "PDF",
  archive: "Archivio",
  torrent: "Torrent",
  code: "Dati / Codice",
  binary: "Binario",
};

export const KIND_ICON: Record<FileKind, string> = {
  image: "🖼",
  audio: "🎵",
  video: "🎬",
  text: "📄",
  pdf: "📕",
  archive: "🗜",
  torrent: "🧲",
  code: "🧬",
  binary: "▪",
};

export function isPreviewable(kind: FileKind) {
  return kind === "image" || kind === "audio" || kind === "video" || kind === "text" ||
    kind === "pdf" || kind === "code";
}

/** Formati audio che i browser non riescono a riprodurre nativamente. */
const NON_PLAYABLE_AUDIO = new Set(["mid", "midi"]);

/** True se il file può essere mostrato direttamente nel browser (anteprima nativa). */
export function canBrowserPreview(file: ItemFile, kind: FileKind): boolean {
  if (!isPreviewable(kind)) return false;
  if (kind === "audio") {
    const ext = file.name.toLowerCase().split(".").pop() || "";
    if (NON_PLAYABLE_AUDIO.has(ext)) return false;
  }
  return true;
}

/* ---------- Formatting ---------- */

export function formatBytes(bytes?: number | string): string {
  const n = Number(bytes);
  if (!n || Number.isNaN(n)) return "—";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

export function compactNumber(n?: number | string): string {
  const v = Number(n);
  if (!v || Number.isNaN(v)) return "0";
  if (v >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(1)} Mld`;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)} Mln`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(v >= 10_000 ? 0 : 1)} K`;
  return String(v);
}

export function asArray<T>(v: T | T[] | undefined | null): T[] {
  if (v === undefined || v === null) return [];
  return Array.isArray(v) ? v : [v];
}

export function stripHtml(s: string): string {
  return s
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function firstLine(s: string, max = 240): string {
  const clean = stripHtml(s);
  return clean.length > max ? `${clean.slice(0, max).trimEnd()}…` : clean;
}

/** Rileva identifier o URL archive.org inseriti nella ricerca. */
export function extractIdentifier(input: string): string | null {
  const t = input.trim();
  if (!t) return null;
  const urlMatch = t.match(/archive\.org\/(?:details|download|metadata|embed)\/([^/?#\s]+)/i);
  if (urlMatch) return decodeURIComponent(urlMatch[1]);
  // Accetta un identifier "nudo" solo con caratteristiche tipiche degli id di
  // Internet Archive (underscore o punto): così query come "star-wars" non
  // vengono scambiate per un identificativo.
  if (/^[a-zA-Z0-9][a-zA-Z0-9._-]{3,}$/.test(t) && /[_.]/.test(t)) return t;
  return null;
}

export const MEDIA_TYPES = [
  { id: "all", label: "Tutti", icon: "◎" },
  { id: "texts", label: "Testi & Libri", icon: "📚" },
  { id: "audio", label: "Audio", icon: "🎧" },
  { id: "etree", label: "Concerti", icon: "🎸" },
  { id: "movies", label: "Video", icon: "🎬" },
  { id: "images", label: "Immagini", icon: "🖼" },
  { id: "software", label: "Software", icon: "💾" },
  { id: "data", label: "Dataset", icon: "🧬" },
  { id: "collection", label: "Collezioni", icon: "🗂" },
];

export const SORTS = [
  { id: "-downloads", label: "Più scaricati", solr: "downloads desc" },
  { id: "relevance", label: "Rilevanza", solr: "" },
  { id: "-date", label: "Più recenti", solr: "publicdate desc" },
  { id: "+date", label: "Più antichi", solr: "publicdate asc" },
  { id: "-addeddate", label: "Aggiunti di recente", solr: "addeddate desc" },
  { id: "title", label: "Titolo A-Z", solr: "title asc" },
  { id: "-avg_rating", label: "Voto migliore", solr: "avg_rating desc" },
];

export const FORMAT_PRESETS = [
  "MP3", "Flac", "Ogg Vorbis", "WAVE", "MPEG4", "h.264", "Matroska", "QuickTime",
  "JPEG", "PNG", "Animated GIF", "Text", "PDF", "DjVu", "Single Page Processed JP2 ZIP",
  "Archive BitTorrent", "ISO Image", "WARC", "CDDA",
];

export const SUGGESTIONS = [
  { label: "Concerti Grateful Dead", q: "collection:etree AND creator:Grateful Dead" },
  { label: "Vinili 78 giri", q: "collection:78rpm" },
  { label: "Film noir pre-1950", q: "collection:feature_films AND year:[* TO 1950]" },
  { label: "Software MS-DOS", q: "collection:softwarelibrary_msdos_games" },
  { label: "Riviste storiche", q: "collection:revistas" },
  { label: "Radio vecchie", q: "collection:oldtimeradio" },
  { label: "NASA immagini", q: "collection:nasaimages" },
  { label: "Libri italiani", q: "language:ita AND mediatype:texts" },
];
