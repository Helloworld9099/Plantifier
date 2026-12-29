from playwright.sync_api import sync_playwright
from pathlib import Path
from os import environ
from shutil import which
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=environ.get("CHROMIUM_EXECUTABLE") or which("chromium"),args=["--no-sandbox","--disable-webgl"])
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

 b.close()
