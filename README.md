# Rechnik

Free, open-source web tool to open, technically check and create German e-invoices: XRechnung (UBL/CII), ZUGFeRD / Factur-X and Peppol BIS Billing 3.0. Live at https://rechnik.de.

Rechnik ist ein Prüf-, Anzeige- und Erstellungs-Werkzeug – kein GoBD-konformes Revisionsarchiv. It gives no legal or tax advice, and its checks are not an official or certified validation.

## How it works

Everything that touches an invoice runs in the browser; invoice files are not uploaded.

1. **Ingestion** (`src/lib/ingestion`, `src/lib/file-ingestion.ts`): a cancellable worker reads the file, extracts embedded XML from hybrid PDFs and rejects DOCTYPE declarations.
2. **Parsing** (`src/lib/parser/xml-parser.ts`): namespace-aware parsing of UBL and CII into one model, `UnifiedInvoice` (`src/types/invoice.ts`).
3. **Quick pre-check** (`src/lib/validator/rules.ts`): pure TypeScript rules with exact decimal arithmetic.
4. **Technical check** (`src/lib/kosit`, `src/lib/zugferd`, `src/lib/peppol`): XSD via xmllint-wasm and Schematron via the SaxonJS runtime, using pinned, hash-checked KoSIT, FeRD and OpenPeppol artefacts in `public/`.
5. **Generator** (`src/lib/generator`): XRechnung XML, Peppol UBL and ZUGFeRD hybrid PDFs (pdf-lib) with optional logo and GiroCode. Amounts go through `calculator.ts` only.
6. **Journal** (`src/lib/journal`): optional, consent-based local storage in IndexedDB with monthly ZIP and CSV export.

The app is TanStack Start (React 19, Vite, Tailwind CSS 4). The server only serves pages, redirects and an optional anonymous feedback relay.

## Development

```sh
bun install
bun run dev
bunx vitest run
```

Some integration tests for the EXTENDED profile need the local dev server on port 8080. `bun scripts/build-pdf-fixtures.ts <dir>` writes sample hybrid PDFs for veraPDF and Mustang.

## Repository documentation

Operational notes live in [`docs/operations/database-reactivation.md`](docs/operations/database-reactivation.md). This is a historical handover note, not a live status report; confirm publication, Cloud status and notification configuration before following it.

A separately gated [privacy-cleanup plan](docs/privacy/cleanup-plan.md) covers administrator identity and historical personal data; it does not claim those changes are complete.

The `.lovable/` directory retains platform project metadata, the project north star, archived plans and generated review notes. These are development records, not application runtime files or Git commit storage. Moving documentation does not remove earlier copies from Git history.

## Licence

Rechnik's own code in this repository, including `src/lib` and `src/types`, is under the MIT License (`LICENSE`). Bundled third-party components keep their own terms, see `THIRD_PARTY_NOTICES.md`. Note in particular that the SaxonJS runtime used for Schematron checks is free of charge but not open source.

## Contributing and support

See `CONTRIBUTING.md`. Never include real invoice data in issues or tests. Voluntary support for the operator, AZNA Marketing: https://ko-fi.com/aznamarketing (a gift, nothing in return).
