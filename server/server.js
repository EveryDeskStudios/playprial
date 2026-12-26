// Prial game server: deals the cards, keeps every hand secret, and serves the game itself.
//   node server/server.js        (PORT defaults to 8080)
import { createServer } from 'node:http'; import { readFileSync, readdirSync } from 'node:fs'; import { randomBytes, createHash } from 'node:crypto'; import { gzipSync } from 'node:zlib';
import { join, extname, relative, sep } from 'node:path'; import { fileURLToPath } from 'node:url'; import { networkInterfaces } from 'node:os';
import { WebSocketServer } from 'ws'; import { Host, freeAnimal, TURN_MS } from '../www/js/host.js'; import { newCode, cleanName, clampRules } from '../www/js/net.js';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'www'), PORT = +process.env.PORT || 8080, TURN = +process.env.TURN_MS || TURN_MS, PACE = +process.env.PACE || 1, MAX_ROOMS = +process.env.MAX_ROOMS || 500, MAX_SOCKETS = +process.env.MAX_SOCKETS || 2000;

// ---------------------------------------------------------------- the web page
// Every file is read once at start-up and served from memory, compressed. Nothing outside www can be asked for.
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' };
const files = new Map(), walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : e.isFile() ? [join(d, e.name)] : []);
const raw = walk(ROOT).filter(f => TYPE[extname(f)]).sort().map(f => ['/' + relative(ROOT, f).split(sep).join('/'), readFileSync(f)]);
const VERSION = raw.reduce((h, [n, b]) => h.update(n).update(b), createHash('sha256')).digest('hex').slice(0, 12);
for (let [name, body] of raw) {
  if (name === '/sw.js') body = Buffer.from(String(body).replace('__VERSION__', VERSION));
  const type = TYPE[extname(name)], text = /text|json/.test(type); files.set(name, { body, type, gz: text ? gzipSync(body, { level: 9 }) : null, tag: '"' + createHash('sha256').update(body).digest('base64url').slice(0, 20) + '"' });
}
files.set('/', files.get('/index.html'));
const SAFE = { ...(process.env.PUBLIC ? {} : { 'x-robots-tag': 'noindex' }), 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'" };
const http = createServer((q, s) => {
  let p = '/'; try { p = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { /* treated as not found below */ p = ''; }
  if (p === '/health') { s.writeHead(200, { 'cache-control': 'no-store', 'access-control-allow-origin': '*' }); return s.end('ok'); }
  const f = q.method === 'GET' || q.method === 'HEAD' ? files.get(p) : null; if (!f) { s.writeHead(404, SAFE); return s.end('Not found'); }
  const head = { ...SAFE, 'content-type': f.type, 'cache-control': 'no-cache', etag: f.tag, vary: 'accept-encoding' };
  if (q.headers['if-none-match'] === f.tag) { s.writeHead(304, head); return s.end(); }
  const zip = f.gz && /\bgzip\b/.test(q.headers['accept-encoding'] || ''), b = zip ? f.gz : f.body; if (zip) head['content-encoding'] = 'gzip'; head['content-length'] = b.length; s.writeHead(200, head); s.end(q.method === 'HEAD' ? undefined : b);
});

// ---------------------------------------------------------------- the tables
const rooms = new Map(), wss = new WebSocketServer({ server: http, maxPayload: 2048 });
const tx = (ws, m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
class Room {
  constructor(code, m) {
    this.code = code; this.people = new Map(); this.started = false; this.idle = Date.now();
    this.host = new Host({ rules: clampRules(m.rules), seats: Math.max(2, Math.min(8, m.seats | 0 || 5)), skill: Math.max(0, Math.min(1, +m.skill || .85)), bots: m.bots !== false, turnMs: TURN, pace: PACE, onView: (id, v) => tx(this.people.get(id)?.ws, { t: 'view', v }) });
    this.host.onGone = id => { this.people.delete(id); this.pass(id); this.lobby(); };
  }
  join(ws, m) {
    if (this.people.size >= this.host.seats) return tx(ws, { t: 'err', m: 'That table is full.', fatal: true });
    const id = 'h' + randomBytes(4).toString('hex'), p = { id, ws, name: cleanName(m.name), av: freeAnimal(m.av, [...this.people.values()].map(x => x.av)), token: randomBytes(18).toString('base64url') }; this.people.set(id, p); ws.room = this; ws.pid = id;
    this.owner ??= id; tx(ws, { t: 'hi', code: this.code, token: p.token }); p.seated = this.host.addHuman(id, p.name, p.av); this.lobby();
  }
  back(ws, m) {
    const p = [...this.people.values()].find(x => x.token === m.token); if (!p) return tx(ws, { t: 'err', m: 'Your seat was given up while you were away.', fatal: true, again: true });
    if (p.ws && p.ws !== ws) { p.ws.room = null; p.ws.close(4001, 'Seat taken over'); } p.ws = ws; ws.room = this; ws.pid = p.id; tx(ws, { t: 'hi', code: this.code, token: p.token }); this.host.setOnline(p.id, true); this.lobby();
  }
  pass(id) { if (this.owner === id) this.owner = this.people.keys().next().value; }                  // the next person can start the game
  lobby() { const people = [...this.people.values()].map(x => ({ n: x.name, a: x.av })); for (const p of this.people.values()) tx(p.ws, { t: 'lobby', code: this.code, people, host: p.id === this.owner, seats: this.host.seats, started: this.started }); }
  leave(id) { this.people.delete(id); this.host.removeHuman(id); this.pass(id); this.lobby(); if (!this.people.size) this.close(); }
  close() { this.host.stop(); rooms.delete(this.code); for (const p of this.people.values()) { tx(p.ws, { t: 'err', m: 'This table was closed because nobody was playing.', fatal: true }); if (p.ws) p.ws.room = null; } }
}
wss.on('connection', ws => {
  if (wss.clients.size > MAX_SOCKETS) return ws.close(1013, 'Busy');
  ws.alive = true; ws.budget = 20; ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {});
  ws.on('message', data => {
    if (--ws.budget < 0) return ws.close(1008, 'Too many messages'); let m; try { m = JSON.parse(data); } catch { return; } if (!m || typeof m !== 'object' || m.t === '.') return; const r = ws.room; if (r) r.idle = Date.now();
    if (m.t === 'open' && !r) { if (rooms.size >= MAX_ROOMS) return tx(ws, { t: 'err', m: 'The server is full. Try again soon.', fatal: true }); let c; do c = newCode(); while (rooms.has(c)); const n = new Room(c, m); rooms.set(c, n); n.join(ws, m); }
    else if ((m.t === 'join' || m.t === 'back') && !r) { const n = rooms.get(String(m.code).toUpperCase()); if (!n) return tx(ws, { t: 'err', m: 'That table is no longer open.', fatal: true }); m.t === 'join' ? n.join(ws, m) : n.back(ws, m); }
    else if (m.t === 'start' && r && r.owner === ws.pid && !r.started) { if (!r.host.bots && r.people.size < 2) return tx(ws, { t: 'err', m: 'You need at least two people, or let bots fill the seats.' }); r.started = true; r.lobby(); r.host.start(); }
    else if (m.t === 'act' && r?.started && m.a && typeof m.a === 'object' && m.a.t !== 'next') r.host.act(ws.pid, { t: String(m.a.t), v: m.a.v });
    else if (m.t === 'leave' && r) { ws.room = null; r.leave(ws.pid); }
  });
  ws.on('close', () => { const r = ws.room; if (!r) return; const p = r.people.get(ws.pid); if (!p || p.ws !== ws) return; p.ws = null; if (r.started) r.host.setOnline(p.id, false); else setTimeout(() => { if (r.people.get(p.id) === p && !p.ws) r.leave(p.id); }, 60000).unref(); });
});
setInterval(() => { for (const ws of wss.clients) ws.budget = Math.min(20, ws.budget + 8); }, 1000).unref();
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); if (ws.room) tx(ws, { t: '.' }); }
  for (const r of rooms.values()) { for (const p of r.people.values()) if (p.seated === 'later') p.seated = r.host.addHuman(p.id, p.name, p.av) || 'later'; if (Date.now() - r.idle > 20 * 60000 || ![...r.people.values()].some(p => p.ws) && Date.now() - r.idle > 120000) r.close(); }
}, 5000).unref();
http.listen(PORT, () => { console.log(`Prial is running (version ${VERSION}):\n  This computer   http://localhost:${PORT}`); for (const l of Object.values(networkInterfaces()).flat()) if (l.family === 'IPv4' && !l.internal) console.log(`  Phones on Wi-Fi http://${l.address}:${PORT}`); });
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => process.exit(0));
