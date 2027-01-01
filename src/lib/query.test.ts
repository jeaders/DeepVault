import { describe, expect, it } from "vitest";
import { appendCondition } from "@/lib/query";

describe("appendCondition", () => {
  it("parte dal token quando non c'è query precedente", () => {
    expect(appendCondition("", "AND", "title", "mozart")).toBe('title:"mozart"');
  });

  it("concatena con AND", () => {
    expect(appendCondition('title:"mozart"', "AND", "creator", "bach")).toBe(
      'title:"mozart" AND creator:"bach"',
    );
  });

  it("concatena con OR", () => {
    expect(appendCondition('title:"mozart"', "OR", "creator", "bach")).toBe(
      'title:"mozart" OR creator:"bach"',
    );
  });

  it("racchiude tra parentesi la query precedente che contiene già un operatore", () => {
    expect(appendCondition('title:"a" AND creator:"b"', "OR", "subject", "jazz")).toBe(
      '(title:"a" AND creator:"b") OR subject:"jazz"',
    );
  });

  it("usa NOT ancorandolo a *:* quando non c'è query precedente", () => {
    expect(appendCondition("", "NOT", "subject", "spam")).toBe('*:* NOT subject:"spam"');
  });

  it("usa NOT sulla query esistente", () => {
    expect(appendCondition('title:"a"', "NOT", "subject", "spam")).toBe(
      'title:"a" NOT subject:"spam"',
    );
  });

  it("rimuove le virgolette dal valore e ignora i valori vuoti", () => {
    expect(appendCondition("", "AND", "title", '  mo"zart ')).toBe('title:"mozart"');
    expect(appendCondition('title:"a"', "AND", "creator", "   ")).toBe('title:"a"');
  });
});
