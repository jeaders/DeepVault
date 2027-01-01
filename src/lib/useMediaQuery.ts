import { useEffect, useState } from "react";

/** Segue una media query CSS e restituisce se è attualmente soddisfatta. */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia(query).matches : false,
  );

  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);

  return matches;
}

/** true su schermi desktop (≥ 1024px), dove la UI usa il layout a due colonne. */
export function useIsDesktop(): boolean {
  return useMediaQuery("(min-width: 1024px)");
}
