"""Photo-first, cancel/leave, Eco ownership, and compressed GLB software path."""
import unittest
from playwright.sync_api import expect
from check_storefront import Storefront, difference

class Lightweight(Storefront):
    def test_ownership_and_cancel(self):
        page=self.open_store(mobile=True)
        view=page.locator('#config-visual')
        view.scroll_into_view_if_needed()
        expect(view).to_have_attribute('data-state','photo')
        page.locator('#fit-height').fill('182')
        page.locator('[data-studio-model="bomber"]').click()
        page.locator('[data-studio-size="L"]').click()
        page.locator('#fit-details summary').click()
        page.locator('[data-compare="XL"]').click()
        self.assertFalse(any('.glb' in u or 'tee-viewer.min' in u for u in self.requests))
        pending=[]
        page.route('**/bomber.glb', lambda route:pending.append(route))
        with page.expect_request('**/bomber.glb'):
            page.locator('[data-studio-mode="tryon"]').click()
        page.evaluate("scrollTo({top:0,behavior:'instant'})")
        expect(view).to_have_attribute('data-state','photo')
        for route in pending:
            route.abort()
        page.unroute('**/bomber.glb')
        expect(page.locator('canvas')).to_have_count(0)
        eco=page.locator('#studio [data-eco]')
        if eco.get_attribute('aria-pressed')!='true':
            eco.click()
        page.locator('[data-studio-mode="tryon"]').click()
        expect(view).to_have_attribute('data-state','ready',timeout=30000)
        expect(page.locator('[data-studio-size="L"]')).to_have_attribute('aria-pressed','true')
        expect(page.locator('#fit-height')).to_have_value('182')
        original=page.locator('#config-stage canvas').element_handle()
        page.locator('[data-studio-model="cardigan"]').click()
        expect(view).to_have_attribute('data-state','ready',timeout=30000)
        self.assertTrue(original.evaluate("c=>c===document.querySelector('#config-stage canvas')"))
        page.locator('[data-studio-mode="3d"]').click()
        expect(view).to_have_attribute('data-state','ready',timeout=30000)
        self.assertTrue(original.evaluate("c=>c===document.querySelector('#config-stage canvas')"))
        page.evaluate("openProduct('tee-black')")
        self.assertTrue(original.evaluate("c=>c.getContext('webgl2').isContextLost()"))
        original.dispose()
        expect(view).to_have_attribute('data-state','photo')
        self.enter_studio()
        expect(page.locator('canvas')).to_have_count(1)
        page.keyboard.press('Escape')
        expect(page.locator('canvas')).to_have_count(0)
        self.assertEqual(self.errors,[])

    def test_software_eco(self):
        page=self.open_store()
        page.add_init_script("""const get=HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext=function(kind,...args) {
                return kind==='webgl2' ? null : get.call(this,kind,...args);
            };""")
        page.reload()
        eco=page.locator('#studio [data-eco]')
        if eco.get_attribute('aria-pressed')!='true':
            eco.click()
        page.locator('[data-studio-model="polo"]').click()
        page.locator('[data-studio-mode="3d"]').click()
        expect(page.locator('#config-status')).to_contain_text('kompatibilitas',timeout=30000)
        canvas=page.locator('#config-stage canvas')
        self.assertLessEqual(canvas.evaluate("c=>Math.max(c.width,c.height)"),320)
        initial=canvas.screenshot()
        page.locator('[data-studio-view="side"]').click()
        self.assertGreater(difference(initial,canvas.screenshot()),1)
        page.locator('[data-studio-mode="photo"]').click()
        expect(canvas).to_have_count(0)
        self.assertEqual(self.errors,[])

if __name__=='__main__':
    unittest.main(defaultTest=['Lightweight.test_ownership_and_cancel','Lightweight.test_software_eco'],verbosity=2)
