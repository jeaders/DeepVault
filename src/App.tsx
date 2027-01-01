import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import type { SearchDoc, SearchParams } from "@/types";
import {
  MEDIA_TYPES,
  SORTS,
  asArray,
  buildSolrQuery,
  compactNumber,
  downloadText,
  extractIdentifier,
  searchItems,
} from "@/lib/archive";
import { buildExport, exportFilename, type ExportFormat } from "@/lib/export";
import Hero from "@/components/Hero";
import Filters from "@/components/Filters";
import ResultCard from "@/components/ResultCard";
import ItemModal from "@/components/ItemModal";
import SearchBar from "@/components/SearchBar";
import BottomSheet from "@/components/BottomSheet";
import InstallPrompt from "@/components/InstallPrompt";
import MobileNav, { type MobileTab } from "@/components/MobileNav";
import Explore from "@/components/Explore";
import History, { type HistEntry } from "@/components/History";
import TagEditor from "@/components/TagEditor";
import Diagnostics from "@/components/Diagnostics";
import type { CuratedCollection } from "@/lib/collections";
import { tagChipClass } from "@/lib/tags";
import { MAX_VIEWS, VIEWS_KEY, makeView, type SavedView } from "@/lib/views";
import { getDiagnostics, subscribeDiagnostics } from "@/lib/monitor";
import { useIsDesktop, useIsTabletLandscape } from "@/lib/useMediaQuery";
import { PULL_THRESHOLD, usePullToRefresh } from "@/lib/usePullToRefresh";
import { EmptyState, ErrorNote, Logo, Skeleton, Spinner } from "@/components/ui";

const DEFAULT_PARAMS: SearchParams = {
  query: "",
  mediatype: "all",
  format: "",
  language: "",
  collection: "",
  yearFrom: "",
  yearTo: "",
  sort: "-downloads",
  page: 1,
  rows: 24,
};

type FavEntry = SearchDoc & { savedAt: number; tags?: string[] };

const FAV_KEY = "deepvault.favorites";
const RECENT_KEY = "deepvault.recents";
const VIEW_KEY = "deepvault.view";
const HISTORY_KEY = "deepvault.history";

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Aggiorna i parametri dell'hash preservando quelli esistenti (null = rimuovi). */
function setHashParams(patch: Record<string, string | null>) {
  const params = new URLSearchParams(location.hash.replace(/^#/, ""));
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) params.delete(key);
    else params.set(key, value);
  }
  const s = params.toString();
  history.replaceState(null, "", s ? `#${s}` : "#");
}

export default function App() {
  const [params, setParams] = useState<SearchParams>(DEFAULT_PARAMS);
  const [docs, setDocs] = useState<SearchDoc[]>([]);
  const [numFound, setNumFound] = useState(0);
  const [loading, setLoading] = useState(false);
  const [appending, setAppending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Stato rete: offline reale + risultati serviti dalla cache persistente.
  const [offline, setOffline] = useState(
    () => typeof navigator !== "undefined" && navigator.onLine === false,
  );
  const [stale, setStale] = useState(false);
  const [searched, setSearched] = useState(false);
  const [modalId, setModalId] = useState<string | null>(null);
  const [modalFile, setModalFile] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<FavEntry[]>(() => load<FavEntry[]>(FAV_KEY, []));
  const [hist, setHist] = useState<HistEntry[]>(() => load<HistEntry[]>(HISTORY_KEY, []));
  const [recents, setRecents] = useState<string[]>(() => load<string[]>(RECENT_KEY, []));
  const [views, setViews] = useState<SavedView[]>(() => load<SavedView[]>(VIEWS_KEY, []));
  const [showFilters, setShowFilters] = useState(false);
  const [showFavorites, setShowFavorites] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  // Tag dei preferiti: filtro attivo e item attualmente in organizzazione.
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [tagEditId, setTagEditId] = useState<string | null>(null);
  // Pannello di diagnostica (errori/richieste fallite registrati localmente).
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [diagCount, setDiagCount] = useState(() => getDiagnostics().length);
  const [scrolled, setScrolled] = useState(false);
  const [queryInput, setQueryInput] = useState("");
  const [view, setView] = useState<"grid" | "list">(() =>
    localStorage.getItem(VIEW_KEY) === "list" ? "list" : "grid",
  );

  const isDesktop = useIsDesktop();
  const isTabletLandscape = useIsTabletLandscape();
  // Su tablet in landscape il dettaglio item viene ancorato come terza colonna
  // (filtri · risultati · anteprima) invece di aprirsi come pannello a tutta finestra.
  const docked = isTabletLandscape && Boolean(modalId) && !showFavorites && !showHistory;
  const dockedRef = useRef(false);
  dockedRef.current = docked;
  const sigRef = useRef("");
  const abortRef = useRef<AbortController | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const lastLoadRef = useRef(0);
  const pendingMtRef = useRef<string | null>(null);
  // Indice identifier → doc, per arricchire la cronologia con titolo/tipo all'apertura.
  const docIndexRef = useRef<Map<string, SearchDoc>>(new Map());
  // true quando il pannello dettaglio è stato aperto con pushState (per il tasto Indietro).
  const modalPushedRef = useRef(false);
  // Ultimi parametri di ricerca, per il ripristino automatico al ritorno online.
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const sig = `${params.query}|${params.mediatype}|${params.format}|${params.language}|${params.collection}|${params.yearFrom}|${params.yearTo}|${params.sort}|${params.rows}`;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 260);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => localStorage.setItem(FAV_KEY, JSON.stringify(favorites)), [favorites]);
  useEffect(() => localStorage.setItem(HISTORY_KEY, JSON.stringify(hist)), [hist]);
  useEffect(() => localStorage.setItem(RECENT_KEY, JSON.stringify(recents)), [recents]);
  useEffect(() => localStorage.setItem(VIEW_KEY, view), [view]);
  useEffect(() => localStorage.setItem(VIEWS_KEY, JSON.stringify(views)), [views]);

  // Mantiene aggiornato il contatore degli eventi di diagnostica.
  useEffect(() => subscribeDiagnostics((items) => setDiagCount(items.length)), []);

  // Tiene aggiornato l'indice identifier → doc usato dalla cronologia.
  useEffect(() => {
    const m = new Map<string, SearchDoc>();
    favorites.forEach((f) => m.set(f.identifier, f));
    docs.forEach((d) => m.set(d.identifier, d));
    docIndexRef.current = m;
  }, [docs, favorites]);

  // Tasto Indietro (Android/browser): chiude il pannello dettaglio invece di uscire.
  useEffect(() => {
    const onPop = () => {
      const hash = new URLSearchParams(location.hash.replace(/^#/, ""));
      modalPushedRef.current = false;
      setModalId(hash.get("id") ?? null);
      setModalFile(hash.get("file"));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Scorciatoie tastiera globali (ignorate mentre si digita in un campo).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)
      )
        return;
      if (e.key === "Escape") {
        if (modalId) return; // il modale gestisce la propria chiusura
        if (showFavorites) setShowFavorites(false);
        else if (showHistory) setShowHistory(false);
        return;
      }
      if (!searched && !showFavorites && !showHistory) return;
      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        setShowFilters((v) => !v);
      } else if (e.key === "v" || e.key === "V") {
        e.preventDefault();
        setView((v) => (v === "grid" ? "list" : "grid"));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [searched, showFavorites, showHistory, modalId]);

  const fetchPage = useCallback(
    async (p: SearchParams, append: boolean) => {
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      if (append) setAppending(true);
      else setLoading(true);
      setError(null);
      try {
        const { docs: newDocs, numFound: found, fromCache } = await searchItems(p, ac.signal);
        if (ac.signal.aborted) return;
        setStale(Boolean(fromCache));
        setDocs((prev) => (append ? [...prev, ...newDocs] : newDocs));
        setNumFound(found);
      } catch (e) {
        if (ac.signal.aborted) return;
        setError(e instanceof Error ? e.message : "Errore inatteso durante la ricerca.");
      } finally {
        if (!ac.signal.aborted) {
          setLoading(false);
          setAppending(false);
        }
      }
    },
    [],
  );

  // Pull-to-refresh sui risultati (solo mobile/tablet, quando nessun overlay è aperto).
  const pullToRefresh = usePullToRefresh(
    () => fetchPage({ ...paramsRef.current, page: 1 }, false),
    searched && !modalId && !showFilters && !showHistory,
  );

  // Esegue la ricerca quando cambiano i filtri o la pagina
  useEffect(() => {
    if (!searched) return;
    const isNew = sig !== sigRef.current;
    if (isNew) sigRef.current = sig;
    void fetchPage({ ...params, page: isNew ? 1 : params.page }, !isNew);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, params.page, searched]);

  // Rileva variazioni di connettività.
  useEffect(() => {
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  // Al ritorno della connessione, ricarica automaticamente se stavamo mostrando la cache.
  useEffect(() => {
    if (offline || !stale || !searched) return;
    void fetchPage({ ...paramsRef.current, page: 1 }, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offline]);

  // Infinite scroll
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !searched) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !loading && !appending && docs.length < numFound) {
          const now = Date.now();
          if (now - lastLoadRef.current < 600) return;
          lastLoadRef.current = now;
          setParams((p) => ({ ...p, page: p.page + 1 }));
        }
      },
      { rootMargin: "600px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [searched, loading, appending, docs.length, numFound]);

  const pushRecent = (q: string) => {
    setRecents((r) => [q, ...r.filter((x) => x !== q)].slice(0, 8));
  };

  const submit = (raw: string) => {
    const value = raw.trim();
    setShowFavorites(false);
    setShowHistory(false);
    const id = extractIdentifier(value);
    if (id && !value.includes(" ")) {
      setModalId(id);
      return;
    }
    setQueryInput(value);
    sigRef.current = "";
    // Il mediatype può essere stato appena scelto dalla Hero (stesso click):
    // pendingMtRef lo rende leggibile subito, evitando un valore stale nell'hash.
    const mt = pendingMtRef.current ?? params.mediatype;
    pendingMtRef.current = null;
    setParams((p) => ({ ...DEFAULT_PARAMS, mediatype: mt, rows: p.rows, query: value }));
    setSearched(true);
    if (value) pushRecent(value);
    window.scrollTo({ top: 0, behavior: "smooth" });
    const hash = new URLSearchParams({ q: value, mt });
    history.replaceState(null, "", value ? `#${hash}` : "#");
  };

  /** Avvia una ricerca predefinita da una vetrina curata della sezione "Esplora". */
  const exploreCollection = (c: CuratedCollection) => {
    setShowFavorites(false);
    setShowHistory(false);
    setQueryInput(c.query);
    sigRef.current = "";
    pendingMtRef.current = null;
    setParams((p) => ({ ...DEFAULT_PARAMS, mediatype: c.mediatype, rows: p.rows, query: c.query }));
    setSearched(true);
    pushRecent(c.query);
    window.scrollTo({ top: 0, behavior: "smooth" });
    history.replaceState(null, "", `#${new URLSearchParams({ q: c.query, mt: c.mediatype })}`);
  };

  /** Applica il tipo di media scelto dalla Hero, tracciandolo per la submit immediata. */
  const applyMediatype = (mt: string) => {
    pendingMtRef.current = mt;
    setParams((p) => ({ ...p, mediatype: mt }));
  };

  const patchParams = (patch: Partial<SearchParams>) => {
    setSearched(true);
    setShowFavorites(false);
    setShowHistory(false);
    setParams((p) => ({ ...p, ...patch, page: 1 }));
  };

  /** Applica una query costruita visivamente (query builder), sincronizzando la barra di ricerca. */
  const applyQuery = useCallback((q: string) => {
    setQueryInput(q);
    setSearched(true);
    setShowFavorites(false);
    setShowHistory(false);
    setParams((p) => ({ ...p, query: q, page: 1 }));
  }, []);

  const resetAll = () => {
    sigRef.current = "";
    setParams({ ...DEFAULT_PARAMS });
    setQueryInput("");
    setDocs([]);
    setNumFound(0);
    setSearched(false);
    setShowFavorites(false);
    setShowHistory(false);
    history.replaceState(null, "", "#");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleFavorite = useCallback((doc: SearchDoc) => {
    setFavorites((f) =>
      f.some((x) => x.identifier === doc.identifier)
        ? f.filter((x) => x.identifier !== doc.identifier)
        : [{ ...doc, savedAt: Date.now() }, ...f],
    );
  }, []);

  /** Aggiorna i tag personali di un preferito. */
  const setItemTags = useCallback((id: string, tags: string[]) => {
    setFavorites((f) => f.map((x) => (x.identifier === id ? { ...x, tags } : x)));
  }, []);

  /** Apre l'editor dei tag per l'item indicato. */
  const openTagEditor = useCallback((doc: SearchDoc) => setTagEditId(doc.identifier), []);

  const openItem = useCallback((id: string) => {
    // Registra l'apertura in cronologia, arricchendo la voce con i dati del doc se disponibili.
    const doc = docIndexRef.current.get(id);
    const entry = { ...(doc ?? { identifier: id }), openedAt: Date.now() } as HistEntry;
    setHist((h) => [entry, ...h.filter((x) => x.identifier !== id)].slice(0, 60));
    setModalId(id);
    setModalFile(null);
    const p = new URLSearchParams(location.hash.replace(/^#/, ""));
    p.set("id", id);
    p.delete("file");
    if (dockedRef.current) {
      // Con il pannello ancorato non serve una voce di cronologia per chiuderlo.
      history.replaceState(null, "", `#${p.toString()}`);
      modalPushedRef.current = false;
      return;
    }
    // pushState: aggiunge una voce di cronologia così il tasto Indietro chiude il pannello.
    history.pushState(null, "", `#${p.toString()}`);
    modalPushedRef.current = true;
  }, []);

  const closeModal = useCallback(() => {
    if (modalPushedRef.current) {
      modalPushedRef.current = false;
      history.back(); // il listener popstate chiuderà il pannello e ripristinerà l'URL
      return;
    }
    setModalId(null);
    setModalFile(null);
    setHashParams({ id: null, file: null });
  }, []);

  const handleFileSelect = useCallback((name: string) => {
    setModalFile(name);
    setHashParams({ file: name });
  }, []);

  /** Scarica la lista indicata come JSON o CSV, riusando gli helper di export. */
  const exportDocs = useCallback(
    (items: SearchDoc[], prefix: string, format: ExportFormat) => {
      if (items.length === 0) return;
      const { body, mime } = buildExport(items, format);
      downloadText(exportFilename(prefix, format), body, mime);
    },
    [],
  );

  /** Esporta i preferiti come JSON o CSV. */
  const exportFavorites = (format: ExportFormat) => exportDocs(favorites, "preferiti", format);

  /** Esporta i risultati della ricerca corrente come JSON o CSV. */
  const exportResults = (format: ExportFormat) => exportDocs(docs, "risultati", format);

  /** Salva i parametri correnti come nuova vista riutilizzabile. */
  const saveView = useCallback((name: string) => {
    setViews((v) => [makeView(name, paramsRef.current), ...v].slice(0, MAX_VIEWS));
  }, []);

  /** Applica una vista salvata, ripristinando filtri, query e ordinamento. */
  const applyView = useCallback((v: SavedView) => {
    sigRef.current = "";
    setQueryInput(v.params.query);
    setParams({ ...v.params });
    setSearched(true);
    setShowFilters(false);
    setShowFavorites(false);
    setShowHistory(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
    history.replaceState(
      null,
      "",
      `#${new URLSearchParams({ q: v.params.query, mt: v.params.mediatype })}`,
    );
  }, []);

  /** Elimina una vista salvata. */
  const deleteView = useCallback((id: string) => {
    setViews((v) => v.filter((x) => x.id !== id));
  }, []);

  const isFavorite = (id: string) => favorites.some((f) => f.identifier === id);

  /** Mostra i preferiti, chiudendo cronologia e filtri (pannelli mutuamente esclusivi). */
  const toggleFavorites = () => {
    setShowFilters(false);
    setShowHistory(false);
    setShowFavorites((v) => !v);
  };

  /** Mostra la cronologia/statistiche, chiudendo preferiti e filtri. */
  const toggleHistory = () => {
    setShowFilters(false);
    setShowFavorites(false);
    setShowHistory((v) => !v);
  };

  /** Rimuove tutta la cronologia degli item aperti (le statistiche tornano a zero). */
  const clearHistory = () => setHist([]);

  const activeSort = SORTS.find((s) => s.id === params.sort);
  const activeType = MEDIA_TYPES.find((m) => m.id === params.mediatype);

  // Tag usati nei preferiti, con conteggio, ordinati per frequenza.
  const allTags = useMemo(() => {
    const m = new Map<string, number>();
    for (const f of favorites) {
      for (const t of f.tags ?? []) m.set(t, (m.get(t) ?? 0) + 1);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [favorites]);

  const editingFav = tagEditId
    ? favorites.find((f) => f.identifier === tagEditId)
    : undefined;

  const listDocs = showFavorites
    ? tagFilter
      ? favorites.filter((f) => (f.tags ?? []).includes(tagFilter))
      : favorites
    : docs;

  // Chiudendo i preferiti si azzera il filtro per tag attivo.
  useEffect(() => {
    if (!showFavorites) setTagFilter(null);
  }, [showFavorites]);

  // Indica se qualche filtro è attivo (pallino sulla voce Filtri della barra inferiore).
  const filtersActive =
    params.mediatype !== "all" ||
    Boolean(params.format) ||
    Boolean(params.language) ||
    Boolean(params.collection) ||
    Boolean(params.yearFrom) ||
    Boolean(params.yearTo);

  // Voce attiva della barra di navigazione inferiore (solo mobile/tablet).
  const mobileActive: MobileTab | null = showFilters
    ? "filters"
    : showFavorites
      ? "favorites"
      : showHistory
        ? "history"
        : "home";

  const hashRestore = useRef(false);
  useEffect(() => {
    if (hashRestore.current) return;
    hashRestore.current = true;
    const hash = new URLSearchParams(location.hash.replace(/^#/, ""));
    const q = hash.get("q");
    const mt = hash.get("mt");
    const id = hash.get("id");
    const file = hash.get("file");
    if (id) {
      setModalId(id);
      setModalFile(file);
    }
    if (q || mt) {
      setQueryInput(q || "");
      sigRef.current = "";
      setParams((p) => ({ ...p, query: q || "", mediatype: mt || "all" }));
      setSearched(true);
    }
  }, []);

  const skeleton = useMemo(
    () => (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="overflow-hidden rounded-2xl border border-white/8 bg-ink-850/60"
          >
            <Skeleton className="aspect-[16/10] w-full rounded-none" />
            <div className="space-y-2.5 p-3.5">
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-2.5 w-full" />
              <div className="flex gap-1.5 pt-1">
                <Skeleton className="h-3.5 w-14" />
                <Skeleton className="h-3.5 w-12" />
              </div>
            </div>
          </div>
        ))}
      </div>
    ),
    [],
  );

  return (
    <div className="relative min-h-screen">
      <div className="app-bg" />

      {/* Indicatore pull-to-refresh (mobile/tablet) */}
      {(pullToRefresh.pull > 0 || pullToRefresh.refreshing) && (
        <div
          className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center pt-3"
          style={{
            transform: `translateY(${pullToRefresh.refreshing ? 12 : pullToRefresh.pull}px)`,
            opacity: pullToRefresh.refreshing ? 1 : Math.min(1, pullToRefresh.pull / 8),
            transition:
              pullToRefresh.pull === 0 && !pullToRefresh.refreshing
                ? "opacity 0.2s ease, transform 0.25s cubic-bezier(0.22,1,0.36,1)"
                : "opacity 0.1s linear",
          }}
        >
          <div className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-ink-900/90 shadow-panel backdrop-blur">
            <svg
              viewBox="0 0 24 24"
              className={clsx("h-4 w-4 text-gold-300", pullToRefresh.refreshing && "spin-slow")}
              style={
                pullToRefresh.refreshing
                  ? undefined
                  : {
                      transform: `rotate(${Math.min(
                        360,
                        (pullToRefresh.pull / PULL_THRESHOLD) * 360,
                      )}deg)`,
                    }
              }
              fill="none"
              stroke="currentColor"
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <path d="M21 3v5h-5" />
            </svg>
          </div>
        </div>
      )}

      {/* Header */}
      <header
        className={clsx(
          "safe-top sticky top-0 z-40 transition-all duration-300",
          scrolled || searched
            ? "border-b border-white/8 bg-ink-950/85 backdrop-blur-xl"
            : "border-b border-transparent",
        )}
      >
        <div className="mx-auto flex max-w-[1500px] items-center gap-4 px-4 py-3 sm:px-6">
          <button onClick={resetAll} className="ring-focus rounded-xl" aria-label="Home">
            <Logo />
          </button>

          <div className="ml-auto hidden max-w-xl flex-1 md:block">
            <div className={clsx("transition-all duration-300", scrolled || searched ? "opacity-100" : "pointer-events-none opacity-0 translate-y-1")}>
              <SearchBar
                size="sm"
                value={queryInput}
                onChange={setQueryInput}
                onSubmit={submit}
                loading={loading}
                recents={recents}
                onClearRecents={() => setRecents([])}
              />
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2 md:ml-0">
            {hist.length > 0 && (
              <button
                onClick={toggleHistory}
                className={clsx(
                  "ring-focus rounded-xl border px-3 py-2 text-[12px] font-medium transition",
                  showHistory
                    ? "border-aqua-400/45 bg-aqua-400/12 text-aqua-100"
                    : "border-white/10 bg-white/4 text-slate-300 hover:border-aqua-400/40 hover:text-aqua-200",
                )}
                title="Cronologia e statistiche"
              >
                🕘 <span className="font-mono">{hist.length}</span>
              </button>
            )}
            {favorites.length > 0 && (
              <button
                onClick={toggleFavorites}
                className={clsx(
                  "ring-focus rounded-xl border px-3 py-2 text-[12px] font-medium transition",
                  showFavorites
                    ? "border-gold-400/45 bg-gold-400/12 text-gold-100"
                    : "border-white/10 bg-white/4 text-slate-300 hover:border-gold-400/35 hover:text-gold-100",
                )}
              >
                ★ <span className="font-mono">{favorites.length}</span>
              </button>
            )}
            <a
              href="https://archive.org/"
              target="_blank"
              rel="noreferrer"
              className="ring-focus hidden rounded-xl border border-white/10 bg-white/4 px-3 py-2 text-[12px] font-medium text-slate-300 transition hover:border-aqua-400/40 hover:text-aqua-200 sm:block"
            >
              archive.org ↗
            </a>
          </div>
        </div>
      </header>

      {!searched && !showFavorites && !showHistory ? (
        <Hero
          query={queryInput}
          onQueryChange={setQueryInput}
          onSubmit={submit}
          loading={loading}
          recents={recents}
          onClearRecents={() => setRecents([])}
          onMediatype={applyMediatype}
          mediatype={params.mediatype}
        />
      ) : (
        <main className="pb-nav mx-auto max-w-[1500px] px-4 pt-6 sm:px-6">
          {/* Avviso offline / cache persistente */}
          {(offline || stale) && (
            <div className="mb-4 flex items-center gap-2.5 rounded-2xl border border-aqua-400/25 bg-white/4 px-3.5 py-2.5 text-[12.5px] text-aqua-200">
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                <path d="M2 8.8a16 16 0 0 1 20 0M5 12.5a11 11 0 0 1 14 0M8.5 16a6 6 0 0 1 7 0" />
                <circle cx="12" cy="19.5" r="1" />
              </svg>
              <span className="min-w-0 flex-1">
                {offline
                  ? "Sei offline: stai vedendo i contenuti già salvati sul dispositivo."
                  : "Connessione instabile: risultati dalla cache, verranno aggiornati automaticamente."}
              </span>
              <button
                onClick={() => void fetchPage({ ...params, page: 1 }, false)}
                className="ring-focus shrink-0 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11.5px] font-medium text-slate-200 transition active:bg-white/10"
              >
                Riprova
              </button>
            </div>
          )}
          {/* Ricerca compatta mobile */}
          <div className="mb-4 md:hidden">
            <SearchBar
              size="sm"
              value={queryInput}
              onChange={setQueryInput}
              onSubmit={submit}
              loading={loading}
              recents={recents}
              onClearRecents={() => setRecents([])}
            />
          </div>

          {/* Toolbar */}
          <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[12px] text-slate-500">
                {showHistory ? (
                  <h1 className="font-display text-lg font-bold text-white">🕘 Cronologia</h1>
                ) : showFavorites ? (
                  <h1 className="font-display text-lg font-bold text-white">★ I tuoi preferiti</h1>
                ) : (
                  <>
                    <h1 className="font-display text-lg font-bold text-white">
                      {numFound > 0 ? compactNumber(numFound) : "0"} risultati
                    </h1>
                    <span className="text-slate-600">·</span>
                    <code className="truncate font-mono text-[11.5px] text-aqua-300/80" title={buildSolrQuery(params)}>
                      {params.query || "*:*"}
                    </code>
                    {activeType && activeType.id !== "all" && (
                      <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px]">
                        {activeType.icon} {activeType.label}
                      </span>
                    )}
                    {params.format && (
                      <span className="rounded-full bg-white/5 px-2 py-0.5 font-mono text-[11px]">
                        {params.format}
                      </span>
                    )}
                    {params.language && (
                      <span className="rounded-full bg-white/5 px-2 py-0.5 font-mono text-[11px]">
                        🌐 {params.language}
                      </span>
                    )}
                    {params.collection && (
                      <span className="rounded-full bg-white/5 px-2 py-0.5 font-mono text-[11px]">
                        🗂 {params.collection}
                      </span>
                    )}
                    <span className="text-slate-600">·</span>
                    <span>{activeSort?.label}</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {showFavorites && favorites.length > 0 && (
                <>
                  <button
                    onClick={() => exportFavorites("json")}
                    className="ring-focus rounded-xl border border-white/10 bg-white/4 px-3 py-2 text-[12px] font-medium text-slate-200 transition hover:border-gold-400/35 hover:text-gold-100"
                    title="Esporta i preferiti come JSON"
                  >
                    ↓ JSON
                  </button>
                  <button
                    onClick={() => exportFavorites("csv")}
                    className="ring-focus rounded-xl border border-white/10 bg-white/4 px-3 py-2 text-[12px] font-medium text-slate-200 transition hover:border-gold-400/35 hover:text-gold-100"
                    title="Esporta i preferiti come CSV"
                  >
                    ↓ CSV
                  </button>
                </>
              )}
              {!showFavorites && !showHistory && docs.length > 0 && (
                <>
                  <button
                    onClick={() => exportResults("json")}
                    className="ring-focus rounded-xl border border-white/10 bg-white/4 px-3 py-2 text-[12px] font-medium text-slate-200 transition hover:border-aqua-400/40 hover:text-aqua-200"
                    title="Esporta i risultati della ricerca come JSON"
                  >
                    ↓ JSON
                  </button>
                  <button
                    onClick={() => exportResults("csv")}
                    className="ring-focus rounded-xl border border-white/10 bg-white/4 px-3 py-2 text-[12px] font-medium text-slate-200 transition hover:border-aqua-400/40 hover:text-aqua-200"
                    title="Esporta i risultati della ricerca come CSV"
                  >
                    ↓ CSV
                  </button>
                </>
              )}
              <div className="hidden overflow-hidden rounded-xl border border-white/10 bg-white/4 lg:flex">
                <button
                  onClick={() => setView("grid")}
                  className={clsx(
                    "ring-focus grid h-9 w-9 place-items-center transition",
                    view === "grid" ? "bg-gold-400/15 text-gold-100" : "text-slate-400 hover:text-slate-200",
                  )}
                  title="Vista griglia (V)"
                  aria-label="Vista griglia"
                  aria-pressed={view === "grid"}
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="3" width="7" height="7" rx="1.5" />
                    <rect x="14" y="3" width="7" height="7" rx="1.5" />
                    <rect x="3" y="14" width="7" height="7" rx="1.5" />
                    <rect x="14" y="14" width="7" height="7" rx="1.5" />
                  </svg>
                </button>
                <button
                  onClick={() => setView("list")}
                  className={clsx(
                    "ring-focus grid h-9 w-9 place-items-center border-l border-white/10 transition",
                    view === "list" ? "bg-gold-400/15 text-gold-100" : "text-slate-400 hover:text-slate-200",
                  )}
                  title="Vista elenco (V)"
                  aria-label="Vista elenco"
                  aria-pressed={view === "list"}
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                </button>
              </div>
              {showFavorites || showHistory ? (
                <button
                  onClick={() => {
                    setShowFavorites(false);
                    setShowHistory(false);
                  }}
                  className="ring-focus rounded-xl border border-white/10 bg-white/4 px-3 py-2 text-[12px] font-medium text-slate-200 transition hover:border-aqua-400/40 hover:text-aqua-200"
                >
                  ← {searched ? "Torna ai risultati" : "Torna alla home"}
                </button>
              ) : (
                <button
                  onClick={resetAll}
                  className="ring-focus rounded-xl border border-white/10 bg-white/4 px-3 py-2 text-[12px] font-medium text-slate-200 transition hover:border-rose-400/40 hover:text-rose-200"
                >
                  Nuova ricerca
                </button>
              )}
            </div>
          </div>

          <div
            className={clsx(
              "grid gap-5",
              docked
                ? "lg:grid-cols-[248px_minmax(0,1fr)_minmax(380px,440px)]"
                : "lg:grid-cols-[248px_minmax(0,1fr)]",
            )}
          >
            <aside className="hidden lg:block">
              <Filters
                params={params}
                setParams={patchParams}
                onApplyQuery={applyQuery}
                onReset={resetAll}
                views={views}
                onSaveView={saveView}
                onApplyView={applyView}
                onDeleteView={deleteView}
              />
            </aside>

            <div className="min-w-0">
              {showFavorites && allTags.length > 0 && (
                <div className="mb-3 flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => setTagFilter(null)}
                    className={clsx(
                      "ring-focus rounded-full border px-2.5 py-1 text-[11px] font-medium transition",
                      tagFilter === null
                        ? "border-gold-400/50 bg-gold-400/15 text-gold-100"
                        : "border-white/10 text-slate-400 hover:text-slate-200",
                    )}
                  >
                    Tutti <span className="font-mono">{favorites.length}</span>
                  </button>
                  {allTags.map(([t, n]) => (
                    <button
                      key={t}
                      onClick={() => setTagFilter((cur) => (cur === t ? null : t))}
                      className={clsx(
                        "ring-focus inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition",
                        tagFilter === t
                          ? tagChipClass(t)
                          : "border-white/10 text-slate-400 hover:text-slate-200",
                      )}
                      aria-pressed={tagFilter === t}
                    >
                      {t} <span className="font-mono opacity-70">{n}</span>
                    </button>
                  ))}
                </div>
              )}
              {showHistory ? (
                <History
                  entries={hist}
                  favoritesCount={favorites.length}
                  recentsCount={recents.length}
                  view={view}
                  isFavorite={isFavorite}
                  onOpen={openItem}
                  onToggleFavorite={toggleFavorite}
                  onClear={clearHistory}
                />
              ) : loading && !showFavorites ? (
                skeleton
              ) : error ? (
                <ErrorNote message={error} />
              ) : listDocs.length === 0 ? (
                <EmptyState
                  title={
                    showFavorites
                      ? tagFilter
                        ? "Nessun item con questo tag"
                        : "Nessun preferito salvato"
                      : "Nessun risultato"
                  }
                  hint={
                    showFavorites
                      ? tagFilter
                        ? "Nessun preferito è associato al tag selezionato. Scegli «Tutti» per vederli tutti."
                        : "Aggiungi item ai preferiti con la stella sulle card."
                      : "Prova a semplificare la query, a cambiare tipo di media o a rimuovere il filtro sul formato."
                  }
                />
              ) : (
                <>
                  <div
                    className={
                      view === "list"
                        ? "flex flex-col gap-3"
                        : clsx(
                            "grid grid-cols-1 gap-4 sm:grid-cols-2",
                            !docked && "xl:grid-cols-3 2xl:grid-cols-4",
                          )
                    }
                  >
                    {listDocs.map((doc, i) => (
                      <ResultCard
                        key={`${doc.identifier}-${i}`}
                        doc={doc}
                        index={i % 12}
                        variant={view}
                        onOpen={openItem}
                        favorite={isFavorite(doc.identifier)}
                        onToggleFavorite={toggleFavorite}
                        tags={showFavorites ? (doc as FavEntry).tags : undefined}
                        onEditTags={showFavorites ? openTagEditor : undefined}
                      />
                    ))}
                  </div>

                  {!showFavorites && (
                    <div ref={sentinelRef} className="mt-6 flex flex-col items-center gap-3 py-6">
                      {appending && (
                        <div className="flex items-center gap-2.5 text-slate-500">
                          <Spinner className="h-4 w-4 text-gold-300" />
                          <span className="text-[12px]">Carico altri risultati…</span>
                        </div>
                      )}
                      {!appending && docs.length < numFound && (
                        <button
                          onClick={() => setParams((p) => ({ ...p, page: p.page + 1 }))}
                          className="ring-focus rounded-xl border border-white/10 bg-white/4 px-5 py-2.5 text-[13px] font-medium text-slate-200 transition hover:border-gold-400/40 hover:text-gold-100"
                        >
                          Carica altri risultati ({numFound - docs.length} rimanenti)
                        </button>
                      )}
                      {docs.length >= numFound && numFound > 0 && (
                        <p className="text-[12px] text-slate-600">
                          Fine dei risultati · {docs.length} di {compactNumber(numFound)} item visualizzati
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Terza colonna: dettaglio item ancorato (tablet landscape). */}
            {docked && modalId && (
              <ItemModal
                docked
                identifier={modalId}
                initialFile={modalFile ?? undefined}
                onFileSelect={handleFileSelect}
                onClose={closeModal}
              />
            )}
          </div>
        </main>
      )}

      {!searched && <Explore onExplore={exploreCollection} />}

      {!searched && (
        <section className="mx-auto max-w-[1500px] px-4 pb-20 pt-14 sm:px-6">
          <div className="glass-soft rounded-2xl p-6">
            <h2 className="font-display text-base font-semibold text-white">Come funziona</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {[
                {
                  icon: "🔎",
                  title: "1 · Cerca",
                  text: "Digita parole chiave, titoli, autori oppure usa la sintassi Solr (creator:, format:, year:[]) per query chirurgiche.",
                },
                {
                  icon: "🗂",
                  title: "2 · Apri l'item",
                  text: "Ogni risultato apre un pannello con la lista completa dei file contenuti: nome, formato, dimensione, origine e checksum.",
                },
                {
                  icon: "⚡",
                  title: "3 · Anteprima & download",
                  text: "Ascolta audio, guarda video, sfoglia PDF e testo direttamente nel browser, poi scarica i singoli file o l'intero item via torrent.",
                },
              ].map((s) => (
                <div key={s.title} className="rounded-xl border border-white/8 bg-white/3 p-4">
                  <div className="mb-2 text-xl">{s.icon}</div>
                  <h3 className="font-display text-[14px] font-semibold text-white">{s.title}</h3>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-400">{s.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Footer */}
      <footer className="border-t border-white/8 bg-ink-950/60">
        <div className="mx-auto flex max-w-[1500px] flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-4">
            <Logo className="scale-90" />
          </div>
          <p className="max-w-md text-[11.5px] leading-relaxed text-slate-500">
            Interfaccia non ufficiale che interroga le API pubbliche di{" "}
            <a
              href="https://archive.org"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-aqua-300 hover:text-aqua-200"
            >
              Internet Archive
            </a>{" "}
            (Advanced Search, Metadata e download). Tutti i contenuti e i diritti appartengono ai
            rispettivi uploaders e ad Internet Archive.
          </p>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
            {["/ cerca", "F filtri", "V vista", "Esc chiude", "← → file"].map((k) => (
              <kbd key={k} className="rounded-md border border-white/10 bg-white/4 px-2 py-1 font-mono">
                {k}
              </kbd>
            ))}
            <button
              onClick={() => setShowDiagnostics(true)}
              className="ring-focus rounded-md border border-white/10 bg-white/4 px-2 py-1 font-mono transition hover:text-slate-300"
              title="Errori e richieste di rete registrati su questo dispositivo"
            >
              diagnostica{diagCount > 0 ? ` · ${diagCount}` : ""}
            </button>
          </div>
        </div>
      </footer>

      {/* Filtri come bottom sheet (mobile/tablet): pattern nativo Material. */}
      <BottomSheet
        open={showFilters && !isDesktop}
        onClose={() => setShowFilters(false)}
        title="Filtri"
        detents={[0.6, 0.88]}
        footer={
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                resetAll();
                setShowFilters(false);
              }}
              className="ring-focus rounded-xl border border-white/10 bg-white/4 px-4 py-2.5 text-[13px] font-medium text-slate-200 transition active:bg-white/10"
            >
              Azzera
            </button>
            <button
              onClick={() => setShowFilters(false)}
              className="ring-focus btn-gold flex-1 rounded-xl px-4 py-2.5 text-[13px] font-semibold"
            >
              Mostra risultati
            </button>
          </div>
        }
      >
        <Filters
          params={params}
          setParams={patchParams}
          onApplyQuery={applyQuery}
          onReset={resetAll}
          views={views}
          onSaveView={saveView}
          onApplyView={applyView}
          onDeleteView={deleteView}
          embedded
        />
      </BottomSheet>

      {/* Barra di navigazione inferiore: tutte le funzioni principali a portata di pollice. */}
      {!isDesktop && (searched || showFavorites || showHistory) && (
        <MobileNav
          active={mobileActive}
          favoritesCount={favorites.length}
          historyCount={hist.length}
          filtersActive={filtersActive}
          view={view}
          onHome={() => {
            setShowFilters(false);
            resetAll();
          }}
          onFilters={() => setShowFilters(true)}
          onToggleView={() => setView((v) => (v === "grid" ? "list" : "grid"))}
          onHistory={toggleHistory}
          onFavorites={toggleFavorites}
        />
      )}

      {/* Invito all'installazione: appare dalla seconda visita sui dispositivi compatibili. */}
      <InstallPrompt />

      {modalId && !docked && (
        <ItemModal
          identifier={modalId}
          initialFile={modalFile ?? undefined}
          onFileSelect={handleFileSelect}
          onClose={closeModal}
        />
      )}

      {/* Editor dei tag personali di un preferito. */}
      <TagEditor
        open={Boolean(editingFav)}
        title={editingFav ? asArray(editingFav.title)[0] || editingFav.identifier : ""}
        tags={editingFav?.tags ?? []}
        suggestions={allTags.map(([t]) => t)}
        onChange={(tags) => editingFav && setItemTags(editingFav.identifier, tags)}
        onClose={() => setTagEditId(null)}
      />

      {/* Diagnostica: errori e richieste di rete fallite registrati localmente. */}
      <Diagnostics open={showDiagnostics} onClose={() => setShowDiagnostics(false)} />
    </div>
  );
}
