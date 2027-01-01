import { describe, expect, it } from "vitest";
import type { ItemFile, SearchParams } from "@/types";
import {
  asArray,
  buildSolrQuery,
  canBrowserPreview,
  compactNumber,
  detailsUrl,
  extractIdentifier,
  fileKind,
  fileUrl,
  firstLine,
  formatBytes,
  isPreviewable,
  stripHtml,
  thumbUrl,
  toCsv,
} from "@/lib/archive";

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

const file = (patch: Partial<ItemFile>): ItemFile => ({ name: "", ...patch });

describe("buildSolrQuery", () => {
  it("usa il selettore universale quando non ci sono filtri", () => {
    expect(buildSolrQuery(params())).toBe("*:*");
  });

  it("espande una query libera su più campi", () => {
    expect(buildSolrQuery(params({ query: "grateful dead" }))).toBe(
      "(title:(grateful dead) OR creator:(grateful dead) OR identifier:(grateful dead) OR description:(grateful dead) OR subject:(grateful dead))",
    );
  });

  it("rispetta la sintassi Solr avanzata", () => {
    expect(buildSolrQuery(params({ query: 'creator:"Grateful Dead"' }))).toBe(
      '(creator:"Grateful Dead")',
    );
  });

  it("rimuove i metacaratteri dalla query libera", () => {
    const q = buildSolrQuery(params({ query: "rock + roll" }));
    expect(q).not.toContain("+");
    expect(q).toContain("title:(rock");
  });

  it("combina tutti i filtri con AND", () => {
    expect(
      buildSolrQuery(
        params({
          mediatype: "texts",
          format: "PDF",
          language: "it",
          collection: "etree",
          yearFrom: "1990",
          yearTo: "2000",
        }),
      ),
    ).toBe(
      'mediatype:texts AND format:"PDF" AND language:it AND collection:"etree" AND year:[1990 TO *] AND year:[* TO 2000]',
    );
  });

  it("pulisce lingua e collezione da virgolette e spazi", () => {
    expect(buildSolrQuery(params({ language: "i t" }))).toBe("language:it");
    expect(buildSolrQuery(params({ collection: 'a"b' }))).toBe('collection:"ab"');
  });

  it("ignora il tipo di media generico", () => {
    expect(buildSolrQuery(params({ mediatype: "all" }))).toBe("*:*");
  });
});

describe("toCsv", () => {
  it("unisce le righe con CRLF", () => {
    expect(
      toCsv([
        ["a", "b"],
        ["c", "d"],
      ]),
    ).toBe("a,b\r\nc,d");
  });

  it("virgoletta i campi ambigui e raddoppia le virgolette", () => {
    expect(toCsv([["a,b"]])).toBe('"a,b"');
    expect(toCsv([['say "hi"']])).toBe('"say ""hi"""');
    expect(toCsv([["a;b"]])).toBe('"a;b"');
    expect(toCsv([["a\nb"]])).toBe('"a\nb"');
  });

  it("serializza numeri e valori vuoti", () => {
    expect(toCsv([[1, 2]])).toBe("1,2");
    expect(toCsv([[null, undefined, ""]])).toBe(",,");
  });
});

describe("fileKind", () => {
  it("riconosce i tipi dall'estensione", () => {
    expect(fileKind(file({ name: "Track.MP3" }))).toBe("audio");
    expect(fileKind(file({ name: "cover.jpg" }))).toBe("image");
    expect(fileKind(file({ name: "clip.mp4" }))).toBe("video");
    expect(fileKind(file({ name: "book.pdf" }))).toBe("pdf");
    expect(fileKind(file({ name: "notes.txt" }))).toBe("text");
    expect(fileKind(file({ name: "data.json" }))).toBe("code");
    expect(fileKind(file({ name: "archive.zip" }))).toBe("archive");
    expect(fileKind(file({ name: "x.torrent" }))).toBe("torrent");
  });

  it("tratta i database dei metadati come binari (regressione _meta.sqlite)", () => {
    expect(fileKind(file({ name: "_meta.sqlite", format: "Metadata" }))).toBe("binary");
    expect(fileKind(file({ name: "dump.db" }))).toBe("binary");
  });

  it("ricade sul formato quando l'estensione non è nota", () => {
    expect(fileKind(file({ name: "noext", format: "JPEG" }))).toBe("image");
    expect(fileKind(file({ name: "noext", format: "VBR MP3" }))).toBe("audio");
    expect(fileKind(file({ name: "noext", format: "Unknown" }))).toBe("binary");
  });
});

describe("isPreviewable / canBrowserPreview", () => {
  it("classifica i tipi anteprimabili", () => {
    expect(isPreviewable("image")).toBe(true);
    expect(isPreviewable("text")).toBe(true);
    expect(isPreviewable("pdf")).toBe(true);
    expect(isPreviewable("binary")).toBe(false);
    expect(isPreviewable("torrent")).toBe(false);
  });

  it("esclude gli audio non riproducibili dal browser", () => {
    expect(canBrowserPreview(file({ name: "song.mid" }), "audio")).toBe(false);
    expect(canBrowserPreview(file({ name: "song.MID" }), "audio")).toBe(false);
    expect(canBrowserPreview(file({ name: "song.mp3" }), "audio")).toBe(true);
    expect(canBrowserPreview(file({ name: "doc.pdf" }), "pdf")).toBe(true);
    expect(canBrowserPreview(file({ name: "x.zip" }), "archive")).toBe(false);
  });
});

describe("extractIdentifier", () => {
  it("ricava l'identifier dagli URL di archive.org", () => {
    expect(extractIdentifier("https://archive.org/details/Morekic")).toBe("Morekic");
    expect(extractIdentifier("archive.org/download/my_item/file.mp3")).toBe("my_item");
    expect(extractIdentifier("https://archive.org/metadata/abc.def")).toBe("abc.def");
  });

  it("accetta identifier nudi tipici di Internet Archive", () => {
    expect(extractIdentifier("  abc_def  ")).toBe("abc_def");
    expect(extractIdentifier("abc.def")).toBe("abc.def");
  });

  it("non scambia le query testuali per identifier", () => {
    expect(extractIdentifier("star-wars")).toBeNull();
    expect(extractIdentifier("hello world")).toBeNull();
    expect(extractIdentifier("hello")).toBeNull();
    expect(extractIdentifier("")).toBeNull();
  });
});

describe("URL helper", () => {
  it("codifica i segmenti di percorso", () => {
    expect(thumbUrl("my item")).toBe("https://archive.org/services/img/my%20item");
    expect(detailsUrl("my item")).toBe("https://archive.org/details/my%20item");
    expect(fileUrl("id1", "a/b c.mp3")).toBe("https://archive.org/download/id1/a/b%20c.mp3");
    expect(fileUrl("id1", "a/b c.mp3", true)).toBe(
      "https://archive.org/download/id1/a/b%20c.mp3?download=1",
    );
  });
});

describe("formattazione", () => {
  it("formatta le dimensioni in unità leggibili", () => {
    expect(formatBytes(0)).toBe("—");
    expect(formatBytes(undefined)).toBe("—");
    expect(formatBytes("abc")).toBe("—");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(1048576)).toBe("1.0 MB");
    expect(formatBytes(1073741824)).toBe("1.0 GB");
    expect(formatBytes(1099511627776)).toBe("1.0 TB");
  });

  it("compatta i numeri grandi", () => {
    expect(compactNumber(0)).toBe("0");
    expect(compactNumber(undefined)).toBe("0");
    expect(compactNumber(750)).toBe("750");
    expect(compactNumber(1000)).toBe("1.0 K");
    expect(compactNumber(12000)).toBe("12 K");
    expect(compactNumber(1_500_000)).toBe("1.5 Mln");
    expect(compactNumber(2_000_000_000)).toBe("2.0 Mld");
  });
});

describe("helper di testo", () => {
  it("normalizza i valori singoli o multipli", () => {
    expect(asArray(undefined)).toEqual([]);
    expect(asArray(null)).toEqual([]);
    expect(asArray("x")).toEqual(["x"]);
    expect(asArray(["a", "b"])).toEqual(["a", "b"]);
  });

  it("rimuove l'HTML e decodifica le entità", () => {
    expect(stripHtml("<p>Hello<br>world</p>")).toBe("Hello world");
    expect(stripHtml("a &amp; b")).toBe("a & b");
    expect(stripHtml("it&#39;s")).toBe("it's");
    expect(stripHtml("  spaced   out  ")).toBe("spaced out");
  });

  it("tronca alla prima riga utile", () => {
    expect(firstLine("hello", 10)).toBe("hello");
    expect(firstLine("hello world", 5)).toBe("hello…");
    expect(firstLine("<b>hi</b>", 10)).toBe("hi");
  });
});
