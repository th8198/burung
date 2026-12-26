// Pedestrians on the real street graph: sidewalks where they exist, the road edge on narrow lanes,
// round the kerb corners, across crosswalks on their own signals (or when the road is clear).
{
const T = THREE, R = G.rand, net = G.net, PI = Math.PI, hyp = Math.hypot;
const COUNT = 110;
const peds = G.peds = [];
// where a pedestrian walks on one side of an edge (+1 left of a->b, -1 right)
const walkU = (e, sd) => { const sw = sd > 0 ? e.sw[0] : e.sw[1]; return sw ? sd * (e.W / 2 + sw / 2) : sd * (e.W / 2 - 0.42); };
const okSide = (e, sd) => { if (e.course) return false; const sw = sd > 0 ? e.sw[0] : e.sw[1]; if (e.median && sd < 0) return false; if (!sw && e.rank >= 5) return false; return true; };
const lines = new Map();
const lineOf = (e, sd) => { const k = e.id * 2 + (sd > 0 ? 1 : 0); if (!lines.has(k)) { const pts = G.polyOffset(e.mid, walkU(e, sd)); lines.set(k, { pts, cum: G.polyLen(pts) }); } return lines.get(k); };
const pointOn = (e, sd, s) => { const l = lineOf(e, sd), f = Math.max(0, Math.min(1, s / Math.max(0.01, e.mlen))); const p = G.polyAt(l.pts, l.cum, f * l.cum[l.cum.length - 1]); return [p.x, p.z]; };

// ---- bodies (instanced parts, animated limbs + soft ground contact shadow)
const cyl = new T.CylinderGeometry(1, 1, 1, 10), torsoG = new T.CylinderGeometry(1, 0.78, 1, 12), hipG = new T.CylinderGeometry(0.92, 1, 1, 12);
const headG = new T.SphereGeometry(1, 12, 8), hairG = new T.SphereGeometry(1, 12, 6, 0, PI * 2, 0, PI * 0.55),   // (a head is 20 cm: 12 sides are round enough)
  boxG = new T.BoxGeometry(1, 1, 1);
const im = (geo) => { const m = new T.InstancedMesh(geo, G.std(0xffffff, { roughness: 0.78 }), COUNT); m.castShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); G.scene.add(m); return m; };
const pedShadow = new T.InstancedMesh(new T.CircleGeometry(0.36, 14).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: G.T.shadow, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), COUNT);
pedShadow.frustumCulled = false; pedShadow.instanceMatrix.setUsage(T.DynamicDrawUsage); G.scene.add(pedShadow);
const Mb = { torso: im(torsoG), hips: im(hipG), head: im(headG), hair: im(hairG), legL: im(cyl), legR: im(cyl), armL: im(cyl), armR: im(cyl), bag: im(boxG) };
// rain umbrellas (ビニール傘 & coloured canopies), drawn only while it rains; colours derive from index k so G.rand stays untouched
const umbG = new T.SphereGeometry(1, 10, 6, 0, PI * 2, 0, PI * 0.42);
const umbTop = new T.InstancedMesh(umbG, G.std(0xffffff, { roughness: 0.28, metalness: 0.05, side: T.DoubleSide, transparent: true, opacity: 0.88 }), COUNT);
umbTop.castShadow = false; umbTop.frustumCulled = false; umbTop.visible = false; umbTop.instanceMatrix.setUsage(T.DynamicDrawUsage); G.scene.add(umbTop);
const umbPole = new T.InstancedMesh(cyl, G.std(0x2a2d32, { metalness: 0.6, roughness: 0.35 }), COUNT);
umbPole.frustumCulled = false; umbPole.visible = false; umbPole.instanceMatrix.setUsage(T.DynamicDrawUsage); G.scene.add(umbPole);
const UMB = [0xe8eef4, 0xdde5ee, 0x223654, 0x7c2530, 0x2b3038, 0xe8eef4, 0x3b5848];
const SKIN = [0xf1d2b6, 0xe8c3a0, 0xdcb08c, 0xc99a74], HAIR = [0x1b1714, 0x2a201a, 0x3b2c22, 0x5a4636];
const TOPS = [0xf4f4f2, 0x2b3a55, 0x8a2f3a, 0xd9c7a3, 0x5f7b56, 0x444b52, 0xe7a23b, 0x9ab4cf, 0xc9776b];
const BOTS = [0x2a2d33, 0x3a4a66, 0x585c63, 0x7a6a55, 0x1f2a44];
const col = new T.Color(), setCol = (k, part, hex) => Mb[part].setColorAt(k, col.copy(G.C(hex)));

// ---- moving along the graph
const edgesW = []; let wSum = 0;
for (const e of net.edges) for (const sd of [1, -1]) if (okSide(e, sd) && e.mlen > 8) { wSum += e.mlen * (e.sw[sd > 0 ? 0 : 1] ? 2 : 1); edgesW.push([wSum, e, sd]); }
function randomSpot(cond) {
  for (let t = 0; t < 50; t++) {
    const r = R() * wSum; let lo = 0, hi = edgesW.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (edgesW[m][0] < r) lo = m + 1; else hi = m; }
    const [, e, sd] = edgesW[lo], s = R() * e.mlen, p = pointOn(e, sd, s);
    if (cond(p)) return { e, sd, s, p };
  }
  return null;
}
const sideAtEnd = (o, sd) => (o.end === 'a') === (sd > 0) ? 'L' : 'R';      // which kerb of end o (facing out of J) we stand on
const sdOf = (w, which) => (w.end === 'a') === (which === 'L') ? 1 : -1;
function startOn(p, e, sd, dir) { p.e = e; p.sd = sd; p.dir = dir; p.s = dir > 0 ? 0 : e.mlen; p.wps = null; p.dash = false; p.onRoad = !(sd > 0 ? e.sw[0] : e.sw[1]); }
function corner(p, J, o, w, which) {
  // walk round the kerb from end o to end w, keeping our sidewalk offset
  const c = J.corners.find(k => (which === 'R' ? k.from === o && k.to === w : k.from === w && k.to === o));
  const sw = Math.max(o.e.sw[0], o.e.sw[1], w.e.sw[0], w.e.sw[1]);
  let pts = c ? c.curve.slice() : [];
  if (which === 'L') pts.reverse();
  const off = sw ? 1.2 : -0.42;
  pts = pts.map((q, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let nx = -(b[1] - a[1]), nz = b[0] - a[0]; const l = hyp(nx, nz) || 1; nx /= l; nz /= l; if (nx * (q[0] - J.x) + nz * (q[1] - J.z) < 0) { nx = -nx; nz = -nz; } return [q[0] + nx * off, q[1] + nz * off]; });
  const sd2 = sdOf(w, which === 'R' ? 'L' : 'R'), dir2 = w.end === 'a' ? 1 : -1;
  pts.push(pointOn(w.e, sd2, dir2 > 0 ? 0 : w.e.mlen));
  p.wps = pts; p.wi = 0; p.after = () => startOn(p, w.e, sd2, dir2); p.cross = null;
}
function plan(p) {
  const e = p.e, atB = p.dir > 0, J = atB ? e.b.J : e.a.J, o = J && J.ends.find(q => q.e === e && q.end === (atB ? 'b' : 'a'));
  if (!o || J.dead || J.f.includes('e') || J.ends.length < 2) { startOn(p, e, p.sd, -p.dir); return; }
  const which = sideAtEnd(o, p.sd), n = J.ends.length, i = J.ends.indexOf(o);
  const nb = J.ends[(i + (which === 'R' ? 1 : n - 1)) % n];
  const canCross = o.cross || e.rank <= 3;
  const r = R();
  if (canCross && r < 0.4 && okSide(e, -p.sd)) {
    // cross this road on the crosswalk, then carry on round the far corner
    const sx = atB ? e.mlen - 2.6 : 2.6, a = pointOn(e, p.sd, sx), b = pointOn(e, -p.sd, sx);
    p.wps = [a, b]; p.wi = 0; p.cross = { J, o, sig: J.sig, at: 0 };
    const sd2 = -p.sd;
    p.after = () => { p.sd = sd2; const w2 = sideAtEnd(o, sd2); const nb2 = J.ends[(i + (w2 === 'R' ? 1 : n - 1)) % n]; if (okSide(nb2.e, sdOf(nb2, w2 === 'R' ? 'L' : 'R'))) corner(p, J, o, nb2, w2); else startOn(p, e, sd2, -p.dir); };
    return;
  }
  if (r < 0.92 && okSide(nb.e, sdOf(nb, which === 'R' ? 'L' : 'R'))) { corner(p, J, o, nb, which); return; }
  startOn(p, e, p.sd, -p.dir);
}
// (people turn round over a moment, not at once: no sudden spins mid-step)
const turnTo = (p, want, dt) => { const d = Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)); p.yaw += Math.max(-6 * dt, Math.min(6 * dt, d)); };
function spawn(p, near) {
  const P = G.player, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  const spot = randomSpot(q => { const d = hyp(q[0] - P.x, q[1] - P.z); if (near) return d > (G.mode?.s?.opts?.chapter ? 32 : 12) && d < 230; if (d < 140 || d > 300) return false; return ((q[0] - P.x) * fx + (q[1] - P.z) * fz) / d < 0.4 || d > 240; });
  if (!spot) return false;
  // A recycled walker must not inherit a crossing, impact or dash from the previous street.
  if(p.dash && p.sp0) p.sp=p.sp0;
  Object.assign(p,{cross:null,crossing:false,hitT:0,waitT:0,after:null});
  startOn(p, spot.e, spot.sd, R() < 0.5 ? 1 : -1); p.s = spot.s; [p.x, p.z] = spot.p; p.v = 0; p.hold = false;
  return true;
}
for (let k = 0; k < COUNT; k++) {
  const kind = R(), kid = kind < 0.14, elder = !kid && kind < 0.28, suit = !kid && !elder && kind < 0.46;
  const p = { ped: true, k, x: 0, z: 0, yaw: 0, v: 0, h: kid ? 1.18 + R() * 0.18 : elder ? 1.5 + R() * 0.1 : 1.58 + R() * 0.24,
    sp: kid ? 1.3 : elder ? 0.85 : 1.15 + R() * 0.35, ph: R() * 6, hitT: 0, kid, waitT: 0 };
  peds.push(p);
  setCol(k, 'head', SKIN[R() * 4 | 0]);
  setCol(k, 'hair', kid ? 0xf3cf2a : elder ? 0xb9b6b0 : HAIR[R() * 4 | 0]);
  const top = suit ? [0x22262e, 0x2e3440, 0x3a3f48][R() * 3 | 0] : TOPS[R() * TOPS.length | 0];
  const bot = suit ? top : elder ? [0x7a6a55, 0x585c63][R() * 2 | 0] : BOTS[R() * BOTS.length | 0];
  const sleeve = suit || elder || R() < 0.6 ? top : SKIN[0];
  setCol(k, 'torso', top); setCol(k, 'armL', sleeve); setCol(k, 'armR', sleeve);
  setCol(k, 'hips', bot); setCol(k, 'legL', bot); setCol(k, 'legR', bot);
  setCol(k, 'bag', kid ? [0xb3202a, 0x1d1d1f, 0x8a5a3a][R() * 3 | 0] : suit ? 0x1c1c1c : 0x7a5a3a);
  p.bag = kid ? 1 : suit ? 2 : R() < 0.3 ? 3 : 0;
  umbTop.setColorAt(k, col.copy(G.C(kid ? 0xf5cd28 : UMB[k % UMB.length])));
}
if (umbTop.instanceColor) umbTop.instanceColor.needsUpdate = true;
for (const k in Mb) if (Mb[k].instanceColor) Mb[k].instanceColor.needsUpdate = true;
// someone waiting at the kerb to cross street e on its crosswalk at end o of junction J (side sd of the street)
G.pedWaitAt = (p, e, sd, J, o) => {
  const atB = o.end === 'b', sx = atB ? e.mlen - 2.6 : 2.6, a = pointOn(e, sd, sx), b = pointOn(e, -sd, sx);
  Object.assign(p, { e, sd, dir: atB ? 1 : -1, s: sx, x: a[0], z: a[1], v: 0, wps: [a, b], wi: 1, cross: { J, o, sig: J.sig, at: 0 }, crossing: false, waitT: 0, dash: false, onRoad: false, hitT: 0, yaw: Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])) });
  p.after = () => startOn(p, e, -sd, atB ? -1 : 1);
};
// a child dashing across the road from (x0,z0) to (x1,z1): the farthest kid is borrowed for it
G.dashKid = (x0, z0, x1, z1) => {
  const P = G.player; let best = null, bd = -1;
  for (const p of peds) { if (!p.kid || p.wps) continue; const d = hyp(p.x - P.x, p.z - P.z); if (d > bd) { bd = d; best = p; } }
  if (!best) return null;
  const p = best; p.x = x0; p.z = z0; p.wps = [[x1, z1]]; p.wi = 0; p.cross = null; p.crossing = true; p.onRoad = true; p.sp0 = p.sp; p.sp = 3.0; p.v = 2.5; p.hitT = 0; p.dash = true;
  p.after = () => { p.sp = p.sp0; p.crossing = false; p.e = null; p.dash = false; };   // a dashing child does not look for cars
  return p;
};
G.spawnPeds = () => { for (const p of peds) if (!spawn(p, true)) {
  p.x = p.z = 1e5; p.e = p.cross = p.wps = null; p.hold=p.crossing=false;
} };

const carsNear = (x, z, r, e) => { for (const c of G.npcs.concat([G.player])) if (hyp(c.x - x, c.z - z) < r && Math.abs(c.v) > 0.6) return true; return false; };
// Would our next couple of steps (direction fx,fz) take us into a vehicle? Each one is a box round its whole
// body (corners and sides too, not just its middle), and a moving one also claims the road it covers in
// the next 1.2 s. body: we would walk into a moving vehicle; moving: we would step into its way;
// here: we are in its way already (then the thing to do is keep going and clear it, not freeze there).
const headOf = c => c === G.player ? [-Math.sin(c.yaw), -Math.cos(c.yaw)] : [c.hx ?? -Math.sin(c.yaw || 0), c.hz ?? -Math.cos(c.yaw || 0)];
function inWay(p, fx, fz) {
  let moving = false, body = false, here = false;
  for (const c of G.nearMovers(p.x, p.z)) {
    if (c.ped) continue;
    const [hx, hz] = headOf(c), v = c.v || 0, go = Math.abs(v) > 0.3 || c.train;
    const hw = (c.W || 1.7) / 2 + 0.45, hl = (c.len || 4) / 2 + 0.45, sweep = go ? Math.abs(v) * 1.2 : 0;
    for (const d of [0, 0.35, 0.8, 1.3]) {
      const qx = p.x + fx * d - c.x, qz = p.z + fz * d - c.z, al = qx * hx + qz * hz;
      if (Math.abs(qx * hz - qz * hx) > hw || al < -hl - (v < 0 ? sweep : 0) || al > hl + (v > 0 ? sweep : 0)) continue;
      if (!go && !(Math.abs(v) > 0.15)) continue;
      if (!d) { here = true; continue; }
      if (Math.abs(al) <= hl) body = true;
      if (go) moving = true;
    }
  }
  return { moving, body, here };
}
G.updatePeds = dt => {
  const P = G.player, t = G.time;
  for (const p of peds) {
    // (the お手本 on the road drives at a quiet hour: only the people a lesson places are about)
    if ((G.quietTown || (G.mode.s?.opts?.chapter && p.k >= 10 + G.mode.s.opts.chapter/2)) && !p.hold && !p.cross && !p.dash) { if (p.e || p.x < 1e4) { p.e = null; p.wps = null; p.x = p.z = 1e5; p.v = 0; } continue; }
    if (!p.e || hyp(p.x - P.x, p.z - P.z) > 320) { if (!spawn(p, false)) continue; }
    let go = true;
    if (p.hitT > 0) { p.hitT -= dt; go = false; }
    let tx, tz;
    if (p.wps) {
      const w = p.wps[p.wi]; tx = w[0]; tz = w[1];
      // waiting at the kerb before stepping onto the crosswalk
      if (p.cross && p.wi === 1 && !p.crossing && go) {
        const c = p.cross;
        if (p.hold) go = false;   // (a scene keeps them at the kerb until its car is near)
        else if (c.sig) go = net.pedState(c.J, c.o, t) === 'go';
        else { p.waitT += dt; go = !carsNear((p.x + tx) / 2, (p.z + tz) / 2, 22) || p.waitT > 15; }
        if (go) p.crossing = true;
      }
    } else {
      const ahead = p.s + p.dir * 1.5, q = pointOn(p.e, p.sd, Math.max(0, Math.min(p.e.mlen, ahead))); tx = q[0]; tz = q[1];
    }
    // wait for a moving vehicle in our way (after a long wait, step out once it is clear of our path),
    // never walk into the body of one that is moving; a car stopped for us is walked past
    p.hurry = false;
    if (go && !p.dash) {
      const dx = tx - p.x, dz = tz - p.z, d = hyp(dx, dz), fx = d > 0.05 ? dx / d : -Math.sin(p.yaw), fz = d > 0.05 ? dz / d : -Math.cos(p.yaw);
      const w = inWay(p, fx, fz);
      if (w.here) { p.blockT = 0; p.hurry = true; }
      else if (w.body) { go = false; p.blockT = 0; }
      else if (w.moving) { p.blockT = (p.blockT || 0) + dt; go = p.blockT > 6; } else p.blockT = 0;
    }
    p.v += ((go ? p.sp * (p.hurry ? 1.5 : 1) : 0) - p.v) * Math.min(1, dt * 5);
    const step = p.v * dt;
    if (p.wps) {
      const dx = tx - p.x, dz = tz - p.z, d = hyp(dx, dz);
      if (d > 0.02) turnTo(p, Math.atan2(-dx, -dz), dt);
      // (waiting at the kerb to cross: a look one way, then the other, before the first step)
      if (p.cross && p.wi === 1 && p.v < 0.1) p.yaw += Math.sin(G.time * 1.3 + p.k) * 0.9 * dt;
      if (step >= d) { p.x = tx; p.z = tz; p.wi++; if (p.cross && p.wi === 2) { p.crossing = false; p.waitT = 0; } if (p.wi >= p.wps.length) { const f = p.after; p.wps = null; p.cross = null; f && f(); } }
      else { p.x += dx / d * step; p.z += dz / d * step; }
      p.onRoad = !!(p.crossing) || p.onRoad;
    } else {
      p.s += p.dir * step;
      const q = pointOn(p.e, p.sd, p.s), dx = q[0] - p.x, dz = q[1] - p.z;
      if (hyp(dx, dz) > 0.01) turnTo(p, Math.atan2(-(tx - p.x), -(tz - p.z)), dt);
      p.x = q[0]; p.z = q[1];
      if (p.s >= p.e.mlen || p.s <= 0) { p.s = Math.max(0, Math.min(p.e.mlen, p.s)); plan(p); }
      p.onRoad = !(p.sd > 0 ? p.e.sw[0] : p.e.sw[1]);
    }
    p.ph += dt * p.v * 5.2 / p.h;
  }
};
const mB = new T.Matrix4(), mL = new T.Matrix4(), mR = new T.Matrix4(), mT = new T.Matrix4(), mS = new T.Matrix4(), out = new T.Matrix4();
const q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), pos = new T.Vector3(), scl = new T.Vector3();
function part(name, k, px, py, pz, sx, sy, sz, rot, len) {
  mL.makeTranslation(px, py, pz);
  if (rot !== undefined) { mR.makeRotationX(rot); mL.multiply(mR); mT.makeTranslation(0, -len / 2, 0); mL.multiply(mT); }
  mS.makeScale(sx, sy, sz); mL.multiply(mS); out.multiplyMatrices(mB, mL); Mb[name].setMatrixAt(k, out);
}
G.drawPeds = () => {
  const wet = !!(G.env && G.env.weather === 'rain');
  umbTop.visible = umbPole.visible = wet;
  for (const p of peds) {
    const k = p.k, s = p.h / 1.7, y = p.onRoad || !p.e ? 0 : 0.15;
    const amp = Math.min(1, p.v / 0.8), sw = Math.sin(p.ph) * 0.5 * amp, bob = Math.abs(Math.cos(p.ph)) * 0.025 * amp;
    const holdUmb = wet && !p.dash;
    mB.compose(pos.set(p.x, y + bob, p.z), q.setFromAxisAngle(up, p.yaw), scl.set(s, s, s));
    part('legL', k, -0.085, 0.86, 0, 0.068, 0.86, 0.068, sw, 0.86);
    part('legR', k, 0.085, 0.86, 0, 0.068, 0.86, 0.068, -sw, 0.86);
    part('hips', k, 0, 0.94, 0, 0.17, 0.18, 0.11);
    part('torso', k, 0, 1.2, 0, 0.2, 0.46, 0.12);
    part('armL', k, -0.235, 1.4, 0, 0.045, 0.6, 0.045, -sw * 0.75, 0.6);
    part('armR', k, 0.235, 1.4, 0, 0.045, 0.6, 0.045, holdUmb ? -0.78 : sw * 0.75, 0.6);
    part('head', k, 0, 1.57, 0, 0.098, 0.115, 0.105);
    part('hair', k, 0, 1.585, 0.008, p.kid ? 0.13 : 0.106, p.kid ? 0.1 : 0.12, p.kid ? 0.13 : 0.112);
    if (p.bag === 1) part('bag', k, 0, 1.22, 0.17, 0.27, 0.32, 0.15);
    else if (p.bag === 2) part('bag', k, 0.3, 0.82, -0.02, 0.07, 0.3, 0.4, sw * 0.4, 0.3);
    else if (p.bag === 3) part('bag', k, -0.26, 1.08, 0.04, 0.08, 0.28, 0.3);
    else part('bag', k, 0, 0, 0, 0, 0, 0);
    if (wet) {
      const us = holdUmb ? 1 : 0;
      mL.makeTranslation(0.14, 1.56, -0.22); mS.makeScale(0.009 * us, 0.72 * us, 0.009 * us); mL.multiply(mS); out.multiplyMatrices(mB, mL); umbPole.setMatrixAt(k, out);
      mL.makeTranslation(0.14, 1.76, -0.22); mS.makeScale(0.56 * us, 0.38 * us, 0.56 * us); mL.multiply(mS); out.multiplyMatrices(mB, mL); umbTop.setMatrixAt(k, out);
    }
    mL.compose(pos.set(p.x, y + 0.018, p.z), q.identity(), scl.set(s, 1, s)); pedShadow.setMatrixAt(k, mL);
  }
  pedShadow.instanceMatrix.needsUpdate = true;
  if (wet) { umbTop.instanceMatrix.needsUpdate = true; umbPole.instanceMatrix.needsUpdate = true; }
  for (const k in Mb) Mb[k].instanceMatrix.needsUpdate = true;
};
}
