"""Browser checks for the locally served storefront; requires playwright and Pillow."""
import io
import os
import unittest
from pathlib import Path

from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import expect, sync_playwright

URL = os.environ.get("STORE_URL", "http://127.0.0.1:8473")
CHROME = os.environ.get("CHROME_PATH")
ARTIFACTS = os.environ.get("QA_SCREENSHOTS")


def difference(before, after):
    def rgb(image):
        return Image.open(io.BytesIO(image)).convert("RGB")
    return sum(ImageStat.Stat(ImageChops.difference(rgb(before), rgb(after))).mean) / 3


class Storefront(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch(executable_path=CHROME, headless=True,
            args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()

    def open_store(self, mobile=False, reduced=True):
        context = self.browser.new_context(viewport={"width": 390 if mobile else 1280,
            "height": 844 if mobile else 900}, has_touch=mobile, is_mobile=mobile,
            reduced_motion="reduce" if reduced else "no-preference")
        self.addCleanup(context.close)
        self.page = context.new_page()
        self.errors, self.requests = [], []
        self.page.on("console", lambda msg: self.errors.append(msg.text) if msg.type == "error" else None)
        self.page.on("pageerror", lambda err: self.errors.append(str(err)))
        self.page.on("request", lambda req: self.requests.append(req.url))
        self.page.goto(URL)
        return self.page

    def product(self, sku):
        self.page.locator('.product-open[data-product="' + sku + '"]').click()

    def enter_studio(self):
        self.page.locator('[data-media="3d"]').click()
        expect(self.page.locator(".tee-media")).to_have_attribute("data-state", "ready", timeout=30000)
        return self.page.locator("#tee-stage canvas")

    def capture(self, name):
        if ARTIFACTS:
            path = Path(ARTIFACTS)
            path.mkdir(parents=True, exist_ok=True)
            self.page.locator("#product-dialog").screenshot(path=path / (name + ".png"))

    def test_catalog_viewer_and_purchase(self):
        page = self.open_store()
        expect(page.locator(".product-card")).to_have_count(25)
        page.locator('[data-tab="Outerwear"]').click()
        expect(page.locator(".product-card")).to_have_count(8)
        page.locator("#reset-filter").click()
        page.locator("#color-filter").select_option("Bone White")
        page.locator("#search-input").fill("Core Oversized Tee")
        expect(page.locator(".product-card")).to_have_count(1)
        page.locator("#reset-filter").click()
        page.locator("#sort").select_option("low")
        expect(page.locator(".product-open").first).to_have_attribute("data-product", "cap-sand")
        page.locator('[data-favorite="tee-black"]').click()
        page.reload()
        page.locator("#wishlist-toggle").click()
        page.locator('#panel [data-product="tee-black"]').click()
        page.locator("#size-guide-btn").click()
        expect(page.locator("#size-guide")).to_be_visible()
        page.locator('[data-size="M"]').click()
        self.assertFalse(any("tee-viewer" in u or ".glb" in u for u in self.requests))
        canvas = self.enter_studio()
        toggle = page.locator('[data-camera="rotate"]')
        expect(toggle).to_have_attribute("aria-pressed", "false")
        base = canvas.screenshot()
        page.locator('[data-camera="in"]').click()
        zoomed = canvas.screenshot()
        self.assertGreater(difference(base, zoomed), 1)
        page.locator('[data-camera="out"]').click()
        self.assertLess(difference(base, canvas.screenshot()), 1)
        canvas.press("ArrowRight")
        self.assertGreater(difference(base, canvas.screenshot()), 0.5)
        page.locator('[data-camera="reset"]').click()
        self.assertLess(difference(base, canvas.screenshot()), 1)
        lo = canvas.bounding_box()
        x, y = lo["x"] + lo["width"] / 2, lo["y"] + lo["height"] / 2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 80, y + 10, steps=5)
        page.mouse.up()
        self.assertGreater(difference(base, canvas.screenshot()), 1)
        page.locator('[data-camera="reset"]').click()
        self.assertLess(difference(base, canvas.screenshot()), 0.5)
        page.locator('[data-camera="in"]').click()
        self.assertGreater(difference(base, canvas.screenshot()), 1)
        page.locator('[data-camera="out"]').click()
        self.assertLess(difference(base, canvas.screenshot()), 0.5)
        toggle.click()
        page.wait_for_timeout(650)
        self.assertGreater(difference(base, canvas.screenshot()), 0.3)
        toggle.click()
        page.locator('[data-camera="reset"]').click()
        page.locator('[data-variant="tee-ivory"]').click()
        self.assertGreater(difference(base, canvas.screenshot()), 5)
        self.capture("desktop-ivory")
        expect(page.locator("#selected-size")).to_have_text("M")
        expect(page.locator(".detail-price del")).to_have_count(0)
        page.locator('[data-media="photo"]').click()
        expect(canvas).to_have_count(0)
        expect(page.locator(".product-photo")).to_have_attribute("src", "assets/catalog/tee-bone-white.webp")
        self.enter_studio()
        page.locator("#add-cart").click()
        expect(page.locator("#panel")).to_contain_text("Bone White / M")
        expect(canvas).to_have_count(0)
        page.locator('[data-change="1"]').click()
        page.reload()
        page.locator("#cart-toggle").click()
        expect(page.locator(".total-line.big")).to_contain_text("Rp518.000")
        page.locator("#checkout-btn").click()
        form = page.locator("#checkout-form")
        for field, value in dict(name="Pelanggan Demo", email="test@example.com", phone="0800000000",
                address="Jalan Contoh", city="Bandung", postal="40123").items():
            form.locator('[name="' + field + '"]').fill(value)
        form.locator('[type="submit"]').click()
        expect(page.locator("#panel-title")).to_have_text("Pesanan demo berhasil")
        page.locator("#order-history").click()
        expect(page.locator(".order-card")).to_contain_text("Rp518.000")
        order = page.evaluate("JSON.parse(localStorage.getItem('arkavan-orders'))[0]")
        self.assertEqual(order["items"], [{"id": "tee-ivory", "size": "M", "qty": 2}])
        self.assertEqual(page.locator("#cart-count").inner_text(), "0")
        self.assertEqual(self.errors, [])

    def test_touch_and_other_product(self):
        page = self.open_store(mobile=True, reduced=False)
        self.product("cap-sand")
        expect(page.locator('[data-media="3d"]')).to_be_visible()
        page.locator("[data-close-product]").click()
        page.locator("#color-filter").select_option("Bone White")
        self.product("tee-ivory")
        canvas = self.enter_studio()
        toggle = page.locator('[data-camera="rotate"]')
        expect(toggle).to_have_attribute("aria-pressed", "true")
        toggle.tap()
        page.locator('[data-variant="tee-black"]').tap()
        before = canvas.screenshot()
        bounds = canvas.bounding_box()
        x, y = bounds["x"] + bounds["width"] / 2, bounds["y"] + bounds["height"] / 2
        client = page.context.new_cdp_session(page)
        def touch(kind, points):
            client.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [
                {"x": px, "y": py, "id": i} for i, (px, py) in enumerate(points)]})
        touch("touchStart", [(x, y)])
        touch("touchMove", [(x + 65, y)])
        touch("touchEnd", [])
        self.assertGreater(difference(before, canvas.screenshot()), 1)
        before = canvas.screenshot()
        touch("touchStart", [(x - 16, y), (x + 16, y)])
        touch("touchMove", [(x - 45, y), (x + 45, y)])
        touch("touchEnd", [])
        self.assertGreater(difference(before, canvas.screenshot()), 1)
        page.locator('[data-camera="reset"]').tap()
        self.capture("mobile-black")
        self.assertTrue(page.locator("#product-dialog").evaluate("el => el.scrollWidth <= el.clientWidth + 1"))
        page.locator("[data-close-product]").tap()
        expect(canvas).to_have_count(0)
        self.assertEqual(self.errors, [])

    def test_cancel_while_loading(self):
        page = self.open_store()
        pending = []
        page.route("**/core-tee.glb", lambda route: pending.append(route))
        self.product("tee-black")
        with page.expect_request("**/core-tee.glb"):
            page.locator('[data-media="3d"]').click()
        expect(page.locator("#viewer-message")).to_contain_text("Memuat model")
        page.locator('[data-media="photo"]').click()
        expect(page.locator(".tee-media")).to_have_attribute("data-state", "photo")
        page.locator("[data-close-product]").click()
        self.product("cap-sand")
        for request in pending:
            request.abort()
        expect(page.locator("#product-title")).to_have_text("Field 6-Panel Cap")
        expect(page.locator("canvas")).to_have_count(0)
        self.assertEqual(self.errors, [])

    def test_load_failure_retry_and_context_loss(self):
        page = self.open_store()
        self.product("tee-black")
        page.route("**/core-tee.glb", lambda route: route.fulfill(status=503, body="offline"))
        page.locator('[data-media="3d"]').click()
        expect(page.locator(".tee-media")).to_have_attribute("data-state", "error")
        expect(page.locator(".product-photo")).to_be_visible()
        self.assertTrue(all("503" in error for error in self.errors), self.errors)
        self.errors.clear()
        page.unroute("**/core-tee.glb")
        canvas = self.enter_studio()
        canvas.evaluate("c => c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
        expect(page.locator(".tee-media")).to_have_attribute("data-state", "error")
        expect(canvas).to_have_count(0)
        self.enter_studio()
        page.keyboard.press("Escape")
        expect(canvas).to_have_count(0)
        self.assertEqual(self.errors, [])


if __name__ == "__main__":
    unittest.main(verbosity=2)
