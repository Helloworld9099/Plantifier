"""3.4 responsive garden, simple actions, interactive genetics, and market presets."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from os import environ
from shutil import which
import json
HTML=Path('dist/index.html').resolve().as_uri()
with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=environ.get('CHROMIUM_EXECUTABLE') or which('chromium'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for w,h in [(844,390),(390,844)]:
    p=b.new_page(viewport={'width':w,'height':h},has_touch=True)
    errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(HTML)
    p.wait_for_function("JSON.parse(document.querySelector('#garden-canvas').dataset.plotPositions||'[]').length===10")
    assert p.locator('header strong').inner_text()=='Plantifier'
    c=p.locator('#garden-canvas');r=c.bounding_box();point=json.loads(c.get_attribute('data-plot-positions'))[0]
    p.touchscreen.tap(r['x']+point[0]*r['width'],r['y']+point[1]*r['height'])
    p.locator('[data-key="harvest"]').wait_for()
    assert p.locator('#plot-actions button').count()==3
    assert p.locator('#plot-actions [data-key="whole"] .quote-coin').count()==1
    assert p.locator('.growth-label').inner_text().endswith('Mature')
    assert 'Quick traits' in p.inner_text('#panel') and len(p.locator('#panel .line').all())<=8
    p.screenshot(path=f'/tmp/plantifier34-{w}x{h}-garden.png')
    p.locator('[data-key^="genetics:"]').tap()
    dlg=p.locator('.genetic-dialog');dlg.wait_for()
    assert dlg.locator('.genetic-data h3').inner_text()=='Flower'
    assert dlg.locator('canvas').is_visible() and 'Alleles' in dlg.inner_text()
    p.screenshot(path=f'/tmp/plantifier34-{w}x{h}-genetics.png')
    dlg.get_by_role('button',name='Leaves',exact=True).tap()
    assert dlg.locator('.genetic-data h3').inner_text()=='Leaves'
    assert 'Inherited organ modules' in dlg.inner_text()
    dlg.get_by_role('button',name='Close genetics').tap()
    dlg.wait_for(state='detached')
    p.locator('[data-key="tab:Market"]').tap()
    slider=p.locator('#land-quantity');assert slider.get_attribute('max')=='999'
    assert 'plots owned' not in p.inner_text('#panel') and 'Custom amount' not in p.inner_text('#panel')
    p.locator('[data-key="land-preset:100"]').tap()
    p.locator('[data-key="land-preset:5"]').tap()
    p.wait_for_function("document.querySelector('#land-quantity').value==='5'")
    assert p.locator('[data-key="land-preset:5"]').get_attribute('aria-pressed')=='true'
    assert p.locator('#land-custom-buy').inner_text()=='Buy 5 plots'
    p.locator('#land-custom-buy').tap()
    p.wait_for_function("document.querySelector('#day').textContent.includes('15 plots')")
    assert slider.get_attribute('max')=='994'
    assert not errors,errors
    print(f'PASS {w}×{h}: responsive UI, genetics, stable market quantity/price and purchase',flush=True)
    p.close()
  b.close()
