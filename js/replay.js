// リプレイ: after a drive the car goes round again, seen from above at double speed, stopping at each mistake with
// what it was and what the exam would take off. The お手本's line, when it was watched, lies in blue beside the
// player's own in orange. Only the car moves: the recording (modes.js, ten poses a second) holds nothing else.
{
const T = THREE, P = G.player, $ = id => document.getElementById(id);
const R = G.replay = { on: false, speed: 2 };
const group = new T.Group(); group.name = 'replay'; G.scene.add(group);
let s = null, rec = null, t = 0, i = 0, wait = 0, pens = [], pi = 0, saved = null, done = null, label = '';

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
function place() {
  const a = rec[i], b = rec[Math.min(i + 1, rec.length - 1)], f = b[0] > a[0] ? Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))) : 0;
  P.x = a[1] + (b[1] - a[1]) * f; P.z = a[2] + (b[2] - a[2]) * f;
  const dy = Math.atan2(Math.sin(b[3] - a[3]), Math.cos(b[3] - a[3])); P.yaw = a[3] + dy * f;
  P.v = a[4]; P.blink = a[5]; P.steer = a[6];
  G.car.position.set(P.x, 0, P.z); G.car.rotation.set(0, P.yaw, 0, 'YXZ');
}

R.play = (stage, onEnd) => {
  s = stage; rec = s.rec; done = onEnd;
  if (!rec || rec.length < 2) { if (done) done(); return; }
  saved = { x: P.x, z: P.z, yaw: P.yaw, v: P.v, blink: P.blink, steer: P.steer, view: P.view, say: s.say };
  clear();
  const demo = G.demo.trails[s.st.id];
  if (demo && !s.demo) ribbon(demo, 0x3aa0ff, 0.6, 0.05);
  ribbon(rec.map(r => [r[1], r[2]]), 0xff8a2a, 0.4, 0.06);
  for (const l of s.log) pin(l.x, l.z, l.big ? 0xff3322 : 0xffb020);
  pens = s.log.slice().sort((a, b) => a.time - b.time); pi = 0;
  t = rec[0][0]; i = 0; wait = 0;
  s.say = label = demo && !s.demo ? 'リプレイ：オレンジがあなた、青がお手本の走り' : 'リプレイ：オレンジがあなたの走り';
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
    const l = pens[pi++], d = G.PEN[l.key], pts = d ? (s.st.where === 'course' && d.pc != null ? d.pc : d.p) : 0;
    s.say = `${l.t}${d && d.fatal ? '（検定中止）' : pts ? `（検定 −${pts}点）` : ''} — ${l.tip}`;
    wait = 2.4;
  }
  place();
  if (t >= rec[rec.length - 1][0] && wait <= 0) R.stop();
};
R.stop = () => {
  if (!R.on) return;
  R.on = false; G.camOverride = null; clear(); $('rpbar').hidden = true; document.body.classList.remove('replaying');
  Object.assign(P, { x: saved.x, z: saved.z, yaw: saved.yaw, v: saved.v, blink: saved.blink, steer: saved.steer, view: saved.view });
  G.car.position.set(P.x, 0, P.z); G.car.rotation.set(0, P.yaw, 0, 'YXZ'); s.say = saved.say;
  G.ui.paused(true);
  if (done) done();
};
$('rpend').addEventListener('click', () => R.stop());
$('rpfast').addEventListener('click', () => { R.speed = R.speed === 2 ? 4 : 2; $('rpfast').textContent = `×${R.speed}`; });
addEventListener('keydown', e => { if (R.on && (e.code === 'Escape' || e.code === 'Enter')) { e.preventDefault(); e.stopImmediatePropagation(); R.stop(); } }, true);
}
