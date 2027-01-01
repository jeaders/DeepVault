<div align="center">

![DeepVault](assets/banner.svg)

# DeepVault

**Explorer web per Internet Archive: cerca, esplora e scarica qualsiasi file dentro milioni di item.**

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)](https://vitejs.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38BDF8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Netlify](https://img.shields.io/badge/Deploy-Netlify-00C7B7?logo=netlify&logoColor=white)](https://deepvault.netlify.app)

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

- **Ricerca avanzata** sull'indice di Internet Archive, con supporto alla sintassi di query Solr e un
  **query builder** visuale (campo + valore concatenati con `AND`).
- **Filtri** per tipo di media, formato, **lingua**, **collezione**, intervallo di anni e ordinamento.
- **Infinite scroll** con skeleton di caricamento e supporto completo da tastiera.
- **Dettaglio item**: elenco file con filtro per **tipo**, formato, dimensione, checksum e azioni per
  file.
- **Ricerca full-text** *dentro* i documenti, con risultati evidenziati.
- **Anteprima nativa** di audio, video, immagini, PDF, testo e codice; fallback chiaro per i
  formati non supportati dal browser (es. `.mid`).
- **Vista griglia o elenco** a scelta, con preferenza salvata in `localStorage`.
- **Preferiti e ricerche recenti** persistiti in locale, con **export in JSON e CSV**.
- **Deep link condivisibili** verso un item o un singolo file (`#id=…&file=…`) e pulsante di copia
  del link negli appunti.
- **PWA installabile** con funzionamento **offline** (app shell + cache delle risposte API).
- **Cache locale** dei risultati e dei metadati (TTL) e **virtualizzazione CSS** delle liste lunghe.
- **Scorciatoie da tastiera**: `/` per la ricerca, `F` filtri, `V` vista, `Esc`, `←`/`→` per i file.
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

## Deploy

Il sito è pubblicato su **Netlify** con deploy automatico dalla repository GitHub: ogni push su
`main` genera una nuova build e ogni Pull Request produce una *Deploy Preview*.

- **Live**: <https://deepvault.netlify.app>
- **Configurazione**: [`netlify.toml`](netlify.toml) — comando `npm run build`, cartella di
  pubblicazione `dist`, Node 22, header di sicurezza.

Poiché il routing avviene tramite hash (`#q=…`, `#id=…`), non sono necessari redirect di tipo SPA.
Per pubblicare altrove è sufficiente servire la cartella `dist/` come sito statico.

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
