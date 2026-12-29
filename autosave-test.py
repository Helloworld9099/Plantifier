"""Regression against the production HTML: browser IDB migration, synchronous
native-equivalent storage fixture, crashed target closure, time advance, and failed writes.
The native AtomicFile itself still requires an Android device for runtime testing."""
from playwright.sync_api import sync_playwright, Error
from pathlib import Path
from os import environ
from shutil import which

HTML=Path(environ.get("APP_HTML","dist/index.html")).resolve().as_uri()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=environ.get("CHROMIUM_EXECUTABLE") or which("chromium") or "/tmp/chromium",args=["--no-sandbox","--disable-webgl"])
    ctx=browser.new_context(viewport={"width":844,"height":390},has_touch=True)
    p=ctx.new_page();p.goto(HTML);p.set_default_timeout(12000)
    def tap(k):p.locator('[data-key="'+k+'"]').first.tap()
    p.wait_for_function("document.querySelector('#day').textContent.includes('10 plots')")
    # Existing v3 garden saved by the prior IndexedDB implementation.
    tap("tab:Market");tap("land:custom")
    p.wait_for_function("document.querySelector('#day').textContent.includes('11 plots')")
    old=p.evaluate("""async()=>{const db=await new Promise((ok,no)=>{const r=indexedDB.open('pollen-garden',2);r.onsuccess=()=>ok(r.result);r.onerror=no});return await new Promise(ok=>{const r=db.transaction('saves').objectStore('saves').get('local');r.onsuccess=()=>ok(JSON.parse(r.result))})}""")
    assert len(old["plots"])==11
    p.close()
    ctx.add_init_script(script="""(()=>{
      const actual=Date.now();
      Date.now=()=>Number(globalThis.__fixtureNow??actual);
      window.PollenAndroid={
       loadGarden:()=>localStorage.getItem('fixture-native-garden')||'',
       saveGarden:text=>{if(localStorage.getItem('fixture-fail')==='1')return false;localStorage.setItem('fixture-native-garden',text);return true},
       exportSave:()=>{}
      };
    })()""")
    clock=old["stamp"]
    control=browser.new_browser_cdp_session()
    def open_page():
        q=ctx.new_page();q.add_init_script("globalThis.__fixtureNow="+str(clock));q.goto(HTML);q.set_default_timeout(12000);q.locator("#garden-canvas").wait_for();q.wait_for_function("document.querySelector('#day').textContent.includes('plots')");return q
    def state():
        return p.evaluate("JSON.parse(localStorage.getItem('fixture-native-garden'))")
    def crash():
        # Close the browser target directly rather than invoking an in-app save
        # or graceful navigation. Advance the mocked clock only for the new page.
        session=ctx.new_cdp_session(p)
        target=session.send("Target.getTargetInfo")["targetInfo"]["targetId"]
        assert control.send("Target.closeTarget",{"targetId":target})["success"]
    p=open_page()
    p.wait_for_function("document.querySelector('#day').textContent.includes('11 plots')")
    migrated=state();print("migration",flush=True)
    assert migrated["coins"]==old["coins"] and len(migrated["plots"])==11
    tap("tab:Breed");p.locator("#breed-picker").wait_for();
    for i in [0,9]:
        c=p.locator("#garden-canvas");p.wait_for_function("(i)=>JSON.parse(document.querySelector('#garden-canvas').dataset.plotPositions||'[]').length>i",arg=i);x,y=c.evaluate("(c,i)=>JSON.parse(c.dataset.plotPositions)[i]",i);box=c.bounding_box();p.touchscreen.tap(box["x"]+x*box["width"],box["y"]+y*box["height"])
    tap("cross");p.locator(".breeding-job").first.wait_for()
    begun=state();assert len(begun["breedingJobs"])==1
    job=begun["breedingJobs"][0];job_id=job["id"];coins=begun["coins"];count=begun["counts"][1]
    assert job_id not in begun["seeds"]
    clock=begun["stamp"]+3600000
    crash();p=open_page()
    complete=state();print("offline completion",flush=True);assert complete["coins"]==coins and not complete["breedingJobs"]
    assert complete["seeds"].count(job_id)==1 and complete["counts"][1]==count+1
    # Reopen at same clock and after rollback: do not duplicate any seed.
    crash();p=open_page()
    assert state()["seeds"].count(job_id)==1
    clock=complete["stamp"]-60000
    crash();p=open_page()
    assert state()["stamp"]==complete["stamp"] and state()["seeds"].count(job_id)==1
    tap("tab:Breed");tap("breed-jobs");tap("inspect:"+job_id);p.select_option("#sowplot","1");tap("sow:"+job_id)
    p.wait_for_function("document.querySelector('#panel small').textContent==='Plot 2'")
    planted=state();assert planted["plots"][1]["id"]==job_id and job_id not in planted["seeds"]
    clock=planted["stamp"]+86400000
    crash();p=open_page();grown=state();print("offline growth",flush=True)
    assert grown["plots"][1]["growth"]>=.78 and grown["plants"][job_id]["discovered"]
    points=grown["points"]
    crash();p=open_page()
    assert state()["points"]==points and state()["seeds"].count(job_id)==0
    # A failed save must not show extra land or deduct money.
    tap("tab:Market");before=state()
    p.evaluate("localStorage.setItem('fixture-fail','1')")
    tap("land:custom")
    p.wait_for_function("document.querySelector('#status').textContent.includes('Local save unavailable')")
    assert str(len(before["plots"]))+" plots" in p.locator("#day").text_content()
    assert state()==before
    p.evaluate("localStorage.removeItem('fixture-fail')")
    crash();p=open_page()
    assert state()["coins"]==before["coins"] and len(state()["plots"])==len(before["plots"])
    # A corrupt native snapshot must not silently load/overwrite stale IDB.
    p.evaluate("localStorage.setItem('fixture-native-garden','!unreadable')")
    crash();p=open_page()
    p.wait_for_function("document.querySelector('#status').textContent.includes('Local save unavailable')")
    assert p.evaluate("localStorage.getItem('fixture-native-garden')")=="!unreadable"
    print("PASS: IndexedDB migration, interrupted breeding, exact-once seed, rollback clock, offline maturity and discovery, failed-save rollback, corrupt save protection")
    browser.close()
