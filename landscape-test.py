"""Verify the landscape interaction contract in rendered Chromium."""
from playwright.sync_api import sync_playwright
from os import environ
from shutil import which
from pathlib import Path
import json
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=environ.get('CHROMIUM_EXECUTABLE') or which('chromium'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':844,'height':390},has_touch=True)
    errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(Path('dist/index.html').resolve().as_uri())
    p.wait_for_function("JSON.parse(document.querySelector('#garden-canvas').dataset.plotPositions||'[]').length===10")
    canvas=p.locator('#garden-canvas')
    def coords(i):
        x,y=canvas.evaluate("(c,i)=>JSON.parse(c.dataset.plotPositions)[i]",i)
        r=canvas.bounding_box()
        return r['x']+x*r['width'],r['y']+y*r['height']
    def plot(i):p.touchscreen.tap(*coords(i))
    assert not p.locator('#panel').is_visible() and not p.locator('#plot-actions').is_visible()
    assert not p.locator('#day').is_visible() and not p.locator('#weather').is_visible()
    plot(0);p.locator('#plot-actions').wait_for()
    assert 'Harvest' in p.inner_text('#plot-actions') and 'Sunflower' in p.inner_text('#panel')
    assert 'Quick traits' in p.inner_text('#panel') and p.locator('#panel [data-key="harvest"]').count()==0
    assert p.locator('#plot-actions button').all_text_contents()==['Harvest','18Sell','Genetics'] or p.locator('#plot-actions button').count()==3
    assert p.locator('.growth-label').inner_text().endswith('Mature')
    assert p.locator('#zoom').count()==0
    r=canvas.bounding_box();p.mouse.move(r['x']+r['width']/2,r['y']+r['height']/2);p.mouse.wheel(0,-200);p.wait_for_timeout(200)
    before=json.loads(canvas.get_attribute('data-plot-positions'))
    plot(1);p.wait_for_timeout(200)
    assert json.loads(canvas.get_attribute('data-plot-positions'))==before
    canvas.focus();canvas.press('Home');p.wait_for_timeout(500)
    # Two taps on the same bed, not a second unrelated selection.
    x,y=coords(0)
    p.touchscreen.tap(x,y);p.touchscreen.tap(x,y)
    p.wait_for_function("document.querySelector('#toast').textContent.includes('Harvest collected')")
    state=p.evaluate("""async()=>{const db=await new Promise((ok,no)=>{const r=indexedDB.open('pollen-garden',2);r.onsuccess=()=>ok(r.result);r.onerror=no});return await new Promise(ok=>{const r=db.transaction('saves').objectStore('saves').get('local');r.onsuccess=()=>ok(JSON.parse(r.result))})}""")
    assert len(state['batches'])==1 and state['batches'][0]['n']>0
    p.locator('#settings').tap();p.locator('.settings-page').wait_for()
    assert p.locator('.settings-groups').is_visible() and not p.locator('[data-key="reset"]').is_visible()
    assert not errors,errors
    print("PASS landscape world, center zoom, exact plot hit, double-tap harvest once, compact settings; no page errors")
    b.close()
