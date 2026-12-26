// Runs a table in real time: bot thinking, turn clocks, dealing the next hand.
// Used on the phone for practice games and by the server for online ones.
import { Table, BOTS, MAX_PLAYERS, botDecide } from './engine.js';

// No two players at a table look alike: whoever comes second to an animal gets one that nobody has.
const ANIMALS = [0, 9, 10, 11, 1, 2, 3, 4, 5, 6, 7, 8];     // the first four belong to no bot
export const freeAnimal = (want, taken) => { want = Math.abs(want | 0) % ANIMALS.length; return taken.includes(want) ? ANIMALS.find(a => !taken.includes(a)) ?? want : want; };

export const TURN_MS = 20000;                              // time to stay in or fold; run out and you fold

export class Host {
  constructor({ rules = {}, seats = 5, skill = .85, bots = true, turnMs = 0, auto = turnMs > 0, pace = 1, onView }) {
    this.table = new Table(rules); this.rules = rules; this.seats = Math.min(MAX_PLAYERS, seats); this.skill = skill;
    this.bots = bots; this.turnMs = turnMs; this.auto = auto; this.pace = pace; this.onView = onView; this.humans = new Map(); this.timer = null; this.deadline = 0; this.dead = false;
  }
  // Before the first hand a newcomer gets a full stack. Once play has begun nobody brings new chips to the table: until the first
  // knockout a latecomer takes over a bot's seat and chips; after that they watch, and play in the next game.
  addHuman(id, name, av) {
    const t = this.table; if (this.humans.has(id)) return false;
    const here = t.players.filter(p => !p.gone), late = t.running, shut = late && t.shut; let chips = this.owed?.get(id), leaver = null;
    if (chips === undefined) {
      const bots = here.filter(p => p.bot && (!late || (shut ? p.place : p.chips > 0))); leaver = bots.find(p => p.av === av) || bots[0] || null; const twin = leaver?.av === av;
      if (here.length < this.seats && !twin) leaver = late && !shut ? leaver : null;
      if (here.length >= this.seats && !leaver) {            // every seat is taken. If a bot will make room next game, pull up a chair and watch
        if (!shut || here.filter(p => !p.bot).length >= this.seats) return false; if (here.length >= MAX_PLAYERS) return 'later';
      }
      if (late && !shut) chips = leaver ? leaver.chips : Math.min(...t.alive.map(p => p.chips));
    }
    av = freeAnimal(av, here.filter(p => p !== leaver && (late || !p.bot)).map(p => p.av));
    if (!late) for (const p of here) if (p.bot && p !== leaver && p.av === av) p.av = freeAnimal(av, here.map(x => x.av));
    const sit = { id, name, av, ...(shut || late && !(chips > 0) ? { watch: true } : chips > 0 ? { chips } : {}) };
    if (t.players.length < MAX_PLAYERS) { t.add(sit); if (leaver) t.remove(leaver.id); }
    else { if (leaver) t.remove(leaver.id); if (!t.add(sit)) { if (chips) (this.owed ||= new Map()).set(id, chips); return 'later'; } }
    this.owed?.delete(id); this.humans.set(id, { on: true, idle: 0 }); this.fill(); this.changed(); return true;
  }
  removeHuman(id) { this.humans.delete(id); this.table.remove(id); this.table.check(); this.fill(); this.changed(); }
  setOnline(id, on) { const h = this.humans.get(id); if (h) { h.on = on; h.off = on ? 0 : Date.now(); if (on) h.idle = 0; this.changed(); } }
  fill() {
    const t = this.table; if (t.running) return;            // no new stacks in the middle of a game
    if (this.bots) while (t.players.filter(p => !p.gone).length < this.seats && t.players.length < MAX_PLAYERS) {
      const names = t.players.map(p => p.name), looks = t.players.filter(p => !p.gone).map(p => p.av), rest = BOTS.filter(b => !names.includes(b.name)), own = rest.filter(b => !looks.includes(b.av)), pool = own.length ? own : rest;
      if (!pool.length) break;
      const b = pool[Math.floor(Math.random() * pool.length)];
      let id; do id = 'b' + Math.floor(Math.random() * 1e6).toString(36); while (t.get(id));
      t.add({ id, name: b.name, av: freeAnimal(b.av, looks), bot: { ...b, skill: this.skill } });
    }
  }
  start() { this.fill(); this.nextHand(); }
  newGame() { const t = this.table; t.newGame(); while (t.players.length > this.seats) { const b = t.players.find(p => p.bot); if (!b) break; t.remove(b.id); } }
  nextHand() { if (this.table.champ) this.newGame(); this.fill(); if (this.table.startHand()) this.dealing = true; this.changed(); }
  act(id, a) {
    const h = this.humans.get(id); if (!h) return false;
    if (a && a.t === 'next') { if (this.table.phase !== 'bet' && !this.auto) this.nextHand(); return true; }
    if (a && a.t === 'new') { if (!this.auto && (this.table.champ || this.table.get(id)?.place)) { this.table.phase = 'done'; this.newGame(); this.nextHand(); } return true; }
    const ok = this.table.act(id, a); if (ok) { h.idle = 0; this.changed(); } return ok;
  }
  changed() {
    if (this.dead) return;
    clearTimeout(this.timer); const t = this.table, idle = !t.champ && this.humans.size > 0 && [...this.humans.keys()].every(id => t.get(id)?.place), P = this.pace * (idle && [...this.humans.keys()].every(id => t.get(id).st === 'out') ? .3 : 1); let wait = 0, fn = null;
    if (t.phase === 'bet') {
      const p = t.get(t.turn), deal = this.dealing ? 900 + t.players.length * 330 : 0; this.dealing = false;
      const key = t.hand + '/' + t.turn + '/' + t.round;
      if (p.bot) {
        const L = t.legal(p.id), quick = L && !L.look ? 1 : .8;
        wait = deal * P + (750 + Math.random() * 1100) * quick * P;
        fn = () => { if (!t.act(p.id, botDecide(t.view(p.id), p.bot))) t.act(p.id, { t: 'fold' }); this.changed(); };
      } else if (this.turnMs) {
        const h = this.humans.get(p.id) || {};
        if (this.key !== key) { this.key = key; this.deadline = Date.now() + deal * P + (h.on === false ? 2500 : this.auto && h.idle > 1 ? this.turnMs / 3 : this.turnMs); }
        wait = Math.max(0, this.deadline - Date.now());
        fn = () => { h.idle = (h.idle || 0) + 1; t.act(p.id, { t: 'fold' }); t.ev('time', p.id); this.changed(); };
      }
    } else if (t.phase === 'done' && (this.auto || !this.humans.size || idle)) {
      const r = t.result; wait = t.champ ? 15000 * P : (r && Object.keys(t.show).length ? 6500 : 4200) * P;
      fn = () => { this.expire(); this.nextHand(); };
    }
    if (fn && !this.held) this.timer = setTimeout(fn, wait);
    this.left = t.phase === 'bet' && this.turnMs && !t.get(t.turn).bot ? Math.max(0, this.deadline - Date.now()) : 0;
    this.broadcast();
  }
  expire() { for (const [id, h] of [...this.humans]) if (!h.on && Date.now() - h.off > 60000) { this.humans.delete(id); this.table.remove(id); this.onGone?.(id); } this.table.check(); }
  broadcast() { for (const id of this.humans.keys()) this.onView(id, this.view(id)); }
  view(id) {
    const v = this.table.view(id);
    if (this.turnMs) { v.ms = this.table.phase === 'bet' && !this.table.get(this.table.turn).bot ? Math.max(0, this.deadline - Date.now()) : 0; v.tm = this.turnMs; }
    const off = [...this.humans].filter(([, h]) => !h.on).map(([i]) => i); if (off.length) v.off = off;
    return v;
  }
  // Against the bots only: the clock stops while you read the rules or leave the app.
  hold(on) { if (this.auto || this.dead || !!this.held === on) return; this.held = on; if (on) { clearTimeout(this.timer); this.rest = Math.max(0, this.deadline - Date.now()); } else { this.deadline = Date.now() + this.rest; this.changed(); } }
  stop() { this.dead = true; clearTimeout(this.timer); }
}
