// Ways to reach a table. Each one gives the app the same things: onView, onLobby, act(), leave().
import { Host, freeAnimal, TURN_MS } from './host.js'; import { rude } from './names.js';
export const CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newCode = () => { let c; do c = Array.from(crypto.getRandomValues(new Uint8Array(4)), b => CODE[b % CODE.length]).join(''); while (rude(c)); return c; };
export const cleanName = s => { const t = String(s ?? '').replace(/[^\p{L}\p{N} .'\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12); return !t || rude(s) || rude(t) ? 'Guest' : t; };   // everyone's name comes through here, whoever sent it
export const clampRules = r => { const ante = [10, 20, 50].includes(r?.ante) ? r.ante : 10; return { ante, maxBet: ante * 50, startChips: ante * 200, shuffleEvery: !!r?.shuffleEvery }; };

// 1. Practice table on this device, against bots.
export function local(cfg, me, cb) {
  const h = new Host({ rules: clampRules(cfg), seats: cfg.seats, skill: cfg.skill, pace: cfg.pace, turnMs: TURN_MS, auto: false, onView: (_, v) => cb.onView(v) });
  h.addHuman('me', me.name, me.av); h.start(); return { act: a => h.act('me', a), leave: () => h.stop(), canNext: true, host: h };
}

// 2. Online through the game server. It may be asleep when first called, and phones drop connections all the time,
//    so this keeps trying, and takes the same seat again with the token the server gave it.
export function online(url, first, me, cb) {
  let ws, dead = false, tries = 0, token = first.token || null, code = first.code || null, timer, slow, joined = false, heard = Date.now(), beat = 0; const began = Date.now();
  const say = m => { m = JSON.stringify(m); if (ws?.readyState === 1) ws.send(m); };
  const hello = () => say(token ? { t: 'back', code, token } : { ...first, name: me.name, av: me.av });
  const stop = () => { dead = true; clearTimeout(timer); clearTimeout(slow); clearInterval(dog); document.removeEventListener('visibilitychange', back); cb.onSeat?.(null); };
  const fail = m => { stop(); ws?.close(); cb.onError(m, true); };
  const open = () => {
    try { ws = new WebSocket(url); } catch { return fail('That server address does not look right.'); }
    clearTimeout(slow); if (!joined) slow = setTimeout(() => cb.onStatus('Waking the game server. This can take a minute.'), 3500);
    ws.onopen = hello;
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; } heard = Date.now();
      if (m.t === 'hi') { clearTimeout(slow); joined = true; tries = 0; token = m.token; code = m.code; cb.onSeat?.({ url, code, token }); }
      else if (m.t === 'lobby') cb.onLobby(m);
      else if (m.t === 'view') cb.onView(m.v);
      else if (m.t === 'err' && m.again) { token = null; first = { t: 'join', code }; hello(); }   // away too long: sit down again as a new player
      else if (m.t === 'err') m.fatal ? fail(m.m) : cb.onError(m.m, false);
    };
    ws.onclose = e => {
      if (dead) return; if (e.code === 4001) return fail('You are playing this seat in another window.'); tries++;
      if (!joined && Date.now() - began > 90000) return fail('Could not reach the game server.');
      if (joined && tries > 15) return fail('Lost the table. The connection did not come back.');
      if (joined) cb.onStatus('Reconnecting'); timer = setTimeout(open, Math.min(6000, 400 * 1.6 ** Math.min(tries, 7)));
    };
  };
  // A phone that has been asleep can hold a connection that looks open but is dead: the server speaks every 5 seconds, so silence means redial.
  const redial = () => { if (dead || !joined) return; if (ws) { ws.onclose = ws.onmessage = null; ws.close(); } clearTimeout(timer); tries = 0; heard = Date.now(); cb.onStatus('Reconnecting'); open(); };
  const back = () => { if (document.visibilityState === 'visible' && Date.now() - heard > 7000) redial(); };
  const dog = setInterval(() => { if (ws?.readyState !== 1) return; if (Date.now() - heard > 15000) return redial(); if (++beat % 15 === 0) say({ t: '.' }); }, 3000);
  document.addEventListener('visibilitychange', back);
  open();
  return { act: a => say({ t: 'act', a }), start: () => say({ t: 'start' }), leave: () => { say({ t: 'leave' }); stop(); ws?.close(); } };
}

// 3. Online through a shared Claude page. Everyone who has the page open shares one lobby, where each person keeps one small
//    public record. A dealer's record holds the table; a player's record holds their seat and latest move. One player's device
//    deals, and each hand is encrypted to its owner, so nobody else can read it.
const b64 = b => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s); }, un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const EC = { name: 'ECDH', namedCurve: 'P-256' };
const newKeys = async () => { const p = await crypto.subtle.generateKey(EC, false, ['deriveKey']); return { priv: p.privateKey, pub: b64(await crypto.subtle.exportKey('raw', p.publicKey)) }; };
const shared = async (priv, raw) => crypto.subtle.deriveKey({ name: 'ECDH', public: await crypto.subtle.importKey('raw', un64(raw), EC, false, []) }, priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
const seal = async (key, text) => {                       // padded, so the length says nothing about the cards
  const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text.padEnd(80)))), out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return b64(out);
};
const unseal = async (key, s) => { const b = un64(s); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12))); };

// A record may be at most 4 KB, so the table travels as short lists.
const packL = L => L ? [L.fold | 0, L.look | 0, L.min | 0, L.max | 0, L.div | 0, L.cover ?? -1, L.see | 0, L.blindMan | 0, L.keep | 0] : 0;
const unpackL = a => { if (!Array.isArray(a)) return null; const [fold, look, min, max, div, cover, see, bm, keep] = a; if (keep) return { keep: 1 }; const L = { fold, look }; if (min) Object.assign(L, { min, max, div }); if (cover >= 0) L.cover = cover; if (see) L.see = see; if (bm) L.blindMan = 1; return L; };
export const packView = (v, events = 10) => [v.h, v.ph, v.pot, v.cov.map(c => [c.id, c.amt]), v.stake, v.ante, v.mx, v.turn, v.dl, v.rd, v.show, v.res, v.start, v.ev.slice(-events).map(e => [e.k, e.t, e.p ?? 0, e.v ?? 0]), v.P.map(p => [p.i, p.n, p.a, p.c, p.st, p.b, p.x, p.r, p.o, p.g]), v.ms || 0, v.tm || 0, v.off || 0, v.champ || 0, v.nx];
export const unpackView = ([h, ph, pot, cov, stake, ante, mx, turn, dl, rd, show, res, start, ev, P, ms, tm, off, champ, nx], me, my, pk, L) => {
  const v = { h, ph, pot, cov: cov.map(([id, amt]) => ({ id, amt })), stake, ante, mx, turn, dl, rd, me, show, res, start, my, L: unpackL(L), ms, tm, champ: champ || null, nx, ev: ev.map(([k, t, p, x]) => ({ k, t, p: p || null, v: x })), P: P.map(([i, n, a, c, st, b, x, r, o, g]) => ({ i, n: cleanName(n), a, c, st, b, x, r, o, g })) };
  if (pk) v.pk = pk; if (off) v.off = off; return v;
};

// Tables that other people here have open, for the "Play with people" list.
export const roomTables = room => room.peers().filter(p => !p.sameTab && p.kind === 'viewer' && typeof p.presence.h?.c === 'string').map(p => ({ peer: p.peer, code: p.presence.h.c, name: cleanName(p.presence.n), av: p.presence.a | 0, people: p.presence.h.q | 0, seats: p.presence.h.s | 0, started: !!p.presence.h.g }));

export async function roomHost(room, cfg, me, cb) {
  const { priv, pub } = await newKeys(), code = newCode(), people = new Map(); let started = false, dead = false, ready = false, seq = 0, serial = 0, queued = false;
  const h = new Host({ rules: clampRules(cfg), seats: cfg.seats, skill: cfg.skill, bots: cfg.bots, turnMs: TURN_MS, onView: (id, v) => { if (id === 'me') cb.onView(v); tell(); } });
  const who = () => [[me.name, me.av], ...[...people.values()].filter(p => p.on && p.seat !== false).map(p => [p.name, p.av])];
  const lobby = () => cb.onLobby({ code, people: who().map(([n, a]) => ({ n, a })), host: true, seats: h.seats, started });
  const tell = () => { if (ready && !queued) { queued = true; queueMicrotask(() => { queued = false; publish(); }); } };
  const record = async events => {
    const v = started ? packView(h.view('me'), events) : 0, x = {}, full = [], all = who();
    const hands = [...people.values()].filter(p => p.key && h.humans.has(p.id)).map(p => { const w = h.view(p.id); return [p, JSON.stringify([p.id, w.my, w.pk || 0, packL(w.L)])]; });
    for (const p of people.values()) if (p.seat === false) full.push(p.peer);
    await Promise.all(hands.map(async ([p, t]) => { x[p.peer] = await seal(p.key, t); }));
    return { c: code, s: h.seats, g: started ? 1 : 0, q: all.length, v, x, ...(started ? {} : { l: all }), ...(full.length ? { f: full } : {}) };
  };
  const publish = async (events = 10) => {
    if (dead) return; const n = ++seq, t = await record(events); if (dead || n !== seq) return;
    try { await room.presence({ n: me.name, a: me.av, k: pub, h: t }); }
    catch (e) { if (e?.code === 'invalid_argument' && events > 3) return publish(3); if (e?.code !== 'upstream_error') end(); }
  };
  const end = () => { if (dead) return; leave(); cb.onError('The live connection closed, so the table did too.', true); };
  h.addHuman('me', me.name, me.av);
  await room.presence({ n: me.name, a: me.av, k: pub, h: await record(10) });               // refused here if this visitor may not play live
  ready = true;
  const off = room.onPeers(({ peers }) => {
    if (dead) return; const mine = peers.find(p => p.sameTab)?.peer, at = new Set(); let changed = false;
    for (const q of peers) {
      const d = q.presence, j = d.j; if (q.sameTab || q.kind !== 'viewer' || !j || j.t !== mine || j.c !== code) continue;
      at.add(q.peer); let p = people.get(q.peer);
      if (!p) {
        if (people.size >= 16 || typeof d.k !== 'string') continue;
        p = { peer: q.peer, id: 'p' + ++serial, name: cleanName(d.n), av: freeAnimal(d.a, [me.av, ...[...people.values()].map(x => x.av)]), on: true, gone: 0, k: 0 }; people.set(q.peer, p); changed = true; p.seat = h.addHuman(p.id, p.name, p.av);
        shared(priv, d.k).then(key => { p.key = key; tell(); }, () => { people.delete(p.peer); h.removeHuman(p.id); tell(); });
      }
      if (p.gone) { clearTimeout(p.gone); p.gone = 0; } if (!p.on) { p.on = true; h.setOnline(p.id, true); changed = true; }
      if (Number.isInteger(j.act?.k) && j.act.k > p.k) { p.k = j.act.k; if (h.humans.has(p.id)) h.act(p.id, j.act.a); }
    }
    for (const p of people.values()) if (!at.has(p.peer)) {
      if (peers.some(q => q.peer === p.peer)) { people.delete(p.peer); clearTimeout(p.gone); h.removeHuman(p.id); changed = true; }   // got up from the table
      else if (p.on && !p.gone) p.gone = setTimeout(() => { p.gone = 0; p.on = false; h.setOnline(p.id, false); tell(); lobby(); }, 6000);   // a short dropout costs nothing
    }
    if (changed) { tell(); lobby(); }
  }, end);
  const beat = setInterval(() => { for (const p of people.values()) if (p.seat === 'later') p.seat = h.addHuman(p.id, p.name, p.av) || 'later'; }, 3000);
  h.onGone = id => { for (const [k, p] of people) if (p.id === id) people.delete(k); };
  const leave = () => { dead = true; h.stop(); clearInterval(beat); for (const p of people.values()) clearTimeout(p.gone); off(); room.presence({ h: null, k: null }).catch(() => {}); };
  lobby(); return { act: a => h.act('me', a), start: () => { started = true; lobby(); h.start(); tell(); }, leave, host: h };
}
export async function roomJoin(room, to, me, cb) {
  const { priv, pub } = await newKeys(); let key = null, last = null, seq = 0, done = 0, k = 0, dead = false, gone = 0;
  const leave = () => { dead = true; clearTimeout(gone); off(); room.presence({ j: null, k: null }).catch(() => {}); }, end = m => { if (dead) return; leave(); cb.onError(m, true); };
  await room.presence({ n: me.name, a: me.av, k: pub, j: { t: to.peer, c: to.code } });
  const off = room.onPeers(({ peers }) => {
    if (dead) return; const q = peers.find(p => p.peer === to.peer), mine = peers.find(p => p.sameTab)?.peer;
    if (!q) { if (!gone) { cb.onStatus('Waiting for the dealer'); gone = setTimeout(() => end('The dealer has left, so this table is closed.'), 15000); } return; }
    clearTimeout(gone); gone = 0; const t = q.presence.h; if (!t || t.c !== to.code) return end('The dealer has closed this table.');
    if (t === last) return; last = t; if (Array.isArray(t.f) && t.f.includes(mine)) return end('That table is full.');
    key ||= shared(priv, q.presence.k); cb.onLobby({ code: to.code, people: (Array.isArray(t.l) ? t.l : []).slice(0, 16).map(([n, a]) => ({ n: cleanName(n), a: a | 0 })), host: false, seats: t.s | 0, started: !!t.g });
    const box = t.x?.[mine], n = ++seq; if (!t.v || !box) return;
    (async () => { try { const [id, my, pk, L] = JSON.parse(await unseal(await key, box)); if (n > done && !dead) { done = n; cb.onView(unpackView(t.v, id, my, pk, L)); } } catch (e) { console.warn('could not read the hand', e?.name); } })();
  }, () => end('The live connection closed.'));
  return { act: a => { room.presence({ j: { t: to.peer, c: to.code, act: { k: ++k, a } } }).catch(() => {}); }, leave };
}
