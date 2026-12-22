// World save in IndexedDB; small settings in localStorage. Both fall back to memory when the browser blocks storage.
const mem = new Map();
export const store = { get: k => { try { return localStorage.getItem('kabza2.' + k) ?? mem.get(k) ?? null; } catch { return mem.get(k) ?? null; } }, set: (k, v) => { mem.set(k, v); try { localStorage.setItem('kabza2.' + k, v); return true; } catch { return false; } }, del: k => { mem.delete(k); try { localStorage.removeItem('kabza2.' + k); } catch { /* blocked */ } } };
let db = null, kind = 'none';
const open = () => new Promise((ok, no) => { const r = indexedDB.open('kabza-run', 1); r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); });
const run = (mode, f) => new Promise((ok, no) => { const t = db.transaction('s', mode), q = f(t.objectStore('s')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); });
export const saves = {
  get kind() { return kind; },
  async init() { try { db = await Promise.race([open(), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 2500))]); kind = 'db'; } catch { kind = store.set('probe', '1') ? 'local' : 'memory'; } return kind; },
  async get(k) { try { if (kind === 'db') return await run('readonly', s => s.get(k)) ?? null; const v = store.get(k); return v ? JSON.parse(v) : null; } catch { return null; } },
  async set(k, v) { try { if (kind === 'db') { await run('readwrite', s => s.put(v, k)); return true; } return store.set(k, JSON.stringify(v)); } catch { return false; } },
  async del(k) { try { if (kind === 'db') await run('readwrite', s => s.delete(k)); } catch { /* nothing to delete */ } store.del(k); },
};
