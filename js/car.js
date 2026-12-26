// Player car: any of the real models, right-hand drive automatic. Cockpit, mirrors and driving feel
// (power, weight, turning circle, seat height) come from the car's spec.
{
const T = THREE, PI = Math.PI, net = G.net;
const P = G.player = { x: 0, z: 0, yaw: 0, v: 0, steer: 0, thr: 0, thrHold: 0, brk: 0, brkHold: 0, emerg: false, gear: 'P', pbrake: true, blink: 0, hazard: false, look: 0, mlook: 0, glanceT: 0, glanceDir: 0, rpm: 800, acc: 0, curb: false, wall: false, hitV: 0, contact: null, view: 0, blinkMax: 0, len: 4.4, W: 1.7, dr: 1.2 };
const keys = G.keys = {};
let model = null, own = [], blinkStalk = null, shiftStick = null, roomMirror = null;   // own: GPU objects only the player's car uses (cockpit, mirrors), freed on a car change
// (the dashboard, trims and headliner wear the cabin photos, textures/int_*.jpg, tiled at realistic automotive grain scale)
G.T.dash.repeat.set(6, 6); if (G.T.dash.bump) G.T.dash.bump.repeat.set(6, 6);
G.T.trimTex.repeat.set(4.5, 4.5);
G.T.lining.repeat.set(5, 5);
const dashGrain = G.dataTex(128, 128, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); G.noise(g, w, h, 5000, 96, 162, 1.3, 0.55); });
const dark = G.std(0x141619, { roughness: 0.62, envMapIntensity: 0.38 }), trim = G.std(0x404246, { map: G.T.trimTex, roughness: 0.58, envMapIntensity: 0.42 }), liner = G.std(0xb8b4ae, { map: G.T.lining, roughness: 0.94, envMapIntensity: 0.34 }), soft = G.std(0xb6b8bc, { map: G.T.dash, bumpMap: G.T.dash.bump, bumpScale: 0.0018, roughness: 0.78, envMapIntensity: 0.4 }), dashLow = G.std(0x4d4f53, { map: G.T.trimTex, bumpMap: dashGrain, bumpScale: 0.0015, roughness: 0.84, envMapIntensity: 0.32 }), seatM = G.std(0x2d3036, { bumpMap: dashGrain, bumpScale: 0.004, roughness: 0.88 }), leather = G.std(0x1d1f23, { bumpMap: dashGrain, bumpScale: 0.0022, roughness: 0.44, envMapIntensity: 0.58 }), silver = G.std(0xc9ced4, { metalness: 0.82, roughness: 0.24, envMapIntensity: 0.9 }), hazardM = G.std(0xc8261e, { emissive: G.C(0x4a0b08), roughness: 0.35 });
const wakaba = G.tex(64, 72, (g) => { g.fillStyle = '#ffd400'; g.beginPath(); g.moveTo(32, 18); g.lineTo(4, 3); g.lineTo(4, 47); g.lineTo(32, 69); g.fill(); g.fillStyle = '#00a040'; g.beginPath(); g.moveTo(32, 18); g.lineTo(60, 3); g.lineTo(60, 47); g.lineTo(32, 69); g.fill(); }, false);
const wm = new T.MeshStandardMaterial({ map: wakaba, transparent: true, roughness: 0.45 });
// live 3D cockpit instrument cluster & center infotainment screen (module-level singletons so zero texture leaks on car swap)
const clusterCv = document.createElement('canvas'); clusterCv.width = 512; clusterCv.height = 224;
const clusterCtx = clusterCv.getContext('2d'), clusterTex = new T.CanvasTexture(clusterCv);
clusterTex.encoding = T.sRGBEncoding; clusterTex.anisotropy = 8;
const clusterMat = new T.MeshBasicMaterial({ map: clusterTex, toneMapped: false });
const naviTex = G.tex(320, 200, (g, w, h) => {
  g.fillStyle = '#10161e'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1b2836'; g.fillRect(8, 8, w - 16, h - 38);
  g.strokeStyle = '#2d4459'; g.lineWidth = 2;
  for (let x = 28; x < w - 16; x += 38) { g.beginPath(); g.moveTo(x, 10); g.lineTo(x + 14, h - 32); g.stroke(); }
  for (let y = 26; y < h - 32; y += 32) { g.beginPath(); g.moveTo(10, y); g.lineTo(w - 10, y - 8); g.stroke(); }
  g.strokeStyle = '#38a4ff'; g.lineWidth = 5; g.beginPath(); g.moveTo(w * 0.48, h - 34); g.lineTo(w * 0.48, 68); g.lineTo(w * 0.75, 62); g.stroke();
  g.fillStyle = '#ffd400'; g.beginPath(); g.moveTo(w * 0.48, 106); g.lineTo(w * 0.48 + 8, 124); g.lineTo(w * 0.48 - 8, 124); g.closePath(); g.fill();
  g.fillStyle = '#161b22'; g.fillRect(8, h - 28, w - 16, 20);
  g.fillStyle = '#8fa4b8'; g.font = '700 12px "M PLUS 1p",sans-serif'; g.fillText('NAVI  ·  AUDIO  ·  A/C 22.0°C', 18, h - 14);
}, false);
const naviMat = new T.MeshBasicMaterial({ map: naviTex, toneMapped: false });
G.naviTex = naviTex; G.naviMat = naviMat;   // drawn live in main.js
let lastClusterKey = '';
function drawCluster() {
  const kmh = Math.round(Math.abs(P.v) * 3.6), rpm = Math.round(P.rpm / 50) * 50, on = (G.time % 0.8) < 0.4;
  const blL = on && (P.blink === 1 || P.hazard), blR = on && (P.blink === -1 || P.hazard);
  const key = `${kmh}|${rpm}|${P.gear}|${P.pbrake ? 1 : 0}|${blL ? 1 : 0}|${blR ? 1 : 0}`;
  if (key === lastClusterKey) return;
  lastClusterKey = key;
  const g = clusterCtx, w = 512, h = 224;
  g.fillStyle = '#090c11'; g.fillRect(0, 0, w, h);
  const bg = g.createRadialGradient(256, 118, 10, 256, 118, 250);
  bg.addColorStop(0, '#131b26'); bg.addColorStop(1, '#07090d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const dial = (cx, cy, r, max, val, step, unit, redFrom) => {
    g.strokeStyle = 'rgba(130,165,205,0.22)'; g.lineWidth = 8;
    g.beginPath(); g.arc(cx, cy, r, PI * 0.78, PI * 2.22); g.stroke();
    for (let v = 0; v <= max; v += step) {
      const a = PI * (0.78 + 1.44 * (v / max)), red = redFrom && v >= redFrom;
      g.strokeStyle = red ? '#ff4238' : '#d8e4f0'; g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * (r - 11), cy + Math.sin(a) * (r - 11)); g.lineTo(cx + Math.cos(a) * (r + 2), cy + Math.sin(a) * (r + 2)); g.stroke();
      g.fillStyle = red ? '#ff5a52' : '#a9bacb'; g.font = '700 13px "M PLUS 1p",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(v), cx + Math.cos(a) * (r - 24), cy + Math.sin(a) * (r - 24));
    }
    const av = PI * (0.78 + 1.44 * Math.min(1, Math.max(0, val / max)));
    g.strokeStyle = '#38b6ff'; g.lineWidth = 8;
    g.beginPath(); g.arc(cx, cy, r, PI * 0.78, av); g.stroke();
    g.strokeStyle = '#ff4b3e'; g.lineWidth = 3.5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx - Math.cos(av) * 10, cy - Math.sin(av) * 10); g.lineTo(cx + Math.cos(av) * (r - 6), cy + Math.sin(av) * (r - 6)); g.stroke();
    g.fillStyle = '#25303d'; g.beginPath(); g.arc(cx, cy, 11, 0, PI * 2); g.fill();
    g.fillStyle = '#7f93a8'; g.font = '700 11px "M PLUS 1p",sans-serif'; g.fillText(unit, cx, cy + 32);
  };
  // A shift-light ribbon follows actual engine speed.
  for(let i=0;i<32;i++){
    g.fillStyle=i>rpm/200?'#1b2c43':i<23?'#1dbdfa':i<28?'#ffd452':'#ff4923';
    g.fillRect(65+i*12,11,9,7);
  }
  dial(112, 126, 76, 7, P.rpm / 1000, 1, '×1000r/min', 6);
  dial(400, 126, 76, 140, kmh, 20, 'km/h', 0);
  // center multi-info LCD
  g.fillStyle = '#0e151f'; g.strokeStyle = 'rgba(130,170,210,0.28)'; g.lineWidth = 1.5;
  g.fillRect(198, 44, 116, 144); g.strokeRect(198, 44, 116, 144);
  g.fillStyle = '#f2f6fa'; g.font = '800 44px "M PLUS 1p",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font='900 57px Arial,sans-serif';
  g.fillText(String(kmh), 256, 102);
  g.fillStyle = '#8aa0b6'; g.font = '700 12px "M PLUS 1p",sans-serif'; g.fillText('km/h', 256, 118);
  // gear box
  const gears = ['P', 'R', 'N', 'D'];
  gears.forEach((gr, idx) => {
    const gx = 212 + idx * 24, onG = P.gear === gr;
    g.fillStyle = onG ? (gr === 'R' ? '#ff4a3d' : gr === 'D' ? '#22d87a' : '#f0f4f8') : '#1c2530';
    g.fillRect(gx, 130, 20, 24);
    g.fillStyle = onG ? '#0b0e12' : '#657587'; g.font = '800 15px "M PLUS 1p",sans-serif'; g.textAlign = 'center';
    g.fillText(gr, gx + 10, 148);
  });
  // turn arrows & parking brake lamp
  const arrow = (x, dir, lit) => {
    g.fillStyle = lit ? '#2ef06e' : '#16281e';
    g.beginPath(); g.moveTo(x + dir * 16, 24); g.lineTo(x, 12); g.lineTo(x, 19); g.lineTo(x - dir * 14, 19); g.lineTo(x - dir * 14, 29); g.lineTo(x, 29); g.lineTo(x, 36); g.closePath(); g.fill();
  };
  arrow(214, -1, blL); arrow(298, 1, blR);
  g.fillStyle = P.pbrake ? '#ff3b30' : '#261518';
  g.font = '800 14px "M PLUS 1p",sans-serif'; g.textAlign = 'center'; g.fillText('(P)', 256, 176);
  clusterTex.needsUpdate = true;
}
G.mirrors = [];
G.eye = new T.Object3D();
const B = G.bounce = { y: 0, vy: 0, p: 0, vp: 0, r: 0, vr: 0, h: [0, 0, 0, 0] };   // the body's bounce (see the update)

G.setPlayerCar = (id, color, rim) => {
  const s = G.CARS[id], bodyPaint = G.carPaint(color ?? s.colors[0]);
  if (model) { G.scene.remove(model.g); for (const o of own) o.dispose(); }
  own = []; G.mirrors.length = 0; lastClusterKey = '';
  model = G.buildCar(id, color, { interior: true, rim });
  const shared = new Set(); model.g.traverse(o => { if (o.geometry) shared.add(o.geometry); });   // body parts are cached for traffic too
  const car = G.car = model.g; G.carSpec = s; G.carModel = model;
  P.id = id; P.len = s.L; P.W = s.W;
  // (the Jimny's spare wheel stands 22 cm behind its back door: what touches walls, the sensors and the bay lines
  // reach that far too, as one sees it)
  P.rearX = s.spare ? 0.22 : 0;
  // physics from the spec, power and mass for acceleration, and the steering lock from the turning circle: the
  // catalogue's minimum turning radius is the circle of the outer front wheel at full lock, and the turn is
  // about a centre in line with the rear axle, whose middle runs wheelbase / tan(lock) from it
  const ht = s.W / 2 - s.tw * 0.55;                                    // nominal half track for steering, independent of the visual inset
  P.maxSteer = Math.atan(s.wb / (Math.sqrt(Math.max(1, s.turn * s.turn - s.wb * s.wb)) - ht));
  P.wb = s.wb; P.kw = s.kw; P.kg = s.kg;
  P.dr = s.fo + s.wb - s.L / 2;                                         // the rear axle, behind the body's centre
  const HL = s.L / 2, box = (w, h, d, m, x, y, z, parent = car) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); parent.add(o); return o; };
  // beginner marks front and back (若葉マーク) placed flush on the outer bodywork
  {
    const cg = model;
    const placeWk = (front, xOff, yPos) => {
      const { p, ang } = cg.onFace(xOff, yPos, front);
      const m = G.add(new T.PlaneGeometry(0.15, 0.175), wm, p[0], p[1], p[2] + (front ? -0.014 : 0.014), car);
      m.rotation.y = (front ? PI : 0) - ang;
    };
    placeWk(false, Math.min(0.38, s.W * 0.24), model.lamps ? model.lamps.rear.y - .215 : s.plateR + .18);
    placeWk(true, -Math.min(0.34, s.W * 0.22), model.lamps ? model.lamps.front.y - .193 : s.plateF + .14);
  }
  // ---- cockpit, shaped from this car's windscreen and roof
  const [b0] = s.belt, fA = b0[0], yA = b0[1], ttop = s.H;
  const wi = s.W / 2 - 0.085, z = f => f - HL;
  const prof = (pts, w, x = 0, bev = 0.012) => {
    const sh = new T.Shape(); sh.moveTo(...pts[0]); for (const p of pts.slice(1)) sh.lineTo(...p);
    const g = new T.ExtrudeGeometry(sh, { depth: Math.max(0.02, w - 2 * bev), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2 }).toNonIndexed();
    g.translate(0, 0, -(w - 2 * bev) / 2); g.rotateY(-PI / 2); g.translate(x, 0, 0);
    return G.smoothNormals ? G.smoothNormals(g, 48) : g;
  };
  // matte black wiper cowl deck & full-width upper dash pad sealing both A-pillar bases cleanly
  const ex = s.eye[0], ey = s.eye[1], ez = z(s.eye[2]);
  const dz0 = z(fA) - 0.04, dz1 = Math.min(z(fA) + 0.58, ez - 0.56), dp = Math.min(0.24, (dz1 - dz0) * 0.5);   // dp: where the pad's crown sits (a seat far forward leaves a shallow dash)
  const shroud = Math.max(.08,yA-ey+.34);
  box(s.W - .26, shroud, .16, dark, 0, yA-shroud*.5+.006, dz0+.04);
  const padY = Math.min(yA, ey-.251);
  // two-tone sculpted dashboard: soft-touch upper pad + warm slate lower knee panel + satin silver accent strip
  G.add(prof([[dz0, padY - 0.005], [dz0 + dp, padY + 0.028], [dz1 - 0.02, padY + 0.034], [dz1 + 0.025, padY - 0.06], [dz1 - 0.01, padY - 0.14], [dz0, padY - 0.14]], wi * 2 - 0.015), soft, 0, 0, 0, car);
  G.add(prof([[dz0 + 0.06, padY - 0.14], [dz1 + 0.02, padY - 0.14], [dz1 - 0.03, padY - 0.5], [dz0 + 0.06, padY - 0.5]], wi * 2 - 0.01, 0, 0.008), dashLow, 0, 0, 0, car);
  box(wi * 2 - 0.04, 0.014, 0.02, silver, 0, padY - 0.072, dz1 + 0.024);
  // small encouraging wakaba card resting on the far-left dashboard corner
  { const wk = G.add(new T.PlaneGeometry(0.085, 0.10), wm, -(wi - 0.16), padY + 0.044, dz0 + dp, car); wk.rotation.set(-0.55, 0.28, -0.08); }
  // driver's meter binnacle anchored at dz1 (well ahead of the steering wheel) so the live gauges are framed cleanly through the wheel rim
  const gy = ey - 0.232;   // its hood stays 20 cm under the eye so the road shows over it (in a low car it sinks into the dash)
  if (gy + 0.08 > padY + 0.05) G.add(prof([[dz1 - 0.22, padY + 0.02], [dz1 - 0.08, gy + 0.08], [dz1 + 0.015, gy + 0.078], [dz1 + 0.01, padY + 0.01]], 0.42, ex, 0.012), soft, 0, 0, 0, car);
  box(0.384, 0.148, 0.016, dark, ex, gy - 0.002, dz1 + 0.028);
  box(0.392, 0.006, 0.018, rim || silver, ex, gy + 0.072, dz1 + 0.028);
  box(wi * 1.15, 0.006, 0.045, dark, 0, padY + 0.026, dz0 + dp - 0.02);
  {
    const cl = G.add(new T.PlaneGeometry(0.378, 0.14), clusterMat, ex, gy - 0.002, dz1 + 0.042, car);
    drawCluster();
  }
  // side AC vents + floating center infotainment tablet display + hazard switch & climate dials
  for (const vx of [-wi + 0.11, wi - 0.11]) {
    box(0.11, 0.055, 0.025, dark, vx, padY - 0.028, dz1 + 0.022);
    box(0.118, 0.062, 0.012, silver, vx, padY - 0.028, dz1 + 0.018);
    for(const h of [-.016,0,.016]) box(.102,.004,.004,dashLow,vx,padY-.028+h,dz1+.036);
  }
  const cx = 0, ny = Math.min(ey-.202,Math.max(padY + 0.068, gy - 0.005));
  box(0.28, 0.175, 0.026, dark, cx, ny, dz1 + .056);
  box(0.292, 0.186, 0.014, silver, cx, ny, dz1 + .052);
  G.add(new T.PlaneGeometry(0.258, 0.152), naviMat, cx, ny, dz1 + .071, car);
  box(0.32, 0.16, 0.06, trim, cx, padY - 0.08, dz1 + 0.005);
  box(0.042, 0.03, 0.018, hazardM, cx, padY - 0.035, dz1 + 0.036);
  for (const dx of [-0.09, 0, 0.09]) {
    const knob = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.016, 16).rotateX(PI / 2), silver);
    knob.position.set(cx + dx, padY - 0.12, dz1 + 0.036); car.add(knob);
  }
  // center console & automatic shift gate between seats
  const conY = s.sill + 0.22;
  box(0.22, 0.24, 0.68, trim, cx, conY, ez - 0.12);
  box(0.11, 0.02, 0.18, dark, cx + 0.02, conY + 0.125, ez - 0.28);
  box(0.12, 0.012, 0.19, silver, cx + 0.02, conY + 0.121, ez - 0.28);
  shiftStick = new T.Group(); shiftStick.position.set(cx + 0.02, conY + 0.125, ez - 0.28); car.add(shiftStick);
  box(0.016, 0.09, 0.016, silver, 0, 0.045, 0, shiftStick);
  box(0.055, 0.032, 0.042, leather, 0, 0.095, 0, shiftStick);

  // floor, headliner, sun visors & overhead console, door trims with armrests
  box(s.W - 0.22, 0.04, s.L - 0.95, dark, 0, s.sill + 0.08, 0.1);
  const ck = G.carGeoms(id).cockpit, ws = model.windshield || ck.wsTop, wsT = ws;
  const roofHalf = model.roofHalf || wi;
  G.add(new T.PlaneGeometry(roofHalf * 2, Math.max(.35, s.roof[1] - wsT[0])).rotateX(PI / 2), liner, 0, ttop - 0.065, z((wsT[0] + s.roof[1]) / 2 + 0.04), car);
  box(roofHalf * 2 - 0.035, 0.04, 0.15, liner, 0, wsT[1] - 0.018, z(wsT[0]) + 0.064);
  for (const sd of [-1, 1]) box(roofHalf * 0.72, 0.018, 0.13, liner, sd * roofHalf * 0.5, wsT[1] - 0.031, z(wsT[0]) + 0.14).rotation.x = 0.04;   // folded up, as while driving
  for (const sd of [-1, 1]) {
    const dLen = Math.min(2.6, s.L - fA - 0.55), dZ = z(fA + dLen / 2 + 0.02);
    // Keep the cabin liner inside the concave lower side, even at the
    // deepest point of the roadster's door. Preserve the driver's eye point.
    const inner = s.W / 2 - (id==='roadster'||id==='prius' ? .046 : .023);
    box(0.064, 0.44, dLen, trim, sd * (inner - 0.095), yA - 0.18, dZ);
    box(0.085, 0.07, dLen, soft, sd * (inner - 0.111), yA - 0.022, dZ);
    box(0.065, 0.045, 0.48, dashLow, sd * (inner - 0.135), yA - 0.16, ez - 0.12);
    // single seamless A-pillar covering the glasshouse edge cleanly (zero double-bar gap)
    const a0 = new T.Vector3(sd * (ck.gBelt - 0.02), yA - 0.01, z(fA) + 0.01), a1 = new T.Vector3(sd * (roofHalf - 0.02), ws[1] - 0.02, z(ws[0]) + 0.01);
    const len = a0.distanceTo(a1), pil = box(0.061, len + 0.04, 0.074, id==='roadster'?trim:liner, (a0.x + a1.x) / 2, (a0.y + a1.y) / 2, (a0.z + a1.z) / 2);
    pil.lookAt(a1); pil.rotateX(PI / 2);
    const seal = box(0.016, len + 0.03, 0.022, dark, (a0.x + a1.x) / 2 - sd * 0.033, (a0.y + a1.y) / 2, (a0.z + a1.z) / 2 - 0.018);
    seal.lookAt(a1); seal.rotateX(PI / 2);
    for (const pf of s.pillars) box(0.07, ttop - yA - 0.08, 0.105, trim, sd * (ck.gBelt - 0.045) * (1 - s.tumble * 0.5), (yA + ttop) / 2, z(pf));
  }
  // articulated wipers parked along the bottom of the windscreen
  G.wipers = [];
  {
    const A0 = new T.Vector3(0, yA + 0.026, z(fA) + 0.022), A1 = new T.Vector3(0, wsT[1], z(wsT[0]));
    const up = A1.clone().sub(A0).normalize(), xa = new T.Vector3(1, 0, 0), nIn = new T.Vector3().crossVectors(xa, up).normalize();
    const basis = new T.Matrix4().makeBasis(xa, up, nIn), L = Math.min(0.6, s.W * 0.35);
    for (const px of [0.28, -0.34]) {
      const outer = new T.Group(); outer.position.copy(A0).add(new T.Vector3(px * s.W / 1.7, 0, 0)).addScaledVector(nIn, -0.025); outer.quaternion.setFromRotationMatrix(basis); car.add(outer);
      const inner = new T.Group(); inner.userData.dir = -1; outer.add(inner);
      inner.add(new T.Mesh(new T.BoxGeometry(L * 0.55, 0.014, 0.016).translate(-L * 0.275, 0, 0), dark));
      inner.add(new T.Mesh(new T.BoxGeometry(L * 0.62, 0.018, 0.022).translate(-L * 0.68, 0.004, 0.004), dark));
      G.wipers.push(inner);
    }
  }
  // contoured seats with bolsters & headrests
  for (const sx of [-ex, ex]) {
    box(0.48, 0.12, 0.5, seatM, sx, ey - 0.72, ez + 0.08);
    box(0.48, 0.62, 0.12, seatM, sx, ey - 0.38, ez + 0.36).rotation.x = -0.16;
    box(0.26, 0.19, 0.095, seatM, sx, ey + 0.06, ez + 0.42);
  }
  // steering column, RHD turn-signal/wiper stalks, and contoured 3-spoke leather/silver steering wheel
  const col = new T.Group(); col.position.set(ex, ey - 0.286, ez - 0.44); col.rotation.x = -0.35; car.add(col);
  box(0.11, 0.10, 0.3, dark, 0, -0.015, -0.17, col);
  // left wiper stalk & right RHD blinker stalk
  {
    const ws2 = new T.Mesh(new T.CylinderGeometry(0.008, 0.011, 0.14, 10).rotateZ(PI / 2), dark);
    ws2.position.set(-0.11, 0.01, -0.055); ws2.rotation.z = 0.18; col.add(ws2);
    blinkStalk = new T.Group(); blinkStalk.position.set(0.04, 0.01, -0.055); col.add(blinkStalk);
    const bs = new T.Mesh(new T.CylinderGeometry(0.008, 0.011, 0.14, 10).rotateZ(-PI / 2), dark);
    bs.position.set(0.07, 0.015, 0); bs.rotation.z = 0.18; blinkStalk.add(bs);
  }
  const wheel = G.wheel = new T.Group(); col.add(wheel);
  wheel.add(new T.Mesh(new T.TorusGeometry(0.182, 0.022, 16, 48), leather));
  // Padded grips, a stitched inner seam and twelve-o'clock wheel marker.
  const accent = rim || (id==='roadster' ? hazardM : silver);
  const stitches=[],grips=[],buttons=[];
  for (const sign of [-1,1]) {
    const grip=new T.SphereGeometry(1,12,12);
    grip.scale(.029,.059,.025);grip.translate(sign*.17,.057,0);grips.push(grip);
    const plate=new T.BoxGeometry(.061,.039,.018);
    plate.translate(sign*.105,.006,.012);grips.push(plate);
    for(let i=0;i<3;i++){
      const key=new T.BoxGeometry(.011,.004,.002);
      key.translate(sign*(.089+i*.016),.007,.022);buttons.push(key);
    }
  }
  for(let i=0;i<60;i++){
    const a=i*PI/30;
    const stitch=new T.BoxGeometry(.0075,.0018,.0018);
    stitch.translate(0,.17,.0188);stitch.rotateZ(a);stitches.push(stitch);
  }
  wheel.add(new T.Mesh(T.BufferGeometryUtils.mergeBufferGeometries(grips),leather));
  wheel.add(new T.Mesh(T.BufferGeometryUtils.mergeBufferGeometries([...buttons,...stitches]),silver));
  wheel.add(new T.Mesh(new T.TorusGeometry(.182,.0228,14,6,.083).rotateZ(PI/2-.0415),accent));
  box(0.32, 0.032, 0.022, leather, 0, -0.005, -0.002, wheel);
  box(0.28, 0.01, 0.024, rim || silver, 0, -0.016, 0, wheel);
  box(0.042, 0.155, 0.022, leather, 0, -0.088, -0.002, wheel);
  box(0.016, 0.13, 0.025, rim || silver, 0, -0.095, 0, wheel);
  {
    const hub = new T.Mesh(new T.CylinderGeometry(0.058, 0.066, 0.045, 24).rotateX(PI / 2), leather);
    hub.position.set(0, -0.006, 0.012); wheel.add(hub);
    const ring = new T.Mesh(new T.TorusGeometry(0.024, 0.003, 8, 24), silver);
    ring.position.set(0, -0.006, 0.036); wheel.add(ring);
  }
  G.eye.position.set(ex, ey, ez); car.add(G.eye); G.eyeBase = [ex, ey, ez];
  // mirrors: high-clarity RTs, slim bezels, and exterior body-colored side-mirror shells positioned behind the mirror camera
  const mirror = (tw, th, pw, ph, fov, cp, cry, mp, mry, extSide = 0) => {
    const rt = new T.WebGLRenderTarget(tw, th); rt.texture.repeat.set(-1, 1); rt.texture.offset.set(1, 0); rt.texture.encoding = T.sRGBEncoding;
    const cam = new T.PerspectiveCamera(fov, pw / ph, 0.25, G.profile().mFar); cam.position.set(...cp); cam.rotation.y = cry; car.add(cam);
    const g = new T.Group(); g.position.set(...mp); g.rotation.y = mry; car.add(g);
    const glassM = new T.MeshBasicMaterial({ map: rt.texture, toneMapped: false });
    const glass = new T.Mesh(new T.PlaneGeometry(pw, ph), glassM); g.add(glass);
    const bz2 = extSide ? 0.014 : 0.012;
    box(pw + bz2, ph + bz2, 0.016, dark, 0, 0, -0.01, g);
    if (extSide) {
      // sculpted body-colored aerodynamic cap behind the glass (-Z in local mirror group) + door stalk arm
      const cap = new T.Mesh(new T.SphereGeometry(1, 18, 12, 0, PI * 2, 0, PI * 0.55).rotateX(-PI / 2), bodyPaint);
      cap.scale.set(pw * 0.56, ph * 0.58, 0.075); cap.position.set(0, 0, -0.014); g.add(cap);
      const stalk=box(.19, .029, .044, dark, extSide*(s.W/2-.035), mp[1]-.065, mp[2]-.019);
      stalk.rotation.z=extSide*.27;
    }
    G.mirrors.push({ rt, cam, side: extSide, glass }); own.push(rt, glassM);
    return g;
  };
  // the room mirror sits in the same place in the driver's view in every car (about 27° left and 15° up, as big as a
  // 22.5 cm mirror 58 cm away); under a low or steeply raked windscreen it comes nearer and is made smaller to match.
  // (a free drive looks a little further down, so there it hangs lower: at the lessons' height it would leave the
  // screen, and at the free drive's height a phone's small left door mirror would lie over it in a lesson)
  const gb = (z(wsT[0]) - z(fA)) / (wsT[1] - yA), ga = z(fA) - gb * yA;   // the glass: z = ga + gb * y
  const k = Math.max(0.5, Math.min(1, (ez - ga - gb * ey - 0.07) / (0.58 + 0.16 * gb), (Math.min(ttop - 0.07, wsT[1]) - 0.05 - ey) / 0.16));
  const rx = ex - 0.3 * k, ry = ey + 0.118 * k, rz = ez - 0.58 * k;
  roomMirror = { g: mirror(512, 144, 0.225 * k, 0.062 * k, 18, [0, ttop - 0.05, z(s.roof[1]) + 0.2], PI, [rx, ry, rz], 0.42, 0), y: ry, up: 0.042 * k };
  { const top = Math.min(ttop - 0.07, wsT[1]), h = top - ry - 0.02; if (h > 0.03) box(0.018, h, 0.018, dark, rx, ry + 0.02 + h / 2, rz - 0.015); }
  // back monitor (バックモニター)
  if (G.backCam) { G.eye.remove(G.backCam.screen); G.eye.remove(G.backCam.frame); }
  {
    const rt = new T.WebGLRenderTarget(448, 280); rt.texture.encoding = T.sRGBEncoding; rt.texture.repeat.set(-1, 1); rt.texture.offset.set(1, 0);
    const cam = new T.PerspectiveCamera(100, 1.6, 0.05, 80); cam.rotation.order = 'YXZ'; cam.rotation.set(-0.62, PI, 0); cam.position.set(0, Math.min(1.15, s.H * 0.6), HL + 0.02); cam.layers.enable(1); cam.layers.enable(4); car.add(cam);
    const hw = s.W / 2 + 0.05, gm = c => { const m = new T.MeshBasicMaterial({ color: G.C(c), depthWrite: false }); own.push(m); return m; };
    const gl = (w, d, x, zz, m) => { const o = new T.Mesh(G.flat(w, d), m); o.position.set(x, 0.03, zz); o.layers.set(1); car.add(o); };
    // fixed lines (car width and distance, red at 0.5 m) in teal; the moving path lines are yellow (guide.js)
    const teal = gm(0x36c9b0);
    for (const sx of [-1, 1]) gl(0.05, 2.7, sx * hw, HL + 0.35 + 1.35, teal);
    gl(hw * 2, 0.05, 0, HL + 0.5, gm(0xff3b2f)); gl(hw * 2, 0.05, 0, HL + 1.0, teal); gl(hw * 2, 0.05, 0, HL + 2.0, teal); gl(hw * 2, 0.05, 0, HL + 3.0, teal);
    const sm = new T.MeshBasicMaterial({ map: rt.texture, toneMapped: false, depthTest: false }), fm = new T.MeshBasicMaterial({ color: 0x12151a, depthTest: false });
    const screen = new T.Mesh(new T.PlaneGeometry(0.245, 0.153), sm), frame = new T.Mesh(new T.PlaneGeometry(0.264, 0.172), fm);
    screen.position.set(-0.25, -0.17, -0.6); frame.position.set(-0.25, -0.17, -0.601); screen.renderOrder = 11; frame.renderOrder = 10; screen.visible = frame.visible = false;
    G.eye.add(frame, screen); own.push(rt, sm, fm);
    G.backCam = { rt, cam, screen, frame };
  }
  const mf = z(fA) + 0.18, my = yA + 0.095;
  // camera sits just behind (+Z) the mirror glass so the mirror's own housing never occludes the view
  mirror(256, 176, 0.175, 0.122, 30, [-(s.W / 2 + 0.115), my, mf + 0.15], PI - 0.17, [-(s.W / 2 + 0.085), my, mf + 0.11], 0.84, -1);
  mirror(256, 176, 0.175, 0.122, 30, [s.W / 2 + 0.115, my, mf + 0.15], PI + 0.17, [s.W / 2 + 0.085, my, mf + 0.11], -0.58, 1);
  // drop shadow casting from interior cockpit parts so they never cast harsh self-shadows onto the dashboard
  car.traverse(o => { if (o.isMesh && (o.material === soft || o.material === dashLow || o.material === liner)) o.castShadow = false; });
  car.traverse(o => { if (o.geometry && !shared.has(o.geometry)) own.push(o.geometry); });
  P.model = model;
};

// ---- spawn: parked at the kerb on a quiet two-sided residential/town street near the test centre (nth > 0: the
// nth next best street, for a lesson that could not lay out its tasks from the first)
G.spawn = (nth = 0, inLane = false) => {
  const tgt = G.testCenter ? G.testCenter.gate : [0, 0];
  let best = null, bd = 1e9; const all = [];
  for (const ln of net.lanes) {
    const e = ln.e; if (ln.k !== ln.n - 1 || e.rank < 2 || e.rank > 4 || ln.len < 55 || e.oneway || e.course || e.limit < 20) continue;
    const p = G.polyAt(ln.pts, ln.cum, ln.len * 0.45), d = Math.hypot(p.x - tgt[0], p.z - tgt[1]);
    const [lx, lz] = G.leftOf(p.dx, p.dz);
    const sideBld = sd => (G.solidsNear(p.x + lx * sd * 11, p.z + lz * sd * 11) || []).some(it => it.poly);
    const score = d - (sideBld(1) && sideBld(-1) ? 260 : 0);
    if (score < bd) { bd = score; best = { ln, p }; }
    if (nth) all.push({ ln, p, score });
  }
  if (nth) { const seen = new Set(), byStreet = all.sort((a, b) => a.score - b.score).filter(c => !seen.has(c.ln.e) && seen.add(c.ln.e)); best = byStreet[Math.min(nth, byStreet.length - 1)] || best; }
  const { ln, p } = best, [lx, lz] = G.leftOf(p.dx, p.dz), off = inLane ? 0 : Math.max(0, ln.e.lw / 2 - P.W / 2 - 0.3);
  Object.assign(P, { x: p.x + lx * off, z: p.z + lz * off, yaw: G.face(p.dx, p.dz), v: 0, steer: 0, thr: 0, brk: 0, brkHold: 0, emerg: false, glanceT: 0, gear: 'P', pbrake: true, blink: 0, hazard: false });
  P.spawnLane = ln;
};

const toast = (m, k) => G.toast && G.toast(m, k);
// gear changes: out of P only with the brake on (shift lock); into P, and into R or D against the way the car is
// rolling, only once it has stopped completely (a creep's worth of roll is not stopped)
const STILL = 0.15;   // m/s, about 0.5 km/h
G.shift = g => {
  if (g === P.gear) return;
  if (P.engineOff) return toast('エンジンがかかっていません', 'warn');   // (an exam, before the engine is started)
  if (P.gear === 'P' && P.brk < 0.15) return toast(G.L('브레이크를 밟은 채로 기어를 바꾸세요 — シフトロック', 'ブレーキを踏んだままシフトを動かしましょう（シフトロック）'), 'warn');
  if (g === 'P' && Math.abs(P.v) > STILL) return toast(G.L('완전히 멈춘 뒤에 P에 넣으세요', '完全に止まってからPに入れましょう'), 'warn');
  if (g === 'R' && P.v > STILL) return toast(G.L('앞으로 움직이는 중에는 R에 안 들어가요. 완전히 멈춘 뒤에 바꾸세요', '前に動いている間はRに入りません。完全に止まってから切り替えましょう'), 'warn');
  if (g === 'D' && P.v < -STILL) return toast(G.L('후진 중에는 D에 안 들어가요. 완전히 멈춘 뒤에 바꾸세요', 'バック中はDに入りません。完全に止まってから切り替えましょう'), 'warn');
  // standing still with neither brake on, a shift is 安全措置不適 in the test (the car may creep off); out of P the
  // shift lock has already asked for the brake
  if (Math.abs(P.v) < STILL && P.brk < 0.1 && !P.pbrake && G.shiftNoBrake) G.shiftNoBrake();
  P.gear = g; G.sfx && G.sfx('shift');
};
// emergency stop: a second press of the brake within 0.3 s (or Shift+S) while moving
const emergency = () => { if (P.emerg || Math.abs(P.v) <= 3) return; P.emerg = true; toast(G.L('비상 제동', '緊急ブレーキ'), 'warn'); };
// brake assist (as in real cars): while the brake is held, brake as hard as it takes to stop short of a car,
// bike or person in the way. A late stop still reads as 急ブレーキ, but it does not end in a crash.
const assistNeed = () => {
  if (P.v < 2 || !G.nearMovers) return 0;
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw); let need = 0;
  for (const o of G.nearMovers(P.x + fx * 12, P.z + fz * 12)) {
    if (o === P || (o.ped && !o.onRoad && P.v > 4)) continue;   // walkers on the pavement count only when turning slowly past them
    const rx = o.x - P.x, rz = o.z - P.z, al = rx * fx + rz * fz, lat = Math.abs(rx * fz - rz * fx), half = o.ped || o.bike ? 0.3 : (o.W || 1.7) / 2;
    if (al <= 0 || lat > P.W / 2 + half + 0.3) continue;
    const moving = !o.ped && (o.npc || o.bike), head = moving ? o.hx * fx + o.hz * fz : 0;
    if (moving && head < -0.3 && lat > P.W / 2 + half - 0.1) continue;   // oncoming, passing beside us
    const rel = P.v - (moving ? Math.max(0, o.v * head) : 0); if (rel <= 0) continue;
    const gap = al - P.len / 2 - (o.ped ? 0.3 : (o.len || 4) / 2) - 1;
    need = Math.max(need, rel * rel / (2 * Math.max(0.4, gap)));
  }
  return need;
};
G.assistNeed = assistNeed;   // (the examiner's assist brake, exam.js)
let lastBrkTap = -9;
G.press = code => {
  const map = { Digit1: 'P', Digit2: 'R', Digit3: 'N', Digit4: 'D', Numpad1: 'P', Numpad2: 'R', Numpad3: 'N', Numpad4: 'D' };
  if (map[code]) G.shift(map[code]);
  else if (code === 'Space') { P.pbrake = !P.pbrake; G.sfx && G.sfx('pb'); }
  else if (code === 'KeyQ') { P.blink = P.blink === 1 ? 0 : 1; P.blinkMax = 0; }
  else if (code === 'KeyE') { P.blink = P.blink === -1 ? 0 : -1; P.blinkMax = 0; }
  else if (code === 'KeyH') P.hazard = !P.hazard;
  else if (code === 'KeyV') P.view = (P.view + 1) % 3;
  // a tap of Z or C is a full glance over that shoulder, held long enough to count as 目視
  else if (code === 'KeyZ' || code === 'KeyC') { P.glanceDir = code === 'KeyZ' ? 1 : -1; P.glanceT = 0.7; }
  else if (code === 'KeyS' || code === 'ArrowDown') { if (G.time - lastBrkTap < 0.3) emergency(); lastBrkTap = G.time; }
};
const world = (lx, lz) => { const c = Math.cos(P.yaw), s = Math.sin(P.yaw); return [P.x + lx * c + lz * s, P.z - lx * s + lz * c]; };

G.updatePlayer = dt => {
  const k = keys, gas = k.KeyW || k.ArrowUp, brake = k.KeyS || k.ArrowDown, s = G.carSpec;
  const pad = G.pad && G.pad.active ? G.pad : null, set = G.settings || {}, sens = set.steerSens || 1, ret = set.steerReturn ?? 1;
  const tp = G.touchPed || {}, touchBrk = tp.brk != null;
  // accelerator: the pad's trigger and the touch pedal are analogue (the touch pedal goes deeper as the finger
  // slides up); the key presses lightly for the first 0.7 s, then deeper the longer it is held
  if (pad && pad.thr !== null) { P.thr = pad.thr; P.thrHold = 0; }
  else if (tp.thr != null) { P.thr += (tp.thr - P.thr) * Math.min(1, dt * 10); P.thrHold = 0; }
  else if (gas) { P.thrHold += dt; const want = P.thrHold < 0.7 ? 0.3 : Math.min(1, 0.3 + (P.thrHold - 0.7) * 0.9); P.thr = P.thr < want ? Math.min(want, P.thr + dt * 2) : want; }
  else { P.thrHold = 0; P.thr = Math.max(0, P.thr - dt * 3); }
  // brake: the pad's trigger as it is; the touch pedal from the finger (squared, so the light end is fine enough
  // to inch along); the key comes on over a moment (a short tap only trims a creep) and settles at an everyday
  // stop, firmer the longer it is held, so a normal stop never reads as 急ブレーキ. The emergency stop and the
  // brake assist go harder.
  if (pad && pad.brk !== null) { P.brk = pad.brk; P.brkHold = 0; }
  else if (brake || touchBrk) {
    if (brake && (k.ShiftLeft || k.ShiftRight)) emergency();
    P.brkHold += dt;
    // the key held brakes firmly but stays under 0.4 G (急ブレーキ in a driving test): 0.42 × 8.5 m/s² plus rolling drag
    let cap = P.emerg ? 1 : touchBrk ? tp.brk * tp.brk : Math.min(0.42, 0.3 + Math.max(0, P.brkHold - 0.6) * 0.15);
    if (!P.emerg) {
      const need = assistNeed(), want = Math.min(1, (need - 0.16) / (8.5 * (G.env ? G.env.grip : 1)) * 1.15);
      if (want > cap) { cap = want; if (want > 0.55 && !P.assisted) { P.assisted = true; toast(G.L('브레이크 어시스트', 'ブレーキアシスト'), 'warn'); } }
    }
    P.brk = P.brk < cap ? Math.min(cap, P.brk + dt * (cap > 0.55 ? 6 : touchBrk ? 4 : 1.6)) : Math.max(cap, P.brk - dt * (touchBrk ? 4 : 2));
  } else { P.brkHold = 0; P.emerg = false; P.assisted = false; P.brk = Math.max(0, P.brk - dt * 4); }
  // the examiner's assist brake (exam.js): the car stops, whatever the driver does
  if (P.exBrake) { P.brk = Math.min(1, P.brk + dt * 14); P.thr = 0; }
  // brake override (as in real cars): with the brake on, the accelerator does nothing
  // The relaxed drive starts with D selected. Hold the car until the driver's first throttle input.
  const session = G.mode?.s;
  if (session?.waitGas) {
    if (P.thr > .02 || P.gear !== 'D') session.waitGas = false;
    else P.brk = Math.max(P.brk, .42);
  }
  const te = P.brk > 0.05 ? P.thr * Math.max(0, 1 - (P.brk - 0.05) / 0.05) : P.thr;
  if (P.thr > 0.2 && P.brk > 0.1) {
    P.bothT = (P.bothT || 0) + dt;
    if (P.bothT > 0.6 && G.time > (P.bothWarn || 0)) { P.bothWarn = G.time + 12; toast(G.L('액셀과 브레이크를 같이 밟고 있어요. 브레이크가 우선이에요', 'アクセルとブレーキを同時に踏んでいます。ブレーキが優先されます'), 'warn'); }
  } else P.bothT = 0;
  const sl = k.KeyA || k.ArrowLeft, sr = k.KeyD || k.ArrowRight;
  if (G.demoSteer != null) P.steer += (G.demoSteer - P.steer) * Math.min(1, dt * 12);   // お手本 (demo.js) at the wheel
  else if (G.touchSteer != null) P.steer += (G.touchSteer - P.steer) * Math.min(1, dt * 14);   // the touch wheel, held
  else if (pad && pad.steer !== null) P.steer += (pad.steer - P.steer) * Math.min(1, dt * 12);
  else if (sl && !sr) P.steer = Math.min(1, P.steer + dt * sens * (P.steer < 0 ? 2.2 : 1.1));
  else if (sr && !sl) P.steer = Math.max(-1, P.steer - dt * sens * (P.steer > 0 ? 2.2 : 1.1));
  else { const r = Math.min(1, Math.abs(P.v) / 5) * 1.5 * ret * dt; P.steer = Math.abs(P.steer) <= r ? 0 : P.steer - Math.sign(P.steer) * r; }
  if (P.blink && P.steer * P.blink > P.blinkMax) P.blinkMax = P.steer * P.blink;
  if (P.blink && P.blinkMax > 0.35 && P.steer * P.blink < 0.08) { P.blink = 0; P.blinkMax = 0; }

  const dir = P.gear === 'D' ? 1 : P.gear === 'R' ? -1 : 0, vd = P.v * dir;
  const kit = G.mode?.s?.cruise ? G.mode.s.performanceKit : null;
  let a = 0;
  if (dir) {
    // creep: strongest at a standstill, gone by about 6 km/h, so a light brake holds a steady crawl
    let drive = Math.max(0, Math.min(1.15, 1.15 * (1 - vd / 1.85)));
    // pull: limited by torque and grip off the line (more for a light car with a big engine), then by power
    const pw = P.kw * 1000 * 0.82 / P.kg, a0 = Math.min(3.8, 1.2 + pw * 0.03);   // W/kg at the wheels
    drive += te * (dir > 0 ? kit?.motor ?? 1 : 1) * Math.min(dir > 0 ? a0 : Math.min(2, a0 * 0.6), pw / Math.max(1.5, vd) * (dir > 0 ? 1 : 0.5));
    if (dir < 0 && vd > 5.5) drive = Math.min(drive, 0);
    a += drive * dir;
  }
  const drag = 0.00032 * (s.H * s.W / 2.4);
  a -= Math.sign(P.v) * (0.12 + drag * P.v * P.v + (P.curb ? 1.5 : 0));
  const grip = G.env ? G.env.grip : 1;
  const bd = P.brk * 8.5 * grip * (kit?.brake ?? 1) + (P.pbrake ? 4.5 : 0) + (P.gear === 'P' ? 14 : 0);
  let v = P.v + a * dt;
  v = Math.abs(v) <= bd * dt ? 0 : v - Math.sign(v) * bd * dt;
  P.acc = (v - P.v) / dt; P.v = v;

  // kinematic bicycle: yaw rate from the front-wheel angle, capped by grip. The rear axle rolls straight along
  // the car (no sideways slip at the back wheels) and the body turns about a centre in line with it, so the
  // inner rear wheel cuts inside the inner front one (内輪差) and the nose swings out
  const delta = P.steer * P.maxSteer;
  let yr = P.v * Math.tan(delta) / P.wb;
  const cap = 7.5 * grip / Math.max(1, Math.abs(P.v)); yr = Math.max(-cap, Math.min(cap, yr));
  const ox = P.x, oz = P.z, oy = P.yaw, ym = oy + yr * dt / 2;
  P.yaw = oy + yr * dt;
  P.x = ox + Math.sin(oy) * P.dr - Math.sin(ym) * P.v * dt - Math.sin(P.yaw) * P.dr;
  P.z = oz + Math.cos(oy) * P.dr - Math.cos(ym) * P.v * dt - Math.cos(P.yaw) * P.dr;
  // touching something solid: the car's outline against it, exactly (the same measure as every distance shown);
  // where and with what is kept for the feedback, then the car is put back
  P.hitV = 0; P.wall = false;
  if (Math.abs(P.v) > 0.01 || Math.abs(yr) > 0) {
    const c = G.carContact(...G.carBox()), rx = (P.rearX || 0) / 2;
    if (c && c.d <= 0) {
      const was = G.carContact(...G.carBox(ox, oz, oy));   // already touching before this step: only moving further in counts
      if (!was || was.d > 0 || c.d < was.d - 1e-4) { P.wall = true; P.contact = { x: c.x, z: c.z, lx: c.lx, lz: c.lz + rx, olx: c.olx, olz: c.olz + rx, kind: c.kind, it: c.it, pose: [P.x, P.z, P.yaw], v: P.v, t: G.time }; }
    }
  }
  if (P.wall) { P.hitV = Math.abs(P.v); P.x = ox; P.z = oz; P.yaw = oy; P.v = -P.v * 0.2; }
  // kerbs: a front or rear wheel up on the sidewalk
  const wl = P.W / 2 - 0.15, wf = -P.len / 2 + s.fo, wr = wf + s.wb;
  P.wheels = [[-wl, wf], [wl, wf], [-wl, wr], [wl, wr]].map(([lx, lz]) => net.locate(...world(lx, lz)));
  P.offCourse = P.wheels.filter(q => q.kind === 'off' && q.e && q.e.course && G.inCourse(P.x, P.z)).length;
  P.curb = P.wheels.some(q => q.kind === 'walk') || P.offCourse > 0;
  P.loc = net.locate(P.x, P.z);

  // engine note and tacho: fake stepped automatic (or CVT drone)
  const kmh = Math.abs(P.v) * 3.6, tops = s.gears === 4 ? [22, 45, 75, 200] : s.gears === 6 ? [18, 34, 52, 72, 95, 200] : [16, 32, 50, 70, 200];
  let target = 780 + te * (dir ? 400 : 3500);
  if (dir) {
    if (!s.gears && P.kw < 120) target = 1000 + Math.min(1, kmh / 60) * 900 + te * 2600 * Math.min(1, 0.4 + kmh / 50);
    else { let g = 0; while (kmh > tops[g]) g++; const lo = g ? tops[g - 1] : 0, f = (kmh - lo) / (tops[g] - lo); target = 820 + f * (1400 + 2600 * te) + te * 500; }
  }
  if (P.engineOff) target = 0;
  P.rpm += (target - P.rpm) * Math.min(1, dt * 6);

  const car = G.car;
  // the body on its springs: a wheel up on the kerb (0.15 m) lifts its corner, wheels off the course on the grass
  // bump a little; the body follows, overshoots a little and settles (about 2 Hz, lightly damped), with a jolt as
  // a tyre meets the kerb's edge. 'shake' (settings) is how much of it reaches the driver's eye
  P.odo = (P.odo || 0) + Math.abs(P.v) * dt;
  const hs = P.wheels.map((q, i) => q.kind === 'walk' ? 0.15 : q.kind === 'off' && q.e && q.e.course ? 0.012 * (1 + Math.sin(P.odo * 7.3 + i * 1.9)) : 0);
  for (let i = 0; i < 4; i++) if (Math.abs(hs[i] - B.h[i]) > 0.05) B.vy += Math.sign(hs[i] - B.h[i]) * Math.min(0.5, 0.12 + Math.abs(P.v) * 0.06);
  B.h = hs;
  const by = (hs[0] + hs[1] + hs[2] + hs[3]) / 4 * 0.9, bp = (hs[0] + hs[1] - hs[2] - hs[3]) / 2 / P.wb * 0.8, br = (hs[0] + hs[2] - hs[1] - hs[3]) / 2 / Math.max(1, P.W - 0.3) * 0.8;   // (the tyres and springs take some of it)
  const KS = 190, CS = 9.7, sdt = Math.min(dt, 1 / 30);
  B.vy += (KS * (by - B.y) - CS * B.vy) * sdt; B.y += B.vy * sdt;
  B.vp += (KS * (bp - B.p) - CS * B.vp) * sdt; B.p += B.vp * sdt;
  B.vr += (KS * (br - B.r) - CS * B.vr) * sdt; B.r += B.vr * sdt;
  car.position.set(P.x, B.y, P.z); car.rotation.set(B.p, P.yaw, -B.r, 'YXZ');
  model.roll(P.v * dt, delta);
  G.wheel.rotation.z = P.steer * 3 * PI;
  if (blinkStalk) blinkStalk.rotation.z = P.blink === 1 ? -0.22 : P.blink === -1 ? 0.22 : 0;
  if (shiftStick) { const gp = { P: -0.055, R: -0.018, N: 0.018, D: 0.055 }[P.gear] || 0; shiftStick.position.z = (G.eyeBase ? G.eyeBase[2] - 0.28 : -0.3) + gp; shiftStick.rotation.x = gp * 1.8; }
  if (P.view === 0) drawCluster();
  P.glanceT = Math.max(0, P.glanceT - dt);
  const side = k.KeyZ && !k.KeyC ? 1 : k.KeyC && !k.KeyZ ? -1 : (k.KeyZ && k.KeyC) || P.glanceT > 0 ? P.glanceDir : 0;
  const tgt = side * 1.25 + P.mlook + (pad && pad.look ? pad.look * 1.6 : 0);
  P.look += (tgt - P.look) * (set.inertia === false ? 1 : Math.min(1, dt * 8));   // (視点をなめらかに off: at once)
  const calm = 1 - (set.shake ?? 0.7);   // the part of the body's bounce the eye is spared
  const cruise = !!G.mode?.s?.cruise;
  const pitch = (cruise ? -.106 : -.04) + (set.pitch || 0);
  G.eye.rotation.set(pitch - calm * B.p, P.look, calm * B.r, 'YXZ');
  if (roomMirror) roomMirror.g.position.y = roomMirror.y + (cruise ? 0 : roomMirror.up);
  if (G.eyeBase) {
    G.eye.position.set(G.eyeBase[0], G.eyeBase[1] + (set.seatY || 0) - calm * B.y, G.eyeBase[2] + (set.seatZ || 0));
    const r = G.eyeRest = G.eyeRest || []; r[0] = G.eyeBase[0]; r[1] = G.eyeBase[1] + (set.seatY || 0); r[2] = G.eyeBase[2] + (set.seatZ || 0); r[3] = pitch;   // (looking straight ahead, the car still)
  }
  model.setLights(P.brk > 0.05, P.blink, P.hazard);
};
G.playerWorld = world;
}
