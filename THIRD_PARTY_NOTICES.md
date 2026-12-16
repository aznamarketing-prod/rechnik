# Third-party notices

Rechnik's own source code is licensed under the MIT License (see `LICENSE`). The repository also contains or loads components from other parties under their own terms. The MIT License does not apply to them.

## Not open source

- **SaxonJS runtime** (`public/kosit/*/engine/SaxonJS2.rt.js`, npm packages `saxon-js` and `xslt3`), Saxonica Ltd. Free of charge to use and redistribute under Saxonica's own licence, but **not open source**. Licence text: `public/kosit/v2026-08-31/engine/LICENSE-SaxonJS.txt` and `node_modules/saxon-js/LICENSE.txt`. It runs the Schematron checks. Read that licence before redistributing a modified build. Replacing it with an open engine is a planned, not yet started, step.

## Validation artefacts (rules and schemas)

- **KoSIT XRechnung validator configuration** (`public/kosit/`): see `LICENSE-KoSIT.txt` and `manifest.json` in that folder for source and hashes.
- **ZUGFeRD / Factur-X profile rules**, FeRD / FNFE-MPE (`public/zugferd/`): see `LICENSE.txt` and `NOTICE.txt` in that folder; sources and hashes in `scripts/zugferd-sources.json`.
- **Peppol BIS Billing 3.0 rules**, OpenPeppol AISBL, with CEN EN 16931 rules and OASIS UBL 2.1 schemas (`public/peppol/`): see `NOTICE.txt` in that folder.

## Fonts and colour profile

- **Liberation Sans** (`public/pdfa/*.ttf`): SIL Open Font License, text in `public/pdfa/LICENSE`.
- **sRGB ICC v2 profile** (`public/pdfa/sRGB-v2.icc`).

## Libraries

Runtime libraries are listed with their versions in `package.json`; each package carries its licence in `node_modules/<name>`. Among them: pdf-lib and @pdf-lib/fontkit (MIT), big.js (MIT), xmllint-wasm, fflate, fast-xml-parser, @xmldom/xmldom, qrcode-generator, zod, zustand, React and TanStack Router/Start, Radix UI, Tailwind CSS, lucide-react.
