import { test, expect, type Page } from "@playwright/test";

/**
 * Test end-to-end dei flussi critici di DeepVault.
 * Le chiamate a Internet Archive sono intercettate e servite con fixture locali,
 * così i test sono deterministici e non dipendono dalla rete esterna.
 */

const SEARCH_RESPONSE = {
  responseHeader: { status: 0, params: { query: "fixture" } },
  response: {
    numFound: 2,
    start: 0,
    docs: [
      {
        identifier: "test-item-1",
        title: "Documento di prova",
        creator: "Autore Uno",
        mediatype: "texts",
        year: "1920",
        downloads: 1234,
        item_size: 1048576,
        format: ["Text PDF"],
      },
      {
        identifier: "test-item-2",
        title: "Concerto di prova",
        creator: "La Band",
        mediatype: "etree",
        year: "1977",
        downloads: 42,
        item_size: 2097152,
        format: ["VBR MP3"],
      },
    ],
  },
};

const METADATA_RESPONSE = {
  files: [
    { name: "test-item-1.pdf", format: "Text PDF", size: "1048576", source: "original" },
    { name: "cover.jpg", format: "JPEG", size: "20480", source: "original" },
  ],
  files_count: 2,
  item_size: 1069056,
  metadata: { identifier: "test-item-1", title: "Documento di prova" },
  server: "ia800000.us.archive.org",
  dir: "/1/items/test-item-1",
};

// GIF trasparente 1×1: evita richieste esterne per le thumbnail.
const TINY_GIF = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64",
);

/** Intercetta le API di Internet Archive e la rete esterna non necessaria. */
async function mockArchive(page: Page) {
  await page.route("**/advancedsearch.php**", (route) =>
    route.fulfill({ json: SEARCH_RESPONSE }),
  );
  await page.route("**/metadata/**", (route) => route.fulfill({ json: METADATA_RESPONSE }));
  await page.route("**/services/img/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/gif", body: TINY_GIF }),
  );
  await page.route("**/fonts.googleapis.com/**", (route) => route.abort());
  await page.route("**/fonts.gstatic.com/**", (route) => route.abort());
}

/** Esegue una ricerca partendo dalla home (barra grande della Hero). */
async function search(page: Page, term: string) {
  const input = page.getByPlaceholder(/Cerca libri/);
  await input.fill(term);
  await input.press("Enter");
}

test.beforeEach(async ({ page }) => {
  await mockArchive(page);
});

test("la home mostra la Hero e la sezione Esplora", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Esplora" })).toBeVisible();
  await expect(page.getByText("Concerti dal vivo")).toBeVisible();
  await expect(page.getByPlaceholder(/Cerca libri/)).toBeVisible();
});

test("una ricerca mostra i risultati dell'archivio", async ({ page }) => {
  await page.goto("/");
  await search(page, "mozart");
  await expect(page.getByText("Documento di prova")).toBeVisible();
  await expect(page.getByText("Concerto di prova")).toBeVisible();
});

test("una vetrina curata avvia una ricerca predefinita", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Concerti dal vivo").click();
  await expect(page.getByText("Concerto di prova")).toBeVisible();
});

test("aprire un item mostra il pannello con la lista dei file", async ({ page }) => {
  await page.goto("/");
  await search(page, "mozart");
  await page.getByRole("button", { name: /^Apri Documento di prova/ }).click();
  // Su desktop il pannello è ancorato (role="region"), su mobile è un modale (role="dialog").
  const panel = page
    .getByRole("region", { name: "Documento di prova" })
    .or(page.getByRole("dialog"));
  await expect(panel).toBeVisible();
  await expect(panel.getByText("test-item-1.pdf")).toBeVisible();
});

test("un item può essere salvato nei preferiti", async ({ page }) => {
  await page.goto("/");
  await search(page, "mozart");
  await page.getByRole("button", { name: "Salva nei preferiti" }).first().click();
  // Il contatore dei preferiti compare nell'header.
  await expect(page.getByRole("button", { name: /^★/ })).toBeVisible();
});

test("l'app espone un manifest PWA valido", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
});

test("i risultati della ricerca sono esportabili in CSV", async ({ page }) => {
  await page.goto("/");
  await search(page, "mozart");
  await expect(page.getByText("Documento di prova")).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "↓ CSV" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^deepvault-risultati-\d{4}-\d{2}-\d{2}\.csv$/);
});

test("una ricerca può essere salvata come vista riutilizzabile", async ({ page }) => {
  await page.goto("/");
  await search(page, "mozart");
  await expect(page.getByText("Documento di prova")).toBeVisible();

  // Su mobile i filtri sono in un bottom sheet: apri la barra di navigazione inferiore.
  const filtersButton = page.getByRole("button", { name: "Filtri" });
  if (await filtersButton.isVisible().catch(() => false)) {
    await filtersButton.click();
  }

  await page.locator('input[placeholder="nome della vista…"]:visible').fill("La mia vista");
  await page.locator('button:text-is("Salva"):visible').click();
  // Su mobile la vista appare sia nella sidebar nascosta sia nel bottom sheet.
  await expect(
    page.getByText("La mia vista", { exact: true }).filter({ visible: true }),
  ).toBeVisible();
});
