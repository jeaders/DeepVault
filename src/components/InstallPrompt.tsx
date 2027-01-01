import { useEffect, useState } from "react";

const VISITS_KEY = "dv.visits";
const DISMISS_KEY = "dv.install.dismissed";

/** Evento non standard emesso da Chromium quando l'app è installabile. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Banner "Aggiungi a schermata Home": appare dalla seconda visita sui dispositivi
 * che espongono `beforeinstallprompt`, e resta nascosto se l'app è già installata
 * o l'utente ha già rifiutato.
 */
export default function InstallPrompt() {
  const [evt, setEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone || localStorage.getItem(DISMISS_KEY) === "1") return;

    const visits = Number(localStorage.getItem(VISITS_KEY) || "0") + 1;
    localStorage.setItem(VISITS_KEY, String(visits));

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as BeforeInstallPromptEvent);
      if (visits >= 2) setVisible(true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const dismiss = () => {
    setVisible(false);
    localStorage.setItem(DISMISS_KEY, "1");
  };

  const install = async () => {
    if (!evt) return;
    await evt.prompt();
    const choice = await evt.userChoice;
    if (choice.outcome === "accepted") setVisible(false);
    else dismiss();
    setEvt(null);
  };

  if (!visible || !evt) return null;

  return (
    <div
      role="dialog"
      aria-label="Installa l'app"
      className="pop-in safe-bottom fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] z-40 mx-auto max-w-md rounded-2xl border border-gold-400/25 bg-ink-900/95 p-3 shadow-panel backdrop-blur-xl lg:inset-x-auto lg:right-5 lg:bottom-5"
    >
      <div className="flex items-center gap-3">
        <img
          src="./icon-192.png"
          alt=""
          width={40}
          height={40}
          className="h-10 w-10 shrink-0 rounded-xl border border-white/10"
        />
        <div className="min-w-0 flex-1">
          <p className="font-display text-[13.5px] font-semibold text-white">Installa DeepVault</p>
          <p className="text-[11.5px] leading-snug text-slate-400">
            Accesso a tutto schermo e consultazione offline, come un'app nativa.
          </p>
        </div>
        <button
          onClick={dismiss}
          aria-label="Non ora"
          className="ring-focus grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 transition active:bg-white/10"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div className="mt-2.5 flex items-center gap-2">
        <button
          onClick={install}
          className="ring-focus btn-gold flex-1 rounded-xl px-3 py-2 text-[12.5px] font-semibold"
        >
          Installa
        </button>
        <button
          onClick={dismiss}
          className="ring-focus rounded-xl border border-white/10 bg-white/4 px-3 py-2 text-[12.5px] font-medium text-slate-300 transition active:bg-white/10"
        >
          Non ora
        </button>
      </div>
    </div>
  );
}
