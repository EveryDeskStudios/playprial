import { describe, percentile, score } from './engine.js';
import { face, animal, preload, FACES } from './faces.js'; import { play, buzz, wake, setSound } from './audio.js'; import { local, online, roomHost, roomJoin, roomTables, cleanName } from './net.js'; import { rude } from './names.js'; import { SERVER } from './config.js'; import { cardFace } from './art.js';
const $ = i => document.getElementById(i), el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; }, money = n => Math.round(n).toLocaleString('en-GB');
const store = { get(k, d) { try { return { ...d, ...JSON.parse(localStorage.getItem('prial.' + k)) }; } catch { return { ...d }; } }, set(k, v) { try { localStorage.setItem('prial.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const me = store.get('me', { name: 'You', av: [0, 9, 10, 11][Math.floor(Math.random() * 4)], sound: true, hints: true, server: '' }), cfg = store.get('cfg', { seats: 6, skill: .85, ante: 10, shuffleEvery: false, bots: true, pace: 1 }), rec = store.get('rec', { games: 0, titles: 0, hands: 0, won: 0, best: 0, top: '', topS: 0 });
if (rude(me.name)) me.name = 'You';
const saveMe = () => { store.set('me', me); setSound(me.sound); }; setSound(me.sound);
let scene, game = null, view = null, lastEv = 0, bubbles = {}, raising = null, lobby = null, room = null, roomKnown = false, clock = 0, installer = null;

// ---------------------------------------------------------------- sheets
let closeCb = null;
function sheet(title, nodes, onClose) { closeCb = onClose || null; const x = el('button', { className: 'x', textContent: '×', onclick: shut }); x.setAttribute('aria-label', 'Close'); $('sheet').replaceChildren(el('div', { className: 'top' }, el('h2', { textContent: title }), x), ...nodes); $('veil').hidden = false; $('sheet').scrollTop = 0; hold(true); }
function shut() { $('veil').hidden = true; const f = closeCb; closeCb = null; f?.(); if ($('veil').hidden) hold(false); }
function hold(on) { if (!game?.canNext) return; if (on) cancelAnimationFrame(clock); game.host.hold(on); }       // practice games wait for you; games with people do not
$('veil').addEventListener('click', e => { if (e.target === $('veil')) shut(); }); addEventListener('keydown', e => { if (e.key === 'Escape' && !$('veil').hidden) shut(); });
const seg = (label, opts, get, set, note) => { const row = el('div', { className: 'seg' }), n = el('small'); const draw = () => { row.replaceChildren(...opts.map(([v, t]) => { const b = el('button', { textContent: t, onclick: () => { set(v); play('tap'); draw(); } }); b.setAttribute('aria-pressed', get() === v); return b; })); n.textContent = typeof note === 'function' ? note(get()) : note || ''; n.hidden = !n.textContent; }; draw(); return el('div', { className: 'opt' }, el('span', { textContent: label }), row, n); };
const btn = (t, cls, f) => el('button', { className: 'btn ' + cls, textContent: t, onclick: f }), para = h => el('div', { className: 'txt', innerHTML: h });
const setCfg = k => v => { cfg[k] = v; store.set('cfg', cfg); };
const tableOpts = net => [
  seg(net ? 'Seats at the table' : 'Players, including you', [2, 3, 4, 5, 6, 7, 8].map(n => [n, String(n)]), () => cfg.seats, setCfg('seats')),
  ...(net ? [seg('Empty seats', [[true, 'Bots fill them'], [false, 'Leave empty']], () => cfg.bots, setCfg('bots'))] : []),
  seg('Bots', [[.35, 'Gentle'], [.85, 'Steady'], [1, 'Sharp']], () => cfg.skill, setCfg('skill')),
  seg('Ante', [[10, '10'], [20, '20'], [50, '50']], () => cfg.ante, setCfg('ante'), v => `Everyone starts with ${money(v * 200)} chips, and there are no more. The ante goes up by ${v} every hand.`),
  seg('Shuffling', [[false, 'Traditional'], [true, 'Every hand']], () => cfg.shuffleEvery, setCfg('shuffleEvery'), v => v ? 'A full shuffle before each deal.' : 'Cards go under the pack unshuffled until a prial is shown, so sharp memories pay.'),
];
const NONAME = 'Type a name so your friends know who you are.', RUDE = 'That name isn’t allowed at the table. Please pick another.';
function whoBtn() { $('who').innerHTML = face(me.av) + '<span><b></b><small>Change name or animal</small></span>'; $('who').querySelector('b').textContent = me.name; }
function whoSheet() {
  const i = el('input', { type: 'text', id: 'name', maxLength: 12, value: me.name, autocomplete: 'off' }); i.setAttribute('aria-label', 'Your name'); const bad = note(RUDE), check = () => { bad.hidden = !rude(i.value); return bad.hidden; }; i.oninput = check; check(); const g = el('div', { className: 'pics' }), big = el('div', { className: 'pic' }), kind = el('small');
  const pick = k => { me.av = k; big.innerHTML = face(k); kind.textContent = `The ${animal(k)}`; [...g.children].forEach((b, n) => b.setAttribute('aria-pressed', n === k)); };
  g.append(...Array.from({ length: FACES }, (_, k) => { const b = el('button', { className: 'pic', innerHTML: face(k), onclick: () => { play('tap'); pick(k); gesture(big, 'raise'); } }); b.setAttribute('aria-label', animal(k)); return b; })); pick(me.av);
  sheet('You at the table', [el('div', { className: 'card' }, big, el('div', { className: 'opt' }, el('span', { textContent: 'Name' }), i, kind)), bad, g, seg('Sound and vibration', [[true, 'On'], [false, 'Off']], () => me.sound, v => { me.sound = v; saveMe(); }), seg('Hand hints', [[true, 'On'], [false, 'Off']], () => me.hints, v => { me.hints = v; saveMe(); }, 'Shows how strong your hand is after you look.'), btn('Done', 'main', () => { if (check()) shut(); else i.focus(); })], () => { if (!rude(i.value)) me.name = cleanName(i.value); saveMe(); whoBtn(); if (view) render(view); else if (scene && !$('home').hidden) crowd(); });
}
const RANKS = [['Prial', 'Three of a kind. Threes beat everything, then aces, kings and down.', [40, 14, 1]], ['Running flush', 'Three in a row, same suit. A-2-3 is best, then A-K-Q.', [13, 14, 25]], ['Run', 'Three in a row, mixed suits. A-2-3 is best.', [8, 22, 36]], ['Flush', 'Three of the same suit.', [50, 44, 41]], ['Pair', 'Two alike. The third card breaks a tie.', [7, 33, 12]], ['High card', 'None of the above. An ace is high.', [11, 21, 29]]];
const rankRows = () => RANKS.map(([n, d, c]) => el('div', { className: 'hand' }, el('span', {}, ...c.map(cardFace)), el('div', {}, el('b', { textContent: n }), el('small', { textContent: d }))));
function rules() {
  sheet('How to play', [para('<p>Everyone puts in an ante and gets three cards. Bet that yours are the best, or make everyone believe it. Last player in takes the pot.</p>'), ...rankRows(), para(`<p><b>Betting.</b> Go round the table clockwise. Match the last bet, raise it, or fold. It keeps going round until all but one have folded, or two are left and one pays to see. A raise can be no bigger than the pot.</p>
<p><b>The clock.</b> You have 20 seconds to stay in or fold. Run out of time and you fold. Against the bots, the clock stops while you read this or have the menu open.</p>
<p><b>Playing blind.</b> Leave your cards face down and every bet costs you half. You can look when it is your turn, and then you pay full price.</p><p><b>Seeing.</b> Only when two are left. It costs double your normal bet. If the hands are equal, whoever paid to see loses.</p><p><b>You can’t see a blind man.</b> If your last opponent is blind and you are not, you can only bet or fold. They can see you.</p>
<p><b>Winning blind.</b> If everyone folds to a blind player, the pot stays for the next deal and they keep their unseen hand as well as a new one. Look at either: keep it and the other goes, or throw it in and play the other blind. If both are still unseen at a showdown, this table plays the better one.</p>
<p><b>Covering the pot.</b> Can’t afford the bet in the middle of a hand? Put in everything you have and your cards sit on that pot. The others start a new pot, and its winner plays you for yours. The new pot’s winner takes a tie.</p><p><b>Knockout.</b> Everyone starts level and nobody gets more chips. If you can’t pay the next ante, you are out. The ante goes up by the starting amount every hand, and the last player left wins the game. Late arrivals take over a bot’s chips until the first knockout; after that they watch until the next game.</p><p>If everyone folds to a blind player who couldn’t pay the next ante, they take the pot at once.</p>`), btn('Got it', 'main', shut)]);
}
function stats() { const s = (n, t) => { const d = el('div'); d.append(el('span', { className: 'num', textContent: n }), t); return d; }; sheet('Your record', [el('div', { className: 'stat' }, s(money(rec.titles), 'games won'), s(money(rec.games), 'games finished'), s(money(rec.hands), 'hands played'), s(money(rec.won), 'pots won'), s(money(rec.best), 'biggest pot'), s(rec.hands ? Math.round(rec.won / rec.hands * 100) + '%' : '0%', 'of hands won')), para('<p>Best hand held: <b></b></p>'), btn('Done', 'main', shut)]); $('sheet').querySelector('.txt b').textContent = rec.top || 'none yet'; }

// ---------------------------------------------------------------- starting games
const inClaude = () => !!window.claude, native = () => !!window.Capacitor?.isNativePlatform?.(), hosted = () => !inClaude() && !native() && /^https?:$/.test(location.protocol);
const wsUrl = () => me.server || SERVER || (hosted() ? location.origin.replace(/^http/, 'ws') : ''), siteUrl = () => { const u = me.server || SERVER; return u ? u.replace(/^ws/, 'http').replace(/\/*$/, '/') : hosted() ? location.origin + location.pathname : ''; };
let inLobby = false, lobbyErr = '', status = '', ticket = 0, listTables = null, seatAt = 0;
const address = code => { if (hosted()) try { history.replaceState(null, '', location.pathname + (code ? '#' + code : '')); } catch { /* sandboxed */ } };
const cb = {
  onView, onStatus(t) { status = t; view ? render(view) : waiting(t); },
  onLobby(l) { lobby = l; if (!l.started) lobbySheet(); else if (inLobby) { inLobby = false; closeCb = null; $('veil').hidden = true; } if (view) render(view); else if (l.started) waiting('You’ll be dealt in as soon as there’s a seat.'); },
  onSeat(s) { seatAt = Date.now(); store.set('seat', s ? { ...s, at: seatAt } : {}); address(s?.code); },
  onError(m, fatal) { if (fatal) { quit(); sheet('Table closed', [note(m), btn('Back to the bar', 'main', shut)]); } else { lobbyErr = m; if (inLobby) lobbySheet(); } },
};
const note = t => el('p', { className: 'err', textContent: t }), waiting = t => $('acts').replaceChildren(...(t ? [el('div', { className: 'wait', textContent: t })] : [])), heading = t => el('span', { textContent: t, style: 'font-weight:700' });
function enter(t) { shut(); scene.endPoster(); view = null; lastEv = 0; raising = null; lobby = null; lobbyErr = ''; status = ''; bubbles = {}; $('seats').replaceChildren(); $('mine').hidden = true; $('tally').textContent = ''; waiting(t); $('home').hidden = true; $('hud').hidden = false; stayAwake(true); }
function botSheet() { sheet('Play the regulars', [...tableOpts(false), seg('Speed', [[1.4, 'Relaxed'], [1, 'Normal'], [.6, 'Quick']], () => cfg.pace, setCfg('pace')), btn('Sit down', 'main', () => { enter(); scene.speed = cfg.pace; game = local(cfg, me, cb); })]); }
async function sit(connect) {
  const t = ++ticket; wake(); enter('Connecting…'); scene.speed = 1;
  try { const g = await connect(); if (t !== ticket) return g.leave(); game = g; }
  catch (e) { console.warn('could not connect', e?.code || e); if (t !== ticket) return; quit(); peopleSheet(/^(not_|revoked|capability_)/.test(e?.code) ? 'Live tables aren’t open to you on this page. You can still play the regulars.' : 'The live connection is not answering. Try again in a moment.'); }
}
const joinCode = code => sit(() => online(wsUrl(), { t: 'join', code }, me, cb)), openOnline = () => sit(() => online(wsUrl(), { t: 'open', seats: cfg.seats, bots: cfg.bots, skill: cfg.skill, rules: { ante: cfg.ante, shuffleEvery: cfg.shuffleEvery } }, me, cb));
function nameField() {                                    // friends need to see a real name, not "You"
  const i = el('input', { type: 'text', id: 'nick', maxLength: 12, value: me.name === 'You' ? '' : me.name, placeholder: 'What your friends call you', autocomplete: 'off' }); i.setAttribute('aria-label', 'Your name');
  return [el('div', { className: 'opt' }, el('span', { textContent: 'Your name' }), i), () => { const t = i.value.trim(); if (!t || /^you$/i.test(t)) return NONAME; if (rude(t)) return RUDE; me.name = cleanName(t); saveMe(); whoBtn(); return ''; }];
}
function peopleSheet(err, typed = '') {
  const n = err ? [note(err)] : [], [nick, takeName] = nameField(), code = el('input', { type: 'text', id: 'code', className: 'code', maxLength: 4, value: typed, placeholder: 'CODE', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false }); code.setAttribute('aria-label', 'Table code');
  const named = f => () => { const no = takeName(); return no ? peopleSheet(no, code.value) : f(); }; let list = null;
  if (inClaude() && !roomKnown) n.push(el('p', { textContent: 'Connecting to other players…' }));
  else if (inClaude() && !room) n.push(el('p', { textContent: 'Live tables aren’t open to you on this page. You can still play the regulars.' }));
  else if (inClaude()) {
    const box = el('div', { className: 'opt', id: 'tables' });
    list = () => { const all = roomTables(room); box.replaceChildren(heading('Tables open now'), ...all.map(t => el('div', { className: 'tbl' }, el('span', { innerHTML: face(t.av) }), el('div', {}, el('b', { textContent: t.name + '’s table' }), el('small', { textContent: `${t.people === 1 ? '1 person' : t.people + ' people'}, ${t.started ? 'playing now' : 'about to start'}` })), btn('Join', '', named(() => sit(() => roomJoin(room, t, me, cb)))))), ...(all.length ? [] : [el('small', { textContent: 'None yet. When someone here opens a table, it shows up in this list.' })])); };
    n.push(nick, box, heading('Or open your own'), ...tableOpts(true), btn('Open a table', 'main', named(() => sit(() => roomHost(room, cfg, me, cb)))));
  } else if (wsUrl()) n.push(nick, el('div', { className: 'opt' }, el('span', { textContent: 'Join a friend’s table' }), el('div', { className: 'pair' }, code, btn('Join', '', named(() => { const c = code.value.trim().toUpperCase(); /^[A-Z2-9]{4}$/.test(c) ? joinCode(c) : peopleSheet('Type the four characters of the table code.', c); })))), heading('Or open your own'), ...tableOpts(true), btn('Open a table', 'main', named(openOnline)));
  if (!inClaude() && !SERVER && (!hosted() || me.server)) { const s = el('input', { type: 'text', id: 'server', value: me.server, placeholder: 'https://your-prial-address', autocomplete: 'off', autocapitalize: 'none', spellcheck: false, onchange: () => { const t = s.value.trim().replace(/^http/i, 'ws').replace(/\/+$/, ''); me.server = /^wss?:\/\/[^\s]+$/.test(t) ? t : ''; saveMe(); peopleSheet(s.value.trim() && !me.server ? 'That address should start with https://' : ''); } }); s.setAttribute('aria-label', 'Game address'); n.push(el('div', { className: 'opt' }, el('span', { textContent: 'Game address' }), s, el('small', { textContent: 'The web address where your group’s Prial runs.' }))); }
  sheet('Play with people', n, () => { listTables = null; }); listTables = list; list?.();
}
function inviteSheet(code, err) { const [nick, takeName] = nameField(); sheet('Join table ' + code, [...(err ? [note(err)] : []), nick, btn('Sit down', 'main', () => { const no = takeName(); return no ? inviteSheet(code, no) : joinCode(code); })], () => address()); }
function backSheet(s) { const no = () => { cb.onSeat(null); }; sheet('Table ' + s.code, [el('p', { textContent: 'You were sitting at this table. Your seat is kept for about a minute; after that you join as a new player.' }), btn('Go back to the table', 'main', () => { closeCb = null; sit(() => online(s.url, { t: 'back', code: s.code, token: s.token }, me, cb)); }), btn('Leave it', '', shut)], no); }
function inviteRow(code) {                                // one tap to send the link from a phone, or copy it on a computer
  const url = siteUrl() + '#' + code, text = 'Join my three card brag table on Prial.', b = btn(navigator.share ? 'Send the invite link' : 'Copy the invite link', 'look', async () => { try { if (navigator.share) await navigator.share({ title: 'Prial', text, url }); else { await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; } } catch (e) { if (e?.name !== 'AbortError') b.textContent = 'Copy the link shown here'; } });
  return el('div', { className: 'opt' }, b, el('small', { className: 'link', textContent: url }));
}
function lobbySheet() {
  inLobby = true; const l = lobby, self = l.people.filter(p => p.n === cleanName(me.name)), swap = self.length === 1 && self[0].a !== me.av, free = Math.max(0, (l.seats || 0) - l.people.length), err = lobbyErr; lobbyErr = '';
  sheet(!inClaude() ? 'Table ' + l.code : l.host ? 'Your table' : 'Waiting to start', [...(err ? [note(err)] : []), ...(inClaude() ? [el('p', { textContent: l.host ? 'Anyone else with this page open can join from “Play with people”. Keep this device awake, because it deals the cards.' : 'The dealer will start when everyone is here.' })] : [el('p', { textContent: `Friends can tap your link, or open Prial and type the code ${l.code}.` }), inviteRow(l.code)]),
    el('div', { className: 'ppl' }, ...l.people.map(p => { const d = el('div', { innerHTML: face(p.a) }); d.append(p.n); return d; }), ...Array.from({ length: free }, () => el('div', {}, el('div', { className: 'free' }), cfg.bots && l.host ? 'Bot' : 'Free'))),
    ...(swap ? [el('small', { textContent: `Someone here is already the ${animal(me.av)}, so you are the ${animal(self[0].a)}.` })] : []),
    l.host ? btn('Deal the cards', 'main', () => { wake(); if (l.people.length < 2 && !cfg.bots) { lobbyErr = 'You need at least two people, or let bots fill the seats.'; return lobbySheet(); } game.start(); }) : el('p', { textContent: inClaude() ? '' : 'Waiting for the host to deal.', hidden: inClaude() })], () => { if (inLobby) { inLobby = false; quit(); } });
}
function quit() { ticket++; inLobby = false; closeCb = null; $('veil').hidden = true; game?.leave(); game = null; view = null; stayAwake(false); cancelAnimationFrame(clock); $('hud').hidden = true; $('home').hidden = false; home(); }
const sideBySide = () => matchMedia('(max-height:560px),(max-height:700px) and (min-width:900px)').matches;
function home() { const side = sideBySide(), h = $('home').firstElementChild.getBoundingClientRect(), m = $('home').lastElementChild.getBoundingClientRect(); const fit = room => { scene.pads = { top: Math.round(h.bottom + room), bottom: side ? 10 : Math.round(innerHeight - m.top + 4), right: side ? Math.round(innerWidth - m.left + 10) : 0 }; scene.resize($('app').clientWidth, $('app').clientHeight); return h.bottom - crowd(); }, over = fit(44); if (over > 0) fit(44 + over); scene.poster(); }     // the table drops until its players clear the title
const regulars = [1, 2, 3, 4, 5, 6, 7, 8].sort(() => Math.random() - .5);
function crowd() {                                        // five of the regulars, waiting round the far side of the table
  const box = $('crowd'), who = regulars.filter(a => a !== me.av).slice(0, 5), key = who.join(); if (box.dataset.k !== key) { box.dataset.k = key; box.replaceChildren(...who.map((a, i) => { const e = el('div', { className: 'pic', innerHTML: face(a) }); e.style.animationDelay = .25 + i * .09 + 's'; return e; })); }
  const arc = Array.from({ length: 81 }, (_, i) => scene.rim(-Math.PI / 2 + (i / 40 - 1) * 1.3)), run = [0]; arc.slice(1).forEach((p, i) => run.push(run[i] + Math.hypot(p[0] - arc[i][0], p[1] - arc[i][1])));   // evenly spaced as seen, not by angle
  const gap = run.at(-1) / 4, P = [0, 1, 2, 3, 4].map(i => arc[run.findIndex(d => d >= gap * i - .01)]);
  const s = Math.round(Math.max(56, Math.min(112, gap * 1.08))); box.style.setProperty('--s', s + 'px'); P.forEach((p, i) => { const e = box.children[i]; e.style.translate = `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`; e.style.zIndex = i === 2 ? 0 : 1; }); return Math.min(...P.map(p => p[1])) - s * .8;
}
function menu() { const net = lobby && !inClaude(); sheet(net ? 'Table ' + lobby.code : 'Menu', [btn('Carry on', 'main', shut), ...(net ? [inviteRow(lobby.code)] : []), btn('How to play', '', rules), btn('Name, sound and hints', '', whoSheet), btn('Leave the table', '', () => { closeCb = null; quit(); })]); }
let lock = null; async function stayAwake(on) { if (inClaude()) return; try { if (on && !lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock?.request('screen') || null; lock?.addEventListener('release', () => { lock = null; }); } else if (!on) { await lock?.release(); lock = null; } } catch { lock = null; } }

// ---------------------------------------------------------------- the game on screen
const nm = (v, id) => id === v.me ? 'You' : v.P.find(p => p.i === id)?.n || 'Someone';
const MOVES = { raise: ['translateY(-12%) scale(1.13)', 'none', 'translateY(-5%) scale(1.05)'], bet: ['translateY(-6%) scale(1.05)'], see: ['translateY(-4%) scale(1.16)'], look: ['rotate(-9deg)', 'rotate(6deg)'], fold: ['translateY(5%) rotate(-10deg) scale(.95)'] };
function gesture(e, m) { const a = e?.querySelector('.av'); if (a && MOVES[m] && !scene?.still) a.animate([{ transform: 'none' }, ...MOVES[m].map(t => ({ transform: t })), { transform: 'none' }], { duration: 260 + MOVES[m].length * 130, easing: 'ease-out' }); }
const portrait = id => id === view?.me ? $('mine').firstElementChild : $('seats').querySelector(`[data-i="${CSS.escape(id)}"]`);
function say(id, t, ms = 1700) { bubbles[id] = { t, end: performance.now() + ms }; const s = $('seats').querySelector(`[data-i="${CSS.escape(id)}"] .say`); if (s) { const seat = s.parentElement; s.textContent = t; s.classList.add('on'); seat.style.zIndex = 3; clearTimeout(s._t); s._t = setTimeout(() => { s.classList.remove('on'); seat.style.zIndex = ''; }, ms); } }
function onView(v) {
  if ($('hud').hidden) return; status = ''; if (lobby && Date.now() - seatAt > 10000 && !inClaude()) { const s = store.get('seat', {}); if (s.token) { seatAt = Date.now(); store.set('seat', { ...s, at: seatAt }); } } const old = view; view = v; if (v.h && inLobby) { inLobby = false; closeCb = null; $('veil').hidden = true; }
  const fresh = !old, evs = v.ev.filter(e => e.k > lastEv); lastEv = v.ev.at(-1)?.k ?? lastEv; const newHand = old && v.h !== old.h || (!old && v.rd === 1);
  render(v); scene.sync(v, fresh && !newHand && v.h > 0);
  if (!fresh || newHand) for (const e of evs) {
    const mine = e.p === v.me;
    if (e.t === 'bet' || e.t === 'raise' || e.t === 'see' || e.t === 'cover') { scene.betFx(e.p, e.v); say(e.p, e.t === 'raise' ? 'Raise ' + money(e.v) : e.t === 'see' ? 'See you, ' + money(e.v) : e.t === 'cover' ? 'Covers the pot' : (v.P.find(p => p.i === e.p)?.b ? 'Blind ' : 'Bet ') + money(e.v)); }
    gesture(portrait(e.p), e.t === 'cover' || e.t === 'throw' ? 'raise' : e.t); if (e.t === 'fold') { say(e.p, 'Fold', 1100); if (mine) buzz(); } if (e.t === 'look') say(e.p, 'Looks', 900); if (e.t === 'time') say(e.p, 'Out of time', 1600); if (e.t === 'throw') say(e.p, 'Throws one in', 1200);
    if (e.t === 'win') { scene.winFx(e.p, e.v); if (mine) { setTimeout(() => play('win'), 1100); buzz('HEAVY'); } } if (e.t === 'bust') { setTimeout(() => say(e.p, 'I’m out!', 2200), 1500); if (mine) setTimeout(() => play('lose'), 1500); } if (e.t === 'champ' && mine) { setTimeout(() => play('win'), 2300); }
    if (e.t === 'ante') setTimeout(() => play('chip'), 60);
  }
  if (v.turn === v.me && old?.turn !== v.me && v.L) setTimeout(() => { if (view?.turn === v.me) { play('turn'); buzz('MEDIUM'); } }, newHand ? 900 : 250);
  if (v.my && v.my[0] >= 0) { const s = score(v.my); if (s > rec.topS) { rec.topS = s; rec.top = describe(v.my); store.set('rec', rec); } }
  if (v.ph === 'done' && old?.ph === 'bet') { const m = v.P.find(p => p.i === v.me); if (m && (m.o > 0 && !old.P.find(p => p.i === v.me)?.o || v.champ === v.me)) { rec.games++; if (v.champ === v.me) rec.titles++; store.set('rec', rec); } if (m && m.st !== 'out') { rec.hands++; const w = v.res?.pots.find(p => p.id === v.me); if (w) { rec.won++; rec.best = Math.max(rec.best, w.amt); } else if (v.show[v.me]) setTimeout(() => play('lose'), 900); store.set('rec', rec); } }
}
const nth = n => n + (n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
const mood = (v, p) => (v.turn === p.i ? ' turn' : '') + (v.res?.pots.some(x => x.id === p.i) || v.ph === 'done' && v.res?.w === p.i || v.champ === p.i ? ' won' : p.o || p.st === 'fold' || p.st === 'out' && v.h || p.g || v.off?.includes(p.i) ? ' dim asleep' : '');
function render(v) {
  const box = $('seats'), have = new Map([...box.children].map(e => [e.dataset.i, e]));
  for (const p of v.P) {
    let e = have.get(p.i); have.delete(p.i);
    if (!e) { e = el('div', { className: 'seat', innerHTML: `<div class="pic">${face(p.a)}</div><u><b></b><i></i></u><em hidden></em><span class="say"></span>` }); e.dataset.i = p.i; box.append(e); }
    e.hidden = p.i === v.me; e.querySelector('b').textContent = p.n; e.querySelector('i').textContent = p.o ? '' : money(p.c); const open = v.show?.[p.i]; e.className = 'seat' + mood(v, p) + (open ? ' open' : '');
    const t = e.querySelector('em'), win = v.res?.pots.some(x => x.id === p.i), off = v.off?.includes(p.i), s = p.g ? 'Left' : v.champ === p.i ? 'Champion' : p.o && !open ? (p.o > 0 ? 'Out, ' + nth(p.o) : 'Watching') : win ? 'Winner' : open ? p.n : off ? 'Away' : p.st === 'fold' ? 'Folded' : p.st === 'cover' ? 'Covering' : p.st === 'in' && p.b && v.ph === 'bet' ? (p.r ? 'Blind, 2 hands' : 'Blind') : v.ph === 'bet' && p.st === 'out' ? 'Next hand' : ''; t.textContent = s; t.hidden = !s; t.className = win || v.champ === p.i ? 'w' : p.o && !open ? 'f' : open ? 'n' : p.st === 'fold' || off || p.g || p.st === 'out' ? 'f' : '';
    let r = e.querySelector('.ring'); if (v.tm && v.turn === p.i && !p.x) { if (!r) { e.querySelector('.pic').insertAdjacentHTML('beforeend', '<svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46.500" pathLength="100"/></svg>'); } } else r?.remove();
  }
  have.forEach(e => e.remove());
  const cov = v.cov.reduce((s, c) => s + c.amt, 0), tl = $('tally'); tl.replaceChildren(el('span', { className: 'num', textContent: v.pot || cov ? 'Pot ' + money(v.pot) : v.h ? 'Hand ' + v.h : 'Prial' }), el('small', { textContent: status || (cov ? `${money(cov)} covered` : v.ph === 'bet' ? (v.stake ? `${money(v.stake)} to stay, ${money(v.stake / 2)} blind` : `Opening bet from ${money(v.ante)}`) : v.h && !v.champ ? `Ante ${money(v.ante)}` : '') }));
  mine(v); acts(v); tick(); measure();
}
function mine(v) {
  const m = v.P.find(p => p.i === v.me), box = $('mine'), [pic, a, b] = box.children; box.hidden = !m; if (!m) return; const open = v.my && v.my[0] >= 0;
  if (pic.dataset.a !== String(m.a)) { pic.dataset.a = m.a; pic.innerHTML = face(m.a); } pic.className = 'pic' + mood(v, m).replace(' dim', ''); pic.hidden = v.ph === 'done' && v.res?.w === v.me;   /* the winner's picture moves to the result */ let t = '', s = '';
  if (m.o && !v.show[v.me]) { t = m.o > 0 ? `You’re out, ${nth(m.o)} place` : 'You’re watching'; s = 'You play in the next game'; } else if (m.st === 'fold') { t = 'You folded'; if (v.ev.some(e => e.t === 'time' && e.p === v.me && e.k > (v.ev.findLast(q => q.t === 'deal')?.k || 0))) s = 'You ran out of time'; } else if (m.st === 'out' || !v.h) t = v.h ? 'You’re in next hand' : ''; else if (v.res?.how === 'carry' && v.res.w === v.me) t = 'Hand retained'; else if (open) { t = describe(v.my); if (me.hints) s = v.pk ? 'Keep it, or throw it in unseen for the other' : `Beats ${Math.round(percentile(v.my) * 100)} hands in 100`; } else { t = m.r ? 'Two hands, both blind' : 'Playing blind'; s = 'Your bets cost half'; }
  a.replaceChildren(el('b', { textContent: t }), el('small', { textContent: s })); b.replaceChildren(el('b', { textContent: m.o ? '' : money(m.c) }), el('small', { textContent: m.o ? '' : v.champ || !v.h ? 'your chips' : `Next ante ${money(v.nx)}` }));
}
const act = a => { wake(); raising = null; buzz(); game?.act(a); };
function acts(v) {
  const box = $('acts'), L = v.L, k = []; const m = v.P.find(p => p.i === v.me);
  if (v.ph === 'done' && v.res) {
    raising = null; const r = v.res, w = nm(v, r.w), won = el('div', { id: 'won' }), sh = Object.keys(v.show), wc = v.show[r.w]; let h = '', p = '';
    if (r.how === 'carry') { h = r.w ? `${w} ${r.w === v.me ? 'win' : 'wins'} blind` : 'No winner'; p = r.w ? `${money(r.amt)} stays in for the next deal, and ${r.w === v.me ? 'you keep your' : 'they keep their'} hand.` : ''; }
    else { h = `${w} ${r.w === v.me ? 'win' : 'wins'} ${money(r.amt)}`; const lose = sh.filter(i => i !== r.w); p = wc ? `${describe(wc)}${lose.length ? ' beats ' + lose.map(i => { const d = describe(v.show[i]); return score(v.show[i]) === score(wc) ? 'an equal hand, as the caller loses ties' : d[0].toLowerCase() + d.slice(1); }).join(' and ') : ''}.` : 'Everyone else folded.'; const o = r.pots.filter(x => x.id !== r.w); if (o.length) p += ' ' + o.map(x => `${nm(v, x.id)} ${x.id === v.me ? 'take' : 'takes'} ${money(x.amt)}.`).join(' '); }
    const outs = v.P.filter(x => x.o > 0 && v.ev.some(e => e.t === 'bust' && e.p === x.i && e.k > (v.ev.findLast(q => q.t === 'deal')?.k || 0))), mineOut = outs.some(x => x.i === v.me);
    if (v.champ) { h = v.champ === v.me ? 'You win the game!' : `${nm(v, v.champ)} wins the game`; p += ` ${v.champ === v.me ? 'Every chip on the table is yours.' : m?.o > 0 ? `You finished ${nth(m.o)}.` : ''}`; } else if (mineOut) p += ` You’re out of chips, in ${nth(m.o)} place.`; else if (outs.length) p += ` ${outs.map(x => x.n).join(' and ')} ${outs.length > 1 ? 'are' : 'is'} out.`;
    const wp = v.P.find(x => x.i === (v.champ || r.w)); if (wp) { won.className = 'by'; won.append(el('div', { className: 'pic won', innerHTML: face(wp.a) })); } won.append(el('div', {}, el('h2', { textContent: h }), el('p', { textContent: p.replace(/\b-\b/g, '\u2060-\u2060') }))); k.push(won); if (game?.canNext && (v.champ || m?.o)) k.push(btn('New game', 'main', () => act({ t: 'new' }))); else if (game?.canNext) k.push(btn('Next hand', 'main', () => act({ t: 'next' }))); else k.push(el('div', { className: 'wait', textContent: v.champ ? 'New game in a moment' : 'Next hand coming up', style: 'padding:8px' }));
  } else if (!L) { if (v.ph === 'bet' && v.turn) k.push(el('div', { className: 'wait', textContent: (m?.st === 'cover' ? 'Your cards are covering the pot. ' : '') + `${nm(v, v.turn)} to play` })); if (m?.o && game?.canNext) k.push(btn('New game', 'main', () => act({ t: 'new' }))); }
  else if (L.keep) k.push(el('div', { className: 'row' }, btn('Fold both', '', () => act({ t: 'fold' })), btn('Throw it in, play blind', 'look', () => act({ t: 'throw' }))), btn('Keep this hand', 'main', () => act({ t: 'keep' })));
  else if (raising !== null && L.max > L.min) {
    const step = v.ante >= 50 ? 10 : 2; raising = Math.max(L.min + 2, Math.min(L.max, raising)); const lab = btn('', 'main', () => act({ t: 'bet', v: raising })), sl = el('input', { type: 'range', id: 'amt', min: 0, max: 1000 }), pot = v.pot; sl.setAttribute('aria-label', 'Raise to');
    const show = () => { lab.textContent = `${v.stake ? 'Raise to' : 'Open for'} ${money(raising)}${L.div === 2 ? `, costs ${money(raising / 2)}` : ''}`; }, set = (x, mv) => { raising = Math.max(Math.min(L.min + 2, L.max), Math.min(L.max, Math.round(x / step) * step)); if (mv) sl.value = Math.sqrt((raising - L.min) / (L.max - L.min)) * 1000; show(); };
    sl.oninput = () => set(L.min + (sl.value / 1000) ** 2 * (L.max - L.min)); set(raising, true);
    k.push(el('div', { id: 'raise' }, sl, el('div', { className: 'row' }, btn('Back', '', () => { raising = null; acts(view); measure(); }), btn('Double', '', () => set(L.min * 2, true)), btn('Half pot', '', () => set(L.min + pot / 2, true)), btn('Most', '', () => set(L.max, true)))), lab);
  } else {
    const row = el('div', { className: 'row' }, btn('Fold', '', () => act({ t: 'fold' }))); if (L.look === 1) row.append(btn('Look', 'look', () => act({ t: 'look' }))); if (L.look === 2) row.append(btn('Look: kept', 'look', () => act({ t: 'look', v: 'old' })), btn('Look: new', 'look', () => act({ t: 'look', v: 'new' })));
    if (L.max > L.min) row.append(btn('Raise', '', () => { raising = L.min * 2; play('tap'); acts(view); measure(); })); if (L.see) row.append(btn('See, ' + money(L.see), 'look', () => act({ t: 'see' })));
    if (L.blindMan) k.push(el('div', { className: 'fine', textContent: 'You can’t see a blind man. Bet on or fold.', style: 'text-align:center;color:var(--ink)' }));
    k.push(row, L.cover !== undefined ? btn(L.cover ? `Cover the pot, ${money(L.cover)}` : 'You’re all in: play for the pot', 'main', () => act({ t: 'cover' })) : btn(`${v.stake ? 'Stay in' : 'Bet'}, ${money(L.min / L.div)}${L.div === 2 ? ' blind' : ''}`, 'main', () => act({ t: 'bet', v: L.min })));
  }
  box.replaceChildren(...k);
}
function tick() {                                         // the turn clock: a ring round other people, a bar over your own buttons
  cancelAnimationFrame(clock); const v = view, bar = $('clock'), my = v?.turn === v?.me && v?.ph === 'bet' && !!v.tm; bar.classList.toggle('on', my); if (!v?.tm || v.ph !== 'bet' || !v.ms) return;
  const end = v._end ||= performance.now() + v.ms; let was = 99;
  const f = () => {
    const l = Math.max(0, Math.min(v.tm, end - performance.now())), fr = l / v.tm, n = Math.ceil(l / 1000), c = document.querySelector('.ring circle'); if (c) { c.style.strokeDashoffset = 100 * (1 - fr); c.style.stroke = n <= 5 ? '#ff6472' : ''; }
    if (my) { bar.firstElementChild.style.transform = `scaleX(${fr})`; bar.classList.toggle('low', n <= 5); if (n !== was) { $('mine').lastElementChild.lastElementChild.textContent = n === 1 ? '1 second left' : n + ' seconds left'; if (n <= 5 && n > 0 && was < 99) play('tick'); was = n; } }
    if (l > 0 && view === v) clock = requestAnimationFrame(f);
  }; f();
}
function layout() { if (!view) return; const w = innerWidth - scene.pads.right, low = innerHeight - (scene.pads.right ? 30 : $('dock').offsetHeight); const at = new Map(), roomy = innerWidth >= 600 && innerHeight > 560, few = view.P.length < 5 && innerHeight > 560, big = (roomy ? 96 : 76) + (few ? 18 : 0); let near = 999;
  for (const e of $('seats').children) { const p = !e.hidden && scene.screen(e.dataset.i); if (p) { for (const q of at.values()) if (Math.abs(q[0] - p[0]) < 70) near = Math.min(near, Math.abs(q[1] - p[1])); at.set(e, p); } }
  const s = Math.round(Math.max(54, Math.min(big, (near - 40) / .88))), lo = Math.max(41, s * .5 - 2); $('seats').style.setProperty('--s', s + 'px');      // big pictures at a quiet table, smaller when seats are stacked closely
  for (const [e, p] of at) { const x = Math.max(lo, Math.min(w - lo, p[0])), y = Math.max(scene.pads.right ? 84 : Math.max(110, 62 + s * .555), Math.min(low - 58, p[1])); e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; e.style.setProperty('--dx', (x < 80 ? 26 : x > w - 80 ? -26 : 0) + 'px'); } }
let dockMax = 0, raf = 0; function measure() { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (!view) return; const short = innerHeight <= 560; dockMax = short ? 12 : Math.min(innerHeight * .36, 185); scene.setPads((short ? 84 : 116) + (parseInt(getComputedStyle($('bar')).top) || 8) - 8, dockMax, short ? 290 : 0); layout(); }); }

// ---------------------------------------------------------------- start up
$('goBots').onclick = () => { wake(); botSheet(); }; $('goPeople').onclick = () => { wake(); peopleSheet(); }; $('goRules').onclick = rules; $('goStats').onclick = stats; $('who').onclick = whoSheet; $('menu').onclick = menu; $('ranks').onclick = () => sheet('What beats what', [...rankRows(), btn('Back to the table', 'main', shut)]);
$('gl').addEventListener('pointerup', e => { if (!view?.L?.look) return; const r = $('gl').getBoundingClientRect(), h = scene.hit(e.clientX - r.left, e.clientY - r.top); if (h) act({ t: 'look', v: view.L.look === 2 ? h : undefined }); });
saveMe(); whoBtn(); addEventListener('pointerdown', wake, { once: true }); document.addEventListener('visibilitychange', () => { if (!game) return; stayAwake(true); if (document.hidden) hold(true); else if ($('veil').hidden) hold(false); });
if (hosted()) {                                           // on its own web address, Prial can be installed like an app and opens with no signal
  document.head.append(el('link', { rel: 'manifest', href: 'manifest.webmanifest' })); if (isSecureContext && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('offline copy not kept', e?.name));
  const show = v => { $('install').hidden = !v; if (scene && !$('home').hidden) home(); }, apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1, running = matchMedia('(display-mode:standalone)').matches || navigator.standalone;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; show(true); }); addEventListener('appinstalled', () => { installer = null; show(false); }); if (apple && !running) $('install').hidden = false;
  $('install').onclick = async () => { if (!installer) return sheet('Put Prial on your Home Screen', [para('<p>In Safari, tap <b>Share</b>, then <b>Add to Home Screen</b>, then <b>Add</b>.</p><p>Prial then opens full screen from its own icon.</p>'), btn('Got it', 'main', shut)]); const i = installer; installer = null; show(false); await i.prompt(); };
}
const arrive = () => { const s = store.get('seat', {}), code = hosted() ? location.hash.match(/^#([A-Z2-9]{4})$/i)?.[1]?.toUpperCase() : null; if (game || inClaude()) return; if (s.token && Date.now() - s.at < 600000 && (!code || code === s.code)) backSheet(s); else if (code) inviteSheet(code); };
addEventListener('hashchange', arrive);
(async () => {
  try {
    await Promise.race([Promise.all([document.fonts.load('40px "Alfa Slab One"', 'PRIAL 0123456789AJQK'), document.fonts.load('16px Figtree')]), new Promise(r => setTimeout(r, 4000))]);
    const { Scene } = await import('./scene.js'); scene = new Scene($('gl')); scene.sound = play; scene.onFrame = layout; $('load').hidden = true; preload(); const fit = () => { if (!$('home').hidden) return home(); scene.resize($('app').clientWidth, $('app').clientHeight); if (view) measure(); }; fit(); let t; const ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(fit, 60); }); ro.observe($('app')); arrive();
  } catch (e) { console.error(e); $('load').textContent = 'This device could not start 3D graphics, so the table cannot be shown. Try an up-to-date browser with hardware acceleration on.'; for (const b of ['goBots', 'goPeople']) $(b).disabled = true; }
  if (window.claude?.use) { room = await window.claude.use('room').catch(() => null); roomKnown = true; room?.onPeers(() => listTables?.(), () => { room = null; }); if (document.querySelector('#sheet h2')?.textContent === 'Play with people' && !$('veil').hidden) peopleSheet(); }
})();
window.prial = { get view() { return view; }, get scene() { return scene; }, get game() { return game; } };
