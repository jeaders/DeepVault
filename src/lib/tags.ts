/**
 * Tag personali dei preferiti: etichette colorate che funzionano come "liste"
 * personali (un item può appartenere a più tag). Il colore è derivato in modo
 * deterministico dal testo del tag, così resta stabile senza doverlo memorizzare.
 */

const PALETTE = ["gold", "aqua", "violet", "rose", "emerald", "sky", "amber", "pink"] as const;

export type TagTone = (typeof PALETTE)[number];

const TONE_CHIP: Record<TagTone, string> = {
  gold: "border-gold-400/40 bg-gold-400/12 text-gold-100",
  aqua: "border-aqua-400/40 bg-aqua-400/12 text-aqua-200",
  violet: "border-violet-400/40 bg-violet-400/12 text-violet-200",
  rose: "border-rose-400/40 bg-rose-400/12 text-rose-200",
  emerald: "border-emerald-400/40 bg-emerald-400/12 text-emerald-200",
  sky: "border-sky-400/40 bg-sky-400/12 text-sky-200",
  amber: "border-amber-400/40 bg-amber-400/12 text-amber-200",
  pink: "border-pink-400/40 bg-pink-400/12 text-pink-200",
};

/** Numero massimo di tag assegnabili a un singolo item. */
export const MAX_TAGS = 12;

/** Accento stabile: lo stesso testo produce sempre lo stesso colore. */
export function tagTone(tag: string): TagTone {
  let h = 0;
  for (let i = 0; i < tag.length; i++) h = (h * 31 + tag.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

/** Classi Tailwind del chip colorato corrispondente a un tag. */
export function tagChipClass(tag: string): string {
  return TONE_CHIP[tagTone(tag)];
}

/** Normalizza un tag digitato: minuscolo, spazi compattati, lunghezza contenuta. */
export function normalizeTag(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 24);
}
