<div align="center">

![DeepVault](assets/banner.svg)

# DeepVault

**Explorer web per Internet Archive: cerca, esplora e scarica qualsiasi file dentro milioni di item.**

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)](https://vitejs.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38BDF8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

</div>

---

## Cos'è

DeepVault è una single-page application che dà un'interfaccia moderna e immediata al patrimonio
di [Internet Archive](https://archive.org). A differenza del sito originale, l'obiettivo è
**entrare dentro ogni item**: vedere l'elenco completo dei file, cercare *testo all'interno* dei
documenti e riprodurre le anteprime (audio, video, immagini, PDF, testo) direttamente nel browser,
con **download diretto** di qualsiasi risorsa.

Tutto gira **solo lato client**: nessun backend, nessun dato di terze parti, nessun tracciamento.
Le uniche chiamate di rete sono verso le API pubbliche di Internet Archive.

## Screenshot

| Risultati di ricerca | Dettaglio item |
| :---: | :---: |
| ![Risultati di ricerca](_shots/shot-results.png) | ![Dettaglio item](_shots/shot-modal.png) |

## Funzionalità

- **Ricerca avanzata** sull'indice di Internet Archive, con supporto alla sintassi di query Solr.
- **Filtri** per tipo di media, formato/linguaggio, intervallo di anni e ordinamento.
- **Infinite scroll** con skeleton di caricamento e supporto completo da tastiera.
- **Dettaglio item**: elenco file con formattazione, dimensione, checksum e azioni per file.
- **Ricerca full-text** *dentro* i documenti, con risultati evidenziati.
- **Anteprima nativa** di audio, video, immagini, PDF, testo e codice; fallback chiaro per i
  formati non supportati dal browser (es. `.mid`).
- **Preferiti e ricerche recenti** persistiti in `localStorage`.
- **Deep link condivisibili** tramite hash dell'URL (`#q=…&mt=…`).
- **Interfaccia dark "premium"**, completamente responsive (mobile, tablet, desktop) e rispettosa
  di `prefers-reduced-motion`.

## Data source

DeepVault legge dalle API pubbliche di Internet Archive:

| Endpoint | Uso |
| --- | --- |
| `advancedsearch.php` | Ricerca e conteggi |
| `metadata/{id}` | Metadati e lista file di un item |
| `fulltext/inside.php` | Ricerca testo all'interno dei documenti |
| `archive.org/services/img/{id}` | Copertine / thumbnail |
| `archive.org/download/{id}/{file}` | Preview e download dei file |

## Prerequisiti

- **Node.js ≥ 20.19** (Vite 7 lo richiede). Il progetto include un file [`.nvmrc`](.nvmrc) con `22`.
- npm (incluso con Node).

Con `nvm`:

```bash
nvm install    # legge .nvmrc
nvm use
```

## Avvio in locale

```bash
# 1. Installa le dipendenze
npm install

# 2. Avvia il server di sviluppo
npm run dev
```

L'app sarà disponibile su <http://localhost:5173>.

## Script disponibili

| Comando | Descrizione |
| --- | --- |
| `npm run dev` | Avvia il server di sviluppo Vite con HMR |
| `npm run build` | Genera la build di produzione in `dist/` |
| `npm run preview` | Serve in locale la build di produzione |
| `npm run typecheck` | Controllo dei tipi con `tsc --noEmit` |
| `npm run lint` | Analisi statica con ESLint |

## Stack tecnologico

- **React 19** + **TypeScript** (strict)
- **Vite 7** — build e dev server
- **Tailwind CSS 4** (configurazione CSS-first con `@theme`)
- Nessuna dipendenza runtime oltre a `react`, `react-dom` e `clsx`

## Struttura del progetto

```
src/
├─ components/     # UI: Hero, ResultCard, ItemModal, Preview, FileExplorer, …
├─ lib/            # Livello dati: client API di Internet Archive + helper
├─ utils/          # Utility (merge di classi CSS)
├─ App.tsx         # Orchestrazione: stato, ricerca, routing via hash
├─ types.ts        # Tipi condivisi
├─ index.css       # Design system (theme, animazioni)
└─ main.tsx        # Bootstrap React
```

## Contribuire

Le linee guida per contribuire sono in [CONTRIBUTING.md](CONTRIBUTING.md).

## Licenza

Distribuito con licenza **MIT** — vedi [LICENSE](LICENSE).

## Autore

**Alex Mirici** — Web Developer · [alexmirici.netlify.app](https://alexmirici.netlify.app)

> Progetto indipendente, non affiliato a Internet Archive.
