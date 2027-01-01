import type { SearchParams } from "@/types";
import { SORTS } from "@/lib/archive";

export type SavedView = {
  id: string;
  name: string;
  createdAt: number;
  params: SearchParams;
};

export const VIEWS_KEY = "deepvault.views";
export const MAX_VIEWS = 24;

/** Nome normalizzato, con fallback quando vuoto. */
export function viewName(raw: string): string {
  return raw.trim().slice(0, 40) || "Vista senza nome";
}

/** Crea una vista salvata a partire dai parametri indicati (pagina riportata a 1). */
export function makeView(
  name: string,
  params: SearchParams,
  at = Date.now(),
  id?: string,
): SavedView {
  return {
    id: id ?? `${at.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: viewName(name),
    createdAt: at,
    params: { ...params, page: 1 },
  };
}

/** Riepilogo leggibile dei filtri contenuti in una vista. */
export function viewSummary(p: SearchParams): string {
  const parts: string[] = [];
  if (p.query) parts.push(`“${p.query}”`);
  if (p.mediatype && p.mediatype !== "all") parts.push(p.mediatype);
  if (p.format) parts.push(p.format);
  if (p.language) parts.push(p.language);
  if (p.collection) parts.push(`col:${p.collection}`);
  if (p.yearFrom || p.yearTo) parts.push(`${p.yearFrom || "…"}–${p.yearTo || "…"}`);
  const sort = SORTS.find((s) => s.id === p.sort)?.label;
  if (sort) parts.push(sort);
  return parts.join(" · ") || "Tutti gli item";
}
