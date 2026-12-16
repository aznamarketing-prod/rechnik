import re
"""Browser gate for saved profiles, credit notes, mixed VAT and intra-community supply."""
import asyncio
import json
from pathlib import Path
from playwright.async_api import async_playwright, expect

ROOT = Path("/tmp/browser/advanced-generator")
ROOT.mkdir(parents=True, exist_ok=True)


async def fill_parties(page, seller_only=False):
    seller = page.get_by_role("group", name="Verkäufer / Rechnungssteller")
    await seller.get_by_label("Name / Firma").fill("CANARY_ADV_SUPPLIER")
    await seller.get_by_label("Straße und Hausnummer").fill("Musterweg 12")
    await seller.get_by_label("Postleitzahl").fill("60435")
    await seller.get_by_label("Ort").fill("Frankfurt am Main")
    await seller.get_by_label("Elektronische Adresse (E-Mail)").fill("rechnung@example.com")
    await seller.get_by_label("Telefonnummer (BT-42)").fill("+49 69 123456")
    await seller.get_by_label("USt-IdNr. (falls vorhanden)").fill("DE123456789")
    if seller_only:
        return
    buyer = page.get_by_role("group", name="Käufer / Rechnungsempfänger")
    await buyer.get_by_label("Name / Firma").fill("CANARY_ADV_BUYER")
    await buyer.get_by_label("Straße und Hausnummer").fill("Hauptstraße 4")
    await buyer.get_by_label("Postleitzahl").fill("60311")
    await buyer.get_by_label("Ort").fill("Frankfurt am Main")
    await buyer.get_by_label("Elektronische Adresse (E-Mail)").fill("eingang@example.org")


async def validate_and_download(page, button_name, download_name, output_name):
    await page.get_by_role("button", name=button_name).click()
    download_button = page.get_by_role("button", name=download_name)
    await expect(download_button).to_be_enabled(timeout=45000)
    async with page.expect_download(timeout=10000) as info:
        await download_button.click()
    output = ROOT / output_name
    await (await info.value).save_as(str(output))
    return output.read_text()


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 1280, "height": 1800}, accept_downloads=True)
        page = await context.new_page()
        errors = []
        leaks = []
        page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
        page.on("pageerror", lambda error: errors.append(str(error)))
        def inspect_request(request):
            if "CANARY_ADV" in (request.url + (request.post_data or "")):
                leaks.append(request.url)
        page.on("request", inspect_request)
        summary = {"profiles": False, "credit_note": False, "mixed_vat": False, "intra_community": False, "delete": False, "mobile": False, "networkLeaks": leaks, "browser": browser.version}
        try:
            await page.goto("http://localhost:8080/de/erstellen", wait_until="networkidle")
            await page.get_by_role("radio", name=re.compile("Experte")).click()
            assert await page.evaluate("localStorage.getItem('erechnungwerk.profiles')") is None
            await fill_parties(page, seller_only=True)
            await page.get_by_role("switch").click()
            await page.get_by_role("button", name="Meine Firmendaten speichern").click()
            assert "CANARY_ADV_SUPPLIER" in await page.evaluate("localStorage.getItem('erechnungwerk.profiles')")

            await page.reload(wait_until="networkidle")
            await page.locator('input[name="format"][value="xrechnung"]').check()
            await page.get_by_role("switch").click()
            await page.get_by_role("button", name="Firmendaten laden").click()
            seller = page.get_by_role("group", name="Verkäufer / Rechnungssteller")
            assert await seller.get_by_label("Name / Firma").input_value() == "CANARY_ADV_SUPPLIER"
            summary["profiles"] = True

            await page.locator('input[name="document-type"][value="381"]').check()
            await page.get_by_label("Nummer der Rechnungskorrektur (BT-1)").fill("CANARY_ADV_RK_42")
            await page.get_by_label("Käuferreferenz / Leitweg-ID (BT-10)").fill("CANARY_ADV_BUYER_REF")
            await page.get_by_label("Ausstellungsdatum (BT-2)").fill("2026-11-23")
            await page.get_by_label("Ursprüngliche Rechnungsnummer (BT-25)").fill("CANARY_ADV_RE_41")
            await page.get_by_label("Ursprüngliches Rechnungsdatum").fill("2026-11-01")
            await fill_parties(page)
            await page.get_by_role("button", name="Weiter").click()
            await page.get_by_label("Bezeichnung der Leistung / Ware (BT-153)").fill("CANARY_ADV_WORK")
            await page.get_by_label("Nettopreis je Einheit (BT-146)").fill("100")
            await page.get_by_role("button", name="Position hinzufügen").click()
            await page.get_by_label("Bezeichnung der Leistung / Ware (BT-153)").nth(1).fill("CANARY_ADV_REDUCED")
            await page.get_by_label("Nettopreis je Einheit (BT-146)").nth(1).fill("50")
            await page.get_by_role("button", name="Weiter").click()
            await page.get_by_label("Position 2: CANARY_ADV_REDUCED").select_option("7")
            await page.screenshot(path=str(ROOT / "1-mixed-credit-note.png"))
            await page.get_by_role("button", name="Weiter").click()
            await page.get_by_label("IBAN (BT-84)").fill("DE89 3704 0044 0532 0130 00")
            await page.get_by_role("button", name="Weiter").click()
            credit_xml = await validate_and_download(page, "Rechnungskorrektur jetzt prüfen", "Geprüfte Rechnungskorrektur als XML herunterladen", "credit-note.xml")
            summary["credit_note"] = "<cbc:CreditNoteTypeCode>381</cbc:CreditNoteTypeCode>" in credit_xml and "<cbc:ID>CANARY_ADV_RE_41</cbc:ID>" in credit_xml
            summary["mixed_vat"] = '<cbc:TaxAmount currencyID="EUR">22.50</cbc:TaxAmount>' in credit_xml and credit_xml.count("<cac:TaxSubtotal>") == 2
            await page.screenshot(path=str(ROOT / "2-credit-note-validated.png"))

            await page.locator('ol[aria-label="Assistentenschritte"] button').nth(0).click()
            await page.locator('input[name="document-type"][value="380"]').check()
            await page.get_by_label("Rechnungsnummer (BT-1)").fill("CANARY_ADV_IC_43")
            await page.get_by_label("Fälligkeitsdatum (BT-9)").fill("2026-12-07")
            buyer = page.get_by_role("group", name="Käufer / Rechnungsempfänger")
            await buyer.get_by_label("USt-IdNr. des Käufers (BT-48)").fill("FR12345678901")
            await buyer.get_by_label("Käuferland").select_option("FR")
            await page.locator('ol[aria-label="Assistentenschritte"] button').nth(2).click()
            await page.locator('input[name="tax-mode"][value="intraCommunity"]').check()
            await page.get_by_label("Tatsächliches Lieferdatum (BT-72)").fill("2026-11-20")
            await page.locator('ol[aria-label="Assistentenschritte"] button').nth(4).click()
            ic_xml = await validate_and_download(page, "Aktuelle XML erneut prüfen", "Geprüfte XRechnung als XML herunterladen", "intra-community.xml")
            summary["intra_community"] = "<cbc:ID>K</cbc:ID>" in ic_xml and "VATEX-EU-IC" in ic_xml and "<cbc:ActualDeliveryDate>2026-11-20</cbc:ActualDeliveryDate>" in ic_xml and "<cbc:IdentificationCode>FR</cbc:IdentificationCode>" in ic_xml

            await page.set_viewport_size({"width": 392, "height": 715})
            await page.screenshot(path=str(ROOT / "3-intra-community-mobile.png"))
            summary["mobile"] = await page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            await page.locator('ol[aria-label="Assistentenschritte"] button').nth(0).click()
            await page.get_by_role("switch").click()
            await page.get_by_role("button", name="Alle gespeicherten Vorlagen löschen").click()
            await page.get_by_role("button", name="Endgültig löschen").click()
            summary["delete"] = await page.evaluate("localStorage.getItem('erechnungwerk.profiles')") is None
        except Exception as error:
            summary["error"] = f"{type(error).__name__}: {str(error)[:800]}"
            await page.screenshot(path=str(ROOT / "failure.png"))
        finally:
            summary["consoleErrors"] = errors[-10:]
            (ROOT / "summary.json").write_text(json.dumps(summary, indent=2))
            print(json.dumps(summary, indent=2))
            await browser.close()
            required = ["profiles", "credit_note", "mixed_vat", "intra_community", "delete", "mobile"]
            if any(not summary.get(key) for key in required) or summary["consoleErrors"] or leaks:
                raise SystemExit(1)


asyncio.run(main())
