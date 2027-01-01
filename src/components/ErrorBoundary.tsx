import { Component, type ErrorInfo, type ReactNode } from "react";
import { reportError } from "@/lib/monitor";

type Props = { children: ReactNode };
type State = { error: Error | null };

/**
 * Cattura gli errori imprevisti di rendering e mostra un fallback coerente con
 * il design dell'app, al posto della schermata bianca che React produrrebbe.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[DeepVault] Errore non gestito:", error, info.componentStack);
    reportError(error, "render");
  }

  private reset = () => this.setState({ error: null });

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="relative grid min-h-screen place-items-center px-4">
        <div className="app-bg" />
        <div className="glass pop-in relative w-full max-w-lg rounded-3xl p-7 text-center">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-gold-400/25 bg-gold-400/10 text-2xl">
            ⚠️
          </div>
          <h1 className="font-display text-xl font-bold text-white">
            Qualcosa è andato <span className="gold-text">storto</span>
          </h1>
          <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-slate-400">
            Si è verificato un errore imprevisto nell'interfaccia. Puoi riprovare oppure ricaricare
            la pagina.
          </p>

          {error.message && (
            <pre className="hide-scrollbar mt-4 max-h-28 overflow-auto rounded-xl border border-white/8 bg-ink-950/60 p-3 text-left font-mono text-[11px] leading-relaxed text-rose-200/90">
              {error.message}
            </pre>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              onClick={this.reset}
              className="ring-focus rounded-xl border border-white/10 bg-white/4 px-4 py-2.5 text-[13px] font-medium text-slate-200 transition hover:border-gold-400/35 hover:text-gold-100"
            >
              Riprova
            </button>
            <button
              onClick={() => window.location.reload()}
              className="ring-focus btn-gold rounded-xl px-4 py-2.5 text-[13px] font-semibold"
            >
              Ricarica la pagina
            </button>
          </div>
        </div>
      </div>
    );
  }
}
