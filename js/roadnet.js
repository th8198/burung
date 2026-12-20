// Road network from OpenStreetMap data: edges, clustered junctions with curb-corner polygons,
// lanes (left-hand traffic), turn connectors, signals with two phases, stop signs, crosswalks,
// level crossings, and fast spatial queries. Pure data, no three.js, so tools can reuse it.
(function () {
const G = (typeof window !== 'undefined' ? window : globalThis).G || ((typeof window !== 'undefined' ? window : globalThis).G = {});
const hyp = Math.hypot, PI = Math.PI;
const RANK = { trunk: 7, primary: 6, secondary: 5, tertiary: 4, unclassified: 3, residential: 2, living_street: 1, service: 0 };
// left of a heading (dx,dz) on the x/z ground plane, with z pointing south
const leftOf = (dx, dz) => [dz, -dx];
G.leftOf = leftOf;

function polyLen(pts) { const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return c; }
// point, tangent and index at arc length s
function at(pts, cum, s) {
  const L = cum[cum.length - 1]; s = Math.max(0, Math.min(L, s));
  let i = 1; while (i < cum.length - 1 && cum[i] < s) i++;
  const a = pts[i - 1], b = pts[i], seg = cum[i] - cum[i - 1] || 1e-9, f = (s - cum[i - 1]) / seg;
  return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, dx: (b[0] - a[0]) / seg, dz: (b[1] - a[1]) / seg, i };
}
// sub-polyline between arc lengths s0 and s1
function cut(pts, cum, s0, s1) {
  const p0 = at(pts, cum, s0), p1 = at(pts, cum, s1), out = [[p0.x, p0.z]];
  for (let i = 1; i < pts.length - 1; i++) if (cum[i] > s0 + 0.05 && cum[i] < s1 - 0.05) out.push(pts[i]);
  out.push([p1.x, p1.z]); return out;
}
// offset a polyline sideways (+ = left of travel) with mitred joints
function offset(pts, u) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[Math.min(n - 1, i + 1)];
    let d1x = b[0] - a[0], d1z = b[1] - a[1], d2x = c[0] - b[0], d2z = c[1] - b[1];
    const l1 = hyp(d1x, d1z), l2 = hyp(d2x, d2z);
    if (l2 >= 1e-6) { d2x /= l2; d2z /= l2; }
    if (l1 < 1e-6) { d1x = d2x; d1z = d2z; } else { d1x /= l1; d1z /= l1; }
    if (l2 < 1e-6) { d2x = d1x; d2z = d1z; }
    let mx = d1x + d2x, mz = d1z + d2z; const ml = hyp(mx, mz) || 1; mx /= ml; mz /= ml;
    const [lx, lz] = leftOf(mx, mz), cosh = Math.max(0.35, lx * leftOf(d1x, d1z)[0] + lz * leftOf(d1x, d1z)[1]);
    out.push([b[0] + lx * u / cosh, b[1] + lz * u / cosh]);
  }
  return out;
}
const bez3 = (p0, p1, p2, p3, n) => { const o = []; for (let k = 0; k <= n; k++) { const t = k / n, w = 1 - t; o.push([w * w * w * p0[0] + 3 * w * w * t * p1[0] + 3 * w * t * t * p2[0] + t * t * t * p3[0], w * w * w * p0[1] + 3 * w * w * t * p1[1] + 3 * w * t * t * p2[1] + t * t * t * p3[1]]); } return o; };
const bez2 = (p0, p1, p2, n) => { const o = []; for (let k = 0; k <= n; k++) { const t = k / n, w = 1 - t; o.push([w * w * p0[0] + 2 * w * t * p1[0] + t * t * p2[0], w * w * p0[1] + 2 * w * t * p1[1] + t * t * p2[1]]); } return o; };
// intersection of rays p+t*d and q+u*e (t,u may be negative)
function lineX(p, d, q, e) { const den = d[0] * e[1] - d[1] * e[0]; if (Math.abs(den) < 1e-6) return null; const t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / den, u = ((q[0] - p[0]) * d[1] - (q[1] - p[1]) * d[0]) / den; return { t, u, x: p[0] + d[0] * t, z: p[1] + d[1] * t }; }
function inPoly(poly, x, z) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
G.inPoly = inPoly; G.polyAt = at; G.polyLen = polyLen; G.polyCut = cut; G.polyOffset = offset; G.bez3 = bez3; G.bez2 = bez2;

// ---- lane layout per OSM class (Japanese defaults when tags are missing)
function layout(r) {
  // driving-school course roads come with their own width, kerbs and rules
  if (r.h === 'course') {
    const ow = r.o ? 1 : 0, W = r.w;
    return { cls: 'course', rank: r.rk ?? 2, link: false, ow, nF: 1, nB: ow ? 0 : 1, lw: ow ? W - 0.5 : (W - 0.5) / 2, W, center: r.c || (ow ? 'none' : 'white'),
      sw: r.curb ? [r.curb, r.curb] : [0, 0], limit: r.m || 30, median: false, course: true, kind: r.kind || '' };
  }
  const h = r.h.replace('_link', ''), link = r.h.endsWith('_link'), rank = RANK[h] ?? 0;
  let ow = r.o || (link ? 1 : 0);
  let lanes = r.l, nF, nB, lw, center = 'none', sw = [0, 0];
  const lwBy = { trunk: 3.25, primary: 3.25, secondary: 3.0, tertiary: 3.0, unclassified: 2.75, residential: 2.5, living_street: 2.2, service: 2.2 };
  lw = lwBy[h] || 2.5;
  if (ow) { nF = Math.max(1, Math.round(lanes || (rank >= 6 && !link ? 2 : 1))); nB = 0; if (nF === 1 && rank <= 2) lw = 3.2; }
  else {
    if (r.lf || r.lb) { nF = r.lf || 1; nB = r.lb || 1; }
    else if (lanes && lanes >= 2) { nF = Math.ceil(lanes / 2); nB = Math.floor(lanes / 2); }
    else { nF = 1; nB = 1; }
    center = (lanes >= 2 || rank >= 4) ? (rank >= 5 ? 'yellow' : 'white') : 'none';
  }
  let W = (nF + nB) * lw + (ow ? 0.8 : center === 'none' ? 0 : 0.6);
  if (r.w && r.w > 2.5 && r.w < 30) { const k = Math.min(1.3, Math.max(0.75, r.w / W)); W = r.w; lw *= k; }
  if (center === 'white' && W < 5.8) center = 'whiteSolid';
  // sidewalks: tagged ones first, then by class; dual carriageways get one on the outer (left) side only
  const tag = r.sw;
  const swW = rank >= 5 ? 3.0 : 2.2;
  if (tag === 'both') sw = [swW, swW]; else if (tag === 'left') sw = [swW, 0]; else if (tag === 'right') sw = [0, swW];
  else if (tag === 'no' || tag === 'none' || tag === 'separate') sw = [0, 0];
  else if (ow && rank >= 5 && !link) sw = [swW, 0];
  else if (rank >= 4 && !link) sw = [swW, swW];
  // the speed limit and where it comes from. signed: OpenStreetMap has its sign (maxspeed). legal: no sign mapped on
  // a two-way street without a centre line or lanes, where the law's own limit applies, 30 km/h since 1 Sep 2026
  // (生活道路の法定速度; a sign, when there is one, still decides). estimate: a guess from the road's class, unknown
  // in the map, shown as a recommended speed only and not judged in the exams (except over the general road's 60)
  const limitSrc = r.m ? 'signed' : center === 'none' && !ow ? 'legal' : 'estimate';
  const limit = r.m || (limitSrc === 'legal' ? 30 : rank >= 6 ? 50 : rank >= 4 ? 40 : 30);
  // which side carries the 路側帯 edge line (no curb): both sides of roads without sidewalks
  return { cls: h, rank, link, ow, nF, nB, lw, W, center, sw, limit, limitSrc, median: ow && rank >= 5 && !link };
}

G.buildNet = function (M) {
  const P = M.P, F = M.flags || {};
  const pt = k => [P[2 * k] / 10, P[2 * k + 1] / 10];
  const net = { M, verts: new Map(), edges: [], juncs: [], lanes: [], conns: [], crossings: [], levelX: [], signals: [] };
  // ---- 1. split ways into edges at shared nodes
  const ref = new Map();
  for (const r of M.roads) r.ids.forEach((k, i) => ref.set(k, (ref.get(k) || 0) + (i === 0 || i === r.ids.length - 1 ? 2 : 1)));
  const isV = k => (ref.get(k) || 0) >= 2 || (F[k] || '').includes('e');
  const vert = k => { let v = net.verts.get(k); if (!v) { const p = pt(k); v = { k, x: p[0], z: p[1], f: F[k] || '', ends: [] }; net.verts.set(k, v); } return v; };
  let raw = [];
  for (const r of M.roads) {
    const L = layout(r), tdir = L.ow ? (r.o === -1 ? -1 : 1) : 0;   // travel direction relative to ids order
    let run = [r.ids[0]];
    for (let i = 1; i < r.ids.length; i++) {
      run.push(r.ids[i]);
      if (isV(r.ids[i]) || i === r.ids.length - 1) { if (run.length >= 2 && run[0] !== run[run.length - 1]) raw.push({ r, L, ids: run, tdir }); run = [r.ids[i]]; }
    }
  }
  // ---- 2. merge chains through degree-2 vertices when the road carries on unchanged
  const same = (a, b) => a.L.cls === b.L.cls && a.L.nF + a.L.nB === b.L.nF + b.L.nB && Math.abs(a.L.W - b.L.W) < 0.3 && !!a.L.ow === !!b.L.ow && (a.r.n || '') === (b.r.n || '');
  let merged = true;
  while (merged) {
    merged = false;
    const byEnd = new Map(); raw.forEach((e, i) => { for (const k of [e.ids[0], e.ids[e.ids.length - 1]]) { if (!byEnd.has(k)) byEnd.set(k, []); byEnd.get(k).push(i); } });
    for (const [k, list] of byEnd) {
      if (list.length !== 2 || (F[k] || '').includes('e') || ref.get(k) > 4) continue;
      const [i, j] = list; if (i === j) continue;
      const a = raw[i], b = raw[j]; if (!a || !b || !same(a, b)) continue;
      if (a.ids[0] !== k && a.ids[a.ids.length - 1] !== k) continue;
      if (b.ids[0] !== k && b.ids[b.ids.length - 1] !== k) continue;
      // orient so a ends at k and b starts at k; one-way travel must agree
      let ai = a.ids, bi = b.ids, ta = a.tdir, tb = b.tdir;
      if (ai[ai.length - 1] !== k) { ai = ai.slice().reverse(); ta = -ta; }
      if (bi[0] !== k) { bi = bi.slice().reverse(); tb = -tb; }
      if (ta !== tb) continue;
      const ne = { r: a.r, L: a.L, ids: ai.concat(bi.slice(1)), tdir: ta };
      if (ne.ids[0] === ne.ids[ne.ids.length - 1]) continue;
      raw[i] = ne; raw[j] = null; merged = true;
    }
    raw = raw.filter(Boolean);
  }
  // ---- 3. edges with geometry, one-way direction normalised to a->b
  for (const e0 of raw) {
    let ids = e0.ids;
    if (e0.tdir === -1) ids = ids.slice().reverse();
    const pts = ids.map(pt), cum = polyLen(pts); if (cum[cum.length - 1] < 0.5) continue;
    const L = Object.assign({}, e0.L);
    const e = { id: net.edges.length, a: vert(ids[0]), b: vert(ids[ids.length - 1]), ids, pts, cum, len: cum[cum.length - 1], name: e0.r.n || '', ...L, oneway: L.ow ? 1 : 0, bridge: !!e0.r.br, wTagged: !!(e0.r.w > 2.5 && e0.r.w < 30), marks: [] };
    if (!e.oneway) { /* two-way */ } else { e.nB = 0; }
    // features along the edge: crossings, level crossings, stop and signal nodes
    for (let i = 1; i < ids.length - 1; i++) { const f = F[ids[i]]; if (f) e.marks.push({ s: cum[i], f }); }
    net.edges.push(e); e.a.ends.push({ e, end: 'a' }); e.b.ends.push({ e, end: 'b' });
  }
  // prune short dead-end service stubs (parking entrances) a few times
  for (let pass = 0; pass < 3; pass++) {
    const drop = new Set();
    for (const e of net.edges) if (e.cls === 'service' && e.len < 45 && ((e.a.ends.length === 1 && !e.a.f.includes('e')) || (e.b.ends.length === 1 && !e.b.f.includes('e')))) drop.add(e);
    if (!drop.size) break;
    net.edges = net.edges.filter(e => !drop.has(e));
    for (const v of net.verts.values()) v.ends = v.ends.filter(o => !drop.has(o.e));
  }
  net.edges.forEach((e, i) => e.id = i);
  // ---- 3b. how wide the minor streets are. OpenStreetMap seldom says (untagged, every one would be the same
  // 5.0 m), so an untagged residential, unclassified, living or service street takes its width from the buildings
  // beside it: every 5 m, the gap between the buildings on both sides, or twice the distance to those on one side,
  // less 1.25 m a side for walls and front yards; the street gets the 30th percentile (its narrower stretches),
  // kept between 4 and 6 m (one-way streets 3 to 5 m). Streets with fewer than three such samples keep the
  // default, as do tagged widths and the course.
  {
    const CB = 20, cells = new Map(), key = (i, j) => i * 92821 + j;
    for (const b of M.blds || []) {
      const pts = []; for (let i = 3; i + 1 < b.length; i += 2) pts.push([b[i] / 10, b[i + 1] / 10]);
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], c = pts[(i + 1) % pts.length];
        for (let x = Math.floor(Math.min(a[0], c[0]) / CB); x <= Math.floor(Math.max(a[0], c[0]) / CB); x++) for (let z = Math.floor(Math.min(a[1], c[1]) / CB); z <= Math.floor(Math.max(a[1], c[1]) / CB); z++) { const k = key(x, z); if (!cells.has(k)) cells.set(k, []); cells.get(k).push([a, c]); }
      }
    }
    // the distance along a ray to the nearest building wall (or max)
    const ray = (x, z, dx, dz, max) => {
      let best = max; const seen = new Set();
      for (let i = Math.floor(Math.min(x, x + dx * max) / CB); i <= Math.floor(Math.max(x, x + dx * max) / CB); i++) for (let j = Math.floor(Math.min(z, z + dz * max) / CB); j <= Math.floor(Math.max(z, z + dz * max) / CB); j++) {
        for (const sg of cells.get(key(i, j)) || []) {
          if (seen.has(sg)) continue; seen.add(sg);
          const [a, c] = sg, ex = c[0] - a[0], ez = c[1] - a[1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
          const t = ((a[0] - x) * ez - (a[1] - z) * ex) / den, u = ((a[0] - x) * dz - (a[1] - z) * dx) / den;
          if (t > 0 && t < best && u >= 0 && u <= 1) best = t;
        }
      }
      return best;
    };
    const MINOR = ['residential', 'unclassified', 'living_street', 'service'];
    for (const e of net.edges) {
      e.wTag = !!e.wTagged;
      if (e.course || e.wTag || !MINOR.includes(e.cls)) continue;
      const gaps = []; let near = 99;
      for (let s = 8; s < e.len - 8; s += 5) {
        const p = at(e.pts, e.cum, s), [lx, lz] = leftOf(p.dx, p.dz), l = ray(p.x, p.z, lx, lz, 12), r = ray(p.x, p.z, -lx, -lz, 12);
        near = Math.min(near, l, r);
        if (l < 12 && r < 12) gaps.push(l + r - 2.5); else if (Math.min(l, r) < 8) gaps.push(2 * (Math.min(l, r) - 1.25));
      }
      // never so wide that the nearest building ends up within 30 cm of the road's edge
      const cap = 2 * (near - 0.3), lo = e.oneway ? 3.0 : 4.0;
      if (gaps.length < 3) { if (cap < e.W) { e.W = +Math.max(lo, cap).toFixed(2); e.lw = e.oneway ? e.W - 0.8 : e.W / (e.nF + e.nB); e.wEst = true; } continue; }
      gaps.sort((a, b) => a - b); e.wRaw = gaps[Math.floor(gaps.length * 0.3)];
      const W = +Math.max(lo, Math.min(e.oneway ? 5.0 : 6.0, e.wRaw, cap)).toFixed(2);
      e.W = W; e.lw = e.oneway ? W - 0.8 : W / (e.nF + e.nB); e.wEst = true;
    }
  }
  // ---- 4. junction clusters (dual carriageways meet as one junction)
  const parent = new Map(); const find = v => { while (parent.get(v) !== v) { parent.set(v, parent.get(parent.get(v))); v = parent.get(v); } return v; };
  const verts = [...net.verts.values()].filter(v => v.ends.length);
  for (const v of verts) { parent.set(v, v); v.hw = Math.max(...v.ends.map(o => o.e.W / 2)); }
  for (const e of net.edges) {
    const a = e.a, b = e.b; if (a.ends.length < 2 || b.ends.length < 2 || e.marks.some(m => m.f.includes('l'))) continue;
    if (e.len < Math.min(26, a.hw + b.hw + 7)) parent.set(find(a), find(b));
  }
  const groups = new Map(); for (const v of verts) { const r = find(v); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(v); }
  for (const vs of groups.values()) {
    const ends = [];
    for (const v of vs) for (const o of v.ends) { const other = o.end === 'a' ? o.e.b : o.e.a; if (vs.includes(other) && o.e.len < 30) { o.e.internal = true; continue; } ends.push(Object.assign(o, { v })); }
    const J = { id: net.juncs.length, verts: vs, ends, x: vs.reduce((s, v) => s + v.x, 0) / vs.length, z: vs.reduce((s, v) => s + v.z, 0) / vs.length };
    J.f = vs.map(v => v.f).join('');
    for (const v of vs) v.J = J;
    net.juncs.push(J);
  }
  net.edges = net.edges.filter(e => !e.internal); net.edges.forEach((e, i) => e.id = i);
  for (const J of net.juncs) J.ends = J.ends.filter(o => !o.e.internal);
  net.juncs = net.juncs.filter(J => J.ends.length); net.juncs.forEach((J, i) => J.id = i);
  for (const e of net.edges) { e.ja = e.a.J; e.jb = e.b.J; if (e.ja === e.jb) e.loop = true; }
  // ---- 5. end directions, trims and curb-corner polygons
  for (const J of net.juncs) {
    for (const o of J.ends) {
      const e = o.e, fromA = o.end === 'a', probe = Math.min(e.len * 0.5, 12);
      const q = fromA ? at(e.pts, e.cum, probe) : at(e.pts, e.cum, e.len - probe);
      const p0 = fromA ? e.pts[0] : e.pts[e.pts.length - 1];
      let dx = q.x - p0[0], dz = q.z - p0[1]; const l = hyp(dx, dz) || 1; dx /= l; dz /= l;
      o.d = [dx, dz]; o.p = p0; o.h = e.W / 2; o.ang = Math.atan2(q.z - J.z, q.x - J.x);
      o.in = fromA ? (e.oneway ? 0 : e.nB) : e.nF;    // lanes arriving at J on this end
      o.out = fromA ? e.nF : (e.oneway ? 0 : e.nB);   // lanes leaving J on this end
    }
    J.ends.sort((a, b) => a.ang - b.ang);
    const n = J.ends.length, rad = Math.max(...J.verts.map(v => hyp(v.x - J.x, v.z - J.z)));
    for (const o of J.ends) o.need = n === 1 ? 0 : o.h * 0.6;
    // neighbouring ends: where o's right kerb line meets w's left kerb line is how far both must be cut back
    for (let i = 0; i < n && n > 1; i++) {
      const o = J.ends[i], w = J.ends[(i + 1) % n]; if (o === w) continue;
      const [olx, olz] = leftOf(o.d[0], o.d[1]), [wlx, wlz] = leftOf(w.d[0], w.d[1]);
      const A = [o.p[0] - olx * o.h, o.p[1] - olz * o.h], B = [w.p[0] + wlx * w.h, w.p[1] + wlz * w.h];
      const X = lineX(A, o.d, B, w.d), cos = o.d[0] * w.d[0] + o.d[1] * w.d[1];
      // the rounded corner (隅切り) at the kerb: bigger on main roads, and on narrow streets so a car can get round
      const corner = o.e.rank >= 5 && w.e.rank >= 5 ? 5 : o.e.rank >= 3 || w.e.rank >= 3 ? 3.2 : Math.min(o.e.W, w.e.W) <= 4.5 ? 3.0 : 2.2;
      if (X && X.t > -1 && X.u > -1 && X.t < 60 && X.u < 60) {
        o.need = Math.max(o.need, Math.min(32, X.t + corner * (cos > -0.7 ? 1 : 0.4)));
        w.need = Math.max(w.need, Math.min(32, X.u + corner * (cos > -0.7 ? 1 : 0.4)));
      }
    }
    for (const o of J.ends) {
      let s = o.need;
      for (const v of J.verts) s = Math.max(s, (v.x - o.p[0]) * o.d[0] + (v.z - o.p[1]) * o.d[1] + (rad > 1 ? 2.5 : 0));
      if (n === 1) s = 0;
      o.trim = Math.max(0, s);
    }
  }
  // edges must keep some length: shrink trims proportionally when they collide
  for (const e of net.edges) {
    const oa = e.a.J.ends.find(o => o.e === e && o.end === 'a'), ob = e.b.J.ends.find(o => o.e === e && o.end === 'b');
    e.ta = oa ? oa.trim : 0; e.tb = ob ? ob.trim : 0;
    const room = e.len - 1.0;
    if (e.ta + e.tb > room) { const k = Math.max(0, room) / (e.ta + e.tb); e.ta *= k; e.tb *= k; if (oa) oa.trim = e.ta; if (ob) ob.trim = e.tb; }
    e.s0 = e.ta; e.s1 = e.len - e.tb;
    e.mid = cut(e.pts, e.cum, e.s0, e.s1); e.midCum = polyLen(e.mid); e.mlen = e.midCum[e.midCum.length - 1];
    e.oa = oa; e.ob = ob;
  }
  for (const J of net.juncs) {
    const n = J.ends.length;
    for (const o of J.ends) {
      const e = o.e, fromA = o.end === 'a', s = fromA ? e.s0 : e.s1, q = at(e.pts, e.cum, s);
      let dx = fromA ? q.dx : -q.dx, dz = fromA ? q.dz : -q.dz;
      o.c = [q.x, q.z]; o.dd = [dx, dz];
      const [lx, lz] = leftOf(dx, dz);
      o.L = [q.x + lx * o.h, q.z + lz * o.h]; o.R = [q.x - lx * o.h, q.z - lz * o.h];   // left/right when facing out of J
    }
    if (n < 2) { J.poly = null; J.dead = true; continue; }
    // ends are sorted clockwise; the corner from end i's right curb to end i+1's left curb
    const poly = []; J.corners = [];
    for (let i = 0; i < n; i++) {
      const o = J.ends[i], w = J.ends[(i + 1) % n];
      poly.push(o.L, o.R);
      const X = lineX(o.R, [-o.dd[0], -o.dd[1]], w.L, [-w.dd[0], -w.dd[1]]);
      let curve;
      const gap = ((w.ang - o.ang) + 2 * PI) % (2 * PI);
      if (X && X.t > 0 && X.u > 0 && X.t < 40 && X.u < 40 && gap < PI * 0.97) curve = bez2(o.R, [X.x, X.z], w.L, 6);
      else curve = [o.R, w.L];
      J.corners.push({ from: o, to: w, curve, X: X && X.t > 0 && X.u > 0 ? [X.x, X.z] : null, gap });
      for (const p of curve.slice(1, -1)) poly.push(p);
    }
    J.poly = poly;
  }
  // ---- 6. lanes (forward lanes sit left of the a->b centreline: drive on the left)
  for (const e of net.edges) {
    const div = e.oneway ? -e.W / 2 + 0.4 : (e.nB - e.nF) * e.lw / 2;     // dividing line, + = left of a->b
    e.div = div; e.lanesF = []; e.lanesB = [];
    const mk = (dir, k) => {
      const u = dir > 0 ? div + (k + 0.5) * e.lw : -(div - (k + 0.5) * e.lw);
      const base = dir > 0 ? e.mid : e.mid.slice().reverse();
      const pts = offset(base, u), cum = polyLen(pts);
      const ln = { id: net.lanes.length, e, dir, k, n: dir > 0 ? e.nF : e.nB, pts, cum, len: cum[cum.length - 1], u, from: dir > 0 ? e.a.J : e.b.J, to: dir > 0 ? e.b.J : e.a.J, next: [], limit: e.limit };
      net.lanes.push(ln); return ln;
    };
    for (let k = 0; k < e.nF; k++) e.lanesF.push(mk(1, k));
    for (let k = 0; k < e.nB; k++) e.lanesB.push(mk(-1, k));
  }
  // ---- 7. signals, stop signs, crosswalks per junction end
  const sigNear = (J, r) => {
    if (J.f.includes('s')) return true;
    for (const o of J.ends) for (const m of o.e.marks) { const d = o.end === 'a' ? m.s : o.e.len - m.s; if (m.f.includes('s') && d < r) return true; }
    return false;
  };
  let seed = 9173; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const J of net.juncs) {
    const n = J.ends.length; J.sig = n >= 3 && sigNear(J, 28);
    for (const o of J.ends) { o.stop = false; o.cross = false; o.phase = 0; }
    if (n < 3) continue;
    if (J.sig) {
      // two phases by axis: the busiest end sets phase 0
      const ref = J.ends.slice().sort((a, b) => b.e.rank - a.e.rank || b.e.W - a.e.W)[0], ra = Math.atan2(ref.d[1], ref.d[0]);
      for (const o of J.ends) { let d = Math.abs(((Math.atan2(o.d[1], o.d[0]) - ra) % PI + PI) % PI); d = Math.min(d, PI - d); o.phase = d < PI / 4 ? 0 : 1; o.cross = true; }
      J.cycle = { g0: 26, g1: 17, y: 3, ar: 2 }; J.cycle.T = J.cycle.g0 + J.cycle.g1 + 2 * (J.cycle.y + J.cycle.ar);
      J.off = rnd() * J.cycle.T;
      net.signals.push(J);
    } else {
      // priority road: the opposite pair of ends with the highest rank keeps going; others stop
      let best = null, bs = -1;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const a = J.ends[i], b = J.ends[j], cos = a.d[0] * b.d[0] + a.d[1] * b.d[1];
        const sc = (a.e.rank + b.e.rank) * 10 + (cos < -0.6 ? 25 : 0) + (a.e.W + b.e.W) + (a.e.len + b.e.len) * 0.002;
        if (sc > bs) { bs = sc; best = [a, b]; }
      }
      for (const o of J.ends) {
        const tagged = o.e.marks.some(m => m.f.includes('k') && (o.end === 'a' ? m.s : o.e.len - m.s) < 25) || J.f.includes('k');
        if (o.in > 0 && (!best.includes(o) || (tagged && o.e.rank < best[0].e.rank))) o.stop = true;
      }
      // crosswalks at unsignalised junctions only where OSM maps one close by
      for (const o of J.ends) o.cross = o.e.marks.some(m => /c|C/.test(m.f) && (o.end === 'a' ? m.s : o.e.len - m.s) < o.trim + 14);
    }
  }
  // ---- 8. connectors through junctions
  for (const J of net.juncs) {
    for (const o of J.ends) {
      const inc = o.end === 'b' ? o.e.lanesF : o.e.lanesB; if (!inc.length) continue;
      const exits = [];
      for (const w of J.ends) {
        const outs = w.end === 'a' ? w.e.lanesF : w.e.lanesB; if (!outs.length) continue;
        if (w === o && (J.ends.length > 1 || J.f.includes('e'))) continue;     // U-turns only at real dead ends
        // turn sign: + left, - right (heading into J is -o.dd, heading out is w.dd)
        const hx = -o.dd[0], hz = -o.dd[1], cr = hx * w.dd[1] - hz * w.dd[0], dot = hx * w.dd[0] + hz * w.dd[1];
        const turn = w === o ? 'U' : dot > 0.6 ? 'S' : cr < 0 ? 'L' : 'R';
        exits.push({ w, outs, turn, ang: Math.atan2(cr, dot) });
      }
      for (const pass of [0, 1]) for (const ln of inc) {
        if (pass === 1 && ln.next.length) continue;      // second pass: lanes left without any exit may turn anyway
        for (const x of exits) {
          const nI = inc.length, nO = x.outs.length, kc = nI - 1 - ln.k;        // kc: lanes from the kerb
          let to;
          if (pass === 0 && x.turn === 'L') { if (ln.k !== nI - 1) continue; to = x.outs[nO - 1]; }
          else if (pass === 0 && x.turn === 'R') { if (ln.k !== 0) continue; to = x.outs[0]; }
          else if (x.turn === 'L' || x.turn === 'U') to = x.outs[nO - 1];
          else if (x.turn === 'R') to = x.outs[0];
          else to = x.outs[Math.max(0, nO - 1 - Math.min(kc, nO - 1))];
          const p0 = ln.pts[ln.pts.length - 1], p3 = to.pts[0];
          const t0 = at(ln.pts, ln.cum, ln.len), t3 = at(to.pts, to.cum, 0);
          const ch = hyp(p3[0] - p0[0], p3[1] - p0[1]);
          const k = x.turn === 'S' ? ch * 0.34 : x.turn === 'U' ? Math.max(3, ch * 0.9) : ch * 0.42;
          const pts = bez3(p0, [p0[0] + t0.dx * k, p0[1] + t0.dz * k], [p3[0] - t3.dx * k, p3[1] - t3.dz * k], p3, x.turn === 'S' ? 4 : 10);
          const cum = polyLen(pts);
          // (dot: how far the way turns, from 1 straight on to -1 back the way it came)
          const c = { id: net.conns.length, J, from: ln, to, turn: x.turn, pts, cum, len: cum[cum.length - 1], conn: true, limit: x.turn === 'S' ? ln.limit : x.turn === 'L' ? 15 : 20, endIn: o, endOut: x.w, dot: t0.dx * t3.dx + t0.dz * t3.dz };
          net.conns.push(c); ln.next.push(c);
        }
      }
    }
  }
  // lanes that lead nowhere (map edge) are flagged so traffic can leave the map there
  for (const ln of net.lanes) ln.exit = !ln.next.length;
  // ---- 9. stop lines, signal/stop control and features
  // A stop line is one straight line across all lanes of an approach, square to the road, `back` metres before
  // the end of the road's middle line (kept on the road even when the road is short). It is painted, and the rules
  // judge the front of the car against it, so what is painted is what counts; each lane's stopAt (for traffic,
  // bicycles, signs) is where that lane crosses it.
  const lineAt = (e, dir, sm) => {
    sm = e.mlen < 0.6 ? e.mlen / 2 : Math.max(0.3, Math.min(e.mlen - 0.3, sm));
    const q = at(e.mid, e.midCum, sm), [lx, lz] = leftOf(q.dx, q.dz);   // (left of a->b)
    const u0 = dir > 0 ? e.div : e.div - e.nB * e.lw, u1 = dir > 0 ? e.div + e.nF * e.lw : e.div, um = (u0 + u1) / 2;
    return { x: q.x + lx * um, z: q.z + lz * um, nx: dir > 0 ? q.dx : -q.dx, nz: dir > 0 ? q.dz : -q.dz, hw: (u1 - u0) / 2, sm };
  };
  const crossAt = (ln, L) => {   // the distance along a lane to where it crosses line L
    let prev = (ln.pts[0][0] - L.x) * L.nx + (ln.pts[0][1] - L.z) * L.nz;
    if (prev >= 0) return 0;
    for (let i = 1; i < ln.pts.length; i++) {
      const d = (ln.pts[i][0] - L.x) * L.nx + (ln.pts[i][1] - L.z) * L.nz;
      if (d >= 0) return ln.cum[i - 1] + (ln.cum[i] - ln.cum[i - 1]) * (-prev / (d - prev || 1));
      prev = d;
    }
    return ln.len;
  };
  for (const e of net.edges) for (const [dir, lanes] of [[1, e.lanesF], [-1, e.lanesB]]) {
    if (!lanes.length) continue;
    const J = dir > 0 ? e.b.J : e.a.J, o = J.ends.find(q => q.e === e && q.end === (dir > 0 ? 'b' : 'a'));
    const ctrl = !o ? null : J.sig ? 'sig' : o.stop ? 'stop' : null, back = o && o.cross ? 5.6 : 1.2;
    const line = ctrl ? lineAt(e, dir, dir > 0 ? e.mlen - back : back) : null;
    // level crossings: the place to stop is 3.5 m before the rails
    const lx = e.marks.filter(m => m.f.includes('l')).map(m => ({ m, line: lineAt(e, dir, dir > 0 ? m.s - e.s0 - 3.5 : m.s - e.s0 + 3.5) }));
    for (const ln of lanes) {
      ln.end = o; ln.ctrl = ctrl; ln.stopLine = line;
      ln.stopAt = line ? crossAt(ln, line) : ln.len - back;
      ln.marks = e.marks.map(m => { const x = lx.find(q => q.m === m); return { s: dir > 0 ? m.s - e.s0 : e.s1 - m.s, f: m.f, line: x ? x.line : null, at: x ? crossAt(ln, x.line) : null }; })
        .filter(m => m.s > -1 && m.s < ln.len + 1).sort((a, b) => a.s - b.s);
    }
  }
  // the front of the player's car against a stop line: metres past it (negative: still before it), and how far
  // the front's middle is along the line from its middle
  G.stopGap = (L, P = G.player) => {
    const c = Math.cos(P.yaw), s = Math.sin(P.yaw), hw = P.W / 2, hl = P.len / 2; let d = -1e9;
    for (const lx of [-hw, hw]) d = Math.max(d, (P.x + lx * c - hl * s - L.x) * L.nx + (P.z - lx * s - hl * c - L.z) * L.nz);
    return d;
  };
  G.stopSide = (L, P = G.player) => Math.abs((P.x - Math.sin(P.yaw) * P.len / 2 - L.x) * L.nz - (P.z - Math.cos(P.yaw) * P.len / 2 - L.z) * L.nx) - L.hw;
  // ---- 10. signal state
  net.sigState = (J, phase, t) => {
    const c = J.cycle; let u = ((t + J.off) % c.T + c.T) % c.T;
    const a = phase === 0 ? 0 : c.g0 + c.y + c.ar; u = ((u - a) % c.T + c.T) % c.T;
    const g = phase === 0 ? c.g0 : c.g1;
    return u < g ? 'G' : u < g + c.y ? 'Y' : 'R';
  };
  // pedestrians crossing end o's road walk with the other phase; their green ends early
  net.pedState = (J, o, t) => {
    const c = J.cycle, ph = 1 - o.phase; let u = ((t + J.off) % c.T + c.T) % c.T;
    const a = ph === 0 ? 0 : c.g0 + c.y + c.ar; u = ((u - a) % c.T + c.T) % c.T;
    const g = ph === 0 ? c.g0 : c.g1;
    return u < g - 7 ? 'go' : u < g - 1 ? 'flash' : 'stop';
  };
  // ---- 11. spatial hash of edge segments and junction polygons
  const CS = 24, cells = new Map(), key = (i, j) => i * 73856093 ^ j * 19349663;
  const put = (x0, z0, x1, z1, item) => { for (let i = Math.floor(x0 / CS); i <= Math.floor(x1 / CS); i++) for (let j = Math.floor(z0 / CS); j <= Math.floor(z1 / CS); j++) { const k = key(i, j); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(item); } };
  for (const e of net.edges) {
    const pad = e.W / 2 + Math.max(e.sw[0], e.sw[1]) + 1;
    for (let i = 1; i < e.pts.length; i++) { const a = e.pts[i - 1], b = e.pts[i]; put(Math.min(a[0], b[0]) - pad, Math.min(a[1], b[1]) - pad, Math.max(a[0], b[0]) + pad, Math.max(a[1], b[1]) + pad, { e, i }); }
  }
  for (const J of net.juncs) if (J.poly) { const xs = J.poly.map(p => p[0]), zs = J.poly.map(p => p[1]); J.box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; put(J.box[0] - 3, J.box[1] - 3, J.box[2] + 3, J.box[3] + 3, { J }); }
  net.query = (x, z) => cells.get(key(Math.floor(x / CS), Math.floor(z / CS))) || [];
  // drivable paths (lanes and junction connectors) for keeping poles and signs off the cars' way
  const dcells = new Map();
  for (const el of net.lanes.concat(net.conns)) for (let i = 1; i < el.pts.length; i++) {
    const a = el.pts[i - 1], b = el.pts[i];
    for (let gi = Math.floor((Math.min(a[0], b[0]) - 3) / CS); gi <= Math.floor((Math.max(a[0], b[0]) + 3) / CS); gi++) for (let gj = Math.floor((Math.min(a[1], b[1]) - 3) / CS); gj <= Math.floor((Math.max(a[1], b[1]) + 3) / CS); gj++) { const k = key(gi, gj); if (!dcells.has(k)) dcells.set(k, []); dcells.get(k).push([a, b]); }
  }
  net.nearDrive = (x, z, r) => {
    for (const [a, b] of dcells.get(key(Math.floor(x / CS), Math.floor(z / CS))) || []) {
      const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1e-9; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / L2; t = Math.max(0, Math.min(1, t));
      if (hyp(x - a[0] - dx * t, z - a[1] - dz * t) < r) return true;
    }
    return false;
  };
  net.put = put; net.CS = CS;
  // where is (x,z)? kind 'junc' | 'road' | 'walk' | 'off'; for roads: edge, arc length s, signed offset u (+ left of a->b)
  net.locate = (x, z) => {
    let best = null, bd = 1e9;
    for (const it of net.query(x, z)) {
      if (it.J) { const b = it.J.box; if (x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3] && inPoly(it.J.poly, x, z)) return { kind: 'junc', J: it.J }; continue; }
      const e = it.e, a = e.pts[it.i - 1], b = e.pts[it.i], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1e-9;
      let t = ((x - a[0]) * dx + (z - a[1]) * dz) / L2; t = Math.max(0, Math.min(1, t));
      const px = a[0] + dx * t, pz = a[1] + dz * t, d = hyp(x - px, z - pz);
      if (d < bd) { const L = Math.sqrt(L2), [lx, lz] = leftOf(dx / L, dz / L); bd = d; best = { e, s: e.cum[it.i - 1] + t * L, u: (x - px) * lx + (z - pz) * lz, dx: dx / L, dz: dz / L }; }
    }
    if (!best) return { kind: 'off' };
    const e = best.e, au = Math.abs(best.u);
    const side = best.u > 0 ? e.sw[0] : e.sw[1];
    if (best.s < e.s0 - 0.5 || best.s > e.s1 + 0.5) return au <= e.W / 2 ? { kind: 'road', ...best, nearJ: true } : side && au <= e.W / 2 + side + 1 ? { kind: 'walk', ...best, nearJ: true } : { kind: 'off', ...best };
    if (au <= e.W / 2) return { kind: 'road', ...best };
    if (side && au <= e.W / 2 + side) return { kind: 'walk', ...best };
    return { kind: 'off', ...best };
  };
  // nearest lane to a pose, for spawning and rule checks
  net.laneAt = (x, z, hx, hz) => {
    const loc = net.locate(x, z); if (!loc.e) return null;
    const e = loc.e, fwd = hx * loc.dx + hz * loc.dz >= 0;
    const list = fwd ? e.lanesF : e.lanesB; if (!list.length) return { e, wrongWay: true, loc };
    let best = list[0], bd = 1e9; for (const ln of list) { const d = Math.abs(loc.u - (fwd ? ln.u : -ln.u)); if (d < bd) { bd = d; best = ln; } }
    return { lane: best, s: fwd ? loc.s - e.s0 : e.s1 - loc.s, loc, e };
  };
  // ---- 12. level crossings and mid-block crosswalks (some with push-button signals)
  for (const e of net.edges) for (const m of e.marks) {
    const p = at(e.pts, e.cum, m.s);
    if (m.f.includes('l')) net.levelX.push({ e, s: m.s, x: p.x, z: p.z, dx: p.dx, dz: p.dz });
    else if (/[cC]/.test(m.f) && m.s > e.s0 + 10 && m.s < e.s1 - 10 && !net.crossings.some(c => c.e === e && Math.abs(c.s - m.s) < 15)) {
      const c = { e, s: m.s, x: p.x, z: p.z, dx: p.dx, dz: p.dz, sig: m.f.includes('C') };
      if (c.sig) { c.cycle = { g0: 38, g1: 12, y: 3, ar: 2 }; c.cycle.T = 38 + 12 + 10; c.off = rnd() * c.cycle.T; c.mid = true; net.signals.push(c); }
      net.crossings.push(c);
    }
  }
  // ---- 13. route planning on the lane graph (Dijkstra by travel time)
  // (corners a large car could not get round on any line in tools/narrow.js, 2026-12-20: following the middle of its
  // lane, and swinging 0.5 or 0.9 m to either side of it before the corner. A large car is sent round them as round a
  // walled corner; a small one takes them)
  const NO_BIG = [[598, -683, 'L'], [-306, 867, 'L'], [-290, -693, 'R'], [645, -447, 'L']];
  const noBig = c => c.noBig !== undefined ? c.noBig : (c.noBig = !!c.J && NO_BIG.some(([x, z, t]) => t === c.turn && Math.hypot(c.J.x - x, c.J.z - z) < 4));
  net.route = (fromLane, toLane) => {
    const dist = new Map(), prev = new Map(), heap = [[0, fromLane]], big = !!(G.carSpec && G.carSpec.turn > 4.85);
    dist.set(fromLane, 0);
    while (heap.length) {
      let bi = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[bi][0]) bi = i;
      const [d, ln] = heap.splice(bi, 1)[0];
      if (d > dist.get(ln)) continue;
      if (ln.e === toLane.e && ln.dir === toLane.dir) { const path = [ln]; let c = ln; while (prev.has(c)) { c = prev.get(c); path.unshift(c); } path.cost = d; return path; }
      for (const c of ln.next) {
        // (the narrowest back streets, where two cars can hardly pass, only when there is no other good way; a turn
        // sharper than a right angle at a tangled junction hardly ever, one doubling back not at all; a U-turn only
        // where nothing else gets there within minutes, and on a main road, where many junctions forbid it, less still)
        const e2 = c.to.e, tight = !e2.course && e2.W < 4.8 ? (big ? 80 : 25) : 0, sharp = c.turn === 'S' || e2.course ? 0 : c.dot < -0.6 ? 400 : c.dot < -0.15 ? 15 : 0;
        // (and a turn whose line passes so close to a wall or a pole that a car following it would touch it with its
        // inside rear corner: found the first time it is asked for, once the town's solid things exist)
        // (the room either side of the line, to a kerb, a sidewalk or a wall, at its tightest: c.room [left, right]. A car
        // sweeps about 3 m through a turn, more on the inside where the rear wheels cut in, 内輪差)
        if (c.walled === undefined) {
          c.walled = false;
          if (!e2.course && G.hitSolid) {
            const clear = (x, z, lx, lz, sd) => { for (let d = 0.6; d <= 2.8; d += 0.2) { const px = x + lx * sd * d, pz = z + lz * sd * d, k = net.locate(px, pz).kind; if (k === 'walk' || k === 'off' || G.hitSolid(px, pz, 0.05)) return d; } return 2.8; };
            let Lc = 9, Rc = 9;
            for (let s = 0.5; s < c.len - 0.3; s += 0.5) { const p = at(c.pts, c.cum, s), [lx, lz] = leftOf(p.dx, p.dz); Lc = Math.min(Lc, clear(p.x, p.z, lx, lz, 1)); Rc = Math.min(Rc, clear(p.x, p.z, lx, lz, -1)); }
            c.room = [Lc, Rc];
            c.walled = c.turn !== 'S' && (Lc + Rc < 3.0 || (c.turn === 'L' ? Lc : Rc) < 1.2);
          }
        }
        // (and a street where something solid stands in the carriageway itself, a building the map draws into it)
        const tl = c.to; if (tl.blocked === undefined) { tl.blocked = false; if (!e2.course && G.hitSolid) for (let s = 1; s < tl.len - 1 && !tl.blocked; s += 1) { const p = at(tl.pts, tl.cum, s); tl.blocked = G.hitSolid(p.x, p.z, 0.95); } }
        // (a large car, one that needs more than 4.85 m to turn, sweeps wider and cuts in more: it is sent round the
        // tight corners and the narrowest streets where another way exists)
        const walled = c.walled || (big && c.turn !== 'S' && ((c.room && (c.room[0] + c.room[1] < 3.6 || (c.turn === 'L' ? c.room[0] : c.room[1]) < 1.6)) || noBig(c)));
        const nd = d + (c.len + c.to.len) / Math.max(4, c.to.limit / 3.6) + (c.turn === 'S' ? 0 : 4) + (c.turn === 'U' ? 300 + (e2.rank >= 5 ? 300 : 0) : 0) + tight + sharp + (walled ? (big ? 200 : 120) : 0) + (tl.blocked ? 200 : 0);
        const tgt = c.to; if (!dist.has(tgt) || nd < dist.get(tgt)) { dist.set(tgt, nd); prev.set(tgt, ln); heap.push([nd, tgt]); }
      }
    }
    return null;
  };
  net.connBetween = (a, b) => a.next.find(c => c.to === b) || a.next.find(c => c.to.e === b.e);
  return net;
};
})();
