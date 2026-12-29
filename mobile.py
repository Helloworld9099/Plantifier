from playwright.sync_api import sync_playwright
from pathlib import Path
from os import environ
from shutil import which
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=environ.get('CHROMIUM_EXECUTABLE') or which('chromium') or '/tmp/chromium',args=['--no-sandbox','--disable-webgl'])
 p=b.new_page(viewport={'width':390,'height':844},has_touch=True)
 p.on('pageerror',lambda e:print('error',e))
 p.goto(Path('dist/index.html').resolve().as_uri())
 p.set_default_timeout(6000)
 p.locator('#scan-launcher').wait_for()
 with p.expect_file_chooser() as opened:
  p.locator('#scan-launcher').tap()
 assert opened.value.element.get_attribute('capture')=='environment'
 assert 'Observe a plant' in p.inner_text('#panel')
 assert p.locator('#scan-launcher').get_attribute('aria-pressed')=='true'
 def tap(k):p.locator('[data-key="'+k+'"]').first.tap()
 tap("tab:Lines");assert "0/480" in p.inner_text("#panel")
 tap("tab:Breed");assert not any(x in p.inner_text("#panel") for x in ["Next hybrid","Explore four generations","demo","Backcross","Try crossing"])
 tap("cross")
 tap('sow:p13');tap('tab:Settings');tap('skip:1440')
 tap('tab:Breed');p.select_option('#A','1');tap('cross')
 assert 'Generation 2' in p.inner_text('#panel')
 p.reload();tap('tab:Lines');assert "2/480" in p.inner_text("#panel");tap("lookupLine")
 assert 'Generation 2' in p.inner_text('#panel')
 assert p.locator('nav button').all_text_contents()==['Garden','Breed','Lines','Discover','Market']
 tap('tab:Market')
 assert p.locator('.land-preset').count()==4
 assert 'Seed packets' not in p.inner_text('#panel')
 slider=p.locator('#land-quantity')
 slider.fill('17');assert p.locator('#land-amount').inner_text()=='17'
 assert p.locator('#land-custom-buy').inner_text()=='Buy 17 plots'
 slider.fill('2');assert p.locator('#land-amount').inner_text()=='2'
 tap('land-preset:100');assert p.locator('#land-amount').inner_text()=='100'
 assert p.locator('#plots button').count()==10
 assert p.locator('#land-custom-buy').is_disabled()
 tap('land-preset:1');assert p.locator('#land-amount').inner_text()=='1'
 assert p.locator('#plots button').count()==10
 tap('land:custom');assert p.locator('#plots button').count()==11
 slider.fill('2');tap('land:custom');assert p.locator('#plots button').count()==13
 p.reload();p.locator('#plots button').nth(12).wait_for()
 assert p.locator('#plots button').count()==13
 print('PASS camera, breeding, journal, simplified navigation, slider, land buys and persistence')
