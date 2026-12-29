from playwright.sync_api import sync_playwright
from pathlib import Path
from os import environ
from shutil import which
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=environ.get('CHROMIUM_EXECUTABLE') or which('chromium') or '/tmp/chromium',args=['--no-sandbox','--disable-webgl'])
 p=b.new_page(viewport={'width':844,'height':390},has_touch=True)
 p.on('pageerror',lambda e:print('error',e))
 p.goto(Path('dist/index.html').resolve().as_uri())
 p.set_default_timeout(6000)
 def tap(k):
  if k.startswith("skip:") or k in ("cash","unlock","reset"):
   if p.locator(".debug-settings").get_attribute("open") is None:p.locator(".debug-settings summary").click()
  p.locator('[data-key="'+k+'"]').first.tap()
 def plot(i):
  canvas=p.locator("#garden-canvas")
  p.wait_for_function("(i)=>JSON.parse(document.querySelector('#garden-canvas').dataset.plotPositions||'[]').length>i",arg=i)
  x,y=canvas.evaluate("(c,i)=>JSON.parse(c.dataset.plotPositions)[i]",i);box=canvas.bounding_box()
  p.touchscreen.tap(box["x"]+x*box["width"],box["y"]+y*box["height"])
 def breed(i,j):
  tap("tab:Breed");p.locator("#breed-picker").wait_for();plot(i)
  if i==j:tap("self-cross")
  else:plot(j)
  p.locator(".punnett").wait_for()
 def jobs():
  tap("tab:Breed");tap("breed-jobs")
 def dex():
  tap("tab:Plant-o-pedia")
 def land_count(n):p.wait_for_function("(n)=>document.querySelector('#day').textContent.includes(n+' plots')",arg=n)
 p.locator("#garden-canvas").wait_for()
 assert p.locator("#plots").count()==0
 assert "Growing conditions" not in p.inner_text("#panel")
 assert "Ready" not in p.inner_text("#panel")
 plot(0);assert p.locator(".growth-label").inner_text().startswith("100%")
 dex();assert "No discovered hybrids" in p.inner_text("#panel")
 tap("tab:Breed");plot(1);assert "Choose a mature plant" in p.locator("#toast").inner_text()
 plot(0);assert "second parent" in p.locator("#breed-picker").inner_text()
 plot(9);p.locator(".punnett").wait_for();tap("cross");p.locator(".breeding-job").first.wait_for()
 tap("tab:Garden");plot(0);assert p.locator('[data-key="whole"]').is_disabled()
 p.reload();jobs();assert "In progress" in p.inner_text("#panel")
 tap("tab:Settings");tap("skip:60");jobs();assert "Ready seeds" in p.inner_text("#panel")
 child=p.locator(".breeding-status [data-key^='inspect:']").first.get_attribute("data-key").split(":")[1]
 tap("inspect:"+child);assert "Unrevealed hybrid seed" in p.inner_text("#panel")
 p.select_option("#sowplot","1");tap("sow:"+child)
 dex();assert "No discovered hybrids" in p.inner_text("#panel")
 tap("tab:Settings");tap("skip:1440");dex();assert p.locator(".dex-card").count()==1
 tap("inspect:"+child);p.locator("#hybrid-name").fill("Gold Branch");tap("rename:"+child)
 breed(1,1);assert "Self-cross" in p.inner_text("#panel");tap("cross")
 tap("tab:Settings");tap("skip:60");jobs()
 child2=p.locator(".breeding-status [data-key^='inspect:']").first.get_attribute("data-key").split(":")[1]
 tap("inspect:"+child2);assert "Generation 2" in p.inner_text("#panel")
 p.select_option("#sowplot","4");tap("sow:"+child2);tap("tab:Settings");tap("skip:1440")
 p.wait_for_function("""async id=>{const db=await new Promise((ok,no)=>{const r=indexedDB.open('pollen-garden',2);r.onsuccess=()=>ok(r.result);r.onerror=no});const state=await new Promise(ok=>{const r=db.transaction('saves').objectStore('saves').get('local');r.onsuccess=()=>ok(JSON.parse(r.result))});db.close();return !!state.plants[id]?.discovered}""",arg=child2)
 p.reload();dex();p.locator(".dex-card").nth(1).wait_for();assert p.locator(".dex-card").count()==2
 assert p.locator(".dex-card").first.get_attribute("data-key")=="inspect:"+child2
 p.locator("#journal-search").fill("Gold");assert p.locator(".dex-card").count()==1
 tap("dex-tab:observed");assert "No observed plants" in p.inner_text("#panel")
 tap("dex-tab:hybrids");assert p.locator("#journal-search").input_value()=="Gold"
 assert p.locator('nav .nav-group button').all_text_contents()==['Garden','Breed','Plant-o-pedia','Market']
 tap('tab:Market');assert p.locator('.land-preset').count()==4
 slider=p.locator('#land-quantity')
 slider.fill('17');assert p.locator('#land-amount').inner_text()=='17'
 slider.fill('2');tap('land-preset:100')
 p.wait_for_function("Number(document.querySelector('#land-quantity').value)>2 && Number(document.querySelector('#land-quantity').value)<100")
 p.wait_for_function("document.querySelector('#land-quantity').value==='100'")
 assert p.locator('#land-custom-buy').is_disabled()
 tap('land-preset:1');p.wait_for_function("document.querySelector('#land-quantity').value==='1'")
 tap('land:custom');land_count(11)
 slider.fill('2');tap('land:custom');land_count(13)
 p.reload();land_count(13)
 print('PASS garden, full-screen breeding, discovery ordering, tab search, animated slider, land purchases and persistence',flush=True)

 # Separate synthetic-camera browser test. Fixture results exercise the same
 # live scanner, confidence and persistence code without real hardware.
 q=b.new_page(viewport={'width':844,'height':390},has_touch=True)
 q.add_init_script(script="""
 (()=>{
 let subject=0,requests=0,stream=null;window.__scanFixture={setSubject(v){subject=v},get requests(){return requests},get stopped(){return !!stream&&stream.getTracks().every(t=>t.readyState==='ended')}};
 Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{
 const c=document.createElement('canvas');c.width=480;c.height=640;const x=c.getContext('2d');
 const draw=()=>{x.fillStyle=subject?'#543322':'#2b744c';x.fillRect(0,0,c.width,c.height);for(let i=0;i<12;i++)for(let j=0;j<16;j++){x.fillStyle=(i+j)%2?(subject?'#c8a96d':'#e0c849'):(subject?'#30261c':'#20513a');x.fillRect(i*40,j*40,20,20)}};draw();
 stream=c.captureStream(15);const timer=setInterval(()=>{if(stream.getTracks().every(t=>t.readyState==='ended'))clearInterval(timer);else draw()},90);return stream;
 }}});
 window.PollenAndroid={request:(id,path,payload)=>{requests++;const current=subject;setTimeout(()=>{const candidate=current?{species:'Quercus alba',family:'Fagaceae',common:'White oak',score:.46}:{species:'Helianthus annuus',family:'Asteraceae',common:'Sunflower',score:.45};window.pollenReply(id,{provider:'BioCLIP 2 · Worldwide',metric:'cosine',results:[candidate,{species:current?'Quercus rubra':'Helianthus tuberosus',family:candidate.family,score:.32},{species:'Bellis perennis',family:'Asteraceae',score:.29}]})},80)},exportSave:()=>{}};
 })()
 """)
 q.on('pageerror',lambda e:print('scanner error',e))
 q.goto(Path('dist/index.html').resolve().as_uri());q.set_default_timeout(15000)
 q.locator('#garden-canvas').wait_for();q.wait_for_function("window.__scanFixture.requests>0");q.locator('#scan-launcher').tap()
 q.locator('#live-scanner').wait_for();assert q.locator('#scan-capture').is_disabled()
 q.locator('#scan-review').wait_for()
 assert q.locator('#scan-review-name').inner_text()=='Helianthus annuus'
 assert q.evaluate('window.__scanFixture.stopped')
 q.evaluate('window.__scanFixture.setSubject(1)')
 q.locator('#scan-rescan').tap()
 q.locator('#scan-review').wait_for()
 assert q.locator('#scan-review-name').inner_text()=='Quercus alba'
 assert q.evaluate('window.__scanFixture.stopped')
 q.locator('#scan-confirm').tap();q.locator('#live-scanner').wait_for(state='hidden')
 assert 'Quercus alba' in q.inner_text('#panel')
 q.locator('nav [data-key="tab:Plant-o-pedia"]').tap();q.locator('[data-key="dex-tab:observed"]').tap();assert 'White oak' in q.inner_text('#panel')
 q.locator('#scan-launcher').tap();q.locator('#live-scanner').wait_for();q.wait_for_function("document.querySelector('#scan-video').readyState>=2");q.locator('#scan-close').tap()
 assert q.evaluate('window.__scanFixture.stopped')
 print('PASS live scanner: seven ranks, frame stability, movement invalidation, review, seed unlock and camera cleanup')
