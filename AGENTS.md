<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- The German homepage renders directly at `/`; `/de` permanently redirects to `/` preserving query and hash. Other public German pages stay under `/de/*`, and legacy tool URLs retain their redirects. Why: avoid an entry-page redirect without migrating established subpage URLs.
- All invoice parsing, validation, hashing and PDF generation run client-side (privacy, no server cost).
- UBL and CII are normalised into `UnifiedInvoice` (src/types/invoice.ts); UI never reads raw parser trees.
- Validation rules live isolated in src/lib/validator/rules.ts as pure functions.
- Shared view state uses zustand stores in src/store/.
- Homepage ingestion uses a retryable hover/focus/drag/touch preload; viewer and generator stores stay separate, with job IDs reserved before imports. Why: no idle load, no stale-file races.
- Processing error classes live in a dependency-free module, re-exported by the parsers. Why: UI error normalization must not eagerly import PDF/XML engines.
- Public GET/HEAD legacy and www redirects short-circuit in src/server.ts before SSR, with 24-hour caching and route-level fallbacks; never canonicalize API/server-function requests. Why: no extra hops; mutations and auth stay intact.
- XML is parsed namespace-aware in src/lib/parser/xml-parser.ts (lookup by namespace URI + local name, never by prefix); DOCTYPE is rejected. Why: prefixes are arbitrary and DTDs enable entity attacks.
- Validation rules may return null when not applicable to the detected profile (e.g. BR-DE-15 only for XRechnung). Why: profile-specific rules must not fail other profiles.
- Technical checks share the on-demand worker and result store (XSD via xmllint-wasm, Schematron via SaxonJS; never describe SaxonJS as the XSD validator or results as official/legally binding), route by exact namespace/profile, and use pinned local KoSIT/FeRD/Peppol artifacts; embedded code databases prevent external document requests and preserve invoice privacy.
- Oversized public EXTENDED SEF rules use an immutable Lovable asset pointer; only public rules are downloaded, never invoices uploaded. EXTENDED integration tests require the local preview asset proxy at port 8080.
- Validation workers receive an explicit HTTP(S) document/app base; resolve every manifest, rule, pointer and Saxon runtime URL against it. Classic workers use importScripts; fall back only for module workers. Why: blob workers lack a base URL; module-worker importScripts throws.
- File ingestion and invoice parsing run in a dedicated, cancellable worker with monotonic job IDs and byte/traversal limits. Why: large or malicious files must not freeze the UI or overwrite a newer invoice.
- Generator exports capture a deep-frozen draft before validation; hybrid PDFs use that snapshot, re-serialize CII and hash-check before assembly, then re-extract and hash-check embedded XML. Why: edits invalidate export; hashes prove neither visual equivalence nor PDF/A conformance.
- Peppol BIS Billing 3.0 runs as a third official engine after KoSIT/FeRD, routed only by exact CustomizationID + ProfileID; its package is rebuilt by scripts/build-peppol.mjs from hash-pinned OpenPeppol sources. Why: lookalike identifiers must be 'unsupported', never misjudged, and assets must be reproducible.
- Generator amounts go through src/lib/generator/calculator.ts only. Why: one rounding policy keeps BR-CO-10/14/17 consistent across serializers.
- Browser profile storage writes only with explicit consent and validates every read with Zod (src/lib/storage). Why: § 25 TDDDG and tamper-safe localStorage.
- Admin role only via public.user_roles + has_role(); granted by a SECURITY DEFINER auth.users trigger for the confirmed operator email (revoked on change); public sign-up is disabled. Why: roles must not be claimable or follow unverified addresses.
- Public pages and sitemap use static content; database counters and auth middleware are inactive, and the preserved console is unreachable until deliberately restored. Why: Cloud can be paused without breaking the app.
- PDF branding (logo, accent, GiroCode) lives in the draft so edits bump the revision and re-lock export; logos are normalised client-side to opaque JPEG and EPC-QR payloads fail closed (src/lib/generator/epc-qr.ts). Why: PDF/A-3b needs no soft masks and payment data must never be silently truncated.
- Seller logo persists in IndexedDB (src/lib/storage/logo-db.ts), only after storage consent; other branding lives in profile storage v3. Why: localStorage quota and § 25 TDDDG.
- Invoice journal (opt-in, IndexedDB) stores exact downloaded bytes keyed by journalDocumentId (type/date/number/seller); save/read/restore re-check Zod + SHA-256, skip damaged rows; backups share MAX_BACKUP_FILE_BYTES. Why: § 25 TDDDG, tamper detection, no server storage.
- BR-DE-19 findings are kept but annotated as info (German note) only when every declared IBAN passes exact MOD-97 in src/lib/kosit/engine.ts. Why: SaxonJS computes long xs:integer as doubles and misflags valid IBANs.
- Journal entries keep positive EN 16931 amounts; corrections (381) are negated only in summaries/CSV via signedAmount() (src/lib/journal/belegpaket.ts). Why: bytes/hashes untouched, totals correct.
- Error telemetry goes through buildSafeErrorReport() (src/lib/lovable-error-reporting.ts): production sends only name/code/status. Why: messages can contain invoice data.
- Generator BT-72 comes from effectiveDeliveryDate() in src/lib/generator/model.ts (invoices default to the issue date, corrections state none unless entered). Why: § 14 Abs. 4 Nr. 6 UStG requires a performance date on every invoice.
- Journal CSV text cells go through csvTextCell() (formula-trigger prefix), amounts through csvAmountCell(); loading a seller profile always replaces IBAN, accent, GiroCode and logo completely. Why: spreadsheet formula injection and branding leaking between sellers.
- Required invoice totals (BT-106/109/112/115) parse as NaN when missing or malformed and render as "—"/"Nicht auswertbar"; arithmetic pre-checks report "Prüfung nicht möglich". Why: a silent 0 can pass equality checks.
- Official SVRL output must have a schematron-output root in the SVRL namespace or the check throws (fail closed). Why: HTML or truncated engine output must never read as "zero findings".
- Generator number fields use evaluateAmountInput() with retained text, visible errors and export blocking; parseAmountInput() is a compatibility helper. Why: German number formats; no silent correction.
- Notifications use validated public server functions and the Telegram connector gateway; no invoice data, IPs or submitted text in logs. The limiter is per-isolate best effort, not global protection. Why: anonymous, database-free delivery.
- SEO: routes set staticData.sitemap; JSON-LD lives in src/lib/seo/structured-data.ts; llms*.txt lists shipped features. Use REPO_URL on SoftwareSourceCode via isBasedOn, not codeRepository on WebApplication. Why: valid schema, factual indexing.
- Operator console at ADMIN_PATH (src/lib/site.ts): unlinked, noindex, not in sitemap/robots.txt; has_role() enforces access. Why: the bundle reveals the path.

- Generator XML and XMP use shared XML 1.0 character validation; reject illegal characters instead of silently stripping them, and never invent contact names. Why: user data must remain unchanged and contact requirements belong to the selected profile.
- Decimal arithmetic only via src/lib/decimal.ts (isolated big.js, half-up, multiply before dividing, guard divisors). Why: floats mis-round half-cent products; big.js throws on div by zero.
- No paid tiers or perks; support is a plain link (KOFI_URL, src/lib/open-source.ts), never a widget, in flows only via CoffeeTipCard after a download; FREE_FEATURES lists shipped features only; repo links only when REPO_URL is set. Why: zero-perk gifts, no third-party request before a click.
- Single-root MIT repo; src/lib and src/types never import routes/components/stores (ESLint). Why: preview needs a root app; AGPL conflicts with proprietary SaxonJS.
- Hybrid-PDF changes: re-check with scripts/build-pdf-fixtures.ts, veraPDF 3b and Mustang (errors fail, warnings pass).
