import { beforeEach, describe, expect, it } from "vitest";
import { clearDiagnostics, getDiagnostics, reportError, reportNetwork } from "@/lib/monitor";

beforeEach(() => clearDiagnostics());

describe("monitor", () => {
  it("registra un errore con messaggio e contesto", () => {
    reportError(new TypeError("boom"), "render");
    const [event] = getDiagnostics();
    expect(event.kind).toBe("error");
    expect(event.message).toBe("TypeError: boom");
    expect(event.context).toBe("render");
  });

  it("registra una richiesta di rete fallita con stato e URL", () => {
    reportNetwork("https://archive.org/advancedsearch.php", 503, "archive.org");
    const [event] = getDiagnostics();
    expect(event.kind).toBe("network");
    expect(event.message).toBe("HTTP 503 · https://archive.org/advancedsearch.php");
  });

  it("mantiene gli eventi dal più recente", () => {
    reportError("primo");
    reportNetwork("u", 500);
    const items = getDiagnostics();
    expect(items[0].kind).toBe("network");
    expect(items[1].message).toBe("primo");
  });

  it("svuota il registro locale", () => {
    reportError("x");
    clearDiagnostics();
    expect(getDiagnostics()).toHaveLength(0);
  });
});
