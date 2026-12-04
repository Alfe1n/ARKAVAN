"""Edge checks for quality controls, throttled switching and renderer suspension."""
import unittest
from playwright.sync_api import expect
from check_storefront import Storefront, URL


class Adaptive(Storefront):
    def test_quality_suspends_and_resumes(self):
        page=self.open_store()
        page.add_init_script("""
          window.framesDrawn=0;
          window.__THREE_DEVTOOLS__=new EventTarget();
          __THREE_DEVTOOLS__.addEventListener('observe',event=>{
            const renderer=event.detail;
            if (!renderer.isWebGLRenderer) return;
            const draw=renderer.render.bind(renderer);
            renderer.render=(...args)=>{window.framesDrawn++;return draw(...args)};
          });
        """)
        page.goto(URL+'?studio-debug=1')
        studio=page.locator('#studio')
        visual=studio.locator('#config-visual')
        eco=studio.locator('[data-quality="eco"]')
        high=studio.locator('[data-quality="high"]')
        auto=studio.locator('[data-quality="auto"]')
        expect(auto).to_have_attribute('aria-pressed','true')
        expect(studio.locator('.viewer-diagnostics')).to_have_count(0)
        studio.locator('[data-studio-mode="3d"]').click()
        expect(visual).to_have_attribute('data-state','ready',timeout=35000)
        expect(studio.locator('.viewer-diagnostics')).to_contain_text('auto →',timeout=10000)
        canvas=studio.locator('canvas')
        eco.click()
        expect(visual).to_have_attribute('data-state','ready',timeout=35000)
        expect(studio.locator('.viewer-diagnostics')).to_contain_text('eco → Eco',timeout=10000)
        small=canvas.evaluate("c=>c.width*c.height")
        high.click()
        expect(visual).to_have_attribute('data-state','ready',timeout=35000)
        expect(studio.locator('.viewer-diagnostics')).to_contain_text('high → High Quality',timeout=10000)
        self.assertGreater(canvas.evaluate("c=>c.width*c.height"),small)
        page.wait_for_timeout(700)
        idle=page.evaluate("framesDrawn")
        page.wait_for_timeout(450)
        self.assertEqual(page.evaluate("framesDrawn"),idle)
        rotate=studio.locator('[data-studio-camera="rotate"]')
        rotate.click()
        page.wait_for_timeout(500)
        self.assertGreater(page.evaluate("framesDrawn"),idle)
        # Drive the same visibility handler without depending on foreground
        # window focus in automated/headless Edge.
        page.evaluate("""() => {
          Object.defineProperty(document,'hidden',{configurable:true,value:true});
          document.dispatchEvent(new Event('visibilitychange'));
        }""")
        paused=page.evaluate("framesDrawn")
        page.wait_for_timeout(450)
        self.assertEqual(page.evaluate("framesDrawn"),paused)
        page.evaluate("""() => {
          delete document.hidden;
          document.dispatchEvent(new Event('visibilitychange'));
        }""")
        page.wait_for_timeout(500)
        self.assertGreater(page.evaluate("framesDrawn"),paused)
        expect(high).to_have_attribute('aria-pressed','true')
        studio.locator('[data-studio-mode="photo"]').click()
        expect(canvas).to_have_count(0)
        expect(studio.locator('.viewer-diagnostics')).to_have_count(0)
        self.assertEqual(self.errors,[])

    def test_auto_downgrades_under_sustained_load(self):
        page=self.open_store()
        cdp=page.context.new_cdp_session(page)
        cdp.send('Emulation.setCPUThrottlingRate',{'rate':6})
        # A deterministic CPU cost on the renderer makes the governor path
        # reproducible on fast physical GPUs as well as SwiftShader.
        page.add_init_script("""
          window.__THREE_DEVTOOLS__=new EventTarget();
          __THREE_DEVTOOLS__.addEventListener('observe',event=>{
            const renderer=event.detail;
            if (!renderer.isWebGLRenderer) return;
            const draw=renderer.render.bind(renderer);
            renderer.render=(...args)=>{
              const until=performance.now()+30;
              while(performance.now()<until){}
              return draw(...args);
            };
          });
        """)
        page.goto(URL+'?studio-debug=1')
        studio=page.locator('#studio')
        studio.locator('[data-studio-mode="3d"]').click()
        expect(studio.locator('#config-visual')).to_have_attribute('data-state','ready',timeout=35000)
        meter=studio.locator('.viewer-diagnostics')
        expect(meter).to_contain_text('auto → Balanced',timeout=10000)
        studio.locator('[data-studio-camera="rotate"]').click()
        expect(meter).to_contain_text('auto → Eco',timeout=25000)
        self.assertEqual(self.errors,[])

    def test_throttled_switching_and_resize(self):
        page=self.open_store(mobile=True)
        cdp=page.context.new_cdp_session(page)
        cdp.send("Emulation.setCPUThrottlingRate",{"rate":4})
        cdp.send("Network.enable")
        cdp.send("Network.emulateNetworkConditions",{
            "offline":False,"latency":100,"downloadThroughput":400_000,"uploadThroughput":180_000,
        })
        studio=page.locator('#studio')
        visual=studio.locator('#config-visual')
        studio.locator('#fit-height').fill('183')
        studio.locator('[data-studio-mode="tryon"]').evaluate('el=>el.click()')
        for model in ('cardigan','jogger','bomber','cargo'):
            studio.locator(f'[data-studio-model="{model}"]').evaluate('el=>el.click()')
        expect(visual).to_have_attribute('data-state','ready',timeout=60000)
        expect(studio.locator('#config-product-name')).to_have_text('Transit Cargo Pants')
        expect(studio.locator('canvas')).to_have_count(1)
        expect(studio.locator('#fit-height')).to_have_value('183')
        for viewport in [(390,844),(844,390),(360,800),(768,1024),(1366,768),(1920,1080)]:
            page.set_viewport_size({"width":viewport[0],"height":viewport[1]})
            self.assertTrue(page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"))
            self.assertTrue(studio.locator('#config-visual').is_visible())
        studio.locator('[data-studio-mode="photo"]').evaluate('el=>el.click()')
        expect(studio.locator('canvas')).to_have_count(0)
        self.assertEqual(self.errors,[])


if __name__=='__main__':
    unittest.main(defaultTest=['Adaptive.test_quality_suspends_and_resumes','Adaptive.test_throttled_switching_and_resize','Adaptive.test_auto_downgrades_under_sustained_load'],verbosity=2)
