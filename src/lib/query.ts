export type QueryOp = "AND" | "OR" | "NOT";

export const QUERY_OPS: QueryOp[] = ["AND", "OR", "NOT"];

/** True se la query contiene già un operatore logico di primo livello. */
function hasLogic(q: string): boolean {
  return /\b(AND|OR|NOT)\b/.test(q);
}

/**
 * Aggiunge una condizione Solr (`campo:"valore"`) alla query esistente usando
 * l'operatore scelto. La query precedente viene racchiusa tra parentesi quando
 * contiene già un operatore logico, per preservare la precedenza.
 * Una condizione con operatore NOT da sola viene ancorata a `*:*`, altrimenti
 * Solr rifiuterebbe una query composta da soli termini negativi.
 */
export function appendCondition(
  prev: string,
  op: QueryOp,
  field: string,
  rawValue: string,
): string {
  const v = rawValue.trim().replace(/"/g, "");
  if (!v) return prev;
  const token = `${field}:"${v}"`;
  const base = prev.trim();
  if (op === "NOT") {
    return `${hasLogic(base) ? `(${base})` : base || "*:*"} NOT ${token}`;
  }
  if (!base) return token;
  return `${hasLogic(base) ? `(${base})` : base} ${op} ${token}`;
}
