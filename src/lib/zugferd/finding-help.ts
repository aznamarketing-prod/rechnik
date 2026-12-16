import type { KositFinding, KositResult, ValidationResult } from '@/types/invoice';

const guidance: Record<string, { title: string; action: string }> = {
  'BR-DE-2': { title: 'Die Kontaktgruppe des Rechnungsstellers fehlt.', action: 'Für XRechnung die Verkäuferkontaktgruppe BG-6 mit Kontaktstelle (BT-41), Telefonnummer (BT-42) und E-Mail-Adresse (BT-43) ergänzen.' },
  'BR-DE-5': { title: 'Die Kontaktstelle des Rechnungsstellers fehlt.', action: 'Eine reale Kontaktperson oder Abteilung in BT-41 angeben; der Firmenname in der Anschrift ersetzt dieses Kontaktfeld nicht.' },
  'BR-DE-6': { title: 'Die Telefonnummer des Rechnungsstellers fehlt.', action: 'Eine Telefonnummer für Rückfragen in den strukturierten Verkäuferkontakt BT-42 aufnehmen.' },
  'BR-DE-7': { title: 'Die E-Mail-Adresse des Rechnungsstellers fehlt.', action: 'Eine erreichbare E-Mail-Adresse im Verkäuferkontakt BT-43 ergänzen; Text im PDF-Fußbereich ersetzt das XML-Feld nicht.' },
  'BR-CO-09': { title: 'Eine USt-IdNr. hat kein zugelassenes Länderpräfix.', action: 'Die USt-IdNr. in BT-31, BT-48 oder BT-63 prüfen, nicht die lokale Steuernummer verwenden. EL und XI sind zusätzlich zugelassen; auch GR besteht diese Präfixprüfung. Die Regel bestätigt keine Registrierung.' },
  'BR-E-10': { title: 'Der Grund für die Steuerbefreiung fehlt.', action: 'Bei Steuerkategorie E einen passenden Befreiungsgrund als Text (BT-120) oder Code (BT-121) in der Steueraufschlüsselung ergänzen. Ein Hinweis allein im sichtbaren PDF genügt nicht.' },
  'BR-S-08': { title: 'Die Steuerbasis passt nicht zu den zugeordneten Beträgen.', action: 'Positionen, Belegnachlässe und Belegzuschläge derselben Steuerkategorie und desselben Steuersatzes mit BT-116 abgleichen und neu berechnen.' },
  'BR-CO-16': { title: 'Der Zahlbetrag passt nicht zu den Rechnungssummen.', action: 'Bitten Sie den Rechnungssteller, Bruttobetrag, Vorauszahlung und Rundung zu überprüfen.' },
  'BR-CO-10': { title: 'Die Summe der Positionen stimmt nicht.', action: 'Bitten Sie den Rechnungssteller, die Nettosumme der Positionen zu korrigieren.' },
  'BR-CO-15': { title: 'Netto, Steuer und Brutto passen nicht zusammen.', action: 'Bitten Sie den Rechnungssteller um eine Korrektur der Rechnungssummen.' },
  'BR-02': { title: 'Die Rechnungsnummer fehlt.', action: 'Bitten Sie den Rechnungssteller, die Rechnungsnummer in den elektronischen Daten zu ergänzen.' },
  'BR-03': { title: 'Das Rechnungsdatum fehlt.', action: 'Bitten Sie den Rechnungssteller, das Rechnungsdatum zu ergänzen.' },
  'BR-DE-15': { title: 'Die erforderliche Käuferreferenz (BT-10) fehlt oder ist leer.', action: 'Bei Rechnungen an die öffentliche Hand kann je nach Auftraggeber die Leitweg-ID erforderlich sein. Im B2B-Bereich genügt eine mit dem Rechnungsempfänger vereinbarte Kennung.' },
  'XSD': { title: 'Die elektronischen Daten haben einen Strukturfehler.', action: 'Bitten Sie den Rechnungssteller, die XML-Datei im Rechnungsprogramm zu korrigieren und erneut zu exportieren.' },
  'PEPPOL-EN16931-R001': { title: 'Die Geschäftsprozess-Kennung (ProfileID) fehlt.', action: 'Der Rechnungssteller muss die Peppol-Prozesskennung im Export angeben.' },
  'PEPPOL-EN16931-R003': { title: 'Käuferreferenz oder Bestellnummer fehlt.', action: 'Eine der beiden Angaben muss enthalten sein: Käuferreferenz (BT-10) oder Bestellreferenz (BT-13).' },
  'PEPPOL-EN16931-R004': { title: 'Die Spezifikationskennung ist nicht die von Peppol BIS Billing 3.0.', action: 'Bitten Sie den Rechnungssteller, die korrekte Kennung (CustomizationID) zu verwenden.' },
  'PEPPOL-EN16931-R020': { title: 'Die elektronische Adresse des Verkäufers fehlt.', action: 'Der Rechnungssteller muss seine elektronische Adresse (BT-34) mit gültigem Schema angeben.' },
  'PEPPOL-EN16931-R010': { title: 'Die elektronische Adresse des Käufers fehlt.', action: 'Die elektronische Adresse des Empfängers (BT-49) mit gültigem Schema ergänzen.' },
  'PEPPOL-EN16931-R040': { title: 'Ein Zu- oder Abschlag ist rechnerisch nicht stimmig.', action: 'Bitten Sie den Rechnungssteller, Basisbetrag, Prozentsatz und Betrag zu prüfen.' },
  'PEPPOL-EN16931-R053': { title: 'Es darf nur eine Steuersumme in Rechnungswährung geben.', action: 'Der Rechnungssteller sollte die Steuersummen im Export korrigieren.' },
  'PEPPOL-EN16931-CL008': { title: 'Das Schema der elektronischen Adresse ist unbekannt.', action: 'Nur Kennungen aus der Peppol-EAS-Liste sind zulässig, z. B. 0204, 9930, 0088.' },
  'UBL-CR-654': { title: 'Bei der Bankverbindung steht eine überflüssige technische Kennzeichnung.', action: 'Diese zusätzliche Kennzeichnung wird vom verwendeten Profil nicht benötigt. Die Meldung allein führt hier nicht zur technischen Ablehnung. Der Rechnungssteller kann die Angabe „schemeID“ bei der IBAN in seinem Rechnungsprogramm entfernen lassen.' },
  'BR-DE-19': { title: 'Die IBAN der Bankverbindung scheint nicht korrekt zu sein.', action: 'Bitten Sie den Rechnungssteller, die IBAN auf Zahlendreher oder Tippfehler zu prüfen, bevor Sie überweisen.' },
  'BR-DE-TMP-32': { title: 'Empfehlung: Liefer- oder Leistungsdatum angeben.', action: 'Prüfen Sie, ob Liefer- oder Leistungsdatum bzw. Leistungszeitraum angegeben sind. Bei gewöhnlichen steuerpflichtigen Rechnungen ist diese Angabe grundsätzlich erforderlich. Fehlt sie, bitten Sie den Rechnungssteller, sie zu ergänzen.' },
  'BR-CL-25': { title: 'Die Zahlungsart ist mit einem unbekannten Code angegeben.', action: 'Bitten Sie den Rechnungssteller, eine gültige Zahlungsart zu verwenden, z. B. Code 58 für SEPA-Überweisung.' },
  'BR-01': { title: 'Die Kennung des Rechnungsstandards fehlt.', action: 'Bitten Sie den Rechnungssteller, die Datei mit einem aktuellen Rechnungsprogramm neu zu exportieren.' },
  'BR-04': { title: 'Die Art der Rechnung (z. B. Rechnung oder Gutschrift) fehlt.', action: 'Bitten Sie den Rechnungssteller, den Rechnungstyp in den elektronischen Daten zu ergänzen.' },
  'BR-05': { title: 'Die Währung der Rechnung fehlt.', action: 'Bitten Sie den Rechnungssteller, die Rechnungswährung (z. B. EUR) zu ergänzen.' },
  'BR-06': { title: 'Der Name des Rechnungsstellers fehlt.', action: 'Bitten Sie den Rechnungssteller, seinen Namen bzw. Firmennamen zu ergänzen.' },
  'BR-07': { title: 'Der Name des Rechnungsempfängers fehlt.', action: 'Bitten Sie den Rechnungssteller, Ihren Namen bzw. Firmennamen zu ergänzen.' },
  'BR-08': { title: 'Die Anschrift des Rechnungsstellers fehlt.', action: 'Bitten Sie den Rechnungssteller, seine vollständige Anschrift zu ergänzen.' },
  'BR-09': { title: 'Das Land des Rechnungsstellers fehlt.', action: 'Bitten Sie den Rechnungssteller, das Land in seiner Anschrift anzugeben.' },
  'BR-10': { title: 'Die Anschrift des Rechnungsempfängers fehlt.', action: 'Bitten Sie den Rechnungssteller, Ihre vollständige Anschrift zu ergänzen.' },
  'BR-11': { title: 'Das Land des Rechnungsempfängers fehlt.', action: 'Bitten Sie den Rechnungssteller, das Land in Ihrer Anschrift anzugeben.' },
  'BR-12': { title: 'Die Summe der Positionen fehlt.', action: 'Bitten Sie den Rechnungssteller, die Rechnungssummen vollständig zu exportieren.' },
  'BR-13': { title: 'Der Nettobetrag der Rechnung fehlt.', action: 'Bitten Sie den Rechnungssteller, die Rechnungssummen vollständig zu exportieren.' },
  'BR-14': { title: 'Der Bruttobetrag der Rechnung fehlt.', action: 'Bitten Sie den Rechnungssteller, die Rechnungssummen vollständig zu exportieren.' },
  'BR-15': { title: 'Der zu zahlende Betrag fehlt.', action: 'Bitten Sie den Rechnungssteller, den Zahlbetrag zu ergänzen.' },
  'BR-16': { title: 'Die Rechnung enthält keine Positionen.', action: 'Bitten Sie den Rechnungssteller, mindestens eine Rechnungsposition anzugeben.' },
  'BR-CO-13': { title: 'Der Nettobetrag passt nicht zu Positionen, Zu- und Abschlägen.', action: 'Bitten Sie den Rechnungssteller, die Nettosumme zu korrigieren.' },
  'BR-CO-14': { title: 'Die Umsatzsteuer-Summe passt nicht zu den einzelnen Steuerbeträgen.', action: 'Bitten Sie den Rechnungssteller, die Steuerbeträge zu korrigieren.' },
  'BR-CO-17': { title: 'Ein Steuerbetrag ist falsch berechnet.', action: 'Bitten Sie den Rechnungssteller, Bemessungsgrundlage, Steuersatz und Steuerbetrag zu prüfen.' },
  'PEPPOL-EN16931-R008': { title: 'Die Datei enthält leere Felder.', action: 'Der Rechnungssteller sollte ungenutzte Felder beim Export weglassen.' },
};

export function findingHelp(finding: KositFinding) {
  return guidance[finding.ruleId] ?? (finding.severity === 'error'
    ? { title: 'Eine Pflichtvorgabe des Rechnungsstandards ist nicht erfüllt.', action: 'Bitten Sie den Rechnungssteller, die Rechnung zu korrigieren. Kopieren Sie ihm dazu am besten die Nachricht unten – sie enthält die genaue technische Meldung.' }
    : { title: 'Der Rechnungsstandard empfiehlt hier eine Verbesserung.', action: 'Diese Meldung blockiert die technische Prüfung nicht. Prüfen Sie den Hinweis vor der Weiterverwendung; Sie können den Rechnungssteller mit der Nachricht unten darauf hinweisen.' });
}

export function supplierMessage(invoiceNumber: string, result: KositResult): string {
  const findings = result.findings.filter((finding) => finding.severity !== 'info');
  return `Guten Tag,\n\nbei der automatisierten Prüfung der elektronischen Rechnungsdaten ${invoiceNumber ? `zu Rechnung ${invoiceNumber}` : '(ohne Rechnungsnummer)'} wurden anhand der Prüfregeln ${result.specification} (${result.configurationVersion}) folgende Punkte gemeldet:\n\n${findings.map((finding) => `- ${finding.ruleId}: ${finding.message}`).join('\n')}\n\nBitte prüfen Sie diese Punkte bei der Rechnungserstellung und senden Sie uns bei Bedarf eine korrigierte Datei.\nDies ist ein technischer Prüfhinweis, keine steuerliche oder rechtliche Beanstandung.\n\nVielen Dank.`;
}

/** Neutral supplier note for Schnellcheck findings (no tax/legal verdict). */
export function validationSupplierMessage(invoiceNumber: string, v: ValidationResult): string {
  const issues = v.results.filter((r) => r.status === "failed" || r.status === "not_evaluable");
  return `Guten Tag,\n\nbeim technischen Öffnen der elektronischen Rechnung ${invoiceNumber ? `zu Rechnung ${invoiceNumber}` : "(ohne Rechnungsnummer)"} wurden folgende Prüfbefunde ermittelt:\n\n${issues.map((i) => `- ${i.ruleId}${i.relatedRule ? ` (${i.relatedRule})` : ""}: ${i.message}`).join("\n")}\n\nBitte prüfen Sie die technische Struktur der Rechnung und stellen Sie bei Bedarf eine korrigierte Fassung bereit.\nDiese Mitteilung ist eine technische Rückmeldung und ersetzt keine steuerliche oder rechtliche Prüfung.\n\nVielen Dank.`;
}
