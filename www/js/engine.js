// Three card brag: rules engine. No graphics, no timers, no network.
// The same file runs in the phone app and on the online server.
// Cards are integers 0..51: rank = (c % 13) + 2 (11=J 12=Q 13=K 14=A), suit = floor(c / 13).

export const MAX_PLAYERS = 8;      // the usual published upper limit for three card brag
export const MIN_PLAYERS = 2;
export const rankOf = c => (c % 13) + 2;
export const suitOf = c => Math.floor(c / 13);
export const HAND_NAMES = ['', 'High card', 'Pair', 'Flush', 'Run', 'Running flush', 'Prial'];
const RANK_WORD = { 2: 'twos', 3: 'threes', 4: 'fours', 5: 'fives', 6: 'sixes', 7: 'sevens', 8: 'eights', 9: 'nines', 10: 'tens', 11: 'jacks', 12: 'queens', 13: 'kings', 14: 'aces' };
const RANK_ONE = { 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine', 10: 'Ten', 11: 'Jack', 12: 'Queen', 13: 'King', 14: 'Ace' };
const RANK_SHORT = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
export const rankLabel = r => RANK_SHORT[r] || String(r);

export function score(cards) {
  const r = cards.map(rankOf).sort((a, b) => b - a);
  const flush = suitOf(cards[0]) === suitOf(cards[1]) && suitOf(cards[1]) === suitOf(cards[2]);
  let cat = 1, k = r;
  if (r[0] === r[1] && r[1] === r[2]) { cat = 6; k = [r[0] === 3 ? 15 : r[0], 0, 0]; }  // threes are the top prial
  else {
    let run = 0;
    if (r[0] === 14 && r[1] === 3 && r[2] === 2) run = 15;                               // A-2-3 is the top run
    else if (r[0] - r[1] === 1 && r[1] - r[2] === 1) run = r[0];
    if (run) { cat = flush ? 5 : 4; k = [run, 0, 0]; }
    else if (flush) cat = 3;
    else if (r[0] === r[1] || r[1] === r[2]) { cat = 2; k = [r[1], r[0] === r[1] ? r[2] : r[0], 0]; }
  }
  return cat * 4096 + k[0] * 256 + k[1] * 16 + k[2];
}
export function describe(cards) {
  const s = score(cards), cat = Math.floor(s / 4096), r = cards.map(rankOf).sort((a, b) => b - a);
  if (cat === 6) return 'Prial of ' + RANK_WORD[r[0]];
  if (cat === 5 || cat === 4) {
    const o = r[0] === 14 && r[1] === 3 ? [14, 2, 3] : r;
    return HAND_NAMES[cat] + ' ' + o.map(rankLabel).join('-');
  }
  if (cat === 3) return RANK_ONE[r[0]] + ' high flush';
  if (cat === 2) return 'Pair of ' + RANK_WORD[r[1]];
  return RANK_ONE[r[0]] + ' high';
}
let sorted = null;
export function percentile(cards) {           // share of all possible hands that this one beats
  if (!sorted) {
    sorted = new Uint16Array(22100); let n = 0;
    for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) for (let c = b + 1; c < 52; c++) sorted[n++] = score([a, b, c]);
    sorted.sort();
  }
  const s = score(cards); let lo = 0, hi = sorted.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] < s) lo = m + 1; else hi = m; }
  return lo / sorted.length;
}
export function secureRandom(n) {             // unbiased integer 0..n-1
  const lim = Math.floor(4294967296 / n) * n, b = new Uint32Array(1);
  do globalThis.crypto.getRandomValues(b); while (b[0] >= lim);
  return b[0] % n;
}
const even = n => Math.floor(n / 2) * 2;
// Knockout: nobody gets more chips. The ante climbs every few hands, so the night ends with one player holding the lot.
const CLIMB = [1, 2, 3, 5, 8, 12, 20, 30, 50, 80, 120, 200]; export const RISE = 6;

export class Table {
  constructor({ ante = 10, maxBet = 500, shuffleEvery = false, startChips = 2000, rnd = secureRandom } = {}) {
    Object.assign(this, { ante: Math.max(2, even(ante)), base: Math.max(2, even(ante)), limit: even(maxBet) / Math.max(2, even(ante)), maxBet: even(maxBet), played: 0, champ: null, shut: false, shuffleEvery, startChips, rnd });
    this.players = []; this.phase = 'wait'; this.hand = 0; this.pot = 0; this.covers = []; this.stake = 0;
    this.dealer = null; this.turn = null; this.deck = []; this.needShuffle = true; this.events = []; this.ek = 0;
    this.show = {}; this.result = null; this.round = 0;
  }
  ev(t, p, v) { this.events.push(v === undefined ? { k: ++this.ek, t, p } : { k: ++this.ek, t, p, v }); if (this.events.length > 40) this.events.shift(); }
  get(id) { return this.players.find(p => p.id === id); }
  get active() { return this.players.filter(p => p.st === 'in'); }
  get alive() { return this.players.filter(p => !p.gone && !p.place); }                 // place: where a knocked-out player finished
  get running() { return this.played > 0 && !this.champ; }
  nextAnte() { return this.base * CLIMB[Math.min(CLIMB.length - 1, Math.floor(this.played / RISE))]; }

  add({ id, name, av = 0, bot = null, chips = this.startChips, watch = false }) {
    if (this.players.length >= MAX_PLAYERS || this.get(id)) return false;
    this.players.push({ id, name, av, bot, chips: watch ? 0 : chips, place: watch ? -1 : 0, st: 'out', blind: true, cards: [], spare: null, peek: null, last: 0, sum: 0, gone: false });
    this.ev('join', id); return true;
  }
  remove(id) {
    const p = this.get(id); if (!p) return;
    if (this.phase === 'bet' && (p.st === 'in' || p.st === 'cover')) {
      p.gone = true;
      if (p.st === 'in') {
        if (this.turn === id) this.act(id, { t: 'fold' });
        else { this.foldCards(p); this.ev('fold', id); if (this.active.length <= 1) this.endByFolds(); }
      }
    }
    if (this.phase !== 'bet') this.sweep(); else p.gone = true;
    if (this.get(id) && this.phase !== 'bet') this.drop(id);
    this.ev('leave', id);
  }
  drop(id) {
    const i = this.players.findIndex(p => p.id === id); if (i < 0) return;
    const p = this.players[i]; this.deck.push(...p.cards, ...(p.spare || []));
    if (this.dealer === id) this.dealer = this.players.length > 1 ? this.players[(i - 1 + this.players.length) % this.players.length].id : null;
    this.players.splice(i, 1);
  }
  sweep() { for (const p of [...this.players]) if (p.gone) this.drop(p.id); }

  newGame() { this.sweep(); for (const p of this.players) Object.assign(p, { chips: this.startChips, place: 0, st: 'out', cards: [], spare: null, peek: null }); Object.assign(this, { champ: null, shut: false, played: 0, pot: 0, covers: [], needShuffle: true, phase: 'wait', result: null, show: {} }); }
  // Between hands: whoever cannot pay the next ante is out, and the last one left has won.
  check() {
    if (this.phase === 'bet' || !this.running) return; const need = this.nextAnte(), on = this.alive; let out = on.filter(p => p.chips < need);
    if (out.length === on.length) out = out.sort((a, b) => b.chips - a.chips).slice(1);
    if (out.length) this.shut = true;                      // from here nobody can join this game, or leave and come back to it
    for (const p of out) { this.pot += p.chips; p.chips = 0; p.place = on.length - out.length + 1; if (p.spare) { this.deck.push(...p.spare); p.spare = null; } this.ev('bust', p.id, p.place); }
    const left = this.alive; if (left.length !== 1) return; const w = left[0]; this.champ = w.id;
    if (this.pot) {
      const amt = this.pot, had = this.result?.pots.find(x => x.id === w.id); w.chips += amt; this.pot = 0; if (had) had.amt += amt;
      if (!this.result?.pots.length) { this.result = { how: 'fold', w: w.id, pots: [{ id: w.id, amt }], amt }; this.ev('win', w.id, amt); } else if (this.result.w === w.id) this.result.amt += amt;
    }
    this.ev('champ', w.id);
  }

  canStart() { return this.phase !== 'bet' && !this.champ && this.alive.length >= MIN_PLAYERS; }
  startHand() {
    if (!this.canStart()) return false;
    this.sweep(); this.hand++; this.show = {}; this.result = null; this.covers = []; this.stake = 0; this.round = 0;
    // Gather last hand's cards to the bottom of the pack, unshuffled. A blind winner's retained hand stays out.
    for (const p of this.players) { this.deck.push(...p.cards); p.cards = []; }
    if (this.needShuffle || this.shuffleEvery || this.deck.length < this.players.length * 3) {
      const out = new Set(this.players.flatMap(p => p.spare || []));
      this.deck = [...Array(52).keys()].filter(c => !out.has(c));
      for (let i = this.deck.length - 1; i > 0; i--) { const j = this.rnd(i + 1); [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]]; }
      this.needShuffle = false; this.ev('shuffle');
    }
    const up = this.nextAnte(); if (up !== this.ante) { this.ante = up; this.maxBet = even(up * this.limit); if (this.played) this.ev('up', null, up); } this.played++;
    const all = this.players.length, di = this.players.findIndex(p => p.id === this.dealer); let s = di < 0 ? this.rnd(all) : (di + 1) % all; while (this.players[s].place) s = (s + 1) % all;
    const on = [...this.players.slice(s), ...this.players.slice(0, s)].filter(p => !p.place), n = on.length;           // dealer first
    this.dealer = on[0].id;
    for (const p of this.players) if (p.place) Object.assign(p, { st: 'out', blind: true, last: 0, sum: 0 });
    for (const p of on) {
      p.chips -= this.ante; this.pot += this.ante;
      Object.assign(p, { st: 'in', blind: true, peek: null, last: 0, sum: this.ante, cards: [] });
    }
    this.ev('ante', null, this.ante);
    for (let k = 0; k < 3; k++) for (let i = 1; i <= n; i++) on[i % n].cards.push(this.deck.shift());
    this.ev('deal', this.dealer);
    this.phase = 'bet'; this.turn = on[1].id; this.first = this.turn; this.round = 1;
    return true;
  }

  costOf(p, level) { return p.blind ? level / 2 : level; }
  minLevel() { return this.stake || this.ante; }
  legal(id) {
    const p = this.get(id);
    if (this.phase !== 'bet' || this.turn !== id || !p || p.st !== 'in') return null;
    if (p.peek) return { keep: 1 };                       // looked at one of two hands: keep it or throw it in
    const min = this.minLevel(), L = { fold: 1, look: p.blind ? (p.spare ? 2 : 1) : 0 };
    // A raise may not exceed the pot, nor the table limit.
    const top = Math.max(min, Math.min(this.maxBet, even(this.stake + this.pot)));
    const afford = even(p.chips * (p.blind ? 2 : 1));
    if (afford >= min) { L.min = min; L.max = Math.min(top, afford); L.div = p.blind ? 2 : 1; }
    else L.cover = p.chips;
    const a = this.active;
    if (a.length === 2 && this.stake) {
      const o = a.find(x => x.id !== id), c = this.costOf(p, min) * 2;
      if (p.blind || !o.blind) { if (p.chips >= c) L.see = c; }
      else L.blindMan = 1;                                // "you can't see a blind man"
    }
    return L;
  }
  pay(p, n) { p.chips -= n; p.sum += n; this.pot += n; }
  foldCards(p) { this.deck.push(...p.cards, ...(p.spare || [])); p.cards = []; p.spare = null; p.peek = null; p.st = 'fold'; }

  act(id, a) {
    const L = this.legal(id), p = this.get(id);
    if (!L || !a) return false;
    if (a.t === 'look' && L.look) {
      if (p.spare) {
        if (a.v !== 'old' && a.v !== 'new') return false;
        if (a.v === 'old') [p.cards, p.spare] = [p.spare, p.cards];
        p.peek = a.v; this.ev('peek', id);
      } else { p.blind = false; this.ev('look', id); }
      return true;
    }
    if (a.t === 'keep' && L.keep) { this.deck.push(...p.spare); p.spare = null; p.peek = null; p.blind = false; this.ev('look', id); return true; }
    if (a.t === 'throw' && L.keep) { this.deck.push(...p.cards); p.cards = p.spare; p.spare = null; p.peek = null; this.ev('throw', id); return true; }
    if (a.t === 'fold') {
      if (L.keep || L.fold) { this.foldCards(p); this.ev('fold', id); return this.advance(id); }
      return false;
    }
    if (a.t === 'bet' && L.min) {
      const lv = a.v === undefined ? L.min : Number(a.v);
      if (!Number.isInteger(lv) || lv % 2 || lv < L.min || lv > L.max) return false;
      const c = this.costOf(p, lv), raise = lv > this.stake && this.stake > 0;
      this.pay(p, c); p.last = c; this.stake = lv;
      this.ev(raise ? 'raise' : 'bet', id, c); return this.advance(id);
    }
    if (a.t === 'cover' && L.cover !== undefined) {
      const c = p.chips; this.pay(p, c); p.last = c; p.st = 'cover';
      this.covers.push({ id, amt: this.pot }); this.pot = 0;
      this.ev('cover', id, c); return this.advance(id);
    }
    if (a.t === 'see' && L.see) {
      const o = this.active.find(x => x.id !== id);
      this.pay(p, L.see); p.last = L.see; this.ev('see', id, L.see);
      const mine = this.reveal(p), his = this.reveal(o);
      const win = mine > his ? p : o;                     // equal hands: whoever paid to see loses
      (win === p ? o : p).st = 'lost';
      this.settle(win, 'see'); return true;
    }
    return false;
  }
  advance(id) {
    if (this.active.length <= 1) { this.endByFolds(); return true; }
    const n = this.players.length; let i = this.players.findIndex(p => p.id === id);
    for (let k = 0; k < n; k++) {
      i = (i + 1) % n; if (this.players[i].id === this.first) this.round++;
      if (this.players[i].st === 'in') break;
    }
    this.turn = this.players[i].id; return true;
  }
  reveal(p) {
    if (p.spare) {                                        // two unseen hands at a showdown: the better one plays
      if (score(p.spare) > score(p.cards)) [p.cards, p.spare] = [p.spare, p.cards];
      this.deck.push(...p.spare); p.spare = null;
    }
    p.blind = false; p.peek = null; this.show[p.id] = p.cards.slice(); return score(p.cards);
  }
  endByFolds() {
    const w = this.active[0];
    if (!w) {                                             // the last players all left the table: covered hands play off
      const c = this.covers.pop();
      if (c) { this.pot += c.amt; const q = this.get(c.id); if (q) return this.settle(q, 'fold'); }
      this.phase = 'done'; this.turn = null; this.result = { how: 'carry', w: null, pots: [] }; this.check(); return;
    }
    if (this.covers.length) { this.reveal(w); return this.settle(w, 'cover'); }
    if (w.blind && w.chips >= this.nextAnte()) {          // blind survivor: pot carries over, hand is retained (unless they could not pay the next ante)
      if (w.spare) { this.deck.push(...w.cards); w.cards = []; } else { w.spare = w.cards; w.cards = []; }
      w.peek = null; this.phase = 'done'; this.turn = null;
      this.result = { how: 'carry', w: w.id, pots: [], amt: this.pot }; this.ev('carry', w.id, this.pot); this.check(); return;
    }
    this.settle(w, 'fold');
  }
  settle(w, how) {
    const pots = [], got = {}; let cur = w;
    const award = (p, amt) => { if (amt > 0) { p.chips += amt; got[p.id] = (got[p.id] || 0) + amt; } };
    award(cur, this.pot); this.pot = 0;
    while (this.covers.length) {                          // most recent covered pot first
      const c = this.covers.pop(), q = this.get(c.id);
      if (!(cur.id in this.show)) this.reveal(cur);
      if (q && this.reveal(q) > score(cur.cards)) { cur.st = 'lost'; cur = q; } else if (q) q.st = 'lost';
      award(cur, c.amt); how = how === 'fold' ? 'cover' : how;
    }
    for (const id in got) pots.push({ id, amt: got[id] });
    if (Object.values(this.show).some(c => score(c) >= 6 * 4096)) this.needShuffle = true;   // a prial was shown
    this.phase = 'done'; this.turn = null; this.stake = 0;
    const top = pots.slice().sort((a, b) => b.amt - a.amt)[0];
    this.result = { how, w: top ? top.id : cur.id, pots, amt: top ? top.amt : 0 };
    for (const x of pots) this.ev('win', x.id, x.amt); this.check();
  }

  // What one player is allowed to know. Everything sent to a phone, or shown to a bot, comes from here.
  view(id) {
    const me = this.get(id), v = {
      h: this.hand, ph: this.phase, pot: this.pot, cov: this.covers.map(c => ({ id: c.id, amt: c.amt })), stake: this.stake, ante: this.ante, mx: this.maxBet,
      turn: this.turn, dl: this.dealer, rd: this.round, me: id, show: this.show, res: this.result, ev: this.events.slice(-14), start: this.startChips, champ: this.champ, nx: this.base * CLIMB[Math.min(CLIMB.length - 1, CLIMB.indexOf(this.ante / this.base) + 1)], up: this.champ ? 0 : RISE - (this.phase === 'bet' ? (this.played - 1) % RISE + 1 : this.played % RISE),
      P: this.players.map(p => ({ i: p.id, n: p.name, a: p.av, c: p.chips, st: p.st, b: p.blind ? 1 : 0, l: p.last, s: p.sum, x: p.bot ? 1 : 0, r: p.spare ? 1 : 0, o: p.place, g: p.gone ? 1 : 0 })),
    };
    if (me) {
      v.L = this.legal(id);
      v.my = me.st === 'out' || !me.cards.length ? null : (!me.blind || me.peek) ? me.cards.slice() : [-1, -1, -1];
      if (me.peek) v.pk = me.peek;
    }
    return v;
  }
}

// ---------------------------------------------------------------- bots
// Bots only ever receive view(id), so they cannot see anyone else's cards.
export const BOTS = [
  { name: 'Reg',     av: 1, tight: .45, bluff: .10, nerve: .60, raise: .30, tag: 'Never been seen to hurry' },
  { name: 'Dot',     av: 2, tight: .62, bluff: .05, nerve: .35, raise: .22, tag: 'Folds, folds, then pounces' },
  { name: 'Desmond', av: 3, tight: .40, bluff: .20, nerve: .70, raise: .45, tag: 'Raises on a whim' },
  { name: 'Priya',   av: 4, tight: .52, bluff: .12, nerve: .45, raise: .38, tag: 'Counts every card' },
  { name: 'Tam',     av: 5, tight: .25, bluff: .28, nerve: .85, raise: .50, tag: 'Hates looking at his cards' },
  { name: 'Colonel', av: 6, tight: .58, bluff: .08, nerve: .50, raise: .28, tag: 'Plays by the book' },
  { name: 'Bernie',  av: 7, tight: .33, bluff: .16, nerve: .55, raise: .20, tag: 'Pays to see everything' },
  { name: 'Marisol', av: 8, tight: .48, bluff: .22, nerve: .62, raise: .42, tag: 'You will not read her' },
];
export function botDecide(v, bot, rnd = Math.random) {
  const L = v.L; if (!L) return null;
  const skill = bot.skill ?? 1, me = v.P.find(p => p.i === v.me);
  const opp = v.P.filter(p => p.st === 'in' && p.i !== v.me), open = opp.filter(p => !p.b);
  if (L.keep) return { t: percentile(v.my) > .55 ? 'keep' : 'throw' };
  const min = L.min || v.stake || v.ante;
  if (L.look) {
    const pressure = min / v.ante, want = (1 - bot.nerve) * .55 + v.rd * .12 + pressure * .035 + open.length * .03;
    if (L.cover !== undefined || rnd() < want) return { t: 'look', v: L.look === 2 ? (rnd() < .5 ? 'old' : 'new') : undefined };
  }
  const p = me.b ? .5 : percentile(v.my);
  // Open players who keep paying have better hands than average; blind ones have not looked.
  let w = 1;
  for (const o of opp) {
    const t = o.b ? 0 : Math.min(.72, .22 + .09 * v.rd * skill + (o.l > v.ante * 4 ? .08 : 0));
    w *= Math.max(0.03, Math.min(1, me.b ? .5 * (1 - t * .7) : (p - t) / (1 - t)));
  }
  w += (rnd() - .5) * (1 - skill) * .5;
  const cost = L.min ? min / L.div : L.cover, pot = v.pot + v.cov.reduce((s, c) => s + c.amt, 0);
  if (L.cover !== undefined) return { t: p > .55 + bot.tight * .3 || w > cost / (pot + cost) ? 'cover' : 'fold' };
  const odds = cost / (pot + cost), bluffing = rnd() < bot.bluff * (opp.length <= 2 ? 1 : .35) * (min > v.ante * 8 ? .3 : 1);
  if (!bluffing) {
    if (me.b ? min > v.ante * (4 + 10 * bot.nerve) && rnd() < .5 : w < odds * (.7 + bot.tight) && p < .5 + bot.tight * .55 + Math.min(.25, v.rd * .03)) return { t: 'fold' };
  }
  if (L.see) {
    const curious = .12 + v.rd * .07 + (w < .75 ? .22 : 0) + (min > v.ante * 10 ? .2 : 0);
    if (rnd() < curious && !(w > .9 && v.rd < 9)) return { t: 'see' };
  }
  const keen = bluffing ? .5 : me.b ? bot.raise * .28 : w > .55 ? bot.raise + (w - .55) : p > .8 ? bot.raise * .5 : 0;
  let lv = min;
  if (L.max > min && rnd() < keen) {
    const f = .15 + rnd() * .45 * (w > .7 || bluffing ? 1.2 : .7);
    lv = Math.min(L.max, Math.max(min + 2, even(min + pot * f)));
    const step = lv >= 100 ? 20 : lv >= 40 ? 10 : v.ante >= 10 ? 10 : 2;
    lv = Math.max(min, Math.min(L.max, Math.round(lv / step) * step));
  }
  return { t: 'bet', v: lv };
}
