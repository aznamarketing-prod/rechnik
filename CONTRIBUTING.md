# Contributing to Rechnik

Thank you for helping. Rechnik is a free, browser-only tool for German e-invoices (XRechnung, ZUGFeRD / Factur-X, Peppol BIS 3.0).

## Ground rules

- **Never post real invoice data.** No real invoices, names, IBANs, tax numbers or addresses in issues, pull requests, tests or fixtures. Use invented or fully anonymised data.
- **Invoices stay on the device.** Parsing, validation, hashing and PDF generation run client-side. Changes that send invoice content to a server are not accepted.
- **No overclaiming.** Results are technical checks, not legal or tax advice, and not an official or certified validation. Rechnik is not a GoBD-compliant audit archive.

## Development

```sh
bun install
bun run dev          # local app
bunx vitest run      # tests
bun run lint
```

- All amounts go through `src/lib/decimal.ts` and `src/lib/generator/calculator.ts` (exact decimals, half-up). Do not add floating-point money arithmetic elsewhere.
- Pre-check rules live in `src/lib/validator/rules.ts` as pure functions; add a test for every rule change, with expected values taken from the standard.
- Code in `src/lib` and `src/types` must not import routes, components or stores (enforced by ESLint).
- Hybrid-PDF changes: run `bun scripts/build-pdf-fixtures.ts out` and check the PDFs with veraPDF (`--flavour 3b`) and Mustang, as the CI workflow does.

## Sign-off (DCO)

Add a `Signed-off-by` line to each commit (`git commit -s`). By doing so you certify the Developer Certificate of Origin 1.1 (https://developercertificate.org): you wrote the change or have the right to submit it under the project's MIT License.

## Supporting the project

Voluntary contributions to the operator are possible at https://ko-fi.com/aznamarketing. They are gifts without anything in return: no features, priority or mentions.
