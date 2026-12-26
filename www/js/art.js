// Everything painted by hand on a canvas: card faces, card backs, baize, carpet, wood, chips.
import { rankOf, suitOf, rankLabel } from './engine.js';
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const RED = '#c3142d', INK = '#15161c', PAPER = '#fbf6ea';

function suitPath(g, s, x, y, r) {                      // centred at x,y; r = half height
  g.beginPath();
  if (s === 1) { g.moveTo(x, y + r); g.bezierCurveTo(x - r * 1.5, y - r * .1, x - r * .75, y - r * 1.25, x, y - r * .42); g.bezierCurveTo(x + r * .75, y - r * 1.25, x + r * 1.5, y - r * .1, x, y + r); }
  else if (s === 2) { g.moveTo(x, y - r * 1.05); g.quadraticCurveTo(x + r * .3, y - r * .35, x + r * .78, y); g.quadraticCurveTo(x + r * .3, y + r * .35, x, y + r * 1.05); g.quadraticCurveTo(x - r * .3, y + r * .35, x - r * .78, y); g.quadraticCurveTo(x - r * .3, y - r * .35, x, y - r * 1.05); }
  else {
    if (s === 0) { g.moveTo(x, y - r); g.bezierCurveTo(x + r * .35, y - r * .4, x + r * .98, y - r * .1, x + r * .9, y + r * .32); g.bezierCurveTo(x + r * .8, y + r * .75, x + r * .22, y + r * .72, x, y + r * .3); g.bezierCurveTo(x - r * .22, y + r * .72, x - r * .8, y + r * .75, x - r * .9, y + r * .32); g.bezierCurveTo(x - r * .98, y - r * .1, x - r * .35, y - r * .4, x, y - r); }
    else for (const [a, b] of [[0, -.5], [-.5, .18], [.5, .18]]) { g.moveTo(x + a * r + r * .45, y + b * r); g.arc(x + a * r, y + b * r, r * .45, 0, 7); }
    g.moveTo(x, y); g.quadraticCurveTo(x - r * .04, y + r * .7, x - r * .36, y + r); g.lineTo(x + r * .36, y + r); g.quadraticCurveTo(x + r * .04, y + r * .7, x, y);
  }
  g.fill();
}
const COL = { l: .29, m: .5, r: .71 };
const PIPS = {
  2: ['m0', 'm6'], 3: ['m0', 'm3', 'm6'], 4: ['l0', 'r0', 'l6', 'r6'], 5: ['l0', 'r0', 'm3', 'l6', 'r6'], 6: ['l0', 'r0', 'l3', 'r3', 'l6', 'r6'],
  7: ['l0', 'r0', 'm1.5', 'l3', 'r3', 'l6', 'r6'], 8: ['l0', 'r0', 'm1.5', 'l3', 'r3', 'm4.5', 'l6', 'r6'],
  9: ['l0', 'r0', 'l2', 'r2', 'm3', 'l4', 'r4', 'l6', 'r6'], 10: ['l0', 'r0', 'm1', 'l2', 'r2', 'l4', 'r4', 'm5', 'l6', 'r6'],
};
function court(g, r, s, W, H) {
  const main = s === 1 || s === 2 ? '#b8132c' : '#17386b', alt = s % 3 ? '#17386b' : '#b8132c', gold = '#e5a82e', skin = '#f3cfae', x0 = W * .2, y0 = H * .13, w = W * .6, h = H * .74;
  g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip(); g.fillStyle = '#fff8e2'; g.fillRect(x0, y0, w, h);
  const half = () => {
    g.save(); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + w, y0); g.lineTo(x0 + w, H / 2 - 22); g.lineTo(x0, H / 2 + 22); g.clip();
    const cx = W / 2, cy = y0 + h * .235, R = w * .155;
    // robe
    g.fillStyle = main; g.beginPath(); g.moveTo(x0 - 5, H / 2 + 40); g.quadraticCurveTo(x0 + 6, cy + R * 1.6, cx - R, cy + R * 1.25); g.lineTo(cx + R, cy + R * 1.25); g.quadraticCurveTo(x0 + w - 6, cy + R * 1.6, x0 + w + 5, H / 2 + 40); g.fill();
    g.save(); g.clip(); g.strokeStyle = gold; g.lineWidth = 5; for (let i = -7; i < 8; i++) { g.beginPath(); g.moveTo(cx + i * 22, cy + R * 1.1); g.lineTo(cx + i * 40, H / 2 + 50); g.stroke(); } g.restore();
    g.fillStyle = alt; g.beginPath(); g.moveTo(cx - R * 1.15, cy + R * 1.15); g.lineTo(cx, H / 2 + 12); g.lineTo(cx + R * 1.15, cy + R * 1.15); g.fill();
    g.fillStyle = gold; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(cx, cy + R * 1.9 + i * 15, 4.5, 0, 7); g.fill(); }
    // ermine collar
    g.strokeStyle = '#fffdf5'; g.lineWidth = 13; g.beginPath(); g.moveTo(cx - R * 1.35, cy + R * 1.2); g.quadraticCurveTo(cx, cy + R * 2.1, cx + R * 1.35, cy + R * 1.2); g.stroke();
    // hair
    g.fillStyle = r === 12 ? '#d98b22' : r === 13 ? '#7a4a22' : '#c8751d';
    if (r === 12) { g.beginPath(); g.ellipse(cx, cy + R * .35, R * 1.5, R * 1.55, 0, 0, 7); g.fill(); }
    else { g.beginPath(); g.roundRect(cx - R * 1.3, cy - R * .8, R * 2.6, R * 1.9, R * .6); g.fill(); }
    g.fillStyle = skin; g.fillRect(cx - R * .4, cy + R * .6, R * .8, R * .8); g.beginPath(); g.ellipse(cx, cy, R * .92, R * 1.1, 0, 0, 7); g.fill();
    if (r === 13) { g.fillStyle = '#7a4a22'; g.beginPath(); g.moveTo(cx - R * .92, cy + R * .15); g.quadraticCurveTo(cx - R * .8, cy + R * 1.75, cx, cy + R * 1.85); g.quadraticCurveTo(cx + R * .8, cy + R * 1.75, cx + R * .92, cy + R * .15); g.quadraticCurveTo(cx, cy + R * .75, cx - R * .92, cy + R * .15); g.fill(); }
    g.strokeStyle = INK; g.lineWidth = 2.4; g.fillStyle = INK;
    for (const d of [-1, 1]) { g.beginPath(); g.ellipse(cx + d * R * .38, cy - R * .08, 3, 3.6, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(cx + d * R * .18, cy - R * .36); g.quadraticCurveTo(cx + d * R * .4, cy - R * .5, cx + d * R * .62, cy - R * .34); g.stroke(); }
    g.beginPath(); g.moveTo(cx, cy - R * .05); g.lineTo(cx - R * .12, cy + R * .3); g.lineTo(cx + R * .04, cy + R * .32); g.stroke();
    g.strokeStyle = '#b3323c'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - R * .25, cy + R * .58); g.quadraticCurveTo(cx, cy + R * .7, cx + R * .25, cy + R * .58); g.stroke();
    // headgear
    const t = cy - R * .72; g.fillStyle = gold;
    if (r === 13) { g.beginPath(); g.moveTo(cx - R * 1.2, t); g.lineTo(cx - R * 1.4, t - R * 1.15); g.lineTo(cx - R * .62, t - R * .62); g.lineTo(cx, t - R * 1.4); g.lineTo(cx + R * .62, t - R * .62); g.lineTo(cx + R * 1.4, t - R * 1.15); g.lineTo(cx + R * 1.2, t); g.fill(); g.fillStyle = main; g.fillRect(cx - R * 1.2, t - 5, R * 2.4, 8); }
    if (r === 12) { for (let i = -2; i < 3; i++) { g.beginPath(); g.arc(cx + i * R * .52, t - R * .62 - (2 - Math.abs(i)) * 5, R * .24, 0, 7); g.fill(); } g.beginPath(); g.moveTo(cx - R * 1.15, t + 4); g.lineTo(cx - R * 1.3, t - R * .6); g.quadraticCurveTo(cx, t - R * 1.1, cx + R * 1.3, t - R * .6); g.lineTo(cx + R * 1.15, t + 4); g.fill(); g.fillStyle = alt; g.beginPath(); g.arc(cx, t - R * .35, 6, 0, 7); g.fill(); }
    if (r === 11) { g.fillStyle = alt; g.beginPath(); g.moveTo(cx - R * 1.45, t + 6); g.quadraticCurveTo(cx - R * 1.2, t - R * 1.2, cx + R * .3, t - R * 1.05); g.quadraticCurveTo(cx + R * 1.6, t - R * .7, cx + R * 1.35, t + 6); g.fill(); g.fillStyle = gold; g.fillRect(cx - R * 1.4, t - 2, R * 2.8, 9); g.strokeStyle = '#fffdf5'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx + R * .9, t - 2); g.quadraticCurveTo(cx + R * 1.5, t - R * 1.3, cx + R * .7, t - R * 1.6); g.stroke(); g.lineCap = 'butt'; }
    g.fillStyle = s === 1 || s === 2 ? RED : INK; suitPath(g, s, x0 + 24, y0 + 30, 17);
    g.restore();
  };
  half(); g.save(); g.translate(W, H); g.rotate(Math.PI); half(); g.restore();
  g.strokeStyle = gold; g.lineWidth = 7; g.beginPath(); g.moveTo(x0, H / 2 + 22); g.lineTo(x0 + w, H / 2 - 22); g.stroke(); g.restore();
  g.strokeStyle = main; g.lineWidth = 3; g.strokeRect(x0, y0, w, h);
}
export function cardFace(c) {
  const W = 340, H = 476, [cv, g] = mk(W, H), r = rankOf(c), s = suitOf(c), red = s === 1 || s === 2;
  const pg = g.createLinearGradient(0, 0, W, H); pg.addColorStop(0, '#fffcf3'); pg.addColorStop(1, PAPER); g.fillStyle = pg; g.fillRect(0, 0, W, H);
  g.fillStyle = red ? RED : INK;
  if (r > 10 && r < 14) court(g, r, s, W, H);
  g.fillStyle = red ? RED : INK;
  if (r === 14) { suitPath(g, s, W / 2, H / 2, 98); g.fillStyle = PAPER; suitPath(g, s, W / 2, H / 2 + 4, 40); g.fillStyle = red ? RED : INK; suitPath(g, s, W / 2, H / 2 + 5, 27); }
  else if (r < 11) for (const p of PIPS[r]) {
    const x = COL[p[0]] * W, f = +p.slice(1) / 6, y = H * (.17 + .66 * f), big = r < 4 ? 40 : 33;
    if (f > .5) { g.save(); g.translate(x, y); g.rotate(Math.PI); suitPath(g, s, 0, 0, big); g.restore(); } else suitPath(g, s, x, y, big);
  }
  for (let k = 0; k < 2; k++) {
    g.save(); if (k) { g.translate(W, H); g.rotate(Math.PI); }
    g.font = (r === 10 ? '54px' : '62px') + ' "Alfa Slab One", Georgia, serif'; g.textAlign = 'center'; g.fillText(rankLabel(r), 40, 64); suitPath(g, s, 38, 96, 20); g.restore();
  }
  return cv;
}
export function cardBack() {
  const W = 340, H = 476, [cv, g] = mk(W, H);
  g.fillStyle = PAPER; g.fillRect(0, 0, W, H); g.save(); g.beginPath(); g.roundRect(17, 17, W - 34, H - 34, 14); g.clip();
  g.fillStyle = '#0d4a50'; g.fillRect(0, 0, W, H); g.lineWidth = 2; g.strokeStyle = '#4fa39b';
  for (let y = -20; y < H + 40; y += 34) for (let x = (y / 34 & 1) * 17 - 20; x < W + 40; x += 34) { g.beginPath(); for (let a = 0; a <= 64; a++) { const t = a / 64 * Math.PI * 2, R = 15 + 5 * Math.cos(4 * t); g.lineTo(x + R * Math.cos(t), y + R * Math.sin(t)); } g.stroke(); }
  g.fillStyle = '#0d4a50'; g.beginPath(); g.ellipse(W / 2, H / 2, 84, 112, 0, 0, 7); g.fill(); g.strokeStyle = '#f3dda2'; g.lineWidth = 5; g.stroke(); g.lineWidth = 2; g.beginPath(); g.ellipse(W / 2, H / 2, 74, 102, 0, 0, 7); g.stroke();
  g.fillStyle = '#f3dda2'; g.font = '92px "Alfa Slab One", serif'; g.textAlign = 'center'; g.fillText('3', W / 2, H / 2 + 33); g.restore();
  g.strokeStyle = '#0d4a50'; g.lineWidth = 2; g.beginPath(); g.roundRect(10, 10, W - 20, H - 20, 18); g.stroke();
  return cv;
}
export function baize(W, D) {                          // W, D are the table's half sizes
  const S = 1536, k = S / (2 * Math.max(W, D)), w = Math.round(2 * W * k), h = Math.round(2 * D * k), [cv, g] = mk(w, h);
  g.fillStyle = '#8c1426'; g.fillRect(0, 0, w, h);
  const v = g.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, Math.max(w, h) * .56); v.addColorStop(0, 'rgba(214,48,62,.55)'); v.addColorStop(.6, 'rgba(120,14,32,.1)'); v.addColorStop(1, 'rgba(38,2,12,.62)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
  const line = (inset, lw, col) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); for (let i = 0; i <= 160; i++) { const [x, z] = oval(i / 160 * Math.PI * 2, W - inset, D - inset); g.lineTo((x + W) * k, (z + D) * k); } g.closePath(); g.stroke(); };
  line(2.02, .05 * k, 'rgba(244,214,150,.75)'); line(2.14, .015 * k, 'rgba(244,214,150,.6)');
  g.fillStyle = 'rgba(244,214,150,.62)'; g.textAlign = 'center';
  const m = Math.min(W, D); g.font = `${m * .2 * k}px "Alfa Slab One", serif`; g.fillText('PRIAL', w / 2, h / 2 - m * .34 * k);
  for (let i = 0; i < 4; i++) suitPath(g, i, w / 2 + (i - 1.5) * m * .17 * k, h / 2 + m * .42 * k, m * .05 * k);
  const id = g.getImageData(0, 0, w, h), d = id.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 20; d[i] += n; d[i + 1] += n * .6; d[i + 2] += n * .6; } g.putImageData(id, 0, 0);
  return cv;
}
export function oval(t, W, D) { const e = 2 / 2.7, c = Math.cos(t), s = Math.sin(t); return [W * Math.sign(c) * Math.abs(c) ** e, D * Math.sign(s) * Math.abs(s) ** e]; }
export function wood() {
  const [cv, g] = mk(1024, 128); g.fillStyle = '#5b2f17'; g.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 130; i++) { const y = Math.random() * 128, a = 2 + Math.random() * 7, f = 1 + Math.floor(Math.random() * 3); g.strokeStyle = `rgba(${Math.random() < .6 ? '32,12,5' : '160,92,48'},${.1 + Math.random() * .25})`; g.lineWidth = .6 + Math.random() * 2; g.beginPath(); for (let x = 0; x <= 1024; x += 16) g.lineTo(x, y + a * Math.sin(x / 1024 * Math.PI * 2 * f + i)); g.stroke(); }
  return cv;
}
export function carpet() {                              // every good back room has a terrible carpet
  const S = 512, [cv, g] = mk(S, S); g.fillStyle = '#1b1024'; g.fillRect(0, 0, S, S);
  const swirl = (x, y, r, col, dir) => { g.strokeStyle = col; g.lineWidth = r * .16; g.lineCap = 'round'; g.beginPath(); for (let a = 0; a < 40; a++) { const t = a / 40 * 4.6 * dir, q = r * (1 - a / 46); g.lineTo(x + q * Math.cos(t), y + q * Math.sin(t)); } g.stroke(); };
  for (const [ox, oy] of [[0, 0], [S, 0], [0, S], [S, S], [S / 2, S / 2]]) { for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; swirl(ox + 92 * Math.cos(a), oy + 92 * Math.sin(a), 44, i % 2 ? '#7d2036' : '#8a5a24', i % 2 ? 1 : -1); } g.fillStyle = '#a8702c'; g.beginPath(); g.arc(ox, oy, 22, 0, 7); g.fill(); g.fillStyle = '#1b1024'; g.beginPath(); g.arc(ox, oy, 10, 0, 7); g.fill(); }
  for (const [ox, oy] of [[S / 2, 0], [S / 2, S], [0, S / 2], [S, S / 2]]) { g.fillStyle = '#244a55'; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.beginPath(); g.ellipse(ox + 28 * Math.cos(a), oy + 28 * Math.sin(a), 20, 8, a, 0, 7); g.fill(); } g.fillStyle = '#c08a3a'; g.beginPath(); g.arc(ox, oy, 11, 0, 7); g.fill(); }
  return cv;
}
export const CHIPS = [[1000, '#e08a1e', '#fff3d8'], [500, '#6a3a9c', '#f0e2ff'], [100, '#1d1f26', '#e9e4d6'], [50, '#1c7d5b', '#e8fff2'], [10, '#2563b8', '#e6f0ff'], [5, '#efe6d2', '#b3202f']];
export function chipTop([v, a, b]) {
  const [cv, g] = mk(192, 192); g.translate(96, 96); g.fillStyle = a; g.fillRect(-96, -96, 192, 192);
  g.fillStyle = b; for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); g.fillRect(-15, -96, 30, 28); g.restore(); }
  g.beginPath(); g.arc(0, 0, 60, 0, 7); g.fillStyle = b; g.fill(); g.beginPath(); g.arc(0, 0, 54, 0, 7); g.fillStyle = a; g.fill();
  g.fillStyle = b; g.font = (v > 999 ? 42 : 52) + 'px "Alfa Slab One", serif'; g.textAlign = 'center'; g.fillText(v, 0, v > 999 ? 15 : 19); return cv;
}
export function chipSide([, a, b]) { const [cv, g] = mk(384, 32); g.fillStyle = a; g.fillRect(0, 0, 384, 32); g.fillStyle = b; for (let i = 0; i < 6; i++) g.fillRect(i * 64 + 17, 0, 30, 32); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, 384, 3); g.fillRect(0, 29, 384, 3); return cv; }
