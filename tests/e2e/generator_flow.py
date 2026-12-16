import re
"""Generator end-to-end gate. Run with: python3 tests/e2e/generator_flow.py"""
import asyncio
import json
from pathlib import Path
from playwright.async_api import async_playwright, expect

ROOT = Path("/tmp/browser/release-check")
ROOT.mkdir(parents=True, exist_ok=True)

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 1280, "height": 1800}, accept_downloads=True)
        page = await context.new_page()
        errors = []
        page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
        page.on("pageerror", lambda error: errors.append(str(error)))
        summary = {"form": False, "official": False, "download": False, "relock": False, "mobile": False, "browser": browser.version, "target": "localhost development preview", "viewports": ["1280x1800", "392x715"]}
        try:
            await page.goto("http://localhost:8080/de/erstellen", wait_until="networkidle")
            await page.get_by_role("radio", name=re.compile("Experte")).click()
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
            summary["form"] = True
            await page.screenshot(path=str(ROOT / "4-generator-form.png"))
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
            await page.screenshot(path=str(ROOT / "5-generator-validated.png"))
            async with page.expect_download(timeout=10000) as info:
                await page.get_by_role("button", name="Geprüfte XRechnung als XML herunterladen").click()
            download = await info.value
            output = ROOT / "generated-xrechnung.xml"
            await download.save_as(str(output))
            summary["download"] = "CANARY_SUPPLIER_GMBH" in output.read_text() and '<cbc:TaxAmount currencyID="EUR">19.00</cbc:TaxAmount>' in output.read_text()
            await page.locator('ol[aria-label="Assistentenschritte"] button').nth(0).click()
            await page.get_by_label("Rechnungsnummer (BT-1)").fill("CANARY-RE-2026-43")
            await page.locator('ol[aria-label="Assistentenschritte"] button').nth(4).click()
            await page.get_by_text("Die Angaben wurden nach der letzten Prüfung geändert.").wait_for()
            summary["relock"] = await page.get_by_role("button", name="Geprüfte XRechnung als XML herunterladen").is_disabled()
            await page.set_viewport_size({"width": 392, "height": 715})
            await page.screenshot(path=str(ROOT / "6-generator-mobile.png"))
            summary["mobile"] = await page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        except Exception as error:
            summary["error"] = f"{type(error).__name__}: {str(error)[:600]}"
            await page.screenshot(path=str(ROOT / "generator-failure.png"))
        finally:
            summary["consoleErrors"] = errors[-10:]
            (ROOT / "generator-summary.json").write_text(json.dumps(summary, indent=2))
            print(json.dumps(summary, indent=2))
            await browser.close()
            if any(not summary.get(key) for key in ["form", "official", "download", "relock", "mobile"]) or summary["consoleErrors"]:
                raise SystemExit(1)

asyncio.run(main())
