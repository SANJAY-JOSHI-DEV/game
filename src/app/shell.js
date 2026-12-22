// The page as an app: full screen, installing, offline files, updates and keeping the screen on. Knows nothing about the game.
const doc = document, root = doc.documentElement, nav = navigator, params = new URLSearchParams(location.search);
const embedded = (() => { try { return window.top !== window; } catch { return true; } })(), ios = /iPhone|iPad|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
// Read once at the start: later on, an ordinary tab in full screen looks the same to the browser.
const asApp = nav.standalone === true || ['standalone', 'fullscreen', 'minimal-ui'].some(m => matchMedia(`(display-mode: ${m})`).matches);
let offer = null, installed = false, reg = null, lock = null, want = false; const subs = new Set(), tell = what => { for (const f of subs) f(what); };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; tell('install'); });
addEventListener('appinstalled', () => { offer = null; installed = true; tell('installed'); });
for (const n of ['fullscreenchange', 'webkitfullscreenchange']) doc.addEventListener(n, () => tell('full'));

export const shell = {
  on: f => subs.add(f), asApp, ios, embedded,
  // ---- full screen
  get full() { return !!(doc.fullscreenElement || doc.webkitFullscreenElement); },
  get canFull() { return !!(root.requestFullscreen || root.webkitRequestFullscreen) && (doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled) !== false; },
  /** Must be called from a tap. Resolves to true when the page is now in the wanted state. */
  async setFull(v) {
    if (v === shell.full) return true; if (v && !shell.canFull) return false;
    try { if (v) await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen()); else await (doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen()); return true; } catch { return false; }
  },
  /** Browsers only allow this in full screen or in the installed app. */
  async turn(way) { const o = screen.orientation; if (!o?.lock) return false; try { if (way === 'auto') o.unlock(); else await o.lock(way); return true; } catch { return false; } },
  // ---- install
  /** 'app' running as an app, 'done' just installed, 'ready' one tap away, otherwise which instructions to show. */
  get install() { return asApp ? 'app' : installed ? 'done' : offer ? 'ready' : embedded ? 'embedded' : ios ? 'ios' : matchMedia('(pointer: coarse)').matches ? 'phone' : 'desktop'; },
  async ask() { if (!offer) return false; const e = offer; offer = null; e.prompt(); const r = await e.userChoice; if (r.outcome === 'accepted') nav.storage?.persist?.().catch(() => {}); tell('install'); return r.outcome === 'accepted'; },
  // ---- offline files and updates
  get offline() { return !!reg?.active; }, get update() { return !!reg?.waiting; },
  async register() {
    if (!('serviceWorker' in nav) || embedded || !window.isSecureContext || (params.has('debug') && !params.has('sw'))) return false;
    try {
      const first = !nav.serviceWorker.controller; reg = await nav.serviceWorker.register('sw.js'); const watch = w => w?.addEventListener('statechange', () => { if (w.state === 'installed' && nav.serviceWorker.controller) tell('update'); if (w.state === 'activated') tell('offline'); }); watch(reg.installing); reg.addEventListener('updatefound', () => watch(reg.installing)); if (reg.waiting && !first) tell('update');
      nav.serviceWorker.ready.then(r => r.active?.postMessage({ t: 'keep', urls: performance.getEntriesByType('resource').map(e => e.name) })); return true;
    } catch { return false; }
  },
  /** Switches to the new version and reloads. */
  renew() { if (!reg?.waiting) return false; nav.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); reg.waiting.postMessage({ t: 'go' }); return true; },
  /** Stores every file for playing without a connection. onStep(done, total). */
  save(onStep) { return new Promise(ok => { const w = reg?.active; if (!w) { ok(false); return; } const c = new MessageChannel(); c.port1.onmessage = ({ data }) => { onStep(data.n, data.of); if (data.end) ok(data.end === 'ok'); }; w.postMessage({ t: 'all' }, [c.port2]); }); },
  // ---- screen stays on while playing
  async awake(v) { want = v; if (!v) { lock?.release().catch(() => {}); lock = null; return; } if (lock || doc.hidden || !nav.wakeLock) return; try { lock = await nav.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); if (!want) shell.awake(false); } catch { lock = null; } },
};
doc.addEventListener('visibilitychange', () => { if (!doc.hidden && want) shell.awake(true); });
