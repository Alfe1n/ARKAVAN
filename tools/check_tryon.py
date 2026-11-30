"""Run against a local server. Uses the same Chromium setup as the storefront checks."""
import os
from pathlib import Path
from playwright.sync_api import expect
from check_storefront import Storefront, difference

class VirtualTryOn(Storefront):
    def test_fitting_and_cart(self):
        page = self.open_store()
        root = page.locator('#studio')
        view = root.locator('#config-visual')
        def button(key, value): return root.locator('[data-studio-' + key + '="' + value + '"]')
        button('mode','tryon').click()
        expect(view).to_have_attribute('data-state','ready',timeout=45000)
        canvas = root.locator('canvas')
        base = canvas.screenshot()
        shots = os.environ.get('QA_SCREENSHOTS')
        if shots:
            Path(shots).mkdir(parents=True,exist_ok=True)
            view.screenshot(path=Path(shots)/'tryon-front.png')
        page.locator('#fit-height').fill('190')
        self.assertGreater(difference(base,canvas.screenshot()),0.2)
        page.locator('#fit-height').fill('175')
        page.locator('#fit-weight').fill('85')
        self.assertGreater(difference(base,canvas.screenshot()),0.08)
        page.locator('#fit-weight').fill('55')
        page.locator('#fit-preference').select_option('Oversized')
        expect(page.locator('#fit-result')).to_have_text('Rekomendasi · L')
        button('color','tee-ivory').click()
        page.locator('#fit-apply').click()
        expect(button('size','L')).to_have_attribute('aria-pressed','true')
        for preset in ['side','back','angle']:
            button('view',preset).click()
            expect(button('view',preset)).to_have_attribute('aria-pressed','true')
            if shots:
                view.evaluate("el => el.scrollIntoView({block:'center',behavior:'instant'})")
                view.screenshot(path=Path(shots)/('tryon-'+preset+'.png'))
        for control in ['in','out','rotate','rotate','reset']:
            button('camera',control).click()
        button('size','M').click()
        page.locator('#fit-preference').select_option('Regular')
        expect(button('size','M')).to_have_attribute('aria-pressed','true')
        root.locator('#config-add').click()
        expect(page.locator('#panel')).to_contain_text('Bone White / M')
        page.keyboard.press('Escape')
        button('model','hoodie').click()
        expect(view).to_have_attribute('data-state','photo')
        expect(canvas).to_have_count(0)
        button('mode','tryon').click()
        expect(view).to_have_attribute('data-state','ready',timeout=30000)
        expect(button('mode','tryon')).to_have_attribute('aria-pressed','true')
        button('mode','photo').click()
        expect(canvas).to_have_count(0)
        self.assertEqual(self.errors,[])

    def test_mobile_and_fallback(self):
        page = self.open_store(mobile=True)
        page.locator('[data-studio-mode="tryon"]').tap()
        view = page.locator('#config-visual')
        expect(view).to_have_attribute('data-state','ready',timeout=45000)
        shots = os.environ.get('QA_SCREENSHOTS')
        if shots: view.screenshot(path=Path(shots)/'tryon-mobile.png')
        self.assertTrue(page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
        page.locator('#config-stage canvas').evaluate("c=>c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
        expect(view).to_have_attribute('data-state','error')
        expect(page.locator('#config-photo')).to_be_visible()
        page.locator('#fit-apply').tap()
        expect(page.locator('#config-sizes [aria-pressed=true]')).to_have_count(1)
        self.assertEqual(self.errors,[])

if __name__ == '__main__':
    import unittest
    unittest.main(defaultTest=['VirtualTryOn.test_fitting_and_cart','VirtualTryOn.test_mobile_and_fallback'],verbosity=2)
