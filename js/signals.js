// Traffic signals on real junctions (Japanese horizontal heads on the far side, pedestrian heads at crosswalks),
// and road signs: 止まれ, speed limits, one-way / no entry, crosswalk signs, level-crossing warnings, curve mirrors.
{
const T = THREE, X = G.T, R = G.rand, PI = Math.PI, net = G.net, scene = G.scene;
const place = (g, th, x, y, z) => { g.rotateY(th); g.translate(x, y, z); return G.prep(g); };
const free = (x, z) => { const k = net.locate(x, z).kind; return (k === 'off' || k === 'walk') && !G.hitSolid(x, z, 0.3) && !net.nearDrive(x, z, 1.45); };
const sideOff = (ln) => { const e = ln.e, sw = ln.dir > 0 ? e.sw[0] : e.sw[1]; return e.W / 2 - ln.u + (sw ? Math.min(sw * 0.5, 1.2) : 0.55); };

// ---- sign faces
const T2 = (fn) => G.tex(256, 256, fn, false);
const stopTex = T2((g) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(6, 22); g.lineTo(250, 22); g.lineTo(128, 246); g.closePath(); g.fill(); g.fillStyle = '#c8102e'; g.beginPath(); g.moveTo(26, 34); g.lineTo(230, 34); g.lineTo(128, 222); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.font = `900 54px ${G.JP}`; g.textAlign = 'center'; g.fillText('止まれ', 128, 98); });
const limTex = {}; const limit = v => limTex[v] || (limTex[v] = T2((g) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.strokeStyle = '#d0102c'; g.lineWidth = 26; g.beginPath(); g.arc(128, 128, 108, 0, 7); g.stroke(); g.fillStyle = '#1d3e8f'; g.font = '800 118px "M PLUS 1p",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(v, 128, 136); }));
const onewayTex = G.tex(256, 128, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#1d4fa0'; g.fillRect(6, 6, 244, 116); g.fillStyle = '#fff'; g.fillRect(30, 52, 140, 24); g.beginPath(); g.moveTo(168, 28); g.lineTo(230, 64); g.lineTo(168, 100); g.fill(); g.font = `800 22px ${G.JP}`; g.fillText('一方通行', 40, 110); }, false);
const noEntryTex = T2((g) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.fillStyle = '#d0102c'; g.beginPath(); g.arc(128, 128, 114, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(40, 106, 176, 44); });
const crossTex = T2((g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#1d4fa0'; g.fillRect(8, 8, 240, 240); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(128, 28); g.lineTo(232, 214); g.lineTo(24, 214); g.closePath(); g.fill(); g.fillStyle = '#1d1d1d'; g.beginPath(); g.arc(136, 92, 13, 0, 7); g.fill(); g.lineWidth = 12; g.strokeStyle = '#1d1d1d'; g.lineCap = 'round'; g.beginPath(); g.moveTo(130, 110); g.lineTo(120, 150); g.lineTo(100, 185); g.moveTo(120, 150); g.lineTo(142, 186); g.moveTo(126, 120); g.lineTo(104, 140); g.moveTo(128, 122); g.lineTo(152, 138); g.stroke(); for (let k = 0; k < 5; k++) g.fillRect(52 + k * 32, 196, 20, 12); });
const railTex = T2((g) => { g.fillStyle = '#1b1b1b'; g.save(); g.translate(128, 128); g.rotate(PI / 4); g.fillRect(-88, -88, 176, 176); g.fillStyle = '#ffd21a'; g.fillRect(-80, -80, 160, 160); g.restore(); g.fillStyle = '#1b1b1b'; g.fillRect(82, 108, 92, 40); g.fillRect(96, 84, 24, 26); g.fillRect(140, 90, 16, 20); for (const x of [96, 120, 150]) { g.beginPath(); g.arc(x, 156, 11, 0, 7); g.fill(); } });
const postG = [], backG = [], faces = new Map();
const face = (tex) => { if (!faces.has(tex)) faces.set(tex, []); return faces.get(tex); };
// every sign where it stands and what it is, for the 標識図鑑 (zukan.js)
const KIND = new Map([[stopTex, 'stop'], [onewayTex, 'oneway'], [noEntryTex, 'noentry'], [crossTex, 'xwalk'], [railTex, 'rail']]);
G.signs = []; G.curveMirrors = [];
G.SIGNTEX = { stop: stopTex, oneway: onewayTex, noentry: noEntryTex, xwalk: crossTex, rail: railTex, limit: limit(40) };
function sign(x, z, th, tex, w = 0.8, h = 0.8, y = 2.4, round = true) {
  G.signs.push({ x, z, th, k: KIND.get(tex) || (Object.values(limTex).includes(tex) ? 'limit' : 'other') });
  postG.push(G.prep(new T.CylinderGeometry(0.035, 0.035, y + h / 2, 8).translate(x, (y + h / 2) / 2, z)));
  face(tex).push(place(new T.PlaneGeometry(w, h), th, x, y, z));
  backG.push(place(round ? new T.CircleGeometry(w * 0.47, 18) : new T.PlaneGeometry(w * 0.96, h * 0.96), th + PI, x - Math.sin(th) * 0.012, y, z - Math.cos(th) * 0.012));
  G.solidCircle(x, z, 0.1);
}
// a sign beside the lane (left kerb), s metres along it, facing the driver
function laneSign(ln, s, tex, w, h, round, y) {
  if (s < 2 || s > ln.len - 1) return false;
  const p = G.polyAt(ln.pts, ln.cum, s), [lx, lz] = G.leftOf(p.dx, p.dz), o = sideOff(ln), x = p.x + lx * o, z = p.z + lz * o;
  if (!free(x, z)) return false;
  sign(x, z, G.face(-p.dx, -p.dz) + PI, tex, w, h, y, round); return true;
}
for (const ln of net.lanes) {
  const e = ln.e;
  if (ln.k !== ln.n - 1) continue;    // signs stand by the kerb lane only
  if (ln.ctrl === 'stop') laneSign(ln, ln.stopAt + 0.3, stopTex, 0.9, 0.9, false, 2.1);
  // (only a limit the map records gets a sign: one guessed from the road's class is not put up as if it were real)
  if (ln.len > 70 && (e.rank >= 4 || e.limit !== 30) && e.limitSrc !== 'estimate') laneSign(ln, 14 + R() * 8, limit(e.limit), 0.75, 0.75, true, 2.3);
  if (e.oneway && !e.median && ln.len > 25) laneSign(ln, 5, onewayTex, 0.9, 0.45, false, 2.5);
  for (const m of ln.marks) if (m.f.includes('l') && m.s > 60) laneSign(ln, m.s - 55, railTex, 0.85, 0.85, false, 2.3);
}
// no entry at the far end of one-way streets
for (const e of net.edges) if (e.oneway && !e.median && e.rank <= 4 && e.mlen > 20) {
  const p = G.polyAt(e.mid, e.midCum, e.mlen - 2), [lx, lz] = G.leftOf(p.dx, p.dz), u = -(e.W / 2 + (e.sw[1] ? 0.6 : 0.5));
  const x = p.x + lx * u, z = p.z + lz * u; if (free(x, z)) sign(x, z, G.face(p.dx, p.dz) + PI, noEntryTex, 0.75, 0.75, 2.3, true);
}
// crosswalk signs at unsignalised crossings
const xwalk = (e, s) => { const p = G.polyAt(e.pts, e.cum, s), [lx, lz] = G.leftOf(p.dx, p.dz); for (const sd of [1, -1]) { const sw = sd > 0 ? e.sw[0] : e.sw[1], u = sd * (e.W / 2 + (sw ? 0.5 : 0.45)), x = p.x + lx * u, z = p.z + lz * u; if (free(x, z)) sign(x, z, G.face(sd * p.dx, sd * p.dz), crossTex, 0.7, 0.7, 2.6, false); } };
for (const J of net.juncs) if (!J.sig) for (const o of J.ends) if (o.cross) xwalk(o.e, o.end === 'a' ? o.e.s0 + 2.6 : o.e.s1 - 2.6);
for (const c of net.crossings) if (!c.sig) xwalk(c.e, c.s);
// curve mirrors where a stop street meets another narrow street
const orangeG = [], mirrorG = [];
for (const J of net.juncs) if (!J.sig && J.ends.length >= 3) for (const o of J.ends) {
  if (!o.stop || o.e.rank > 3 || R() < 0.35) continue;
  const h = [-o.dd[0], -o.dd[1]], [lx, lz] = G.leftOf(h[0], h[1]);
  const far = Math.max(...J.ends.filter(w => w !== o).map(w => w.h)) + 1.6;
  for (const sd of [1, -1]) {
    const x = J.x + h[0] * far + lx * sd * (o.h + 1.4), z = J.z + h[1] * far + lz * sd * (o.h + 1.4);
    if (!free(x, z)) continue;
    const th = Math.atan2(-h[0], -h[1]) + PI + sd * 0.45;
    // (about 330 triangles a mirror: they stand at hundreds of corners)
    orangeG.push(G.prep(new T.CylinderGeometry(0.05, 0.05, 3.2, 6).translate(x, 1.6, z)), place(new T.TorusGeometry(0.42, 0.045, 5, 18), th, x, 3.05, z));
    mirrorG.push(place(new T.SphereGeometry(0.42, 16, 4, 0, PI * 2, 0, 0.5).rotateX(PI / 2), th, x, 3.05, z));
    G.solidCircle(x, z, 0.1); G.curveMirrors.push([x, z]); break;
  }
}
const metal = G.std(0x9ca1a5, { metalness: 0.6, roughness: 0.4 });
const tr = m => Object.assign(m, { transparent: true, alphaTest: 0.5 });
// in 150 m tiles drawn as far as the small things are (not each one mesh across the whole map, always drawn)
const near = { tile: 150, kind: 'small' };
G.chunked(postG, metal, { ...near, cast: true });
G.chunked(backG, metal, near);
for (const [tex, list] of faces) G.chunked(list, tr(G.std(0xffffff, { map: tex, roughness: 0.5 })), { ...near, cast: true });
G.chunked(orangeG, G.std(0xe4762b, { roughness: 0.5 }), { ...near, kind: 'prop', cast: true });
G.chunked(mirrorG, G.std(0xdfe6ea, { metalness: 1, roughness: 0.08, envMapIntensity: 1.3 }), { ...near, kind: 'prop' });

// ---- traffic signals: one horizontal head per approach, hung over its lanes from the far-left corner
const groups = new Map(), grp = k => groups.get(k) || (groups.set(k, { lamp: [], glow: [], red: [], blue: [] }), groups.get(k));
const bodyG = [];
// half-tube hood over each lamp, open underneath, pointing at the driver
const visor = new T.CylinderGeometry(0.19, 0.19, 0.24, 14, 1, true, PI / 2, PI).rotateX(PI / 2);
let sigId = 0;
// (hdx,hdz): heading of the drivers this head serves; green sits on their left
function head(J, phase, hx, hz, hdx, hdz, armFrom) {
  if (J.id === undefined) J.id = 'm' + sigId++;
  const th = Math.atan2(-hdx, -hdz), [lx, lz] = G.leftOf(hdx, hdz);
  bodyG.push(place(new T.BoxGeometry(1.34, 0.46, 0.3), th, hx, 5.3, hz));
  for (const [k, c] of [[0.42, 'G'], [0, 'Y'], [-0.42, 'R']]) {
    const x = hx + lx * k - hdx * 0.16, z = hz + lz * k - hdz * 0.16, g = grp(`${J.id}|${phase}|${c}`);
    g.J = J; g.phase = phase; g.c = c;
    g.lamp.push(place(new T.CircleGeometry(0.16, 20), th, x, 5.3, z));
    g.glow.push(place(new T.PlaneGeometry(1.1, 1.1), th, x - hdx * 0.04, 5.3, z - hdz * 0.04));
    bodyG.push(G.prep(visor.clone().rotateY(th).translate(x - hdx * 0.12, 5.3, z - hdz * 0.12)));
  }
  if (armFrom) {
    const [px, pz] = armFrom, L = Math.hypot(hx - px, hz - pz);
    bodyG.push(G.prep(new T.CylinderGeometry(0.13, 0.17, 6.2, 10).translate(px, 3.1, pz)));
    if (L > 0.3) bodyG.push(place(new T.BoxGeometry(0.1, 0.1, L + 0.2), Math.atan2(hx - px, hz - pz), (px + hx) / 2, 5.62, (pz + hz) / 2));
    G.solidCircle(px, pz, 0.22);
  }
}
function pedHead(J, phase, x, z, th) {
  bodyG.push(G.prep(new T.CylinderGeometry(0.07, 0.08, 3.2, 8).translate(x, 1.6, z)));
  bodyG.push(place(new T.BoxGeometry(0.38, 0.74, 0.22), th, x, 2.75, z));
  const g = grp(`${J.id}|p${phase}`); g.J = J; g.ped = phase;
  const nx = Math.sin(th), nz = Math.cos(th);
  g.red.push(place(new T.PlaneGeometry(0.3, 0.3), th, x + nx * 0.115, 2.93, z + nz * 0.115));
  g.blue.push(place(new T.PlaneGeometry(0.3, 0.3), th, x + nx * 0.115, 2.57, z + nz * 0.115));
  G.solidCircle(x, z, 0.12);
}
for (const J of net.juncs) {
  if (!J.sig) continue;
  for (const o of J.ends) {
    if (o.in > 0) {
      const h = [-o.dd[0], -o.dd[1]], [lx, lz] = G.leftOf(h[0], h[1]);
      // far side: the straight-on exit if there is one, else across the junction centre
      const straight = J.ends.filter(w => w !== o).map(w => ({ w, d: w.dd[0] * h[0] + w.dd[1] * h[1] })).sort((a, b) => b.d - a.d)[0];
      let across = 2 * ((J.x - o.c[0]) * h[0] + (J.z - o.c[1]) * h[1]);
      if (straight && straight.d > 0.7) across = (straight.w.c[0] - o.c[0]) * h[0] + (straight.w.c[1] - o.c[1]) * h[1] + 1.5;
      across = Math.max(6, across);
      const cx = o.c[0] + h[0] * across, cz = o.c[1] + h[1] * across;
      // find a pole spot off the carriageway: further out sideways, then further along the far road
      let spot = null;
      for (const ext of [0, 2, 4, 7]) for (const off of [o.h + 1.6, o.h + 2.8, o.h + 4.2]) {
        if (spot) break; const qx = cx + h[0] * ext + lx * off, qz = cz + h[1] * ext + lz * off; if (free(qx, qz)) spot = [qx, qz, ext];
      }
      if (!spot) continue;
      const laneMid = o.h * 0.5;
      head(J, o.phase, cx + h[0] * spot[2] + lx * laneMid, cz + h[1] * spot[2] + lz * laneMid, h[0], h[1], [spot[0], spot[1]]);
    }
    if (o.cross) {
      // pedestrian heads at both kerbs of the crosswalk, each facing the far kerb
      const e = o.e, s = o.end === 'a' ? e.s0 + 2.6 : e.s1 - 2.6, p = G.polyAt(e.pts, e.cum, s), [lx, lz] = G.leftOf(p.dx, p.dz);
      for (const sd of [1, -1]) {
        const sw = sd > 0 ? e.sw[0] : e.sw[1], u = sd * (e.W / 2 + (sw ? 0.6 : 0.5)), x = p.x + lx * u, z = p.z + lz * u;
        if (!free(x, z)) continue;
        pedHead(J, o.phase, x, z, Math.atan2(-lx * sd, -lz * sd));
      }
    }
  }
}
// push-button signals on mid-block crossings
for (const c of net.crossings) if (c.sig) {
  const e = c.e, [lx, lz] = G.leftOf(c.dx, c.dz);
  for (const dir of [1, -1]) {
    if (dir < 0 && e.oneway) continue;
    const hx = c.x + c.dx * dir * 6, hz = c.z + c.dz * dir * 6, side = dir > 0 ? 1 : -1, sw = side > 0 ? e.sw[0] : e.sw[1];
    let px = hx + lx * side * (e.W / 2 + (sw ? 0.7 : 0.6)), pz = hz + lz * side * (e.W / 2 + (sw ? 0.7 : 0.6));
    if (!free(px, pz)) { px += lx * side * 1.5; pz += lz * side * 1.5; if (!free(px, pz)) continue; }
    head(c, 0, hx + lx * side * e.W / 4, hz + lz * side * e.W / 4, c.dx * dir, c.dz * dir, [px, pz]);
  }
  for (const sd of [1, -1]) { const sw = sd > 0 ? e.sw[0] : e.sw[1], u = sd * (e.W / 2 + (sw ? 0.6 : 0.5)), x = c.x + lx * u - c.dx * 2, z = c.z + lz * u - c.dx * 0 - c.dz * 2; if (free(x, z)) pedHead(c, 0, x, z, Math.atan2(-lx * sd, -lz * sd)); }
}
G.chunked(bodyG, G.std(0x62676c, { metalness: 0.5, roughness: 0.5, side: T.DoubleSide }), { ...near, cast: true });   // (as far as their lamps are drawn)
const BRIGHT = { G: 0x22f0c8, Y: 0xffc41f, R: 0xff3b24 }, DIM = { G: 0x17302c, Y: 0x3a311c, R: 0x3a1d1b };
const lit = {}, dim = {}, glowM = {};
for (const c of ['G', 'Y', 'R']) {
  lit[c] = new T.MeshBasicMaterial({ color: G.C(BRIGHT[c]), toneMapped: false });
  dim[c] = G.std(DIM[c], { roughness: 0.3, metalness: 0.2 });
  glowM[c] = new T.MeshBasicMaterial({ map: X.glow, color: G.C(BRIGHT[c]), transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.85 });
}
const pedM = { red: [new T.MeshBasicMaterial({ map: X.pedRed, color: 0x3a3a3a }), new T.MeshBasicMaterial({ map: X.pedRed, toneMapped: false })], blue: [new T.MeshBasicMaterial({ map: X.pedBlue, color: 0x3a3a3a }), new T.MeshBasicMaterial({ map: X.pedBlue, toneMapped: false })] };
G.sigGroups = [];
for (const g of groups.values()) {
  const o = { J: g.J, phase: g.phase, c: g.c, ped: g.ped };
  if (g.c) { o.lamp = G.merged(g.lamp, dim[g.c]); o.glow = G.merged(g.glow, glowM[g.c]); o.glow.visible = false; }
  else { o.red = G.merged(g.red, pedM.red[0]); o.blue = G.merged(g.blue, pedM.blue[0]); }
  G.sigGroups.push(o);
}
G.updateLamps = () => {
  const t = G.time, blink = (t % 0.5) < 0.25;
  for (const o of G.sigGroups) {
    if (o.c) { const on = net.sigState(o.J, o.phase, t) === o.c; o.lamp.material = on ? lit[o.c] : dim[o.c]; o.glow.visible = on; }
    else {
      const s = net.pedState(o.J, { phase: o.ped }, t);
      o.blue.material = pedM.blue[s === 'go' || (s === 'flash' && blink) ? 1 : 0]; o.red.material = pedM.red[s === 'stop' ? 1 : 0];
    }
  }
};
}
