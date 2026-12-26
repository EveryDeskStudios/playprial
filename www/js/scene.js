// The table, in 3D. Card positions follow the game state, so a dropped message can never leave a card in the wrong place.
import * as T from '../vendor/three.min.js';
import { cardFace, cardBack, baize, wood, carpet, chipTop, chipSide, CHIPS, oval } from './art.js';
const CW = 1, CH = 1.4, V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0), X = V(1, 0, 0), Y = UP, Z = V(0, 0, 1);
const ease = t => 1 - (1 - t) ** 3, tex = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
const Q = (ax, a) => new T.Quaternion().setFromAxisAngle(ax, a);

export class Scene {
  constructor(canvas) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.12; this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFShadowMap;
    this.s = new T.Scene(); this.s.background = new T.Color('#0b0510'); this.cam = new T.PerspectiveCamera(38, 1, 1, 220);
    this.tweens = new Set(); this.seats = new Map(); this.pads = { top: 90, bottom: 210, right: 0 }; this.speed = 1; this.sound = () => {};
    this.still = matchMedia('(prefers-reduced-motion:reduce)').matches; this.table = new T.Group(); this.s.add(this.table); this.fly = new T.Group(); this.s.add(this.fly);
    this.env(); this.lights(); this.mats(); this.order = []; this.potShown = 0; this.onFrame = () => {};
    this.r.setAnimationLoop(null); this.loop = this.loop.bind(this);
    canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => this.poke());
  }
  env() {
    const e = new T.Scene(), box = (c, i, x, y, z, w, h, d) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); e.add(m); };
    e.background = new T.Color('#160a10'); box('#ffd9a0', 9, 0, 8, 0, 4, .3, 4); box('#ff9d55', 4, -8, 3, -4, .3, 3, 3); box('#ffc98a', 4, 8, 4, 3, .3, 2, 4); box('#79b8d8', 2, 0, 4, -9, 6, 3, .3); box('#5a2030', 1, 0, -6, 0, 20, .3, 20);
    const p = new T.PMREMGenerator(this.r); this.s.environment = p.fromScene(e, .03).texture; this.s.environmentIntensity = .55; p.dispose();
  }
  lights() {
    const l = this.lamp = new T.SpotLight('#ffe2b8', 1500, 60, .62, .75, 2); l.position.set(-2.5, 20, -3); l.castShadow = true; l.shadow.mapSize.set(1536, 1536); l.shadow.bias = -.0006; l.shadow.normalBias = .02; l.shadow.radius = 4; l.shadow.camera.near = 8; l.shadow.camera.far = 34; this.s.add(l, l.target);
    this.s.add(new T.HemisphereLight('#ffd9b0', '#3a1626', .7)); const p = new T.PointLight('#ff8a4a', 60, 40, 2); p.position.set(-12, 5, -9); this.s.add(p); const q = new T.PointLight('#5fb4c9', 45, 40, 2); q.position.set(12, 5, 8); this.s.add(q);
  }
  mats() {
    const R = .085, sh = new T.Shape(), w = CW / 2, h = CH / 2; sh.moveTo(-w + R, -h); sh.lineTo(w - R, -h); sh.quadraticCurveTo(w, -h, w, -h + R); sh.lineTo(w, h - R); sh.quadraticCurveTo(w, h, w - R, h); sh.lineTo(-w + R, h); sh.quadraticCurveTo(-w, h, -w, h - R); sh.lineTo(-w, -h + R); sh.quadraticCurveTo(-w, -h, -w + R, -h);
    const g = this.cardG = new T.ShapeGeometry(sh, 6), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / CW + .5, p.getY(i) / CH + .5);
    this.backM = new T.MeshStandardMaterial({ map: tex(cardBack()), roughness: .72, envMapIntensity: .3 }); this.blankM = new T.MeshStandardMaterial({ color: '#fbf6ea', roughness: .5 }); this.faceM = [];
    this.brass = new T.MeshStandardMaterial({ color: '#d9a54a', metalness: 1, roughness: .24 }); this.leather = new T.MeshPhysicalMaterial({ color: '#2a0d10', roughness: .46, clearcoat: .35, clearcoatRoughness: .4 });
    const wt = tex(wood()); wt.wrapS = wt.wrapT = T.RepeatWrapping; wt.repeat.set(5, 1); this.woodM = new T.MeshPhysicalMaterial({ map: wt, roughness: .38, clearcoat: .7, clearcoatRoughness: .2 });
    this.chipG = new T.CylinderGeometry(.27, .27, .075, 28); this.chipM = CHIPS.map(c => { const t = new T.MeshStandardMaterial({ map: tex(chipTop(c)), roughness: .5 }); return [new T.MeshStandardMaterial({ map: tex(chipSide(c)), roughness: .5 }), t, t]; });
    this.chipI = this.chipM.map(m => { const i = new T.InstancedMesh(this.chipG, m, 260); i.castShadow = i.receiveShadow = true; i.count = 0; i.frustumCulled = false; this.s.add(i); return i; });
    const ct = tex(carpet()); ct.wrapS = ct.wrapT = T.RepeatWrapping; ct.repeat.set(24, 24); const f = new T.Mesh(new T.PlaneGeometry(196, 196), new T.MeshStandardMaterial({ map: ct, roughness: .95, envMapIntensity: .3 })); f.rotation.x = -Math.PI / 2; f.position.y = -6.5; f.receiveShadow = true; this.s.add(f);
    const dm = this.dealerM = new T.Mesh(new T.CylinderGeometry(.3, .3, .1, 32), [this.brass, new T.MeshStandardMaterial({ map: tex(this.disc('D')), roughness: .4 }), this.brass]); dm.castShadow = true; dm.visible = false; this.s.add(dm);
  }
  disc(t) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#8c1426'; g.font = '84px "Alfa Slab One",serif'; g.textAlign = 'center'; g.fillText(t, 66, 94); return c; }
  face(c) { return this.faceM[c] ||= new T.MeshStandardMaterial({ map: tex(cardFace(c)), roughness: .68, envMapIntensity: .4 }); }

  ring(profile, mat) {                                  // sweep a cross-section round the oval edge
    const N = 160, pos = [], uv = [], ix = [], n = profile.length;
    for (let i = 0; i <= N; i++) for (let j = 0; j < n; j++) { const [x, z] = oval(i / N * Math.PI * 2, this.W + profile[j][0], this.D + profile[j][0]); pos.push(x, profile[j][1], z); uv.push(i / N, j / (n - 1)); }
    for (let i = 0; i < N; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    const nn = g.attributes.normal; for (let j = 0; j < n; j++) { const v = V(nn.getX(j) + nn.getX(N * n + j), nn.getY(j) + nn.getY(N * n + j), nn.getZ(j) + nn.getZ(N * n + j)).normalize(); nn.setXYZ(j, v.x, v.y, v.z); nn.setXYZ(N * n + j, v.x, v.y, v.z); }
    const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; mat.side = T.DoubleSide; this.table.add(m); return m;
  }
  build(W, D) {
    this.W = W; this.D = D; this.table.traverse(o => { if (o.geometry) o.geometry.dispose(); }); this.table.clear();
    const sh = new T.Shape(); for (let i = 0; i < 160; i++) { const [x, z] = oval(i / 160 * Math.PI * 2, W + .05, D + .05); i ? sh.lineTo(x, -z) : sh.moveTo(x, -z); }
    const g = new T.ShapeGeometry(sh), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + W) / (2 * W), (p.getY(i) + D) / (2 * D));
    this.feltM?.map.dispose(); this.feltM = new T.MeshStandardMaterial({ map: tex(baize(W, D)), roughness: .96, envMapIntensity: .35 }); const f = new T.Mesh(g, this.feltM); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; this.table.add(f);
    this.ring([[-.02, .0], [0, .09], [.1, .1], [.12, .0]], this.brass);
    const pad = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * (1 - i / 12); pad.push([.52 + .42 * Math.cos(a), .06 + .36 * Math.sin(a)]); } this.ring(pad, this.leather);
    this.ring([[.92, .02], [.94, .1], [1, .1], [1.02, .02]], this.brass); this.ring([[1, .06], [1.16, .05], [1.26, -.08], [1.26, -.5], [1.1, -.62], [1.06, -1.3], [.6, -1.5]], this.woodM);
  }
  resize(w, h, dpr = devicePixelRatio) {
    this.w = w; this.h = h; const rt = this.pads.right || 0, vw = w - rt; this.r.setPixelRatio(Math.min(dpr, 2)); this.r.setSize(w, h, false);
    const a = vw / Math.max(200, h - this.pads.top - this.pads.bottom), tall = a < 1.2, W = tall ? 4 : Math.min(7.4, 3.9 * a), D = tall ? Math.min(7.5, 4 / a * 1.24) : 4.1, qW = Math.round(W * 4) / 4, qD = Math.round(D * 4) / 4;
    if (qW !== this.W || qD !== this.D) this.build(qW, qD);
    const c = this.cam; c.aspect = w / h; c.clearViewOffset(); this.tilt = tall ? .96 : .9;
    const top = this.pads.top, bot = this.pads.bottom, fit = d => { c.position.set(0, d * Math.sin(this.tilt), d * Math.cos(this.tilt)); c.lookAt(0, 0, 0); c.updateProjectionMatrix(); c.updateMatrixWorld(); let x = 0, lo = 9, hi = -9; for (let i = 0; i < 40; i++) { const [px, pz] = oval(i / 40 * Math.PI * 2, this.W + 1.05, this.D + 1.05), v = V(px, .3, pz).project(c); x = Math.max(x, Math.abs(v.x)); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); } return [x, lo, hi]; };
    let lo = 8, hi = 70; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2, [x, b, t] = fit(m); (x > (tall ? 1.0 : .86) * vw / w || (t - b) / 2 * h > h - top - bot) ? lo = m : hi = m; }
    const [, b, t] = fit(hi), mid = (1 - (b + t) / 2) / 2 * h, want = top + (h - top - bot) / 2; c.setViewOffset(w, h, rt / 2, mid - want, w, h); c.updateMatrixWorld();
    this.unit = h / (2 * hi * Math.tan(c.fov * Math.PI / 360)); this.place(); if (this.last) this.sync(this.last, true); this.poke();
  }
  setPads(top, bottom, right = 0) { if (Math.abs(top - this.pads.top) + Math.abs(bottom - this.pads.bottom) + Math.abs(right - this.pads.right) > 6) { this.pads = { top, bottom, right }; if (this.w) this.resize(this.w, this.h); } }

  // Seats run clockwise from the viewer: you at the near edge, the next player on your left.
  place() {
    const n = this.order.length; if (!this.W) return;
    const pts = []; let len = 0, prev; for (let i = 0; i <= 400; i++) { const p = oval(Math.PI / 2 + i / 400 * Math.PI * 2, this.W, this.D); if (prev) len += Math.hypot(p[0] - prev[0], p[1] - prev[1]); pts.push([len, ...p]); prev = p; }
    this.order.forEach((id, k) => {
      const tall = this.D > this.W, m = n > 6 ? .15 : n > 4 ? .19 : n === 4 ? .23 : .3, f = k === 0 ? 0 : n === 2 ? .5 : m + (1 - 2 * m) * (k - 1) / (n - 2), q = pts.find(p => p[0] >= f * len - 1e-6), s = this.seats.get(id); if (!s) return;
      s.edge = V(q[1], 0, q[2]); const l = Math.hypot(q[1] / this.W, q[2] / this.D) || 1; const nrm = V(q[1] / this.W ** 1.3, 0, q[2] / this.D ** 1.3).normalize(); s.nrm = nrm; s.yaw = Math.atan2(nrm.x, nrm.z);
      const side = V(nrm.z, 0, -nrm.x); s.side = side; s.me = k === 0; const inn = tall && Math.abs(nrm.x) > .8 ? 1.32 : 1.2;
      s.cards0 = s.edge.clone().addScaledVector(nrm, -(s.me ? 1.45 : nrm.z < -.6 ? inn + .4 : inn)); s.chips0 = s.edge.clone().addScaledVector(nrm, -(s.me ? 1.2 : tall && Math.abs(nrm.x) > .5 ? .62 : .5)).addScaledVector(side, s.me ? 2.3 : tall && Math.abs(nrm.x) > .5 ? -.95 * Math.sign(nrm.x) * Math.sign(nrm.x) : 1.15);
      s.bet0 = s.edge.clone().multiplyScalar(.5); s.plate = s.edge.clone().addScaledVector(nrm, nrm.z < -.6 ? (tall ? 1.95 : 1.45) : .75).setY(.35);   // far seats sit back, so their names clear their cards
    });
  }
  setSeats(ids) {
    if (ids.join() === this.order.join()) return; this.order = ids;
    for (const [id, s] of this.seats) if (!ids.includes(id)) { s.main.concat(s.old).forEach(c => this.s.remove(c.g)); this.seats.delete(id); }
    for (const id of ids) if (!this.seats.has(id)) this.seats.set(id, { main: [0, 1, 2].map(() => this.card()), old: [0, 1, 2].map(() => this.card()), chips: 0, key: '', okey: '' });
    this.place(); for (const s of this.seats.values()) s.key = s.okey = '~';
  }
  card() { const g = new T.Group(), f = new T.Mesh(this.cardG, this.blankM), b = new T.Mesh(this.cardG, this.backM); f.position.z = .006; b.position.z = -.006; b.rotation.y = Math.PI; f.castShadow = b.castShadow = true; f.receiveShadow = b.receiveShadow = true; g.add(f, b); g.visible = false; this.s.add(g); return { g, f, c: -1 }; }
  flat(yaw, up, roll = 0, tilt = 0) { return Q(Y, yaw).multiply(Q(X, -Math.PI / 2 + tilt)).multiply(Q(Z, roll)).multiply(Q(Y, up ? 0 : Math.PI)); }

  pose(s, i, mode, slot) {                              // slot: 0 only hand, 1 new of two, 2 old of two
    const k = i - 1, me = s.me, u = me ? 1.95 : 1.02, p = s.cards0.clone(), o = { p, s: u };
    if (me && slot) { o.s = 1.35; p.addScaledVector(s.side, slot === 1 ? 1.55 : -1.55); } else if (slot === 2) { p.addScaledVector(s.side, -.9).addScaledVector(s.nrm, .1); o.s = .8; p.addScaledVector(s.side, k * .05); p.y = .03 + i * .02; o.q = this.flat(s.yaw + .25, false, k * .05); return o; }
    if (mode === 'blind') { p.addScaledVector(s.side, k * (me ? .56 : .46) * o.s).setY(.03 + i * .022); o.q = this.flat(s.yaw, false, k * -.02); }
    else if (mode === 'seen' && !me) { p.addScaledVector(s.side, k * .3).addScaledVector(s.nrm, .1 + Math.abs(k) * .07).setY(.2 + i * .03); o.q = this.flat(s.yaw, false, k * .24, .22); }
    else {                                             // face up, turned to the camera
      const cq = this.cam.quaternion, right = X.clone().applyQuaternion(cq), up = Y.clone().applyQuaternion(cq); if (!me) { o.s = this.D > this.W ? 1.35 : 1.45; p.copy(s.edge).addScaledVector(s.nrm, this.D > this.W ? -3 : -2.5); const e = this.W - o.s * 1.05 + .5; p.x = Math.max(-e, Math.min(e, p.x)); }
      p.setY(me ? 1.5 : 1.35).addScaledVector(right, k * o.s * .62).addScaledVector(up, -Math.abs(k) * .09 * o.s + (me ? .15 : 0)); p.addScaledVector(Z.clone().applyQuaternion(cq), i * .03); o.q = cq.clone().multiply(Q(Z, -k * .1));
      if (mode === 'lost') { o.dim = 1; }
    }
    return o;
  }
  setFace(c, v) { if (c.c !== v) { c.c = v; c.f.material = v >= 0 ? this.face(v) : this.blankM; } }
  move(c, to, { dur = 420, delay = 0, arc = .8, spin = 0, hide = false, snap = false, snd } = {}) {
    const g = c.g; c.tw && this.tweens.delete(c.tw); if (snap || this.still) { g.position.copy(to.p); g.quaternion.copy(to.q); g.scale.setScalar(to.s); g.visible = !hide; return; }
    const p0 = g.position.clone(), q0 = g.quaternion.clone(), s0 = g.scale.x; let started = false;
    c.tw = this.tween(dur, delay, t => { if (!started) { started = true; g.visible = true; snd && this.sound(snd); } const e = ease(t); g.position.lerpVectors(p0, to.p, e); g.position.y += Math.sin(Math.PI * e) * arc; g.quaternion.slerpQuaternions(q0, to.q, e); if (spin) g.quaternion.premultiply(Q(UP, (1 - e) * spin)); g.scale.setScalar(s0 + (to.s - s0) * e); }, () => { if (hide) g.visible = false; });
  }
  tween(dur, delay, f, end) { const t = { t0: performance.now() + delay * this.speed, dur: Math.max(1, dur * this.speed), f, end }; this.tweens.add(t); this.poke(); return t; }

  sync(v, snap = false) {
    this.last = v; const n = v.P.length, meI = Math.max(0, v.P.findIndex(p => p.i === v.me)), ord = v.P.map((_, k) => v.P[(meI + k) % n]); this.setSeats(ord.map(p => p.i));
    const dealt = this.hand !== v.h && !snap, di = v.P.findIndex(p => p.i === v.dl), ds = this.seats.get(v.dl); this.hand = v.h;
    const from = ds ? ds.cards0.clone().setY(.5) : V(0, .5, 0);
    for (const p of v.P) {
      const s = this.seats.get(p.i), show = v.show[p.i], me = p.i === v.me, carry = v.res && v.res.how === 'carry' && v.res.w === p.i;
      const has = (p.st === 'in' || p.st === 'cover' || p.st === 'lost') && !carry && v.ph !== 'wait';
      let mode = !has ? 'gone' : show ? (p.st === 'lost' ? 'lost' : 'up') : me ? (v.my && v.my[0] >= 0 && v.pk !== 'old' ? 'up' : 'blind') : p.b ? 'blind' : 'seen';
      const slot = p.r && has ? 1 : 0, key = [mode, slot, show || (me && v.my) || ''].join('|'), cards = show || (me ? v.my : null);
      const oldUp = me && v.pk === 'old', old = p.r ? (oldUp ? 'up' : 'blind') : 'gone', okey = old + (has ? 2 : 0) + (oldUp ? v.my : '');
      const deal = dealt && has, muck = V((p.i.charCodeAt(1) % 5 - 2) * .2, .05, -1.6);
      if (s.okey !== okey || snap) { s.old.forEach((c, i) => { if (oldUp) this.setFace(c, v.my[i]); else if (old === 'blind') this.setFace(c, -1); if (old === 'gone') { if (c.g.visible) this.move(c, { p: muck, q: this.flat(1, false), s: .9 }, { hide: true, snap }); } else { if (!c.g.visible) { const o = this.pose(s, i, 'blind', 0); c.g.position.copy(o.p); c.g.quaternion.copy(o.q); c.g.scale.setScalar(o.s); } this.move(c, this.pose(s, i, old, has ? 2 : 0), { snap, delay: i * 40 }); } }); s.okey = okey; }
      if (deal) {
        const k = (v.P.indexOf(p) - di - 1 + n) % n; s.main.forEach((c, i) => { this.setFace(c, -1); c.g.position.copy(from); c.g.quaternion.copy(this.flat(0, false)); c.g.scale.setScalar(.9); c.g.visible = false; this.move(c, this.pose(s, i, 'blind', slot), { delay: 500 + (i * n + k) * 105, dur: 430, spin: 5, arc: .9, snd: 'deal' }); });
        s.key = ['blind', slot, me && v.my ? v.my : ''].join('|'); if (key !== s.key) s.key = '~'; if (this.still) s.key = '~'; s.busy = performance.now() + (500 + n * 3 * 105 + 430) * this.speed;
      }
      if (s.key !== key || snap) {
        const wait = !snap && s.busy > performance.now() && !deal ? s.busy - performance.now() : 0; if (deal) continue;
        s.main.forEach((c, i) => {
          if (mode === 'gone') { if (c.g.visible) this.move(c, { p: muck.clone().setY(.03 + Math.random() * .1), q: this.flat(Math.random() * 3, false), s: .9 }, { hide: true, dur: 480, delay: i * 40, snap, snd: i ? 0 : 'fold' }); return; }
          if (cards && cards[i] >= 0 && mode !== 'blind') this.setFace(c, cards[i]); else this.setFace(c, -1);
          this.move(c, this.pose(s, i, mode, slot), { delay: wait / this.speed + i * 85, dur: 460, arc: mode === 'up' || mode === 'lost' ? .5 : .15, snap, snd: mode === 'up' && !snap ? 'flip' : 0 });
        });
        s.key = key;
      }
    }
    if (ds) { const p = ds.edge.clone().addScaledVector(ds.nrm, ds.me ? -3.2 : -2.3).addScaledVector(ds.side, ds.me ? -2.1 : .55).setY(.06), d = this.dealerM; if (!d.visible || snap) { d.position.copy(p); d.visible = true; } else if (d.position.distanceTo(p) > .1) { const a = d.position.clone(); this.tween(600, 0, t => { d.position.lerpVectors(a, p, ease(t)); d.position.y += Math.sin(Math.PI * t) * .8; }); } } else this.dealerM.visible = false;
    this.v = v; if (snap || !this.fly.children.length) this.stacks();
  }
  // ---- chips
  break(a, max) { const o = []; let k = max; CHIPS.forEach(([v], i) => { const share = i < 2 ? .5 : i === 2 ? .85 : 1, n = Math.min(Math.floor(a * share / v), k, 10); a -= n * v; k -= n; if (n) o.push([i, n]); }); if (!o.length && a > 0) o.push([5, 1]); return o; }
  stacks() {
    const v = this.v; if (!v) return; const cnt = CHIPS.map(() => 0), m = new T.Matrix4(), q = new T.Quaternion(), one = V(1, 1, 1);
    const put = (d, x, y, z, a) => { const I = this.chipI[d]; if (cnt[d] < 260) I.setMatrixAt(cnt[d]++, m.compose(V(x, y, z), q.setFromAxisAngle(UP, a), one)); };
    const pile = (amt, at, dir, max) => { let col = 0; for (const [d, n] of this.break(amt, max)) for (let k = 0; k < n; k += 8) { const c = at.clone().addScaledVector(dir, (col % 3) * .58).addScaledVector(V(dir.z, 0, -dir.x), Math.floor(col / 3) * .58); for (let j = 0; j < Math.min(8, n - k); j++) put(d, c.x + Math.sin(j * 5 + col) * .018, .045 + j * .077, c.z + Math.cos(j * 3 + col) * .018, j * 1.3 + col); col++; } };
    for (const p of v.P) { const s = this.seats.get(p.i); if (!s?.chips0) continue; const slim = !s.me && this.D > this.W && Math.abs(s.nrm.x) > .5; pile(p.c, s.chips0, slim ? s.nrm.clone().negate().setY(0) : s.side, s.me ? 22 : 13); }
    if (v.pot > 0) { const b = this.break(v.pot, 70); let col = 0; const pts = [[0, 0], [-.62, .1], [.62, -.08], [-.3, .6], [.34, .56], [.02, -.6], [-.62, -.5], [.64, -.62], [.95, .5], [-.95, .55]]; for (const [d, n] of b) for (let k = 0; k < n; k += 10) { const [x, z] = pts[col % 10]; for (let j = 0; j < Math.min(10, n - k); j++) put(d, x + Math.sin(j * 7 + col) * .03, .045 + j * .077, z + .1 + Math.cos(j * 4 + col) * .03, j * 2.1); col++; } }
    v.cov.forEach(c => { const s = this.seats.get(c.id); if (s) pile(c.amt, s.cards0.clone().addScaledVector(s.nrm, -1.15).addScaledVector(s.side, -.58), s.side, 30); });
    this.chipI.forEach((I, i) => { I.count = cnt[i]; I.instanceMatrix.needsUpdate = true; }); this.poke();
  }
  throwChips(a, b, amt, delay = 0) {
    if (this.still) { this.stacks(); return; } const b0 = this.break(amt, 9), list = b0.flatMap(([d, n]) => Array(n).fill(d)).slice(0, 9);
    list.forEach((d, i) => { const m = new T.Mesh(this.chipG, this.chipM[d]); m.castShadow = true; const p = a.clone().setY(.1 + i * .05), e = b.clone().add(V((Math.random() - .5) * .9, .1, (Math.random() - .5) * .9)), rx = Math.random() * 6; m.position.copy(p); this.fly.add(m); this.tween(430, delay + i * 45, t => { m.position.lerpVectors(p, e, t); m.position.y += Math.sin(Math.PI * t) * 1.5; m.rotation.set(t * rx, t * 4, 0); }, () => { this.fly.remove(m); if (i === 0) this.sound('chip'); if (!this.fly.children.length) this.stacks(); }); });
  }
  betFx(id, amt) { const s = this.seats.get(id); if (s?.chips0) this.throwChips(s.chips0, V(0, 0, .1), amt); }
  winFx(id, amt) { const s = this.seats.get(id); if (s?.chips0) this.throwChips(V(0, 0, .1), s.chips0, amt, 1100); }
  screen(id) { const s = this.seats.get(id); if (!s?.plate) return null; const v = s.plate.clone().project(this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h]; }
  rim(t, out = .7, y = .35) { const [x, z] = oval(t, this.W + out, this.D + out); return this.at(x, y, z); }   // a place at the table's edge, for the front page
  at(x, y, z) { const v = V(x, y, z).project(this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h]; }
  hit(px, py) {                                         // which of my hands was tapped
    const s = this.seats.get(this.order[0]); if (!s) return null; const r = new T.Raycaster(); r.setFromCamera(new T.Vector2(px / this.w * 2 - 1, 1 - py / this.h * 2), this.cam);
    const t = l => l[0].g.visible && r.intersectObjects(l.map(c => c.g), true).length; return t(s.main) ? 'new' : t(s.old) ? 'old' : null;
  }
  // front page: three threes fanned over an empty table
  poster() {
    this.setSeats([]); this.last = null; this.hand = null; this.dealerM.visible = false; this.demo ||= [0, 1, 2].map(() => this.card()); const cq = this.cam.quaternion, right = X.clone().applyQuaternion(cq), up = Y.clone().applyQuaternion(cq);
    this.v = { P: [], pot: 2685, cov: [] }; this.stacks(); this.demo.forEach((c, i) => { const k = i - 1; this.setFace(c, [27, 14, 1][i]); c.g.position.set(0, .2, 1); c.g.quaternion.copy(this.flat(0, false)); c.g.scale.setScalar(1); this.move(c, { p: V(0, 2.4, this.D > this.W ? 1.2 : .8).addScaledVector(right, k * 1.75).addScaledVector(up, -Math.abs(k) * .34).addScaledVector(Z.clone().applyQuaternion(cq), i * .05), q: cq.clone().multiply(Q(Z, -k * .2)), s: 2.5 }, { dur: 900, delay: 150 + i * 160, arc: 1.4 }); });
  }
  endPoster() { this.demo?.forEach(c => { this.tweens.delete(c.tw); c.g.visible = false; }); }

  poke() { if (!this.raf) this.raf = requestAnimationFrame(this.loop); }
  loop(now) {
    this.raf = 0; now = performance.now(); for (const t of [...this.tweens]) { if (now < t.t0) continue; const k = Math.min(1, (now - t.t0) / t.dur); t.f(k); if (k === 1) { this.tweens.delete(t); t.end?.(); } }
    this.r.render(this.s, this.cam); this.onFrame(); if (this.tweens.size) this.poke();
  }
}
