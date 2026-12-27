// World from real map data: sky and light, ground cover from land use, road surfaces, junctions,
// sidewalks with kerbs, Japanese road markings, the railway and rivers.
{
const T = THREE, X = G.T, R = G.rand, PI = Math.PI;
const M = G.MAP = window.MAPS[G.mapKey || 'fuchu'];
const net = G.net = G.buildNet(M);
G.HX = M.half[0]; G.HZ = M.half[1];

// ---- scene, sky, light
const scene = G.scene = new T.Scene();
const add = G.add = (geo, m, x = 0, y = 0, z = 0, parent = scene) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
G.flat = (w, d) => new T.PlaneGeometry(w, d).rotateX(-PI / 2);
G.face = (dx, dz) => Math.atan2(-dx, -dz);       // yaw that looks along (dx,dz)
scene.background = G.C(0xdfe8ec);
scene.fog = new T.Fog(G.C(0xd5e0e6), 240, 1300);
// aerial perspective: with distance colours lose their saturation and contrast before the haze covers them (from a
// quarter of the fog's near distance; a red signal 150 m off keeps its colour)
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',
  `#ifndef FOG_EXP2
		float aerial = smoothstep( fogNear * 0.25, fogFar, fogDepth ) * 0.55;
		gl_FragColor.rgb = mix( gl_FragColor.rgb, mix( vec3( dot( gl_FragColor.rgb, vec3( 0.299, 0.587, 0.114 ) ) ), fogColor, 0.35 ), aerial );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );`);
G.sky = new T.Mesh(new T.SphereGeometry(1900, 48, 24), new T.MeshBasicMaterial({ map: X.sky, side: T.BackSide, fog: false, depthWrite: false, toneMapped: false }));
G.sky.renderOrder = -20; scene.add(G.sky);
G.mats = {};
scene.add(G.hemi = new T.HemisphereLight(G.C(0xcfe2ff), G.C(0x7d735f), 0.6));
const sun = G.sun = new T.DirectionalLight(G.C(0xfff0da), 2.5);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 10, far: 800 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun); scene.add(sun.target);

// ---- ground layers: drawn first without depth writes, so coplanar cover never flickers
const ground = (mat, order) => Object.assign(mat, { depthWrite: false, polygonOffset: false }) && mat;
const tri = pts => T.ShapeUtils.triangulateShape(pts.map(p => new T.Vector2(p[0], p[1])), []);
// push a ground triangle so it faces up, with world-scaled UVs
const upTri = G.upTri = (pos, uv, p, q, r, y, tile) => {
  const ny = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]);
  for (const s of ny >= 0 ? [p, q, r] : [p, r, q]) { pos.push(s[0], y, s[1]); uv.push(s[0] / tile, s[1] / tile); }
};
function polyGeo(pts, y, tile, col) {
  const pos = [], uv = [];
  let ids; try { ids = tri(pts); } catch (e) { return null; }
  for (const f of ids) upTri(pos, uv, pts[f[0]], pts[f[1]], pts[f[2]], y, tile);
  return pos.length ? G.soup(pos, uv, col) : null;
}
const pairs = a => { const o = []; for (let i = 1; i + 1 < a.length; i += 2) o.push([a[i] / 10, a[i + 1] / 10]); return o; };
const base = add(G.flat(7000, 7000), ground(G.std(0xe6e2da, { map: X.lot, roughness: 0.95 })), 0, -0.02, 0);
base.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * 7000 / 22; }); base.receiveShadow = true; base.renderOrder = -12;
const AREA = {
  ce: [X.grass, 4, 0xc2d2a8], fo: [X.grass, 3, 0x9fb38f], sb: [X.grass, 3, 0xc9d6a8], fa: [X.paddy, 24, 0xd8d0b0], ri: [X.paddy, 24, 0xffffff],
  gr: [X.grass, 3, 0xffffff], pa: [X.grass, 3, 0xffffff], sc: [X.earth, 3, 0xe8c9a6], sp: [X.grass, 3, 0xffffff], br: [X.vacant, 4, 0xffffff],
  rw: [X.earth, 3, 0xb7b0a6], pt: [X.grass, 3, 0xd6f0c0], pk: [X.asphalt, 6, 0xd8d8d8], pkg: [X.gravel, 3, 0xffffff], wa: [null, 1, 0x5f7f8f]
};
// small car parks are mostly gravel (月極駐車場); big ones, at shops, asphalt
const gravelLot = p => { let A = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; A += a[0] * b[1] - b[0] * a[1]; } const v = Math.sin(p[0][0] * 12.9898 + p[0][1] * 78.233) * 43758.5453; return Math.abs(A) / 2 < 1500 && v - Math.floor(v) < 0.65; };
const areaGeo = {};
const inCourseArea = a => { const p = pairs(a), c = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]); return G.inCourse(c[0], c[1]); };
for (const a of M.areas) { const k = a[0] === 'pk' && gravelLot(pairs(a)) ? 'pkg' : a[0], spec = AREA[k]; if (!spec || inCourseArea(a)) continue; const g = polyGeo(pairs(a), -0.015, spec[1], spec[2]); if (g) (areaGeo[k] = areaGeo[k] || []).push(g); }
G.areaPolys = M.areas.filter(a => !inCourseArea(a)).map(a => ({ k: a[0], pts: pairs(a) }));
let ord = -11;
for (const k of ['ce', 'fa', 'ri', 'fo', 'sb', 'gr', 'pa', 'sc', 'sp', 'br', 'rw', 'pt', 'pk', 'pkg', 'wa']) {
  if (!areaGeo[k]) continue; const [map] = AREA[k];
  const mat = ground(k === 'wa' ? G.std(0xffffff, { vertexColors: true, roughness: 0.15, metalness: 0.3, envMapIntensity: 1.2 }) : G.std(0xffffff, { map, vertexColors: true, roughness: 0.95 }));
  // Break up the short repeating grass tile across parks and roadside verges.
  if (map === X.grass) mat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec3 tuft = texture2D(map, mat2(.183,.107,-.107,.183)*vUv).rgb;
      float clumps=smoothstep(.28,.58,tuft.g + .09*sin(vUv.x*.8+vUv.y));
      vec3 cover=texture2D(map,vUv*vec2(.047,.072)+tuft.rb*.045).rgb;
      float patchiness=smoothstep(.29,.59,cover.g+tuft.r*.19);
      vec3 dry=vec3(1.13,.95,.72), damp=vec3(.54,.73,.83);
      diffuseColor.rgb*=mix(damp,dry,patchiness)*(.56+.53*clumps);
      diffuseColor.rgb+=vec3(.017,.011,.003)*max(0.,tuft.r-.29)*3.;
    `);
  };
  for (const m of G.chunked(areaGeo[k], mat, { order: ord })) m.renderOrder = ord;
  ord = Math.min(-2, ord + 1);
}

// ---- road surfaces: edge ribbons + junction polygons, all asphalt with world-scaled UVs
const roadG = [], walkG = [], curbG = [];
const AT = 6, WT = 2;   // asphalt / paving tile metres
// (shade: [at u0, at u1], a darkening of the vertex colour from one side of the strip to the other)
// Lane centre in metres. Junctions and kerbs use -1 so the longitudinal wear ends
// at the crossing. One scalar per road vertex, shared by all weather variants.
function laneCentre(g, metres) {
  g.setAttribute('laneCentre', new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(metres), 1));
  return g;
}
function ribbon(list, pts, u0, u1, y0, y1, tile, along, col, shade, centre = -1) {
  const L = G.polyOffset(pts, u0), Rr = G.polyOffset(pts, u1), cum = G.polyLen(pts), pos = [], uv = [], sh = [];
  for (let i = 1; i < pts.length; i++) {
    const a = L[i - 1], b = Rr[i - 1], c = L[i], d = Rr[i], va = cum[i - 1] / tile, vb = cum[i] / tile;
    const q = [[a, y0, u0, va], [b, y1, u1, va], [c, y0, u0, vb], [d, y1, u1, vb]].map(([p, y, u, v]) => [p[0], y, p[1], along ? u / tile : p[0] / tile, along ? v : p[1] / tile]);
    for (const k of (u0 > u1 ? [0, 1, 2, 2, 1, 3] : [0, 2, 1, 2, 3, 1])) { const o = q[k]; pos.push(o[0], o[1], o[2]); uv.push(o[3], o[4]); sh.push(shade ? shade[k & 1] : 1); }
  }
  if (!pos.length) return;
  const g = G.soup(pos, uv, col);
  if (shade) { const c = g.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * sh[i], c.getY(i) * sh[i], c.getZ(i) * sh[i]); }
  list.push(list === roadG ? laneCentre(g, centre) : g);
}
// the asphalt darkens a little towards a kerb or a gutter's lids (dirt and shade where the road meets them), and a
// sidewalk towards the walls and hedges at its back: thin bands, under the markings, in the surfaces' own colours
const EDGE = 0.55, BACK = 0.68, BAND = 0.43;
const gutterW = G.gutterW = e => (e.course || e.rank > 3 || e.W < 3.5 || e.cls === 'service') ? null : e.W < 5 ? 0.27 : 0.38;   // (main.js: the lids' clunk under a wheel)
function roadStrip(e) {
  const gw = gutterW(e), cut = [1, -1].map(side => (side > 0 ? e.sw[0] : e.sw[1]) ? 0 : gw);   // kerb: 0, gutter: its width, neither: null
  const inL = cut[0] === null ? e.W / 2 : e.W / 2 - cut[0] - BAND, inR = cut[1] === null ? -e.W / 2 : -(e.W / 2 - cut[1] - BAND);
  if (inL - inR < 1) { ribbon(roadG, e.mid, e.W / 2, -e.W / 2, 0, 0, AT, true); return; }
  if (cut[0] !== null) { if (cut[0]) ribbon(roadG, e.mid, e.W / 2, e.W / 2 - cut[0], 0, 0, AT, true, undefined, [EDGE, EDGE]); ribbon(roadG, e.mid, e.W / 2 - cut[0], inL, 0, 0, AT, true, undefined, [EDGE, 1]); }
  ribbon(roadG, e.mid, inL, inR, 0, 0, AT, true, undefined, undefined, e.W < 5.3 ? 0 : Math.min(e.W / 4, 1.78));
  if (cut[1] !== null) { ribbon(roadG, e.mid, inR, -(e.W / 2 - cut[1]), 0, 0, AT, true, undefined, [1, EDGE]); if (cut[1]) ribbon(roadG, e.mid, -(e.W / 2 - cut[1]), -e.W / 2, 0, 0, AT, true, undefined, [EDGE, EDGE]); }
}
// vertical kerb face between two offsets; faces away from the side given by 'outSign'
function wallStrip(list, pts, u, yb, yt, flip, tile = 1, col) {
  const P = G.polyOffset(pts, u), cum = G.polyLen(pts), pos = [], uv = [];
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], q = [[a[0], yb, a[1], cum[i - 1] / tile, 0], [b[0], yb, b[1], cum[i] / tile, 0], [a[0], yt, a[1], cum[i - 1] / tile, (yt - yb) / tile], [b[0], yt, b[1], cum[i] / tile, (yt - yb) / tile]];
    for (const k of (flip ? [0, 2, 1, 1, 2, 3] : [0, 1, 2, 1, 3, 2])) { const o = q[k]; pos.push(o[0], o[1], o[2]); uv.push(o[3], o[4]); }
  }
  if (pos.length) list.push(G.soup(pos, uv, col));
}
const WY = 0.15;   // sidewalk top
const medG = [];
for (const e of net.edges) {
  roadStrip(e);
  // dual carriageways: a planted median strip on the inner (right) side
  if (e.median) { ribbon(medG, e.mid, -e.W / 2, -(e.W / 2 + 1.5), WY, WY, 3, true); wallStrip(curbG, e.mid, -e.W / 2, 0, WY + 0.01, true, 1); wallStrip(curbG, e.mid, -(e.W / 2 + 1.5), -0.02, WY, false, 1); }
  for (const side of [1, -1]) {
    const sw = side > 0 ? e.sw[0] : e.sw[1]; if (!sw) continue;
    const u0 = side * e.W / 2, u1 = side * (e.W / 2 + sw);
    if (sw < 0.9) ribbon(walkG, e.mid, side > 0 ? u1 : u0, side > 0 ? u0 : u1, WY, WY, WT, true);
    else if (side > 0) { ribbon(walkG, e.mid, u1, u1 - BAND, WY, WY, WT, true, undefined, [BACK, 1]); ribbon(walkG, e.mid, u1 - BAND, u0, WY, WY, WT, true); }
    else { ribbon(walkG, e.mid, u0, u1 + BAND, WY, WY, WT, true); ribbon(walkG, e.mid, u1 + BAND, u1, WY, WY, WT, true, undefined, [1, BACK]); }
    wallStrip(curbG, e.mid, u0, 0, WY + 0.01, side < 0, 1);
    wallStrip(curbG, e.mid, u1, -0.02, WY, side > 0, 1);
  }
}
for (const J of net.juncs) {
  if (!J.poly) continue;
  const g = polyGeo(J.poly, 0, AT); if (g) roadG.push(laneCentre(g, -1));
  // corner sidewalks follow the curb curve between neighbouring ends
  for (const c of J.corners) {
    const o = c.from, w = c.to;
    const swO = o.end === 'a' ? o.e.sw[1] : o.e.sw[0], swW = w.end === 'a' ? w.e.sw[0] : w.e.sw[1], sw = Math.max(swO, swW);
    if (!sw || c.curve.length < 2) continue;
    const inner = c.curve, outer = inner.map((p, i) => {
      const a = inner[Math.max(0, i - 1)], b = inner[Math.min(inner.length - 1, i + 1)];
      let nx = -(b[1] - a[1]), nz = b[0] - a[0]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      if (nx * (p[0] - J.x) + nz * (p[1] - J.z) < 0) { nx = -nx; nz = -nz; }
      const k = c.gap > PI * 0.97 ? 1 : 1; return [p[0] + nx * sw * k, p[1] + nz * sw * k];
    });
    const pos = [], uv = [];
    for (let i = 1; i < inner.length; i++) {
      upTri(pos, uv, inner[i - 1], outer[i - 1], inner[i], WY, WT);
      upTri(pos, uv, inner[i], outer[i - 1], outer[i], WY, WT);
    }
    walkG.push(G.soup(pos, uv));
    // kerb face along the curve
    const cp = [], cu = [];
    for (let i = 1; i < inner.length; i++) { const a = inner[i - 1], b = inner[i]; const q = [[a[0], 0, a[1]], [b[0], 0, b[1]], [a[0], WY, a[1]], [b[0], WY, b[1]]]; for (const k of [0, 2, 1, 1, 2, 3]) { cp.push(...q[k]); cu.push(0, 0); } }
    const cg = G.soup(cp, cu); const n = cg.attributes.normal.array, mid = inner[inner.length >> 1];
    if ((n[0] * (J.x - mid[0]) + n[2] * (J.z - mid[1])) < 0) { const a = cg.attributes.position.array; for (let i = 0; i < a.length; i += 9) for (let j = 0; j < 3; j++) { const t = a[i + 3 + j]; a[i + 3 + j] = a[i + 6 + j]; a[i + 6 + j] = t; } cg.computeVertexNormals(); }
    curbG.push(cg);
  }
}
// side gutters (側溝) along small streets without sidewalks: a row of concrete lids at each edge of the asphalt,
// inside the edge line; the photo about 2.1 m to a repeat along the street, its road side towards the middle
const gutG = [];
for (const e of net.edges) {
  const gw = gutterW(e), cum = G.polyLen(e.mid); if (!gw) continue;
  for (const side of [1, -1]) {
    if (side > 0 ? e.sw[0] : e.sw[1]) continue;
    const I = G.polyOffset(e.mid, side * (e.W / 2 - gw)), O = G.polyOffset(e.mid, side * e.W / 2), pos = [], uv = [];
    for (let i = 1; i < e.mid.length; i++) {
      const q = [[I[i - 1], cum[i - 1] / 2.1, 1], [O[i - 1], cum[i - 1] / 2.1, 0], [I[i], cum[i] / 2.1, 1], [O[i], cum[i] / 2.1, 0]];
      for (const k of (side > 0 ? [0, 2, 1, 2, 3, 1] : [0, 1, 2, 2, 1, 3])) { const [p, u, v] = q[k]; pos.push(p[0], 0.004, p[1]); uv.push(u, v); }
    }
    if (!pos.length) continue;
    const g = G.soup(pos, uv), c = g.attributes.color, t = g.attributes.uv;
    for (let i = 0; i < c.count; i++) { const k = 0.75 + 0.25 * t.getY(i); c.setXYZ(i, k, k, k); }
    gutG.push(g);
  }
}
G.chunked(gutG, G.std(0xffffff, { map: X.gutter, bumpMap: X.gutter.bump, bumpScale: 0.02, vertexColors: true, roughness: 0.86, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), { order: 0, cast: false });
X.asphalt.repeat.set(1, 1);
G.chunked(roadG, G.mats.road = G.std(0xffffff, { map: X.asphalt, bumpMap: X.asphalt.bump, bumpScale: 0.016, roughnessMap: X.asphalt.rough, vertexColors: true, roughness: 0.9, envMapIntensity: 0.65 }), { order: -1 });
// the asphalt's roughness changes in patches some 15 m long (older and newer surface); in the rain (G.roadWet, set by
// env.js) water stands where the road meets a kerb or a gutter's lids (the darker edge bands), while the middle drains
G.roadWet = { value: 0 };
G.mats.road.onBeforeCompile = sh => {
  sh.uniforms.uWet = G.roadWet;
  sh.vertexShader = 'attribute float laneCentre; varying float vLane;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLane = laneCentre;');
  sh.fragmentShader = 'uniform float uWet; varying float vLane;\n' + sh.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  { vec2 q = vUv * 0.35, i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f);
    vec4 h = fract(sin(vec4(dot(i, vec2(12.9898, 78.233)), dot(i + vec2(1.0, 0.0), vec2(12.9898, 78.233)), dot(i + vec2(0.0, 1.0), vec2(12.9898, 78.233)), dot(i + vec2(1.0, 1.0), vec2(12.9898, 78.233)))) * 43758.5453);
    float patchN = mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y), edge = 1.0 - smoothstep(0.7, 0.98, vColor.r);
    // A second scale of wear runs across junctions without breaking at road segments.
    float grain = texture2D(map, mat2(.21,.12,-.12,.21)*vUv).g;
    float wear = clamp(patchN + 1.3*(grain - .42), 0., 1.);
    float aggregate = texture2D(map, mat2(1.72,-1.35,1.35,1.72)*vUv).r;
    diffuseColor.rgb *= mix(vec3(.56,.60,.66),vec3(.99,1.,1.03),wear)
      * (1. - .23 * edge) * clamp(1.+(aggregate-.40)*.68,.82,1.19);
    float water = uWet * max(edge, 1. - smoothstep(.28,.65,wear));
    float ruts = abs(abs(abs(vUv.x*6.) - vLane + (grain-.45)*.19) - .72);
    float tracks = step(0., vLane) * (1.-smoothstep(.044,.30,ruts)) * (.56+.44*wear);
    diffuseColor.rgb *= vec3(.86,.895,.93)*(1.-.43*water-.16*tracks);
    roughnessFactor = clamp(roughnessFactor * (.87 + .26 * wear - .18*tracks) * (1. - .62*water), .095, 1.0); }`);
};
G.chunked(walkG, G.mats.walk = G.std(0xffffff, { map: X.walk, bumpMap: X.walk.bump, bumpScale: 0.02, vertexColors: true, roughness: 0.88 }));
G.chunked(medG, G.std(0xc8d8b0, { map: X.grass, vertexColors: true, roughness: 0.95 }));
G.chunked(curbG, G.std(0xd5d2ca, { map: X.concrete, vertexColors: true, roughness: 0.78 }));

// ---- markings (white / yellow), stop lines, crosswalks, diamonds and 止まれ
const wv = [], yv = [];
const MY = 0.012;
const quad = (arr, cx, cz, ax, az, len, wid, y = MY) => {
  const [px, pz] = G.leftOf(ax, az), hl = len / 2, hw = wid / 2;
  const p = [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].map(([a, b]) => [cx + ax * a + px * b, cz + az * a + pz * b]);
  for (const k of [0, 2, 1, 0, 3, 2]) arr.push(p[k][0], y, p[k][1]);
};
function line(arr, pts, u, wid, dash, gap, s0 = 0, s1 = Infinity) {
  const P = G.polyOffset(pts, u), cum = G.polyLen(P), L = Math.min(s1, cum[cum.length - 1]);
  if (!dash) { for (let s = s0; s < L - 0.05; s += 6) { const e = Math.min(L, s + 6), a = G.polyAt(P, cum, s), b = G.polyAt(P, cum, e), l = Math.hypot(b.x - a.x, b.z - a.z); if (l > 0.05) quad(arr, (a.x + b.x) / 2, (a.z + b.z) / 2, (b.x - a.x) / l, (b.z - a.z) / l, l + 0.02, wid); } return; }
  for (let s = s0 + 1; s + dash < L; s += dash + gap) { const a = G.polyAt(P, cum, s), b = G.polyAt(P, cum, s + dash), l = Math.hypot(b.x - a.x, b.z - a.z); if (l > 0.05) quad(arr, (a.x + b.x) / 2, (a.z + b.z) / 2, (b.x - a.x) / l, (b.z - a.z) / l, l, wid); }
}
G.tomare = [];
for (const e of net.edges) {
  const lf = e.lanesF[0], lb = e.lanesB[0];
  // (centre and lane lines end at the stop line: its place on the middle line is stopLine.sm)
  const stopF = lf && lf.stopLine ? lf.stopLine.sm : e.mlen, stopB = lb && lb.stopLine ? e.mlen - lb.stopLine.sm : e.mlen;
  const s0 = lb && lb.stopLine ? lb.stopLine.sm : 0, s1 = lf && lf.stopLine ? lf.stopLine.sm : e.mlen;
  if (e.center === 'yellow') line(yv, e.mid, e.div, 0.15, 0, 0, s0, s1);
  else if (e.center === 'white') line(wv, e.mid, e.div, 0.15, 5, 5, s0, s1);
  else if (e.center === 'whiteSolid') line(wv, e.mid, e.div, 0.15, 0, 0, s0, s1);
  for (let k = 1; k < e.nF; k++) line(wv, e.mid, e.div + k * e.lw, 0.15, 5, 5, 0, stopF - 3);
  for (let k = 1; k < e.nB; k++) line(wv, e.mid, e.div - k * e.lw, 0.15, 5, 5, e.mlen - stopB + 3, e.mlen);
  // 外側線: edge lines, a little inside the asphalt on roads without kerbs
  for (const side of [1, -1]) { const sw = side > 0 ? e.sw[0] : e.sw[1]; if (e.rank >= 2 || sw) line(wv, e.mid, side * (e.W / 2 - (sw ? 0.3 : e.W < 5 ? 0.35 : 0.55)), 0.15, 0, 0, 0.3, e.mlen - 0.3); }
  if (e.oneway && e.median) line(yv, e.mid, -e.W / 2 + 0.25, 0.15, 0, 0, 0.3, e.mlen - 0.3);
}
// stop lines: one per approach (all its lanes share it), from the centre line to the kerb; the rules judge the
// front of the car against this same line. Level crossings get one 3.5 m before the rails
const painted = new Set(), stopLine = L => { if (painted.has(L)) return; painted.add(L); const [lx, lz] = G.leftOf(L.nx, L.nz); quad(wv, L.x, L.z, lx, lz, L.hw * 2, 0.45); };
for (const ln of net.lanes) {
  const e = ln.e;
  if (ln.stopLine) {
    stopLine(ln.stopLine);
    if (ln.ctrl === 'stop' && ln.k === ln.n - 1 && ln.stopAt > 6) G.tomare.push({ ln, s: ln.stopAt - 3.2 });
  }
  for (const m of ln.marks) if (m.line) stopLine(m.line);
  // crosswalk diamonds (◇) 30 m and 50 m before a crosswalk on this lane (not on the test course, where the 発着点
  // is that close)
  if (ln.end && ln.end.cross && !e.course) for (const d of [30, 50]) {
    const s = ln.len - 6 - d; if (s < 4) continue;
    const c = G.polyAt(ln.pts, ln.cum, s), [lx, lz] = G.leftOf(c.dx, c.dz), f = [c.x + c.dx * 2.5, c.z + c.dz * 2.5], bk = [c.x - c.dx * 2.5, c.z - c.dz * 2.5], l1 = [c.x + lx * 0.75, c.z + lz * 0.75], r1 = [c.x - lx * 0.75, c.z - lz * 0.75];
    for (const [p, q] of [[f, l1], [l1, bk], [bk, r1], [r1, f]]) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); quad(wv, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (q[0] - p[0]) / l, (q[1] - p[1]) / l, l, 0.15); }
  }
}
// crosswalk stripes: bars parallel to traffic, spread across the carriageway
G.xwalkSpots = [];   // (their middles: env.js lights them at night)
function zebra(e, s, len = 4) {
  const c = G.polyAt(e.pts, e.cum, s), [lx, lz] = G.leftOf(c.dx, c.dz); G.xwalkSpots.push([c.x, c.z]);
  for (let u = -e.W / 2 + 0.5; u <= e.W / 2 - 0.35; u += 0.9) quad(wv, c.x + lx * u, c.z + lz * u, c.dx, c.dz, len, 0.45);
}
for (const J of net.juncs) for (const o of J.ends) if (o.cross) zebra(o.e, o.end === 'a' ? o.e.s0 + 2.6 : o.e.s1 - 2.6);
for (const c of net.crossings) zebra(c.e, c.s);
// (in 300 m tiles, each skipped beyond the view like the roads under it: not one mesh across the whole map)
const mk = (arr, c) => {
  if (!arr.length) return;
  const mat = G.std(c, { roughness: 0.7, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), tiles = new Map();
  for (let i = 0; i < arr.length; i += 9) { const k = `${Math.floor(arr[i] / 300)}|${Math.floor(arr[i + 2] / 300)}`; if (!tiles.has(k)) tiles.set(k, []); const t = tiles.get(k); for (let j = 0; j < 9; j++) t.push(arr[i + j]); }
  for (const t of tiles.values()) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(t, 3)); g.computeVertexNormals();
    const m = new T.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 1; scene.add(m); G.lodAdd(m, 'chunk');
  }
};
mk(wv, 0xe8e7e1); mk(yv, 0xe8ab00);
const tomTex = G.tex(512, 256, (g, w, h) => { g.fillStyle = '#e8e7e1'; g.font = `900 150px ${G.JP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('止まれ', w / 2, h / 2 + 6); }, false);
const tomM = G.std(0xffffff, { map: tomTex, transparent: true, depthWrite: false, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
for (const t of G.tomare) {
  const p = G.polyAt(t.ln.pts, t.ln.cum, t.s), m = add(G.flat(Math.min(2.6, t.ln.e.lw * 0.95), 3.2), tomM, p.x, 0.02, p.z);
  m.rotation.y = G.face(p.dx, p.dz); m.receiveShadow = true; m.renderOrder = 2;
}
// manholes, a few per road
{
  const spots = [];
  for (const e of net.edges) for (let s = 12 + R() * 20; s < e.mlen - 8; s += 35 + R() * 30) { const p = G.polyAt(e.mid, e.midCum, s), [lx, lz] = G.leftOf(p.dx, p.dz), u = (R() - 0.5) * e.W * 0.5; spots.push([p.x + lx * u, p.z + lz * u]); }
  // (tiled by G.inst: one mesh over the whole map had the culling sphere of a single lid at the map's origin)
  const m4 = new T.Matrix4();
  for (const im of G.inst(new T.CircleGeometry(0.33, 16).rotateX(-PI / 2), G.std(0xffffff, { map: X.manhole, transparent: true, roughness: 0.5, metalness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }), spots, p => m4.makeTranslation(p[0], 0.014, p[1]), { cast: false, kind: 'small' })) im.renderOrder = 2;
}

// ---- rivers: sunken water between concrete banks
for (const w of M.water) {
  const pts = pairs(w), wid = w[0]; if (pts.length < 2) continue;
  const g = [], b = [];
  ribbon(g, pts, wid / 2, -wid / 2, -0.9, -0.9, 4, true);
  wallStrip(b, pts, wid / 2, -1.2, 0.05, false, 2); wallStrip(b, pts, -wid / 2, -1.2, 0.05, true, 2);
  G.merged(g, G.std(0x56717d, { roughness: 0.12, metalness: 0.35, envMapIntensity: 1.3 }));
  G.merged(b, G.std(0xa7a49c, { map: X.concrete, vertexColors: true }));
}

// ---- railway: ballast, sleepers, 1067 mm rails, an embankment up to the bridge, catenary poles
G.rail = [];
{
  const chains = M.rails.map(r => ({ ids: r.ids, br: !!r.br, sv: r.sv }));
  // join rail ways end-to-end into longer chains
  let joined = true;
  while (joined) {
    joined = false;
    for (let i = 0; i < chains.length && !joined; i++) for (let j = 0; j < chains.length && !joined; j++) {
      if (i === j) continue; const a = chains[i], b = chains[j];
      if (a.ids[a.ids.length - 1] === b.ids[0]) { a.ids = a.ids.concat(b.ids.slice(1)); a.brs = (a.brs || (a.br ? [[0, a.ids.length]] : [])); chains.splice(j, 1); joined = true; }
    }
  }
  const brNodes = new Set(); for (const r of M.rails) if (r.br) for (const k of r.ids) brNodes.add(k);
  const balG = [], embG = [], sleep = [], railG = [], deckG = [], piers = [], poles = [];
  for (const c of chains) {
    const pts = c.ids.map(k => [M.P[2 * k] / 10, M.P[2 * k + 1] / 10]), cum = G.polyLen(pts);
    if (cum[cum.length - 1] < 20) continue;
    const H = 6.8, ramp = 110, hb = c.ids.map(k => brNodes.has(k) ? H : 0);
    const h = pts.map((p, i) => { let m = hb[i]; for (let j = 0; j < pts.length; j++) if (hb[j]) m = Math.max(m, H - Math.abs(cum[j] - cum[i]) * H / ramp); return Math.max(0, m); });
    const heightAt = s => { let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const f = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1); return h[i - 1] + (h[i] - h[i - 1]) * Math.max(0, Math.min(1, f)); };
    const line = { pts, cum, len: cum[cum.length - 1], heightAt, main: !c.sv };
    G.rail.push(line);
    // resample every 4 m so ramps are smooth
    const rs = []; for (let s = 0; s <= line.len; s += 4) rs.push(s); if (rs[rs.length - 1] < line.len) rs.push(line.len);
    const rp = rs.map(s => { const p = G.polyAt(pts, cum, s); return [p.x, p.z]; }), ry = rs.map(heightAt);
    const L1 = G.polyOffset(rp, 1.7), R1 = G.polyOffset(rp, -1.7);
    const pos = [], uv = [], ep = [], eu = [];
    for (let i = 1; i < rp.length; i++) {
      const y0 = ry[i - 1] + 0.3, y1 = ry[i] + 0.3, v0 = rs[i - 1] / 3, v1 = rs[i] / 3;
      const q = [[L1[i - 1][0], y0, L1[i - 1][1], 0, v0], [R1[i - 1][0], y0, R1[i - 1][1], 1.1, v0], [L1[i][0], y1, L1[i][1], 0, v1], [R1[i][0], y1, R1[i][1], 1.1, v1]];
      for (const k of [0, 1, 2, 2, 1, 3]) { pos.push(q[k][0], q[k][1], q[k][2]); uv.push(q[k][3], q[k][4]); }
      // embankment sides (or bridge deck sides) down to the ground
      for (const [A, B, sg] of [[L1, 1, 1], [R1, -1, -1]]) {
        const a = A[i - 1], b = A[i], [lx, lz] = G.leftOf((rp[i][0] - rp[i - 1][0]) / 4 || 1e-6, (rp[i][1] - rp[i - 1][1]) / 4);
        const spread = sg * 1.6;
        const elev = ry[i - 1] > 2.5 && ry[i] > 2.5;
        const ga = elev ? [a[0], ry[i - 1] - 0.9, a[1]] : [a[0] + lx * spread * ry[i - 1], -0.02, a[1] + lz * spread * ry[i - 1]];
        const gb = elev ? [b[0], ry[i] - 0.9, b[1]] : [b[0] + lx * spread * ry[i], -0.02, b[1] + lz * spread * ry[i]];
        const qq = [[a[0], y0, a[1]], [b[0], y1, b[1]], ga, gb];
        for (const k of (sg > 0 ? [0, 2, 1, 1, 2, 3] : [0, 1, 2, 1, 3, 2])) { ep.push(...qq[k]); eu.push((qq[k][0] + qq[k][2]) / 3, qq[k][1] / 3); }
      }
      if (ry[i] > 2.5 && i % 6 === 0) piers.push([rp[i][0], rp[i][1], ry[i] - 0.9]);
    }
    balG.push(G.soup(pos, uv)); embG.push(G.soup(ep, eu));
    for (let s = 0.3; s < line.len; s += 0.62) { const p = G.polyAt(pts, cum, s); sleep.push([p.x, heightAt(s) + 0.38, p.z, Math.atan2(p.dx, p.dz)]); }
    for (const u of [0.535, -0.535]) {
      const P = G.polyOffset(rp, u), rpos = [];
      for (let i = 1; i < P.length; i++) {
        const a = P[i - 1], b = P[i], y0 = ry[i - 1] + 0.52, y1 = ry[i] + 0.52;
        const q = [[a[0] - 0.035 * 0, y0, a[1]], [b[0], y1, b[1]], [a[0], y0 - 0.12, a[1]], [b[0], y1 - 0.12, b[1]]];
        const [lx, lz] = G.leftOf((b[0] - a[0]) / 4 || 1e-6, (b[1] - a[1]) / 4), hw = 0.035;
        const top = [[a[0] + lx * hw, y0, a[1] + lz * hw], [a[0] - lx * hw, y0, a[1] - lz * hw], [b[0] + lx * hw, y1, b[1] + lz * hw], [b[0] - lx * hw, y1, b[1] - lz * hw]];
        for (const k of [0, 1, 2, 2, 1, 3]) rpos.push(...top[k]);
        for (const k of [0, 2, 1, 1, 2, 3]) rpos.push(...q[k]);
      }
      railG.push(G.soup(rpos));
    }
    for (let s = 20; s < line.len; s += 45) { const p = G.polyAt(pts, cum, s), [lx, lz] = G.leftOf(p.dx, p.dz); poles.push([p.x + lx * 2.6, p.z + lz * 2.6, heightAt(s), Math.atan2(p.dx, p.dz)]); }
  }
  G.merged(balG, G.std(0x9d978c, { map: X.earth, vertexColors: true, roughness: 1 }));
  G.merged(embG, G.std(0xb8b2a2, { map: X.earth, vertexColors: true, roughness: 1, side: T.DoubleSide }));
  G.merged(railG, G.std(0x7c7671, { metalness: 0.8, roughness: 0.35, side: T.DoubleSide }));
  const m4 = new T.Matrix4(), q = new T.Quaternion(), v = new T.Vector3(), sc = new T.Vector3(), up = new T.Vector3(0, 1, 0);
  // (tiled by G.inst: one mesh over the whole line had the culling sphere of a single sleeper at the map's origin)
  const inst = (geo, mat, list, fn, cast = true) => G.inst(geo, mat, list, fn, { cast });
  inst(new T.BoxGeometry(2.0, 0.14, 0.2), G.std(0x8f8a82, { roughness: 0.9 }), sleep, ([x, y, z, a]) => m4.compose(v.set(x, y, z), q.setFromAxisAngle(up, a), sc.set(1, 1, 1)), false);
  inst(new T.BoxGeometry(2.6, 1, 2.6), G.std(0xb4b2ab, { map: X.concrete }), piers, ([x, z, y]) => m4.compose(v.set(x, y / 2, z), q.identity(), sc.set(1, y, 1)));
  inst(new T.CylinderGeometry(0.13, 0.16, 7.2, 8).translate(0, 3.6, 0), G.std(0x8f9496, { metalness: 0.5, roughness: 0.5 }), poles, ([x, z, y, a]) => m4.compose(v.set(x, y, z), q.setFromAxisAngle(up, a), sc.set(1, 1, 1)));
  inst(new T.BoxGeometry(2.9, 0.12, 0.12).translate(-1.4, 6.6, 0), G.std(0x6e7376, { metalness: 0.5, roughness: 0.5 }), poles, ([x, z, y, a]) => m4.compose(v.set(x, y, z), q.setFromAxisAngle(up, a + PI / 2), sc.set(1, 1, 1)));
  // contact wire above the track centre
  const wires = [];
  for (const l of G.rail) for (let s = 0; s + 5 < l.len; s += 5) { const a = G.polyAt(l.pts, l.cum, s), b = G.polyAt(l.pts, l.cum, s + 5); wires.push(a.x, l.heightAt(s) + 5.6, a.z, b.x, l.heightAt(s + 5) + 5.6, b.z); }
  const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wires, 3)); scene.add(new T.LineSegments(wg, new T.LineBasicMaterial({ color: G.C(0x2a2b2d) })));
}

// ---- distant scenery: smooth layered Musashino/Okutama foothills in atmospheric haze, and Mt Fuji to the WSW
G.far = [];
{
  const mkRidge = (radius, hBase, hAmp, colTop, colBot, seedOff) => {
    const N = 180, pos = [], cols = [];
    const cT = G.C(colTop), cB = G.C(colBot), c = new T.Color();
    const hAt = a => hBase + hAmp * (0.45 * Math.sin(a * 5 + seedOff) + 0.3 * Math.sin(a * 11 + seedOff * 1.7) + 0.16 * Math.cos(a * 19 + seedOff * 2.3) + 0.09 * Math.sin(a * 31 + seedOff * 3.1));
    for (let i = 0; i < N; i++) {
      const a0 = i / N * PI * 2, a1 = (i + 1) / N * PI * 2;
      const h0 = Math.max(8, hAt(a0)), h1 = Math.max(8, hAt(a1)), yB = -14;
      const x0 = Math.cos(a0) * radius, z0 = Math.sin(a0) * radius, x1 = Math.cos(a1) * radius, z1 = Math.sin(a1) * radius;
      const q = [[x0, yB, z0, 0], [x1, yB, z1, 0], [x0, h0, z0, Math.min(1, h0 / (hBase + hAmp))], [x1, h1, z1, Math.min(1, h1 / (hBase + hAmp))]];
      for (const k of [0, 2, 1, 1, 2, 3]) {
        pos.push(q[k][0], q[k][1], q[k][2]);
        c.copy(cB).lerp(cT, q[k][3] * 0.85); cols.push(c.r, c.g, c.b);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, side: T.DoubleSide, fog: false }));
    m.renderOrder = -19; scene.add(m); G.far.push(m);
  };
  mkRidge(1820, 68, 46, 0x9bb2c7, 0xd4e0e8, 0.7);
  mkRidge(1640, 38, 26, 0x8ea4b5, 0xcfdce4, 2.4);

  // Mt Fuji: iconic concave volcanic profile with natural serrated snowline (雪渓)
  const fa = PI - 0.42, fr = 1760;
  const fuji = new T.Group(); fuji.position.set(Math.cos(fa) * fr, -10, Math.sin(fa) * fr); scene.add(fuji);
  const fPos = [], fCol = [], segR = 64, segH = 18, H = 195;
  const cBase = G.C(0xd2dfe7), cMid = G.C(0x88a0ba), cSnow = G.C(0xf4f7fb), tmp = new T.Color();
  const rOf = t => 24 + 385 * Math.pow(1 - t, 1.62);
  for (let j = 0; j < segH; j++) {
    const t0 = j / segH, t1 = (j + 1) / segH, y0 = t0 * H, y1 = t1 * H, r0 = rOf(t0), r1 = rOf(t1);
    for (let i = 0; i < segR; i++) {
      const a0 = i / segR * PI * 2, a1 = (i + 1) / segR * PI * 2;
      const colAt = (t, a) => {
        const snowLine = 0.68 + 0.055 * Math.sin(a * 7 + 0.5) + 0.035 * Math.cos(a * 13);
        if (t > snowLine) return tmp.copy(cMid).lerp(cSnow, Math.min(1, (t - snowLine) / 0.09)).clone();
        return tmp.copy(cBase).lerp(cMid, Math.pow(t / snowLine, 0.85)).clone();
      };
      const q = [
        [Math.cos(a0) * r0, y0, Math.sin(a0) * r0, colAt(t0, a0)],
        [Math.cos(a1) * r0, y0, Math.sin(a1) * r0, colAt(t0, a1)],
        [Math.cos(a0) * r1, y1, Math.sin(a0) * r1, colAt(t1, a0)],
        [Math.cos(a1) * r1, y1, Math.sin(a1) * r1, colAt(t1, a1)]
      ];
      for (const k of [0, 2, 1, 1, 2, 3]) { fPos.push(q[k][0], q[k][1], q[k][2]); fCol.push(q[k][3].r, q[k][3].g, q[k][3].b); }
    }
  }
  const fg = new T.BufferGeometry();
  fg.setAttribute('position', new T.Float32BufferAttribute(fPos, 3));
  fg.setAttribute('color', new T.Float32BufferAttribute(fCol, 3));
  const fm = new T.Mesh(fg, new T.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, side: T.DoubleSide, fog: false }));
  fm.renderOrder = -18; fuji.add(fm); G.far.push(fm);

  // the town going on past the edge of the map: seamless photo skylines (textures/far_city_*.webp) on a ring 1450 m out,
  // in front of the hills. Unflipped (edges are cross-faded in tools/textures.py so there is no mirror-symmetry seam),
  // shifted off cardinal road axes, and lowered slightly so rooftops sit naturally on the horizon
  const RR = 1450, SEG = 11, PH = 0.19;
  for (let i = 0; i < SEG; i++) {
    const hills = i === 7, tex = X.far[hills ? 1 : 0], ar = hills ? 223 / 1344 : 210 / 1344;
    const a0 = PH + i / SEG * PI * 2, a1 = PH + (i + 1) / SEG * PI * 2, H = (a1 - a0) * RR * ar, yB = hills ? -9 : -13, N = 12, pos = [], uv = [];
    for (let k = 0; k < N; k++) {
      const t0 = k / N, t1 = (k + 1) / N, b0 = a0 + (a1 - a0) * t0, b1 = a0 + (a1 - a0) * t1;
      const p0 = [Math.cos(b0) * RR, Math.sin(b0) * RR], p1 = [Math.cos(b1) * RR, Math.sin(b1) * RR];
      const q = [[p0, yB, t0, 0], [p1, yB, t1, 0], [p0, H + yB, t0, 1], [p1, H + yB, t1, 1]];
      for (const j of [0, 2, 1, 1, 2, 3]) { const [p, y, u, v] = q[j]; pos.push(p[0], y, p[1]); uv.push(u, v); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: tex, alphaTest: 0.48, side: T.DoubleSide, fog: false }));
    m.renderOrder = -17; scene.add(m); G.far.push(m);
  }
  for (const m of G.far) m.userData.base = m.material.color.clone();
}
}
