/** XML 1.0 text is validated, never silently stripped: PDF and XML must keep the same content. */
export function escapeXmlText(value: string): string {
  for (const character of value) {
    const code = character.codePointAt(0);
    if (code === undefined || !(code === 9 || code === 10 || code === 13 ||
      (code >= 0x20 && code <= 0xd7ff) || (code >= 0xe000 && code <= 0xfffd) ||
      (code >= 0x10000 && code <= 0x10ffff))) {
      throw new RangeError("Ein Textfeld enthält ein unzulässiges XML-Zeichen. Bitte prüfen Sie eingefügte Texte.");
    }
  }
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;",
  })[character] ?? character);
}