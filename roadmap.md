# Roadmap

## Privacy-first USP positioning
- [x] Verify the review against existing copy, persistence notices and Schema.org repository properties.
- [x] Emphasise free, ad-free browser-local processing; complete the feature grid without blanket AVV or security claims.
- [x] Keep source proof in the legal footer, privacy page and machine-readable descriptions; retain the current repository.
- [x] Run schema regressions and the full suite (441 tests); verify desktop/mobile copy at 1280/360px, footer link safety, both LLM files and all 19 sitemap routes (200, unique SSR titles, self-canonicals, parseable JSON-LD).
- Browser checks found no page errors or GitHub/Ko-fi requests before clicking; no fresh invoice-egress or independent security audit was run. Changes reach rechnik.de only after publishing.
- No funding, sponsorship, exclusivity, independent security audit or indexing/ranking claims are introduced.

## Metadata correction
- [x] Verify existing public-route heads and reproduce homepage metadata on unmatched 404 responses.
- [x] Remove page-specific root defaults; give root 404/error screens explicit titles, descriptions and noindex.
- [x] Add the two shipped knowledge guides to the AI-readable link inventories.
- [x] Verify all 19 public route heads in SSR and Chromium, parse JSON-LD, check two 404 paths and three crawler files; full suite passed 440 tests and focused SEO rerun passed 10 tests.
- Verification limits: no live Google indexing/ranking assessment, external rich-result eligibility check or forced runtime-error browser scenario; SEO corrections await scanner verification.
- Publication required before these changes reach rechnik.de; indexing and ranking are not established by local checks.

## Error-code knowledge articles
- [x] Correct prepared drafts against primary rule sources; exclude unsupported statistics and universal routing claims.
- [x] Add the error-code guide and Leitweg-ID guide with citations; link homepage and validation findings.
- [x] Expand plain-language finding help and correct the related CII-format explanation.
- [x] Verify article lookup, sitemap, metadata, desktop/mobile rendering and existing regression tests (437 tests passed; browser checked both guides, homepage and validation links, JSON-LD, live sitemap, and no horizontal overflow at 360px).
- Publication boundary: changes are verified in preview; the published website updates only after publishing. Articles remain a small curated static collection without runtime AI or database requests.

- [x] Replace overbroad legal and conformance claims with precise technical-pre-check wording.
- [x] Add the technical audit model with separate container and XML payload hashes.
- [x] Implement bounded XML/PDF ingestion and robust embedded-file extraction.
- [x] Wire drag-and-drop ingestion to the viewer with explicit progress, results, and errors.
- [x] Guard the viewer against stale results from overlapping uploads.
- [x] Add and run focused extractor, ingestion, and concurrency tests; verify the browser flow.
- [x] Prepare pinned official KoSIT schemas and compiled Schematron assets for local use.
- [x] Run schema and Schematron checks on demand without uploading invoice data.
- [x] Show official findings and include completed KoSIT results in the downloaded report.
- [x] Test accepted and rejected UBL/CII samples, profile routing, severity overrides, and the browser flow.
- [x] Add pinned official ZUGFeRD profile schemas and Schematron assets, with local automatic routing.
- [x] Simplify official results and supplier feedback without tax or payment guarantees.
- [x] Verify ZUGFeRD profile checks, existing KoSIT checks, and mobile/desktop uploads.
- [x] Correct statutory citations and privacy wording across the app and guide.
- [x] Add hybrid-invoice and limited-profile notices with precise validation disclaimers.
- [x] Clarify buyer-reference guidance and the supplier feedback message.
- [x] Run focused tests and verify the revised mobile and desktop views.
- [x] Separate legal/trading names, buyer/order references, tax currencies, account identifiers, and line adjustments in the unified model and parsers.
- [x] Apply line charges and allowances in the arithmetic pre-check and distinguish heuristic IDs from official rules.
- [x] Add credit-note guidance, trading-name/rule-attribution display, and focused parser/arithmetic tests.
- [x] Run the full test suite and verify the revised invoice and credit-note flows in the preview.

## Verdict-2 follow-up
- [x] Line-net check: no silent pass on NaN/Infinity/invalid base quantity; published R120 order, no intermediate rounding
- [x] IBAN: country registry + MOD-97, source-aware 4-state classification
- [x] Guide: § 34a UStDV, § 14 Abs. 1 Satz 6 UStG, retention start, BMF 2024/2025/2026
- [x] Impressum: sole-proprietor provider wording, functional scope notice
- [x] Result card: separate profile / hybrid / tax status lines
- [x] Move PDF/XML ingestion, parsing, hashing and pre-checks into a cancellable worker with strict job guards.
- [x] Verify pinned validator manifests and every loaded rule/schema asset by SHA-256; extend positive and negative fixture contracts.
- [x] Add real-browser privacy checks for canary/hash leakage, third-party requests, cached-offline repeat processing and report export.
- [x] Build the scoped domestic XRechnung UBL generator with official local validation and hash-bound XML download.
- [x] Verify viewer and generator flows on mobile and desktop; record remaining release-gate limits.
- [x] Keep ZUGFeRD PDF/A-3 generation disabled until a dedicated veraPDF-checked pipeline exists.

## Release-candidate hardening
- [x] Make ingestion and official-check workers settle exactly once on every exit path.
- [x] Bind generator export to the validated draft revision and frozen XML bytes.
- [x] Require and structurally validate pinned validator manifests by default.
- [x] Calibrate IBAN, retention, FeRD-version, privacy, and export wording.
- [x] Add focused regression tests and rerun unit, type, and both browser release gates (105 tests passed).
- [x] Remove the consumer dispute-resolution section from the Impressum as confirmed by the user.

## Packages A and B: correctness, integrity, and resource boundaries
- [x] Require the validated revision and recheck live generator state after asynchronous export hashing.
- [x] Document and test negative quantities and amounts for return and credit-note lines.
- [x] Route claimed Peppol documents with missing or invalid ProfileID to the official findings.
- [x] Hash original validator asset bytes, enforce fatal UTF-8 decoding, and harden manifest paths and schema checks.
- [x] Run the complete 131-test suite and both browser release gates.

## Packages C and D: release evidence and publication alignment
- [x] Add FeRD 2.5.2 EXTENDED cardinality and replacement-rule regression fixtures.
- [x] Add a versioned evidence generator with fixture outcomes, artefact provenance, browser evidence and explicit limitations.
- [x] Apply the concise notice hierarchy and distinguish unsupported-country IBANs from invalid IBANs.
- [x] Run the complete test suite and both browser release gates; generate evidence for the verified application revision (134 tests, both browser gates and 17 evidence fixtures passed).

## Verification boundaries
- Browser gates run against the live localhost preview; cached-offline tests reuse only already loaded public assets. Production-cache behavior and physical-device memory usage are not asserted.
- Fixture contracts test exact rule IDs, severities and dispositions through the local engine; parity with the Java KoSIT reference validator is not claimed.
- ZUGFeRD/Factur-X hybrid PDF generation remains a separate future workstream requiring PDF/A-3 and veraPDF validation.

## Next expansion (see plan)
- [x] Step 0: confirm FeRD asset release and correct ZUGFeRD/Factur-X version labels
- [x] Step 1: Peppol BIS 3.0 local validation (XSD + EN + Peppol rules, allowlist routing)
- [x] Step 2: Peppol UBL generation for domestic tax modes with endpoints (DE-R-015 requires BT-10 for DE↔DE)
- [x] Step 3a: K / AE scenarios with buyer VAT-ID, delivery date/address and official regression checks
- [ ] Step 3b: G export outside the EU (not included; requires separate tax review)
- [ ] Step 4: veraPDF CI harness
- [ ] Step 5: Factur-X EN 16931 PDF/A-3b hybrid generator

## Batch 1 & 2 (prep)
- [x] Canonical calculator (4-decimal BT-146, BR-CO-10/14/17), BT-31/BT-32 separate tax schemes
- [x] Zod-validated opt-in profile storage with typed Save/Load results and delete
- [x] Wire profile storage UI (consent toggle, save/load/delete) into generator

## Batches 3 & 4: invoice corrections and VAT scenarios
- [x] Add commercial credit notes (381) with mandatory preceding-invoice reference and official regression checks.
- [x] Add mixed 19%/7% line taxation and consolidated tax subtotals.
- [x] Add reverse charge (AE) and intra-community supply (K) with buyer VAT-ID and delivery-date prerequisites.
- [x] Prevent contradictory tax combinations by model design and verify exact amounts, XML order and local official rules.
- [x] Run the complete 158-test suite and all three desktop/mobile browser gates for profiles, credit notes and VAT modes.

## ZUGFeRD generation
- [x] CII EN 16931 serializer checked against pinned FeRD rules (19/7 %, § 19, AE, K, 381)
- [x] PDF/A-3b hybrid PDF (embedded fonts, sRGB OutputIntent, Factur-X XMP, /AF), veraPDF PASS
- [x] Wizard format choice, PDF download with hash round-trip, unit + browser tests

## Phase 2 (Plus features)
- [x] GiroCode EPC-QR on ZUGFeRD PDF (decode round-trip tested)
- [x] Logo upload + accent colour on PDF
- [ ] veraPDF run on branded PDFs (no veraPDF in sandbox)
- [ ] Real scans with two German banking apps (manual)
- [x] Saving logo across sessions with explicit profile-storage consent

## Opt-in local monthly journal
- [x] Sortable cross-platform invoice filenames and exact-byte journal records
- [x] Explicit consent, IndexedDB storage, validated JSON backup/restore and deletion
- [x] Monthly original-file ZIP with German CSV journal, checksums and tax-advisor readme
- [x] Step-by-step /journal guide, generator status and privacy disclosure
- [x] Verify journal consent, save/reload, monthly ZIP and backup flows in the live browser

## Plain-language customer screens
- [x] Move technical codes and diagnostics into expandable details across the viewer, validator, generator and journal; verify desktop/mobile flows

## Rechnik.de — Batch 1: bilingual routing foundation and rebrand
- [ ] Move public screens under `/de/*` and keep every legacy URL redirecting to its new address
- [ ] Rebrand navigation, metadata, legal references, PDF metadata and new downloads as Rechnik
- [ ] Keep existing browser-storage keys and accept legacy journal backups
- [ ] Update routing tests and browser flows; run the complete test suite and live-preview checks

## Batch 2: Rechnik homepage
- [x] Step 1: homepage sections (drop area + example invoice, situations, privacy comparison, features, scope, FAQ with structured data)
- [ ] Step 2: final hero design, logo and brand polish

- [x] Batch 2 Step 2: Rechnik logo + SVG favicon, hero (status pill, points, CTAs, grid), standards strip, drop-area polish, glass header, 4-column footer

## Pre-launch audit – Batch 1 (P0)
- [x] Service/delivery date on every invoice (form, UBL, CII, PDF)
- [x] Net corrections (381) negatively in journal totals and CSV
- [x] Collision-proof file names in the monthly ZIP
- [x] Strip invoice content from error telemetry
- [x] Admin role only after confirmed operator email; login-only admin page
- [x] Namespace scope fix for child elements in the XML reader
- [ ] Close backend sign-ups once the operator admin account exists (waiting on user)


## Pre-launch Batch 2: claims, legal, privacy wording
- [x] Privacy notice: consent withdrawal (Art. 7 Abs. 3), sessionStorage for the interest marker; visitor statistics section matches the active cookieless analytics incl. clicks.
- [x] Hero and comparison table: invoice-content wording instead of "no data leaves the device"; hosting connection data named.
- [x] SHA-256 described as data-state fingerprint; audit report verdict combines pre-check and official check (tested).
- [x] PDF/A-3b described as "built to the standard", no independent certification claimed.
- [x] Pricing description without unbookable terms; post-download CTA goes to the free logo/GiroCode step.
- [x] Journal deletion warning, Impressum VAT-ID line, redundant official-check disclaimer.

## Pre-launch Batch 3: journal, storage, backup, profiles
- [x] Stable journal identity per business document; ZUGFeRD PDF reused per checked revision
- [x] Checksum re-verified on save/read/restore; damaged rows skipped and reported
- [x] Shared 120 MB backup limit for export and restore; busy state always resets
- [x] Monthly ZIP compressed off the main thread with size limits
- [x] CSV formula-injection protection (amounts stay numeric)
- [x] Seller profile load replaces all branding; stale logo loads ignored
- [x] Logo/profile deletion awaited and confirmed
- [x] Post-download "save company details" button returns to step 1 templates


## Pre-launch Batch 4: generator/viewer robustness and UI states
- [x] Bottom bar no longer covers content on tablets; safe-area padding on phones
- [x] Check page says which PDFs work (only with embedded e-invoice)
- [x] Edit after check: green result hidden, amber "Geändert" notice with collapsed previous result; old download notice hidden
- [x] Number fields accept comma, never crash, sensible limits
- [x] Missing/broken totals shown as "Nicht auswertbar", pre-check says "Prüfung nicht möglich"
- [x] Warning help texts without validity guarantees
- [x] IBAN cross-check uses full country format; broken engine output fails closed
- [x] Form fields announce required/hints to screen readers
- [x] Long notes and descriptions flow onto further PDF pages; quantities keep 4 decimals
- [x] German fallback error page; neutral foreign-buyer tax hint

## Anonymous feedback
- [x] Feedback window with type dropdown, 1,000-char limit, e-mail/IBAN block, one-minute pause per tab
- [x] Entry points: after download, every generator step, check result, journal, footer
- [x] Admin "Feedback" tab with filters and delete; 12-month auto-deletion; privacy policy updated
- [x] Temporary operator sign-up on /admin
- [x] Remove temporary sign-up block and close sign-ups (admin account confirmed)
- [x] Privacy-neutral bot protection: hidden trap field + 3-second minimum, silent drop

## SEO & launch hygiene
- [x] Operator console moved to a secret unlinked address (old /admin is 404), noindex header
- [x] Sitemap (public German pages + published knowledge entries), robots.txt with sitemap line
- [x] llms.txt / llms-full.txt describing the free in-browser tools and limits
- [x] Structured data: Organization, WebSite, WebApplication (free), BreadcrumbList, TechArticle/DefinedTerm for knowledge entries
- [x] Keyword-focused titles/descriptions and og:url on all public pages
- [x] Visitors can read published knowledge entries (read rule fixed)

## E-Rechnungspflicht-Check & SEO findings
- [x] Pure decision logic with 13 tests (receive vs. issue, exceptions, 2026/2027 deadlines with days left)
- [x] Step-by-step check at /de/e-rechnungspflicht (preselect via ?ziel=), result cards, feedback prompt
- [x] Homepage "Was gilt für mich?" section; links in footer and Ratgeber
- [x] Mandatory-fields checklist at /de/pflichtangaben; descriptive fallback title/og:title; sitemap + llms files updated

## Homepage-only URL improvement (Scenario B)
- [x] Serve the existing homepage at `/`; redirect `/de` permanently, retaining search and hash.
- [x] Update homepage navigation, canonical/schema URLs, sitemap, AI text and installed-app start URL; keep subpage URLs unchanged.
- [x] Verify routing tests and desktop/mobile homepage navigation, HTTP redirects and metadata (31 focused tests; `/` 200 with one document, `/de` 301 retaining query/hash; no browser errors).

## Loading speed
- [x] Short-circuit public redirects before page rendering, retaining query strings and route fallbacks.
- [x] Defer homepage ingestion with retryable intent-only loading and safe cancellation.
- [x] Verify redirects, loading failures, and desktop/mobile file-selection flows (346 tests; no initial PDF/ingestion requests before preload, XML read-back succeeds, no browser errors).

## Validation worker asset loading
- [x] Pass an explicit document/app base and resolve all validation asset URLs, including EXTENDED pointers and SaxonJS.
- [x] Support classic blob and module-worker runtime loading without masking network/script errors.
- [x] Run URL/lifecycle regressions and verify actual invoice validation in the browser (372 tests passed; XRechnung/ZUGFeRD results and report downloads; classic blob worker completed; mobile checked).
- Verification boundary: published bundles are not yet retested. The existing privacy gate processed online/offline invoices with zero canary leaks but rejected an unrelated analytics request and development websocket diagnostic; it did not pass its strict zero-third-party/zero-console criteria.

## Generator audit hardening
- [x] Lock checked exports to a deep-frozen draft snapshot and verify CII identity before PDF assembly.
- [x] Accept grouped German amount entry with explicit invalid/limit feedback and export blocking.
- [x] Surface GiroCode failures at completion; guide intra-community corrections to an explicit delivery date.
- [x] Calibrate PDF/A claims, validate XML characters without silent edits, and remove invented contact names; require the explicit XRechnung seller contact point.
- [x] Run generator regressions and verify a real PDF download on desktop and mobile (415 tests; PDF/XML read-back, GiroCode included/omitted, edit re-lock, intra-community correction, zero invoice-canary request leakage/runtime errors).
- Verification boundary: no new independent veraPDF validation or physical banking-app scan; no visual-equivalence guarantee from hashes.

## Database-free operation
- [x] Preserve all five published articles and use static content/sitemap without database requests.
- [x] Implement validated Telegram feedback/plan interest and honest delivery with email fallback.
- [x] Display planned packages, preserve current free features, recalibrate claims and update privacy disclosures.
- [x] Isolate dormant console/auth; 433 tests pass, desktop/mobile verified, zero database requests and runtime errors.
- [ ] Configure private Telegram destination and verify actual delivery (waiting for operator chat ID).
- [ ] Publish the database-independent version, then pause Cloud for later reactivation (waiting for publication; pausing now would break the currently published version).
- Verification boundary: no live Telegram message sent without a confirmed private destination; email is a mail-app link, not automatic email dispatch. Cloud remains active and no data was deleted.

## Initial-loading optimization
- [x] Load homepage ingestion only on hover, focus, drag, touch, or file selection; preserve retry and cancellation behavior.
- [x] Load feedback UI only when opened and keep viewer/generator stores independently evaluated.
- [x] Run focused and full regressions, then verify network behavior, invoice read-back, and feedback in the browser (434 tests; no idle ingestion/feedback requests, desktop and touch intent work, zero runtime errors).

## Open-source pivot
- [x] Exact decimal amounts (big.js): generator line nets, totals and the line-formula pre-check.
- [x] Replace pricing with "Open Source & Unterstützen" (Ko-fi link only), permanent redirects, paid-plan code removed.
- [x] MIT licence, third-party notices, contributing guide, README, library import boundary, PDF fixture script and CI workflow.
- [x] Verify: 437 tests pass; browser on desktop and 360px (301 redirects, exact Ko-fi links, no ko-fi request before click, checked XML with 1159708.94); 6 PDFs pass veraPDF 3b and Mustang.
- Verification boundary: the CI workflow has not run (no connected repository); `bun run lint` still reports pre-existing formatting findings repo-wide; tests/e2e/generator_flow.py predates the required seller contact field.
- [x] Add the public repository address: https://github.com/aznamarketing-prod/rechnik.
- Later, separate steps: replace SaxonJS with an open engine (feasibility test first), offline install, folder saving, encrypted backups, parallel batch checks, rule caching, English version.

## Public contact and repository hygiene
- [x] Use the official business email for public feedback and privacy contact; preserve existing admin identity.
- [x] Verify public email links, repository link and licence metadata in the running app (13 focused tests; browser checks passed; build OK).
- [x] Assess `.lovable` naming: keep platform metadata and history unchanged pending documented support for removal.

## Repository-document cleanup
- [x] Move the ordinary Cloud reactivation handover into `docs/operations/` and link it from README.
- [x] Preserve platform project metadata, north star, archived plans and generated reviews in `.lovable/`.
- [x] Verify the move preserves all bytes and documentation references; confirm no runtime files changed.
- Privacy cleanup is separate: administrator identity and historical personal information remain unchanged.
- [x] Prepare a separate privacy-cleanup plan for administrator identity and Git history, without applying access or history changes (`docs/privacy/cleanup-plan.md`).

## Pre-public security hardening
- [x] CI: read-only token, actions pinned to commit SHAs (checkout v4.4.0, setup-bun v2.2.0, setup-java v4.9.1), Mustang 2.27.0 verified by SHA-256, veraPDF image pinned by digest (v1.28.2).
- [x] EXTENDED rules from asset storage are size- and SHA-256-checked before the rule engine runs (fail closed).
- [x] Published hosts send frame protection, a Permissions-Policy and a same-origin Content-Security-Policy; preview/local hosts are untouched.
- [x] Dependencies: vite 8.1.7, zod 4.6.6 (jitless), patched js-yaml/seroval/semver/source-map-js/nanoid/ws. Remaining: 5 moderate advisories in dev-only tooling (vitest mocker, drizzle-kit's esbuild, eslint's minimatch) with no in-range fix.
- [x] Verify: 449 tests; browser run with the policy injected on localhost (five pages, EXTENDED check, tampered rules file rejected, hybrid PDF download, zero violations).
- Verification boundary: the policy has not been observed on the live hosts (needs publishing, then a header check on rechnik.de); the CI workflow has still never run on GitHub.
- Withdrawn after checking: DOCTYPE regex in the official engine is already a strict superset reject; `public/_headers` is unnecessary (hosting already sends nosniff, Referrer-Policy and HSTS on pages and assets).
- Not changed (platform-managed): `.env` (public values only) and `.gitignore`; applied migration files 0002/0003 still name the administrator email.
