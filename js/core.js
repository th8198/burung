// Shared namespace, colour/material helpers, photo textures (textures/*.jpg, made from the PNG originals beside them) with painted fallbacks.
{
const T = THREE;
const G = window.G = window.G || {};
// the headless checks' hook (#shot=…): only on this computer, never on the published site or in an app
G.devHost = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
G.dev = G.devHost && /[#&]shot=/.test(location.hash);
let seed = 20261208;
const R = G.rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
G.time = 0;
G.JP = '"Yu Gothic","YuGothic","Hiragino Sans","Meiryo","Noto Sans JP","M PLUS 1p",sans-serif';
G.sunDir = new T.Vector3(-0.5, 0.62, 0.6).normalize();

G.C = h => new T.Color(h).convertSRGBToLinear();
G.std = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: G.C(c), roughness: 0.85, metalness: 0, envMapIntensity: 0.85 }, o || {}));
G.basic = (c, o) => new T.MeshBasicMaterial(Object.assign({ color: G.C(c) }, o || {}));
G.tex = (w, h, fn, wrap = true) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 16;
  if (wrap) t.wrapS = t.wrapT = T.RepeatWrapping; return t;
};
G.dataTex = (w, h, fn, wrap = true) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.anisotropy = 16;
  if (wrap) t.wrapS = t.wrapT = T.RepeatWrapping; return t;
};
const noise = G.noise = (g, w, h, n, lo, hi, s, a = 1, tint = [0, 0, 0]) => {
  for (let k = 0; k < n; k++) { const v = lo + R() * (hi - lo) | 0, z = s * (0.5 + R()); g.fillStyle = `rgba(${v + tint[0]},${v + tint[1]},${v + tint[2]},${a})`; g.fillRect(R() * w, R() * h, z, z); }
};
const blot = G.blot = (g, w, h, n, colA, colB, r0, r1) => {
  for (let k = 0; k < n; k++) { const x = R() * w, y = R() * h, r = r0 + R() * (r1 - r0), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, R() < 0.5 ? colA : colB); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
};
// vertex colour on a geometry, so merged meshes can be tinted per building
G.paint = (g, col) => {
  const c = G.C(col ?? 0xffffff), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new T.BufferAttribute(a, 3)); return g;
};
// box with world-scaled UVs (tile tu x tv metres), non-indexed for merging
G.box = (w, h, d, x, y, z, tu, tv, col) => {
  const g = new T.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tu, uv.getY(i) * dims[f][1] / (f === 2 || f === 3 ? tu : tv)); }
  g.translate(x, y, z); return G.paint(g.toNonIndexed(), col);
};
G.prep = (g, col) => { g = g.index ? g.toNonIndexed() : g; if (!g.attributes.uv) g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); if (g.attributes.uv2) g.deleteAttribute('uv2'); return G.paint(g, col); };
G.merged = (geos, mat, opt = {}) => {
  geos = geos.filter(Boolean); if (!geos.length) return null;
  const m = new T.Mesh(T.BufferGeometryUtils.mergeBufferGeometries(geos), mat);
  m.castShadow = !!opt.cast; m.receiveShadow = opt.recv !== false; if (opt.order !== undefined) m.renderOrder = opt.order;
  (opt.parent || G.scene).add(m);
  // static and local (not one mesh across the whole map): skipped when far away
  m.geometry.computeBoundingSphere(); const r = m.geometry.boundingSphere.radius;
  if (r < 400) G.lodAdd(m, opt.kind || (r < 60 ? 'small' : 'chunk'));
  return m;
};

// ---- how much to draw. Profiles per quality setting; 'auto' picks the phone profile on touch devices and lets
// the resolution follow the frame rate. draw: how far (m) tiles of each kind are drawn; lod: up to where tree
// crowns keep their finest and their middle detail; view: fog distance (chunks further than that are skipped)
G.mobile = matchMedia('(pointer: coarse)').matches || /[#&]mobile=1/.test(location.hash);   // (#mobile=1: headless checks)
G.PROFILES = {
  high: { dpr: [1, 2], shadow: 4096, sfr: 68, sEvery: 1, soft: true, bloom: true, mEvery: 1, mFar: 300, view: 1300, draw: { tree: 1100, prop: 700, small: 650 }, lod: [110, 320], aniso: 16, bump: true },
  medium: { dpr: [1, 1.35], shadow: 2048, sfr: 80, sEvery: 1, soft: true, bloom: true, mEvery: 1, mFar: 250, view: 1300, draw: { tree: 800, prop: 550, small: 500 }, lod: [80, 250], aniso: 8, bump: true },
  phone: { dpr: [0.7, 1.5], shadow: 1024, sfr: 45, sEvery: 2, soft: false, bloom: false, mEvery: 2, mFar: 150, view: 600, draw: { tree: 300, prop: 220, small: 250 }, lod: [-1, 70], aniso: 4, bump: false },
  low: { dpr: [0.85, 0.85], shadow: 0, sfr: 45, sEvery: 2, soft: false, bloom: false, mEvery: 2, mFar: 120, view: 600, draw: { tree: 300, prop: 220, small: 250 }, lod: [-1, 50], aniso: 2, bump: false }
};
let profQ = null, prof = null;
G.profile = () => {
  const q = G.settings ? G.settings.quality : 'auto';
  if (q !== profQ) { profQ = q; prof = q === 'auto' ? (G.mobile ? { ...G.PROFILES.phone, dyn: 30 } : { ...G.PROFILES.high, dyn: 45 }) : G.PROFILES[q] || G.PROFILES.high; }
  return prof;
};
// far things: a tile further from the camera than its kind's draw distance is moved to a layer no camera draws
// (so a game's own show/hide of the same object still works); tree tiles also swap in lighter crowns
const lodItems = [];
G.lodAdd = (m, kind, lods) => {
  const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
  m.updateMatrixWorld(true); m.userData.lodKind = kind;
  lodItems.push({ m, kind, c: g.boundingSphere.center.clone().applyMatrix4(m.matrixWorld), r: g.boundingSphere.radius, lods, cur: 0, off: false });
};
// small decorations seen by the main view (and the back monitor) only, not by the mirrors (layer 4): a mirror draws
// the road, the buildings, the people, bicycles and cars, at less cost
G.noMirror = ms => { for (const m of [].concat(ms || [])) if (m) { m.userData.layer = 4; m.layers.set(4); } return ms; };
G.lodUpdate = pos => {
  G.breeze.value=G.time;
  G.trafficDetail?.(pos);
  const p = G.profile(), compact=p===G.PROFILES.low || p===G.PROFILES.phone || p.dyn===30;
  const trim=compact?(p.shadow?78:48):185, planting=compact?(p.shadow?54:34):115;
  for (const it of lodItems) {
    const d = Math.max(0, it.c.distanceTo(pos) - it.r), off = d > (it.kind==='detail'?trim:it.kind==='verge'?planting:it.kind==='parked'?(compact?123:310):it.kind === 'chunk' ? p.view + 60 : p.draw[it.kind] || 1e9);
    if (off !== it.off) { it.off = off; it.m.layers.set(off ? 2 : it.m.userData.layer || 0); }
    if (it.lods && !off) { const k = it.kind==='tree' && compact ? (d<planting&&p.shadow?1:2) : d < p.lod[0] ? 0 : d < p.lod[1] ? 1 : 2; if (k !== it.cur) { it.cur = k; it.m.geometry = it.lods[k]; } }
  }
};
// instanced copies of one shape, in 200 m tiles that share the shape's buffers, so tiles off screen or far away
// are skipped; fn(item) returns the copy's matrix; opt.lods: lighter versions of the shape, swapped in by distance
G.inst = (geo, mat, list, fn, opt = {}) => {
  if (!list.length) return [];
  const tile=opt.tile||200;
  const all = new Float32Array(list.length * 16), tiles = new Map(), col = new T.Color();
  list.forEach((b, i) => { fn(b).toArray(all, i * 16); const k = `${Math.floor(all[i * 16 + 12] / tile)}|${Math.floor(all[i * 16 + 14] / tile)}`; if (!tiles.has(k)) tiles.set(k, []); tiles.get(k).push(i); });
  const share = (base, sphere) => {
    const g = new T.BufferGeometry(); for (const n in base.attributes) g.setAttribute(n, base.attributes[n]);
    if (base.index) g.setIndex(base.index); for (const gr of base.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
    g.boundingSphere = sphere; return g;
  };
  const out = [];
  for (const idx of tiles.values()) {
    let x0 = 1e9, z0 = 1e9, y0 = 1e9, x1 = -1e9, z1 = -1e9, y1 = -1e9;
    for (const i of idx) { const x = all[i * 16 + 12], y = all[i * 16 + 13], z = all[i * 16 + 14]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const sphere = new T.Sphere(new T.Vector3((x0 + x1) / 2, (y0 + y1) / 2 + 3, (z0 + z1) / 2), Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + (opt.margin || 15));
    const lods = opt.lods ? opt.lods.map(l => share(l, sphere)) : null;
    const im = new T.InstancedMesh(lods ? lods[0] : share(geo, sphere), mat, idx.length);
    idx.forEach((i, k) => { im.instanceMatrix.array.set(all.subarray(i * 16, i * 16 + 16), k * 16); if (list[i].c !== undefined) im.setColorAt(k, col.copy(G.C(list[i].c))); });
    // values each copy's shader reads (which picture of an atlas, ...): opt.attrs [{ name, size, get(item) }]
    for (const a of opt.attrs || []) { const arr = new Float32Array(idx.length * a.size); idx.forEach((i, k) => arr.set(a.get(list[i]), k * a.size)); const attr = new T.InstancedBufferAttribute(arr, a.size); for(const g of lods || [im.geometry])g.setAttribute(a.name,attr); }
    if (opt.depth) im.customDepthMaterial = opt.depth;
    // (three r128 leaves an InstancedMesh out of frustum culling; each tile here has its own true bounding sphere)
    im.frustumCulled = true; im.castShadow = opt.cast !== false; im.receiveShadow = true; (opt.parent || G.scene).add(im);
    G.lodAdd(im, opt.kind || 'prop', lods); out.push(im);
  }
  return out;
};
// ---- photo cut-outs standing up (trees, shrubs): one quad each (G.SPRITE_GEO), turned about its upright to face the
// camera, and in the shadow pass the sun, so the shadow is the whole tree. aRect picks the picture in the atlas
// (u0, v0, u1, v1; mirrored when u1 < u0); the instance matrix holds the foot of the trunk and the width / height.
// The normal bends round the crown, so a tree has a lit side and a shade side. (The camera is found from
// modelViewMatrix: the shadow pass sets no cameraPosition for depth materials.)
G.breeze={value:0};
const SPRITE_FN = `
uniform float breeze;
attribute vec4 aRect;
void bbFrame(out vec3 C, out vec3 S, out vec3 to, out vec3 right) {
  S = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  C = instanceMatrix[3].xyz;
  mat3 r = mat3(modelViewMatrix); vec3 t = modelViewMatrix[3].xyz;
  vec3 cam = -vec3(dot(r[0], t), dot(r[1], t), dot(r[2], t));
  to = cam - C; to.y = 0.0; to = dot(to, to) > 1e-6 ? normalize(to) : vec3(0.0, 0.0, 1.0);
  right = vec3(to.z, 0.0, -to.x);
}`;
const spritePatch = (sh, lit) => {
  sh.uniforms.breeze=G.breeze;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + SPRITE_FN)
    .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_UV\n\tvUv = mix(aRect.xy, aRect.zw, uv);\n#endif')
    .replace('#include <begin_vertex>', 'vec3 bC, bS, bTo, bR; bbFrame(bC, bS, bTo, bR);\nvec3 transformed = vec3(bR.x * position.x, position.y, bR.z * position.x);' +
      // the shadow card stands half its width back from the sun, so the card the camera sees never falls in its own shade
      `
      float smallPlant=1.-smoothstep(.48,1.6,bS.y);
      float crown=smoothstep(.25, .58,position.y)*(1.-smoothstep(.72,1.,position.y));
      transformed+=bTo*(1.-4.*position.x*position.x)*crown*.108;
      float ripple = sin(breeze*(1.37+smallPlant)+bC.x*.63+bC.z*.78+position.x*2.);
      transformed+=bR*position.y*position.y*(.009+smallPlant*.073)*ripple;
      ` + (lit ? '' : '\ntransformed -= bTo * 0.36;'));
  if(lit)sh.vertexShader=sh.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
    #ifdef USE_INSTANCING_COLOR
      vColor.xyz*=mix(vec3(.5,.54,.6),vec3(1.09,1.06,.96),smoothstep(0.,.75,position.y));
    #endif`);
  // (scaled by the copy's size here, so the instance matrix's scaling of normals leaves the direction as it is)
  if (lit) sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>',
    'vec3 nC, nS, nTo, nR; bbFrame(nC, nS, nTo, nR);\nvec3 objectNormal = normalize(nTo * 0.6 + nR * position.x * 1.2 + vec3(0.0, (position.y - 0.45) * 0.9, 0.0)) * nS;');
  // mipmaps thin the leaves with distance: lift the alpha a little before the cut
  sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', 'diffuseColor.a = clamp(diffuseColor.a * 1.6, 0.0, 1.0);\n#include <alphatest_fragment>');
};
G.SPRITE_GEO = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0);
G.spriteMats = map => {
  const m = G.std(0xffffff, { map, alphaTest: 0.5, side: T.DoubleSide, roughness: 0.92, metalness: 0, envMapIntensity: 0.45 });
  m.onBeforeCompile = sh => spritePatch(sh, true); m.customProgramCacheKey = () => 'sprite';
  const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map, alphaTest: 0.5, side: T.DoubleSide });
  d.onBeforeCompile = sh => spritePatch(sh, false); d.customProgramCacheKey = () => 'spriteDepth';
  return [m, d];
};
const canopyLods=[new T.PlaneGeometry(1,1,5,6),new T.PlaneGeometry(1,1,3,3)].map(g=>g.translate(0,.5,0)).concat(G.SPRITE_GEO);
// trees: { x, z, y, sp (species in G.TREE_ATLAS), h (height), flip, c (tint) } -> instanced sprites in 200 m tiles
G.spriteTrees = (list, opt = {}) => {
  if (!list.length) return [];
  if (!G.treeMats) G.treeMats = G.spriteMats(G.T.trees);
  const A = G.TREE_ATLAS, m4 = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), s = new T.Vector3();
  return G.inst(G.SPRITE_GEO, G.treeMats[0], list, t => m4.compose(p.set(t.x, t.y || 0, t.z), q, s.set(t.h * A[t.sp][4], t.h, t.h * A[t.sp][4])), {
    kind: opt.kind || 'tree', cast: opt.cast !== false, parent: opt.parent, depth: G.treeMats[1],
    margin: opt.margin||20, tile:opt.tile, lods:opt.kind?null:canopyLods,
    attrs: [{ name: 'aRect', size: 4, get: t => { const r = A[t.sp]; return t.flip ? [r[2], r[1], r[0], r[3]] : [r[0], r[1], r[2], r[3]]; } }]
  });
};

// raw triangle soup -> geometry: pos [x,y,z,...], uv [u,v,...], optional colour per vertex
G.soup = (pos, uv, col) => {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv || new Array(pos.length / 3 * 2).fill(0), 2));
  g.computeVertexNormals(); return G.paint(g, col);
};
// chunked merge: one mesh per 300 m tile (opt.tile) so frustum culling keeps the draw cheap; opt.kind: the draw
// distance its tiles keep (G.lodAdd), for small things that need not be drawn as far as the buildings
// (The tiles never change, and nothing reads their points again: once a tile is on the graphics card the page lets its
// own copy go. The town drawn so far would otherwise be held twice, some 300 MB, which a phone can ill spare. Should
// the card lose them, the page loads again: main.js, webglcontextrestored)
const NONE = new Float32Array(0), sent = function () { this.array = NONE; };
G.chunked = (list, mat, opt = {}) => {
  const tiles = new Map(), size = opt.tile || 300;
  for (const g of list) { if (!g) continue; g.computeBoundingSphere(); const c = g.boundingSphere.center, k = `${Math.floor(c.x / size)}|${Math.floor(c.z / size)}`; if (!tiles.has(k)) tiles.set(k, []); tiles.get(k).push(g); }
  const out = []; for (const geos of tiles.values()) out.push(G.merged(geos, mat, opt));
  for (const m of out) for (const a of Object.values(m.geometry.attributes)) a.onUpload(sent);
  return out;
};

// ---- photo textures from textures/*.jpg, with auto-derived PBR bump & roughness maps and painted fallbacks
const X = G.T = {};
function buildPbrMaps(srcImg, kind, bumpTex, roughTex) {
  if (!bumpTex && !roughTex) return;
  const S = 256, sc = document.createElement('canvas'); sc.width = sc.height = S;
  const sg = sc.getContext('2d'); sg.drawImage(srcImg, 0, 0, S, S);
  let sd; try { sd = sg.getImageData(0, 0, S, S).data; } catch (e) { return; }
  if (bumpTex) {
    const bc = bumpTex.image, bg = bc.getContext('2d'), bd = bg.createImageData(S, S), d = bd.data;
    for (let i = 0; i < S * S; i++) {
      const p = i * 4, lum = (sd[p] * 0.299 + sd[p + 1] * 0.587 + sd[p + 2] * 0.114) | 0;
      d[p] = d[p + 1] = d[p + 2] = lum; d[p + 3] = 255;
    }
    bg.putImageData(bd, 0, 0); bumpTex.needsUpdate = true;
  }
  if (roughTex) {
    const rc = roughTex.image, rg = rc.getContext('2d'), rd = rg.createImageData(S, S), d = rd.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S, i = (y * S + x) * 4;
      const r = sd[i], g = sd[i + 1], b = sd[i + 2], lum = r * 0.299 + g * 0.587 + b * 0.114;
      let rv = 228; // default matte wall ~0.89
      if (kind === 'house') {
        const inWin = u > 0.27 && u < 0.73 && v > 0.24 && v < 0.74;
        if (inWin) rv = lum < 165 || b > r + 6 ? 26 : lum > 215 ? 95 : 46;
        else rv = Math.max(195, Math.min(242, 232 - (lum - 210) * 0.35));
      } else if (kind === 'apt') {
        const inDoor = u > 0.24 && u < 0.76 && v > 0.16 && v < 0.91;
        const inRail = u > 0.79 && u < 0.95 && v >= 0.69 && v < 0.91;
        if (inDoor) rv = lum < 155 ? 24 : 58;
        else if (inRail) rv = b >= r - 6 && lum > 135 ? 64 : 165;
        else rv = 224;
      } else if (kind === 'office') {
        const inBand = v > 0.12 && v < 0.88;
        const coolOrDark = (b > r + 4 && lum < 195) || lum < 145;
        if (inBand && coolOrDark) rv = 22;
        else if (inBand && lum < 178 && Math.abs(r - b) < 14) rv = 48;
        else rv = 220;
      } else if (kind === 'shop') {
        const inGlass = v > 0.06 && v < 0.91;
        const frame = Math.abs(r - g) < 10 && Math.abs(g - b) < 12 && lum > 155 && lum < 218;
        rv = inGlass ? (frame ? 90 : 20) : 205;
      } else if (kind === 'asphalt') {
        rv = Math.max(175, Math.min(246, 236 - (lum - 85) * 0.45));
      } else if (kind === 'roof') {
        rv = Math.max(115, Math.min(205, 172 - (lum - 110) * 0.4));
      } else if (kind === 'house2') {
        // dark ribbed metal siding (half matte) round one black-framed frosted window
        rv = lum > 150 ? 40 : lum < 40 ? 120 : 150;
      } else if (kind === 'shutter') {
        // a closed roll-up shutter of painted steel, a glass door at the right end, a plain wall band along the top
        rv = u > 0.82 && v > 0.12 && v < 0.88 ? (lum < 120 ? 25 : 70) : v < 0.1 ? 215 : 135;
      }
      d[i] = d[i + 1] = d[i + 2] = rv | 0; d[i + 3] = 255;
    }
    rg.putImageData(rd, 0, 0); roughTex.needsUpdate = true;
  }
}
const blankMap = (val, wrap = true) => G.dataTex(256, 256, (g, w, h) => { g.fillStyle = `rgb(${val},${val},${val})`; g.fillRect(0, 0, w, h); }, wrap);
G.photo = (file, avg, fallback, opt = {}) => {
  if (typeof opt === 'number') opt = { tileU: opt };
  const wrap = opt.wrap !== false;
  const t = new T.Texture();
  if (wrap) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.encoding = T.sRGBEncoding; t.anisotropy = 16;
  const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = avg; g.fillRect(0, 0, 4, 4);
  t.image = c; t.needsUpdate = true; t.userData = { tileU: opt.tileU || 1, tileV: opt.tileV || 1 };
  if (opt.bump) t.bump = blankMap(128, wrap);
  if (opt.rough) t.rough = blankMap(225, wrap);
  const finish = img => { t.image = img; t.needsUpdate = true; buildPbrMaps(img, opt.pbr, t.bump, t.rough); if (opt.onload) opt.onload(t, img); };
  const useFallback = () => { if (!fallback) return; const f = fallback(); finish(f.image); };
  if (location.protocol === 'file:') { G.noPhotos = true; useFallback(); }
  else { const im = new Image(); im.onload = () => finish(im); im.onerror = useFallback; im.src = (G.texBase || '') + 'textures/' + file; }
  return t;
};
const paintAsphalt = () => G.tex(512, 512, (g, w, h) => { g.fillStyle = '#4a4d51'; g.fillRect(0, 0, w, h); blot(g, w, h, 40, 'rgba(30,32,35,.22)', 'rgba(115,117,120,.12)', 30, 120); noise(g, w, h, 30000, 50, 100, 1.5, 0.8); });
X.asphalt = G.photo('asphalt.jpg', '#55575a', paintAsphalt, { bump: true, rough: true, pbr: 'asphalt' });
X.walk = G.photo('sidewalk.jpg', '#a9a59c', () => G.tex(256, 256, (g, w, h) => { g.fillStyle = '#aaa59b'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(70,66,60,.6)'; for (let k = 0; k <= 8; k++) { g.fillRect(k * 32 - 1, 0, 2, h); g.fillRect(0, k * 32 - 1, w, 2); } noise(g, w, h, 6000, 100, 205, 1.4, 0.3); }), { bump: true });
X.district = G.photo('district.webp','#b9ae9e',null,{wrap:false});
X.arcade = G.photo('arcade.webp','#aa9984',null,{wrap:false});
X.house = G.photo('facade-ivory.webp', '#e6e3dc', () => G.tex(256, 192, (g, w, h) => { g.fillStyle = '#f0eee8'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, y, w, 2); } g.fillStyle = '#9da3a8'; g.fillRect(76, 54, 104, 82); g.fillStyle = '#5f7080'; g.fillRect(82, 60, 92, 70); }), { bump: true, rough: true, pbr: 'house' });
X.apt = G.photo('facade-balcony.webp', '#b9b3aa', () => G.tex(256, 192, (g, w, h) => { g.fillStyle = '#d8d2c8'; g.fillRect(0, 0, w, h); g.fillStyle = '#4f5d68'; g.fillRect(78, 36, 100, 70); g.fillStyle = '#c9cdd0'; g.fillRect(0, 104, w, 66); g.fillStyle = '#a7a7a2'; g.fillRect(0, 170, w, 22); }), { bump: true, rough: true, pbr: 'apt' });
X.roof = G.photo('roof.jpg', '#6b6f75', () => G.tex(256, 256, (g, w, h) => { g.fillStyle = '#7d8085'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y, w, 3); } for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x, 0, 2, h); } }), { bump: true, rough: true, pbr: 'roof' });
X.block = G.photo('block_wall.jpg', '#9b9a95', () => G.tex(256, 128, (g, w, h) => { g.fillStyle = '#8f8d87'; g.fillRect(0, 0, w, h); for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { g.fillStyle = '#a9a7a1'; g.fillRect(x * 51 + 2, y * 25.6 + 2, 47, 22); } }), { bump: true });
X.grass = G.photo('grass.jpg', '#5b7f3c', () => G.tex(256, 256, (g, w, h) => { g.fillStyle = '#5f8a3c'; g.fillRect(0, 0, w, h); noise(g, w, h, 12000, 40, 120, 1.5, 0.45, [10, 50, -20]); }));
X.leaf = G.photo('leaves.jpg', '#3f6a2e', () => G.tex(128, 128, (g, w, h) => { g.fillStyle = '#4c7a34'; g.fillRect(0, 0, w, h); noise(g, w, h, 4000, 30, 130, 3, 0.6, [10, 55, -15]); }));
X.paddy = G.photo('paddy.jpg', '#7e8a5c', () => G.tex(256, 256, (g, w, h) => { g.fillStyle = '#9b8f6e'; g.fillRect(0, 0, w, h); g.fillStyle = '#6f9a43'; g.fillRect(8, 8, w - 16, h - 16); }));
X.earth = G.photo('yard.jpg', '#7d7b74', () => G.tex(256, 256, (g, w, h) => { g.fillStyle = '#8a857a'; g.fillRect(0, 0, w, h); noise(g, w, h, 15000, 80, 170, 1.6, 0.5); }), { bump: true });
// the second photo set: gravel parking, vacant lots and concrete driveways, the gutter along small streets, utility
// poles, the cabin (dashboard, trims, headliner) and a dark metal-siding house; trees and the far skylines are cut-outs
const noisy = (c, lo, hi) => () => G.tex(256, 256, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); noise(g, w, h, 12000, lo, hi, 1.4, 0.5); });
X.gravel = G.photo('ground_gravel.jpg', '#7f7e79', noisy('#7f7e79', 70, 165), { bump: true });
X.vacant = G.photo('ground_vacant.jpg', '#8d7f65', noisy('#8d7f65', 80, 150), { bump: true });
X.slab = G.photo('ground_concrete.jpg', '#b5b2aa', noisy('#b5b2aa', 150, 210), { bump: true });
X.gutter = G.photo('gutter.jpg', '#8a8984', noisy('#8a8984', 90, 170), { bump: true });
X.pole = G.photo('pole_concrete.jpg', '#aaa9a2', noisy('#aaa9a2', 140, 200), { bump: true });
X.dash = G.photo('int_dash.jpg', '#2c2e32', noisy('#2c2e32', 30, 60), { bump: true });
X.trimTex = G.photo('int_trim.jpg', '#b8b4ac', noisy('#b8b4ac', 160, 200));
X.lining = G.photo('int_headliner.jpg', '#c3bcaf', noisy('#c3bcaf', 170, 205));
X.house2 = G.photo('facade-graphite.webp', '#3d3f42', () => G.tex(256, 192, (g, w, h) => { g.fillStyle = '#3d3f42'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 8) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, 0, 2, h); } g.fillStyle = '#16181a'; g.fillRect(92, 62, 72, 60); g.fillStyle = '#c9ced1'; g.fillRect(96, 66, 64, 52); }), { bump: true, rough: true, pbr: 'house2' });
// (transparent until loaded; on a file:// page there are none, and props.js keeps the drawn trees)
X.trees = G.photo('trees.webp', 'rgba(0,0,0,0)', null, { wrap: false });
X.far = ['far_city_1.webp', 'far_city_2.webp'].map(f => { const t = G.photo(f, 'rgba(0,0,0,0)', null); t.wrapT = T.ClampToEdgeWrapping; return t; });
// where each picture sits in trees.webp (u0, v0, u1, v1 and width / height), as tools/textures.py prints it
G.TREE_ATLAS = { ichou_1: [0.0, 0.67285, 0.15967, 1.0, 0.4881], ichou_2: [0.16357, 0.67285, 0.31738, 1.0, 0.4701], keyaki_1: [0.32129, 0.67285, 0.60205, 1.0, 0.8582], matsu: [0.60596, 0.67285, 0.92188, 1.0, 0.9657], sakura: [0.0, 0.3418, 0.44385, 0.66895, 1.3567], kusunoki: [0.44775, 0.3418, 0.79639, 0.66895, 1.0657], tsutsuji: [0.0, 0.01074, 0.63281, 0.33789, 1.9343] };

// The original sheets occupy the upper left 1536 square. The tree and
// understory strips have transparent padding to isolate their mip levels.
for(const r of Object.values(G.TREE_ATLAS)){
  r[0]*=.75;r[2]*=.75;r[1]=.25+.75*r[1];r[3]=.25+.75*r[3];
}
for(const [j,sp] of ['blossom','zelkova','maple','camphor'].entries()){
  G.TREE_ATLAS[sp]=[1550/2048,1-(377+j*384)/2048,2034/2048,1-(7+j*384)/2048,[1.265,1.13,1.33,1.24][j]];
}
for(const [j,sp] of ['plume','daisy','azalea','nandina'].entries()){
  G.TREE_ATLAS[sp]=[(12+j*512)/2048,1-1890/2048,(500+j*512)/2048,1-1560/2048,[1.54,1.53,1.85,1.54][j]];
}
// the ground between roads and buildings: gravel (drawn at its own size, about 2.75 m to a picture, 22 m to a repeat)
// with soft patches of weedy soil and lawn and a few concrete driveway slabs; painted the old way on a file:// page
X.lot = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 16;
  const paintBase = () => {
    g.fillStyle = '#b4afa4'; g.fillRect(0, 0, 1024, 1024);
    blot(g, 1024, 1024, 36, 'rgba(84,80,72,.2)', 'rgba(235,232,224,.12)', 50, 190);
    noise(g, 1024, 1024, 28000, 115, 200, 1.4, 0.32);
    g.fillStyle = 'rgba(72,69,63,.22)';
    for (let k = 0; k < 6; k++) { const p = (k + 0.5) * (1024 / 6) | 0; g.fillRect(p, 0, 2, 1024); g.fillRect(0, p, 1024, 2); }
  };
  paintBase();
  // its own random numbers: the pictures arrive later, and the town's layout must not depend on when
  const LR = (() => { let s = 90217; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
  const around = (x, y, r, f) => { for (const ox of [-1024, 0, 1024]) for (const oy of [-1024, 0, 1024]) if (!(x + ox + r < -40 || x + ox - r > 1064 || y + oy + r < -40 || y + oy - r > 1064)) f(x + ox, y + oy); };
  const softPatch = (img, n, r0, r1) => {
    const sc = document.createElement('canvas'); sc.width = sc.height = 384; const sg = sc.getContext('2d');
    for (let k = 0; k < n; k++) {
      const x = LR() * 1024, y = LR() * 1024, rx = r0 + LR() * (r1 - r0), ry = r0 + LR() * (r1 - r0), rot = LR() * 3.14;
      sg.globalCompositeOperation = 'source-over'; sg.clearRect(0, 0, 384, 384);
      sg.drawImage(img, 0, 0, 384, 384);
      sg.globalCompositeOperation = 'destination-in';
      const mg = sg.createRadialGradient(192, 192, 36, 192, 192, 186);
      mg.addColorStop(0, 'rgba(0,0,0,0.92)'); mg.addColorStop(0.55, 'rgba(0,0,0,0.68)'); mg.addColorStop(1, 'rgba(0,0,0,0)');
      sg.fillStyle = mg; sg.fillRect(0, 0, 384, 384);
      around(x, y, Math.max(rx, ry), (px, py) => { g.save(); g.translate(px, py); g.rotate(rot); g.drawImage(sc, -rx, -ry, rx * 2, ry * 2); g.restore(); });
    }
  };
  // concrete driveway slabs: the slab photo at 256 px (5.5 m) to a picture, with a thin dark joint round each slab
  const slabs = (img, n) => {
    const pat = g.createPattern(img, 'repeat'); if (pat.setTransform) pat.setTransform(new DOMMatrix().scale(256 / img.naturalWidth));
    for (let k = 0; k < n; k++) {
      const x = LR() * 1024, y = LR() * 1024, w = 110 + LR() * 150, h = 150 + LR() * 140, rot = LR() < 0.5 ? 0 : Math.PI / 2;
      around(x, y, Math.max(w, h) / 2 + 4, (px, py) => {
        g.save(); g.translate(px, py); g.rotate(rot);
        g.fillStyle = 'rgba(40,38,34,.35)'; g.fillRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4);
        g.fillStyle = pat; g.fillRect(-w / 2, -h / 2, w, h); g.restore();
      });
    }
  };
  if (location.protocol !== 'file:') {
    const names = ['ground_gravel.jpg', 'ground_vacant.jpg', 'grass.jpg', 'ground_concrete.jpg'], ims = names.map(() => new Image()); let n = 0;
    const ok = im => im.naturalWidth > 0;
    const done = () => {
      if (++n < ims.length) return;
      const [gravel, vacant, grass, slab] = ims;
      if (ok(gravel)) for (let x = 0; x < 1024; x += 128) for (let y = 0; y < 1024; y += 128) g.drawImage(gravel, x, y, 128, 128);
      if (ok(vacant)) softPatch(vacant, 16, 90, 220);
      if (ok(grass)) softPatch(grass, 14, 70, 170);
      if (ok(slab)) slabs(slab, 7);
      t.needsUpdate = true;
    };
    ims.forEach((im, i) => { im.onload = im.onerror = done; im.src = (G.texBase || '') + 'textures/' + names[i]; });
  } else {
    blot(g, 1024, 1024, 24, 'rgba(92,126,62,.52)', 'rgba(118,112,98,.45)', 70, 180);
  }
  return t;
})();
// ---- commercial facades, vending machine & painted utility textures
X.concrete = G.tex(256, 256, (g, w, h) => { g.fillStyle = '#b9b7b0'; g.fillRect(0, 0, w, h); blot(g, w, h, 14, 'rgba(90,88,80,.12)', 'rgba(255,255,255,.1)', 20, 90); noise(g, w, h, 9000, 140, 220, 1.2, 0.25); g.fillStyle = 'rgba(60,60,60,.25)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h); });
const paintOffice = () => G.tex(512, 256, (g, w, h) => {
  g.fillStyle = '#e4e2dc'; g.fillRect(0, 0, w, h); noise(g, w, h, 3000, 190, 250, 1.3, 0.2);
  const gr = g.createLinearGradient(0, 52, 0, 204); gr.addColorStop(0, '#364652'); gr.addColorStop(0.5, '#7c96a8'); gr.addColorStop(1, '#26323c');
  for (let k = 0; k < 4; k++) {
    const x = k * 128 + 14;
    g.fillStyle = '#9aa1a6'; g.fillRect(x - 4, 48, 108, 158); g.fillStyle = gr; g.fillRect(x, 52, 100, 150);
    g.fillStyle = '#c8cdd1'; g.fillRect(x + 48, 52, 4, 150); g.fillRect(x, 152, 100, 4);
  }
  g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(0, 208, w, 4);
});
X.office = G.photo('facade-ribbon.webp', '#dedad2', paintOffice, { bump: true, rough: true, pbr: 'office' });
X.siding = G.tex(256, 256, (g, w, h) => { g.fillStyle = '#c7ccce'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + 4, 0, 2, h); } noise(g, w, h, 2000, 150, 230, 1.2, 0.15); });
const paintShop = () => G.tex(512, 256, (g, w, h) => {
  g.fillStyle = '#efefeb'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#252e36'; g.fillRect(0, 24, w, 208);
  for (let x = 6; x < w; x += 128) {
    const gr = g.createLinearGradient(x, 28, x + 116, 228); gr.addColorStop(0, '#5a6e7c'); gr.addColorStop(0.45, '#d8c59e'); gr.addColorStop(1, '#3b454d');
    g.fillStyle = gr; g.fillRect(x, 28, 116, 200);
    for (let sy = 76; sy < 216; sy += 34) { g.fillStyle = 'rgba(255,245,215,.55)'; g.fillRect(x + 10, sy, 96, 4); }
  }
  g.fillStyle = '#c8ccd0'; g.fillRect(0, 232, w, 24);
});
X.shop = G.photo('facade-market.webp', '#cfd6dc', paintShop, { rough: true, pbr: 'shop' });
// second faces for offices (a band of windows in tan tiles) and shops (a closed shutter)
X.office2 = G.photo('office_2.jpg', '#c8b79a', paintOffice, { bump: true, rough: true, pbr: 'office' });
X.porch = G.photo('facade-porch.webp', '#bbad99', paintShop);
X.shutter = G.photo('facade-shutter.webp', '#706f6d', paintShop);
X.shop2 = G.photo('facade-cafe.webp', '#b8b7b1', paintShop, { rough: true, pbr: 'shop' });
const paintVendFront = () => G.tex(256, 512, (g, w, h) => {
  g.fillStyle = '#f3f4f5'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1b2228'; g.fillRect(18, 26, w - 36, 248);
  g.fillStyle = '#dde5ea'; g.fillRect(24, 32, w - 48, 230);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) {
    const cx = 32 + c * 24, cy = 44 + r * 74;
    g.fillStyle = ['#d92b2b', '#2b8a57', '#e6a817', '#2b6cb0', '#f7f7f5', '#7b4a2b', '#38a169', '#dd6b20'][(r * 8 + c) % 8];
    g.fillRect(cx, cy, 18, 44); g.fillStyle = '#1f2933'; g.fillRect(cx + 1, cy + 50, 16, 10);
  }
  g.fillStyle = '#2d3339'; g.fillRect(w - 76, 294, 48, 72);
  g.fillStyle = '#1a1e22'; g.fillRect(28, 392, w - 56, 68);
}, false);
X.vendFront = G.photo('vending.jpg', '#f2f3f5', paintVendFront, { wrap: false });
X.glow = G.tex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }, false);
X.shadow = G.tex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 8, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.62)'); gr.addColorStop(0.65, 'rgba(0,0,0,.26)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }, false);
X.manhole = G.tex(128, 128, (g) => { g.fillStyle = '#3a3936'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.strokeStyle = '#55524c'; g.lineWidth = 3; for (let r = 14; r < 60; r += 11) { g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); } for (let a = 0; a < 6.28; a += 0.524) { g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60); g.stroke(); } }, false);
// sky: equirectangular 360° dome — uses photorealistic textures/sky.jpg on HTTP with seamless wrap & sun bloom, procedural fallback on file://
X.sky = (() => {
  const drawSun = (g, w, h, alpha = 1) => {
    const s = G.sunDir, sx = ((Math.atan2(s.z, -s.x) / (2 * Math.PI)) % 1 + 1) % 1 * w, sy = Math.acos(s.y) / Math.PI * h;
    for (const ox of [-w, 0, w]) {
      const sg = g.createRadialGradient(sx + ox, sy, 0, sx + ox, sy, 310);
      sg.addColorStop(0, `rgba(255,253,242,${0.98 * alpha})`);
      sg.addColorStop(0.055, `rgba(255,248,226,${0.82 * alpha})`);
      sg.addColorStop(0.24, `rgba(255,242,212,${0.22 * alpha})`);
      sg.addColorStop(1, 'rgba(255,240,210,0)');
      g.fillStyle = sg; g.fillRect(sx + ox - 310, sy - 310, 620, 620);
    }
  };
  const tex = G.tex(2048, 1024, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#2663b8'); gr.addColorStop(0.28, '#5591d4'); gr.addColorStop(0.46, '#a9cbe6');
    gr.addColorStop(0.5, '#dfe8ee'); gr.addColorStop(0.535, '#cbd5d6'); gr.addColorStop(1, '#98a19c');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    drawSun(g, w, h, 1);
    for (let k = 0; k < 54; k++) {
      const cy = h * (0.26 + R() * 0.2), cx = R() * w, cw = 80 + R() * 210 * (cy / h), ch = cw * (0.18 + R() * 0.12);
      for (const ox of [-w, 0, w]) for (let j = 0; j < 14; j++) {
        const px = cx + ox + (R() - 0.5) * cw, py = cy - R() * ch, rx = cw * (0.18 + R() * 0.24), ry = rx * 0.52;
        g.save(); g.translate(px, py); g.scale(1, ry / rx);
        const pg = g.createRadialGradient(0, -rx * 0.25, 0, 0, 0, rx);
        pg.addColorStop(0, 'rgba(255,255,255,.92)'); pg.addColorStop(0.6, 'rgba(234,240,247,.55)'); pg.addColorStop(1, 'rgba(210,220,232,0)');
        g.fillStyle = pg; g.fillRect(-rx, -rx, 2 * rx, 2 * rx); g.restore();
      }
    }
  }, false);
  if (location.protocol !== 'file:') {
    const im = new Image();
    im.onload = () => {
      const c = tex.image, w = c.width, h = c.height, g = c.getContext('2d'), hh = Math.round(h * 0.512);
      // prepare horizontally-blended sky panorama so the 360° wrap seam is 100% invisible
      const sw = im.naturalWidth || im.width, sh = im.naturalHeight || im.height, bw = Math.max(32, Math.round(sw * 0.08));
      const sc = document.createElement('canvas'); sc.width = sw; sc.height = sh; const sg = sc.getContext('2d');
      sg.drawImage(im, 0, 0);
      const leftStrip = sg.getImageData(0, 0, bw, sh), rightStrip = sg.getImageData(sw - bw, 0, bw, sh);
      for (let x = 0; x < bw; x++) {
        const a = x / bw; // at x=0 match right edge (0.5 blend), at x=bw pure original
        const wL = 0.5 + 0.5 * a, wR = 1 - wL;
        for (let y = 0; y < sh; y++) {
          const i = (y * bw + x) * 4, j = (y * bw + (bw - 1 - x)) * 4;
          for (let ch = 0; ch < 3; ch++) {
            const l0 = leftStrip.data[i + ch], r0 = rightStrip.data[j + ch];
            leftStrip.data[i + ch] = (l0 * wL + r0 * wR) | 0;
            rightStrip.data[j + ch] = (r0 * wL + l0 * wR) | 0;
          }
        }
      }
      sg.putImageData(leftStrip, 0, 0); sg.putImageData(rightStrip, sw - bw, 0);
      // zenith cap smoothing + upper hemisphere draw
      const bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#2a62b5'); bg.addColorStop(0.49, '#d8e5ee'); bg.addColorStop(0.515, '#dfe9ef');
      bg.addColorStop(0.56, '#c7d2d4'); bg.addColorStop(1, '#8c948e');
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.drawImage(sc, 0, 0, w, hh);
      // smooth zenith pole convergence & horizon atmospheric mist band
      const zg = g.createLinearGradient(0, 0, 0, h * 0.08);
      zg.addColorStop(0, 'rgba(43,98,178,0.92)'); zg.addColorStop(1, 'rgba(43,98,178,0)');
      g.fillStyle = zg; g.fillRect(0, 0, w, h * 0.08);
      const hg = g.createLinearGradient(0, h * 0.465, 0, h * 0.545);
      hg.addColorStop(0, 'rgba(215,228,236,0)'); hg.addColorStop(0.58, 'rgba(218,229,236,0.88)'); hg.addColorStop(1, 'rgba(202,212,215,1)');
      g.fillStyle = hg; g.fillRect(0, h * 0.465, w, h * 0.085);
      drawSun(g, w, h, 0.78);
      tex.needsUpdate = true;
      if (G.sky) G.sky.material.needsUpdate = true;
      if (G.env && G.env.makeEnv && G.env.time === 'day' && G.env.weather === 'clear') G.env.makeEnv(tex);
    };
    im.src = (G.texBase || '') + 'textures/sky.jpg';
  }
  return tex;
})();
X.plate = (bg, fg, kei) => G.tex(128, 64, (g) => { g.fillStyle = bg; g.fillRect(0, 0, 128, 64); g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(3, 3, 122, 58); g.fillStyle = fg; g.font = `700 13px ${G.JP}`; g.fillText(`多摩 ${kei ? 580 : 300 + (R() * 9 | 0) * 10} ${'あさすたなはまやらわ'[R() * 10 | 0]}`, 22, 20); g.font = '800 30px "M PLUS 1p",Arial'; g.fillText(`${10 + R() * 89 | 0}-${10 + R() * 89 | 0}`, 24, 54); }, false);
X.pedRed = G.tex(64, 64, (g) => { g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#ff3b2a'; g.beginPath(); g.arc(32, 12, 6, 0, 7); g.fill(); g.fillRect(24, 20, 16, 22); g.fillRect(25, 42, 6, 18); g.fillRect(33, 42, 6, 18); g.fillRect(19, 21, 5, 18); g.fillRect(40, 21, 5, 18); }, false);
X.pedBlue = G.tex(64, 64, (g) => { g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#29e0c8'; g.beginPath(); g.arc(34, 11, 6, 0, 7); g.fill(); g.save(); g.translate(32, 32); g.rotate(0.15); g.fillRect(-7, -12, 14, 20); g.restore(); g.save(); g.translate(30, 44); g.rotate(0.45); g.fillRect(-3, 0, 6, 18); g.restore(); g.save(); g.translate(34, 44); g.rotate(-0.5); g.fillRect(-3, 0, 6, 18); g.restore(); g.save(); g.translate(26, 24); g.rotate(0.7); g.fillRect(-2, 0, 5, 16); g.restore(); g.save(); g.translate(40, 24); g.rotate(-0.8); g.fillRect(-2, 0, 5, 16); g.restore(); }, false);
}
