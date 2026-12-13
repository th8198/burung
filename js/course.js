// Driving-school course (教習コース) laid out on the empty middle of the test-centre lot.
// The roads are added to the map data before the road network is built, so lanes, junctions,
// signals, 止まれ and the level crossing work exactly like on public roads. Bays, the parallel-parking
// box, poles, kerbs, the infield and the fence are built later by G.buildCourse().
{
const M = window.MAPS[G.mapKey || 'fuchu'];
const C = { x: -130, z: -430 };   // course centre (world)
const R = { u0: -112, u1: 112, v0: -80, v1: 80 };
G.COURSE = { C, rect: [C.x + R.u0 - 6, C.z + R.v0 - 6, C.x + R.u1 + 6, C.z + R.v1 + 6], feats: {} };
G.inCourse = (x, z, pad = 0) => { const r = G.COURSE.rect; return x > r[0] - pad && x < r[2] + pad && z > r[1] - pad && z < r[3] + pad; };
const W = (u, v) => [C.x + u, C.z + v];
// node index helpers on the shared map arrays
const nodeAt = new Map();
const node = (u, v, flag) => {
  const key = `${Math.round(u * 10)},${Math.round(v * 10)}`;
  if (nodeAt.has(key)) { const k = nodeAt.get(key); if (flag) M.flags[k] = (M.flags[k] || '') + flag; return k; }
  const [x, z] = W(u, v), k = M.P.length / 2; M.P.push(Math.round(x * 10), Math.round(z * 10)); nodeAt.set(key, k);
  if (flag) M.flags[k] = (M.flags[k] || '') + flag; return k;
};
const road = (pts, props) => M.roads.push(Object.assign({ h: 'course', ids: pts.map(p => node(p[0], p[1], p[2])) }, props));
const arc = (cu, cv, r, a0, a1, step = 8) => { const o = [], n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / step)); for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; o.push([cu + r * Math.cos(a), cv + r * Math.sin(a)]); } return o; };

// ---- outer loop: rounded rectangle, two-way, driven anticlockwise so the infield is on your left
const LU = 96, LV = 62, RC = 16;
const loop = [];
const side = (pts) => loop.push(...pts);
// south side heading east (v = LV), east side heading north (u = LU), north side heading west, west side heading south.
// A crosswalk (横断歩道, the course tests' 「横断歩道の通過」) crosses it just before the 中央通り corner
side([[-LU + RC, LV], [-58, LV], [-9, LV, 'c'], [0, LV], [LU - RC, LV]]);
side(arc(LU - RC, LV - RC, RC, 90, 0).slice(1));
side([[LU, 35], [LU, 0], [LU, -LV + RC]]);
side(arc(LU - RC, -LV + RC, RC, 0, -90).slice(1));
side([[52, -LV], [0, -LV], [-58, -LV], [-LU + RC, -LV]]);
side(arc(-LU + RC, -LV + RC, RC, -90, -180).slice(1));
side([[-LU, 0], [-LU, 35], [-LU, LV - RC]]);
side(arc(-LU + RC, LV - RC, RC, 180, 90).slice(1));
road(loop, { w: 7.0, c: 'white', m: 40, n: '外周', rk: 3 });
// inner roads: north-south (level crossing, signalised crossroads) and east-west
road([[0, -LV], [0, -30, 'l'], [0, 0, 's'], [0, 35], [0, LV]], { w: 6.5, c: 'white', m: 30, n: '中央通り', rk: 3 });
road([[-LU, 0], [-80, 0], [0, 0], [35, 0], [LU, 0]], { w: 6.5, c: 'white', m: 30, n: '東西通り', rk: 2 });
road([[-LU, 35], [-50, 35], [0, 35], [40, 35], [LU, 35]], { w: 6.0, c: 'none', m: 20, n: '車庫通り', rk: 2 });
// S字: two 11 m arcs, 3.6 m between the kerbs, one way north
road([[-80, 0], [-80, -8], ...arc(-69, -8, 11, 180, 270, 6).slice(1), ...arc(-69, -30, 11, 90, 0, 6).slice(1), [-58, -LV]], { w: 3.6, o: 1, m: 20, n: 'S字', kind: 's' });
// クランク: two right-angle bends, 3.3 m wide, one way north
road([[35, 0], [35, -20], [52, -20], [52, -LV]], { w: 3.3, o: 1, m: 15, n: 'クランク', kind: 'crank' });
// a short dummy track for the course level crossing (trains run only on the real line)
const lxA = node(-14, -30), lxB = node(0, -30), lxC = node(14, -30);
M.rails.push({ ids: [lxA, lxB, lxC], sv: 'yard', course: true });
// features for lessons and exams (world coordinates)
const F = G.COURSE.feats;
F.start = { x: W(-58, LV)[0], z: W(-58, LV)[1] - 1.5, dx: 1, dz: 0 };
F.garage = { box: [W(-51.8, 25.5), W(-48.2, 32.0)], entry: W(-50, 32), road: 35 };
F.park = { box: [W(36, 29.6), W(44.5, 32.0)], road: 35 };
F.s = { a: W(-80, -2), b: W(-58, -LV + 3) };
F.crank = { a: W(35, -2), b: W(52, -LV + 3) };
F.lx = W(0, -30);
F.sig = W(0, 0);
F.LV = LV; F.LU = LU;
F.W = W;

// ---- 3D extras, after the world exists
G.buildCourse = () => {
  const T = THREE, X = G.T, net = G.net, scene = G.scene;
  const [x0, z0, x1, z1] = G.COURSE.rect;
  // infield lawn and a light concrete apron, drawn as ground layers under the roads
  const lawn = new T.Mesh(G.flat(x1 - x0 - 4, z1 - z0 - 4), G.std(0xc9d9b0, { map: X.grass, roughness: 0.95, depthWrite: false }));
  lawn.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 ? (z1 - z0) : (x1 - x0)) / 3; });
  lawn.position.set((x0 + x1) / 2, -0.012, (z0 + z1) / 2); lawn.renderOrder = -3; lawn.receiveShadow = true; scene.add(lawn);
  // pads: the garage bay and the parallel-parking box count as drivable surface
  const pads = G.COURSE.pads = [];
  const padMat = G.std(0xffffff, { map: X.asphalt, bumpMap: X.asphalt.bump, bumpScale: 0.016, roughnessMap: X.asphalt.rough, roughness: 0.9 }), lineM = G.std(0xe8e7e1, { roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
  const kerbM = G.std(0xd9d6ce, { map: X.concrete, roughness: 0.8 }), poleM = G.std(0xf2f2ee, { roughness: 0.4 }), stripeM = G.std(0xd23a2a, { roughness: 0.5 });
  const addPad = (b, name) => {
    const [[ax, az], [bx, bz]] = b, w = bx - ax, d = bz - az;
    const m = new T.Mesh(G.flat(w, d), padMat); m.position.set((ax + bx) / 2, 0.001, (az + bz) / 2); m.receiveShadow = true; m.renderOrder = -1;
    m.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 ? d : w) / 6; }); scene.add(m);
    const poly = [[ax, az], [bx, az], [bx, bz], [ax, bz]], pad = { poly, box: [ax, az, bx, bz], name };
    net.put(ax - 1, az - 1, bx + 1, bz + 1, { J: pad }); pads.push(pad);
    // white outline
    for (const [p, q] of [[[ax, az], [bx, az]], [[bx, az], [bx, bz]], [[bx, bz], [ax, bz]], [[ax, bz], [ax, az]]]) {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), g = new T.Mesh(G.flat(0.12, L), lineM);
      g.position.set((p[0] + q[0]) / 2, 0.012, (p[1] + q[1]) / 2); g.rotation.y = Math.atan2(q[0] - p[0], q[1] - p[1]); g.renderOrder = 1; scene.add(g);
    }
    return pad;
  };
  const kerb = (p, q) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), g = new T.Mesh(new T.BoxGeometry(0.3, 0.15, L), kerbM); g.position.set((p[0] + q[0]) / 2, 0.075, (p[1] + q[1]) / 2); g.rotation.y = Math.atan2(q[0] - p[0], q[1] - p[1]); g.castShadow = g.receiveShadow = true; scene.add(g); };
  const pole = (x, z) => {
    const g = new T.Group(); g.position.set(x, 0, z); scene.add(g);
    const p = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 1.2, 10), poleM); p.position.y = 0.6; p.castShadow = true; g.add(p);
    for (let k = 0; k < 3; k++) { const s = new T.Mesh(new T.CylinderGeometry(0.052, 0.052, 0.12, 10), stripeM); s.position.y = 0.25 + k * 0.35; g.add(s); }
    G.solidCircle(x, z, 0.06); (G.COURSE.poles = G.COURSE.poles || []).push({ x, z });
  };
  const gb = F.garage.box, gpad = addPad(gb, 'garage');
  kerb([gb[0][0] - 0.15, gb[0][1]], [gb[0][0] - 0.15, gb[1][1]]); kerb([gb[1][0] + 0.15, gb[0][1]], [gb[1][0] + 0.15, gb[1][1]]); kerb([gb[0][0], gb[0][1] - 0.15], [gb[1][0], gb[0][1] - 0.15]);
  pole(gb[0][0] - 0.3, gb[1][1] - 0.2); pole(gb[1][0] + 0.3, gb[1][1] - 0.2);
  const pb = F.park.box, ppad = addPad(pb, 'park');
  pole(pb[0][0], pb[1][1] - 0.15); pole(pb[0][0], pb[0][1]); pole(pb[1][0], pb[1][1] - 0.15); pole(pb[1][0], pb[0][1]);
  kerb([pb[0][0], pb[0][1] - 0.15], [pb[1][0], pb[0][1] - 0.15]);
  F.garage.pad = gpad; F.park.pad = ppad;
  // kerbs along every course road and round the junction corners, open where the bays meet the road
  const kerbGeos = [];
  const kseg = (p, q) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.05) return; const g = new T.BoxGeometry(0.3, 0.15, L + 0.03).toNonIndexed(); g.rotateY(Math.atan2(q[0] - p[0], q[1] - p[1])); g.translate((p[0] + q[0]) / 2, 0.075, (p[1] + q[1]) / 2); kerbGeos.push(G.prep(g)); };
  const nearPad = (x, z) => pads.some(p => x > p.box[0] - 0.7 && x < p.box[2] + 0.7 && z > p.box[1] - 0.7 && z < p.box[3] + 0.7);
  for (const e of net.edges) if (e.course) for (const sd of [1, -1]) {
    const line = G.polyOffset(e.mid, sd * (e.W / 2 + 0.15)), cum = G.polyLen(line), L = cum[cum.length - 1];
    for (let s = 0; s < L - 0.02; s += 1.2) { const a = G.polyAt(line, cum, s), b = G.polyAt(line, cum, Math.min(L, s + 1.2)); if (!nearPad((a.x + b.x) / 2, (a.z + b.z) / 2)) kseg([a.x, a.z], [b.x, b.z]); }
  }
  for (const J of net.juncs) if (J.corners && J.ends.every(o => o.e.course)) for (const c of J.corners) {
    const pts = c.curve.map((p, i, a) => { const q0 = a[Math.max(0, i - 1)], q1 = a[Math.min(a.length - 1, i + 1)]; let nx = -(q1[1] - q0[1]), nz = q1[0] - q0[0]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (nx * (p[0] - J.x) + nz * (p[1] - J.z) < 0) { nx = -nx; nz = -nz; } return [p[0] + nx * 0.15, p[1] + nz * 0.15]; });
    if (c.gap > Math.PI * 0.97) continue;
    for (let i = 1; i < pts.length; i++) kseg(pts[i - 1], pts[i]);
  }
  G.merged(kerbGeos, Object.assign(kerbM.clone(), { vertexColors: true }), { cast: true });
  // start box (発着点) painted beside the south straight
  { const s = F.start, g = new T.Mesh(G.flat(2.4, 6.0), new T.MeshBasicMaterial({ color: 0xffd400, transparent: true, opacity: 0.35, depthWrite: false })); g.position.set(s.x + 1.5, 0.02, s.z); g.rotation.y = Math.PI / 2; g.renderOrder = 2; scene.add(g); }
  // a fence round the course, with a sign at the start
  const fenceTex = G.tex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.strokeStyle = '#3d5b45'; g.lineWidth = 3; for (let k = -64; k < 128; k += 12) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 64, 64); g.stroke(); g.beginPath(); g.moveTo(k, 64); g.lineTo(k + 64, 0); g.stroke(); } g.fillStyle = '#3d5b45'; g.fillRect(0, 0, 64, 4); });
  const fm = G.std(0xffffff, { map: fenceTex, transparent: true, alphaTest: 0.4, side: T.DoubleSide });
  for (const [p, q] of [[[x0, z0], [x1, z0]], [[x1, z0], [x1, z1]], [[x1, z1], [x0, z1]], [[x0, z1], [x0, z0]]]) {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), g = new T.Mesh(new T.PlaneGeometry(L, 1.8), fm);
    g.geometry.attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 0) a[i] = v * L / 1.8; });
    g.position.set((p[0] + q[0]) / 2, 0.9, (p[1] + q[1]) / 2); g.rotation.y = -Math.atan2(q[1] - p[1], q[0] - p[0]); scene.add(g);
    G.solidSeg(p, q, 0.05);
  }
  const sign = G.tex(768, 176, (g, w, h) => { g.fillStyle = '#1d5fa8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#fff'; g.font = `800 54px ${G.JP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('技能試験コース  発着点', w / 2, h / 2 + 3, w - 56); }, false);
  const sg = new T.Mesh(new T.PlaneGeometry(3.6, 0.9), G.std(0xffffff, { map: sign, roughness: 0.4 })); const s = F.start; sg.position.set(s.x, 2.6, s.z + 5.5); sg.rotation.y = Math.PI; scene.add(sg);
  for (const k of [-1.55, 1.55]) { const p = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 2.6, 8), G.std(0x9ca1a5, { metalness: 0.6, roughness: 0.4 })); p.position.set(s.x + k, 1.3, s.z + 5.55); scene.add(p); }
  // course level-crossing visual posts (踏切警標) & start observation canopy so the course feels like a real Japanese 試験場
  {
    const xTex = G.tex(128, 128, (g) => { g.translate(64, 64); for (const r of [Math.PI / 4, -Math.PI / 4]) { g.save(); g.rotate(r); g.fillStyle = '#f2c230'; g.fillRect(-60, -12, 120, 24); g.fillStyle = '#1b1b1b'; for (let k = -60; k < 60; k += 24) g.fillRect(k, -12, 12, 24); g.restore(); } }, false);
    const xM = G.std(0xffffff, { map: xTex, transparent: true, alphaTest: 0.5, side: T.DoubleSide }), yPostM = G.std(0xf0c228, { roughness: 0.45 });
    const [lxX, lxZ] = F.lx;
    const pan = new T.Mesh(G.flat(6.5, 3.8), G.std(0x3d3f42, { roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -2 })); pan.position.set(lxX, 0.015, lxZ); pan.renderOrder = 1; scene.add(pan);
    for (const dir of [-1, 1]) {
      const px = lxX + dir * 4.1, pz = lxZ - dir * 3.8;
      const pst = new T.Mesh(new T.CylinderGeometry(0.075, 0.085, 3.3, 10), yPostM); pst.position.set(px, 1.65, pz); pst.castShadow = true; scene.add(pst);
      const xb = new T.Mesh(new T.PlaneGeometry(0.95, 0.95), xM); xb.position.set(px, 3.1, pz); scene.add(xb);
    }
    // instructor control tower & waiting shelter safely outside the south course fence
    const twX = s.x + 16, twZ = z1 + 9;
    const twM = G.std(0xeae6dc, { map: X.office, bumpMap: X.office.bump, bumpScale: 0.014, roughnessMap: X.office.rough, roughness: 1.0, envMapIntensity: 1.25 });
    const tw = new T.Mesh(G.box(26, 11.4, 12, 0, 0, 0, 8, 3.8), twM); tw.position.set(twX, 5.7, twZ); tw.castShadow = tw.receiveShadow = true; scene.add(tw);
    const rf = new T.Mesh(new T.BoxGeometry(26.8, 0.45, 12.8), kerbM); rf.position.set(twX, 11.55, twZ); scene.add(rf);
  }
};
}
