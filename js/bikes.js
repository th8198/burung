// Bicycles (ママチャリ) riding along the left edge of the road, and danger scenes on narrow streets:
// a ball rolls out, then a child runs after it from behind a wall (飛び出し).
{
const T = THREE, R = G.rand, net = G.net, PI = Math.PI, hyp = Math.hypot;
const COUNT = 26;
const bikes = G.bikes = [];
const im = (geo, mat) => { const m = new T.InstancedMesh(geo, mat, COUNT); m.castShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); G.scene.add(m); return m; };
const wheelG = new T.TorusGeometry(0.33, 0.025, 8, 24);
const bikeShadow = new T.InstancedMesh(new T.PlaneGeometry(0.75, 1.95).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: G.T.shadow, transparent: true, opacity: 0.58, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), COUNT);
bikeShadow.frustumCulled = false; bikeShadow.instanceMatrix.setUsage(T.DynamicDrawUsage); G.scene.add(bikeShadow);
const Mb = {
  wf: im(wheelG, G.std(0x222325, { roughness: 0.78 })), wr: im(wheelG, G.std(0x222325, { roughness: 0.78 })),
  frame: im(new T.BoxGeometry(0.048, 0.055, 1.05), G.std(0xffffff, { metalness: 0.55, roughness: 0.35 })),
  bar: im(new T.CylinderGeometry(0.016, 0.016, 0.52, 8).rotateZ(PI / 2), G.std(0xcfd4d8, { metalness: 0.85, roughness: 0.22 })),
  basket: im(new T.BoxGeometry(0.34, 0.24, 0.3), G.std(0xb8bcbe, { metalness: 0.6, roughness: 0.4 })),
  body: im(new T.CylinderGeometry(0.17, 0.145, 0.62, 10), G.std(0xffffff, { roughness: 0.82 })),
  head: im(new T.SphereGeometry(0.11, 14, 10), G.std(0xffffff, { roughness: 0.68 })),
  legL: im(new T.CylinderGeometry(0.06, 0.05, 0.75, 8), G.std(0xffffff, { roughness: 0.82 })), legR: im(new T.CylinderGeometry(0.06, 0.05, 0.75, 8), G.std(0xffffff, { roughness: 0.82 })),
  // the red reflector on the rear mudguard, and the front lamp (lit from dusk on): a dark bicycle still has an outline
  refl: im(new T.BoxGeometry(0.075, 0.05, 0.014), new T.MeshBasicMaterial({ color: G.C(0xc8170f), toneMapped: false })),
  lamp: im(new T.SphereGeometry(0.038, 10, 8), new T.MeshBasicMaterial({ color: G.C(0xfff4d6), toneMapped: false }))
};
const col = new T.Color(), FR = [0xdadada, 0x3d6fb5, 0xb33a3a, 0x2c2c2c, 0xe6d7a8, 0x6aa36a], TOP = [0xf4f4f2, 0x2b3a55, 0x8a2f3a, 0xd9c7a3, 0x5f7b56, 0x444b52, 0xe7a23b], BOT = [0x2a2d33, 0x3a4a66, 0x585c63, 0x7a6a55];
const SKIN = [0xf1d2b6, 0xe8c3a0, 0xdcb08c];
const lanes = net.lanes.filter(l => l.k === l.n - 1 && !l.e.course && l.e.rank <= 5 && l.len > 15 && l.next.length);
let lenSum = 0; const byLen = lanes.map(l => (lenSum += l.len, [lenSum, l]));
function spot(cond) {
  for (let t = 0; t < 40; t++) {
    const r = R() * lenSum; let lo = 0, hi = byLen.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (byLen[m][0] < r) lo = m + 1; else hi = m; }
    const ln = byLen[lo][1], s = R() * ln.len, p = G.polyAt(ln.pts, ln.cum, s); if (cond(p)) return { ln, s };
  }
  return null;
}
const edgeOff = ln => ln.e.lw / 2 - 0.45 + (ln.e.W < 5.2 ? 0.15 : 0);
function place(b, near) {
  const P = G.player, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  const s = spot(p => { const d = hyp(p.x - P.x, p.z - P.z); if (near) return d > 20 && d < 250; if (d < 120 || d > 280) return false; return ((p.x - P.x) * fx + (p.z - P.z) * fz) / d < 0.3 || d > 230; });
  if (!s) return false;
  const toLine = s.ln.ctrl ? s.ln.stopAt - s.s : 99;   // appearing just before a line: start from rest there
  b.el = s.ln; b.s = s.s; b.v = toLine > -1 && toLine < 8 ? 0 : b.sp; b.lat = edgeOff(s.ln); b.waitT = 0; b.done = null; return true;
}
// bicycles are vehicles too: red lights, 止まれ and level crossings (stop, look, go; wait while the gates are down)
// On a junction path it already looks at the next street, so a line just past the junction is not a surprise.
function stopGap(b, dt) {
  let el = b.el, s = b.s, base = 0;
  if (el.conn) { base = el.len - s; el = el.to; s = 0; if (!el || base > 25) return Infinity; }
  let gap = Infinity; const toStop = base + el.stopAt - s;
  if (el.ctrl === 'sig' && toStop > -0.3) {
    const sg = net.sigState(el.to, el.end.phase, G.time);
    if (sg === 'R' || (sg === 'Y' && toStop > b.v * b.v / 4 + 1)) gap = toStop - 0.4;
  }
  if (el.ctrl === 'stop' && toStop > -0.3 && b.done !== el) {
    gap = Math.min(gap, toStop - 0.3);
    if (!base && b.v < 0.2 && toStop < 1.8) { b.waitT += dt; if (b.waitT > 1) { b.done = el; b.waitT = 0; } }
  }
  for (const m of el.marks) {
    const d = base + m.s - s; if (!m.f.includes('l') || d < 0 || d > 40) continue;
    const key = el.id + ':' + m.s.toFixed(0);
    if (G.trains.closedAt(el.e, el.dir, m.s)) gap = Math.min(gap, d - 3.5);
    else if (b.done !== key) { gap = Math.min(gap, d - 3.5); if (!base && b.v < 0.2 && d < 5.5) { b.waitT += dt; if (b.waitT > 1) { b.done = key; b.waitT = 0; } } }
  }
  return gap;
}
for (let k = 0; k < COUNT; k++) {
  const b = { bike: true, k, x: 1e5, z: 1e5, yaw: 0, v: 0, sp: 3.0 + R() * 1.8, ph: R() * 6, len: 1.8, W: 0.5, hx: 0, hz: -1, el: null, s: 0, lat: 0, waitT: 0, done: null };
  bikes.push(b);
  Mb.frame.setColorAt(k, col.copy(G.C(FR[R() * FR.length | 0])));
  Mb.body.setColorAt(k, col.copy(G.C(TOP[R() * TOP.length | 0])));
  const bot = G.C(BOT[R() * BOT.length | 0]); Mb.legL.setColorAt(k, col.copy(bot)); Mb.legR.setColorAt(k, col.copy(bot));
  Mb.head.setColorAt(k, col.copy(G.C(SKIN[R() * SKIN.length | 0])));
}
for (const m of Object.values(Mb)) if (m.instanceColor) m.instanceColor.needsUpdate = true;
G.spawnBikes = () => { for (const b of bikes) { b.pace = b.go = null; if (!place(b, true)) b.el = null; } };
G.bikePlace = (b, ln, s, v = 0) => { b.el = ln; b.s = s; b.v = v; b.lat = edgeOff(ln); b.waitT = 0; b.done = null; const p = G.polyAt(ln.pts, ln.cum, s), [lx, lz] = G.leftOf(p.dx, p.dz); b.x = p.x + lx * b.lat; b.z = p.z + lz * b.lat; b.hx = p.dx; b.hz = p.dz; b.yaw = Math.atan2(-p.dx, -p.dz); };
G.updateBikes = dt => {
  const P = G.player;
  for (const b of bikes) {
    if ((G.quietTown || (G.mode.s?.opts?.chapter && b.k >= 2 + G.mode.s.opts.chapter/8)) && !b.pace) { b.el = null; b.x = b.z = 1e5; b.v = 0; continue; }   // (the お手本's quiet hour: only a lesson's own bicycle)
    if (!b.el || hyp(b.x - P.x, b.z - P.z) > 300) { b.pace = b.go = null; if (!place(b, false)) { b.x = b.z = 1e5; continue; } }
    // slow for anything just ahead (a scene may set the pace)
    let want = b.pace ? b.pace(b) : b.sp;
    for (const o of G.nearMovers(b.x, b.z)) { if (o === b) continue; const rx = o.x - b.x, rz = o.z - b.z, al = rx * b.hx + rz * b.hz; if (al > 0 && al < 4.5 && Math.abs(rx * b.hz - rz * b.hx) < 1.0) { want = Math.min(want, Math.max(0, (al - 2) * 0.8)); } }
    const gap = stopGap(b, dt);
    if (gap < Infinity) want = Math.min(want, gap < 0.2 ? 0 : Math.sqrt(3 * gap));
    b.v += Math.max(-3 * dt, Math.min(1.2 * dt, want - b.v));
    b.s += b.v * dt;
    while (b.s > b.el.len) {
      b.s -= b.el.len; b.waitT = 0; b.done = null;
      if (b.el.conn) b.el = b.el.to;
      else {
        // no car-style right turns: a bicycle has to turn right in two stages (二段階右折), so it keeps left
        const opts = b.el.next.filter(c => c.turn !== 'U'); if (!opts.length) { b.el = null; break; }
        const keep = opts.filter(c => c.turn !== 'R'), pool = keep.length ? keep : opts, forced = b.go && opts.find(c => c.turn === b.go);
        b.el = forced || pool.find(c => c.turn === 'S' && R() < 0.6) || pool.find(c => c.turn === 'L' && R() < 0.6) || pool[R() * pool.length | 0];
        if (forced) b.go = null;
      }
    }
    if (!b.el) continue;
    // ease the distance from the kerb line between lanes and junction paths instead of jumping sideways
    const p = G.polyAt(b.el.pts, b.el.cum, b.s), [lx, lz] = G.leftOf(p.dx, p.dz), off = b.el.conn ? 0.9 : edgeOff(b.el);
    b.lat += (off - b.lat) * Math.min(1, dt * 2.2);
    // at a sharp bend of the street line the offset point hops across the corner: ride after it instead
    const tx = p.x + lx * b.lat, tz = p.z + lz * b.lat, ox = b.x, oz = b.z, d = hyp(tx - ox, tz - oz), m = b.v * dt * 1.6 + 0.02;
    if (d > m && d < 4) { b.x = ox + (tx - ox) / d * m; b.z = oz + (tz - oz) / d * m; } else { b.x = tx; b.z = tz; }
    b.hx = p.dx; b.hz = p.dz;
    const mx = b.x - ox, mz = b.z - oz;
    if (d >= 4) b.yaw = Math.atan2(-p.dx, -p.dz);
    else if (mx * mx + mz * mz > 1e-6) { const dy = Math.atan2(-mx, -mz) - b.yaw; b.yaw += Math.atan2(Math.sin(dy), Math.cos(dy)) * Math.min(1, dt * 10); }
    b.ph += b.v * dt / 0.33;
  }
};
const mB = new T.Matrix4(), mL = new T.Matrix4(), out = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), pos = new T.Vector3(), one = new T.Vector3(1, 1, 1);
const set = (m, k, x, y, z, rx = 0, rz = 0, ry = 0) => { mL.makeRotationFromEuler(new T.Euler(rx, ry, rz)); mL.setPosition(x, y, z); out.multiplyMatrices(mB, mL); m.setMatrixAt(k, out); };
G.drawBikes = () => {
  for (const b of bikes) {
    const k = b.k; mB.compose(pos.set(b.x, 0, b.z), q.setFromAxisAngle(up, b.yaw), one);
    set(Mb.wf, k, 0, 0.33, -0.55, b.ph, 0, PI / 2); set(Mb.wr, k, 0, 0.33, 0.55, b.ph, 0, PI / 2);
    set(Mb.frame, k, 0, 0.58, 0, 0.12); set(Mb.bar, k, 0, 0.98, -0.46); set(Mb.basket, k, 0, 0.85, -0.66);
    set(Mb.body, k, 0, 1.18, 0.12, -0.25); set(Mb.head, k, 0, 1.6, 0.02);
    const a = Math.sin(b.ph) * 0.6; set(Mb.legL, k, -0.1, 0.65, 0.05, a); set(Mb.legR, k, 0.1, 0.65, 0.05, -a);
    set(Mb.refl, k, 0, 0.62, 0.8, -0.2); set(Mb.lamp, k, 0, 0.78, -0.84);
    mL.makeTranslation(0, 0.018, 0); out.multiplyMatrices(mB, mL); bikeShadow.setMatrixAt(k, out);
  }
  bikeShadow.instanceMatrix.needsUpdate = true;
  for (const m of Object.values(Mb)) m.instanceMatrix.needsUpdate = true;
  Mb.lamp.visible = !!(G.env && (G.env.night || G.env.time === 'dusk' || G.env.weather === 'rain'));
};

// ---- 飛び出し: a ball, then a child, from the left kerb a little ahead of the player on a narrow street
const ball = new T.Mesh(new T.SphereGeometry(0.11, 14, 10), G.std(0xe3412f, { roughness: 0.5 })); ball.castShadow = true; ball.visible = false; G.scene.add(ball);
const hz = G.hazard = { on: false, next: 50 + R() * 40, active: null, enabled: true };
G.updateHazard = (dt, report) => {
  const P = G.player;
  if (hz.active) {
    const a = hz.active; a.t += dt;
    if (a.t < 1.6) { const f = a.t / 1.6; ball.position.set(a.x0 + (a.x1 - a.x0) * f, 0.11, a.z0 + (a.z1 - a.z0) * f); ball.rotation.x += dt * 10; }
    else ball.visible = false;
    if (a.t > 1.1 && !a.kid) { a.kid = G.dashKid && G.dashKid(a.x0, a.z0, a.x1, a.z1); }
    // how did the driver handle it? judged when driving past the spot; turning round or driving
    // away elsewhere is not scored, and waiting until the scene is over counts as a good stop
    const rx = a.cx - P.x, rz = a.cz - P.z, al = rx * -Math.sin(P.yaw) + rz * -Math.cos(P.yaw), d = hyp(rx, rz);
    a.minV = Math.min(a.minV, Math.abs(P.v));
    // graded: stopped and stayed stopped while the child was in the road (wait), stopped but moved on while it
    // was still there (stop), only slowed (slow), or neither (bad)
    if (Math.abs(P.v) < 0.3) a.stopped = true;
    if (a.stopped && a.kid && a.kid.dash && Math.abs(P.v) > 0.5) a.movedEarly = true;
    const grade = () => a.minV < 0.3 ? (a.movedEarly ? 'stop' : 'wait') : a.minV < 2.5 ? 'slow' : 'bad';
    if (!a.done && al < -2) { a.done = true; if (d < 12) report(grade()); }
    if (a.t > 12) { if (!a.done && a.minV < 2.5 && d < 40) { a.done = true; report(grade()); } hz.active = null; ball.visible = false; hz.next = 70 + R() * 60; }
    return;
  }
  if (!hz.enabled || hz.manual) return;
  hz.next -= dt;
  if (hz.next > 0) return;
  const loc = P.loc; if (!loc || loc.kind !== 'road' || loc.e.rank > 3 || loc.e.course || P.v < 4 || P.v > 13) return;
  const la = net.laneAt(P.x, P.z, -Math.sin(P.yaw), -Math.cos(P.yaw)); if (!la || !la.lane || la.lane.len - la.s < 34) return;
  const ln = la.lane, sAt = la.s + 24 + R() * 6, p = G.polyAt(ln.pts, ln.cum, sAt), [lx, lz] = G.leftOf(p.dx, p.dz), W = ln.e.W;
  const side = ln.u + W / 2;   // distance from our lane centre to the left road edge
  const x0 = p.x + lx * (side + 0.8), z0 = p.z + lz * (side + 0.8), x1 = p.x - lx * (W - side + 1.2), z1 = p.z - lz * (W - side + 1.2);
  hz.active = { t: 0, x0, z0, x1, z1, cx: p.x, cz: p.z, minV: 99, done: false, kid: null };
  ball.visible = true; ball.position.set(x0, 0.11, z0);
};
// a lesson's own 飛び出し, at s metres along lane ln (危険予測): the same ball and child, from the left kerb
G.hazardAt = (ln, sAt) => {
  const p = G.polyAt(ln.pts, ln.cum, sAt), [lx, lz] = G.leftOf(p.dx, p.dz), W = ln.e.W, side = ln.u + W / 2;
  const x0 = p.x + lx * (side + 0.8), z0 = p.z + lz * (side + 0.8), x1 = p.x - lx * (W - side + 1.2), z1 = p.z - lz * (W - side + 1.2);
  hz.active = { t: 0, x0, z0, x1, z1, cx: p.x, cz: p.z, minV: 99, done: false, kid: null };
  ball.visible = true; ball.position.set(x0, 0.11, z0);
  return hz.active;
};
}
