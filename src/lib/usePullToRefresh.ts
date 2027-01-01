import { useEffect, useRef, useState } from "react";

/** Distanza (px) oltre la quale il rilascio attiva il refresh. */
export const PULL_THRESHOLD = 72;
const MAX_PULL = 120;
const RESISTANCE = 0.5;

/**
 * Pull-to-refresh "nativo" per pagine che scorrono con il documento (mobile/tablet).
 * Si attiva solo quando si è in cima alla pagina (scrollY === 0) e si trascina verso
 * il basso con un dito. Ritorna la trazione corrente e lo stato di aggiornamento:
 * l'indicatore visivo resta a carico del chiamante.
 */
export function usePullToRefresh(onRefresh: () => Promise<void>, enabled = true) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef<number | null>(null);
  const pullRef = useRef(0);
  const pulling = useRef(false);
  const busy = useRef(false);
  const cb = useRef(onRefresh);
  cb.current = onRefresh;

  useEffect(() => {
    if (!enabled || typeof window === "undefined" || !("ontouchstart" in window)) return;

    const setDistance = (v: number) => {
      pullRef.current = v;
      setPull(v);
    };

    const onStart = (e: TouchEvent) => {
      if (busy.current || window.scrollY > 0) return;
      startY.current = e.touches[0]?.clientY ?? null;
      pulling.current = false;
    };

    const onMove = (e: TouchEvent) => {
      if (startY.current === null || busy.current) return;
      const dy = (e.touches[0]?.clientY ?? 0) - startY.current;
      if (dy <= 0 || window.scrollY > 0) {
        if (pulling.current) {
          pulling.current = false;
          setDistance(0);
        }
        return;
      }
      pulling.current = true;
      // Resistenza progressiva: la trazione cresce più lentamente del dito.
      setDistance(Math.min(MAX_PULL, dy * RESISTANCE));
      if (e.cancelable) e.preventDefault();
    };

    const onEnd = () => {
      startY.current = null;
      if (!pulling.current) return;
      pulling.current = false;
      const dist = pullRef.current;
      setDistance(0);
      if (dist < PULL_THRESHOLD) return;
      busy.current = true;
      setRefreshing(true);
      Promise.resolve(cb.current()).finally(() => {
        busy.current = false;
        setRefreshing(false);
      });
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd, { passive: true });
    window.addEventListener("touchcancel", onEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [enabled]);

  return { pull, refreshing };
}
