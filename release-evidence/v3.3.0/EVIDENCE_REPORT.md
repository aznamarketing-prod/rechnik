# eRechnungWerk v3.3.0 — Release evidence

Generated: 2026-11-23T05:06:20.142Z

Application commit: `c983adf2a80eded6365a00f60f7107ef20d700a6`  
Source fingerprint: `f83aaa853e6e7728bdd80dd8fbaffdd09832a83645a6604a0b94c0461f95781f` (197 files)  
Source paths clean at generation: **yes**

This report records the local implementation's observed behavior. It is not a certification and does not claim Java KoSIT reference-validator parity.

## Fixture matrix

| Fixture | Contract | Engine | Status | Accepted | Findings |
|---|---|---|---|---|---|
| kosit-ubl-invoice | PASS | kosit | completed | true | BR-DE-TMP-32 |
| kosit-ubl-credit-note | PASS | kosit | completed | true | BR-DE-TMP-32 |
| kosit-cii-invoice | PASS | kosit | completed | true | PEPPOL-EN16931-R120, BR-DE-17, BR-DE-TMP-32 |
| kosit-br-co-16 | PASS | kosit | completed | false | BR-CO-16, BR-DE-TMP-32 |
| kosit-xsd-missing-number | PASS | kosit | completed | false | XSD, BR-02, BR-DE-TMP-32 |
| zugferd-minimum | PASS | zugferd | completed | true | — |
| zugferd-basicwl | PASS | zugferd | completed | true | — |
| zugferd-basic | PASS | zugferd | completed | true | — |
| zugferd-en16931 | PASS | zugferd | completed | true | — |
| zugferd-extended | PASS | zugferd | completed | true | — |
| zugferd-2.5.2-tax-cardinality | PASS | zugferd | completed | false | BR-FXEXT-S08b, BR-FXEXT-S-08ini, BR-FXEXT-S-08rev, BR-FXEXT-CO-04 |
| zugferd-2.5.2-item-attribute-rule | PASS | zugferd | completed | false | BR-FXEXT-BR-54-1 |
| peppol-invoice | PASS | peppol | completed | true | — |
| peppol-credit-note | PASS | peppol | completed | true | — |
| peppol-r003 | PASS | peppol | completed | false | PEPPOL-EN16931-R003 |
| peppol-r007 | PASS | peppol | completed | false | PEPPOL-EN16931-R007 |
| unsupported-lookalike | PASS | peppol | no_scenario | null | — |

## Acceptance failure categories

| Category | Non-passing semantics | Evidence |
|---|---|---|
| Document nonconformance | completed + accepted=false | Negative fixtures in this report |
| Unsupported scope | no_scenario + accepted=null | unsupported-lookalike fixture |
| Missing rule resource | rejected task; never accepted | src/lib/kosit/integrity.test.ts |
| Integrity failure | rejected task; never accepted | src/lib/kosit/asset-integrity.test.ts and engine tests |
| Timeout | RESOURCE_LIMIT_EXCEEDED; worker terminated | src/lib/worker-lifecycle.test.ts |
| Resource limit | typed ingestion/processing error | src/lib/file-ingestion.test.ts and worker lifecycle tests |
| Cancelled | OPERATION_CANCELLED; late results ignored | src/lib/worker-lifecycle.test.ts |
| Internal engine error | INTERNAL_ENGINE_ERROR; no success result | src/lib/worker-lifecycle.test.ts |

## Browser evidence

```json
{
  "target": "localhost development preview; cached route simulates already loaded public assets",
  "browserVersion": "147.0.7727.15",
  "viewer": {
    "viewer": true,
    "official": true,
    "download": true,
    "offlineViewer": true,
    "offlineOfficial": true,
    "mobileViewer": true,
    "browser": "147.0.7727.15",
    "target": "localhost development preview",
    "viewports": [
      "1280x1800",
      "392x715"
    ],
    "thirdPartyRequests": [],
    "canaryLeaks": 0,
    "requestCount": 264,
    "consoleErrors": []
  },
  "generator": {
    "form": true,
    "official": true,
    "download": true,
    "relock": true,
    "mobile": true,
    "browser": "147.0.7727.15",
    "target": "localhost development preview",
    "viewports": [
      "1280x1800",
      "392x715"
    ],
    "consoleErrors": []
  },
  "productionBuildNetworkTest": {
    "status": "not_run"
  }
}
```

Production-build network test: **not run**. The supplied browser summaries concern the localhost development preview and its simulated cache route.

## Reference comparison

**Not run.** No Java KoSIT reference-validator outputs are included; target, rule-ID and acceptance parity with that pipeline remains unverified.

## Known limitations

- No Java KoSIT reference-validator comparison was executed.
- No production-build network or cache test was executed; browser evidence is from localhost.
- No physical-device memory or repeated-processing memory benchmark is asserted.
- PDF/A-3 container conformance and PDF/XML visual correspondence are not checked.
- Bank-account ownership, tax eligibility and Peppol recipient registration are not checked.
- Cross-border VAT generation, hybrid PDF generation and archiving remain out of scope.

## Reproduce

1. Run `bunx vitest run --reporter=json --outputFile=/tmp/browser/release-check/vitest-summary.json`.
2. Run `python3 tests/e2e/privacy_egress.py` and `python3 tests/e2e/generator_flow.py` with the preview on port 8080.
3. Run `bun scripts/generate-release-evidence.ts`.
