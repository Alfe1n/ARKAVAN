"""Catalogue-wide browser checks. Set QA_SCREENSHOTS to save real studio captures."""
import os
import unittest
from pathlib import Path
from playwright.sync_api import expect
from check_storefront import Storefront, difference

SKU_MODELS = [('tee-black','tee'),('tee-ivory','tee'),('hoodie-olive','hoodie'),
              ('jacket-charcoal','jacket'),('cargo-black','cargo'),('cap-sand','cap')]

class SmartStudio(Storefront):
    def test_catalogue(self):
        page = self.open_store()
        visual = page.locator('#config-visual')
        canvas = page.locator('#config-stage canvas')
        for sku, key in SKU_MODELS:
            with self.subTest(sku=sku):
                page.locator("#color-filter").select_option(page.evaluate("id=>getProduct(id).color",sku))
                page.locator('.card-fit [data-open-studio="'+sku+'"]').click()
                expect(visual).to_have_attribute('data-state','ready',timeout=40000)
                expect(canvas).to_be_visible()
                expect(page.locator('#config-photo')).to_have_attribute('src',"assets/"+page.evaluate("id=>getProduct(id).img",sku))
                page.locator('#fit-apply').click()
                purchase = page.locator('#config-sizes [aria-pressed="true"]').inner_text()
                if key != 'cap':
                    if not page.locator('#fit-details').evaluate('el=>el.open'):
                        page.locator('#fit-details summary').click()
                    page.locator('[data-compare="S"]').click()
                    small = canvas.screenshot()
                    page.locator('[data-compare="XL"]').click()
                    self.assertGreater(difference(small,canvas.screenshot()),0.08)
                    expect(page.locator('#config-sizes [aria-pressed="true"]')).to_have_text(purchase)
                    page.locator('#fit-apply').click()
                page.locator('[data-studio-view="angle"]').click()
                shots = os.getenv('QA_SCREENSHOTS')
                if shots:
                    Path(shots).mkdir(parents=True,exist_ok=True)
                    visual.evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")
                    visual.screenshot(path=Path(shots)/('v5-'+sku+'.png'))
                page.locator('#config-add').click()
                self.assertTrue(page.evaluate("(q)=>JSON.parse(localStorage.getItem('arkavan-cart')).some(i=>i.id===q.id && i.size===q.size)",{'id':sku,'size':purchase}))
                page.keyboard.press('Escape')
                page.locator('[data-studio-mode="photo"]').click()
                expect(page.locator('#config-photo')).to_be_visible()
                page.locator('[data-studio-mode="3d"]').click()
                expect(visual).to_have_attribute('data-state','ready',timeout=30000)
        self.assertEqual(self.errors,[])

    def test_calculator_no_gpu(self):
        page = self.open_store(mobile=True)
        page.add_init_script("""const orig=HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext=function(key,...rest){
            return key==='webgl2'?null:orig.call(this,key,...rest)};""")
        page.reload()
        self.product('cargo-black')
        page.locator('#size-guide-btn').click()
        page.locator('#size-guide [data-find-size]').click()
        dialog = page.locator('#fit-dialog')
        expect(dialog).to_be_visible()
        for value in ['', '-8','220']:
            dialog.locator('#fit-height').fill(value)
            expect(dialog.locator('#fit-apply')).to_be_disabled()
        dialog.locator('#fit-height').fill('180')
        dialog.locator('#fit-measurements-details summary').click()
        dialog.locator('#fit-waist').fill('116')
        expect(dialog.locator('#fit-explanation')).to_contain_text('Tidak ada ukuran')
        dialog.locator('#fit-waist').fill('80')
        dialog.locator('#fit-apply').click()
        expect(page.locator('#product-dialog .size-btn.selected')).to_have_count(1)
        page.locator('#add-cart').click()
        expect(page.locator('#panel')).to_contain_text('Transit Cargo Pants')
        page.keyboard.press('Escape')
        page.locator('.card-fit [data-find-size="hoodie-olive"]').click()
        expect(dialog.locator('#fit-height')).to_have_value('180')
        dialog.locator('#fit-preview').click()
        expect(page.locator('#config-visual')).to_have_attribute('data-state','error',timeout=30000)
        expect(page.locator('#config-photo')).to_be_visible()
        page.locator('#model-category').select_option('Bawahan')
        expect(page.locator('#config-models button')).to_have_count(8)
        page.locator('#model-query').fill('unknown')
        expect(page.locator('#config-models')).to_contain_text('Tidak ada produk')
        page.reload()
        expect(page.locator('#fit-height')).to_have_value('180')
        page.locator('#fit-reset').click()
        expect(page.locator('#fit-height')).to_have_value('175')
        self.assertEqual(self.errors,[])

if __name__=='__main__':
    unittest.main(defaultTest=['SmartStudio.test_catalogue','SmartStudio.test_calculator_no_gpu'],verbosity=2)
