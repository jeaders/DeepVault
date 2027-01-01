import { describe, expect, it } from "vitest";
import { MAX_TAGS, normalizeTag, tagChipClass, tagTone } from "@/lib/tags";

describe("normalizeTag", () => {
  it("rimuove gli spazi ai bordi e abbassa le maiuscole", () => {
    expect(normalizeTag("  Jazz  ")).toBe("jazz");
  });

  it("compatta gli spazi interni multipli", () => {
    expect(normalizeTag("cinema   muto")).toBe("cinema muto");
  });

  it("tronca i tag troppo lunghi a 24 caratteri", () => {
    expect(normalizeTag("x".repeat(40))).toHaveLength(24);
  });

  it("restituisce stringa vuota per input vuoto", () => {
    expect(normalizeTag("   ")).toBe("");
  });
});

describe("tagTone", () => {
  it("è deterministico per lo stesso testo", () => {
    expect(tagTone("jazz")).toBe(tagTone("jazz"));
  });

  it("restituisce un accento valido della palette", () => {
    const palette = ["gold", "aqua", "violet", "rose", "emerald", "sky", "amber", "pink"];
    expect(palette).toContain(tagTone("concerti"));
  });
});

describe("tagChipClass", () => {
  it("produce una classe con colore coerente con l'accento del tag", () => {
    const tone = tagTone("manuali");
    expect(tagChipClass("manuali")).toContain(tone);
  });
});

describe("MAX_TAGS", () => {
  it("espone un limite positivo e ragionevole", () => {
    expect(MAX_TAGS).toBeGreaterThan(0);
  });
});
