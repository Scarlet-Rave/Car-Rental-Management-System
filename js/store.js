// Keeps the database file in this browser (IndexedDB). Nothing is sent anywhere.
const NAME = 'car-rental', KEY = 'database';
let blocked = false;
const openStore = () => new Promise((ok, no) => {
  const r = indexedDB.open(NAME, 1);
  r.onupgradeneeded = () => r.result.createObjectStore('files');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked'));
});
async function use(mode, fn) {
  const s = await openStore();
  try { return await new Promise((ok, no) => { const t = s.transaction('files', mode), r = fn(t.objectStore('files')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { s.close(); }
}
export const isBlocked = () => blocked;
export async function load() { try { return (await use('readonly', f => f.get(KEY))) ?? null; } catch { blocked = true; return null; } }
// Saves are queued, so a quick second change can never be overtaken by the first.
let queue = Promise.resolve();
export const save = record => (queue = queue.then(async () => { try { await use('readwrite', f => f.put(record, KEY)); blocked = false; channel?.postMessage('saved'); return true; } catch { blocked = true; return false; } }));
const channel = 'BroadcastChannel' in globalThis ? new BroadcastChannel(NAME) : null;
export const onOtherTab = fn => { if (channel) channel.onmessage = fn; };
