"""Rendered transaction feedback, gesture zoom, reduced motion and real save checks."""
from playwright.sync_api import sync_playwright
from os import environ
from shutil import which
from pathlib import Path
import json
HTML=Path("dist/index.html").resolve().as_uri()
READ="""async()=>{const db=await new Promise((ok,no)=>{const r=indexedDB.open('pollen-garden',2);r.onsuccess=()=>ok(r.result);r.onerror=no});const state=await new Promise(ok=>{const r=db.transaction('saves').objectStore('saves').get('local');r.onsuccess=()=>ok(JSON.parse(r.result))});db.close();return state}"""
with sync_playwright() as pw:
 for fallback in (False,True):
  args=['--no-sandbox','--disable-webgl'] if fallback else ['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  browser=pw.chromium.launch(executable_path=environ.get('CHROMIUM_EXECUTABLE') or which('chromium'),args=args)
  p=browser.new_page(viewport={'width':844,'height':390},has_touch=True)
  p.on('pageerror',lambda e:print('PAGE ERROR',e,flush=True))
  p.goto(HTML)
  c=p.locator('#garden-canvas')
  p.wait_for_function("JSON.parse(document.querySelector('#garden-canvas').dataset.plotPositions||'[]').length===10")
  assert p.locator('#zoom').count()==0
  # Two-finger pinch using the same pointer event path as Android.
  session=p.context.new_cdp_session(p)
  r=c.bounding_box();x=r['x']+r['width']/2;y=r['y']+r['height']/2
  before=json.loads(c.get_attribute('data-plot-positions'))
  session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x-30,'y':y,'id':1},{'x':x+30,'y':y,'id':2}]})
  session.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x-45,'y':y,'id':1},{'x':x+45,'y':y,'id':2}]})
  session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  p.wait_for_function("(before)=>JSON.stringify(JSON.parse(document.querySelector('#garden-canvas').dataset.plotPositions))!==JSON.stringify(before)",arg=before)
  assert not p.locator('#panel').is_visible()
  c.focus();c.press('Home')
  p.wait_for_timeout(250)
  pos=json.loads(c.get_attribute('data-plot-positions'))[0];r=c.bounding_box();p.touchscreen.tap(r['x']+pos[0]*r['width'],r['y']+pos[1]*r['height'])
  p.locator('[data-key="whole"]').wait_for()
  state=p.evaluate(READ);assert state['plots'][0]['id']
  p.locator('[data-key="whole"]').tap()
  fx=p.locator('.sale-fx');fx.wait_for()
  assert fx.locator('.sale-smoke').count()==8 and fx.locator('.sale-coin').count()>=3
  # Sample an actual intermediate keyframe synchronously and resume.
  # This is deterministic even under slow software-rendered test browsers.
  assert fx.evaluate("""layer=>{const animations=layer.getAnimations({subtree:true});for(const a of animations){a.pause();a.currentTime=370}const visible=[...layer.querySelectorAll('.sale-coin')].some(x=>Number(getComputedStyle(x).opacity)>.5&&getComputedStyle(x).transform!=='none');for(const a of animations)a.play();return visible}""")
  amount=int(fx.get_attribute('data-amount'))
  state2=p.evaluate(READ);assert state2['plots'][0]['id']=='' and state2['coins']==state['coins']+amount
  fx.wait_for(state='detached')
  assert int(p.locator('#coins').inner_text().replace(',',''))==state2['coins']
  p.reload();p.wait_for_function("document.querySelector('#coins').textContent!==''")
  assert p.evaluate(READ)['coins']==state2['coins']
  assert fx.count()==0
  print('PASS', 'software' if fallback else 'WebGL', 'pinch zoom, sale smoke, arc, cleanup and exactly-once durable balance',flush=True)
  p.close()
  reduced=browser.new_page(viewport={'width':844,'height':390},has_touch=True,reduced_motion='reduce')
  reduced.goto(HTML)
  reduced.wait_for_function("JSON.parse(document.querySelector('#garden-canvas').dataset.plotPositions||'[]').length===10")
  cc=reduced.locator('#garden-canvas');r=cc.bounding_box();pos=json.loads(cc.get_attribute('data-plot-positions'))[0]
  reduced.touchscreen.tap(r['x']+pos[0]*r['width'],r['y']+pos[1]*r['height'])
  reduced.locator('[data-key="whole"]').tap()
  reduced.wait_for_function("document.querySelector('#toast').textContent.includes('Sold')")
  assert reduced.locator('.sale-fx').count()==0 and reduced.evaluate(READ)['plots'][0]['id']==''
  print('PASS reduced motion (sale succeeds without moving effects)',flush=True)
  if fallback:
   fault=browser.new_page(viewport={'width':844,'height':390},has_touch=True)
   fault.add_init_script("""window.PollenAndroid={loadGarden:()=>localStorage.fixture||'',saveGarden:s=>{if(localStorage.fail==='1')return false;localStorage.fixture=s;return true},exportSave:()=>{}}""")
   fault.goto(HTML);fault.wait_for_function("JSON.parse(document.querySelector('#garden-canvas').dataset.plotPositions||'[]').length===10")
   fc=fault.locator('#garden-canvas');r=fc.bounding_box();pos=json.loads(fc.get_attribute('data-plot-positions'))[0]
   fault.touchscreen.tap(r['x']+pos[0]*r['width'],r['y']+pos[1]*r['height'])
   before=fault.evaluate("JSON.parse(localStorage.fixture)")
   fault.evaluate("localStorage.fail='1'")
   fault.locator('[data-key="whole"]').tap()
   fault.wait_for_function("document.querySelector('#status').textContent.includes('Local save unavailable')")
   assert fault.locator('.sale-fx').count()==0
   after=fault.evaluate("JSON.parse(localStorage.fixture)")
   assert before==after and after['plots'][0]['id']
   print('PASS failed sale save creates no smoke/coins or balance change',flush=True)
  browser.close()
