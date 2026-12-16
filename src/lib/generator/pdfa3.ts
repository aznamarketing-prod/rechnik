import { escapeXmlText } from "./xml-text";
import fontkit from "@pdf-lib/fontkit";
import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFRawStream, PDFString, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { buildEpcPayload, contrastOnWhite, darkRuns, parseHex, qrMatrix, type EpcResult } from "./epc-qr";
import { dataUrlToBytes } from "./image-normalizer";
import { normalizeIban } from "@/lib/iban/iban";
import { calculateDocumentTotals, formatUnitPrice, lineNet, taxForLine } from "./calculator";
import { effectiveDeliveryDate, type GeneratorDraft } from "./model";

/** Static assets for PDF/A-3b: embedded OFL fonts and an ICC v2 sRGB profile (all public, no invoice data). */
export interface PdfAAssets {
  regular: Uint8Array;
  bold: Uint8Array;
  icc: Uint8Array;
}

export const FACTURX_FILENAME = "factur-x.xml";
export const PDFA_PRODUCER = "Rechnik (pdf-lib)";
const UNIT_LABEL: Record<string, string> = { H87: "Stk.", HUR: "Std.", DAY: "Tag", C62: "Einh." };

const eur = (value: number) => `${value.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const unitPrice = (value: number) => `${Number(formatUnitPrice(value)).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 4 })} €`;
const deDate = (iso: string) => (iso ? iso.split("-").reverse().join(".") : "");
const xmlEsc = escapeXmlText;

/** Factur-X 1.0 / ZUGFeRD 2.x XMP with PDF/A-3B identification and the required extension schema. */
export function buildXmp(opts: { title: string; author: string; isoDate: string }): string {
  const { title, author, isoDate } = opts;
  return `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"><pdfaid:part>3</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance></rdf:Description>
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:format>application/pdf</dc:format><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${xmlEsc(title)}</rdf:li></rdf:Alt></dc:title><dc:creator><rdf:Seq><rdf:li>${xmlEsc(author)}</rdf:li></rdf:Seq></dc:creator></rdf:Description>
<rdf:Description rdf:about="" xmlns:pdf="http://ns.adobe.com/pdf/1.3/"><pdf:Producer>${PDFA_PRODUCER}</pdf:Producer></rdf:Description>
<rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/"><xmp:CreatorTool>Rechnik</xmp:CreatorTool><xmp:CreateDate>${isoDate}</xmp:CreateDate><xmp:ModifyDate>${isoDate}</xmp:ModifyDate><xmp:MetadataDate>${isoDate}</xmp:MetadataDate></rdf:Description>
<rdf:Description rdf:about="" xmlns:fx="urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#"><fx:DocumentType>INVOICE</fx:DocumentType><fx:DocumentFileName>${FACTURX_FILENAME}</fx:DocumentFileName><fx:Version>1.0</fx:Version><fx:ConformanceLevel>EN 16931</fx:ConformanceLevel></rdf:Description>
<rdf:Description rdf:about="" xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/" xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#" xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#">
<pdfaExtension:schemas><rdf:Bag><rdf:li rdf:parseType="Resource">
<pdfaSchema:schema>Factur-X PDFA Extension Schema</pdfaSchema:schema>
<pdfaSchema:namespaceURI>urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#</pdfaSchema:namespaceURI>
<pdfaSchema:prefix>fx</pdfaSchema:prefix>
<pdfaSchema:property><rdf:Seq>
<rdf:li rdf:parseType="Resource"><pdfaProperty:name>DocumentFileName</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>name of the embedded XML invoice file</pdfaProperty:description></rdf:li>
<rdf:li rdf:parseType="Resource"><pdfaProperty:name>DocumentType</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>INVOICE</pdfaProperty:description></rdf:li>
<rdf:li rdf:parseType="Resource"><pdfaProperty:name>Version</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>The actual version of the Factur-X XML schema</pdfaProperty:description></rdf:li>
<rdf:li rdf:parseType="Resource"><pdfaProperty:name>ConformanceLevel</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>The conformance level of the embedded Factur-X data</pdfaProperty:description></rdf:li>
</rdf:Seq></pdfaSchema:property>
</rdf:li></rdf:Bag></pdfaExtension:schemas>
</rdf:Description>
</rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const out: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= width || !line) line = next;
      else { out.push(line); line = word; }
    }
    out.push(line);
  }
  return out;
}

/** Builds a PDF/A-3-oriented hybrid invoice (not independently certified) from the same draft that produced the checked CII bytes, embedding those exact bytes. */
export async function buildFacturXPdf(draft: GeneratorDraft, xmlBytes: Uint8Array, assets: PdfAAssets, now: Date = new Date()): Promise<Uint8Array> {
  const doc = await PDFDocument.create({ updateMetadata: false });
  doc.registerFontkit(fontkit);
  const regular = await doc.embedFont(assets.regular, { subset: true });
  const bold = await doc.embedFont(assets.bold, { subset: true });
  const creditNote = draft.documentType === "381";
  const docLabel = creditNote ? "Rechnungskorrektur" : "Rechnung";
  const title = `${docLabel} ${draft.invoiceNumber.trim()}`;
  const author = draft.seller.name.trim();
  const date = new Date(Math.floor(now.getTime() / 1000) * 1000);
  const isoDate = date.toISOString().replace(".000Z", "Z");

  // Info dictionary mirrors XMP exactly (PDF/A-3 clause 6.6.2.3).
  doc.setTitle(title);
  doc.setAuthor(author);
  doc.setCreator("Rechnik");
  doc.setProducer(PDFA_PRODUCER);
  doc.setCreationDate(date);
  doc.setModificationDate(date);
  doc.setLanguage("de-DE");

  const ctx = doc.context;
  const rawStream = (bytes: Uint8Array, dict: Record<string, unknown>) => PDFRawStream.of(ctx.obj(dict as never) as unknown as PDFDict, Uint8Array.from(bytes));
  const catalog = doc.catalog;
  const xmp = new TextEncoder().encode(buildXmp({ title, author, isoDate }));
  catalog.set(PDFName.of("Metadata"), ctx.register(rawStream(xmp, { Type: "Metadata", Subtype: "XML", Length: xmp.length })));

  const iccRef = ctx.register(rawStream(assets.icc, { N: 3, Length: assets.icc.length }));
  const outputIntent = ctx.obj({ Type: "OutputIntent", S: "GTS_PDFA1", OutputConditionIdentifier: PDFString.of("sRGB IEC61966-2.1"), Info: PDFString.of("sRGB IEC61966-2.1"), RegistryName: PDFString.of("http://www.color.org"), DestOutputProfile: iccRef });
  catalog.set(PDFName.of("OutputIntents"), ctx.obj([ctx.register(outputIntent)]));

  // Embedded invoice: uncompressed EmbeddedFile, Filespec with AFRelationship, referenced from Names and catalog /AF.
  const pdfDate = PDFString.fromDate(date);
  const fileRef = ctx.register(rawStream(xmlBytes, { Type: "EmbeddedFile", Subtype: "text/xml", Length: xmlBytes.length, Params: { Size: xmlBytes.length, ModDate: pdfDate, CreationDate: pdfDate } }));
  const spec = ctx.obj({ Type: "Filespec", F: PDFString.of(FACTURX_FILENAME), UF: PDFHexString.fromText(FACTURX_FILENAME), Desc: PDFString.of("Factur-X/ZUGFeRD Rechnungsdaten"), AFRelationship: "Alternative", EF: { F: fileRef, UF: fileRef } });
  const specRef = ctx.register(spec);
  catalog.set(PDFName.of("Names"), ctx.obj({ EmbeddedFiles: { Names: [PDFString.of(FACTURX_FILENAME), specRef] } }));
  catalog.set(PDFName.of("AF"), ctx.obj([specRef]));

  // PDF/A requires a file identifier.
  const idBytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new Uint8Array([...xmlBytes, ...new TextEncoder().encode(isoDate)]))).slice(0, 16);
  const idHex = [...idBytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  ctx.trailerInfo.ID = ctx.obj([PDFHexString.of(idHex), PDFHexString.of(idHex)]) as unknown as PDFArray;

  const logoBytes = draft.logo ? dataUrlToBytes(draft.logo) : null;
  const logo = logoBytes ? await doc.embedJpg(logoBytes) : null;
  drawInvoice(doc, draft, regular, bold, docLabel, logo);
  return doc.save({ useObjectStreams: false, addDefaultPage: false, updateFieldAppearances: false });
}

function drawInvoice(doc: PDFDocument, draft: GeneratorDraft, regular: PDFFont, bold: PDFFont, docLabel: string, logo: PDFImage | null) {
  const W = 595.28, H = 841.89, M = 56, text = rgb(0.1, 0.12, 0.14), muted = rgb(0.4, 0.42, 0.45), rule = rgb(0.8, 0.82, 0.85);
  const accentRgb = parseHex(draft.accentColor);
  const accent = accentRgb && contrastOnWhite(accentRgb) >= 3 ? rgb(...accentRgb) : null;
  const totals = calculateDocumentTotals(draft.lines, draft.taxMode);
  const s = draft.seller, b = draft.buyer;
  let page: PDFPage = doc.addPage([W, H]);
  let y = H - M;
  const t = (value: string, x: number, yy: number, size = 9, font = regular, color = text) => page.drawText(value, { x, y: yy, size, font, color });
  const right = (value: string, xRight: number, yy: number, size = 9, font = regular) => t(value, xRight - font.widthOfTextAtSize(value, size), yy, size, font);
  /** Text never goes below this line; footer (y ≤ 60) and page numbers (y = 72) stay clear. */
  const BOTTOM = 85;
  const newPage = () => { footer(); page = doc.addPage([W, H]); y = H - M; };
  const drawLines = (lines: string[], size: number, spacing: number, color = text) => {
    for (const line of lines) {
      if (y - spacing < BOTTOM) newPage();
      t(line, M, y, size, regular, color);
      y -= spacing;
    }
  };
  const footer = () => {
    page.drawLine({ start: { x: M, y: 60 }, end: { x: W - M, y: 60 }, thickness: 0.5, color: rule });
    const cols = [
      [s.name, s.street, `${s.postalCode} ${s.city}`],
      [s.email, s.phone].filter(Boolean),
      [s.vatId ? `USt-IdNr.: ${s.vatId}` : "", s.taxNumber ? `Steuernr.: ${s.taxNumber}` : "", `IBAN: ${normalizeIban(draft.iban).replace(/(.{4})/g, "$1 ").trim()}`].filter(Boolean),
    ];
    cols.forEach((col, i) => col.forEach((line, j) => t(line, M + i * ((W - 2 * M) / 3), 48 - j * 9, 7, regular, muted)));
  };

  // Letterhead zone (DIN 5008 Form B: top 45 mm). Logo top-right, max 60 x 18 mm.
  if (logo) {
    const sc = Math.min(170 / logo.width, 51 / logo.height);
    const lw = logo.width * sc, lh = logo.height * sc;
    page.drawImage(logo, { x: W - M - lw, y: H - 36 - lh, width: lw, height: lh });
  }
  if (accent) page.drawRectangle({ x: 0, y: H - 10, width: W, height: 10, color: accent });
  t(s.name, M, y, 16, bold); y -= 14;
  t(`${s.street} · ${s.postalCode} ${s.city}`, M, y, 8, regular, muted);
  // DIN 5008 address window area
  y = H - 150;
  t(`${s.name} · ${s.street} · ${s.postalCode} ${s.city}`, M, y + 14, 6.5, regular, muted);
  [b.name, b.contactName && b.contactName !== b.name ? b.contactName : "", b.street, `${b.postalCode} ${b.city}`, b.countryCode !== "DE" ? b.countryCode : ""].filter(Boolean).forEach((line, i) => t(line, M, y - i * 12, 10));
  const meta: Array<[string, string]> = [
    [draft.documentType === "381" ? "Nummer" : "Rechnungsnr.", draft.invoiceNumber],
    ["Datum", deDate(draft.issueDate)],
    ...(effectiveDeliveryDate(draft) ? [["Liefer-/Leistungsdatum", deDate(effectiveDeliveryDate(draft))] as [string, string]] : []),
    ...(draft.documentType === "380" && draft.dueDate ? [["Fällig am", deDate(draft.dueDate)] as [string, string]] : []),
    ...(draft.buyerReference.trim() ? [["Ihre Referenz", draft.buyerReference.trim()] as [string, string]] : []),
    ...(draft.orderReference.trim() ? [["Bestellung", draft.orderReference.trim()] as [string, string]] : []),
    ...(b.vatId.trim() ? [["USt-IdNr. Kunde", b.vatId.trim()] as [string, string]] : []),
  ];
  meta.forEach(([k, v], i) => { t(k, 360, y - i * 12, 8.5, regular, muted); right(v, W - M, y - i * 12, 8.5); });

  y = H - 290;
  t(`${docLabel} ${draft.invoiceNumber}`, M, y, 14, bold); y -= 16;
  if (draft.documentType === "381") { t(`Korrektur zur Rechnung ${draft.precedingInvoiceNumber}${draft.precedingInvoiceDate ? ` vom ${deDate(draft.precedingInvoiceDate)}` : ""}`, M, y, 9); y -= 14; }
  if (draft.note.trim()) drawLines(wrap(draft.note.trim(), regular, 9, W - 2 * M), 9, 12);
  y -= 8;
  if (y < 140) newPage();

  const cols = { pos: M, desc: M + 24, qty: 330, price: 420, vat: 460, total: W - M };
  const header = () => {
    page.drawRectangle({ x: M, y: y - 4, width: W - 2 * M, height: 16, color: rgb(0.94, 0.95, 0.96) });
    if (accent) page.drawRectangle({ x: M, y: y - 5, width: W - 2 * M, height: 1.2, color: accent });
    t("Pos.", cols.pos + 2, y, 8, bold); t("Beschreibung", cols.desc, y, 8, bold); right("Menge", cols.qty + 40, y, 8, bold);
    right("Einzelpreis", cols.price, y, 8, bold); right("USt.", cols.vat + 20, y, 8, bold); right("Gesamt", cols.total, y, 8, bold);
    y -= 18;
  };
  header();
  draft.lines.forEach((line, index) => {
    const descLines = wrap(line.description.trim(), regular, 9, cols.qty - cols.desc - 30);
    // Keep short rows together; very long descriptions continue row-by-row on following pages.
    if (y - Math.min(descLines.length, 4) * 11 < 110) { newPage(); header(); }
    const tax = taxForLine(line, draft.taxMode);
    t(String(index + 1), cols.pos + 2, y, 9);
    right(`${line.quantity.toLocaleString("de-DE", { maximumFractionDigits: 4 })} ${UNIT_LABEL[line.unitCode] ?? line.unitCode}`, cols.qty + 40, y, 9);
    right(unitPrice(line.unitNetPrice), cols.price, y, 9);
    right(`${tax.rate} %`, cols.vat + 20, y, 9);
    right(eur(lineNet(line.quantity, line.unitNetPrice)), cols.total, y, 9);
    descLines.forEach((dl, i) => {
      if (i > 0) { y -= 11; if (y < BOTTOM + 10) { newPage(); header(); } }
      t(dl, cols.desc, y, 9);
    });
    y -= 16;
    page.drawLine({ start: { x: M, y: y + 3 }, end: { x: W - M, y: y + 3 }, thickness: 0.3, color: rule });
  });

  const needed = 60 + totals.subtotals.length * 12;
  if (y - needed < 150) newPage();
  y -= 10;
  const sumRow = (k: string, v: string, f = regular, size = 9) => { t(k, 330, y, size, f); right(v, W - M, y, size, f); y -= 13; };
  sumRow("Summe netto", eur(totals.lineTotal));
  totals.subtotals.forEach((st) => sumRow(st.category === "S" ? `USt. ${st.rate} % auf ${eur(st.taxableAmount)}` : `USt. 0 % (${st.category}) auf ${eur(st.taxableAmount)}`, eur(st.taxAmount)));
  page.drawLine({ start: { x: 330, y: y + 9 }, end: { x: W - M, y: y + 9 }, thickness: 0.6, color: text });
  sumRow(draft.documentType === "381" ? "Korrekturbetrag" : "Rechnungsbetrag", eur(totals.payable), bold, 10.5);
  y -= 10;

  for (const st of totals.subtotals) if (st.reason) drawLines(wrap(st.reason, regular, 8.5, W - 2 * M), 8.5, 11);
  y -= 4;
  const iban = normalizeIban(draft.iban).replace(/(.{4})/g, "$1 ").trim();
  const payText = draft.documentType === "380"
    ? `Bitte überweisen Sie ${eur(totals.payable)}${draft.dueDate ? ` bis zum ${deDate(draft.dueDate)}` : ""} auf IBAN ${iban}, Verwendungszweck: ${draft.paymentReference.trim() || draft.invoiceNumber.trim()}.`
    : `Bankverbindung: IBAN ${iban}, Verwendungszweck: ${draft.paymentReference.trim() || draft.invoiceNumber.trim()}.`;
  drawLines(wrap(payText, regular, 9, W - 2 * M), 9, 12);
  const epc = girocodeFor(draft, totals.payable);
  if (epc) {
    const m = qrMatrix(epc), n = m.length, quiet = 4, size = 96, mod = size / (n + 2 * quiet);
    if (y - size - 8 < BOTTOM) newPage();
    const x0 = M, top = y - 4;
    page.drawRectangle({ x: x0, y: top - size, width: size, height: size, color: rgb(1, 1, 1) });
    for (const [r, c, len] of darkRuns(m)) page.drawRectangle({ x: x0 + (quiet + c) * mod, y: top - (quiet + r + 1) * mod, width: len * mod, height: mod, color: rgb(0, 0, 0) });
    const tx = x0 + size + 12;
    t("Mit Banking-App scannen (GiroCode)", tx, top - 16, 9, bold);
    t(`Empfänger: ${draft.seller.name.trim()}`, tx, top - 30, 8.5);
    t(`IBAN: ${iban}`, tx, top - 42, 8.5);
    t(`Betrag: ${eur(totals.payable)}`, tx, top - 54, 8.5);
    t(`Verwendungszweck: ${draft.paymentReference.trim() || draft.invoiceNumber.trim()}`, tx, top - 66, 8.5);
    y = top - size - 8;
  }
  y -= 4;
  drawLines(wrap("Diese Rechnung enthält die strukturierten Rechnungsdaten (ZUGFeRD/Factur-X, Profil EN 16931) als eingebettete Datei factur-x.xml.", regular, 7.5, W - 2 * M), 7.5, 10, muted);
  footer();
  doc.getPages().forEach((p, i, all) => { if (all.length > 1) p.drawText(`Seite ${i + 1} von ${all.length}`, { x: W - M - 50, y: 72, size: 7, font: regular, color: muted }); });
}

/** Shared result for the completion warning and PDF; disabled/credit notes are not applicable. */
export function evaluateGirocode(draft: GeneratorDraft, payable: number): EpcResult | null {
  if (!draft.girocode || draft.documentType !== "380") return null;
  return buildEpcPayload({ name: draft.seller.name, iban: draft.iban, amount: payable, reference: draft.paymentReference.trim() || draft.invoiceNumber.trim() });
}

export function girocodeFor(draft: GeneratorDraft, payable: number): string | null {
  const result = evaluateGirocode(draft, payable);
  return result?.ok ? result.payload : null;
}
