import { type Garden, decode } from "./game";

type NativeStore = { loadGarden():string; saveGarden(text:string):boolean };
function nativeStore():NativeStore|undefined {
  const bridge=(globalThis as any).PollenAndroid;
  return typeof bridge?.loadGarden==="function"&&typeof bridge?.saveGarden==="function"?bridge:undefined;
}
let dbPromise:Promise<IDBDatabase>|undefined;
function database(){
 return dbPromise??=new Promise<IDBDatabase>((ok,no)=>{
  const r=indexedDB.open("pollen-garden",2);
  r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains("saves"))r.result.createObjectStore("saves")};
  r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error??Error("Local database unavailable"));
  r.onblocked=()=>no(Error("Local database blocked"));
 });
}
async function readBrowser():Promise<string|undefined>{
 const conn=await database();
 return new Promise((ok,no)=>{
  const r=conn.transaction("saves").objectStore("saves").get("local");
  r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);
 });
}
/** Native snapshot is authoritative once present. Never silently replace a
 * corrupt native save with the older migration source. */
export async function load():Promise<Garden|undefined>{
 const backend=nativeStore();
 if(backend){
  const text=backend.loadGarden();
  if(typeof text!=="string"||text.startsWith("!"))throw Error("Native garden could not be read");
  if(text!=="")return decode(text);
 }
 const text=await readBrowser();
 return text===undefined?undefined:decode(text);
}
/** One entire snapshot: timestamp, jobs, coins, seed IDs and rewards commit
 * together. The Android bridge synchronously fsyncs and atomically replaces
 * its private file. Browser fallback waits for the IndexedDB commit. */
export async function save(s:Garden):Promise<string>{
 const text=JSON.stringify(s);
 const backend=nativeStore();
 if(backend){
  if(backend.saveGarden(text)!==true)throw Error("Local snapshot was not committed");
  return text;
 }
 const conn=await database();
 await new Promise<void>((ok,no)=>{
  let tx:IDBTransaction;
  try{tx=conn.transaction("saves","readwrite",{durability:"strict"})}
  catch{tx=conn.transaction("saves","readwrite")}
  tx.oncomplete=()=>ok();tx.onabort=()=>no(tx.error??Error("Save aborted"));tx.onerror=()=>no(tx.error??Error("Save failed"));
  tx.objectStore("saves").put(text,"local");
 });
 return text;
}
