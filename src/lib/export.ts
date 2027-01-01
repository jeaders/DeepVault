import type { SearchDoc } from "@/types";
import { asArray, detailsUrl, toCsv } from "@/lib/archive";

export type ExportFormat = "json" | "csv";

/** Intestazione CSV condivisa tra l'export dei preferiti e dei risultati. */
export const EXPORT_HEADER = [
  "identifier",
  "title",
  "creator",
  "mediatype",
  "year",
  "downloads",
  "size_bytes",
  "license",
  "url",
] as const;

/** Estrae l'anno: campo dedicato, altrimenti i primi 4 caratteri della data. */
function exportYear(doc: SearchDoc): string {
  if (doc.year) return String(doc.year);
  if (doc.date) return String(doc.date).slice(0, 4);
  return "";
}

/** Righe tabellari (intestazione + item) usate dall'export CSV. */
export function toExportRows(items: SearchDoc[]): (string | number)[][] {
  return [
    [...EXPORT_HEADER],
    ...items.map((d) => [
      d.identifier,
      asArray(d.title)[0] || "",
      asArray(d.creator).join("; "),
      d.mediatype || "",
      exportYear(d),
      Number(d.downloads || 0),
      Number(d.item_size || 0),
      d.licenseurl || "",
      detailsUrl(d.identifier),
    ]),
  ];
}

/** Nome file con data (YYYY-MM-DD) per il download dell'export. */
export function exportFilename(prefix: string, format: ExportFormat, at = new Date()): string {
  return `deepvault-${prefix}-${at.toISOString().slice(0, 10)}.${format}`;
}

/** Contenuto e MIME type dell'export per la lista indicata. */
export function buildExport(
  items: SearchDoc[],
  format: ExportFormat,
): { body: string; mime: string } {
  if (format === "json") {
    return { body: JSON.stringify(items, null, 2), mime: "application/json" };
  }
  return { body: toCsv(toExportRows(items)), mime: "text/csv" };
}
