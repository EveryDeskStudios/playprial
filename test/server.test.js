import test from 'node:test'; import assert from 'node:assert/strict'; import { spawn } from 'node:child_process'; import { readdirSync } from 'node:fs'; import WebSocket from 'ws';
const PORT = 8123, wait = ms => new Promise(r => setTimeout(r, ms));
const client = () => new Promise(r => { const w = new WebSocket('ws://localhost:' + PORT), c = { w, views: [], send: m => w.send(typeof m === 'string' ? m : JSON.stringify(m)) }; w.on('message', d => { const m = JSON.parse(d); c[m.t] = m; if (m.t === 'view') c.views.push(m.v); }); w.on('open', () => r(c)); w.on('close', () => { c.closed = true; }); });
const until = async (f, ms = 9000) => { const e = Date.now() + ms; while (!f()) { if (Date.now() > e) throw new Error('timed out: ' + f); await wait(20); } };
test('server: secrets, reconnecting, cheating, full tables', async t => {
  const s = spawn('node', ['server/server.js'], { env: { ...process.env, PORT, TURN_MS: 1500, PACE: .05 } }); t.after(() => s.kill()); await new Promise(r => s.stdout.once('data', r));
  const a = await client(), b = await client(); a.send({ t: 'open', name: '<b>Ann</b>', seats: 2, bots: false, rules: { ante: 10 } }); await until(() => a.lobby); assert.equal(a.lobby.people[0].n, 'bAnnb');
  a.send({ t: 'start' }); await until(() => a.err); assert.match(a.err.m, /two people/);
  b.send({ t: 'join', code: a.hi.code, name: 'Bob', av: 0 }); await until(() => b.lobby); assert.equal(new Set(b.lobby.people.map(p => p.a)).size, 2, 'both asked for the badger'); const c = await client(); c.send({ t: 'join', code: a.hi.code, name: 'Cy' }); await until(() => c.err); assert.match(c.err.m, /full/);
  b.send({ t: 'start' }); await wait(100); assert.ok(!b.lobby.started, 'only the host starts'); a.send({ t: 'start' }); await until(() => a.views.at(-1)?.turn);
  const v = () => a.views.at(-1), who = () => v().turn === v().me ? a : b, other = () => who() === a ? b : a;
  const n = v().ev.at(-1).k; other().send({ t: 'act', a: { t: 'fold' } }); who().send({ t: 'act', a: { t: 'bet', v: -50 } }); who().send({ t: 'act', a: { t: 'bet', v: 1e9 } }); who().send({ t: 'act', a: { t: 'bet', v: '20; drop' } }); who().send('{bad'); who().send('null'); await wait(150); assert.equal(v().ev.at(-1).k, n, 'illegal moves ignored');
  const w = who(), o = other(); w.send({ t: 'act', a: { t: 'look' } }); await until(() => w.views.at(-1).my[0] >= 0); await wait(50); assert.deepEqual(o.views.at(-1).my, [-1, -1, -1]); assert.ok(!JSON.stringify(o.views.at(-1)).includes(JSON.stringify(w.views.at(-1).my)));
  const seat = b.views.at(-1).me, tok = b.hi.token; b.w.terminate(); await until(() => v().off?.includes(seat)); const d = await client(); d.send({ t: 'back', code: a.hi.code, token: 'nope' }); await until(() => d.err); const e = await client(); e.send({ t: 'back', code: a.hi.code, token: tok }); await until(() => e.views.length); assert.equal(e.views.at(-1).me, seat);
  const h = v().h; await until(() => v().h > h, 20000);                       // nobody acts: clocks fold them and the game goes on
  for (let i = 0; i < 60; i++) a.w.readyState === 1 && a.send({ t: 'x' }); await until(() => a.closed);
  for (const x of [d, e, c]) x.w.close();
});

test('server: the web page is compressed, cached properly and versioned, and nothing else is served', async t => {
  const P = 8124, s = spawn('node', ['server/server.js'], { env: { ...process.env, PORT: P } }); t.after(() => s.kill()); await new Promise(r => s.stdout.once('data', r)); const at = p => 'http://localhost:' + P + p;
  const h = await fetch(at('/')); assert.equal(h.status, 200); assert.match(h.headers.get('content-type'), /html/); assert.equal(h.headers.get('content-encoding'), 'gzip'); assert.match(h.headers.get('content-security-policy'), /default-src 'self'/); assert.equal(h.headers.get('x-robots-tag'), 'noindex'); assert.match(await h.text(), /Prial/);
  assert.equal((await fetch(at('/'), { headers: { 'if-none-match': h.headers.get('etag') } })).status, 304);
  const sw = await (await fetch(at('/sw.js'))).text(); assert.match(sw, /const V = 'prial-[0-9a-f]{12}'/);
  const list = new Function(sw.slice(sw.indexOf('const FILES'), sw.indexOf('addEventListener')) + 'return FILES;')(); for (const f of readdirSync('www/img')) assert.ok(list.includes('img/' + f), f + ' is missing from the offline copy');
  assert.ok(list.length > 38); assert.equal((await fetch(at('/img/fox.webp'))).headers.get('content-type'), 'image/webp'); for (const f of list) assert.equal((await fetch(at('/' + f.replace('./', '')))).status, 200, f);
  const m = await (await fetch(at('/manifest.webmanifest'))).json(); for (const i of m.icons) assert.equal((await fetch(at('/' + i.src))).headers.get('content-type'), 'image/png');
  for (const bad of ['/../package.json', '/%2e%2e/package.json', '/server/server.js', '/..%2f..%2fetc/passwd', '/nope']) assert.equal((await fetch(at(bad))).status, 404, bad); assert.equal((await fetch(at('/'), { method: 'POST' })).status, 404); assert.equal(await (await fetch(at('/health'))).text(), 'ok');
});
