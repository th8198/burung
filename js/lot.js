// 「スーパーでバック駐車」: a supermarket car park, built just past the edge of the map, for back-in parking.
// The car starts in the aisle, stopped just past an empty bay between two parked cars, placed for its own
// turning circle; reverse in onto the wheel stops and put it in P. Each try ends parked, touching something
// or on request, and shows how close each side came and one thing to try next time; the retry puts the car
// back on the same spot at once. Practice only: nothing is scored.
{
const T = THREE, P = G.player, L = G.L, hyp = Math.hypot, PI = Math.PI, $ = id => document.getElementById(id);
const O = { x: G.HX + 240, z: -300 };                 // lot origin (world); u runs east, v runs south
const W = (u, v) => [O.x + u, O.z + v];
const BAY_W = 2.5, NB = 24, U0 = -30;                // 24 bays a row, 2.5 m wide, 5 m deep
const ROW_A = [-16, -11], ROW_B = [-4.5, 0.5], AISLE_V = -7.75, HEDGE = [1.2, 2.2], STORE_V = -18;
const STOP_B = -0.45, STOP_A = -15.05;               // wheel-stop faces: tyres stop here, bumpers overhang
const KT = 12, KP = 5, uOf = k => U0 + BAY_W / 2 + BAY_W * k;
let UT = uOf(KT);   // the bay to park in: KT between two cars, or KP with a pillar on its left (the 柱 layout)
// the practice layouts, one thing changed at a time: start, bay, what is beside it, the cars it suits, the model way
const LAYOUTS = {
  aligned: { name: 'まっすぐバック', bay: KT, side: 'R', start: '枠の正面・車の向きは合わせてある', beside: '両側に車', cars: 'すべて', way: 'Rでハンドルはまっすぐ、ゆっくり下がる' },
  R: { name: '右の枠', bay: KT, side: 'R', start: '枠を通り過ぎた位置（右側）', beside: '両側に車', cars: 'すべて（回転半径に合わせて位置を決める）', way: 'Rでハンドルを右いっぱい、まっすぐになったら戻す' },
  L: { name: '左の枠', bay: KT, side: 'L', start: '枠を通り過ぎた位置（左側）', beside: '両側に車', cars: 'すべて', way: 'Rでハンドルを左いっぱい、まっすぐになったら戻す' },
  pole: { name: '柱のある枠', bay: KP, side: 'R', start: '枠を通り過ぎた位置（右側）', beside: '左に柱、右に車', cars: 'すべて', way: 'Rでハンドルを右いっぱい。柱のある内側を後輪が通るので、左のミラーで柱との間を見る' }
};
const lot = { built: false, obst: [], side: 'R', attempt: 0, tr: null, stats: { tries: 0, parked: 0 }, origin: O };
G.LOT = lot; lot.LAYOUTS = LAYOUTS;
G.inLot = (x, z) => Math.abs(x - O.x) < 60 && Math.abs(z - O.z) < 60;

// ---- the car park
function build() {
  lot.built = true;
  const scene = G.scene, X = G.T, grp = new T.Group(); scene.add(grp);
  const rect = (u0, v0, u1, v1) => [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)];
  const solid = (u0, v0, u1, v1, kind) => { const poly = rect(u0, v0, u1, v1); G.solidPoly(poly).kind = kind; lot.obst.push({ poly, kind }); };
  const boxm = (w, h, d, m, x, y, z, cast = true) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; grp.add(o); return o; };
  const geo = (g, x, y, z) => { g = g.toNonIndexed(); g.translate(x, y, z); return G.prep(g); };
  // asphalt with world-scaled texture + subtle bump/roughness + bay tire wear decals
  {
    const a = new T.Mesh(G.flat(66, 22.5), G.std(0xffffff, { map: X.asphalt, bumpMap: X.asphalt.bump, bumpScale: 0.016, roughnessMap: X.asphalt.rough, roughness: 0.88 }));
    const [x, z] = W(0, -6.75); a.position.set(x, 0.002, z); a.renderOrder = -1; a.receiveShadow = true; grp.add(a);
    a.geometry.attributes.uv.array.forEach((v, i, arr) => { arr[i] = v * (i % 2 ? 22.5 : 66) / 6; });
    const wear = [];
    for (const [v0, v1] of [ROW_A, ROW_B]) for (let k = 0; k < NB; k++) { const [wx, wz] = W(uOf(k), (v0 + v1) / 2); wear.push(geo(G.flat(1.7, 3.8), wx, 0.008, wz)); }
    G.merged(wear, new T.MeshBasicMaterial({ map: X.shadow, transparent: true, opacity: 0.24, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), { order: 0, parent: grp });
  }
  // painted lines and wheel stops, merged
  const lines = [], stops = [];
  for (const [v0, v1] of [ROW_A, ROW_B]) for (let k = 0; k <= NB; k++) lines.push(geo(G.flat(0.11, v1 - v0), ...[W(U0 + BAY_W * k, (v0 + v1) / 2)].map(([x, z]) => [x, 0.012, z])[0]));
  for (const v of [ROW_B[1], ROW_A[0]]) { const [x, z] = W(0, v); lines.push(geo(G.flat(BAY_W * NB, 0.11), x, 0.012, z)); }
  G.merged(lines, G.std(0xeeede6, { roughness: 0.68, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2 }), { order: 1, parent: grp });
  for (let k = 0; k < NB; k++) for (const sx of [-0.55, 0.55]) for (const v of [STOP_B + 0.075, STOP_A - 0.075]) { const [x, z] = W(uOf(k) + sx, v); stops.push(geo(new T.BoxGeometry(0.56, 0.12, 0.16), x, 0.06, z)); }
  G.merged(stops, G.std(0xcfcab8, { map: X.concrete, roughness: 0.82, vertexColors: true }), { cast: true, parent: grp });
  // the bay to use, tinted crisp beginner-green with subtle corner brackets
  {
    const bw = BAY_W - 0.14, bd = ROW_B[1] - ROW_B[0] - 0.1, [x, z] = W(UT, (ROW_B[0] + ROW_B[1]) / 2);
    const t = lot.green = new T.Mesh(G.flat(bw, bd), new T.MeshBasicMaterial({ color: 0x1ee07c, transparent: true, opacity: 0.22, depthWrite: false }));
    t.position.set(x, 0.014, z); t.renderOrder = 2; grp.add(t);
  }
  // hedge behind row B with concrete kerb bed, planters closing the ends of the aisle, kerb and tiled pavement in front of the store
  const leaf = G.std(0xffffff, { map: X.leaf, roughness: 0.88 }), conc = G.std(0xc8c4ba, { map: X.concrete, roughness: 0.82 });
  {
    const [x, z] = W(0, (HEDGE[0] + HEDGE[1]) / 2);
    boxm(64.3, 0.18, HEDGE[1] - HEDGE[0] + 0.16, conc, x, 0.09, z, false);
    boxm(64, 0.96, HEDGE[1] - HEDGE[0], leaf, x, 0.56, z);
    solid(-32, HEDGE[0], 32, HEDGE[1], 'hedge');
  }
  for (const su of [-1, 1]) {
    const [x, z] = W(su * 32.6, -7.4);
    boxm(1.34, 0.18, 17.34, conc, x, 0.09, z, false);
    boxm(1.2, 0.88, 17.2, leaf, x, 0.52, z);
    solid(su * 32.6 - 0.6, -16, su * 32.6 + 0.6, 1.2, 'hedge');
  }
  { const [x, z] = W(0, -17); boxm(66, 0.15, 2, G.std(0xffffff, { map: X.walk, bumpMap: X.walk.bump, bumpScale: 0.02, roughness: 0.86 }), x, 0.075, z, false); solid(-33, -18, 33, -16.05, 'kerb'); }
  // realistic suburban Tokyo supermarket: lower glass storefront (storefront.jpg), upper ceramic tile facade, 3D fascia signboard, steel/glass entrance canopy, rooftop HVAC, vending machines & cart corral
  {
    const [sx, sz] = W(0, STORE_V - 12);
    const wallM = G.std(0xebe6dc, { map: X.concrete, roughness: 0.84 });
    // main structural building shell
    boxm(52, 7.2, 24, wallM, sx, 3.6, sz);
    solid(-26, STORE_V - 24, 26, STORE_V, 'store');
    // lower 3.5 m photorealistic glass storefront across the front (+Z) face
    const glassGeo = new T.PlaneGeometry(49.6, 3.35);
    glassGeo.attributes.uv.array.forEach((v, i, arr) => { if (i % 2 === 0) arr[i] = v * 7.2; });
    const glassFront = new T.Mesh(glassGeo, G.std(0xffffff, { map: X.shop, roughnessMap: X.shop.rough, roughness: 1.0, envMapIntensity: 1.35, emissive: G.C(0x1f1c16), emissiveIntensity: 0.35 }));
    glassFront.position.set(sx, 1.82, sz + 12.03); grp.add(glassFront);
    // architectural pilasters & base kickplate framing the glass
    boxm(52.1, 0.24, 0.14, G.std(0x7c7e82, { roughness: 0.6 }), sx, 0.12, sz + 12.02, false);
    for (let u = -24; u <= 24; u += 8) { const [px, pz] = W(u, STORE_V + 0.04); boxm(0.38, 3.6, 0.16, G.std(0xd8d4ca, { roughness: 0.7 }), px, 1.8, pz); }
    // 3D raised brand fascia & Japanese supermarket signboard
    const signTex = G.tex(2048, 256, (g, w, h) => {
      g.fillStyle = '#f8f6f0'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1b7f43'; g.fillRect(0, 0, w, 148);
      g.fillStyle = '#e5a91a'; g.fillRect(0, 148, w, 14);
      g.fillStyle = '#ffffff'; g.font = `900 72px ${G.JP}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('スーパーマーケット  ふちゅう', w / 2, 76);
      g.fillStyle = '#205c38'; g.font = `800 32px ${G.JP}`;
      g.fillText('生鮮食品  ·  青果・精肉・鮮魚  ·  焼きたてベーカリー  ·  日用品', w / 2, 206);
    }, false);
    const signM = G.std(0xffffff, { map: signTex, roughness: 0.38, emissive: G.C(0x181c18) });
    const sb = boxm(50.4, 2.2, 0.28, wallM, sx, 5.45, sz + 12.1); sb.material = [wallM, wallM, wallM, wallM, signM, wallM];
    boxm(52.4, 0.28, 24.4, G.std(0x5f646a, { roughness: 0.6 }), sx, 7.25, sz);
    // automatic sliding entrance vestibule & 3D steel-and-glass canopy
    const [ex, ez] = W(0, STORE_V + 0.08);
    boxm(6.4, 3.1, 0.22, G.std(0x28323b, { metalness: 0.5, roughness: 0.3 }), ex, 1.55, ez);
    boxm(4.8, 2.75, 0.25, G.carMat.glassSolid, ex, 1.45, ez + 0.02, false);
    const steelM = G.std(0x525860, { metalness: 0.7, roughness: 0.32 });
    const [cx, cz] = W(0, STORE_V + 1.35);
    boxm(16.5, 0.22, 2.8, G.std(0x1b7f43, { roughness: 0.42 }), cx, 3.45, cz);
    boxm(16.3, 0.08, 2.65, G.std(0xeeece6, { roughness: 0.7 }), cx, 3.31, cz, false);
    for (const u of [-7.4, -2.6, 2.6, 7.4]) { const [kx, kz] = W(u, STORE_V + 0.4); boxm(0.14, 3.3, 0.14, steelM, kx, 1.65, kz); }
    // storefront sidewalk props (safely on the pavement behind the kerb solid): vending machines & rooftop HVAC
    if (G.vendMats) for (const [vu, vc] of [[12.5, 0xf4f5f6], [13.6, 0xd82a32]]) {
      const [vx, vz] = W(vu, STORE_V + 0.48), vm = new T.Mesh(new T.BoxGeometry(0.98, 1.86, 0.72), G.vendMats);
      vm.position.set(vx, 0.93 + 0.15, vz); vm.castShadow = true; grp.add(vm);
    }
    for (const u of [-14, 10, 14]) { const [hx, hz] = W(u, STORE_V - 10); boxm(2.4, 1.3, 1.8, G.std(0x9ca1a6, { roughness: 0.6, metalness: 0.3 }), hx, 7.9, hz); }
  }
  // twin-head LED lamp posts in the aisle with yellow safety base guards, and a detailed cart shelter by the door
  const postM = G.std(0x82888e, { metalness: 0.6, roughness: 0.35 }), guardM = G.std(0xe8b81a, { roughness: 0.45 });
  for (const u of [-20, 20]) {
    const [x, z] = W(u, AISLE_V);
    boxm(0.18, 7.2, 0.18, postM, x, 3.6, z);
    boxm(0.28, 0.85, 0.28, guardM, x, 0.42, z);
    boxm(1.6, 0.14, 0.36, postM, x, 7.2, z);
    for (const dx of [-0.55, 0.55]) boxm(0.42, 0.06, 0.26, new T.MeshBasicMaterial({ color: G.C(0xfff6e0) }), x + dx, 7.11, z, false);
    solid(u - 0.14, AISLE_V - 0.14, u + 0.14, AISLE_V + 0.14, 'post');   // the yellow guard round its foot
  }
  {
    const [x, z] = W(-14, -16.9), frameM = G.std(0x7c848c, { metalness: 0.65, roughness: 0.35 });
    boxm(4.1, 0.12, 1.45, frameM, x, 2.2, z);
    for (const dx of [-1.95, 1.95]) for (const dz of [-0.65, 0.65]) boxm(0.07, 2.05, 0.07, frameM, x + dx, 1.15, z + dz);
    boxm(4.0, 1.1, 0.06, G.std(0xaec2d0, { roughness: 0.2, metalness: 0.2, transparent: true, opacity: 0.48 }), x, 1.2, z - 0.68, false);
    for (let c = 0; c < 5; c++) boxm(0.52, 0.72, 0.78, G.std(0xc8cdd2, { metalness: 0.7, roughness: 0.3 }), x - 1.2 + c * 0.55, 0.55, z, false);
  }
  // surrounding neighbourhood trees & houses beyond the hedges so the car park feels embedded in Fuchu
  const treeSpots = [];
  for (let u = -34; u <= 34; u += 8.5) treeSpots.push([u, 4.4, 0.85 + (Math.abs(u * 7) % 5) * 0.08]);
  for (const su of [-36, 36]) for (let v = -18; v <= 3; v += 7.5) treeSpots.push([su, v, 0.8 + (Math.abs(v * 3) % 4) * 0.09]);
  if (!G.noPhotos) {
    // photo trees (G.spriteTrees): a row of ginkgos along the back hedge, zelkovas and cherries at the sides
    const kinds = ['ichou_1', 'ichou_2'], list = treeSpots.map(([tu, tv, ts], i) => {
      const [tx, tz] = W(tu, tv), sp = tv > 4 ? kinds[i % 2] : i % 3 === 0 ? 'sakura' : 'keyaki_1';
      return { x: tx, z: tz, sp, h: (sp === 'sakura' ? 6.5 : 9) * (0.85 + ts * 0.18), flip: i % 2 === 1, c: 0xf0f0ec };
    });
    G.spriteTrees(list, { parent: grp, kind: 'prop' });
  } else if (G.crownGeo && G.trunkGeo) {
    const trkM = G.std(0x5e4a3b, { roughness: 0.92 }), crnM = G.std(0x4e8a3c, { map: X.leaf, vertexColors: true, roughness: 0.86 });
    for (const [tu, tv, ts] of treeSpots) {
      const [tx, tz] = W(tu, tv), h = 2.4 * ts;
      const tk = new T.Mesh(G.trunkGeo, trkM); tk.position.set(tx, 0, tz); tk.scale.set(ts, h, ts); tk.castShadow = true; grp.add(tk);
      const cn = new T.Mesh(G.crownGeo, crnM); cn.position.set(tx, h + 1.2 * ts, tz); cn.scale.set(ts * 1.4, ts * 1.25, ts * 1.4); cn.rotation.y = tu; cn.castShadow = true; grp.add(cn);
    }
  }
  {
    const bgHouseM = G.std(0xf0ece2, { map: X.house, bumpMap: X.house.bump, bumpScale: 0.014, roughnessMap: X.house.rough, roughness: 1.0, envMapIntensity: 1.15 });
    const bgAptM = G.std(0xe4ddd0, { map: X.apt, bumpMap: X.apt.bump, bumpScale: 0.015, roughnessMap: X.apt.rough, roughness: 1.0, envMapIntensity: 1.15 });
    const bgRoofM = G.std(0x525860, { map: X.roof, bumpMap: X.roof.bump, bumpScale: 0.025, roughness: 0.85 });
    for (const [bu, bv, bw, bh, bd, isApt] of [[-26, 15, 11, 6.2, 9, false], [-9, 17, 14, 9.0, 10, true], [10, 16, 12, 6.2, 9, false], [27, 17, 15, 9.0, 10, true], [-46, -8, 12, 8.8, 14, true], [46, -6, 12, 6.2, 11, false]]) {
      const [bx, bz] = W(bu, bv), bm = new T.Mesh(G.box(bw, bh, bd, 0, 0, 0, 4, 2.9), isApt ? bgAptM : bgHouseM);
      bm.position.set(bx, bh / 2, bz); bm.castShadow = bm.receiveShadow = true; grp.add(bm);
      boxm(bw + 0.7, 0.35, bd + 0.7, bgRoofM, bx, bh + 0.17, bz, false);
    }
  }
  // parked cars, merged like the ones in town (now including 5-spoke alloy rims & soft ground contact shadows!)
  const R = (() => { let s = 77; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
  const ids = ['nbox', 'nbox', 'yaris', 'prius', 'sienta', 'alphard', 'jimny', 'hiace', 'yaris', 'sienta'];
  const parts = { paint: [], dark: [], glass: [], light: [], rim: [], tail: [], plate: [], shadow: [] };
  const m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  const park = (k, rowB, faceNorth) => {
    const id = ids[R() * ids.length | 0], s = G.CARS[id], o = G.carGeoms(id), col = G.pearlCol(s.colors[R() * s.colors.length | 0]);
    const du = (R() - 0.5) * 0.24 + (rowB && Math.abs(k - KT) === 1 ? (KT - k) * 0.12 : 0);
    const v = rowB ? ROW_B[1] - 0.4 - s.L / 2 : ROW_A[0] + 0.55 + s.L / 2, u = uOf(k) + du, yaw = (faceNorth ? 0 : PI) + (R() - 0.5) * 0.03, [x, z] = W(u, v);
    m4.compose(new T.Vector3(x, 0, z), q.setFromAxisAngle(up, yaw), new T.Vector3(1, 1, 1));
    const strip = g => { for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a); return g; };
    const add = (list, g, c) => { if (!g) return; const kg = g.clone().applyMatrix4(m4); if (c) G.paint(kg, '#' + c.clone().convertLinearToSRGB().getHexString()); else strip(kg); list.push(kg); };
    add(parts.paint, o.paint, col); add(parts.paint, o.roof, s.roofCol ? G.C(s.roofCol) : col);
    add(parts.dark, o.trimCab); add(parts.dark, o.grille); add(parts.glass, o.glass); add(parts.light, o.head); add(parts.light, o.chrome); add(parts.tail, o.tail); add(parts.plate, o.plate);
    for (const [wx, wy, wz, sd] of o.wheelPos) {
      const wm2 = new T.Matrix4().makeTranslation(wx, wy, wz);
      parts.dark.push(strip(o.tyre.clone().applyMatrix4(wm2).applyMatrix4(m4)));
      parts.dark.push(strip(o.hub.clone().applyMatrix4(wm2).applyMatrix4(m4)));
      const rm = o.rimFace.clone().rotateY(sd > 0 ? PI / 2 : -PI / 2).translate(wx + sd * s.tw * 0.42, wy, wz).applyMatrix4(m4);
      parts.rim.push(strip(rm));
    }
    if (o.shadow) { const sg = o.shadow.clone().applyMatrix4(m4); for (const a of Object.keys(sg.attributes)) if (a !== 'position' && a !== 'normal' && a !== 'uv') sg.deleteAttribute(a); parts.shadow.push(sg); }
    const hw = s.W / 2, hl = s.L / 2, poly = rect(u - hw, v - hl, u + hw, v + hl); G.solidPoly(poly).kind = 'car'; lot.obst.push({ poly, kind: 'car' });
  };
  for (let k = 0; k < NB; k++) {
    // (the 柱 bay KP stays empty with the bay on its left empty too, a car always on its right)
    if (k !== KT && k !== KP && k !== KP - 1 && (Math.abs(k - KT) === 1 || k === KP + 1 || R() < 0.62)) park(k, true, true);
    if (R() < 0.66) park(k, false, R() < 0.7);
  }
  // the pillar by bay KP: a square concrete post with a yellow guard band at the front corner of its left line
  {
    const pu = uOf(KP) - BAY_W / 2 - 0.32, pv = ROW_B[0] + 0.55, [x, z] = W(pu, pv);
    boxm(0.5, 3.2, 0.5, G.std(0xb9b7b0, { roughness: 0.8 }), x, 1.6, z);
    boxm(0.52, 0.5, 0.52, G.std(0xe8b81a, { roughness: 0.5 }), x, 0.45, z);
    solid(pu - 0.25, pv - 0.25, pu + 0.25, pv + 0.25, 'post');
  }
  const M = G.carMat, mk = (list, mat, cast = true) => { if (list.length) for (const m of G.chunked(list, mat, { cast, parent: grp })) m.castShadow = cast; };
  mk(parts.paint, new T.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.22, roughness: 0.21, clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 1.72 }));
  mk(parts.dark, M.trim); mk(parts.glass, M.glass); mk(parts.light, M.chrome); mk(parts.rim, M.rim); mk(parts.tail, M.tailOff); mk(parts.plate, G.std(0xe8e6df, { roughness: 0.45 }));
  mk(parts.shadow, M.shadow, false);
  // the arrow into the green bay for the straight-in start (only shown then)
  {
    const sh = new T.Shape(); sh.moveTo(-0.22, -1.1); sh.lineTo(0.22, -1.1); sh.lineTo(0.22, 0.2); sh.lineTo(0.55, 0.2); sh.lineTo(0, 1.0); sh.lineTo(-0.55, 0.2); sh.lineTo(-0.22, 0.2); sh.closePath();
    const g = new T.ShapeGeometry(sh); g.rotateX(-PI / 2); g.rotateY(PI);
    const ar = lot.arrow = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x22e08a, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    const [x, z] = W(UT, (ROW_B[0] + ROW_B[1]) / 2); ar.position.set(x, 0.02, z); ar.renderOrder = 2; ar.visible = false; grp.add(ar);
  }
}

// ---- trying: start pose for this car, measuring, the end of a try
const startPose = () => {
  // the straight-in start (the first parking): lined up in front of the bay, nose out, 1 m short of it; reversing
  // straight back is all it takes
  if (lot.aligned) { const [x, z] = W(UT, ROW_B[0] - 1.0 - P.len / 2); return { x, z, yaw: G.face(0, -1) }; }
  // stopped in the aisle past the bay, so that full lock in reverse swings the car square into its middle. The
  // middle of the rear axle runs on a circle of radius wheelbase / tan(lock), so it starts that far past the
  // bay's centre line; and the car stands far enough from row A that its nose, swinging out, stays clear of the
  // cars across the aisle
  const s = G.carSpec, dir = lot.side === 'R' ? 1 : -1, rr = s.wb / Math.tan(P.maxSteer);
  const swing = hyp(rr + s.W / 2, s.wb + s.fo);              // the circle of the outer front corner
  const [x, z] = W(UT + dir * (rr + P.dr + (lot.approach||0)), Math.max(AISLE_V - 0.55, ROW_A[1] + 0.9 - rr + swing));
  return { x, z, yaw: G.face(dir, 0) };
};
let resT = 0;                                                  // the result card of a try just ended, still to come
const cancelCard = () => { clearTimeout(resT); resT = 0; };
function reset() {
  cancelCard();
  const p = startPose();
  Object.assign(P, { x: p.x, z: p.z, yaw: p.yaw, v: 0, steer: 0, thr: 0, thrHold: 0, brk: 0, brkHold: 0, emerg: false, gear: 'P', pbrake: false, blink: 0, hazard: false, glanceT: 0, contact: null });
  lot.attempt++;
  lot.tr = { startX:p.x, t: 0, rev: 0, lastGear: 'P', min: {}, trail: [[P.x, P.z, P.yaw]], done: false, sonarT: 0, near: 9, inBay: false, partial: false, contact: null };
  if (lot.arrow) lot.arrow.visible = !!lot.aligned;
  lot.demoOn = false; G.demoSteer = null;
}
// one layout at a time: its bay (the green paint and the arrow move with it), its side, its start
lot.setLayout = key => {
  const L0 = LAYOUTS[key] || LAYOUTS.R; lot.layout = LAYOUTS[key] ? key : 'R';
  lot.side = L0.side; lot.aligned = key === 'aligned'; UT = uOf(L0.bay);
  if (lot.green) { const [x, z] = W(UT, (ROW_B[0] + ROW_B[1]) / 2); lot.green.position.x = x; lot.green.position.z = z; if (lot.arrow) { lot.arrow.position.x = x; lot.arrow.position.z = z; } }
};
lot.enter = (side, o = {}) => { lot.approach=o.approach||0; if (!lot.built) build(); lot.setLayout(o.layout || (o.aligned ? 'aligned' : side === 'L' ? 'L' : 'R')); lot.attempt = 0; lot.stats = { tries: 0, parked: 0, touch: 0 }; lot.offered = false; reset(); };
// ---- the お手本 in the car park: brake, R, full lock toward the bay while creeping, straight once square, stop at the
// wheel stops, P. Only shown: it is not a try of the player's
lot.demo = () => {
  reset(); lot.demoOn = true; lot.demoSt = { ph: 0, t: 0 };
  G.say(lot.aligned ? 'お手本です。ブレーキを踏んだままRに入れ、ハンドルはまっすぐ、ブレーキをゆるめてゆっくり下がります' : 'お手本です。枠を通り過ぎた位置から、Rでハンドルをいっぱいに切り、ゆっくり下がります。車がまっすぐになったらハンドルを戻します', true);
};
function demoDrive(dt) {
  const d = lot.demoSt, k = G.keys, tr = lot.tr; d.t += dt;
  const want = G.face(0, -1), dy = Math.atan2(Math.sin(P.yaw - want), Math.cos(P.yaw - want));
  if (d.ph === 0) { k.KeyS = true; G.demoSteer = 0; if (d.t > 1) { G.shift('R'); P.pbrake = false; d.ph = 1; d.t = 0; } return; }
  if (d.ph === 1) {
    // full lock toward the bay until square, then straight (a little steering keeps it square on the way in)
    const sd = lot.side === 'R' ? -1 : 1;
    // (backing, the wheel turned toward the error brings the nose round to square: the last degrees by feedback)
    if (!lot.aligned && Math.abs(dy) < 0.14) d.square = true;
    G.demoSteer = Math.abs(P.x-tr.startX)<lot.approach ? 0 : lot.aligned || d.square ? Math.max(-0.6, Math.min(0.6, dy * 5)) : sd;
    k.KeyS = Math.abs(P.v) > 0.75;   // walking pace, by the brake alone
    if (tr.stopHit) { d.ph = 2; d.t = 0; }   // (the tyres on the wheel stops)
    return;
  }
  if (d.ph === 2) { k.KeyS = true; G.demoSteer = 0; if (Math.abs(P.v) < 0.02 && d.t > 0.4) { G.shift('P'); d.ph = 3; } }
}
// another try from the start spot (Enter, the button, the result card). Presses right after a new start are
// ignored, so mashing Enter starts one new try, not several
lot.retry = () => { if (lot.tr && !lot.tr.done && lot.tr.t < 0.5) return; reset(); G.say(L(`${lot.attempt}번째 시도예요. 같은 자리에서 다시 해 봐요`, `${lot.attempt}回目です。同じ場所からもう一度`), true); };
lot.flip = () => { lot.setLayout(lot.layout === 'R' ? 'L' : 'R'); reset(); G.say(lot.side === 'R' ? L('이번엔 오른쪽 칸이에요', '今度は右側の枠です') : L('이번엔 왼쪽 칸이에요. 왼쪽 거울을 잘 봐요', '今度は左側の枠です。左のミラーをよく見ましょう'), true); };
lot.leave = cancelCard;                                        // another stage, or the menu: no late card

// how close an obstacle is to the car's outline (the same measure as a touch), and on which side of the car
const sideName = (side, kind) => {
  const s = { left: L('왼쪽', '左'), right: L('오른쪽', '右'), front: L('앞', '前'), rear: L('뒤', '後ろ') }[side];
  const what = kind === 'car' ? L('차', 'の車') : kind === 'hedge' ? L('울타리', 'の植え込み') : kind === 'post' ? L('기둥', 'の柱') : L('턱', 'の縁石');
  return G.lang === 'ja' ? s + what : `${s} ${what}`;
};
lot.sideName = sideName;
const sideOf = g => { const ex = Math.abs(g.olx) - P.W / 2, ez = Math.abs(g.olz) - P.len / 2; return ex > ez ? (g.olx < 0 ? 'left' : 'right') : (g.olz < 0 ? 'front' : 'rear'); };
function gapTo(poly) { const g = G.boxGap(...G.carBox(), poly); if (g) { g.lz += (P.rearX || 0) / 2; g.olz += (P.rearX || 0) / 2; g.side = sideOf(g); } return g; }
// the part of the car at a point of its outline (lx to the right, lz to the back)
const partName = (lx, lz) => {
  const hw = P.W / 2, hl = P.len / 2, lr = lx < 0 ? L('왼쪽', '左') : L('오른쪽', '右'), fb = lz < 0 ? L('앞', '前') : L('뒤', '後ろ');
  if (P.rearX && lz > hl + 0.02) return L('뒤 스페어타이어', '背面のスペアタイヤ');
  if (Math.abs(lx) > hw - 0.3 && Math.abs(lz) > hl - 0.45) return L(`${lr} ${fb} 모서리`, `${lr}${fb}の角`);
  if (Math.abs(lz) > hl - 0.45) return L(`${fb} 범퍼`, `${fb}バンパー`);
  if (Math.abs(lz) > hl * 0.45) return L(`${lr} ${fb} 펜더`, `${lr}${fb}フェンダー`);
  return L(`${lr} 문`, `${lr}のドア`);
};
lot.partName = partName;
const ga = w => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? '이' : '가'; };   // 이/가 after a Korean word
// wheel stops: a tyre that reaches one stops the car there (the bumper is allowed to overhang). The tyre meets
// the stop's top edge, 12 cm up, so the wheel's centre stops a little less than a radius short of it
const STOP_H = 0.12, tyreReach = s => Math.sqrt(s.tr * s.tr - Math.max(0, s.tr - STOP_H) ** 2);
// a long car up against the stops can leave its nose a little past the bay's front line: that still counts as in
const noseRoom = s => Math.max(0, ROW_B[0] - (STOP_B - tyreReach(s) - s.wb - s.fo)) + 0.05;
function wheelStops() {
  const s = G.carSpec, wl = P.W / 2 - 0.15, wf = -P.len / 2 + s.fo, wr = wf + s.wb, vz = -Math.cos(P.yaw) * P.v, r = tyreReach(s);
  let push = 0;
  for (const lz of [wf, wr]) for (const lx of [-wl, wl]) {
    const [x, z] = G.playerWorld(lx, lz), u = x - O.x, v = z - O.z;
    if (Math.abs(u) > 30) continue;
    if (vz > 0 && v > ROW_B[0] && v + r > STOP_B) push = Math.max(push, v + r - STOP_B);
    if (vz < 0 && v < ROW_A[1] && v - r < STOP_A) push = Math.min(push, v - r - STOP_A);
  }
  if (push) { P.z -= push; P.v = 0; if (!lot.tr.stopHit) { lot.tr.stopHit = true; G.sfx && G.sfx('pb'); } }
}
lot.update = dt => {
  const tr = lot.tr; if (!tr || tr.done) return;
  tr.t += dt;
  if (lot.demoOn) demoDrive(dt);
  // (the straight-in start: the first time in R, where to look)
  if(lot.approach && !lot.demoOn && P.gear==='R' && !tr.turnCue && Math.abs(P.x-tr.startX)>=lot.approach-.2){
    tr.turnCue=true;
    G.toast((lot.side==='R'?'右':'左')+'へ切り始める目安です','info');
  }
  if (lot.aligned && !lot.demoOn && P.gear === 'R' && !tr.toldLook) { tr.toldLook = true; G.say('バックモニターと左右のミラーで、白い線との間を見ながら、まっすぐ下がります', true); G.mirrorFlash = G.time + 4; }
  const last = tr.trail[tr.trail.length - 1]; if (hyp(P.x - last[0], P.z - last[1]) > 0.25) tr.trail.push([P.x, P.z, P.yaw]);
  if (P.gear !== tr.lastGear) { if (P.gear === 'R') { tr.rev++; tr.stopHit = false; } tr.lastGear = P.gear; }
  wheelStops();
  // clearance on each side over the whole try, and the closest one now (for the corner sensors)
  let near = 9;
  for (const o of lot.obst) {
    const xs = o.poly.map(p => p[0]), zs = o.poly.map(p => p[1]);
    if (hyp(Math.max(0, Math.min(...xs) - P.x, P.x - Math.max(...xs)), Math.max(0, Math.min(...zs) - P.z, P.z - Math.max(...zs))) > 7) continue;
    const g = gapTo(o.poly); if (!g) continue;
    if (g.d < near) { near = g.d; tr.nearSide = g.side; }
    const m = tr.min[g.side]; if (!m || g.d < m.d) tr.min[g.side] = { d: Math.max(0, g.d), x: g.x, z: g.z, kind: o.kind };
  }
  tr.near = near;
  // corner sensor beeps: faster as something gets close, a steady tone at 25 cm
  tr.sonarT -= dt;
  if (G.settings.sonar && near < 0.6 && Math.abs(P.v) > 0.02 && tr.sonarT <= 0 && G.beep) { G.beep(near < 0.25 ? 1250 : 1500, near < 0.25 ? 0.11 : 0.06, 0.045, 'sine'); tr.sonarT = near < 0.25 ? 0.1 : near < 0.4 ? 0.17 : 0.34; }
  // touching anything ends the try, judged where it touched (before the car was put back)
  if (P.wall && P.contact) return finish('touch', P.contact);
  // parked: all four corners inside the bay (5 cm over the paint is fine), stopped, in P or on the parking brake
  const fp = G.footprint(), room = noseRoom(G.carSpec), inside = ([x, z]) => Math.abs(x - O.x - UT) < BAY_W / 2 + 0.05 && z - O.z > ROW_B[0] - room && z - O.z < ROW_B[1] + 0.05;
  tr.inBay = fp.every(inside); tr.partial = !tr.inBay && fp.some(inside);
  const held = Math.abs(P.v) < 0.05 && (P.gear === 'P' || P.pbrake);
  if (tr.inBay && held) return finish(-Math.cos(P.yaw) < 0 ? 'parked' : 'nosein');
  if (held && !tr.partial && fp.every(([x, z]) => z - O.z > ROW_B[0] - 0.3)) return finish('wrongbay');
};

// ---- the end of a try: what happened, how close each side came, one thing to try next time
function finish(how, hit) {
  const tr = lot.tr; tr.done = true; tr.how = how; tr.demo = lot.demoOn;
  const st = lot.stats;
  if (lot.demoOn) { lot.demoOn = false; G.demoSteer = null; for (const c in G.keys) G.keys[c] = false; }
  else { st.tries++; if (how === 'parked') st.parked++; if (how === 'touch') st.touch++; }
  // (each try of the player's kept for its layout and car: the record the result card compares with)
  if (!tr.demo && G.parkRecord) tr.prev = G.parkRecord(`${lot.layout}|${P.id}`, { ok: how === 'parked', off: how === 'parked' ? +((P.x - O.x - UT) * (-Math.cos(P.yaw) < 0 ? 1 : -1)).toFixed(2) : null, ang: how === 'parked' ? +(Math.acos(Math.min(1, Math.abs(Math.cos(P.yaw)))) * 180 / PI).toFixed(1) : null });
  // (the straight-in parking done once: kept, so the next suggestion moves on)
  if (how === 'parked' && lot.aligned && !tr.demo && G.markDone) G.markDone('p1a');
  // a touch: the part of the car and what it touched, where it happened
  const c = hit ? tr.contact = { d: 0, x: hit.x, z: hit.z, lx: hit.lx, lz: hit.lz, side: sideOf(hit), kind: hit.kind || 'kerb', part: partName(hit.lx, hit.lz), pose: hit.pose || [P.x, P.z, P.yaw] } : null;
  if (c) tr.min[c.side] = { d: 0, x: c.x, z: c.z, kind: c.kind };
  const sides = ['left', 'right', 'rear', 'front'].filter(k => tr.min[k]).sort((a, b) => tr.min[a].d - tr.min[b].d);
  const tight = tr.tight = c ? c.side : sides[0];
  // what the closest point says about the manoeuvre: the neighbour on the far side of the bay (the one the car
  // passed) is the inside of the turn, the near one the outside; the hedge is behind, row A across the aisle
  const pt = c || (tight && tr.min[tight]);
  const where = !pt ? '' : pt.kind === 'hedge' && pt.z - O.z > 0 ? 'rear' : pt.z - O.z < ROW_B[0] - 1.2 ? 'front' : (lot.side === 'R') === (pt.x - O.x > UT) ? 'inner' : 'outer';
  // where the car ended in the bay: off the middle (to the car's own right when +) and the angle
  const fz = -Math.cos(P.yaw);
  tr.ang = Math.acos(Math.min(1, Math.abs(fz))) * 180 / PI; tr.off = (P.x - O.x - UT) * (fz < 0 ? 1 : -1);
  let tip = '';
  if (how === 'nosein') tip = L('앞으로 넣었어요. 후진으로 넣어 두면 나갈 때 훨씬 편해요. 이번엔 칸을 지나친 뒤 R로 넣어 봐요', '前から入れました。バックで止めておくと出るときがずっと楽です。今度は枠を通り過ぎてからRで入れてみましょう');
  else if (how === 'wrongbay') tip = L('초록색으로 표시한 빈 칸에 넣어요. 지나치면서 그 칸의 선을 거울로 확인해요', '緑色の空き枠に入れましょう。通り過ぎながら、その枠の線をミラーで確かめます');
  else if (where === 'inner') tip = L('지나온 쪽(안쪽) 차에 가까웠어요. 뒷바퀴는 앞바퀴보다 안쪽을 돌아요(내륜차). 핸들을 꺾는 게 조금 일렀어요. 처음에 덜 지나쳐서 세우거나, 곧게 조금 후진한 뒤 꺾어요', '通り過ぎた側（内側）の車に近づきました。後輪は前輪より内側を通ります（内輪差）。ハンドルを切るのが少し早かったようです。止める位置を少し手前にするか、まっすぐ少し下がってから切りましょう');
  else if (where === 'outer') tip = L('반대쪽(바깥쪽) 차에 가까웠어요. 꺾는 게 조금 늦었어요. 조금 더 지나서 세우거나, 후진을 시작하자마자 끝까지 꺾어요', '反対側（外側）の車に近づきました。切るのが少し遅かったようです。もう少し先まで進んで止めるか、下がり始めたらすぐにいっぱいに切りましょう');
  else if (where === 'rear') tip = L('뒤가 가까웠어요. 마지막 1m는 브레이크를 살짝 밟은 채 아주 천천히, 차막이에 닿으면 멈춰요', '後ろが近づきました。最後の1mはブレーキを少し踏んだまま、ごくゆっくり。車止めに当たったら止まります');
  else if (where === 'front') tip = L('앞쪽이 건너편에 가까웠어요. 꺾으면 차 앞은 바깥으로 크게 돌아요. 앞 끝을 보면서 천천히 꺾어요', '前が向かい側に近づきました。切ると車の前は外へ大きく回ります。前の端を見ながらゆっくり切りましょう');
  // (a touch the line of thought above does not explain: what it touched and where, and nothing more is claimed)
  if (c && c.kind === 'post') tip = '柱に当たりました。柱は、曲がる内側を後輪が通る側にあります。下がり始めたら左のミラーで柱と車の間を見て、近ければ止まって切り返します';
  else if (c && P.gear === 'D') tip = '前に進むときに当たりました。前に出る前に、ハンドルをまっすぐに戻してから、ゆっくり進みます';
  else if (c && !where) tip = `当たった所：${c.part}。次は、その側のミラーでその所を見ながら、もっとゆっくり動かします`;
  if (how === 'parked') {
    if (tr.ang > 4) tip = L(`칸 안에서 ${tr.ang.toFixed(0)}° 비뚤어졌어요. 마지막에 핸들을 똑바로 풀고, 양쪽 거울로 선과 평행한지 봐요`, `枠の中で${tr.ang.toFixed(0)}°曲がっています。最後にハンドルをまっすぐに戻し、両側のミラーで線と平行か確かめましょう`);
    else if (Math.abs(tr.off) > 0.28) tip = L(`칸 안에서 ${tr.off > 0 ? '오른쪽' : '왼쪽'}으로 ${Math.round(Math.abs(tr.off) * 100)}cm 치우쳤어요. 들어가는 동안 양쪽 거울로 선까지의 간격을 비교해요`, `枠の中で${tr.off > 0 ? '右' : '左'}に${Math.round(Math.abs(tr.off) * 100)}cm寄っています。入れながら左右のミラーで線までの間隔を比べましょう`);
    else if (tr.min[tight] && tr.min[tight].d > 0.35) tip = L('아주 좋아요. 다음엔 반대쪽 칸으로 해 봐요', 'とても上手です。次は反対側の枠でやってみましょう');
  }
  tr.tip = tip;
  G.say(c ? L(`${c.part}${ga(c.part)} ${sideName(c.side, c.kind)}에 닿았어요`, `${c.part}が${sideName(c.side, c.kind)}に当たりました`) : how === 'parked' ? L('주차 완료', '駐車できました') : how === 'nosein' ? L('앞으로 넣었어요', '前から入れました') : L('다른 칸이에요', '別の枠です'), true);
  if (G.sfx) G.sfx(how === 'parked' ? 'ok' : 'bad');
  // the card comes a moment later, for this try only: a retry, another stage or the menu in between cancels it,
  // and while paused it waits for the game to come back
  cancelCard();
  resT = setTimeout(function show() {
    const m = G.mode.s;
    if (lot.tr !== tr || !m || !G.inLotStage() || m.over) { resT = 0; return; }
    if (!G.running) { resT = setTimeout(show, 300); return; }
    resT = 0; showResult(tr);
  }, how === 'touch' ? 700 : 900);
}

function showResult(tr) {
  const box = $('report'), list = $('rlist'), how = tr.how, c = tr.contact;
  // Career parking has a finish line. Free practice keeps the layout picker and repeated attempts.
  if (G.mode.s?.opts?.chapter && !tr.demo && (how === 'parked' || G.mode.s.st.id === 'p1')) {
    G.finishStage('done');
    if (G.mode.s.st.id === 'p1') draw(tr);
    return;
  }
  $('rtitle').textContent = how === 'parked' ? L('주차 완료', '駐車できました') : how === 'touch' ? L('접촉했어요', 'ぶつかりました') : how === 'nosein' ? L('앞으로 넣었어요', '前から入れました') : L('다른 칸에 세웠어요', '別の枠に止めました');
  $('rtitle').className = how === 'parked' ? 'good' : 'bad';
  const t = tr.tight && tr.min[tr.tight];
  $('rscore').textContent = c ? '0cm' : t ? `${Math.round(t.d * 100)}cm` : '—';
  $('runit').textContent = c ? L(`닿은 곳: ${c.part} → ${sideName(c.side, c.kind)}`, `当たった所：${c.part} → ${sideName(c.side, c.kind)}`) : t ? L(`가장 가까웠던 곳: ${sideName(tr.tight, t.kind)}`, `いちばん近かった所：${sideName(tr.tight, t.kind)}`) : '';
  $('rsub').textContent = L(`마트 후진 주차 · ${lot.side === 'R' ? '오른쪽 칸' : '왼쪽 칸'} · ${lot.attempt}번째 · ${Math.round(tr.t)}초 · 다시 꺾기 ${Math.max(0, tr.rev - 1)}번`, `スーパーでバック駐車・${lot.side === 'R' ? '右の枠' : '左の枠'}・${lot.attempt}回目・${Math.round(tr.t)}秒・切り返し${Math.max(0, tr.rev - 1)}回`);
  list.innerHTML = '';
  const item = (head, body, cls) => { const li = document.createElement('li'); if (cls) li.className = cls; const b = document.createElement('b'); b.textContent = head; const sm = document.createElement('small'); sm.textContent = body; li.append(b, sm); list.appendChild(li); };
  item(L('다음에 해 볼 것', '次に試すこと'), tr.tip || L('좋아요. 같은 자리에서 한 번 더 해 보면 감각이 굳어요', 'いいですね。同じ場所でもう一度やると感覚が定着します'), 'focus');
  const cm = k => tr.min[k] ? `${Math.round(tr.min[k].d * 100)}cm` : '—';
  item(L('앞뒤 양옆에서 가장 가까웠던 거리', '前後左右でいちばん近づいた距離'), L(`왼쪽 ${cm('left')} · 오른쪽 ${cm('right')} · 뒤 ${cm('rear')} · 앞 ${cm('front')}`, `左 ${cm('left')}・右 ${cm('right')}・後ろ ${cm('rear')}・前 ${cm('front')}`));
  if (how === 'parked') item(L('칸 안의 자리', '枠の中の位置'), L(`${Math.abs(tr.off) < 0.05 ? '가운데' : (tr.off > 0 ? '오른쪽으로 ' : '왼쪽으로 ') + Math.round(Math.abs(tr.off) * 100) + 'cm'} · 각도 ${tr.ang.toFixed(1)}°`, `${Math.abs(tr.off) < 0.05 ? '真ん中' : (tr.off > 0 ? '右へ' : '左へ') + Math.round(Math.abs(tr.off) * 100) + 'cm'}・角度 ${tr.ang.toFixed(1)}°`));
  if (tr.rev > 1) item(L(`다시 꺾기 ${tr.rev - 1}번`, `切り返し ${tr.rev - 1}回`), L('멈춰서 다시 맞춘 건 좋은 판단이에요. 연습에서는 몇 번이든 괜찮아요', '止まって直したのは良い判断です。練習では何回でも大丈夫です'));
  item(L('이번 연습', '今回の練習'), L(`${lot.stats.tries}번 중 ${lot.stats.parked}번 주차`, `${lot.stats.tries}回中 ${lot.stats.parked}回 駐車`));
  // the personal record for this layout and car: the last five tries, and this one against the last success
  const pv = tr.prev;
  if (pv && !tr.demo) {
    const side = o => `${o.off > 0 ? '右' : '左'}に${Math.round(Math.abs(o.off) * 100)}cm`;
    const cmp = how === 'parked' && pv.last ? (Math.abs(tr.off) < Math.abs(pv.last.off) - 0.03 ? `${side(pv.last)} → ${side({ off: tr.off })}。前より中央に寄せられました` : Math.abs(tr.off) > Math.abs(pv.last.off) + 0.03 ? `${side(pv.last)} → ${side({ off: tr.off })}。前回のほうが中央でした` : `前回とほぼ同じ位置（${side({ off: tr.off })}）です`) : how === 'parked' ? `中央から${side({ off: tr.off })}・角度${tr.ang.toFixed(1)}°` : '';
    item(`${LAYOUTS[lot.layout].name}の記録（この車で最近${pv.n}回中 ${pv.ok}回成功）`, cmp || '成功すると、枠の中の位置を前回と比べます');
  }
  draw(tr);
  $('rnext').hidden = false; $('rnext').textContent = G.mobile ? L('같은 자리에서 다시', '同じ場所でもう一度') : L('같은 자리에서 다시 (Enter)', '同じ場所でもう一度（Enter）');
  $('rretry').textContent = lot.side === 'R' ? L('왼쪽 칸으로 해 보기', '左側の枠でやってみる') : L('오른쪽 칸으로 해 보기', '右側の枠でやってみる');
  const mission = G.mode.s && G.mode.s.inLot;   // the end of the drive to the supermarket: finish with its report
  $('rmenu').textContent = mission ? L('결과 보기', '結果を見る') : L('그만하기', 'おわる');
  // (the card is shared with the stage results: no replay button or primary retry left from one of those)
  const rp = $('rreplay'); rp.hidden = true; rp.onclick = null; $('rretry').className = 'go alt';
  const close = () => { box.hidden = true; G.ui.paused(false); };
  $('rnext').onclick = () => { close(); lot.retry(); };
  $('rretry').onclick = () => { close(); lot.flip(); };
  const inline = (head, body, btns) => { item(head, body, 'tip'); const li = list.lastChild; for (const [t, fn] of btns) { const b = document.createElement('button'); b.className = 'see'; b.textContent = t; b.onclick = () => { close(); fn(); }; li.appendChild(b); } };
  // the other layouts, one variable changed at a time
  if (!mission && !tr.demo) {
    const others = Object.keys(LAYOUTS).filter(k => k !== lot.layout).map(k => [LAYOUTS[k].name, () => { lot.setLayout(k); reset(); G.say(`${LAYOUTS[k].name}の練習です。${LAYOUTS[k].way}`, true); }]);
    if (G.carSpec && G.carSpec.L < 4.6 && G.chooseCar) others.push(['長い車で', () => { box.hidden = true; G.chooseCar('alphard'); G.ui.begin('p1', { layout: lot.layout }); }]);
    inline('ほかの配置で練習', `いまは「${LAYOUTS[lot.layout].name}」（${LAYOUTS[lot.layout].beside}）`, others);
  }
  if (tr.demo) {
    // the お手本 shown: now the player's turn, from the same spot
    $('rtitle').textContent = 'お手本はここまで'; $('rtitle').className = 'neutral';
    $('rnext').textContent = 'じぶんでやってみる'; $('rretry').textContent = 'もう一度お手本を見る'; $('rretry').onclick = () => { close(); lot.demo(); };
  } else if (mission && how === 'parked') {
    // the supermarket reached and the car parked: the engine off, a chime, the shopping stamp. The result looks at
    // the drive and the parking apart; the way home comes after it
    P.engineOff = true; if (G.sfx) G.sfx('ok');
    $('rtitle').textContent = 'スーパーに着きました'; $('rtitle').className = 'good';
    item('買い物スタンプ ✓', tr.tip ? `駐車：${tr.tip}` : '駐車もきれいにできました', 'focus');
    $('rnext').textContent = '結果を見る'; $('rnext').onclick = () => { box.hidden = true; P.engineOff = false; G.finishStage('done'); };
    $('rretry').textContent = '駐車だけもう一度'; $('rretry').onclick = () => { close(); P.engineOff = false; lot.retry(); };
  } else if (lot.aligned && how === 'parked') {
    // the straight-in parking done: the next step is the player's choice, the real start or the town
    item('次はどうしますか', '同じ枠に、通り過ぎた位置から自分で入れてみるか、スーパーまで運転してみましょう', 'focus');
    $('rnext').textContent = '次は自分で入れてみる'; $('rnext').onclick = () => { close(); lot.setLayout('R'); reset(); G.say('今度は枠を通り過ぎた位置からです。Rでハンドルを切って入れましょう', true); };
    $('rretry').textContent = '街に出る'; $('rretry').onclick = () => { box.hidden = true; G.ui.begin('m4'); };
  } else if (!lot.aligned && lot.stats.touch >= 2 && !lot.offered) {
    // two touches: a お手本, or the lined-up start nearer the bay (always free)
    lot.offered = true;
    inline('うまくいかないときは', 'お手本を見るか、枠の正面のまっすぐな位置から練習できます', [['▶ お手本を見る', () => lot.demo()], ['まっすぐの位置から', () => { lot.setLayout('aligned'); reset(); G.say('枠の正面からです。Rに入れて、ハンドルはまっすぐ、ゆっくり下がります', true); }]]);
  }
  $('rmenu').onclick = () => { box.hidden = true; G.finishStage(mission ? 'done' : 'quit'); };
  box.hidden = false; G.ui.paused(true); $('rnext').focus();
}
// a plan of the bay: the cars round it, the ground the car swept on the way, where it ended (or touched) and the
// closest point
function draw(tr) {
  const cv2 = $('rmap'), g = cv2.getContext('2d'), Wc = cv2.width, Hc = cv2.height, sc = 22, cu = UT, cv = -4;
  const m = (x, z) => [Wc / 2 + (x - O.x - cu) * sc, Hc / 2 + (z - O.z - cv) * sc];
  const shape = q => { g.beginPath(); q.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); };
  const outline = ([x, z, yaw]) => { const cs = Math.cos(yaw), sn = Math.sin(yaw), hw = P.W / 2, hl = P.len / 2; return [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]].map(([lx, lz]) => m(x + lx * cs + lz * sn, z - lx * sn + lz * cs)); };
  g.fillStyle = '#2a2e33'; g.fillRect(0, 0, Wc, Hc);
  g.strokeStyle = '#e9e7df'; g.lineWidth = 2;
  for (const [v0, v1] of [ROW_A, ROW_B]) for (let k = 0; k <= NB; k++) { const a = m(O.x + U0 + BAY_W * k, O.z + v0), b = m(O.x + U0 + BAY_W * k, O.z + v1); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
  { const a = m(O.x + UT - BAY_W / 2, O.z + ROW_B[0]), b = m(O.x + UT + BAY_W / 2, O.z + ROW_B[1]); g.fillStyle = 'rgba(34,224,138,.25)'; g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); }
  for (const o of lot.obst) { g.fillStyle = o.kind === 'car' ? '#8d949b' : o.kind === 'hedge' ? '#4f7a3e' : '#6b6f74'; shape(o.poly.map(p => m(p[0], p[1]))); g.fill(); }
  // the car's outline every quarter metre of the way: the ground it swept (the inner rear cuts in, the nose swings out)
  g.fillStyle = 'rgba(58,160,255,.07)'; for (const p of tr.trail) if (p.length > 2) { shape(outline(p)); g.fill(); }
  g.strokeStyle = '#3aa0ff'; g.lineWidth = 2; g.lineJoin = g.lineCap = 'round'; g.beginPath(); tr.trail.forEach((p, i) => { const q = m(p[0], p[1]); i ? g.lineTo(...q) : g.moveTo(...q); }); g.stroke();
  const ct = tr.contact, end = ct ? ct.pose : [P.x, P.z, P.yaw];
  g.fillStyle = 'rgba(58,160,255,.55)'; g.strokeStyle = '#fff'; g.lineWidth = 2; shape(outline(end)); g.fill(); g.stroke();
  const label = (q, text) => { g.font = `800 16px ${G.JP}`; g.fillStyle = '#fff'; g.textAlign = q[0] > Wc - 170 ? 'right' : 'left'; g.fillText(text, q[0] + (q[0] > Wc - 170 ? -14 : 14), q[1] - 10); };
  if (ct) {
    // the part of the car that touched (orange ring) and the spot on what it touched (red)
    const [x, z, yaw] = ct.pose, cs = Math.cos(yaw), sn = Math.sin(yaw), q = m(x + ct.lx * cs + ct.lz * sn, z - ct.lx * sn + ct.lz * cs), o = m(ct.x, ct.z);
    g.strokeStyle = '#ffb020'; g.lineWidth = 3; g.beginPath(); g.arc(q[0], q[1], 11, 0, 7); g.stroke();
    g.fillStyle = '#ff4433'; g.beginPath(); g.arc(o[0], o[1], 6, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
    label(q, ct.part);
    return;
  }
  const t = tr.tight && tr.min[tr.tight];
  if (t) { const q = m(t.x, t.z); g.fillStyle = '#ff4433'; g.beginPath(); g.arc(q[0], q[1], 7, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); label(q, `${Math.round(t.d * 100)}cm`); }
}
}
