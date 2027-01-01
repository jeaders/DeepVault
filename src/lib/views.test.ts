import { describe, expect, it } from "vitest";
import type { SearchParams } from "@/types";
import { makeView, viewName, viewSummary } from "@/lib/views";

const params = (patch: Partial<SearchParams> = {}): SearchParams => ({
  query: "",
  mediatype: "all",
  format: "",
  language: "",
  collection: "",
  yearFrom: "",
  yearTo: "",
  sort: "-downloads",
  page: 1,
  rows: 24,
  ...patch,
});

describe("viewName", () => {
  it("ritaglia gli spazi e limita la lunghezza", () => {
    expect(viewName("  La mia ricerca  ")).toBe("La mia ricerca");
    expect(viewName("x".repeat(60))).toHaveLength(40);
  });

  it("usa un fallback quando il nome è vuoto", () => {
    expect(viewName("   ")).toBe("Vista senza nome");
  });
});

describe("makeView", () => {
  it("copia i parametri e riporta la pagina a 1", () => {
    const view = makeView("Test", params({ query: "jazz", page: 7 }), 1000, "id-1");
    expect(view.id).toBe("id-1");
    expect(view.name).toBe("Test");
    expect(view.createdAt).toBe(1000);
    expect(view.params.query).toBe("jazz");
    expect(view.params.page).toBe(1);
  });

  it("genera un id quando non fornito", () => {
    expect(makeView("A", params(), 1000).id).not.toBe(makeView("B", params(), 1000).id);
  });
});

describe("viewSummary", () => {
  it("riassume i filtri attivi", () => {
    expect(
      viewSummary(params({ query: "jazz", mediatype: "audio", language: "ita" })),
    ).toBe("“jazz” · audio · ita · Più scaricati");
  });

  it("mostra un testo di default senza filtri", () => {
    expect(viewSummary(params())).toBe("Più scaricati");
  });

  it("include l'intervallo di anni", () => {
    expect(viewSummary(params({ yearFrom: "1990", yearTo: "1999" }))).toContain("1990–1999");
  });
});
