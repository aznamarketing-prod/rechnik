/**
 * E-Rechnungspflicht-Check: pure decision logic (no UI, no storage).
 * Legal basis (Rechtsstand November 2026): §§ 14, 14a, 27 Abs. 38 UStG; §§ 33, 34a UStDV; BMF-Schreiben 15.10.2024/2025/2026.
 * Unsure answers take the stricter branch; on hinge facts (customer type, tax exemption) they yield a
 * "klaerung" result instead of a guessed verdict, so the check never under-warns nor fakes certainty.
 */
export type Choice = "ja" | "nein" | "unklar";
export type Ziel = "empfangen" | "ausstellen";
export type Recipient = "privat" | "unternehmen" | "oeffentlich" | "ausland" | "unklar";

export interface Answers {
  ziel?: Ziel;
  unternehmer?: Choice;
  empfaenger?: Recipient;
  kleinunternehmer?: Choice;
  steuerfrei?: Choice;
  kleinbetrag?: Choice;
  edi?: Choice;
  umsatzBis800k?: Choice;
}
export type QuestionId = keyof Answers;

export interface Question {
  id: QuestionId;
  title: string;
  hint?: string;
  options: Array<{ value: string; label: string; description?: string }>;
}

const UNSICHER = { value: "unklar", label: "Weiß ich nicht genau" } as const;

export const QUESTIONS: Record<QuestionId, Question> = {
  ziel: {
    id: "ziel",
    title: "Was möchten Sie wissen?",
    options: [
      { value: "empfangen", label: "Muss ich E-Rechnungen empfangen können?", description: "Rechnungen, die Sie von Lieferanten oder Dienstleistern bekommen." },
      { value: "ausstellen", label: "Muss ich selbst E-Rechnungen schreiben?", description: "Rechnungen, die Sie an Ihre Kunden schicken." },
    ],
  },
  unternehmer: {
    id: "unternehmer",
    title: "Sind Sie selbstständig oder führen Sie ein Unternehmen?",
    hint: "Dazu zählen auch Freiberufler, Nebenberufliche, Vermieter und Kleinunternehmer.",
    options: [
      { value: "ja", label: "Ja, ich bin selbstständig oder habe eine Firma" },
      { value: "nein", label: "Nein, ich bin Privatperson" },
      UNSICHER,
    ],
  },
  empfaenger: {
    id: "empfaenger",
    title: "An wen geht die Rechnung?",
    hint: "Schreiben Sie an verschiedene Kunden? Prüfen Sie jeden Fall einzeln.",
    options: [
      { value: "unternehmen", label: "An ein Unternehmen in Deutschland", description: "Auch Selbstständige, Vereine mit Geschäftsbetrieb oder Vermieter." },
      { value: "privat", label: "An eine Privatperson" },
      { value: "oeffentlich", label: "An eine Behörde oder öffentliche Stelle", description: "Bund, Land, Kommune oder öffentliches Unternehmen." },
      { value: "ausland", label: "An einen Kunden im Ausland" },
      UNSICHER,
    ],
  },
  kleinunternehmer: {
    id: "kleinunternehmer",
    title: "Nutzen Sie die Kleinunternehmerregelung (§ 19 UStG)?",
    hint: "Dann weisen Sie auf Ihren Rechnungen keine Umsatzsteuer aus.",
    options: [
      { value: "ja", label: "Ja, ich bin Kleinunternehmer" },
      { value: "nein", label: "Nein, ich weise Umsatzsteuer aus" },
      UNSICHER,
    ],
  },
  steuerfrei: {
    id: "steuerfrei",
    title: "Ist Ihre Leistung von der Umsatzsteuer befreit?",
    hint: "Gemeint sind Befreiungen nach § 4 Nr. 8 bis 29 UStG – zum Beispiel Heilbehandlungen, Wohnraumvermietung, Versicherungs- und viele Bankleistungen oder bestimmter Unterricht.",
    options: [
      { value: "ja", label: "Ja, die Leistung ist steuerfrei" },
      { value: "nein", label: "Nein, sie ist steuerpflichtig" },
      UNSICHER,
    ],
  },
  kleinbetrag: {
    id: "kleinbetrag",
    title: "Beträgt die Rechnung höchstens 250 € brutto?",
    hint: "Gemeint ist der Gesamtbetrag dieser einen Rechnung inklusive Umsatzsteuer.",
    options: [
      { value: "ja", label: "Ja, höchstens 250 € brutto" },
      { value: "nein", label: "Nein, mehr als 250 € brutto" },
      UNSICHER,
    ],
  },
  edi: {
    id: "edi",
    title: "Tauschen Sie Rechnungen mit diesem Kunden über ein EDI-Verfahren aus?",
    hint: "EDI ist ein direkter, vereinbarter Datenaustausch zwischen Firmen-Systemen (z. B. im Handel). Eine Rechnung per E-Mail ist kein EDI.",
    options: [
      { value: "ja", label: "Ja, über ein vereinbartes EDI-Verfahren" },
      { value: "nein", label: "Nein" },
      UNSICHER,
    ],
  },
  umsatzBis800k: {
    id: "umsatzBis800k",
    title: "Lag Ihr Gesamtumsatz im Vorjahr bei höchstens 800.000 €?",
    hint: "Maßgeblich ist der Gesamtumsatz des Kalenderjahres vor der Leistung: für Leistungen im Jahr 2027 der Umsatz 2026, für Leistungen 2026 der Umsatz 2025.",
    options: [
      { value: "ja", label: "Ja, höchstens 800.000 €" },
      { value: "nein", label: "Nein, mehr als 800.000 €" },
      UNSICHER,
    ],
  },
};

/** The next unanswered question for the given answers, or null when a result can be shown. */
export function nextQuestion(a: Answers): QuestionId | null {
  if (!a.ziel) return "ziel";
  if (a.ziel === "empfangen") return a.unternehmer ? null : "unternehmer";
  if (!a.empfaenger) return "empfaenger";
  if (a.empfaenger !== "unternehmen") return null;
  if (!a.kleinunternehmer) return "kleinunternehmer";
  if (a.kleinunternehmer !== "nein") return null;
  if (!a.steuerfrei) return "steuerfrei";
  if (a.steuerfrei !== "nein") return null;
  if (!a.kleinbetrag) return "kleinbetrag";
  if (a.kleinbetrag !== "nein") return null;
  if (!a.edi) return "edi";
  if (a.edi === "ja") return null;
  if (!a.umsatzBis800k) return "umsatzBis800k";
  return null;
}

/** Upper bound of questions on the chosen path (for the progress bar). */
export function maxSteps(a: Answers): number {
  return a.ziel === "empfangen" ? 2 : 7;
}

export type Tone = "pflicht" | "frei" | "hinweis";
export type Cta = { label: string; to: "/de/pruefen" | "/de/erstellen" | "/de/pflichtangaben" };
export interface Block { tone: Tone; badge: string; title: string; text: string; legal?: string; cta?: Cta }

export type AusstellungKind =
  | "pflicht"
  | "frei_privat"
  | "frei_kleinunternehmer"
  | "frei_steuerfrei"
  | "frei_kleinbetrag"
  | "oeffentlich"
  | "ausland"
  | "klaerung";

export interface Frist {
  /** Last day on which paper/other invoices remain allowed (ISO date). */
  deadline: "2026-12-31" | "2027-12-31";
  edi?: boolean;
  expired: boolean;
  /** Whole days from today until the deadline (0 = last day). */
  daysLeft: number;
  title: string;
  text: string;
}

export interface PflichtResult {
  empfang: Block;
  ausstellung?: Block & { kind: AusstellungKind };
  frist?: Frist;
  notes: string[];
}

export const LEGAL_DISCLAIMER =
  "Unverbindliche Orientierung mit Rechtsstand November 2026 für in Deutschland ansässige Unternehmen, angelehnt an Gesetz und BMF-FAQ. Sie ersetzt keine Steuer- oder Rechtsberatung im Einzelfall.";

const CTA_PRUEFEN: Cta = { label: "E-Rechnung öffnen & prüfen", to: "/de/pruefen" };
const CTA_ERSTELLEN: Cta = { label: "E-Rechnung erstellen", to: "/de/erstellen" };

const EMPFANG_PFLICHT: Block = {
  tone: "pflicht",
  badge: "Pflicht seit 1.1.2025",
  title: "Sie müssen E-Rechnungen empfangen können",
  text: "Das gilt für alle Unternehmen in Deutschland – auch für Kleinunternehmer, Freiberufler und Vermieter. Ihre Zustimmung braucht der Absender nicht. Ein E-Mail-Postfach reicht aus; zum Lesen und Prüfen genügt Rechnik im Browser. Bewahren Sie die Originaldatei auf.",
  legal: "§ 14 Abs. 1 und 2, § 27 Abs. 38 UStG; BMF-FAQ zur E-Rechnung",
  cta: CTA_PRUEFEN,
};

function dayNumber(isoOrDate: string | Date): number {
  if (typeof isoOrDate === "string") {
    const [y = 0, m = 1, d = 1] = isoOrDate.split("-").map(Number);
    return Date.UTC(y, m - 1, d) / 86_400_000;
  }
  return Date.UTC(isoOrDate.getFullYear(), isoOrDate.getMonth(), isoOrDate.getDate()) / 86_400_000;
}

export function evaluateFrist(umsatzBis800k: Choice | undefined, today: Date, edi = false): Frist {
  if (edi) {
    const daysLeft = dayNumber("2027-12-31") - dayNumber(today);
    const expired = daysLeft < 0;
    return {
      deadline: "2027-12-31", edi: true, expired, daysLeft,
      title: expired ? "EDI-Übergangsfrist am 31.12.2027 abgelaufen" : "Übergangsfrist für EDI bis 31.12.2027",
      text: expired
        ? "Für Leistungen ab 1.1.2028 ist die E-Rechnung im Format nach EN 16931 Pflicht – auch im EDI-Austausch."
        : "Rechnungen im vereinbarten EDI-Verfahren bleiben mit Zustimmung des Kunden bis 31.12.2027 zulässig – unabhängig von Ihrem Umsatz. Für Leistungen ab 1.1.2028 muss das Format der EN 16931 entsprechen (z. B. XRechnung oder ZUGFeRD).",
    };
  }
  const extended = umsatzBis800k === "ja";
  const deadline = extended ? "2027-12-31" : "2026-12-31";
  const daysLeft = dayNumber(deadline) - dayNumber(today);
  const expired = daysLeft < 0;
  const end = extended ? "31.12.2027" : "31.12.2026";
  const start = extended ? "1.1.2028" : "1.1.2027";
  if (expired) {
    return {
      deadline, expired, daysLeft,
      title: `Übergangsfrist am ${end} abgelaufen`,
      text: `Für Leistungen ab ${start} ist die E-Rechnung Pflicht.${extended ? "" : " Ausnahme: Rechnungen im EDI-Verfahren bleiben mit Zustimmung des Kunden bis 31.12.2027 zulässig."}`,
    };
  }
  return {
    deadline, expired, daysLeft,
    title: `Übergangsfrist bis ${end}`,
    text: extended
      ? `Bei höchstens 800.000 € Vorjahresumsatz dürfen Sie bis ${end} grundsätzlich auch Papier- oder sonstige Rechnungen verwenden – ein einfaches PDF nur mit Zustimmung des Kunden. Für Leistungen ab ${start} brauchen Sie eine E-Rechnung.`
      : `Bis ${end} dürfen Sie grundsätzlich auch Papier- oder sonstige Rechnungen verwenden – ein einfaches PDF nur mit Zustimmung des Kunden. Für Leistungen ab ${start} brauchen Sie eine E-Rechnung. Rechnungen im EDI-Verfahren bleiben mit Zustimmung des Kunden bis 31.12.2027 zulässig.`,
  };
}

function evaluateAusstellung(a: Answers): Block & { kind: AusstellungKind } {
  if (a.empfaenger === "privat") {
    return { kind: "frei_privat", tone: "frei", badge: "Keine gesetzliche E-Rechnungspflicht", title: "Für Privatkunden ist keine E-Rechnung vorgeschrieben", text: "Die E-Rechnungspflicht gilt nur zwischen Unternehmen. Ob Sie überhaupt eine Rechnung ausstellen müssen, richtet sich nach den allgemeinen Regeln (z. B. bei Leistungen im Zusammenhang mit einem Grundstück). Papier oder PDF bleiben erlaubt; eine E-Rechnung dürfen Sie Privatkunden nur schicken, wenn diese zustimmen.", legal: "§ 14 Abs. 1 und 2 UStG" };
  }
  if (a.empfaenger === "ausland") {
    return { kind: "ausland", tone: "hinweis", badge: "Grenzüberschreitend: weitere Prüfung erforderlich", title: "Kunden im Ausland: andere Regeln", text: "Die deutsche E-Rechnungspflicht setzt voraus, dass Sie und Ihr Kunde in Deutschland ansässig sind (Sitz, Geschäftsleitung oder beteiligte Betriebsstätte). Hat Ihr Kunde eine solche Niederlassung in Deutschland, kann die Pflicht trotzdem gelten. Im Land Ihres Kunden können eigene Vorgaben gelten, etwa Peppol oder nationale Meldesysteme. Entscheidend ist zudem, ob der Ort der Leistung in Deutschland liegt. Klären Sie das Format mit Ihrem Kunden.", legal: "§ 14 Abs. 2 UStG", cta: { label: "Peppol-Rechnung erstellen", to: "/de/erstellen" } };
  }
  if (a.empfaenger === "oeffentlich") {
    return { kind: "oeffentlich", tone: "hinweis", badge: "Öffentlicher Auftraggeber: separate Anforderungen möglich", title: "Öffentliche Auftraggeber verlangen meist eine XRechnung", text: "Handelt die Stelle nicht als Unternehmer, gilt die umsatzsteuerliche E-Rechnungspflicht nicht direkt. Die Vorgabe ergibt sich dann aus dem öffentlichen Auftragsrecht: Bund, Länder und viele Kommunen verlangen nach ihren E-Rechnungsverordnungen eine XRechnung, meist mit Leitweg-ID. Das gilt unabhängig von den Übergangsfristen des Umsatzsteuergesetzes. Einzelheiten und Ausnahmen regelt die jeweilige Verordnung – fragen Sie im Zweifel beim Auftraggeber nach.", legal: "E-Rechnungsverordnungen von Bund und Ländern", cta: { label: "XRechnung mit Leitweg-ID erstellen", to: "/de/erstellen" } };
  }
  if (a.empfaenger === "unklar") {
    return { kind: "klaerung", tone: "hinweis", badge: "Nicht eindeutig bestimmbar", title: "Klären Sie zuerst, wer Ihr Kunde ist", text: "Ob Sie eine E-Rechnung brauchen, hängt vor allem davon ab, ob Ihr Kunde ein Unternehmen in Deutschland, eine Privatperson, eine öffentliche Stelle oder im Ausland ansässig ist. Fragen Sie nach (z. B. Umsatzsteuer-ID oder Firmenname) und starten Sie den Check dann erneut.", legal: "§ 14 Abs. 2 UStG" };
  }
  if (a.kleinunternehmer === "ja") {
    return { kind: "frei_kleinunternehmer", tone: "frei", badge: "Grundsätzlich von der Ausstellung ausgenommen", title: "Als Kleinunternehmer müssen Sie grundsätzlich keine E-Rechnung schreiben", text: "Sie sind von der Pflicht zur E-Rechnung ausgenommen; eine Rechnung schreiben müssen Sie aber weiterhin, wo das Gesetz es verlangt – als Papier oder PDF. E-Rechnungen empfangen können müssen Sie trotzdem. Freiwillig dürfen Sie trotzdem E-Rechnungen schreiben. Überschreiten Sie die Umsatzgrenzen oder verzichten Sie auf die Regelung, gilt ab dann die normale Pflicht.", legal: "§ 19 UStG, § 34a UStDV", cta: { label: "Freiwillig E-Rechnung erstellen", to: "/de/erstellen" } };
  }
  if (a.kleinunternehmer === "unklar") {
    return { kind: "klaerung", tone: "hinweis", badge: "Nicht eindeutig bestimmbar", title: "Klären Sie, ob Sie Kleinunternehmer sind", text: "Wir können Ihre Situation anhand dieser Angabe nicht sicher einordnen. Kleinunternehmer müssen grundsätzlich keine E-Rechnung schreiben, alle anderen meist schon. Ein Blick in Ihre bisherigen Rechnungen (Umsatzsteuer ausgewiesen?), Ihren Steuerbescheid oder eine Frage an Ihre Steuerberatung klärt das.", legal: "§ 19 UStG" };
  }
  if (a.steuerfrei === "ja") {
    return { kind: "frei_steuerfrei", tone: "frei", badge: "Keine E-Rechnungspflicht aus dieser Angabe", title: "Für steuerfreie Leistungen ist keine E-Rechnung vorgeschrieben", text: "Für Leistungen, die nach § 4 Nr. 8 bis 29 UStG steuerfrei sind, besteht keine Pflicht zur Rechnungsausstellung – und damit auch keine E-Rechnungspflicht. Haben Sie auf die Steuerbefreiung verzichtet (§ 9 UStG), gilt der normale Fall.", legal: "§ 14 Abs. 2, § 4 Nr. 8–29 UStG" };
  }
  if (a.steuerfrei === "unklar") {
    return { kind: "klaerung", tone: "hinweis", badge: "Nicht eindeutig bestimmbar", title: "Klären Sie, ob Ihre Leistung steuerfrei ist", text: "Ist die Leistung nach § 4 Nr. 8 bis 29 UStG steuerfrei, brauchen Sie keine E-Rechnung. Ist sie steuerpflichtig und geht an ein Unternehmen über 250 € brutto, ist die E-Rechnung grundsätzlich vorgeschrieben. Ihre Steuerberatung oder Ihr Finanzamt kann das klären.", legal: "§ 4 Nr. 8–29, § 14 Abs. 2 UStG" };
  }
  if (a.kleinbetrag === "ja") {
    return { kind: "frei_kleinbetrag", tone: "frei", badge: "Sonstige Rechnung grundsätzlich möglich (§ 33 UStDV)", title: "Rechnungen bis 250 € brutto dürfen Papier oder PDF bleiben", text: "Für Kleinbetragsrechnungen bis 250 € inklusive Umsatzsteuer ist keine E-Rechnung vorgeschrieben. Die Grenze gilt pro Rechnung; für Rechnungen über 250 € gilt die normale Pflicht.", legal: "§ 33 UStDV" };
  }
  if (a.kleinbetrag === "unklar") {
    return { kind: "klaerung", tone: "hinweis", badge: "Nicht eindeutig bestimmbar", title: "Prüfen Sie den Rechnungsbetrag", text: "Wir können Ihre Situation anhand dieser Angabe nicht sicher einordnen. Bis 250 € inklusive Umsatzsteuer ist eine sonstige Rechnung (Papier oder PDF) grundsätzlich möglich; darüber ist die E-Rechnung grundsätzlich vorgeschrieben.", legal: "§ 33 UStDV" };
  }
  return { kind: "pflicht", tone: "pflicht", badge: "E-Rechnung grundsätzlich Pflicht", title: "Für diese Rechnungen brauchen Sie eine E-Rechnung", text: "Voraussetzung ist, dass für die Leistung überhaupt eine Rechnung vorgeschrieben ist – bei Leistungen an andere Unternehmen ist das der Regelfall. Bei steuerpflichtigen Leistungen an Unternehmen in Deutschland über 250 € brutto ist die E-Rechnung (zum Beispiel XRechnung oder ZUGFeRD) vorgeschrieben – mit Übergangsfrist. Maßgeblich ist der Zeitpunkt der Leistung. Freiwillig dürfen Sie schon jetzt umstellen; Ihr Kunde muss E-Rechnungen annehmen.", legal: "§ 14 Abs. 1 und 2, § 27 Abs. 38 UStG", cta: CTA_ERSTELLEN };
}

function strictNotes(a: Answers): string[] {
  const notes: string[] = [];
  if (a.edi === "unklar") notes.push("EDI unklar: Die Übergangsfrist für EDI bis 31.12.2027 ist hier nicht berücksichtigt. Fragen Sie Ihren Kunden, ob ein vereinbartes EDI-Verfahren besteht.");
  if (a.umsatzBis800k === "unklar") notes.push("Umsatz unklar: Wir können die Frist nicht sicher bestimmen. Gezeigt ist der frühere Termin 31.12.2026; die Frist bis 31.12.2027 gilt nur, wenn Ihr Vorjahresumsatz höchstens 800.000 € betrug.");
  if (a.umsatzBis800k === "ja") notes.push("Liegt Ihr tatsächlicher Vorjahresumsatz am Ende doch über 800.000 €, endet die Übergangsfrist bereits am 31.12.2026.");
  return notes;
}

export function evaluate(a: Answers, today: Date): PflichtResult {
  const notes = strictNotes(a);
  if (a.ziel === "empfangen") {
    if (a.unternehmer === "nein") {
      return { notes, empfang: { tone: "frei", badge: "Keine Empfangspflicht", title: "Als Privatperson müssen Sie keine E-Rechnungen empfangen", text: "Unternehmen dürfen Ihnen eine E-Rechnung nur schicken, wenn Sie zustimmen. Papier oder PDF bleiben für Sie der Normalfall.", legal: "§ 14 Abs. 1 UStG" } };
    }
    if (a.unternehmer === "unklar") {
      return { notes, empfang: { tone: "hinweis", badge: "Unklar: Status klären", title: "Klären Sie, ob Sie Unternehmer sind", text: "Wir können Ihre Situation anhand dieser Angabe nicht sicher einordnen. Wer selbstständig und auf Dauer Einnahmen erzielt, ist Unternehmer im Sinne des Umsatzsteuerrechts – auch nebenberuflich, als Vermieter oder als Kleinunternehmer. Dann gilt die Empfangspflicht seit 1.1.2025. Ein E-Mail-Postfach reicht aus.", legal: "§ 2, § 14 Abs. 1 UStG", cta: CTA_PRUEFEN } };
    }
    return { notes, empfang: EMPFANG_PFLICHT };
  }
  const ausstellung = evaluateAusstellung(a);
  return {
    notes,
    empfang: EMPFANG_PFLICHT,
    ausstellung,
    ...(ausstellung.kind === "pflicht" ? { frist: evaluateFrist(a.umsatzBis800k, today, a.edi === "ja") } : {}),
  };
}
