import { type Garden, decode } from "./game";
const db = new Promise<IDBDatabase>((ok, no) => {
  let r = indexedDB.open("pollen-garden", 2);
  r.onupgradeneeded = () => {
    if (!r.result.objectStoreNames.contains("saves"))
      r.result.createObjectStore("saves");
  };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
export async function load(): Promise<Garden | undefined> {
  let conn = await db;
  let text = await new Promise<string>((ok, no) => {
    let r = conn.transaction("saves").objectStore("saves").get("local");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  if (text) return decode(text);
}
export async function save(s: Garden) {
  let text = JSON.stringify(s),
    conn = await db;
  await new Promise<void>((ok, no) => {
    let tx = conn.transaction("saves", "readwrite");
    tx.objectStore("saves").put(text, "local");
    tx.oncomplete = () => ok();
    tx.onabort = () => no(tx.error);
  });
}
