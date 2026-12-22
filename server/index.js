// Cloudflare Worker: gives out the game's files and runs one Durable Object per online room.
import { DurableObject } from 'cloudflare:workers';
import { Room, ROOM_SIZE, STEP } from '../src/core/room.js';
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const PIECE = 500_000, KEEP = 30 * 864e5, SAVE_EVERY = 30e3;

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url); if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(req); if (pathname === '/api/ok') return json({ game: 'kabza-kar' });
    if (pathname === '/api/room' && req.method === 'POST') { for (let i = 0; i < 12; i++) { const code = String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000); if (await env.ROOMS.getByName(code).make()) return json({ code }); } return json({ error: 'No free code' }, 503); }
    const m = pathname.match(/^\/api\/room\/(\d{6})(\/ws)?$/); if (!m) return json({ error: 'Not found' }, 404); const room = env.ROOMS.getByName(m[1]); return m[2] ? room.fetch(req) : json(await room.info());
  },
};

export class KabzaRoom extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.socks = new Map(); this.next = 1; this.room = null; this.loading = null; }
  /** True when this code was free and is now a room. */
  async make() { if (await this.ctx.storage.get('made')) return false; await this.ctx.storage.put('made', Date.now()); await this.ctx.storage.setAlarm(Date.now() + KEEP); return true; }
  async info() { return { exists: !!(await this.ctx.storage.get('made')), people: this.room?.people || 0, size: ROOM_SIZE }; }
  async fetch(req) {
    if (req.headers.get('upgrade') !== 'websocket') return json({ error: 'Expected a WebSocket' }, 426); const [client, ws] = Object.values(new WebSocketPair()); ws.accept(); const id = 's' + this.next++, reply = new Response(null, { status: 101, webSocket: client }); this.socks.set(id, ws);
    const gone = () => { if (!this.socks.delete(id)) return; this.room?.leave(id); if (!this.socks.size) this.sleep(); }; ws.addEventListener('close', () => { try { ws.close(); } catch { /* already closed */ } gone(); }); ws.addEventListener('error', gone);
    if (!(await this.ctx.storage.get('made'))) { this.shut(id, 'gone'); return reply; } await (this.loading ||= this.wake()); let open = false;
    ws.addEventListener('message', e => { if (typeof e.data !== 'string' || e.data.length > 30000 || !this.room) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m?.t === 'open') { if (!open) { open = true; this.room.open(id, m); } } else if (open) this.room.message(id, m); }); return reply;
  }
  shut(id, why) { const ws = this.socks.get(id); this.socks.delete(id); try { ws?.close(4000, why); } catch { /* already closed */ } if (!this.socks.size && this.room) this.sleep(); }
  async wake() {
    const n = await this.ctx.storage.get('pieces'); let save; if (n) { let s = ''; for (let i = 0; i < n; i++) s += await this.ctx.storage.get('save' + i); save = JSON.parse(s); }
    this.room = new Room({ save, send: (id, text) => { try { this.socks.get(id)?.send(text); } catch { /* closing */ } }, close: (id, why) => this.shut(id, why) }); let at = Date.now(), left = 0, saved = at;
    this.timer = setInterval(() => { const now = Date.now(); left = Math.min(left + (now - at) / 1000, .4); at = now; try { while (left >= STEP) { left -= STEP; this.room.step(); } } catch (e) { left = 0; console.error('step', e?.stack || e); } if (now - saved > SAVE_EVERY) { saved = now; this.keep(); } }, 1000 * STEP);
  }
  /** The world stands still while nobody is in the room: save, stop the clock and let the object be put away. */
  sleep() { clearInterval(this.timer); if (!this.room) return; this.keep(); this.room = null; this.loading = null; }
  keep() { const s = JSON.stringify(this.room.save()), o = {}; let n = 0; for (let i = 0; i < s.length; i += PIECE) o['save' + n++] = s.slice(i, i + PIECE); o.pieces = n; const S = this.ctx.storage; this.ctx.waitUntil(Promise.all([S.put(o), S.setAlarm(Date.now() + KEEP)]).catch(e => console.error('save', e?.stack || e))); }
  /** A room nobody opened for 30 days is deleted. */
  async alarm() { if (this.socks.size) await this.ctx.storage.setAlarm(Date.now() + KEEP); else await this.ctx.storage.deleteAll(); }
}
