import test from 'node:test'; import assert from 'node:assert/strict';
import { packView, unpackView, cleanName, newCode, roomHost, roomJoin, roomTables } from '../www/js/net.js'; import { rude } from '../www/js/names.js'; import { Host } from '../www/js/host.js'; import { botDecide, BOTS } from '../www/js/engine.js';
const wait = ms => new Promise(r => setTimeout(r, ms));
globalThis.btoa ??= s => Buffer.from(s, 'binary').toString('base64');

test('a view survives being packed small', () => {
  const h = new Host({ seats: 8, onView() {} }); h.addHuman('p1', 'Ann', 3); h.fill(); h.table.startHand(); clearTimeout(h.timer); const t = h.table; let k = 0;
  while (t.phase === 'bet' && k++ < 200) {
    const v = h.view('p1'), u = unpackView(JSON.parse(JSON.stringify(packView(v, 14))), 'p1', v.my, v.pk, v.L && [v.L.fold | 0, v.L.look | 0, v.L.min | 0, v.L.max | 0, v.L.div | 0, v.L.cover ?? -1, v.L.see | 0, v.L.blindMan | 0, v.L.keep | 0]);
    for (const f of ['h', 'ph', 'pot', 'cov', 'stake', 'ante', 'mx', 'turn', 'dl', 'rd', 'me', 'show', 'res', 'start', 'my', 'champ', 'nx']) assert.deepEqual(u[f], v[f], f); assert.deepEqual(u.P.map(p => [p.i, p.n, p.c, p.st, p.b, p.r, p.o]), v.P.map(p => [p.i, p.n, p.c, p.st, p.b, p.r, p.o])); assert.deepEqual(u.L || null, v.L && { ...v.L });
    const p = t.get(t.turn); t.act(p.id, botDecide(t.view(p.id), p.bot || BOTS[0]));
  }
  h.stop();
});
test('no two players at a table look alike, and the first to choose an animal keeps it', () => {
  const looks = h => h.table.players.filter(p => !p.gone).map(p => p.av);
  for (let k = 0; k < 400; k++) {
    const seats = 2 + k % 7, people = 1 + Math.floor(k / 7) % seats, h = new Host({ seats, onView() {} }), first = k % 12;
    for (let i = 0; i < people; i++) h.addHuman('p' + i, k % 5 ? 'Person' + i : BOTS[i].name, i ? (k % 3 ? Math.floor(Math.random() * 12) : first) : first); h.fill(); clearTimeout(h.timer);
    assert.equal(looks(h).length, seats); assert.equal(new Set(looks(h)).size, seats, looks(h).join()); assert.equal(h.table.get('p0').av, first); h.stop();
  }
  const h = new Host({ seats: 8, onView() {} }); h.addHuman('a', 'Ann', 0); h.fill(); h.table.startHand(); clearTimeout(h.timer);                      // someone picks a bot's animal in the middle of a hand
  const fox = h.table.players.find(p => p.av === 8) || h.table.players.find(p => p.bot); const r = h.addHuman('b', 'Bob', fox.av); clearTimeout(h.timer); assert.ok(r === true || r === 'later'); assert.ok(fox.gone, 'the bot with that animal gives up its seat');
  h.table.players.filter(p => p.st === 'in').slice(1).forEach(p => { h.table.turn = p.id; h.table.act(p.id, { t: 'fold' }); }); h.nextHand(); clearTimeout(h.timer); if (r === 'later') h.addHuman('b', 'Bob', fox.av); clearTimeout(h.timer); assert.equal(h.table.get('b')?.av, fox.av); assert.equal(new Set(looks(h)).size, looks(h).length); h.stop();
});
test('rude names are refused however they are dressed up, and real names are not', () => {
  const rot = s => s.replace(/[a-z]/gi, c => String.fromCharCode(c.charCodeAt(0) + ((c.charCodeAt(0) & 95) < 78 ? 13 : -13)));
  for (const n of rot(`cravf|C R A V F|c.r.a.v.f|c3a1f|crrrravf|céavf|cravf99|zl cr avf|c*avf|ｐｅｎｉｓ|𝓹𝓮𝓷𝓲𝓼|s*px|shhhpx|SHPX LBH|sipx|J4axre|p h a g|$uvg|fu1g|fuvg urnq|n55ubyr|o1gpu|f1hg|a1ttre|AvTTn|cnxv|snttbg|Nqbys Uvgyre|Anm1|Gur Encvfg|cnrqb|p0px|ovt qvpx|qvpx urnq|g1gf|oryy raq|X X X|Zvxr Uhag`).split('|')) { assert.equal(rude(n), true, 'let through: ' + n); assert.equal(cleanName(n), 'Guest'); }
  for (const n of `Dick|Dickens|Hancock|Peacock|Cockburn|Joe Cocker|Scunthorpe|Penistone|Clitheroe|Essex|Harshit|Dikshit|Kshitij|Akshita|Nigel|Nigeria|Cassie|Hassan|Titus|Cummings|Analise|Janus|Gay|Randy|Fanny|Ed Balls|Phuc|Fukuda|Nazia|Pedro|Draper|Therapist|Slutsky|Swank|Wankhede|Arsene|Pakistani|Spicer|Raccoon|Pornchai|Isis|Van Dyke|Hooker|Mitchell|Atwater|Semenov|Seaman|Lifshitz|Fagin|Pissarro|Crapper|Economist|Reg|Dot|Desmond|Priya|Tam|Colonel|Bernie|Marisol|Guest|You|Ann2|Bob 99|Player1|Tom1985|O'Brien|D.J.|José|Søren|Łukasz|Иван|Ольга|Νίκος|李雷|さくら|محمد|Eric Unterman`.split('|')) { assert.equal(rude(n), false, 'wrongly refused: ' + n); assert.equal(cleanName(n), n.slice(0, 12).trim()); }
  for (let i = 0; i < 5000; i++) assert.equal(rude(newCode()), false);          // table codes are random letters, which can spell things too
});
test('joining late never brings new chips', () => {
  for (let g = 0; g < 200; g++) {
    const seats = 2 + g % 7, h = new Host({ seats, onView() {} }), t = h.table, stop = () => clearTimeout(h.timer); h.addHuman('a', 'Ann', 0); h.start(); stop(); const all = t.players.length * t.startChips, sum = () => t.players.filter(p => !p.gone).reduce((s, p) => s + p.chips, 0) + t.pot + t.covers.reduce((s, c) => s + c.amt, 0);
    const play = n => { while (n-- > 0 && !t.champ) { while (t.phase === 'bet') { const p = t.get(t.turn); t.act(p.id, botDecide(t.view(p.id), p.bot || BOTS[0])); } if (!t.champ) { h.nextHand(); stop(); } } };
    play(g % 3); if (t.champ) { h.stop(); continue; } const shut = t.shut; let r = h.addHuman('b', 'Bob', g % 12); stop(); if (r === 'later') { play(1); if (!t.champ) { r = h.addHuman('b', 'Bob', g % 12); stop(); } }
    if (r === true) { assert.ok(sum() <= all, sum() + ' of ' + all); if (shut) assert.ok(t.get('b').place, 'too late for this game'); assert.ok(t.players.filter(p => !p.gone).length <= seats + (shut ? 1 : 0)); } else assert.ok(r === 'later' || t.players.every(p => !p.bot || p.gone), 'only a table with no bots can be full: ' + r); play(400); assert.ok(t.champ); h.nextHand(); stop(); assert.equal(t.players.length, seats); assert.ok(t.players.every(p => p.place === 0)); h.stop();
  }
});
test('the clock: out of time folds you, and practice games can pause it', async () => {
  const seen = [], h = new Host({ seats: 3, turnMs: 300, auto: false, pace: .001, onView: (_, v) => seen.push(v) }), t = h.table; h.addHuman('a', 'Ann', 0); h.fill(); t.dealer = t.players.at(-2).id; while (t.players[(t.players.findIndex(p => p.id === t.dealer) + 2) % 3].id !== 'a') t.dealer = t.players[(t.players.findIndex(p => p.id === t.dealer) + 1) % 3].id;
  h.nextHand(); assert.equal(t.turn, 'a'); assert.equal(seen.at(-1).tm, 300); await wait(100); h.hold(true); await wait(500); assert.equal(t.get('a').st, 'in', 'paused'); h.hold(false); assert.ok(seen.at(-1).ms < 260 && seen.at(-1).ms > 100, 'time left is kept: ' + seen.at(-1).ms);
  await wait(320); assert.equal(t.get('a').st, 'fold'); assert.ok(t.events.some(e => e.t === 'time' && e.p === 'a')); await wait(400); assert.equal(t.hand, 1, 'practice waits for you to deal'); h.stop();
});
test('names are cleaned', () => { assert.equal(cleanName('<img src=x>'), 'img srcx'); assert.equal(cleanName('  '), 'Guest'); assert.equal(cleanName('Zoë O’Brien-Smythe').length <= 12, true); });

// A stand-in for the Claude page's lobby, with its real limit: 4096 bytes a record, delivered to everyone, latest wins.
function lobby() {
  const all = new Map(), subs = new Set(); let n = 0, big = 0, due = false; const fire = () => { if (due) return; due = true; setTimeout(() => { due = false; for (const s of subs) s(); }, 4); };
  return { big: () => big, room() {
    const peer = 'abcdefghijklmn' + String(++n).padStart(2, '0'); all.set(peer, {}); const view = () => [...all].map(([p, presence]) => ({ peer: p, sameTab: p === peer, isMe: p === peer, kind: 'viewer', presence })); fire();
    return { peers: view, presence: async x => { const m = Object.fromEntries(Object.entries({ ...all.get(peer), ...x }).filter(([, v]) => v !== null)), size = Buffer.byteLength(JSON.stringify(m)); if (size > 4096) throw { code: 'invalid_argument', message: 'too big ' + size }; big = Math.max(big, size); all.set(peer, JSON.parse(JSON.stringify(m))); fire(); }, onPeers(f) { const s = () => f({ peers: view() }); subs.add(s); setTimeout(s, 1); return () => subs.delete(s); }, vanish() { all.delete(peer); fire(); } };
  } };
}
test('Claude page: eight people with long names fit, hands stay secret, a ninth is told the table is full', async () => {
  const L = lobby(), last = {}, errs = {}, cb = n => ({ onView: v => { last[n] = v; }, onLobby() {}, onStatus() {}, onError: m => { errs[n] = m; } }), me = i => ({ name: 'Wwwwwwwwwww' + i, av: 11 }), cfg = { seats: 8, bots: false, skill: 1, ante: 50 };
  const rooms = Array.from({ length: 9 }, () => L.room()), g = [await roomHost(rooms[0], cfg, me(0), cb(0))]; await wait(30); const t = roomTables(rooms[1])[0]; assert.equal(t.name, me(0).name);
  for (let i = 1; i < 9; i++) { g.push(await roomJoin(rooms[i], t, me(i), cb(i))); await wait(25); } await wait(120); assert.match(errs[8] || '', /full/); assert.equal(Object.keys(errs).length, 1);
  g[0].start(); await wait(150); const T = g[0].host.table; for (let k = 0; k < 220 && T.hand < 4; k++) {
    if (T.phase !== 'bet') { g[0].host.nextHand(); await wait(40); continue; }
    const i = T.turn === 'me' ? 0 : [...Array(8).keys()].find(j => j && last[j]?.me === T.turn), v = last[i]; if (!v?.L || v.turn !== T.turn) { await wait(10); continue; }
    if (i) { const p = T.get(v.me); if (v.my?.[0] >= 0) assert.deepEqual(v.my, p.cards); else assert.deepEqual(v.my, [-1, -1, -1]); }
    g[i].act(v.L.keep ? { t: 'keep' } : v.L.cover !== undefined ? { t: 'cover' } : k % 5 === 0 && v.L.look ? { t: 'look', v: v.L.look === 2 ? 'old' : undefined } : v.L.see ? { t: 'see' } : k % 7 === 3 ? { t: 'fold' } : { t: 'bet', v: Math.min(v.L.max, v.L.min * 2) }); await wait(14);
  }
  assert.ok(T.hand >= 2, 'hands ' + T.hand); assert.ok(L.big() < 3900, 'largest record ' + L.big()); console.log('largest record', L.big(), 'of 4096 bytes, hands', T.hand);
  g[3].leave(); await wait(60); assert.ok(!T.players.some(p => !p.gone && p.name === me(3).name)); g[0].leave(); await wait(60); assert.match(errs[1], /closed this table/); for (const x of g) try { x.leave(); } catch { /* already gone */ }
});
