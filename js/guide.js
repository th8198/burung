// Predicted path lines (予想進路線): where the car will go at the present wheel angle, traced with the same
// motion as the physics (the body turns about a centre in line with the rear axle). Going forward: the two
// front corners, and in orange the inner rear wheel, which cuts inside the corner (内輪差). Reversing: the two
// rear corners, and in orange the outer front corner as the nose swings out. Practice only, never in the
// exams; in the back monitor (バックモニター) they move with the wheel as in a real car.
// The lines are drawn on layer 3, which only the main camera sees (the mirrors show none), and on layer 1,
// which only the back camera sees.
{
const T = THREE, P = G.player, SET = G.settings;
const SEG = 48, LINE_V = SEG * 6, FILL_V = SEG * 6;
const group = new T.Group(); group.name = 'guide'; G.scene.add(group);
const part = (n, color, opacity, order) => {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setDrawRange(0, 0);
  const m = new T.MeshBasicMaterial({ color: G.C(color), transparent: true, opacity, depthWrite: false, toneMapped: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.layers.set(3); group.add(o); return o;
};
const fill = part(FILL_V, 0x55c8ff, 0.13, 5), sides = part(LINE_V * 2 + 12, 0x55c8ff, 0.92, 6), warn = part(LINE_V, 0xff8a2a, 0.95, 7);
const COL = { fwd: [0x55c8ff, 0.13], rev: [0xffd21a, 0.14] };
const Y = 0.045, HW = 0.035;

// the body points' paths in the car's own frame (x right, -z ahead), for a travel of the rear axle
function trace(dir, k, dist, pts) {
  if (Math.abs(k) > 1e-6) dist = Math.min(dist, 1.6 / Math.abs(k));   // no further than about 90 degrees of turn
  const n = SEG, ds = dir * dist / n, dr = P.dr, out = pts.map(() => []);
  let x = 0, z = 0, yaw = 0;
  for (let i = 0; i <= n; i++) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    pts.forEach(([lx, lz], j) => out[j].push([x + lx * c + lz * s, z - lx * s + lz * c]));
    if (i === n) break;
    const ym = yaw + k * ds / 2, ny = yaw + k * ds;
    x += Math.sin(yaw) * dr - Math.sin(ym) * ds - Math.sin(ny) * dr;
    z += Math.cos(yaw) * dr - Math.cos(ym) * ds - Math.cos(ny) * dr;
    yaw = ny;
  }
  return out;
}
// a flat ribbon along a path
function ribbon(a, path, at) {
  for (let i = 0; i < path.length - 1; i++) {
    const [x0, z0] = path[i], [x1, z1] = path[i + 1], l = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / l * HW, nz = (x1 - x0) / l * HW;
    for (const [x, z] of [[x0 - nx, z0 - nz], [x0 + nx, z0 + nz], [x1 + nx, z1 + nz], [x0 - nx, z0 - nz], [x1 + nx, z1 + nz], [x1 - nx, z1 - nz]]) { a[at++] = x; a[at++] = Y; a[at++] = z; }
  }
  return at;
}
// a bar across the corridor's far end
function bar(a, p, q, at) {
  const [x0, z0] = p, [x1, z1] = q, l = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / l * HW, nz = (x1 - x0) / l * HW;
  for (const [x, z] of [[x0 - nx, z0 - nz], [x0 + nx, z0 + nz], [x1 + nx, z1 + nz], [x0 - nx, z0 - nz], [x1 + nx, z1 + nz], [x1 - nx, z1 - nz]]) { a[at++] = x; a[at++] = Y; a[at++] = z; }
  return at;
}
let key = '', shown = false;
function build(dir, delta, vabs) {
  const hw = P.W / 2, hl = P.len / 2;
  // yaw per metre from the wheel angle, capped by grip as in the physics at the present speed
  let k = Math.tan(delta) / P.wb;
  const v = Math.max(vabs, 0.3), cap = 7.5 * (G.env.grip || 1) / (Math.max(1, v) * v);
  k = Math.max(-cap, Math.min(cap, k));
  const turning = Math.abs(delta) > 0.05, inner = delta > 0 ? -1 : 1;   // left = -x
  let edges, extra;
  if (dir > 0) {
    const [l, r, w] = trace(1, k, 16, [[-hw, -hl], [hw, -hl], [inner * (hw - 0.08), P.dr]]);
    edges = [l, r]; extra = turning ? w : null;
  } else {
    const [l, r, w] = trace(-1, k, 6, [[-hw, hl], [hw, hl], [-inner * hw, -hl]]);
    edges = [l, r]; extra = turning ? w : null;
  }
  // the corridor between the two edges
  const fa = fill.geometry.attributes.position.array; let at = 0;
  const [A, B] = edges;
  for (let i = 0; i < A.length - 1; i++) for (const [x, z] of [A[i], B[i], B[i + 1], A[i], B[i + 1], A[i + 1]]) { fa[at++] = x; fa[at++] = Y; fa[at++] = z; }
  fill.geometry.setDrawRange(0, at / 3); fill.geometry.attributes.position.needsUpdate = true;
  const sa = sides.geometry.attributes.position.array; at = ribbon(sa, A, 0); at = ribbon(sa, B, at); at = bar(sa, A[A.length - 1], B[B.length - 1], at);
  sides.geometry.setDrawRange(0, at / 3); sides.geometry.attributes.position.needsUpdate = true;
  const wa = warn.geometry.attributes.position.array; at = extra ? ribbon(wa, extra, 0) : 0;
  warn.geometry.setDrawRange(0, at / 3); warn.geometry.attributes.position.needsUpdate = true;
  const c = dir > 0 ? COL.fwd : COL.rev;
  fill.material.color.copy(G.C(c[0])); fill.material.opacity = c[1]; sides.material.color.copy(G.C(c[0]));
}
// called every frame; mon: the back monitor is showing
G.guideUpdate = (mon) => {
  const m = G.mode.s, set = SET.guide || 'auto';
  const dir = P.gear === 'D' ? 1 : P.gear === 'R' ? -1 : 0, kmh = Math.abs(P.v) * 3.6;
  const slow = kmh < (shown ? 22 : 18);
  const where = m && m.st ? m.st.where : '', kind = m && m.st ? m.st.kind : '';
  const wants = set === 'on' || (set === 'auto' && (G.inLotStage() || where === 'course' || kind === 'scene'));
  // (the S字 and the crank fade the lines out over the tries: the corners and the inner rear wheel first, then the
  // corners' tracks alone, then nothing, so the feel for the car's corners is the driver's own; m.guideLevel 2/1/0)
  const lvl = m && m.guideLevel;
  const main = !!m && !m.exam && set !== 'off' && dir !== 0 && slow && wants && lvl !== 0;
  const back = !!mon && set !== 'off' && dir < 0;
  shown = main;
  const mask = (main ? 1 << 3 : 0) | (back ? 1 << 1 : 0);
  group.visible = mask !== 0;
  if (!mask) return;
  // the orange line beside the car would only confuse the back monitor, so it stays in the main view
  fill.layers.mask = sides.layers.mask = mask; warn.layers.mask = dir < 0 ? mask & (1 << 3) : mask; warn.visible = warn.layers.mask !== 0 && lvl !== 1;
  fill.visible = !(lvl >= 1);
  group.position.set(P.x, 0, P.z); group.rotation.y = P.yaw;
  const delta = P.steer * P.maxSteer, vb = Math.min(7, Math.round(Math.abs(P.v)));
  const k2 = `${dir}|${Math.round(delta * 300)}|${P.id}|${vb}|${G.env.grip}`;
  if (k2 !== key) { key = k2; build(dir, delta, vb); }
};
G.guideReset = () => { key = ''; };
}
