"""Exercise the published UI on all designs. QA_SCREENSHOTS is an optional output folder."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from check_storefront import difference, URL, CHROME

shots = os.getenv("QA_SCREENSHOTS")
if shots:
    Path(shots).mkdir(parents=True, exist_ok=True)

def capture(locator, name):
    if shots:
        locator.evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")
        locator.screenshot(path=Path(shots)/(name+".jpg"), type="jpeg", quality=82)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=CHROME, args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    page = browser.new_page(reduced_motion="reduce")
    errors = []
    page.on("pageerror",lambda exc:errors.append(str(exc)))
    page.on("console",lambda m:errors.append(m.text) if m.type=="error" else None)
    files = []
    page.on("request",lambda r:files.append(r.url))
    page.goto(URL)
    hero = page.locator(".editorial")
    for width,height in [(1920,1080),(1440,900),(1280,720),(768,1024),(390,844)]:
        page.set_viewport_size({"width":width,"height":height})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        for i in range(3):
            hero.locator('[data-slide="'+str(i)+'"]').click()
            page.locator(".campaign-photo").evaluate("el => el.decode()")
            assert hero.locator('[aria-pressed=true]').get_attribute('data-slide')==str(i)
            capture(hero,f"hero-{width}-{i+1}")
    assert not any(".glb" in u for u in files)
    hero.press("ArrowRight")
    expect(page.locator("#campaign-series")).to_contain_text("EVERYDAY")
    page.locator("#campaign-shop").click()
    assert page.locator("#collection-filter").input_value()=="Everyday Essentials"
    page.locator("#reset-filter").click()
    page.set_viewport_size({"width":1280,"height":900})
    expect(page.locator(".product-card")).to_have_count(25)
    page.locator("#shop").evaluate("el=>el.scrollIntoView({behavior:'instant'})")
    if shots:
        page.screenshot(path=Path(shots)/"catalog.jpg",type="jpeg",quality=85)
    checks = page.evaluate("""() => Object.values(garmentRegistry).map(e=>({
        key:e.key,ids:e.ids,type:e.fitType, size:Object.keys(e.chart)[0],
        name:e.name,asset:e.asset,photos:e.ids.map(id=>getProduct(id).img)
    }))""")
    page.locator("#fit-height").fill("178")
    visual = page.locator("#config-visual")
    canvas = page.locator("#config-stage canvas")
    for entry in checks:
        key, ids = entry["key"],entry["ids"]
        try:
            page.locator('.card-fit [data-live-studio="'+ids[0]+'"]').evaluate("el=>el.click()")
            expect(visual).to_have_attribute("data-state","ready",timeout=45000)
            expect(page.locator("#config-product-name")).to_have_text(entry["name"])
            expect(canvas).to_be_visible()
            page.locator('[data-studio-color="'+ids[-1]+'"]').click()
            expect(page.locator("#config-photo")).to_have_attribute("src","assets/"+entry["photos"][-1])
            if entry["type"]!="cap":
                page.locator('[data-studio-size="S"]').click()
                small = canvas.screenshot()
                page.locator('[data-studio-size="XL"]').click()
                assert difference(small, canvas.screenshot())>.08, "Live size produced no visible change"
            page.locator('[data-studio-view="angle"]').click()
            if key in ["polo","bomber","cargo-shorts"]:
                capture(visual,"live-"+key)
            page.locator('[data-studio-mode="tryon"]').click()
            expect(visual).to_have_attribute("data-state","ready",timeout=45000)
            expect(canvas).to_have_attribute("aria-label", "Mannequin memakai "+entry["name"]+". Gunakan panah untuk memutar dan plus atau minus untuk zoom.")
            assert page.locator("#fit-height").input_value()=="178"
            if key in ["polo","bomber","cargo-shorts"]:
                capture(visual,"tryon-"+key)
            if entry["type"]!="cap":
                if not page.locator("#fit-details").evaluate("el=>el.open"):
                    page.locator("#fit-details summary").click()
                page.locator('[data-compare="S"]').click()
                small = canvas.screenshot()
                page.locator('[data-compare="XL"]').click()
                assert difference(small,canvas.screenshot())>.045,"Fitted size produced no visible change"
            if page.locator("#fit-apply").is_enabled():
                page.locator("#fit-apply").click()
            else:
                page.locator('[data-studio-size="'+entry["size"]+'"]').click()
            purchase=page.locator('#config-sizes [aria-pressed=true]').inner_text()
            page.locator("#config-add").click()
            assert page.evaluate("(q)=>JSON.parse(localStorage.getItem('arkavan-cart')).some(i=>i.id===q.id&&i.size===q.size)",{"id":ids[-1],"size":purchase})
            page.keyboard.press("Escape")
            print("PASS",key,flush=True)
        except Exception as exc:
            raise AssertionError(key) from exc
    page.locator('.card-fit [data-find-size="tee-black"]').evaluate("el=>el.click()")
    expect(page.locator("#fit-dialog")).to_be_visible()
    capture(page.locator("#fit-dialog"),"calculator")
    assert not errors,errors
    print("All designs passed", flush=True)
    browser.close()
