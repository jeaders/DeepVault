/**
 * Monitoraggio errori lato client: leggero, senza dipendenze esterne.
 * Cattura errori runtime, promise non gestite e richieste di rete fallite,
 * li conserva in un registro circolare (localStorage) — utile per la
 * diagnostica in produzione — e li inoltra in modo best-effort a un endpoint
 * opzionale (`VITE_ERROR_ENDPOINT`, es. Sentry/collector). Senza endpoint il
 * monitoraggio resta interamente locale.
 */

export type MonitorEvent = {
  id: string;
  at: number;
  kind: "error" | "network";
  message: string;
  context?: string;
};

const KEY = "deepvault.diagnostics";
const MAX_EVENTS = 60;
const ENDPOINT: string = import.meta.env.VITE_ERROR_ENDPOINT ?? "";

function read(): MonitorEvent[] {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as MonitorEvent[]) : [];
  } catch {
    return [];
  }
}

let events: MonitorEvent[] = read();
const listeners = new Set<(items: MonitorEvent[]) => void>();

function persist() {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(KEY, JSON.stringify(events));
  } catch {
    /* quota esaurita o storage non disponibile: ignora */
  }
}

function notify() {
  for (const cb of listeners) cb(events);
}

/** Inoltra l'evento a un endpoint opzionale (best effort, non blocca l'app). */
function forward(event: MonitorEvent) {
  if (!ENDPOINT) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  try {
    void fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(event),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* rete non disponibile: il registro locale resta la fonte di verità */
  }
}

function record(kind: MonitorEvent["kind"], message: string, context?: string) {
  const event: MonitorEvent = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    at: Date.now(),
    kind,
    message: message.slice(0, 400) || "(nessun messaggio)",
    context,
  };
  events = [event, ...events].slice(0, MAX_EVENTS);
  persist();
  notify();
  forward(event);
}

/** Registra un errore runtime o una promise rifiutata. */
export function reportError(error: unknown, context?: string) {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  record("error", message, context);
}

/** Registra una richiesta di rete fallita (es. API di Internet Archive). */
export function reportNetwork(input: string, status: number, context?: string) {
  record("network", `HTTP ${status} · ${input}`, context);
}

/** Elenco degli eventi recenti, dal più recente. */
export function getDiagnostics(): MonitorEvent[] {
  return events;
}

/** Si iscrive ai cambiamenti dell'elenco eventi; restituisce la funzione di annullamento. */
export function subscribeDiagnostics(cb: (items: MonitorEvent[]) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** Svuota il registro locale. */
export function clearDiagnostics() {
  events = [];
  persist();
  notify();
}

let installed = false;

/** Installa i gestori globali di errori e promise non gestite (una sola volta). */
export function initMonitoring() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("error", (e) => {
    // Sono rilevanti solo gli errori di script (con oggetto Error); gli errori
    // di caricamento risorse (img/script esterni) non hanno `error`.
    const err = (e as ErrorEvent).error;
    if (err) reportError(err, "window");
  });
  window.addEventListener("unhandledrejection", (e) => {
    reportError((e as PromiseRejectionEvent).reason, "promise");
  });
}
