"""Opt-in journal end-to-end gate. Run with: python3 tests/e2e/journal_flow.py"""
import asyncio
import base64
import re
import json
from pathlib import Path
import zipfile
from playwright.async_api import async_playwright, expect

ROOT = Path("/tmp/browser/journal-check")
ROOT.mkdir(parents=True, exist_ok=True)

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 1280, "height": 1800}, accept_downloads=True)
        page = await context.new_page()
        errors = []
        page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
        page.on("pageerror", lambda error: errors.append(str(error)))
        summary = {"guide": False, "official": False, "downloadName": False, "journalSaved": False, "reload": False, "zip": False, "backup": False, "restore": False, "mobile": False}
        try:
            await page.goto("http://localhost:8080/de/journal", wait_until="networkidle")
            await page.get_by_role("heading", name="So einfach geht’s").wait_for()
            summary["guide"] = await page.get_by_text("3. Monat herunterladen", exact=True).is_visible()
            await page.screenshot(path=str(ROOT / "1-journal-guide.png"))
            await page.get_by_role("switch", name="Rechnungen auf diesem Gerät sammeln").check()

            await page.goto("http://localhost:8080/de/erstellen", wait_until="networkidle")
            await page.get_by_role("radio", name="Experte Peppol, Reverse Charge, EU, BT-Codes").click()
            await page.get_by_role("radio", name=re.compile("^XRechnung")).check()
            await page.get_by_label("Rechnungsnummer (BT-1)").fill("CANARY-RE-2026-42")
            await page.get_by_label("Käuferreferenz / Leitweg-ID (BT-10)").fill("CANARY-LEITWEG-42")
            await page.get_by_label("Rechnungsdatum (BT-2)").fill("2026-11-23")
            await page.get_by_label("Fälligkeitsdatum (BT-9)").fill("2026-12-07")
            seller = page.get_by_role("group", name="Verkäufer / Rechnungssteller")
            await seller.get_by_label("Name / Firma").fill("CANARY_SUPPLIER_GMBH")
            await seller.get_by_label("Straße und Hausnummer").fill("Musterweg 12")
            await seller.get_by_label("Postleitzahl").fill("60435")
            await seller.get_by_label("Ort").fill("Frankfurt am Main")
            await seller.get_by_label("Elektronische Adresse (E-Mail)").fill("rechnung@example.com")
            await seller.get_by_label("Telefonnummer (BT-42)").fill("+49 69 123456")
            await seller.get_by_label("USt-IdNr. (falls vorhanden)").fill("DE123456789")
            buyer = page.get_by_role("group", name="Käufer / Rechnungsempfänger")
            await buyer.get_by_label("Name / Firma").fill("CANARY_BUYER_GMBH")
            await buyer.get_by_label("Straße und Hausnummer").fill("Hauptstraße 4")
            await buyer.get_by_label("Postleitzahl").fill("60311")
            await buyer.get_by_label("Ort").fill("Frankfurt am Main")
            await buyer.get_by_label("Elektronische Adresse (E-Mail)").fill("eingang@example.org")
            await page.get_by_role("button", name="Weiter").click()
            await page.get_by_label("Bezeichnung der Leistung / Ware (BT-153)").fill("CANARY_SERVICE")
            await page.get_by_label("Nettopreis je Einheit (BT-146)").fill("100")
            await page.get_by_role("button", name="Weiter").click()
            await page.get_by_role("button", name="Weiter").click()
            await page.get_by_label("IBAN (BT-84)").fill("DE89 3704 0044 0532 0130 00")
            await page.get_by_role("button", name="Weiter").click()
            await page.get_by_role("button", name="Rechnung jetzt prüfen").click()
            await expect(page.get_by_role("button", name="Geprüfte XRechnung als XML herunterladen")).to_be_enabled(timeout=45000)
            summary["official"] = True

            expected_name = "2026-11_CANARY-RE-2026-42_CANARY_BUYER_GMBH_XRechnung.xml"
            async with page.expect_download(timeout=10000) as download_info:
                await page.get_by_role("button", name="Geprüfte XRechnung als XML herunterladen").click()
            invoice_download = await download_info.value
            summary["downloadName"] = invoice_download.suggested_filename == expected_name
            invoice_path = ROOT / expected_name
            await invoice_download.save_as(str(invoice_path))
            await page.get_by_text("Im lokalen Monatsjournal (2026-11) erfasst.").wait_for()
            summary["journalSaved"] = True

            await page.goto("http://localhost:8080/de/journal", wait_until="networkidle")
            await page.get_by_text("November 2026", exact=True).wait_for()
            await page.reload(wait_until="networkidle")
            await page.get_by_text("November 2026", exact=True).wait_for()
            summary["reload"] = True
            await page.screenshot(path=str(ROOT / "2-journal-month.png"))
            await page.get_by_text("November 2026", exact=True).click()

            async with page.expect_download(timeout=15000) as zip_info:
                await page.get_by_role("button", name="Belegpaket (ZIP) herunterladen").click()
            zip_download = await zip_info.value
            zip_path = ROOT / "belegpaket.zip"
            await zip_download.save_as(str(zip_path))
            with zipfile.ZipFile(zip_path) as archive:
                names = archive.namelist()
                csv = archive.read("Rechnungsjournal_2026-11.csv").decode("utf-8-sig")
                summary["zip"] = (
                    f"Belege/{expected_name}" in names
                    and archive.read(f"Belege/{expected_name}") == invoice_path.read_bytes()
                    and '"100,00"' in csv and '"19,00"' in csv and "LIESMICH_Steuerberater.txt" in names
                )

            async with page.expect_download(timeout=10000) as backup_info:
                await page.get_by_role("button", name="Sicherheitskopie herunterladen").click()
            backup_download = await backup_info.value
            backup_path = ROOT / "journal-backup.json"
            await backup_download.save_as(str(backup_path))
            backup = json.loads(backup_path.read_text())
            summary["backup"] = base64.b64decode(backup["entries"][0]["fileBase64"]) == invoice_path.read_bytes()

            page.once("dialog", lambda dialog: asyncio.create_task(dialog.accept()))
            await page.get_by_role("button", name="Alle lokalen Rechnungen löschen").click()
            await page.get_by_text("Noch keine Einträge.").wait_for()
            await page.locator('input[aria-label="Sicherheitskopie auswählen"]').set_input_files(str(backup_path))
            await page.get_by_text("1 Einträge aus der Sicherheitskopie eingelesen.").wait_for()
            await page.get_by_text("November 2026", exact=True).wait_for()
            summary["restore"] = True

            await page.set_viewport_size({"width": 392, "height": 715})
            await page.screenshot(path=str(ROOT / "3-journal-mobile.png"))
            summary["mobile"] = await page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        except Exception as error:
            summary["error"] = f"{type(error).__name__}: {str(error)[:900]}"
            await page.screenshot(path=str(ROOT / "journal-failure.png"))
        finally:
            summary["consoleErrors"] = errors[-10:]
            (ROOT / "journal-summary.json").write_text(json.dumps(summary, indent=2))
            print(json.dumps(summary, indent=2))
            await browser.close()
            if any(not summary.get(key) for key in ["guide", "official", "downloadName", "journalSaved", "reload", "zip", "backup", "restore", "mobile"]) or summary["consoleErrors"]:
                raise SystemExit(1)

asyncio.run(main())
