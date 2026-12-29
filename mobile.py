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
 def tap(k):p.locator('[data-key="'+k+'"]').first.tap()
 tap("tab:Lines");assert "Hybrid encyclopedia · 0" in p.inner_text("#panel")
 tap("tab:Breed");assert p.locator(".parent-slots section").count()==2
 assert "Primary" not in p.inner_text("#panel") or p.locator(".punnett").count()==1
 tap("cross");p.locator(".breeding-job").first.wait_for();assert "In progress" in p.inner_text("#panel")
 assert p.locator('[data-key="cross"]').is_disabled()
 p.reload();tap("tab:Breed");assert "In progress" in p.inner_text("#panel")
 tap("tab:Settings");tap("skip:60");tap("tab:Breed");assert "Ready seeds · 1" in p.inner_text("#panel")
 tap("inspect:p13");assert "Unrevealed hybrid seed" in p.inner_text("#panel")
 p.select_option("#sowplot","1");tap("sow:p13")
 tap("tab:Lines");assert "Hybrid encyclopedia · 0" in p.inner_text("#panel")
 tap("tab:Settings");tap("skip:1440");tap("tab:Lines");assert "Hybrid encyclopedia · 1" in p.inner_text("#panel")
 tap("inspect:p13");p.locator("#hybrid-name").fill("Gold Branch");tap("rename:p13");assert "Gold Branch" in p.inner_text("#panel")
 tap("tab:Breed");p.select_option("#A","1");p.select_option("#B","1");assert "Self-cross" in p.inner_text("#panel");tap("cross")
 tap("tab:Settings");tap("skip:60");tap("tab:Breed");tap("inspect:p14")
 assert "Generation 2" in p.inner_text("#panel")
 p.select_option("#sowplot","4");tap("sow:p14");tap("tab:Settings");tap("skip:1440")
 p.reload();tap("tab:Lines");assert "Hybrid encyclopedia · 2" in p.inner_text("#panel")
 tap("inspect:p14");assert "Generation 2" in p.inner_text("#panel")
 assert p.locator('nav button').all_text_contents()==['Garden','Breed','Lines','Market']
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
 tap('land:custom');p.locator('#plots button').nth(10).wait_for();assert p.locator('#plots button').count()==11
 slider.fill('2');tap('land:custom');p.locator('#plots button').nth(12).wait_for();assert p.locator('#plots button').count()==13
 p.reload();p.locator('#plots button').nth(12).wait_for()
 assert p.locator('#plots button').count()==13
 print('PASS breeding, journal, simplified navigation, slider, land buys and persistence')

 # Separate synthetic-camera browser test. Fixture results exercise the same
 # live scanner, confidence and persistence code without real hardware.
 q=b.new_page(viewport={'width':390,'height':844},has_touch=True)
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
 q.locator('#plots button').first.wait_for();q.locator('#scan-launcher').tap()
 q.locator('#live-scanner').wait_for();assert q.locator('#scan-capture').is_disabled()
 q.wait_for_function("document.querySelector('#scan-capture').disabled===false")
 assert q.locator('#scan-meter li[data-status=confirmed]').count()==7
 assert q.locator('#scan-identification').inner_text()=='Helianthus annuus'
 q.evaluate('window.__scanFixture.setSubject(1)')
 q.wait_for_function("document.querySelector('#scan-capture').disabled===true")
 q.wait_for_function("document.querySelector('#scan-capture').disabled===false && document.querySelector('#scan-identification').textContent==='Quercus alba'")
 q.locator('#scan-capture').tap();q.locator('#scan-review').wait_for()
 assert q.locator('#scan-review-name').inner_text()=='Quercus alba'
 assert q.evaluate('window.__scanFixture.stopped')
 q.locator('#scan-confirm').tap();q.locator('#live-scanner').wait_for(state='hidden')
 assert 'Quercus alba' in q.inner_text('#panel')
 q.locator('nav [data-key="tab:Lines"]').tap();assert 'Quercus alba' in q.inner_text('#panel')
 q.locator('#scan-launcher').tap();q.locator('#live-scanner').wait_for();q.wait_for_function("document.querySelector('#scan-video').readyState>=2");q.locator('#scan-close').tap()
 assert q.evaluate('window.__scanFixture.stopped')
 print('PASS live scanner: seven ranks, frame stability, movement invalidation, review, seed unlock and camera cleanup')
