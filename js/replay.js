// リプレイ: after a drive the car goes round again, seen from above at double speed, stopping at each mistake with
// what it was and what the exam would take off. The お手本's line, when it was watched, lies in blue beside the
// player's own in orange. The recording (modes.js) holds the car's poses; around each mistake it holds the people,
// bicycles and cars near it too, which show as markers while that part plays.
{
const T = THREE, P = G.player, $ = id => document.getElementById(id);
const R = G.replay = { on: false, speed: 2 };
const group = new T.Group(); group.name = 'replay'; G.scene.add(group);
let s = null, rec = null, t = 0, i = 0, wait = 0, pens = [], pi = 0, saved = null, done = null, label = '', until = Infinity;
const num = n => n < 20 ? String.fromCharCode(0x2460 + n) : `(${n + 1})`;

// a flat line on the ground through a list of points
function ribbon(pts, color, width, y) {
  if (pts.length < 2) return;
  const pos = [];
  for (let j = 1; j < pts.length; j++) {
    const [x0, z0] = pts[j - 1], [x1, z1] = pts[j]; let dx = x1 - x0, dz = z1 - z0; const l = Math.hypot(dx, dz); if (l < 0.05) continue; dx /= l; dz /= l;
    const nx = -dz * width / 2, nz = dx * width / 2;
    pos.push(x0 + nx, y, z0 + nz, x0 - nx, y, z0 - nz, x1 + nx, y, z1 + nz, x1 + nx, y, z1 + nz, x0 - nx, y, z0 - nz, x1 - nx, y, z1 - nz);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  const m = new T.Mesh(g, new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, side: T.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  m.renderOrder = 8; m.frustumCulled = false; group.add(m);
}
// a marker where a mistake happened: a disc on the road and a short pole
function pin(x, z, color) {
  const mat = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false });
  const d = new T.Mesh(new T.CylinderGeometry(0.9, 0.9, 0.05, 24), mat); d.position.set(x, 0.07, z); d.renderOrder = 9; group.add(d);
  const p = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 2.6, 8), new T.MeshBasicMaterial({ color, toneMapped: false })); p.position.set(x, 1.3, z); group.add(p);
}
function clear() { for (const o of [...group.children]) { group.remove(o); o.geometry.dispose(); o.material.dispose(); } }
// the car at the recording's time t
// the people, bicycles and cars recorded around a mistake (modes.js clips), as markers while it plays
const who = [];
const whoMat = { p: new T.MeshBasicMaterial({ color: 0xffd400 }), b: new T.MeshBasicMaterial({ color: 0x22e08a }), c: new T.MeshBasicMaterial({ color: 0xff6b5b }) };
function showWho() {
  let fr = null;
  for (const c of (s && s.clips) || []) if (t >= c.t0 && t <= c.t1) for (const f of c.frames) if (!fr || Math.abs(f[0] - t) < Math.abs(fr[0] - t)) fr = f;
  const list = fr && Math.abs(fr[0] - t) < 0.8 ? fr[1] : [];
  while (who.length < list.length) { const mk = new T.Mesh(new T.CylinderGeometry(0.45, 0.45, 1.6, 10), whoMat.p); G.scene.add(mk); who.push(mk); }
  who.forEach((mk, k) => { const w = list[k]; mk.visible = !!w && R.on; if (!w) return; mk.material = whoMat[w[0]] || whoMat.p; mk.position.set(w[1], 0.8, w[2]); mk.scale.set(w[0] === 'c' ? 2.2 : 1, 1, w[0] === 'c' ? 2.2 : 1); });
}
function place() {
  showWho();
  const a = rec[i], b = rec[Math.min(i + 1, rec.length - 1)], f = b[0] > a[0] ? Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))) : 0;
  P.x = a[1] + (b[1] - a[1]) * f; P.z = a[2] + (b[2] - a[2]) * f;
  const dy = Math.atan2(Math.sin(b[3] - a[3]), Math.cos(b[3] - a[3])); P.yaw = a[3] + dy * f;
  P.v = a[4]; P.blink = a[5]; P.steer = a[6];
  G.car.position.set(P.x, 0, P.z); G.car.rotation.set(0, P.yaw, 0, 'YXZ');
}

// opt.at: only the moment around one mistake (from a few seconds before it), then back to the results; opt.n its
// number on an exam's score sheet
R.play = (stage, onEnd, opt = {}) => {
  G.track('replay_open', { id: stage && stage.st && stage.st.id });
  s = stage; rec = s.rec; done = onEnd;
  if (!rec || rec.length < 2) { if (done) done(); return; }
  saved = { x: P.x, z: P.z, yaw: P.yaw, v: P.v, blink: P.blink, steer: P.steer, view: P.view, say: s.say };
  clear();
  const demo = G.demo.trails[s.st.id];
  if (demo && !s.demo) ribbon(demo, 0x3aa0ff, 0.6, 0.05);
  ribbon(rec.map(r => [r[1], r[2]]), 0xff8a2a, 0.4, 0.06);
  // the other cars around each recorded moment, in red: each one followed from frame to frame (twice a second) by
  // its nearest place in the next frame, kept where it moved at all
  let others = 0;
  for (const c of s.clips || []) {
    const tracks = [];
    for (const [ft, list] of c.frames) for (const w of list) {
      if (w[0] !== 'c') continue;
      let best = null, bd = 9; for (const tr of tracks) { const q = tr[tr.length - 1]; if (tr.t === ft) continue; const d = Math.hypot(q[0] - w[1], q[1] - w[2]); if (d < bd) { bd = d; best = tr; } }
      if (best) { best.push([w[1], w[2]]); best.t = ft; } else { const tr = [[w[1], w[2]]]; tr.t = ft; tracks.push(tr); }
    }
    for (const tr of tracks) if (tr.length >= 3 && Math.hypot(tr[0][0] - tr[tr.length - 1][0], tr[0][1] - tr[tr.length - 1][1]) > 6) { ribbon(tr, 0xff3b3b, 0.3, 0.055); others++; }
  }
  // (a stop for points lost in all is not a place on the road)
  pens = s.log.slice().sort((a, b) => a.time - b.time).map((l, n) => Object.assign({ n }, l)).filter(l => l.key !== 'over70'); pi = 0;
  for (const l of pens) pin(l.x, l.z, l.big ? 0xff3322 : 0xffb020);
  t = rec[0][0]; i = 0; wait = 0; until = Infinity;
  // (the time standing still before the start, getting in for an exam, is skipped unless a mistake came then)
  const go = rec.find(r => Math.abs(r[4]) > 0.3);
  if (go && opt.at == null) t = Math.max(rec[0][0], Math.min(go[0] - 1, pens.length ? pens[0].time - 1 : Infinity));
  while (i < rec.length - 2 && rec[i + 1][0] <= t) i++;
  if (opt.at != null) {
    t = Math.max(rec[0][0], opt.at - 4); until = opt.at + 1.2;
    while (i < rec.length - 2 && rec[i + 1][0] <= t) i++;
    while (pi < pens.length && pens[pi].time < t) pi++;
  }
  s.say = label = (opt.at != null ? `リプレイ：${opt.n >= 0 ? num(opt.n) + ' ' : ''}この場面の少し前から` : demo && !s.demo ? 'リプレイ：オレンジがあなた、青がお手本の走り' : 'リプレイ：オレンジがあなたの走り') + (others ? '（赤は相手の車）' : '');
  document.body.classList.add('replaying');   // the driving HUD steps aside (index.html)
  // seen from above and a little behind, north up
  G.camOverride = cam => { cam.position.set(P.x, 30, P.z + 15); cam.lookAt(P.x, 0, P.z - 1); };
  R.on = true; $('rpbar').hidden = false; $('rpend').focus();
  G.ui.resume();
};
R.tick = real => {
  if (wait > 0) { wait -= real; if (wait <= 0) s.say = label; place(); return; }
  t += real * R.speed;
  while (i < rec.length - 2 && rec[i + 1][0] <= t) i++;
  // each mistake: stop there a moment with what it was
  if (pi < pens.length && pens[pi].time <= t) {
    const l = pens[pi++], d = G.PEN[l.key], pts = d ? G.penPts(l.key, l.area || (s.st.where === 'course' ? 'course' : 'road')) : 0;
    s.say = `${s.exam ? num(l.n) + ' ' : ''}${l.t}${d && d.fatal ? '（検定中止）' : pts ? `（検定 −${pts}点）` : ''} — ${l.tip}`;
    wait = 2.4;
  }
  place();
  if ((t >= rec[rec.length - 1][0] || t >= until) && wait <= 0) R.stop();
};
// (quiet: a new stage or the menu takes over, so no way back to the results it came from)
R.stop = quiet => {
  if (!R.on) return;
  R.on = false; G.camOverride = null; clear(); for (const mk of who) mk.visible = false; $('rpbar').hidden = true; document.body.classList.remove('replaying');
  Object.assign(P, { x: saved.x, z: saved.z, yaw: saved.yaw, v: saved.v, blink: saved.blink, steer: saved.steer, view: saved.view });
  G.car.position.set(P.x, 0, P.z); G.car.rotation.set(0, P.yaw, 0, 'YXZ'); s.say = saved.say;
  G.ui.paused(true);
  const d = done; done = null; if (d && quiet !== true) d();
};
$('rpend').addEventListener('click', () => R.stop());
$('rpfast').addEventListener('click', () => { R.speed = R.speed === 2 ? 4 : 2; $('rpfast').textContent = `×${R.speed}`; });
addEventListener('keydown', e => { if (R.on && (e.code === 'Escape' || e.code === 'Enter')) { e.preventDefault(); e.stopImmediatePropagation(); R.stop(); } }, true);
}
