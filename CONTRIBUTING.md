# Contributing a DeepVault

Grazie per l'interesse verso il progetto! Queste linee guida servono a rendere i contributi
semplici e coerenti.

## Setup

1. Assicurati di avere **Node.js ≥ 20.19** (vedi [`.nvmrc`](.nvmrc); con nvm: `nvm use`).
2. Installa le dipendenze:

   ```bash
   npm install
   ```

3. Avvia il server di sviluppo:

   ```bash
   npm run dev
   ```

## Prima di aprire una Pull Request

Esegui sempre questi controlli in locale e assicurati che passino:

```bash
npm run lint
npm run typecheck
npm run build
```

## Convenzioni

- **Stile di codice**: ESLint + TypeScript in modalità strict. Nessun warning/errore residuo.
- **Commit**: messaggi chiari e concisi, in italiano o inglese, con prefisso descrittivo
  (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`).
- **Branch**: nomi descrittivi, ad esempio `feat/filtri-avanzati` o `fix/anteprima-audio`.
- **File**: preferisci modificare i file esistenti; evita di introdurre nuove dipendenze runtime
  senza una motivazione forte.
- **Accessibilità**: mantieni il supporto a tastiera, le etichette ARIA e il rispetto di
  `prefers-reduced-motion`.

## Segnalare bug

Quando apri una issue, includi:

- passi per riprodurre il problema;
- comportamento atteso ed effettivo;
- browser e sistema operativo;
- eventuali messaggi di errore dalla console.

## Licenza

Contribuendo accetti che il tuo lavoro venga distribuito con la licenza **MIT** del progetto
(vedi [LICENSE](LICENSE)).
