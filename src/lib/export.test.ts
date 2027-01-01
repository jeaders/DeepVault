import { describe, expect, it } from "vitest";
import type { SearchDoc } from "@/types";
import {
  EXPORT_HEADER,
  buildExport,
  exportFilename,
  toExportRows,
} from "@/lib/export";

const doc = (patch: Partial<SearchDoc> = {}): SearchDoc => ({
  identifier: "item-1",
  title: "Titolo di prova",
  creator: "Autore",
  mediatype: "texts",
  year: 1994,
  downloads: 120,
  item_size: 2048,
  licenseurl: "https://example.org/license",
  ...patch,
});

describe("toExportRows", () => {
  it("antepone l'intestazione condivisa", () => {
    const rows = toExportRows([doc()]);
    expect(rows[0]).toEqual([...EXPORT_HEADER]);
    expect(rows).toHaveLength(2);
  });

  it("normalizza i campi con valori di default", () => {
    const [, row] = toExportRows([doc({ title: undefined, creator: undefined, year: undefined })]);
    expect(row[1]).toBe(""); // title mancante
    expect(row[2]).toBe(""); // creator mancante
    expect(row[4]).toBe(""); // year mancante
    expect(row[5]).toBe(120); // downloads numerico
    expect(row[6]).toBe(2048); // size numerico
  });

  it("deriva l'anno dai primi 4 caratteri della data quando manca il campo year", () => {
    const [, row] = toExportRows([doc({ year: undefined, date: "2001-09-11T00:00:00Z" })]);
    expect(row[4]).toBe("2001");
  });

  it("unisce titoli e creator multipli", () => {
    const [, row] = toExportRows([
      doc({ title: ["Primo", "Secondo"], creator: ["A", "B"] }),
    ]);
    expect(row[1]).toBe("Primo");
    expect(row[2]).toBe("A; B");
  });
});

describe("buildExport", () => {
  it("produce JSON leggibile con MIME application/json", () => {
    const { body, mime } = buildExport([doc()], "json");
    expect(mime).toBe("application/json");
    expect(JSON.parse(body)).toHaveLength(1);
    expect(body).toContain("\n  ");
  });

  it("produce CSV con MIME text/csv e quoting corretto", () => {
    const { body, mime } = buildExport([doc({ title: 'Titolo, con "virgole"' })], "csv");
    expect(mime).toBe("text/csv");
    expect(body.split("\r\n")[0]).toBe(EXPORT_HEADER.join(","));
    expect(body).toContain('"Titolo, con ""virgole"""');
  });
});

describe("exportFilename", () => {
  it("include prefisso, data ISO e estensione", () => {
    expect(exportFilename("risultati", "csv", new Date("2027-01-01T10:00:00Z"))).toBe(
      "deepvault-risultati-2027-01-01.csv",
    );
    expect(exportFilename("preferiti", "json", new Date("2027-01-01T10:00:00Z"))).toBe(
      "deepvault-preferiti-2027-01-01.json",
    );
  });
});
