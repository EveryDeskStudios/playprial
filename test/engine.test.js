import test from 'node:test'; import assert from 'node:assert/strict';
import { Table, score, describe, percentile, botDecide, BOTS, MAX_PLAYERS } from '../www/js/engine.js';
const C = s => s.split(' ').map(x => ({ J: 11, Q: 12, K: 13, A: 14 }[x.slice(0, -1)] || +x.slice(0, -1)) - 2 + 13 * 'shdc'.indexOf(x.at(-1)));
const beats = (a, b) => assert.ok(score(C(a)) > score(C(b)), a + ' > ' + b);
const mk = (n, o = {}) => { const t = new Table({ ante: 10, startChips: 1000, ...o }); for (let i = 0; i < n; i++) t.add({ id: 'p' + i, name: 'P' + i }); t.dealer = 'p' + (n - 2); return t; };
const chips = t => t.players.reduce((s, p) => s + p.chips, 0) + t.pot + t.covers.reduce((s, c) => s + c.amt, 0);

test('hand ranking', () => {
  beats('3s 3h 3d', 'As Ah Ad'); beats('As Ah Ad', 'Ks Kh Kd'); beats('2s 2h 2d', 'As 2s 3s');
  beats('As 2s 3s', 'As Ks Qs'); beats('4s 3s 2s', 'As 2h 3s'); beats('As 2h 3s', 'As Kh Qs'); beats('Ks Qh Js', 'Qs Jh 10s');
  beats('4s 3h 2s', 'As Ks Js'); beats('5s 3s 2s', 'As Ah Kd'); beats('2s 2h 3d', 'As Kh Jd'); beats('As Ah 3d', 'Ks Kh Ad'); beats('9s 9h 5d', '9d 9c 4s');
  assert.equal(score(C('As Kh 9d')), score(C('Ad Kc 9s')));
  assert.equal(describe(C('As 2h 3s')), 'Run A-2-3'); assert.ok(percentile(C('3s 3h 3d')) > .999);
});
test('hand counts match the known totals', () => {
  const n = [0, 0, 0, 0, 0, 0, 0];
  for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) for (let c = b + 1; c < 52; c++) n[Math.floor(score([a, b, c]) / 4096)]++;
  assert.deepEqual(n.slice(1), [16440, 3744, 1096, 720, 48, 52]);
});
test('eight players at most', () => { const t = mk(8); assert.equal(MAX_PLAYERS, 8); assert.equal(t.add({ id: 'x', name: 'x' }), false); assert.ok(t.startHand()); });
test('blind pays half; turn order; look only on your turn', () => {
  const t = mk(3); t.startHand(); assert.equal(t.turn, 'p0');
  assert.equal(t.act('p1', { t: 'look' }), false);
  t.act('p0', { t: 'bet', v: 20 }); assert.equal(t.get('p0').chips, 980);
  t.act('p1', { t: 'look' }); t.act('p1', { t: 'bet' }); assert.equal(t.get('p1').chips, 970);
  assert.equal(t.act('p2', { t: 'bet', v: 18 }), false); assert.equal(t.act('p2', { t: 'bet', v: 9999 }), false);
});
test('cannot see a blind man; a blind man can see', () => {
  const t = mk(2); t.startHand(); t.act('p0', { t: 'look' }); assert.equal(t.legal('p0').see, undefined);
  t.act('p0', { t: 'bet', v: 20 }); assert.equal(t.legal('p1').see, 20); t.act('p1', { t: 'bet' });
  const L = t.legal('p0'); assert.equal(L.see, undefined); assert.equal(L.blindMan, 1); assert.equal(t.act('p0', { t: 'see' }), false);
});
test('caller loses a tie', () => {
  const t = mk(2); t.startHand(); for (const p of t.players) p.blind = false;
  t.get('p0').cards = C('As Kh 9d'); t.get('p1').cards = C('Ad Kc 9s'); t.act('p0', { t: 'bet', v: 20 }); t.act('p1', { t: 'see' });
  assert.equal(t.result.w, 'p0'); assert.equal(t.get('p0').chips, 1000 + 10 + 40);
});
test('blind survivor: pot carries, hand retained, two hands next deal', () => {
  const t = mk(3); t.startHand(); t.act('p0', { t: 'fold' }); t.act('p1', { t: 'fold' });
  assert.equal(t.result.how, 'carry'); const kept = t.get('p2').spare.slice(); t.dealer = 'p1'; t.startHand(); assert.equal(t.pot, 30 + 60);          // the carried pot, plus three antes of 20
  t.act('p0', { t: 'bet' }); t.act('p1', { t: 'bet' }); assert.equal(t.legal('p2').look, 2);
  t.act('p2', { t: 'look', v: 'old' }); assert.deepEqual(t.view('p2').my, kept); assert.equal(t.act('p2', { t: 'bet' }), false);
  t.act('p2', { t: 'throw' }); assert.equal(t.get('p2').blind, true); assert.deepEqual(t.view('p2').my, [-1, -1, -1]);
});
test('covering the pot', () => {
  const t = mk(3); t.startHand(); for (const p of t.players) p.blind = false;
  t.get('p0').chips = 6; const tot = chips(t); t.get('p0').cards = C('3s 3h 3d'); t.get('p1').cards = C('As Kh 9d'); t.get('p2').cards = C('Qs Jh 9c');
  assert.equal(t.legal('p0').cover, 6); t.act('p0', { t: 'cover' }); assert.equal(t.pot, 0);
  t.act('p1', { t: 'bet', v: 10 }); t.act('p2', { t: 'see' });
  assert.equal(t.get('p0').chips, 36); assert.equal(chips(t), tot); assert.equal(t.needShuffle, true);
});
test('views never leak hidden cards', () => {
  const t = mk(4); t.startHand(); t.act('p0', { t: 'look' });
  assert.ok(!('cards' in t.view('p1').P[0])); assert.deepEqual(t.view('p1').my, [-1, -1, -1]); assert.equal(t.view('p0').my.length, 3); assert.deepEqual(t.view('p1').show, {});
});
test('knockout: broke players are out for good, the ante climbs, one player ends with everything', () => {
  for (let g = 0; g < 150; g++) {
    const n = 2 + g % 7, t = new Table({ ante: 10, startChips: 2000, rnd: k => Math.floor(Math.random() * k) }), out = new Set(); let h = 0;
    for (let i = 0; i < n; i++) t.add({ id: 'p' + i, name: 'P' + i, bot: { ...BOTS[i], skill: .85 } });
    while (!t.champ) {
      assert.ok(h++ < 400); assert.ok(t.startHand()); assert.equal(t.ante, 10 * h); assert.equal(t.maxBet, 500 * h); for (const id of out) assert.equal(t.get(id).st, 'out');
      while (t.phase === 'bet') { const p = t.get(t.turn); assert.ok(!out.has(p.id)); assert.ok(t.act(p.id, botDecide(t.view(p.id), p.bot))); }
      for (const p of t.players) if (p.place) { out.add(p.id); assert.equal(p.chips, 0); } assert.equal(chips(t), n * 2000);
    }
    assert.equal(t.get(t.champ).chips, n * 2000); assert.equal(out.size, n - 1); assert.equal(t.startHand(), false); t.newGame(); assert.ok(t.startHand()); assert.equal(t.ante, 10); assert.equal(chips(t), n * 2000);
  }
});
test('30,000 bot hands: chips and cards always balance, every hand ends', () => {
  let long = 0, hands = 0, acts = 0; const how = {}, net = {}, cats = {};
  for (let g = 0; g < 100; g++) {
    const n = 2 + g % 7, t = new Table({ ante: 10, maxBet: 500, startChips: 2000, shuffleEvery: g % 3 === 0, rnd: k => Math.floor(Math.random() * k) });
    for (let i = 0; i < n; i++) t.add({ id: 'p' + i, name: BOTS[i].name, bot: { ...BOTS[i], skill: i % 2 ? .2 : 1 } });
    for (let h = 0; h < 300; h++) {
      if (t.champ) t.newGame(); t.startHand(); hands++; let k = 0;
      while (t.phase === 'bet') {
        const p = t.get(t.turn), v = t.view(p.id), a = botDecide(v, p.bot); assert.ok(t.act(p.id, a), JSON.stringify([a, v.L])); acts++;
        if (++k > 600) assert.fail('hand did not end');
      }
      long = Math.max(long, k); how[t.result.how] = (how[t.result.how] || 0) + 1;
      assert.equal(chips(t), n * 2000);
      const all = [...t.deck, ...t.players.flatMap(p => [...p.cards, ...(p.spare || [])])]; assert.equal(new Set(all).size, 52); assert.equal(all.length, 52);
      assert.ok(JSON.stringify(t.view('p0')).length < 2900, 'view size');
    }
    for (const p of t.players) { const k = p.bot.skill; (net[k] ||= []).push(p.chips - 2000); (cats[p.name] ||= []).push(p.chips - 2000); }
  }
  const avg = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
  console.log({ hands, actsPerHand: (acts / hands).toFixed(1), long, how, skilled: avg(net[1]), weak: avg(net[.2]), ...Object.fromEntries(Object.entries(cats).map(([k, v]) => [k, avg(v)])) });
});
test('players leaving mid-hand never break the table', () => {
  for (let g = 0; g < 3000; g++) {
    const t = mk(2 + g % 7); t.startHand(); let k = 0;
    while (t.phase === 'bet' && k++ < 300) {
      if (Math.random() < .15) { t.remove(t.players[Math.floor(Math.random() * t.players.length)].id); if (t.phase === 'bet') assert.ok(t.legal(t.turn)); continue; }
      const p = t.get(t.turn); assert.ok(t.act(p.id, botDecide(t.view(p.id), BOTS[g % 8])));
    }
    const all = [...t.deck, ...t.players.flatMap(p => [...p.cards, ...(p.spare || [])])]; assert.equal(new Set(all).size, 52); assert.equal(all.length, 52);
  }
});
