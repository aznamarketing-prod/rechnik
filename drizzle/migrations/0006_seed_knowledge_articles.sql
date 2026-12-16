INSERT INTO public.seo_content (type, slug, title, meta_description, summary, content, is_published)
SELECT v.type, v.slug, v.title, v.meta, v.summary, v.content, false
FROM (VALUES
('article','was-ist-eine-e-rechnung','Was ist eine E-Rechnung? Formate, Pflichten und was jetzt gilt',
'Was ist eine E-Rechnung? Unterschied zu PDF, Formate wie XRechnung & ZUGFeRD, Fristen nach § 27 UStG und was kleine Unternehmen jetzt wissen sollten.',
'Eine E-Rechnung ist kein einfaches PDF, sondern ein strukturierter Datensatz nach EN 16931. Was für Selbstständige und kleine Betriebe seit 2025 gilt und wie Sie starten.',
$c$> **Schnell-Check: Die 4 wichtigsten Fragen in 60 Sekunden**
>
> **Muss ich E-Rechnungen schreiben?** Das hängt von Ihrem Umsatz, Ihren Kunden und Übergangsfristen ab. Klicken Sie sich durch den [Pflicht-Check](/de/e-rechnungspflicht).
>
> **Reicht ein normales PDF per E-Mail?** Ein PDF ist grundsätzlich eine sonstige Rechnung. Im Geschäft zwischen Unternehmen in Deutschland hat die E-Rechnung Vorrang; Übergangsregeln erlauben das PDF noch eine Zeit lang.
>
> **Was muss ich sofort tun?** Seit 1. Januar 2025 müssen Unternehmen E-Rechnungen empfangen können. Ein E-Mail-Postfach reicht dafür. Mehr dazu in den [ersten Schritten](/de/erste-schritte).
>
> **Brauche ich teure Software?** Nicht unbedingt. Sie können E-Rechnungen kostenlos [prüfen und lesen](/de/pruefen) und [erstellen](/de/erstellen).

## PDF oder E-Rechnung: Wo liegt der Unterschied?

Ein PDF ist für Menschen gemacht: Es sieht aus wie Papier. Eine E-Rechnung ist für Computer gemacht: Rechnungsnummer, Beträge und Steuersätze stehen als **strukturierte Daten** in einer Datei, die eine Buchhaltungssoftware direkt einlesen kann. Maßgeblich ist die europäische Norm EN 16931.

## Die zwei gängigen Formate: XRechnung und ZUGFeRD

- **XRechnung**: eine reine XML-Datei. Ohne passendes Programm sieht man nur Code.
- **ZUGFeRD**: ein PDF mit eingebetteter XML-Datei. Menschen lesen das PDF, Programme die Daten.

Welches Format wann passt, erklären wir im Beitrag [XRechnung oder ZUGFeRD](/de/wissen/xrechnung-oder-zugferd).

## Übergangsfristen nach § 27 Abs. 38 UStG

- **Seit 1. Januar 2025**: Alle Unternehmen müssen E-Rechnungen empfangen können.
- **Bis Ende 2026**: Ausgangsrechnungen dürfen noch als Papier oder (mit Zustimmung des Empfängers) als PDF verschickt werden.
- **Bis Ende 2027**: Gilt das weiter für Unternehmen mit höchstens 800.000 € Vorjahresumsatz, außerdem für EDI-Verfahren.
- **Ab 2028**: E-Rechnung im inländischen B2B-Geschäft grundsätzlich für alle Pflicht.

## Typische Missverständnisse

- *„Das betrifft mich erst 2027.“* Der Empfang betrifft Sie schon jetzt.
- *„Kleinbeträge sind auch betroffen.“* Rechnungen bis 250 € brutto dürfen grundsätzlich als sonstige Rechnung ausgestellt werden.
- *„Ich drucke einfach aus.“* Ausdrucken ist erlaubt, aufbewahren müssen Sie aber die Originaldatei. Siehe [E-Rechnung aufbewahren](/de/wissen/e-rechnung-aufbewahren-ausdrucken).

## Was Selbstständige jetzt tun sollten

- Eine feste E-Mail-Adresse für Rechnungen festlegen.
- Eingehende XML-Dateien lesbar machen, z. B. mit dem [Rechnik-Prüfer](/de/pruefen).
- Originaldateien geordnet ablegen.
- Mit dem [Pflicht-Check](/de/e-rechnungspflicht) klären, ab wann Sie selbst E-Rechnungen schreiben müssen.

> Hinweis: Dieser Beitrag ersetzt keine Steuerberatung. Grundlage sind § 14 und § 27 UStG sowie das BMF-Schreiben zur E-Rechnung.$c$),
('article','xrechnung-oder-zugferd','XRechnung oder ZUGFeRD? Welches Format Sie wann brauchen',
'XRechnung oder ZUGFeRD? Unterschiede, Einsatz im B2B- und Behördengeschäft, Leitweg-ID und Empfehlungen für kleine Unternehmen und Selbstständige.',
'Reines XML oder hybride PDF-Rechnung? Wann Behörden eine XRechnung verlangen, warum ZUGFeRD im B2B-Geschäft beliebt ist und wie Sie beide Formate kostenlos erstellen.',
$c$## Der Kernunterschied

Beide Formate erfüllen die europäische Norm EN 16931. **XRechnung** ist eine reine Datendatei. **ZUGFeRD** verbindet ein lesbares PDF mit eingebetteten Daten. Die eingebetteten ZUGFeRD-Daten sind nicht identisch mit einer XRechnung, sondern folgen einer eigenen Syntax (CII).

## XRechnung: häufig bei öffentlichen Auftraggebern

Viele Behörden in Deutschland verlangen eine XRechnung. Welche Anforderungen gelten, regelt das jeweilige Vergaberecht von Bund und Ländern, nicht das Umsatzsteuergesetz.

## ZUGFeRD: die Hybridlösung für Geschäftskunden

ZUGFeRD ist beliebt, weil der Empfänger die Rechnung auch ohne Spezialsoftware als PDF öffnen kann. Ab dem Profil EN 16931 gilt ZUGFeRD als E-Rechnung im Sinne des Gesetzes. Die Profile MINIMUM und BASIC WL reichen dafür nicht.

## Direkter Vergleich

- **Lesbarkeit für Menschen**: XRechnung nur mit Viewer, ZUGFeRD direkt als PDF.
- **Behörden**: XRechnung meist gefordert.
- **Geschäftskunden**: beide möglich, ZUGFeRD oft bequemer.
- **Dateityp**: XRechnung als .xml, ZUGFeRD als .pdf.

## Was ist eine Leitweg-ID?

Die Leitweg-ID ist eine Adresse, mit der Rechnungen an Behörden der richtigen Stelle zugeordnet werden. Sie kann erforderlich sein, wenn Sie an öffentliche Auftraggeber liefern. Der Auftraggeber teilt sie Ihnen mit.

## Empfehlung für kleine Betriebe

- Für Geschäftskunden: ZUGFeRD (Profil EN 16931) ist meist der einfachste Weg.
- Für Behörden: XRechnung mit Leitweg-ID, wenn verlangt.
- Fragen Sie im Zweifel Ihren Kunden, welches Format er bevorzugt.

Beide Formate können Sie kostenlos mit Rechnik [erstellen](/de/erstellen) und empfangene Rechnungen [prüfen](/de/pruefen).$c$),
('article','e-rechnung-kleinunternehmer','E-Rechnung für Kleinunternehmer: Pflichten, Ausnahmen & Chancen',
'Gilt die E-Rechnungspflicht für Kleinunternehmer nach § 19 UStG? Empfangspflicht, § 34a UStDV für Ausgangsrechnungen und praktische Tipps verständlich erklärt.',
'Auch Kleinunternehmer sind betroffen: Der Empfang ist Pflicht, beim Schreiben gibt es nach § 34a UStDV Erleichterungen. Die Regeln im Überblick.',
$c$> **Kurz gesagt:** Kleinunternehmer müssen E-Rechnungen **empfangen** können. **Schreiben** müssen sie grundsätzlich keine. Ob das für Sie gilt, zeigt der [Pflicht-Check](/de/e-rechnungspflicht).

## Empfangen und Ausstellen unterscheiden

Die E-Rechnungspflicht hat zwei Seiten: Rechnungen, die Sie bekommen, und Rechnungen, die Sie schreiben. Für Kleinunternehmer gelten dafür unterschiedliche Regeln.

## Pflicht 1: E-Rechnungen empfangen

Seit 1. Januar 2025 müssen alle Unternehmen E-Rechnungen annehmen können, auch Kleinunternehmer. Ein E-Mail-Postfach genügt. Zum Lesen der Dateien können Sie den kostenlosen [Rechnik-Prüfer](/de/pruefen) nutzen.

## Pflicht 2: Rechnungen schreiben – die Erleichterung nach § 34a UStDV

Rechnungen von Kleinunternehmern nach § 19 UStG dürfen grundsätzlich als sonstige Rechnung ausgestellt werden, also auch als Papier oder PDF. Eine E-Rechnung ist trotzdem erlaubt.

## Warum freiwillig E-Rechnungen schreiben?

- Geschäftskunden können Ihre Rechnung direkt in ihre Buchhaltung übernehmen.
- Manche Auftraggeber bitten ausdrücklich darum.
- Sie sind vorbereitet, falls Sie die Umsatzgrenze überschreiten.

## Besondere Angaben für Kleinunternehmer

Kleinunternehmer weisen keine Umsatzsteuer aus. Die Leistung ist steuerfrei, nicht „mit 0 % besteuert“. Auf die Rechnung gehört ein Hinweis auf die Steuerbefreiung nach § 19 UStG. Alle übrigen Angaben finden Sie in der Übersicht der [Pflichtangaben](/de/pflichtangaben).

## Häufige Fragen

- **Muss ich etwas kaufen?** Nein. Für den Empfang reicht ein Postfach und ein Viewer.
- **Was, wenn ich die Grenze überschreite?** Dann gelten die allgemeinen Regeln und Übergangsfristen.

> Hinweis: Dieser Beitrag ersetzt keine Steuerberatung.$c$),
('article','e-rechnung-oeffnen-xml-lesbar-machen','Wie öffne ich eine E-Rechnung? XML-Dateien kostenlos lesbar machen',
'E-Rechnung als XML erhalten? So öffnen Sie XRechnung und ZUGFeRD kostenlos im Browser – ohne Installation, die Datei bleibt auf Ihrem Gerät.',
'Sie haben eine XML-Datei erhalten und sehen nur Code? So machen Sie E-Rechnungen kostenlos lesbar, prüfen sie und speichern eine PDF-Ansicht.',
$c$> **Schnelle Lösung:** Ziehen Sie die Datei in den [Rechnik-Prüfer](/de/pruefen). Sie sehen die Rechnung sofort lesbar. Die Datei wird dabei in Ihrem Browser verarbeitet und nicht an unseren Server geschickt.

## Warum XML für Menschen unlesbar ist

Eine XRechnung enthält nur Daten mit technischen Bezeichnungen. Das ist ideal für Buchhaltungsprogramme, aber im Texteditor schwer zu lesen.

## 3 Wege, eine E-Rechnung lesbar zu machen

- **Online-Viewer im Browser**: schnell, ohne Installation.
- **Buchhaltungssoftware**: liest E-Rechnungen meist direkt ein.
- **Desktop-Programme**: z. B. Viewer, die Behörden oder Verbände anbieten.

## So geht es mit Rechnik

- [Prüfer öffnen](/de/pruefen).
- XML- oder ZUGFeRD-PDF-Datei hineinziehen.
- Rechnung lesen, Prüfergebnis ansehen und bei Bedarf als PDF speichern.

## Was passiert mit meinen Daten?

Rechnik liest die Datei direkt in Ihrem Browser. Die Rechnung wird nicht hochgeladen und nicht bei uns gespeichert. Details stehen in der [Datenschutzerklärung](/de/datenschutz).

## Typische Meldungen und was sie bedeuten

- **„Datei nicht erkannt“**: Es ist vermutlich keine E-Rechnung, z. B. ein normales PDF ohne eingebettete Daten.
- **Fehler bei der Prüfung**: Pflichtangaben fehlen oder Beträge passen nicht. Sprechen Sie den Absender an.
- **Hinweise**: meist unkritisch, aber lesenswert.$c$),
('article','e-rechnung-aufbewahren-ausdrucken','E-Rechnung aufbewahren: Reicht Ausdrucken? Fristen & Regeln',
'Reicht es, eine E-Rechnung auszudrucken? Aufbewahrungsfristen nach § 147 AO und § 14b UStG und wie kleine Betriebe Originaldateien sicher ablegen.',
'Ausdrucken ist erlaubt, aufbewahren müssen Sie aber die Originaldatei. Welche Fristen gelten und wie kleine Betriebe E-Rechnungen ordentlich archivieren.',
$c$> **Kurz gesagt:** Sie dürfen eine E-Rechnung ausdrucken. Aufbewahren müssen Sie aber die **Originaldatei**, und zwar so, dass sie nicht verändert werden kann.

## Digital empfangen heißt digital aufbewahren

Bei einer E-Rechnung ist die strukturierte Datei das Original. Sie muss in ihrer ursprünglichen Form lesbar bleiben (§ 14b UStG, § 147 AO).

## Warum ein Ausdruck allein nicht genügt

Der Ausdruck zeigt nur ein Bild der Rechnung. Die maschinenlesbaren Daten fehlen. Nach Auffassung des BMF ist deshalb die elektronische Fassung aufzubewahren.

## Wie lange?

Buchungsbelege wie Rechnungen sind nach § 147 Abs. 4 AO in der Regel **8 Jahre** aufzubewahren. Die Frist beginnt mit dem Ende des Kalenderjahres, in dem die Rechnung entstanden ist.

## Und bei ZUGFeRD?

Bei ZUGFeRD-Rechnungen bewahren Sie die gesamte PDF-Datei mit den eingebetteten Daten auf. Ein neu gespeichertes PDF ohne diese Daten reicht nicht.

## Praktische Tipps ohne teure Software

- Originaldateien unverändert in einem festen Ordner speichern, z. B. nach Jahr und Monat.
- Regelmäßig Sicherungskopien anlegen.
- Dateinamen einheitlich wählen, z. B. Datum, Lieferant, Rechnungsnummer.
- Bei Fragen zur Organisation Ihre Steuerberatung einbeziehen.

## So hilft Rechnik

Mit dem [Rechnik-Journal](/de/journal) können Sie auf Wunsch Ihre erzeugten Rechnungen lokal in Ihrem Browser sammeln und monatlich als Belegpaket herunterladen. Ein vollständiges Archivsystem ersetzt das nicht.

> Hinweis: Dieser Beitrag ersetzt keine Steuerberatung.$c$)
) AS v(type, slug, title, meta, summary, content)
WHERE NOT EXISTS (SELECT 1 FROM public.seo_content s WHERE s.slug = v.slug);