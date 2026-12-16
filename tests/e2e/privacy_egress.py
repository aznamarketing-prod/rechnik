"""Real-browser privacy gate. Run with: python3 tests/e2e/privacy_egress.py

The cache route simulates production-cached public assets after the first online run.
No invoice bytes are used to fulfill a request; only already fetched public responses are cached.
"""
import asyncio
import hashlib
import json
from pathlib import Path
from urllib.parse import urlparse
from playwright.async_api import async_playwright, expect

PROJECT = Path(__file__).resolve().parents[2]
ROOT = Path("/tmp/browser/release-check")
ROOT.mkdir(parents=True, exist_ok=True)
source = (PROJECT / "src/lib/kosit/fixtures/ubl001.xml").read_text()
source = source.replace("@xrechnung.spec.id@", "urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0")
source = source.replace("De Koksmaat", "CANARY_SUPPLIER_GMBH").replace("A test buyer reference", "CANARY_IBAN_12345").replace("Alle leveringen zijn franco.", "CANARY_AMOUNT_98765_43 Alle leveringen zijn franco.")
fixture = ROOT / "canary-invoice.xml"
fixture.write_text(source)
source_hash = hashlib.sha256(source.encode()).hexdigest()
requests = []
console_errors = []
response_cache = {}

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 1280, "height": 1800}, accept_downloads=True)
        def on_request(request):
            try:
                body = request.post_data or ""
            except Exception:
                body = ""
            requests.append({"url": request.url, "method": request.method, "type": request.resource_type, "body": body})
        context.on("request", on_request)

        async def cached_route(route):
            request = route.request
            if getattr(cached_route, "offline", False):
                cached = response_cache.get(request.url)
                if cached:
                    await route.fulfill(status=cached["status"], headers=cached["headers"], body=cached["body"])
                else:
                    await route.abort()
                return
            response = await route.fetch()
            if request.method == "GET" and response.ok:
                response_cache[request.url] = {"status": response.status, "headers": response.headers, "body": await response.body()}
            await route.fulfill(response=response)
        cached_route.offline = False
        await context.route("**/*", cached_route)
        page = await context.new_page()
        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        page.on("pageerror", lambda error: console_errors.append(str(error)))
        summary = {"viewer": False, "official": False, "download": False, "offlineViewer": False, "offlineOfficial": False, "mobileViewer": False, "browser": browser.version, "target": "localhost development preview", "viewports": ["1280x1800", "392x715"]}
        try:
            await page.goto("http://localhost:8080/de/pruefen", wait_until="networkidle")
            await page.locator("input[type=file]").set_input_files(str(fixture))
            await page.get_by_role("button", name="Regelprüfung starten").wait_for(timeout=20000)
            summary["viewer"] = True
            await page.screenshot(path=str(ROOT / "1-viewer-upload.png"))
            await page.get_by_role("button", name="Regelprüfung starten").click()
            await expect(page.get_by_role("button", name="Prüfbericht herunterladen")).to_be_visible(timeout=45000)
            summary["official"] = True
            await page.screenshot(path=str(ROOT / "2-viewer-official.png"))
            async with page.expect_download(timeout=10000) as download_info:
                await page.get_by_role("button", name="Prüfbericht herunterladen").click()
            download = await download_info.value
            await download.save_as(str(ROOT / "audit-report.json"))
            summary["download"] = True
            cached_route.offline = True
            await context.set_offline(True)
            await page.locator("input[type=file]").set_input_files(str(fixture))
            await page.get_by_role("button", name="Regelprüfung starten").wait_for(timeout=20000)
            summary["offlineViewer"] = True
            await page.get_by_role("button", name="Regelprüfung starten").click()
            await expect(page.get_by_role("button", name="Prüfbericht herunterladen")).to_be_visible(timeout=45000)
            summary["offlineOfficial"] = True
            await page.screenshot(path=str(ROOT / "3-viewer-offline.png"))
            await page.set_viewport_size({"width": 392, "height": 715})
            summary["mobileViewer"] = await page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            await page.screenshot(path=str(ROOT / "7-viewer-mobile.png"))
        except Exception as error:
            summary["error"] = f"{type(error).__name__}: {str(error)[:500]}"
            await page.screenshot(path=str(ROOT / "viewer-failure.png"))
        finally:
            cached_route.offline = False
            await context.set_offline(False)
            serialized = json.dumps(requests)
            summary["thirdPartyRequests"] = sorted({urlparse(r["url"]).netloc for r in requests if urlparse(r["url"]).netloc not in ("localhost:8080", "")})
            summary["canaryLeaks"] = sum(token in serialized for token in ["CANARY_SUPPLIER_GMBH", "CANARY_IBAN_12345", "CANARY_AMOUNT_98765_43", source_hash])
            summary["requestCount"] = len(requests)
            summary["consoleErrors"] = console_errors[-10:]
            (ROOT / "viewer-summary.json").write_text(json.dumps(summary, indent=2))
            print(json.dumps(summary, indent=2))
            await browser.close()
            required = ["viewer", "official", "download", "offlineViewer", "offlineOfficial", "mobileViewer"]
            if any(not summary.get(key) for key in required) or summary["thirdPartyRequests"] or summary["canaryLeaks"] or summary["consoleErrors"]:
                raise SystemExit(1)

asyncio.run(main())
