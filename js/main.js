// Game loop, scoring on the real road network, menus and stages, HUD and minimap, sound, input.
{
const T = THREE, P = G.player, keys = G.keys, net = G.net, $ = id => document.getElementById(id), hyp = Math.hypot, PI = Math.PI, SET = G.settings, L = G.L;
const cv = $('gl'), renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
const cam = new T.PerspectiveCamera(70, 1, 0.08, 2600); cam.layers.enable(3); cam.layers.enable(4);   // layer 3: the path lines, seen by this camera only; 4: decorations the mirrors leave out
// image-based lighting from the painted sky; rebuilt when the time of day or weather changes
const pmrem = new T.PMREMGenerator(renderer); let envRT = null;
G.env.renderer = renderer;
G.env.makeEnv = tex => {
  const sc = new T.Scene(); sc.add(new T.Mesh(new T.SphereGeometry(50, 32, 16), new T.MeshBasicMaterial({ map: tex, side: T.BackSide, toneMapped: false })));
  const gr = new T.Mesh(new T.CircleGeometry(48, 24).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: G.C(G.env.night ? 0x141414 : 0x6d6a62) })); gr.position.y = -2; sc.add(gr);
  const rt = pmrem.fromScene(sc, 0.02); if (envRT) envRT.dispose(); envRT = rt; G.scene.environment = rt.texture;
  sc.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });   // (made for each stage: freed, or two shapes a start stayed on the GPU)
};
G.env.makeEnv(G.T.sky);
// ---- lightweight native-MSAA-preserving HDR highlight bloom & optical vignette post-overlay
const post = (() => {
  const rtOpts = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat };
  const rtSrc = new T.WebGLRenderTarget(360, 225, rtOpts), rtA = new T.WebGLRenderTarget(360, 225, rtOpts), rtB = new T.WebGLRenderTarget(360, 225, rtOpts);
  const quadG = new T.PlaneGeometry(2, 2), ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const blurMat = new T.ShaderMaterial({
    uniforms: { tDiff: { value: null }, uStep: { value: new T.Vector2() }, uThresh: { value: 0.78 } },
    vertexShader: vs,
    fragmentShader: `
      uniform sampler2D tDiff; uniform vec2 uStep; uniform float uThresh; varying vec2 vUv;
      vec3 tap(vec2 uv){
        vec3 c = texture2D(tDiff, uv).rgb;
        if (uThresh > 0.0) {
          float l = max(max(c.r, c.g), c.b);
          float k = max(0.0, l - uThresh) / max(l, 0.0001);
          c = min(c * k, vec3(3.5));
        }
        return c;
      }
      void main(){
        vec3 s = tap(vUv) * 0.227027;
        s += (tap(vUv + uStep * 1.384615) + tap(vUv - uStep * 1.384615)) * 0.316216;
        s += (tap(vUv + uStep * 3.230769) + tap(vUv - uStep * 3.230769)) * 0.070270;
        gl_FragColor = vec4(s, 1.0);
      }`,
    depthTest: false, depthWrite: false, toneMapped: false
  });
  const addMat = new T.ShaderMaterial({
    uniforms: { tBloom: { value: rtB.texture }, uStrength: { value: 0.24 } },
    vertexShader: vs,
    fragmentShader: `
      uniform sampler2D tBloom; uniform float uStrength; varying vec2 vUv;
      void main(){
        vec3 b = texture2D(tBloom, vUv).rgb * uStrength;
        gl_FragColor = vec4(pow(max(b, vec3(0.0)), vec3(0.85)), 1.0);
      }`,
    blending: T.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false, toneMapped: false
  });
  const vigMat = new T.ShaderMaterial({
    vertexShader: vs,
    fragmentShader: `
      varying vec2 vUv;
      void main(){
        vec2 d = (vUv - 0.5) * vec2(1.12, 1.0);
        float a = smoothstep(0.36, 0.95, dot(d, d)) * 0.18;
        gl_FragColor = vec4(0.02, 0.03, 0.05, a);
      }`,
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false
  });
  const blurSc = new T.Scene(), blurMesh = new T.Mesh(quadG, blurMat); blurSc.add(blurMesh);
  const overSc = new T.Scene(); overSc.add(new T.Mesh(quadG, addMat), new T.Mesh(quadG, vigMat));
  return {
    setSize(w, h) {
      const bw = Math.max(128, Math.round(w * 0.28)), bh = Math.max(80, Math.round(h * 0.28));
      rtSrc.setSize(bw, bh); rtA.setSize(bw, bh); rtB.setSize(bw, bh);
    },
    render(scene, camera) {
      if (!G.profile().bloom || SET.bloom === false) return;
      const bc = G.backCam, hadScreen = bc && bc.screen.visible;
      if (hadScreen) bc.screen.visible = bc.frame.visible = false;
      renderer.setRenderTarget(rtSrc); renderer.render(scene, camera);
      if (hadScreen) bc.screen.visible = bc.frame.visible = true;
      const dark = G.env.night, dusk = G.env.time === 'dusk';
      blurMat.uniforms.tDiff.value = rtSrc.texture;
      blurMat.uniforms.uThresh.value = dark ? 0.7 : dusk ? 0.72 : 0.84;   // (at night only lamps glow: a signal's colour does not spread over its housing)
      blurMat.uniforms.uStep.value.set(1 / rtSrc.width, 0);
      renderer.setRenderTarget(rtA); renderer.render(blurSc, ortho);
      blurMat.uniforms.tDiff.value = rtA.texture;
      blurMat.uniforms.uThresh.value = -1.0;
      blurMat.uniforms.uStep.value.set(0, 1 / rtSrc.height);
      renderer.setRenderTarget(rtB); renderer.render(blurSc, ortho);
      addMat.uniforms.uStrength.value = dark ? 0.24 : dusk ? 0.24 : 0.18;
      renderer.setRenderTarget(null);
      const ac0 = renderer.autoClear; renderer.autoClear = false;
      renderer.render(overSc, ortho);
      renderer.autoClear = ac0;
    }
  };
})();
// ---- phones: the door mirrors again, small in the top corners. In the cockpit they sit low on each side, under the
// thumbs on the wheel and the pedals; up here they stay in sight while steering and braking (left on the left, right
// on the right, as seen in the car). The images are the mirrors' own, so they are the same as in the car
// How far a notch, a camera hole or the home bar reaches in (index.html, --sl and its kin): 0 but in the app. A phone
// turned the other way up moves them to the other side without a resize, so topPlace reads them again as it goes
const safe = { l: 0, t: 0, r: 0, b: 0 };
const readSafe = () => { const s = getComputedStyle(document.documentElement); for (const k in safe) safe[k] = parseFloat(s.getPropertyValue('--s' + k)) || 0; };
readSafe(); addEventListener('resize', readSafe);
const insets = (() => {
  const sc = new T.Scene(), oc = new T.OrthographicCamera(0, 1, 1, 0, -1, 1), quad = new T.PlaneGeometry(1, 1), list = [];
  const frameM = new T.MeshBasicMaterial({ color: 0x111317, depthTest: false, toneMapped: false });
  const touch = matchMedia('(pointer: coarse)');
  const on = () => touch.matches && P.view === 0 && running && !G.camOverride && !(G.replay && G.replay.on);
  const size = () => { const w = Math.round(mode()?.cruise ? Math.max(82,Math.min(156,innerHeight*.293)) : Math.max(96, Math.min(170, innerWidth * 0.17))); return { w, h: Math.round(w / 1.43) }; };
  // (left: under the room mirror, lower where that is seen lower, as on a tablet; right: under the menu icons, with the
  // map, when it is open, beside it)
  const topOf = side => safe.t + (side < 0 ? (mode()?.cruise ? Math.min(144,innerHeight*.26) : Math.min(100,innerHeight*.27)) : 62);
  // the room mirror's frame as the driver sees it looking straight ahead, whatever way the head is turned: its left end
  // and how low it comes at x
  const rest = new T.PerspectiveCamera(), rv = new T.Vector3();
  const roomAhead = () => {
    const mi = G.mirrors.find(m => !m.side), e = G.eyeRest; if (!mi || !e) return null;
    const g = mi.glass.parent, p = mi.glass.geometry.parameters;
    rest.fov = cam.fov; rest.aspect = cam.aspect; rest.updateProjectionMatrix(); rest.position.set(e[0], e[1], e[2]); rest.rotation.set(e[3], 0, 0); rest.updateMatrixWorld();
    const [a, b] = [-1, 1].map(k => { rv.set(k * (p.width / 2 + 0.006), -p.height / 2 - 0.006, 0).applyEuler(g.rotation).add(g.position).project(rest); return [(rv.x + 1) / 2 * innerWidth, (1 - rv.y) / 2 * innerHeight]; });
    return { l: a[0], low: x => Math.max(a[1], a[1] + (b[1] - a[1]) * Math.min(1, (x - a[0]) / (b[0] - a[0]))) };
  };
  // On a low screen the place above would put them behind the signals over the wheel, or behind the pedals: there they go
  // up as far as the room mirror (beside it, where the screen is wide) or the icons let them, and are made smaller for the rest
  const ctl = [...document.querySelectorAll('#tQ,#tE,#touch .ped')];
  let pos = {}, posAt = -1e9, posKey = '';
  const place = () => {
    const now = performance.now(), key = [innerWidth, innerHeight, !!mode()?.cruise, document.body.className].join(); if (key === posKey && now - posAt < 250) return pos;
    posKey = key; posAt = now;
    const s0 = size(), room = roomAhead(), qs = ctl.map(e => e.getBoundingClientRect()).filter(q => q.width);
    for (const side of [-1, 1]) {
      const left = w => side < 0 ? 8 + safe.l : innerWidth - 8 - safe.r - w, base = topOf(side), floor = Math.min(innerHeight, ...qs.filter(q => q.left < left(s0.w) + s0.w && q.right > left(s0.w)).map(q => q.top)) - 4;
      const beside = w => side > 0 || !room || left(w) + w + 4 <= room.l, below = w => room.low(left(w) + w) + 4;
      const want = w => beside(w) ? base : Math.max(base, below(w)), roof = w => side > 0 || !room ? base : beside(w) ? 8 + safe.t : below(w);
      let w = s0.w, h = s0.h, t = Math.min(want(w), floor - h);
      while (t < Math.min(want(w), roof(w)) && w > 72) { w -= 3; h = Math.round(w / 1.43); t = Math.min(want(w), floor - h); }
      pos[side] = { l: left(w), r: left(w) + w, t, b: t + h };
    }
    return pos;
  };
  return {
    // where they are on the screen now (none when they are not shown)
    rects() { if (!on()) return []; const p = place(); return G.mirrors.filter(m => m.side).map(m => Object.assign({}, p[m.side < 0 ? -1 : 1])); },
    render() {
      if (!on()) return;
      const sides = G.mirrors.filter(m => m.side);
      if (list.length !== sides.length || list.some((o, i) => o.mi !== sides[i])) {
        for (const o of list) { sc.remove(o.img, o.fr); o.img.material.dispose(); }
        list.length = 0;
        for (const mi of sides) { const img = new T.Mesh(quad, new T.MeshBasicMaterial({ map: mi.rt.texture, depthTest: false, toneMapped: false })), fr = new T.Mesh(quad, frameM); img.renderOrder = 2; fr.renderOrder = 1; sc.add(fr, img); list.push({ mi, img, fr }); }
      }
      const W = innerWidth, H = innerHeight, at = place();
      oc.right = W; oc.top = H; oc.updateProjectionMatrix();
      for (const o of list) {
        const q = at[o.mi.side < 0 ? -1 : 1], w = q.r - q.l, h = q.b - q.t, x = q.l + w / 2, y = H - q.t - h / 2;
        o.img.position.set(x, y, 0); o.img.scale.set(w, h, 1); o.fr.position.set(x, y, 0); o.fr.scale.set(w + 4, h + 4, 1);
      }
      frameM.color.setHex(G.time < (G.mirrorFlash || 0) ? 0xffd400 : 0x111317);   // (lit up for a moment when they are the thing to look at)
      const ac0 = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(null); renderer.render(sc, oc); renderer.autoClear = ac0;
    }
  };
})();
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h;
  post.setSize(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());
  // upright screens see up to 86° tall; a landscape one about 80° across but never under 50° tall (a taller view than that
  // fills a 16:9 monitor with dashboard and roof lining)
  cam.fov = (cam.aspect < 1 ? Math.max(50, Math.min(86, 2 * Math.atan(1 / cam.aspect) * 180 / PI)) : Math.max(50, Math.min(62, 2 * Math.atan(0.839 / cam.aspect) * 180 / PI))) + (SET.fov || 0); cam.updateProjectionMatrix();
}
// the quality profile (G.profile in core.js): resolution, shadows, bloom, mirrors, texture filtering and bump maps.
// With 'auto' the resolution starts low and follows the frame rate (see the loop)
function applyQuality() {
  const p = G.profile(), max = Math.min(devicePixelRatio, p.dpr[1]);
  renderer.setPixelRatio(p.dyn && !G.noDyn ? Math.min(max, G.mobile ? 1 : 1.5) : max);
  renderer.shadowMap.enabled = p.shadow > 0; renderer.shadowMap.type = p.soft ? T.PCFSoftShadowMap : T.PCFShadowMap;
  const ms = (G.dev && +((location.hash.match(/[#&]shadow=(\d+)/) || [])[1] || 0)) || p.shadow || 1024, fr = p.sfr;   // (#shadow= for the A/B timing in tools/bench.js)
  Object.assign(G.sun.shadow.camera, { left: -fr, right: fr, top: fr, bottom: -fr }); G.sun.shadow.camera.updateProjectionMatrix();
  if (G.sun.shadow.mapSize.x !== ms) { G.sun.shadow.mapSize.set(ms, ms); if (G.sun.shadow.map) { G.sun.shadow.map.dispose(); G.sun.shadow.map = null; } }
  for (const mi of G.mirrors) { mi.cam.far = p.mFar; mi.cam.updateProjectionMatrix(); }
  for (const t of Object.values(G.T)) if (t && t.isTexture && t.anisotropy !== p.aniso) { t.anisotropy = p.aniso; t.needsUpdate = true; }
  G.env.set(G.env.time, G.env.weather);
  G.scene.traverse(o => {
    if (o.material) [].concat(o.material).forEach(m => {
      // bump and roughness maps (made from the photos) only where the profile has them
      if (m.userData.maps0 === undefined) m.userData.maps0 = m.bumpMap || m.roughnessMap ? { bump: m.bumpMap, rough: m.roughnessMap } : null;
      const m0 = m.userData.maps0; if (m0) { m.bumpMap = p.bump ? m0.bump : null; m.roughnessMap = p.bump ? m0.rough : null; }
      m.needsUpdate = true;
    });
  });
  resize();
}
addEventListener('resize', resize);
G.applyQuality = applyQuality;
G.buildCourse();

// ---- the car you drive (saved between visits)
let carId = G.store.get('pd.car', 'nbox'), carColor = G.store.get('pd.color', null);
if (!G.CARS[carId] || !G.PLAYABLE.includes(carId)) carId = 'nbox';
G.setPlayerCar(carId, carColor ?? G.CARS[carId].colors[0]);
G.spawnAt = (x, z, yaw) => { Object.assign(P, { x, z, yaw, v: 0, steer: 0, thr: 0, brk: 0, brkHold: 0, emerg: false, glanceT: 0, gear: 'P', pbrake: true, blink: 0, hazard: false }); if (G.bounce) Object.assign(G.bounce, { y: 0, vy: 0, p: 0, vp: 0, r: 0, vr: 0, h: [0, 0, 0, 0] }); };
G.spawnCourse = () => { const s = G.COURSE.feats.start; G.spawnAt(s.x, s.z, G.face(1, 0)); P.spawnLane = P.spawnLane || null; };
G.spawn();

// ---- scoring: toasts, deductions through G.pen (logged per stage), cooldowns per kind of mistake
let running = false, started = false, stageCar = null, restartPending = false;
G.looks = { left: -99, right: -99 };
const cool = {}, st = {}, pend = new Set();   // (pend: traffic cars that braked for the player, judged in yieldCheck)
const resetRules = () => { for (const k in cool) delete cool[k]; Object.assign(st, { lane: null, s: 0, prevS: 0, prevF: 0, minV: 99, stopped: false, farStop: false, overRed: false, overStop: false, sgPrev: null, yCould: false, lxStop: false, lxLook: { l: false, r: false }, wrongT: 0, rightT: 0, fastT: 0, closeT: 0, gapAhead: 1e9, lcT: -99, blinkLong: 0, lastLimit: 40, hint: '', hintKeys: '', inJ: null, blinkOnT: 0, blinkDir: 0, blinkDist: 0, laneTravel: 0, offT: 0, offcT: 0, lastJ: null, lastJT: -9 }); G.forced.length = 0; pend.clear(); started = false; };
resetRules();
const toastBox = $('toasts');
G.toast = (msg, kind = 'info', pts = 0) => {
  const d = document.createElement('div'); d.className = 't ' + kind; d.textContent = pts ? `${msg}  −${pts}` : msg;
  toastBox.prepend(d); while (toastBox.children.length > 3) toastBox.lastChild.remove();
  setTimeout(() => d.remove(), 3600);
};
const mode = () => G.mode.s;
// a contact with someone or something that moves: one incident for each of them in a try, however long it lasts or
// however often the car comes against them again (another person is another incident). Each is logged with who it
// was, where and when it began and ended
let actorN = 0;
const contact = (key, who) => {
  const m = mode(); if (!m) return;
  if (who.hitRun !== m.runId && navigator.vibrate) try { navigator.vibrate(40); } catch (e) { /* no vibration here */ }   // (a phone that can: a short buzz at the touch)
  who.uid = who.uid || ++actorN;
  if (who.hitRun === m.runId) { if (who.hitLog) who.hitLog.until = +m.t.toFixed(1); return; }
  who.hitRun = m.runId; cool[key] = 0;
  viol(key, 0, undefined, { actor: who.uid });
  who.hitLog = m.log[m.log.length - 1] && m.log[m.log.length - 1].actor === who.uid ? m.log[m.log.length - 1] : null;
};
// a mistake: deducted in exams, remembered for the feedback in practice (amber unless it is a serious one)
function viol(key, cd = 6, msg, extra) {
  if (cool[key] > G.time) return; cool[key] = G.time + cd;
  const m = mode(), d = G.PEN[key];
  if (m?.cruise) {
    if (['wall','pedhit','crash','bikehit','train','polebig'].includes(key)) { m.hit=true; sfx('bad'); }
    return;
  }
  if (m && m.exam && m.over) return;   // (a test already stopped judges nothing more)
  const pts = G.pen(key, extra);
  G.toast(msg || (d ? d.t : key), (m && m.exam) || (d && d.fatal) ? 'bad' : 'warn', pts); sfx('bad');
}
// smaller things: only a reminder in free driving, remembered everywhere else
const soft = (key, msg, cd = 6) => { const m = mode(); if (m && m.st.id !== 'free') viol(key, cd, msg); else warn(key, msg, cd); };
const good = G.good = (key, msg) => { if (mode()?.cruise || cool[key] > G.time) return; cool[key] = G.time + 4; G.toast(msg, 'ok'); const m = mode(); if (m && !m.finalizedAt) { const gl = m.goods = m.goods || []; if (gl.length < 20 && !gl.some(x => x.key === key)) gl.push({ key, msg, t: +m.t.toFixed(1) }); } };
const warn = (key, msg, cd = 5) => { if ((mode()?.cruise && !['off','stuck','pedside'].includes(key)) || cool[key] > G.time) return; cool[key] = G.time + cd; G.toast(msg, 'warn'); };
// a shift made standing still with neither brake on (car.js): 安全措置不適 [Ａ変速] (not minded in the car park)
G.shiftNoBrake = () => { const m = mode(); if (m && !G.inLotStage() && running) soft('shiftnb', '止まっているときは、ブレーキを踏んだままシフトを動かします'); };
G.footprint = () => { const w = P.W / 2, l = P.len / 2, r = l + (P.rearX || 0), c = Math.cos(P.yaw), s = Math.sin(P.yaw); return [[-w, -l], [w, -l], [w, r], [-w, r]].map(([lx, lz]) => [P.x + lx * c + lz * s, P.z - lx * s + lz * c]); };
// the car's outline for measuring (centre, heading, half width, half length): the body, and behind it what is fixed to
// its back (P.rearX: the Jimny's spare wheel), so the box's middle moves back by half of that. Local lz from it is
// the body's lz less P.rearX / 2
G.carBox = (x = P.x, z = P.z, yaw = P.yaw) => { const r = P.rearX || 0; return [x + Math.sin(yaw) * r / 2, z + Math.cos(yaw) * r / 2, yaw, P.W / 2, P.len / 2 + r / 2]; };

// ---- stop lines and level crossings, judged where they are painted: the front corners of the car against the line
// (G.stopGap). An approach is taken up from a little ahead of the front, so short lanes count too, and kept while
// the car is near its line, also once its middle is in the junction
function stopLines(kmh, fx, fz) {
  const ahead = P.len / 2 + 2.5, cands = [net.laneAt(P.x, P.z, fx, fz), net.laneAt(P.x + fx * ahead, P.z + fz * ahead, fx, fz)];
  for (const la of cands) {
    const ln = la && la.lane; if (!ln || la.wrongWay || ln.conn) continue;
    if (ln.stopLine && st.app !== ln.stopLine) { const d = G.stopGap(ln.stopLine); if (d < 0.2 && d > -40) Object.assign(st, { app: ln.stopLine, appLane: ln, prevD: d, minV: 99, stopped: false, farStop: false, overRed: false, overStop: false, sgPrev: null, yCould: false }); }
    for (const m of ln.marks) if (m.line && st.lxLine !== m.line) { const d = G.stopGap(m.line); if (d < 0.2 && d > -40) Object.assign(st, { lxLine: m.line, lxLane: ln, lxMark: m, lxPrevD: d, lxMin: 99, lxStop: false, lxFar: false, lxLook: { l: false, r: false } }); }
  }
  if (st.app) {
    const ln = st.appLane, d = G.stopGap(st.app);
    if (d > 12 || d < -40 || G.stopSide(st.app) > 6) {   // passed, or driven away from it
      if (st.overRed && !st.overStop) viol('red', 5);   // went on into the junction after crossing the line on red
      st.app = null;
    } else {
      // 一時停止 is a real stop: the wheels still (under ~0.3 km/h) with the front within about 2 m of the line
      // (停止線の直前). Further back, with no car stopped ahead, it is still a stop but 停止位置不適, unless the car
      // moves up and stops again at the line
      const crossed = st.prevD < 0 && d >= 0 && P.v > 0, still = Math.abs(P.v) < 0.08;
      if (d < 0.3 && d > -12) st.minV = Math.min(st.minV, kmh);
      if (still && d < 0.4 && d > -2.3) st.stopped = true;
      else if (still && d > -8 && st.gapAhead > 7 && ln.ctrl !== 'sig' && !st.stopped) { st.farStop = true; warn('stopfarnow', L('조금 더 앞, 정지선 바로 앞에서 멈춰요', 'もう少し前、停止線の直前で止まりましょう')); }
      if (ln.ctrl === 'sig') {
        const sg = net.sigState(ln.to, ln.end.phase, G.time);
        // yellow: when it comes on, could the car still stop at the line without braking hard (a moment to react,
        // then under 0.3 G)? If so, going on over the line is 信号無視 just as on red; if not, going on is right
        if (sg === 'Y' && st.sgPrev !== 'Y' && d < 0) { const room = -d - Math.max(0, P.v) * 0.75; st.yCould = P.v < 1.5 || (room > 0 && P.v * P.v / (2 * room) < 2.9); }
        else if (sg !== 'Y') st.yCould = false;
        st.sgPrev = sg;
        if (crossed) { if (sg === 'R') st.overRed = true; else if (sg === 'Y' && st.yCould) viol('yellow', 5); }
        if (st.overRed) {
          if (sg !== 'R') { st.overRed = false; st.overStop = false; }
          // on red no part of the car may pass the line: half a metre over is a stop in the wrong place, more is 信号無視
          else if (d > 0.5) { viol('red', 5); st.overRed = false; }
          else if (still && !st.overStop) { st.overStop = true; soft('stopover'); }
        }
      } else if (crossed) {
        if (st.stopped) good('stopok', L('일시정지 OK', '一時停止OK'));
        else if (st.farStop) soft('stopfar');
        else if (st.minV < 4) viol('stoproll', 5, L('속도는 줄였지만 완전히 멈추기 전에 정지선을 넘었어요', '速度は落ちましたが、止まりきる前に停止線を越えました'));
        else viol('stop', 5);
      }
      st.prevD = d;
    }
  }
  // level crossings: a real stop with the front within about 2 m of the line 3.5 m before the rails (踏切の直前), both
  // sides looked at. Stopping further back does not count: move up and stop again at the line
  if (st.lxLine) {
    const d = G.stopGap(st.lxLine);
    if (d > 12 || d < -40 || G.stopSide(st.lxLine) > 6) st.lxLine = null;
    else {
      if (d < 0.3 && d > -15) st.lxMin = Math.min(st.lxMin, kmh);
      if (d < 0.3 && d > -2.3) { if (Math.abs(P.v) < 0.08) st.lxStop = true; if (Math.abs(P.v) < 0.4) { if (P.look > 0.75) st.lxLook.l = true; if (P.look < -0.75) st.lxLook.r = true; } }
      else if (d > -8 && Math.abs(P.v) < 0.08 && st.gapAhead > 7 && !st.lxStop) { st.lxFar = true; warn('lxfar', L('건널목은 정지선 바로 앞(2m 안쪽)까지 가서 멈춰요', '踏切は停止線の直前（2m以内）まで進んで止まります')); }
      if (st.lxPrevD < 0 && d >= 0 && P.v > 0) {
        const ln = st.lxLane;
        if (G.trains.closedAt(ln.e, ln.dir, st.lxMark.s)) viol('lxgate', 6);
        else if (!st.lxStop && st.lxFar) viol('lx', 6, L('정지선에서 먼 곳에서만 멈췄어요. 건널목은 정지선 바로 앞(2m 안쪽)에서 멈춰요', '停止線から離れた所でしか止まっていません。踏切は停止線の直前（2m以内）で止まります'));
        else if (!st.lxStop) viol(st.lxMin < 4 ? 'lxroll' : 'lx', 6);
        else if (!(st.lxLook.l && st.lxLook.r)) soft('lxcheck', L('건널목에서는 멈춘 채 좌우를 둘 다 봐요', '踏切では止まったまま左右を両方見ます'));
        else good('lxok', L('건널목 일시정지·좌우 확인 OK', '踏切の一時停止・左右確認OK'));
        st.lxStop = false; st.lxFar = false; st.lxMin = 99; st.lxLook = { l: false, r: false };
      }
      st.lxPrevD = d;
    }
  }
}

// a sudden danger close in front (within about 2 s or 6 m): a person or bicycle in the way, or the car in front
// braking hard. Braking hard for that is avoiding danger, not 急ブレーキ; braking hard for a car that has been
// standing there all along is braking too late, and still counts
function dangerAhead(fx, fz) {
  const reach = Math.max(6, Math.abs(P.v) * 2) + P.len / 2;
  for (const n of G.nearMovers(P.x + fx * reach / 2, P.z + fz * reach / 2)) {
    if (n === P) continue;
    const rx = n.x - P.x, rz = n.z - P.z, al = rx * fx + rz * fz;
    if (!(al > 0 && al < reach + (n.len || 1) / 2 && Math.abs(rx * fz - rz * fx) < P.W / 2 + (n.W || 0.6) / 2 + 0.8)) continue;
    if (n.ped || n.bike || ((n.acc ?? 0) < -3 && n.v > 1)) return true;
  }
  return false;
}

// the one main reason for a 急ブレーキ, given with it in the result (the launch review's E05): what the car was
// coming up to when it braked that hard
function hardCause(kmh) {
  const sig = st.app && st.appLane && st.appLane.ctrl === 'sig';
  if (sig && st.sgPrev === 'Y') return '今回は、黄色に変わってから無理に止まろうとしたためです。';
  if (sig && st.sgPrev === 'R') return '今回は、赤信号の停止線に近づいてからブレーキを踏んだためです。';
  if (st.app) return '今回は、止まる線に近づいてからブレーキを踏んだためです。';
  if (st.gapAhead < Math.max(8, kmh * 0.6)) return '今回は、前の車に近づきすぎてからブレーキを踏んだためです。';
  if (st.lane && st.lane.len - st.s < 25) return '今回は、交差点の手前での減速が遅れたためです。';
  return '今回は、はっきりした危険のないところで強く踏んだためです。';
}
// ---- 進行妨害 / 優先判断不良 / 後車妨害: a traffic car that goes first had to brake because the player came into its
// way (traffic.js reports every car braking for the player). Who goes first, as in the test standard: before a right
// turn, oncoming cars going straight or turning left; after a 止まれ, cars on the crossing street; after a lane
// change, cars behind in the new lane. Each meeting is judged once: over about 4 m/s² of braking is 進行妨害 (or
// 後車妨害), both 検定中止; a firm 2-4 m/s² is 優先判断不良
function whoGoesFirst(n, fx, fz) {
  const j = st.inJ || (G.time - (st.lastJT || -9) < 2 ? st.lastJ : null), cur = n.path && n.path[n.i];
  if (!cur) return null;
  // (only a car coming up to that same junction, or already in it)
  if (j && j.from && j.from.end && (cur.conn ? cur.J === j.from.to : cur.to === j.from.to)) {
    const dd = j.from.end.dd, along = n.hx * dd[0] + n.hz * dd[1];   // +1: coming the other way (dd faces out of the junction, back where the player came from)
    const [lx, lz] = G.leftOf(-dd[0], -dd[1]), turned = fx * lx + fz * lz;   // below 0: the player has swung right
    const nxt = cur.conn ? cur : n.path[n.i + 1], appr = cur.conn ? n.path[n.i - 1] : cur;
    if (along > 0.7 && turned < -0.3 && !(nxt && nxt.conn && nxt.turn === 'R')) return 'R';
    if (j.from.ctrl === 'stop' && Math.abs(along) < 0.5 && appr && appr.ctrl !== 'stop') return 'stop';
  }
  if (G.time - st.lcT < 4 && n.hx * fx + n.hz * fz > 0.8 && (n.x - P.x) * fx + (n.z - P.z) * fz < 0) return 'lc';
  return null;
}
function yieldCheck(fx, fz) {
  for (const { n, a } of G.forced) {
    const kind = whoGoesFirst(n, fx, fz);
    if (!kind) continue;
    const e = n.yv && G.time - n.yv.t < 1.5 ? n.yv : (n.yv = { a: 0, done: false });
    e.t = G.time; e.kind = kind; e.a = Math.max(e.a, a);
    if (!e.done && e.a > 4) { e.done = true; viol(kind === 'lc' ? 'cutin' : 'block', 4); }
    pend.add(n);
  }
  G.forced.length = 0;
  for (const n of pend) {
    const e = n.yv; if (e && G.time - e.t < 0.6) continue;
    pend.delete(n); n.yv = null;
    if (!e || e.done || e.a <= 2) continue;
    if (e.kind === 'lc') warn('cutsoft', L('뒤차가 브레이크를 밟았어요. 진로 변경은 거리가 충분할 때만', '後ろの車がブレーキを踏みました。進路変更は距離が十分なときだけ'));
    else soft('yield');
  }
}

// ---- free-driving missions: real places as destinations, stop at the left kerb in the green box
const goal = new T.Mesh(new T.BoxGeometry(2.3, 0.08, 7.5), new T.MeshBasicMaterial({ color: 0x22e08a, transparent: true, opacity: 0.35, depthWrite: false })); G.scene.add(goal);
const flag = new T.Mesh(new T.ConeGeometry(0.5, 1.2, 4), new T.MeshBasicMaterial({ color: 0x22e08a })); flag.rotation.x = PI; G.scene.add(flag);
let tgt = null, goalRoute = null, routeT = 0;
const poiNames = G.MAP.pois.filter(p => p[3] && /conv|super|station|police|food|shop|fuel/.test(p[0])).map(p => ({ x: p[1] / 10, z: p[2] / 10, name: p[3], kind: p[0] }));
// a shop, station or the like at a turn's corner (within 35 m), to name the turn by
function landmark(c) {
  if (c.lm !== undefined) return c.lm;
  const p = c.pts[Math.floor(c.pts.length / 2)]; let best = null, bd = 35;
  for (const q of poiNames) { const d = hyp(q.x - p[0], q.z - p[1]); if (d < bd) { bd = d; best = q; } }
  return (c.lm = best ? best.name : '');
}
function placeName(x, z, e) {
  let best = null, bd = 160;
  for (const p of poiNames) { const d = hyp(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } }
  if (best) return best.kind === 'station' ? L(`${best.name}역 앞`, `${best.name}駅前`) : L(`${best.name} 근처`, `${best.name}の近く`);
  if (e.name) return L(`${e.name} 길가`, `${e.name}沿い`);
  return L('주택가 골목', '住宅街の路地');
}
// a place to drive to: the kerb lane of a street 260-750 m away in a straight line (away from the ones given)
function pickGoal(away = []) {
  for (let tries = 0; tries < 400; tries++) {
    const ln = net.lanes[G.rand() * net.lanes.length | 0];
    if (ln.k !== ln.n - 1 || ln.len < 45 || ln.e.rank > 5 || ln.e.cls === 'service' || ln.e.course) continue;
    const s = 15 + G.rand() * (ln.len - 30), p = G.polyAt(ln.pts, ln.cum, s), d = hyp(p.x - P.x, p.z - P.z);
    if (d < 260 || d > 750 || away.some(a => hyp(a.p.x - p.x, a.p.z - p.z) < 200)) continue;
    return { ln, s, p, name: placeName(p.x, p.z, ln.e) };
  }
  return null;
}
function setGoal(pick) {
  const { ln, s, p } = pick, [lx, lz] = G.leftOf(p.dx, p.dz), off = Math.max(0, ln.e.lw / 2 - 1.15);
  tgt = { ln, s, x: p.x + lx * off, z: p.z + lz * off, dx: p.dx, dz: p.dz, name: pick.name || placeName(p.x, p.z, ln.e) };
  goal.position.set(tgt.x, 0.05, tgt.z); goal.rotation.y = G.face(p.dx, p.dz); flag.position.set(tgt.x, 4, tgt.z);
  goalRoute = null; routeT = 0;
}
function newGoal() { const pk = pickGoal(); if (pk) setGoal(pk); }
// ---- where to drive (r1-r4, 自由運転): two places to choose from, the favourites, and (at dusk, at night, in the rain)
// the place driven to in daylight, to drive the same way again. On arrival a card instead of the next place at once:
// the map, the next place or the end of today's drive, and the place kept as a favourite
const destDlg = $('destDlg'), favs = G.store.get('pd.favs', []), saveFavs = () => G.store.set('pd.favs', favs);
const fromSaved = f => { const ln = net.lanes[f.lane]; if (!ln || !(f.s < ln.len)) return null; return { ln, s: f.s, p: G.polyAt(ln.pts, ln.cum, f.s), name: f.name }; };
const saved = t => ({ lane: t.ln.id, s: +t.s.toFixed(1), name: t.name });
// each condition's one thing to watch, and how the car's lights and wipers go (both automatic in this game)
const COND = {
  r1: ['目的地まで運転（昼）', '府中の実際の道を走ります。着いたら左に寄せて止め、PかパーキングブレーキでOKです'],
  r2: ['夕暮れ：信号を読む', '逆光で信号が見えにくい時間です。交差点の手前で信号の色を確かめ、黄色で止まれるなら止まります。ライトは暗くなると自動で点きます'],
  r3: ['夜道：見える範囲で止まる', '暗い住宅街では、ライトの届く範囲で止まれる速さ（30km/h以下）で走ります。ライトは自動で点いています'],
  r4: ['雨の日：止まるまでの余裕', '雨の日は止まるまでの距離が長くなります。前の車との間を晴れの日より広くとります。ワイパーは自動で動きます'],
  free: ['自由運転', '時間・天気・交通の量・道案内を選んで、好きな所へ走ります']
};
function drawPlaces(list, trail, c = $('ddMap')) {
  const g = c.getContext('2d'), Wc = c.width, Hc = c.height, pts = list.map(o => [o.x, o.z]).concat([[P.x, P.z]], (trail || []).filter(Boolean));
  const x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), z0 = Math.min(...pts.map(p => p[1])), z1 = Math.max(...pts.map(p => p[1]));
  const sc = Math.min((Wc - 40) / Math.max(80, x1 - x0), (Hc - 40) / Math.max(80, z1 - z0)), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, m = (x, z) => [Wc / 2 + (x - cx) * sc, Hc / 2 + (z - cz) * sc];
  g.fillStyle = '#20242a'; g.fillRect(0, 0, Wc, Hc);
  const img = G.mapImage; if (img) { g.save(); g.translate(Wc / 2, Hc / 2); g.scale(sc / img.scale, sc / img.scale); g.drawImage(img.canvas, -(cx + img.HX) * img.scale, -(cz + img.HZ) * img.scale); g.restore(); }
  if (trail && trail.length > 1) { g.strokeStyle = '#3aa0ff'; g.lineWidth = 3; g.beginPath(); let up = true; for (const p of trail) { if (!p) { up = true; continue; } const q = m(p[0], p[1]); if (up) g.moveTo(...q); else g.lineTo(...q); up = false; } g.stroke(); }
  const dot = (x, z, col, label) => { const q = m(x, z); g.fillStyle = col; g.beginPath(); g.arc(q[0], q[1], 8, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); if (label) { g.fillStyle = '#111'; g.font = '800 11px "M PLUS 1p",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, q[0], q[1] + 0.5); } };
  list.forEach((o, i) => dot(o.x, o.z, o.col || '#22e08a', o.label || String(i + 1)));
  dot(P.x, P.z, '#ffffff', '');
}
function chooseDest(first) {
  const m = mode(); if (!m || !m.free || m.finalizedAt) return;
  arriveDrop();   // (choosing where to go next: an arrival card still to come is passed by)
  hold();
  const opts = [];
  if(m.opts?.chapter){
    // Rank reachable destinations by actual road length, not straight-line distance.
    const origin=net.laneAt(P.x,P.z,-Math.sin(P.yaw),-Math.cos(P.yaw));
    const target=({9:150,13:180,18:205,19:240,21:348,23:362,26:290,30:374,34:390,39:411})[m.opts.chapter]||250;
    if(origin?.lane){
      const choices=[],seen=new Set([origin.lane]),queue=[[origin.lane,-origin.s,0]];
      for(let j=0;j<queue.length && j<350;j++){
        const [ln,at,turns]=queue[j],end=at+ln.len;
        if(ln!==origin.lane && ln.len>50 && ln.k===ln.n-1 && ln.e.lw>=2.6 && end>145){
          const s=Math.max(25,Math.min(ln.len-22,target-at)),p=G.polyAt(ln.pts,ln.cum,s);
          if(hyp(p.x-P.x,p.z-P.z)>90)choices.push({ln,s,p,name:placeName(p.x,p.z,ln.e),cost:Math.abs(at+s-target)+turns*60,tag:'約'+Math.round(at+s)+'m'});
        }
        if(end<target+220)for(const c of ln.next){
          const l=c.to;
          if(!seen.has(l)&&!l.e.course&&l.e.cls!=='service'&&l.e.lw>=2.5){seen.add(l);queue.push([l,end+c.len,turns+Number(c.turn!=='S')]);}
        }
      }
      for(const q of choices.sort((a,b)=>a.cost-b.cost)){
        if(!opts.some(o=>hyp(q.p.x-o.p.x,q.p.z-o.p.z)<65))opts.push(q);
        if(opts.length===2)break;
      }
    }
  }
  if(!opts.length){
  const a = pickGoal(); if (a) opts.push(Object.assign(a, { tag: '' }));
  const b = pickGoal(opts); if (b) opts.push(Object.assign(b, { tag: '' }));
  const day = G.store.get('pd.lastDest', null), dp = day && m.st.id !== 'r1' && m.st.id !== 'free' && fromSaved(day);
  if (dp) opts.unshift(Object.assign(dp, { tag: '昼に走った所（同じ道を、この条件でもう一度）' }));
  for (const f of favs.slice(-3)) { const fp = fromSaved(f); if (fp && hyp(fp.p.x - P.x, fp.p.z - P.z) > 150 && !opts.some(o => o.ln === fp.ln && Math.abs(o.s - fp.s) < 5)) opts.push(Object.assign(fp, { tag: '★ お気に入り' })); }
  }
  const cond = COND[m.st.id] || COND.free;
  $('ddStep').textContent = first ? cond[0] : '次の目的地'; $('ddTitle').textContent = 'どこへ行きますか？'; $('ddText').textContent = first ? cond[1] : '';
  if (m.opts?.chapter) {
    const q=G.career.rounds[m.opts.chapter-1];
    $('ddStep').textContent=(m.opts.club!=null?G.tour.legName(m.opts.chapter):q.name)+'　'+(m.arrived+1)+' / '+m.opts.stops;
    $('ddText').textContent=q.goal+(m.opts.club!=null?'　ミスなしで合格':'　★ '+q.bonus);
  }
  // 自由運転: its settings in the same place (time, weather, traffic, the route guidance)
  const set = $('ddSet'); set.hidden = !(first && m.st.id === 'free'); set.innerHTML = '';
  if (!set.hidden) {
    const sel = (label, id, list, val) => { const l = document.createElement('label'); l.textContent = label + ' '; const s = document.createElement('select'); s.id = id; for (const [v, t] of list) { const o = document.createElement('option'); o.value = v; o.textContent = t; s.appendChild(o); } s.value = val; l.appendChild(s); set.appendChild(l); };
    sel('時間', 'ddTime', [['day', '昼'], ['dusk', '夕方'], ['night', '夜']], G.env.time || 'day');
    sel('天気', 'ddWeather', [['clear', '晴れ'], ['rain', '雨']], G.env.weather || 'clear');
    sel('交通', 'ddTraffic', [['10', '少ない'], [String(SET.traffic), 'ふつう'], ['70', '多い']], String(SET.traffic));
    sel('道案内', 'ddGuide', [['on', 'あり'], ['off', 'なし']], G.noGuide ? 'off' : 'on');
  }
  const box = $('ddBtns'); box.innerHTML = '';
  opts.forEach((o, i) => {
    const btn = document.createElement('button'); btn.className = i ? 'go alt' : 'go'; btn.type = 'button';
    const d = hyp(o.p.x - P.x, o.p.z - P.z), b2 = document.createElement('b'), sm = document.createElement('small');
    // (which way it lies, north up as on the map: places with the same kind of name told apart)
    const ang = Math.atan2(o.p.x - P.x, -(o.p.z - P.z)), dir = ['北', '北東', '東', '南東', '南', '南西', '西', '北西'][(Math.round(ang / (Math.PI / 4)) + 8) % 8];
    b2.textContent = `${i + 1}. ${o.name}`; sm.textContent = `${dir}へ 直線で約${Math.round(d / 50) * 50}m${o.tag ? '・' + o.tag : ''}`; btn.append(b2, sm);
    btn.onclick = () => {
      if (!set.hidden) {
        const t = $('ddTime').value, w = $('ddWeather').value;
        if (t !== G.env.time || w !== G.env.weather) { G.env.set(t, w); G.env.resetHeadlights(); }
        G.spawnTraffic(+$('ddTraffic').value); G.noGuide = $('ddGuide').value === 'off';
      }
      setGoal(o); destDlg.hidden = true; resume();
    };
    box.appendChild(btn);
  });
  drawPlaces(opts.map((o, i) => ({ x: o.p.x, z: o.p.z, label: String(i + 1) })));
  destDlg.hidden = false; (box.firstChild || destDlg).focus();
}
// 自主経路設定 (d7), stopped: the whole map with the place driven to and a few landmarks between, to pick the next
// one to head for (the launch review's I06). Picking none is as good: the way stays the driver's own
G.viaDlg = () => {
  const m = mode(); if (!m || !G.inSelf() || !destDlg.hidden) return;
  const list = G.viaPlaces(), g = G.viaGoal(); if (!g) return;
  hold();
  $('ddStep').textContent = '自主経路設定'; $('ddTitle').textContent = '次の目印を選ぶ';
  $('ddText').textContent = list.length ? `★が${g.name}です。通っていきたい目印を一つ選ぶと、そこに旗が立ちます。道順は自分で決めます` : `★が${g.name}です。近くに選べる目印はありません。地図で道を確かめてから走りましょう`;
  $('ddSet').hidden = true;
  const box = $('ddBtns'); box.innerHTML = '';
  list.forEach((o, i) => {
    const btn = document.createElement('button'); btn.className = 'go alt'; btn.type = 'button';
    const d = hyp(o.x - P.x, o.z - P.z), b2 = document.createElement('b'), sm = document.createElement('small');
    b2.textContent = `${i + 1}. ${o.name}`; sm.textContent = `直線で約${Math.round(d / 50) * 50}m`; btn.append(b2, sm);
    btn.onclick = () => { G.setVia(o); destDlg.hidden = true; resume(); };
    box.appendChild(btn);
  });
  const none = document.createElement('button'); none.className = 'go'; none.type = 'button'; none.textContent = list.length ? '選ばずに走る' : '走る'; none.onclick = () => { destDlg.hidden = true; resume(); }; box.appendChild(none);
  drawPlaces(list.map((o, i) => ({ x: o.x, z: o.z, label: String(i + 1) })).concat([{ x: g.x, z: g.z, label: '★', col: '#ffd400' }]), m.trail);
  destDlg.hidden = false; (box.firstChild || destDlg).focus();
};
// The card comes 0.9 s after arriving, for the drive that arrived and only while it is still that drive with no new
// place chosen since: another drive begun, the place chosen again or the drive ended in that moment, it does not
// come; paused then, it comes when the drive goes on (resume)
let arriveT = 0, arriveWait = null;
const arriveDrop = () => { clearTimeout(arriveT); arriveT = 0; arriveWait = null; };
function arriveDue() {
  arriveT = 0; const w = arriveWait; if (!w) return;
  if (mode() !== w.m || w.m.finalizedAt || tgt) { arriveWait = null; return; }
  if (!running) return;
  arriveWait = null; tgt = w.arr; arriveCard();
}
function arriveCard() {
  const m = mode(); if (!m || !m.free || m.finalizedAt || !tgt) return;
  if (m.opts?.chapter && m.arrived>=m.opts.stops) { tgt=null; G.finishStage('done'); return; }
  G.ui.paused(true);
  const km = m.rec.reduce((a, r, i) => i ? a + hyp(r[1] - m.rec[i - 1][1], r[2] - m.rec[i - 1][2]) : 0, 0) / 1000;
  $('ddStep').textContent = `今日の到着 ${m.arrived}回・約${km.toFixed(1)}km`; $('ddTitle').textContent = `到着：${tgt.name}`; $('ddText').textContent = 'ひと休み。次の目的地へ行くか、今日はここまでにするかを選びます';
  $('ddSet').hidden = true;
  const box = $('ddBtns'); box.innerHTML = '';
  const add = (t, cls, fn) => { const b = document.createElement('button'); b.className = cls; b.type = 'button'; b.textContent = t; b.onclick = fn; box.appendChild(b); return b; };
  add(m.opts?.chapter?'次の目的地へ（2/2）':'次の目的地へ', 'go', () => { destDlg.hidden = true; chooseDest(false); });
  add('今日はここまで', 'go alt', () => { destDlg.hidden = true; G.finishStage('quit'); });
  const here = saved(tgt), has = favs.some(f => f.lane === here.lane && Math.abs(f.s - here.s) < 5);
  const fb = add(has ? '★ お気に入りに登録済み' : '☆ お気に入りに追加', 'go alt', () => { if (!favs.some(f => f.lane === here.lane && Math.abs(f.s - here.s) < 5)) { favs.push(here); if (favs.length > 8) favs.shift(); saveFavs(); } fb.textContent = '★ お気に入りに登録済み'; fb.disabled = true; });
  fb.disabled = has;
  drawPlaces([{ x: tgt.x, z: tgt.z, label: '★', col: '#ffd400' }], m.trail);
  destDlg.hidden = false; box.firstChild.focus();
}
function updateRoute() {
  const m = mode(); if (!m || !m.free || !st.lane || !tgt) return;
  if (goalRoute && goalRoute.includes(st.lane) && G.time - routeT < 8) return;
  goalRoute = net.route(st.lane, tgt.ln); routeT = G.time;
}
const activeRoute = () => { const m = mode(); return m && !m.free ? G.modeRoute() : G.noGuide ? null : goalRoute; };
function nextTurn() {
  const route = activeRoute(); if (!route || !st.lane) return null;
  const i = G.routeIdx(route, st.lane); if (i < 0) return null;   // (a lane beside the way's own counts as on it)
  let d = st.lane.len - st.s;
  for (let k = i; k < route.length - 1; k++) {
    const c = net.connBetween(route[k], route[k + 1]);
    if (c && c.turn !== 'S') return { d, turn: c.turn, name: route[k + 1].e.name, c };
    d += (c ? c.len : 0) + route[k + 1].len;
  }
  return { d: Math.max(0, d - (tgt && mode().free ? route[route.length - 1].len - tgt.s : 0)), turn: 'G' };
}

// ---- rules, scored like a Japanese driving test (減点方式)
const kmhOf = v => Math.abs(v) * 3.6;
function rules(dt) {
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), kmh = kmhOf(P.v), m = mode();
  // a look is the game's own check operation (Z/C, the look buttons, a drag): it counts once the view has stayed turned
  // that way for 0.3 s, so a flick past does not. Kept with it: who there was to see on that side (bicycles, people,
  // cars close by), so that one who came up after the look can be pointed out at the turn
  if (P.looking = Math.abs(P.look) > 0.75) {
    const dir = P.look > 0 ? 'left' : 'right';
    if (st.lookDir !== dir) { st.lookDir = dir; st.lookT = 0; }
    st.lookT += dt;
    if (st.lookT >= 0.3) { G.looks[dir] = G.time; if (!st.lookSeen || st.lookSeen.dir !== dir || G.time - st.lookSeen.t > 1) st.lookSeen = { t: G.time, dir, near: sideMovers(dir === 'left' ? 1 : -1, fx, fz) }; }
  } else { st.lookDir = null; st.lookT = 0; }
  // the supermarket car park has its own checks (lot.js); only the parking brake is minded here
  if (m && G.inLotStage()) { if (P.pbrake && kmh > 3) warn('pb', L('주차 브레이크가 걸려 있어요', 'パーキングブレーキがかかっています'), 6); return; }
  const loc = P.loc || net.locate(P.x, P.z), course = G.inCourse(P.x, P.z);
  // poles on the course: a touch is 接触小, a hard knock 接触大 (検定中止); anything else solid is a crash
  if (P.wall && course && G.COURSE.poles.some(p => hyp(p.x - P.x, p.z - P.z) < P.len / 2 + 0.6)) viol(P.hitV > 1.2 ? 'polebig' : 'pole', 3);
  else if (P.wall && P.hitV > 1.2) viol('wall', 3);
  else if (P.wall) warn('stuck', L('막혔어요 — 멈춘 뒤 R로 후진하세요', '進めません — 止まってからRでバックしましょう'));
  // kerbs: sidewalk on public roads, 脱輪 on the course
  if (P.offCourse) { if (Math.abs(P.v) > 0.3) { st.offcT += dt; viol('curbc', 3); if (st.offcT > 2.5) viol('offc', 10); } }
  else { st.offcT = 0; if (P.curb && Math.abs(P.v) > 0.5) viol('curb', 4); }
  // other vehicles and trains
  for (const n of G.nearMovers(P.x, P.z)) {
    if (n === P || n.ped) continue;
    const dx = n.x - P.x, dz = n.z - P.z, d = hyp(dx, dz) || 1e-6; if (d > (n.len || 4) / 2 + P.len / 2 + 1) continue;
    const nfx = n.hx ?? -Math.sin(n.yaw), nfz = n.hz ?? -Math.cos(n.yaw);
    const along = Math.abs(dx * nfx + dz * nfz), side = Math.abs(dx * nfz - dz * nfx), pal = Math.abs(dx * fx + dz * fz), pside = Math.abs(dx * fz - dz * fx);
    const hit = (along < (n.len || 4) / 2 + 0.4 && side < (n.W || 1.7) / 2 + P.W / 2 - 0.05) || (pal < P.len / 2 + 0.3 && pside < (n.W || 1.7) / 2 + P.W / 2 - 0.05);
    if (n.bike) {
      if (hit && Math.abs(P.v) > 0.3) { P.v = 0; contact('bikehit', n); }
      // passing a bicycle: keep more than about a metre between the car side and the bike
      else if (pal < P.len / 2 + 0.5 && pside - P.W / 2 - 0.25 < 0.8 && P.v > 4 && P.v > n.v + 2) soft('bike', L('자전거 옆은 1m 넘게 띄워요', '自転車の横は1m以上あけましょう'), 8);
      continue;
    }
    if (hit) {
      // a car that runs into ours while we stand still is the other driver's doing: no mark for it (said once)
      const struck = !n.train && Math.abs(P.v) < 0.3 && Math.abs(n.v || 0) > 0.5;
      P.x -= dx / d * 0.4; P.z -= dz / d * 0.4; P.v *= -0.2; if (!n.train) n.v = 0;
      if (struck) warn('struck', L('상대 차가 부딪쳐 왔어요 — 멈춰 있던 쪽은 감점하지 않아요', '相手の車がぶつかってきました — 止まっていたあなたは減点しません'), 8);
      else contact(n.train ? 'train' : 'crash', n.consist || n);
    }
  }
  for (const p of G.peds) {
    const dx = p.x - P.x, dz = p.z - P.z;
    if(m?.opts?.chapter && P.v>1 && (p.crossing||p.onRoad) && G.time>=(m.walkerCue||0)){
      const ahead=dx*fx+dz*fz,lateral=Math.abs(dx*fz-dz*fx);
      if(ahead>P.len/2 && ahead<Math.min(32,6+P.v*2.6) && lateral<3.5){
        G.toast('歩行者に注意　減速して安全確認');G.sfx('tick');m.walkerCue=G.time+6;
      }
    }
    if (Math.abs(dx) > 9 || Math.abs(dz) > 9) continue;
    const al = dx * fx + dz * fz, la = dx * fz - dz * fx;
    if (Math.abs(al) < P.len / 2 + 0.3 && Math.abs(la) < P.W / 2 + 0.25 && Math.abs(P.v) > 0.3) {
      // the car's leading end reaching someone is 人身事故, and so is the inner side sweeping over someone standing
      // in a turn (内輪差); someone walking into the side of a car creeping past is only a warning
      const lead = P.v > 0 ? al > P.len / 2 - 0.7 : al < 0.7 - P.len / 2, d = hyp(dx, dz) || 1;
      const toward = p.v > 0.4 && (Math.sin(p.yaw) * dx + Math.cos(p.yaw) * dz) / d > 0.3;
      if (!lead && Math.abs(P.v) < 2 && (toward || G.time - (p.bump || -9) < 3)) { if (toward) p.bump = G.time; p.hitT = 2; warn('pedside', L('보행자가 차 옆으로 다가왔어요 — 멈춰서 기다려요', '歩行者が車の横に来ました — 止まって待ちましょう')); }
      else { P.v = 0; p.hitT = 3; contact('pedhit', p); }
    }
    else if (p.crossing && Math.abs(P.v) > 1 && al > -1 && al < 8 && Math.abs(la) < 2.8) viol('ped', 6);
  }
  if (P.pbrake && kmh > 5) viol('pb', 10);
  // (on the course, where braking began from 15 km/h or more, 20 m apart at least: shown on the result map)
  if (m && !m.exam && course && P.brk > 0.25 && !st.braking && kmh >= 15) { const b = m.brakePts = m.brakePts || [], lb = b[b.length - 1]; if (!lb || hyp(lb[0] - P.x, lb[1] - P.z) > 20) b.push([+P.x.toFixed(1), +P.z.toFixed(1), Math.round(kmh)]); }
  st.braking = P.brk > 0.25;
  if (m && course && P.offCourse && !st.offAt) st.offAt = G.time;
  if (m && course && st.offAt && !P.offCourse) { if (st.offRev) good('offfix', '止まってバックで直せました。脱輪したまま進まないのが大事です'); st.offAt = 0; st.offRev = false; }
  if (st.offAt && P.gear === 'R' && G.time - st.offAt < 6) st.offRev = true;
  // (the conditions' own measures: at night the time over 30 km/h on residential streets; in the rain the closest
  // following gap at speed)
  if (m && m.st.id === 'r3' && loc.kind === 'road' && loc.e && loc.e.rank <= 3 && kmh > 32) m.nightFast = (m.nightFast || 0) + dt;
  if (m && m.st.id === 'r4' && P.v > 5 && st.gapAhead < 60 && (!m.rainGap || st.gapAhead < m.rainGap.d)) m.rainGap = { d: st.gapAhead, kmh };
  // 急ブレーキ: braking harder than about 0.4 G, except to avoid a sudden danger (a ball or child coming out, a
  // person or bicycle in the way, the car in front braking hard)
  const hzA = G.hazard.active;
  // (the examiner's own brake is not the driver's: who braked is kept apart, and a stop forced by something that
  // came out suddenly is avoidance, not a late reaction)
  if (P.acc < -3.9 && P.brk > 0.2 && Math.abs(P.v) > 3 && !P.wall && !P.exBrake) {
    if (!(hzA && !hzA.done) && !dangerAhead(fx, fz)) viol('hard', 6, undefined, { cause: hardCause(kmh) });
    else good('avoid', '急に出てきた相手に、強いブレーキで止まれました（危険を避けるためのブレーキは減点しません）');
  }
  if (loc.kind === 'off' && !course && Math.abs(P.v) > 1) { st.offT += dt; if (st.offT > 1) warn('off', L('도로 밖이에요 — 차도로 돌아가세요', '道路の外です — 車道に戻りましょう')); } else st.offT = 0;
  const la = net.laneAt(P.x, P.z, fx, fz);
  if (la && la.wrongWay && loc.kind === 'road' && P.v > 1) { st.wrongT += dt; if (st.wrongT > 1) viol('oneway', 8); } else if (!la || !la.wrongWay) st.wrongT = 0;
  if (loc.kind === 'road' && la && la.lane) {
    const ln = la.lane, e = ln.e, est = e.limitSrc === 'estimate'; st.lastLimit = e.limit; st.limitSrc = e.limitSrc || 'signed';
    // (a limit only guessed from the road's class is a recommended speed: a reminder, not a mistake, unless over the
    // 60 km/h no general road may exceed)
    if (kmh > (est ? 60 : e.limit) + 2) { st.fastT += dt; if (st.fastT > 1.5) viol('fast', 8); }
    else if (est && kmh > e.limit + 2) { st.fastT = 0; warn('fastest', `目安の${e.limit}km/hを超えています（この道の制限速度は地図に記録がありません）`, 10); }
    else st.fastT = 0;
    if (!e.oneway && P.v > 2) {
      const fwd = fx * loc.dx + fz * loc.dz >= 0, u = fwd ? loc.u - e.div : -(loc.u - e.div), lim = e.center === 'none' ? -0.6 : -0.25;
      if (u < lim) { st.rightT += dt; if (st.rightT > (e.center === 'none' ? 2.5 : 1.2)) viol('wrong', 10); } else st.rightT = 0;
    }
    const s = la.s, front = s + P.len / 2;
    if (ln !== st.lane) {
      const old = st.lane;
      if (old && old.to === ln.from && st.inJ) checkTurn(st.inJ, ln);
      else if (old && ln.e === old.e && ln.dir === old.dir && ln.k !== old.k) laneChange(old, ln);
      if (!(old && ln.e === old.e && ln.dir === old.dir)) st.laneTravel = 0;   // a new street; a lane change keeps counting
      if (st.inJ) { st.lastJ = st.inJ; st.lastJT = G.time; }   // the junction just left, for a car braking a moment later
      Object.assign(st, { lane: ln, prevS: s, prevF: front, inJ: null });
    }
    st.s = s; st.laneTravel += Math.max(0, front - st.prevF);
    // a crosswalk without signals at the end of this street: anyone crossing, or waiting at the kerb to cross,
    // goes first (stop and let them); waiting peds start across once the cars near them have stopped
    // (s and front are measured along the street's middle line, so the crosswalk is placed on it too: on a lane
    // round a bend the lane's own length differs by metres)
    const cw = ln.end && ln.end.cross && !ln.to.sig ? e.mlen - 4.6 : null;
    if (cw !== null) {
      const waiting = G.peds.some(p => p.cross && p.cross.o === ln.end && !p.dash && (p.crossing || (p.wi === 1 && p.waitT > 0.4)));
      if (waiting && front > cw - 14 && front < cw && Math.abs(P.v) < 0.3) st.cwYield = ln.end;
      // (how the stop was made: well short of the crosswalk, or late with a hard brake: each gets its own word)
      else if (waiting && front > cw - 25 && front <= cw - 14 && Math.abs(P.v) < 0.3) st.cwEarly = ln.end;
      if (waiting && front > cw - 10 && P.acc < -3.5) st.cwHard = ln.end;
      if (st.prevF < cw && front >= cw && P.v > 0.5) {
        if (G.check && (waiting || st.cwYield === ln.end || st.cwEarly === ln.end)) G.check('横断歩道で歩行者に譲る', !waiting, waiting ? '止まらずに通過' : st.cwHard === ln.end ? '止まるのが遅め' : '');
        if (waiting) viol('ped', 6, L('횡단보도를 건너려는 사람이 있었어요 — 멈춰서 먼저 보내요', '横断歩道を渡ろうとする人がいました — 止まって先に渡ってもらいます'));
        else if (st.cwYield === ln.end && st.cwHard === ln.end) warn('pedlate', '譲れましたが、止まるのが遅めでした。横断歩道が見えたら早めに、止まれる速さまで落とします', 8);
        else if (st.cwYield === ln.end) good('pedok', L('보행자에게 길을 양보했어요', '歩行者に道を譲れました'));
        else if (st.cwEarly === ln.end) good('pedok', '譲れました。もう少し横断歩道の近くまで進んで止まると、渡る人にも分かりやすいです');
      }
    }
    if (s > ln.len - 2) st.inJ = { from: ln, blink: P.blink, blinkDist: st.blinkDist, travel: st.laneTravel, blinkFrom: st.laneTravel - st.blinkDist, lookL: G.time - G.looks.left < 6, lookR: G.time - G.looks.right < 6 };
    st.prevS = s; st.prevF = front;
    let gap = 1e9, lead = null;
    for (const n of G.nearMovers(P.x + fx * 12, P.z + fz * 12)) { if (n === P || n.ped || n.bike) continue; const rx = n.x - P.x, rz = n.z - P.z, al = rx * fx + rz * fz; if (al > 0 && Math.abs(rx * fz - rz * fx) < 1.6) { const g = al - (n.len || 4) / 2 - P.len / 2; if (g < gap) { gap = g; lead = n; } } }
    st.gapAhead = gap; st.lead = lead;
    // a safe distance is about the speed less 15, in metres (40 km/h: 25 m)
    if (P.v > 5 && gap < kmh - 15) { st.closeT += dt; if (st.closeT > 2) viol('close', 10); } else st.closeT = 0;
  } else { st.gapAhead = 1e9; st.lead = null; }
  stopLines(kmh, fx, fz);
  yieldCheck(fx, fz);
  // the indicator: how long and how far it has been on, one way
  if (P.blink && P.blink === st.blinkDir) { st.blinkOnT += dt; st.blinkDist += Math.abs(P.v) * dt; } else { st.blinkDir = P.blink; st.blinkOnT = 0; st.blinkDist = 0; }
  if (P.blink && Math.abs(P.steer) < 0.1 && P.v > 8) { st.blinkLong += dt; if (st.blinkLong > 14) { warn('blinkon', L('깜빡이가 켜진 채예요', 'ウインカーが出たままです')); st.blinkLong = -30; } } else if (!P.blink) st.blinkLong = 0;
  // free driving: arrive at the green box
  if (m && m.free && tgt) {
    const rx = P.x - tgt.x, rz = P.z - tgt.z, al = rx * tgt.dx + rz * tgt.dz, [lx, lz] = G.leftOf(tgt.dx, tgt.dz), lat = rx * lx + rz * lz;
    if (Math.abs(al) < 3.8 && Math.abs(lat) < 1.3 && P.v === 0 && (P.gear === 'P' || P.pbrake) && fx * tgt.dx + fz * tgt.dz > 0.9) {
      if(P.blink===1 && !P.hazard) m.signalled=(m.signalled||0)+1;
      m.arrived++; G.toast(L(`도착! ${tgt.name} 정차 완료`, `到着！ ${tgt.name}に停車しました`), 'ok'); sfx('ok'); G.say(L(`${tgt.name}에 도착했어요`, `${tgt.name}に到着しました`));
      if (m.st.id === 'r1') G.store.set('pd.lastDest', saved(tgt));   // (the place driven to in daylight, for the other conditions: kept on arriving, whatever comes next)
      if (G.dev) newGoal(); else { arriveDrop(); arriveWait = { m, arr: tgt }; tgt = null; arriveT = setTimeout(arriveDue, 900); }
    }
  }
}
// a turn through a junction: the indicator on from 30 m before it (on a shorter street, from as early as it
// could be: on again within 6 m of the street's start, once a turn just before has cancelled it, counts as that),
// and a look over the shoulder on that side
function checkTurn(j, to) {
  const c = net.connBetween(j.from, to); if (!c || c.turn === 'S' || c.turn === 'U') return;
  // (交差点の通行: each right turn kept as a clip, so its replay shows the oncoming cars' lines beside the car's own)
  const m0 = mode(); if (m0 && m0.st.id === 'd3' && c.turn === 'R' && G.clipAt) { G.clipAt(m0.t); (m0.rTurns = m0.rTurns || []).push({ t: +m0.t.toFixed(1), log: m0.log.length }); }
  const want = c.turn === 'L' ? 1 : -1, need = Math.min(30, j.travel) - 4;
  if (j.blink !== want) viol('sig', 3);
  else if (j.blinkDist < need && !(j.blinkFrom <= 6 && j.travel < 40)) soft('siglate', L(`깜빡이가 늦었어요. 교차로 30m 앞에서 켜요 (이번엔 약 ${Math.round(j.blinkDist)}m 앞)`, `合図が遅れました。交差点の30m手前で出しましょう（今回は約${Math.round(j.blinkDist)}m手前）`));
  else good('sigok', L('깜빡이 OK', '合図OK'));
  // looked, but someone came up on that side after the look: one more look just before turning
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), seen = st.lookSeen;
  if ((want > 0 ? j.lookL : j.lookR) && seen && seen.dir === (want > 0 ? 'left' : 'right')) {
    const fresh = sideMovers(want, fx, fz).filter(n => (n.bike || G.peds.includes(n)) && !seen.near.includes(n));
    if (fresh.length) warn('recheck', `確認のあとに${fresh.some(n => n.bike) ? '自転車' : '歩行者'}が来ています。曲がる直前にもう一度確認しましょう`, 8);
  }
  { const m = mode(), sigOk = j.blink === want && !(j.blinkDist < need && !(j.blinkFrom <= 6 && j.travel < 40)), lookOk = want > 0 ? j.lookL : j.lookR;
    if (m && G.check) G.check(`${want > 0 ? '左折' : '右折'}${to.e.name ? '（' + to.e.name + '）' : ''}`, sigOk && lookOk, [j.blink !== want ? '合図なし' : sigOk ? `合図 約${Math.round(j.blinkDist)}m手前` : `合図が遅い（約${Math.round(j.blinkDist)}m）`, lookOk ? '確認あり' : '確認なし'].join('・')); }
  if (want > 0 ? !j.lookL : !j.lookR) soft('turncheck', want > 0 ? L('좌회전 전에는 왼쪽 뒤(자전거)를 눈으로 봐요 (巻き込み確認)', '左折の前は左後方（自転車）を目で確認しましょう（巻き込み確認）') : L('우회전 전에는 오른쪽을 눈으로 봐요', '右折の前は右側を目で確認しましょう'));
}
// the bicycles, people and cars on one side (1: left), from a little ahead of the car to 25 m behind it
function sideMovers(sd, fx, fz) {
  const out = [];
  for (const n of G.nearMovers(P.x, P.z)) {
    if (n === P || n.ped) continue;   // (people come from their own list below)
    const dx = n.x - P.x, dz = n.z - P.z, al = dx * fx + dz * fz, lat = dx * fz - dz * fx;
    if (al < 6 && al > -25 && lat * sd > 0.5 && Math.abs(lat) < 8) out.push(n);
  }
  for (const p of G.peds) { const dx = p.x - P.x, dz = p.z - P.z; if (Math.abs(dx) > 25 || Math.abs(dz) > 25) continue; const al = dx * fx + dz * fz, lat = dx * fz - dz * fx; if (al < 6 && al > -25 && lat * sd > 0.5 && Math.abs(lat) < 8) out.push(p); }
  return out;
}
// changing lanes on a wider road: the indicator on 3 seconds before
function laneChange(from, to) {
  const want = to.u > from.u ? 1 : -1;
  st.lcT = G.time;   // for 後車妨害: a car behind in the new lane that has to brake hard
  if (st.blinkDir !== want) soft('lcsig', L('차선을 바꿀 때는 3초 전에 깜빡이를 켜요', '進路変更の3秒前に合図を出しましょう'));
  else if (st.blinkOnT < 2.6) soft('lclate', L(`깜빡이를 켜고 3초 뒤에 차선을 바꿔요 (이번엔 ${st.blinkOnT.toFixed(1)}초)`, `合図から3秒たってから進路変更しましょう（今回は${st.blinkOnT.toFixed(1)}秒）`));
  else good('lcok', L('진로 변경 OK', '進路変更OK'));
  // (the sequence kept for the result: how long the indicator had been on, and the look over that shoulder)
  const m = mode(); if (m) (m.lcLog = m.lcLog || []).push({ sigT: st.blinkDir === want ? st.blinkOnT : 0, looked: G.time - (want > 0 ? G.looks.left : G.looks.right) < 5, t: m.t });
}

// ---- hints: the next step of the start routine (or of the parking practice), named for the controls in
// use right now; on a phone the buttons for that step glow (the lever is on the side the settings put it, asked each time)
const HINTS = {
  brakeD: { key: L('S(브레이크)를 누른 채 4 → D', 'S（ブレーキ）を押したまま 4 → D'), get touch() { return `ブレーキを押したまま、${SET.lefty ? '右' : '左'}のレバーをDへ`; }, pad: L('LT(브레이크)를 누른 채 A → D', 'LT（ブレーキ）を押したまま A → D'), btn: ['ArrowDown', 'Digit4'] },
  nowD: { key: L('그대로 4를 눌러 D에 넣으세요', 'そのまま 4 でDに入れます'), touch: L('그대로 레버를 D로', 'そのままレバーをDへ'), pad: L('그대로 A → D', 'そのまま A → D'), btn: ['Digit4'] },
  brakeR: { key: L('S(브레이크)를 누른 채 2 → R (후진)', 'S（ブレーキ）を押したまま 2 → R（バック）'), get touch() { return `ブレーキを押したまま、${SET.lefty ? '右' : '左'}のレバーをRへ`; }, pad: L('LT를 누른 채 B → R', 'LTを押したまま B → R'), btn: ['ArrowDown', 'Digit2'] },
  nowR: { key: L('그대로 2를 눌러 R에 넣으세요', 'そのまま 2 でRに入れます'), touch: L('그대로 레버를 R로', 'そのままレバーをRへ'), pad: L('그대로 B → R', 'そのまま B → R'), btn: ['Digit2'] },
  pb: { key: L('Space로 주차 브레이크를 풀어요', 'Spaceでパーキングブレーキを戻します'), touch: L('레버 옆 P를 탭해서 주차 브레이크를 풀어요', 'レバーの横のPをタップしてパーキングブレーキを戻します'), pad: L('X로 주차 브레이크를 풀어요', 'Xでパーキングブレーキを戻します'), btn: ['Space'] },
  go: { key: L('E로 오른쪽 깜빡이 → C로 오른쪽 뒤 확인 → 출발', 'Eで右の合図 → Cで右後方を確認 → 発進'), touch: L('▷ 오른쪽 깜빡이 → 화면 오른쪽 끝을 탭해서 확인 → 출발', '▷ 右の合図 → 画面の右端をタップして確認 → 発進'), pad: L('RB 오른쪽 깜빡이 → 오른쪽 스틱으로 확인 → 출발', 'RBで右の合図 → 右スティックで確認 → 発進'), btn: ['KeyE', 'KeyC'] },
  creep: { key: L('브레이크를 떼면 천천히 움직여요. W로 살짝 가속', 'ブレーキを離すとゆっくり動きます。Wで軽くアクセル'), touch: L('BRK에서 손을 떼면 천천히 움직여요. GAS는 살짝 (누른 채 위로 밀면 깊게)', 'ブレーキを離すとゆっくり動きます。アクセルは軽く（押したまま上へずらすと深く）'), pad: L('LT를 놓으면 천천히 움직여요. RT는 살짝', 'LTを離すとゆっくり動きます。RTは軽く'), btn: ['ArrowUp'] },
  back: { key: L('S를 짧게 톡톡 눌러 아주 천천히. A·D로 핸들, 거울과 후방 카메라를 봐요', 'Sを短くちょんちょんと押してごくゆっくり。A・Dでハンドル、ミラーとバックモニターを見ます'), touch: L('BRK를 누른 채 손가락을 조금 내리면 아주 천천히 가요. 핸들은 왼쪽 아래 원을 돌려요', 'ブレーキを押したまま指を少し下げるとごくゆっくり進みます。ハンドルは左下の円を回します'), pad: L('LT를 조금씩 놓으며 아주 천천히. 스틱으로 핸들', 'LTを少しずつ離してごくゆっくり。スティックでハンドル'), btn: ['Steer', 'ArrowDown'] },
  park: { key: L('칸에 다 들어갔어요. 멈추고 1 (P)', '枠に入りました。止まって 1（P）'), touch: L('칸에 다 들어갔어요. 멈추고 레버를 P로', '枠に入りました。止まってレバーをPへ'), pad: L('칸에 다 들어갔어요. 멈추고 Y (P)', '枠に入りました。止まって Y（P）'), btn: ['ArrowDown', 'Digit1'] },
  notIn: { key: L('아직 칸에 다 안 들어갔어요. 2(R)로 조금 더, 또는 4(D)로 나와서 다시', 'まだ枠に収まっていません。2（R）でもう少し、または4（D）で出て直します'), touch: L('아직 칸에 다 안 들어갔어요. 레버 R로 조금 더, 또는 D로 나와서 다시', 'まだ枠に収まっていません。レバーをRにしてもう少し、またはDで出て直します'), pad: L('아직 칸에 다 안 들어갔어요. B(R)로 조금 더, 또는 A(D)로 나와서 다시', 'まだ枠に収まっていません。B（R）でもう少し、またはA（D）で出て直します'), btn: ['Digit2', 'Digit4'] }
};
const touchBtns = [...document.querySelectorAll('#touch [data-k]')];
// はじめての運転 names each control itself, one at a time (its line waits for that control): the hint line says nothing
// more then, and only the control named glows (brake; brake and the lever; the parking brake; nothing while creeping)
const TUT_GLOW = [['ArrowDown'], ['ArrowDown', 'Digit4'], ['Space'], []];
function hint() {
  let k = null; const m = mode(), tr = m && G.inLotStage() && G.LOT.tr;
  const tut = m && !m.finalizedAt && !G.demo.on && m.steps && m.steps[m.i] && m.steps[m.i].t === 'tut' ? (m.task ? m.task.ph : 0) : -1;
  if (SET.hints && !m?.cruise && !G.demo.on && !G.proc.on && tut < 0) {   // (during the お手本 the game is driving; getting in or out has its own panel)
    if (tr) {
      if (tr.done) k = null;
      else if (tr.inBay && P.gear !== 'P' && !P.pbrake) k = 'park';
      else if (tr.partial && (P.gear === 'P' || P.pbrake) && Math.abs(P.v) < 0.05) k = 'notIn';
      else if (P.gear === 'P') k = P.brk > 0.15 ? 'nowR' : 'brakeR';
      else if (P.gear === 'R') k = 'back';
    } else if (P.gear === 'P' && P.v === 0) k = P.brk > 0.15 ? 'nowD' : 'brakeD';
    else if (P.gear === 'D' && P.pbrake) k = 'pb';
    else if (P.gear === 'D' && !started && P.blink !== -1 && m && m.depart) k = 'go';
    else if (!started) k = 'creep';
  }
  if (Math.abs(P.v) > 3) started = true;
  const h = k ? HINTS[k][G.input] || HINTS[k].key : '';
  if (h !== st.hint) { st.hint = h; $('hint').textContent = h; flash(hintEl, 6); }
  const on = tut >= 0 ? (G.input === 'touch' && TUT_GLOW[tut] && TUT_GLOW[tut].length ? TUT_GLOW[tut] : null) : k && G.input === 'touch' ? HINTS[k].btn : null, sig = on ? on.join() : '';
  if (sig !== st.hintKeys) { st.hintKeys = sig; for (const b of touchBtns) b.classList.toggle('pulse', !!on && on.includes(b.dataset.k)); }
}

// ---- HUD and minimap (pre-drawn real map, heading up)
const gearEls = [...$('gears').children], mapC = $('map').getContext('2d'), lookEls = ['lookL', 'lookR', 'zL', 'zR'].map($);
const MAPS = 2, mapImg = document.createElement('canvas'), HX = G.HX, HZ = G.HZ;
mapImg.width = Math.round(2 * HX * MAPS); mapImg.height = Math.round(2 * HZ * MAPS);
{
  const g = mapImg.getContext('2d'), m = (x, z) => [(x + HX) * MAPS, (z + HZ) * MAPS];
  g.fillStyle = '#2a2e33'; g.fillRect(0, 0, mapImg.width, mapImg.height);
  const fill = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => { const q = m(p[0], p[1]); i ? g.lineTo(...q) : g.moveTo(...q); }); g.closePath(); g.fill(); };
  const AC = { ce: '#34433a', fo: '#2f4a33', pa: '#35503a', gr: '#35503a', pt: '#35503a', sc: '#40392f', pk: '#383b40', wa: '#2d4a63' };
  for (const a of G.areaPolys) if (AC[a.k]) fill(a.pts, AC[a.k]);
  { const r = G.COURSE.rect; fill([[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]], '#33463a'); }
  for (const b of G.buildings) if (!b.skip) fill(b.pts, '#454a51');
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const e of net.edges) { g.strokeStyle = e.rank >= 5 ? '#d9d4c4' : e.rank >= 3 ? '#b9b6ad' : '#8f8d86'; g.lineWidth = Math.max(2.5, e.W) * MAPS; g.beginPath(); e.pts.forEach((p, i) => { const q = m(p[0], p[1]); i ? g.lineTo(...q) : g.moveTo(...q); }); g.stroke(); }
  for (const J of net.juncs) if (J.poly) fill(J.poly, '#b9b6ad');
  for (const p of G.COURSE.pads) fill(p.poly, '#b9b6ad');
  g.strokeStyle = '#111'; g.lineWidth = 2.2 * MAPS; g.setLineDash([6, 5]);
  for (const l of G.rail) { g.beginPath(); l.pts.forEach((p, i) => { const q = m(p[0], p[1]); i ? g.lineTo(...q) : g.moveTo(...q); }); g.stroke(); }
  g.setLineDash([]);
}
G.mapImage = { canvas: mapImg, scale: MAPS, HX, HZ };
const fmt = t => { t = Math.max(0, t); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`; };
// the top-left corner stays clear for the room mirror: the next turn sits top centre, status under the minimap,
// the instruction under way as a subtitle above the cluster; practice shows no score while driving
const navEl = $('nav'), stopCueEl = $('stopCue'), stat1 = $('stat1'), stat2 = $('stat2'), subEl = $('sub'), retryBtn = $('retryBtn'), hintEl = $('hint'), muteBtn = $('muteBtn');
const isSilent = () => G.muted || SET.volume === 0;
function syncMuteUI() {
  if (!muteBtn) return;
  const off = isSilent();
  muteBtn.classList.toggle('off', off);
  muteBtn.setAttribute('aria-pressed', String(off));
}
function toggleMute() {
  initAudio();
  G.muted = !G.muted;
  if (G.muted) G.sayClear();
  syncMuteUI();
  G.toast(G.muted ? L('소리 끔 (자막·시각 안내 유지)', '消音（字幕・視覚ガイドはそのまま表示）') : L('소리 켬', '音あり'));
}
if (muteBtn) muteBtn.addEventListener('click', toggleMute);
// the hint sits above the instruction line, higher when that wraps onto a second line (narrow screens)
// phones: an instruction or hint shows for a few seconds when it changes, then fades (the button to press keeps
// glowing, and a tap on the next-turn line shows them again); longer / silent-mode lines stay up longer
const subDur = s => Math.min(12, Math.max(6.5, 4.5 + (s ? s.length * 0.11 : 0)) + (isSilent() || !SET.voice ? 2 : 0));
let lastSaySeq = -1;
function flash(el, sec) {
  if (!G.mobile) return;
  el.classList.add('show'); clearTimeout(el.fadeT); el.fadeT = setTimeout(() => el.classList.remove('show'), sec * 1000);
}
navEl.addEventListener('click', () => { flash(subEl, subDur(subEl.textContent)); flash(hintEl, 6.5); });
function placeHint() {
  hintEl.style.bottom = ''; hintEl.style.top = '';
  if (!subEl.textContent) return;
  const r = subEl.getBoundingClientRect();
  if (!G.mobile && document.body.classList.contains('cockpit')) {
    if (r.bottom + 8 > 98) hintEl.style.top = Math.round(r.bottom + 8) + 'px';
    return;
  }
  if (r.top < innerHeight / 2) return;
  const need = innerHeight - r.top + 8, base = parseFloat(getComputedStyle(hintEl).bottom) || 0;
  if (need > base) hintEl.style.bottom = need + 'px';
}
addEventListener('resize', () => placeHint());
// the lines at the top (the next turn, the instruction, the notes) keep clear of the room mirror as it is drawn, of the
// door mirrors a phone shows in its top corners and of the map when it is open: a line that would cross one of them
// goes to the widest stretch beside them at its height (the notes: over the depth a few of them take), or, where none
// is wide enough, under them; the notes go under the instruction while it shows. Looked at four times a second
const mv = new T.Vector3();
let topLook = 0;
function mirrorRect(mi) {
  const gl = mi && mi.glass; if (!gl) return null;
  const p = gl.geometry.parameters, c = renderer.domElement.getBoundingClientRect(); let l = 1e9, r = -1e9, t = 1e9, b = -1e9;
  gl.updateMatrixWorld();
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    mv.set(x * p.width / 2, y * p.height / 2, 0).applyMatrix4(gl.matrixWorld).project(cam); if (mv.z > 1) return null;
    const sx = c.left + (mv.x + 1) / 2 * c.width, sy = c.top + (1 - mv.y) / 2 * c.height; l = Math.min(l, sx); r = Math.max(r, sx); t = Math.min(t, sy); b = Math.max(b, sy);
  }
  return { l, r, t, b };
}
const meets = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
const boxOf = (el, minH) => { const q = el.getBoundingClientRect(), w = q.width || 300, cx = q.left + q.width / 2; return { l: q.width ? q.left : cx - w / 2, r: q.width ? q.right : cx + w / 2, t: q.top, b: Math.max(q.bottom, q.top + (minH || 0)) }; };
const mapHide = el => { el.hidden = !SET.minimap || !!(mode() && G.inLotStage()) || (G.mobile && !mapOpen); };
function topPlace(ck) {
  const now = performance.now(); if (now - topLook < 250) return; topLook = now; readSafe();
  const lines = [navEl, subEl, toastBox];
  for (const el of lines) el.classList.remove('aside', 'low');
  const room = ck ? mirrorRect(G.mirrors.find(x => !x.side)) : null, pics = insets.rects(), avoid = [...pics];
  if (room && room.r > 0 && room.l < innerWidth) avoid.push(room);
  // (the map opens beside the right door mirror's picture, not over it)
  const mapEl = $('map'); mapHide(mapEl);
  const mw = pics.length ? Math.round(innerWidth - safe.r - Math.max(...pics.map(q => q.l))) - 4 + 'px' : ''; if (mapEl && mapEl.style.getPropertyValue('--mw') !== mw) mapEl.style.setProperty('--mw', mw);
  if (mapOpen && mapEl) { const q = mapEl.getBoundingClientRect(); if (q.width) avoid.push({ l: q.left, r: q.right, t: q.top, b: q.bottom }); }
  for (const el of lines) {
    const a = boxOf(el, el === toastBox ? 40 : 0);
    if (!avoid.some(o => meets(a, o))) continue;
    const span = { t: a.t, b: Math.max(a.b, a.t + (el === toastBox ? 120 : 0)) }, near = avoid.filter(o => o.t < span.b && o.b > span.t).map(o => [o.l - 8, o.r + 8]).sort((p, q) => p[0] - q[0]);
    let best = [0, 0], x = 8 + safe.l;
    for (const [l, r] of near.concat([[innerWidth - 8 - safe.r, innerWidth]])) { if (l - x > best[1] - best[0]) best = [x, l]; x = Math.max(x, r); }
    const w = best[1] - best[0];
    if (w >= (innerWidth < 600 ? 170 : 190)) { el.classList.add('aside'); el.style.setProperty('--tl', Math.round((best[0] + best[1]) / 2) + 'px'); el.style.setProperty('--tw', Math.round(Math.min(440, w)) + 'px'); }
    else if (el !== navEl) { el.classList.add('low'); el.style.setProperty('--tt', Math.round(Math.max(...avoid.filter(o => o.t < span.b).map(o => o.b)) + 6) + 'px'); }
  }
  // (the notes under the instruction while it is on the screen)
  const subOn = subEl.textContent && (!G.mobile || subEl.classList.contains('show'));
  if (subOn) { const s = boxOf(subEl), t = boxOf(toastBox, 40); if (meets(s, t)) { toastBox.classList.add('low'); toastBox.style.setProperty('--tt', Math.round(s.b + 6) + 'px'); } }
}
function hud() {
  const m = mode(), lot = m && G.inLotStage();
  let s1 = '', s2 = '';
  if (m && m.exam) { s1 = L(`${m.score}점`, `${m.score}点`); s2 = L(`검정 중 ${fmt(m.t)} · 합격선 70`, `検定中 ${fmt(m.t)}・合格ライン70`); }
  else if (lot) { s1 = L(`${G.LOT.attempt}번째`, `${G.LOT.attempt}回目`); s2 = L(`주차 ${G.LOT.stats.parked}번`, `駐車 ${G.LOT.stats.parked}回`); }
  else if (m?.cruise) { G.drive.hud(m); }
  else if (m && m.free) { s1 = `到着 ${m.arrived}`; s2 = m.st.name; }
  else if (m) { s1 = m.st.name; s2 = L(`연습 중 ${fmt(m.t)}`, `練習中 ${fmt(m.t)}`); }
  if (m?.opts?.chapter) s1 = (m.opts.club!=null?'CLUB '+(m.opts.club+1)+' · '+(m.opts.leg+1)+'/3':'ROUND ' + m.opts.chapter + '/' + G.career.rounds.length) + '　' + s1 + (m.opts.stops?'/'+m.opts.stops:'');
  if (stat1.textContent !== s1) stat1.textContent = s1;
  if (stat2.textContent !== s2) stat2.textContent = s2;
  const ck = P.view === 0 && !G.camOverride;
  const ckChanged = document.body.classList.contains('cockpit') !== ck;
  if (ckChanged) document.body.classList.toggle('cockpit', ck);
  topPlace(ck);
  { const chase = P.view === 1 && !G.camOverride; if (document.body.classList.contains('chase') !== chase) document.body.classList.toggle('chase', chase); }
  const sub = !m ? '' : lot ? L('초록색 빈 칸에 후진으로 넣고 P', '緑の空き枠にバックで入れてP') : m.free ? (tgt ? L(`목적지: ${tgt.name} — 왼쪽에 붙여 세우고 P 또는 주차 브레이크`, `目的地：${tgt.name} — 左に寄せて止め、Pかパーキングブレーキ`) : '') : (m.say || '');
  const saySeq = m ? (m.saySeq || 0) : -1;
  if (subEl.textContent !== sub || saySeq !== lastSaySeq) {
    subEl.textContent = sub; lastSaySeq = saySeq; subEl.classList.toggle('exam', !!(m && m.exam)); placeHint();
    subEl.classList.remove('fresh');
    if (sub) { void subEl.offsetWidth; subEl.classList.add('fresh'); flash(subEl, subDur(sub)); }
  } else if (ckChanged) placeHint();
  retryBtn.hidden = !(lot || (m && m.offerRetry && !m.finalizedAt));   // (a scene stuck for a while offers to start it again)
  { const want = lot ? 'lot' : 'scene'; if (retryBtn.dataset.k !== want) { retryBtn.dataset.k = want; retryBtn.innerHTML = lot ? '↺ 同じ場所でやり直す<span class="kb">（Enter）</span>' : '↺ この場面をやり直す'; } }
  $('spd').textContent = Math.round(kmhOf(P.v));
  if ($('lim').textContent !== String(st.lastLimit)) $('lim').textContent = st.lastLimit;
  $('lim').style.visibility = lot ? 'hidden' : '';   // (no speed limit in the car park)
  if ($('lim').dataset.src !== st.limitSrc) { $('lim').dataset.src = st.limitSrc || 'signed'; $('lim').title = st.limitSrc === 'estimate' ? '目安の速度（制限速度の記録がない道）' : st.limitSrc === 'legal' ? '法定速度（中央線のない道、2026年9月から30km/h）' : '最高速度（標識）'; }
  $('rpm').firstChild.style.width = Math.min(100, P.rpm / 65) + '%';
  gearEls.forEach(s => s.classList.toggle('on', s.textContent === P.gear));
  const on = (G.time % 0.8) < 0.4;
  $('bl').classList.toggle('on', on && (P.blink === 1 || P.hazard)); $('br').classList.toggle('on', on && (P.blink === -1 || P.hazard));
  $('pbl').classList.toggle('on', P.pbrake);
  if (G.mobile) { tabL.classList.toggle('on', on && (P.blink === 1 || P.hazard)); tabR.classList.toggle('on', on && (P.blink === -1 || P.hazard)); pbBtn.classList.toggle('on', P.pbrake); gearUI(); }
  $('pa').firstChild.style.height = P.thr * 100 + '%'; $('pk').firstChild.style.height = P.brk * 100 + '%';
  // (let go at low speed, the wheel stays where it was: said once, with where straight is)
  if (!m?.cruise && G.mobile && G.touchSteer === null && Math.abs(P.steer) > 0.3 && Math.abs(P.v) < 2 && running && !G.store.get('pd.wheelTip', false)) { G.store.set('pd.wheelTip', true); G.toast('ゆっくりのときは、指を離してもハンドルは戻りません。黄色の印を上の▼に合わせるとまっすぐです', 'info'); }
  if (wheelG && G.touchSteer === null) { wheelG.style.transform = `rotate(${-P.steer * 270}deg)`; wheelEl.setAttribute('aria-valuenow', Math.round(-P.steer * 100)); }
  const lkL = G.time - G.looks.left < 1, lkR = G.time - G.looks.right < 1;
  lookEls[0].classList.toggle('on', lkL); lookEls[1].classList.toggle('on', lkR); lookEls[2].classList.toggle('ok', lkL); lookEls[3].classList.toggle('ok', lkR);
  $('whg').setAttribute('transform', `rotate(${-P.steer * 540})`);
  const vCoach = !!(m && !m.cruise && !m.exam && SET.hints && !G.demo.on && !(G.proc && G.proc.on) && !(G.replay && G.replay.on));
  const nt = lot ? null : nextTurn();
  let nav = '', navCls = '';
  if (nt && nt.turn !== 'G' && nt.d < 400) {
    const dShow = vCoach && nt.d < 45 ? Math.max(0, Math.round(nt.d)) : Math.max(0, Math.round(nt.d / 10) * 10);
    let cue = '';
    if (vCoach && (nt.turn === 'L' || nt.turn === 'R') && nt.d <= 35 && nt.d > 2) {
      const want = nt.turn === 'L' ? 1 : -1, side = nt.turn === 'L' ? '左' : '右';
      const looked = G.time - (want > 0 ? G.looks.left : G.looks.right) < 5.5;
      if (P.blink !== want) { cue = ` · ${side}合図`; navCls = 'due'; }
      else if (nt.d <= 15 && !looked) { cue = want > 0 ? ' · 左後方確認' : ' · 右確認'; navCls = 'due'; }
      else { cue = looked && nt.d <= 18 ? ' · ✓合図・確認' : ' · ✓合図'; navCls = 'ok'; }
    }
    const lm = nt.c && (nt.turn === 'L' || nt.turn === 'R') ? landmark(nt.c) : '';
    nav = `${nt.turn === 'L' ? L('↰ 좌회전', '↰ 左折') : nt.turn === 'R' ? L('↱ 우회전', '↱ 右折') : L('⮌ 유턴', '⮌ Uターン')} ${dShow} m${lm ? ' · ' + lm + 'の角' : nt.name ? ' · ' + nt.name : ''}${cue}`;
    // (on the road, outside the exams: the turn named once by what stands at its corner)
    if (lm && m && !m.exam && m.st.where === 'road' && nt.d < 80 && nt.d > 20 && st.lmSaid !== nt.c.id && !G.demo.on) { st.lmSaid = nt.c.id; const cid = nt.c.id; G.say(`${lm}の角を${nt.turn === 'L' ? '左' : '右'}に曲がります`, false, () => { const n2 = nextTurn(); return !!(n2 && n2.c && n2.c.id === cid); }); }
  }
  else if (m && m.free && tgt) nav = L(`↑ 목적지까지 ${Math.round(nt ? nt.d : hyp(tgt.x - P.x, tgt.z - P.z))} m`, `↑ 目的地まで ${Math.round(nt ? nt.d : hyp(tgt.x - P.x, tgt.z - P.z))} m`);
  else if (G.modeGoal()) { const g = G.modeGoal(); nav = `◎ ${g.name}まで 直線で約${Math.round(hyp(g.x - P.x, g.z - P.z) / 10) * 10} m`; }
  else if (nt) nav = L('↑ 직진', '↑ 直進');
  if (navEl.textContent !== nav) navEl.textContent = nav;
  navEl.className = 'panel' + (navCls ? ' ' + navCls : '');
  if (stopCueEl) {
    let scTxt = '', scCls = '';
    if (vCoach && !lot) {
      if (st.lxLine) {
        const d = G.stopGap(st.lxLine);
        if (d > -20 && d < 0.5) {
          if (!st.lxStop) {
            const rem = Math.max(0, -d).toFixed(1);
            if (d > -2.3 && d < 0.3) { scTxt = `踏切 停止位置（あと ${rem} m）— 完全停止`; scCls = 'zone'; }
            else if (d <= -2.3) scTxt = `踏切 停止線まで ${rem} m`;
          } else if (!(st.lxLook.l && st.lxLook.r)) {
            scTxt = `✓ 一時停止OK — 左${st.lxLook.l ? '✓' : '・'} 右${st.lxLook.r ? '✓' : '・'} を目で確認`; scCls = 'zone';
          } else { scTxt = '✓ 踏切確認OK — 止まらずに通過'; scCls = 'ok'; }
        }
      } else if (st.app && st.appLane && st.appLane.ctrl === 'stop') {
        const d = G.stopGap(st.app);
        if (d > -18 && d < 0.5) {
          if (!st.stopped) {
            const rem = Math.max(0, -d).toFixed(1);
            if (d > -2.3 && d < 0.3) { scTxt = `止まれ 停止位置（あと ${rem} m）— 完全停止`; scCls = 'zone'; }
            else if (d <= -2.3) scTxt = `止まれ 停止線まで ${rem} m`;
          } else { scTxt = '✓ 一時停止OK — 左右を確認して進行'; scCls = 'ok'; }
        }
      } else if (st.app && st.appLane && st.appLane.ctrl === 'sig') {
        const d = G.stopGap(st.app), sg = net.sigState(st.appLane.to, st.appLane.end.phase, G.time);
        if (d > -35 && d < 0.5) { const rem = Math.max(0, -d).toFixed(0); scTxt = sg === 'R' ? `● 赤信号 — 停止線まで ${rem} m で止まる` : sg === 'Y' ? `● 黄信号 — 止まれるなら止まる（あと ${rem} m）` : `● 青信号 — そのまま進める（あと ${rem} m）`; scCls = sg === 'G' ? 'ok' : 'zone'; }
      }
    }
    // (the car park's corner sensors shown too, with the side: the beeps alone do not say which corner)
    if (lot && G.LOT.tr && G.LOT.tr.near < 0.6 && !G.LOT.tr.done) { const tr = G.LOT.tr; scTxt = `センサー：${{ left: '左', right: '右', front: '前', rear: '後ろ' }[tr.nearSide] || ''} ${Math.round(Math.max(0, tr.near) * 100)}cm`; scCls = tr.near < 0.25 ? 'zone' : ''; }
    if (stopCueEl.textContent !== scTxt) stopCueEl.textContent = scTxt;
    stopCueEl.className = 'panel' + (scCls ? ' ' + scCls : '');
  }
  // (phones: behind the map icon, closed to start with)
  $('mapBtn').hidden = !G.mobile || !SET.minimap || lot;
  mapHide($('map'));
  if ($('map').hidden) return;
  const W = 340, c = mapC, sc = 0.625;
  c.save(); c.clearRect(0, 0, W, W); c.translate(W / 2, W / 2 + 40); c.rotate(P.yaw); c.scale(sc, sc);
  c.drawImage(mapImg, -(P.x + HX) * MAPS, -(P.z + HZ) * MAPS);
  const mm = (x, z) => [(x - P.x) * MAPS, (z - P.z) * MAPS];
  const route = activeRoute();
  if (route) {
    c.strokeStyle = '#3aa0ff'; c.lineWidth = 5 * MAPS; c.lineCap = 'round'; c.lineJoin = 'round'; c.globalAlpha = 0.9; c.beginPath();
    let first = true; for (const ln of route) for (const p of ln.pts) { const q = mm(p[0], p[1]); if (first) { c.moveTo(...q); first = false; } else c.lineTo(...q); }
    c.stroke(); c.globalAlpha = 1;
  }
  for (const J of net.signals) { if (J.mid || Math.abs(J.x - P.x) > 220 || Math.abs(J.z - P.z) > 220) continue; const s0 = net.sigState(J, 0, G.time); c.fillStyle = s0 === 'G' ? '#2ef0c0' : s0 === 'Y' ? '#ffc21a' : '#ff3a22'; const q = mm(J.x, J.z); c.beginPath(); c.arc(...q, 4 * MAPS, 0, 7); c.fill(); }
  c.fillStyle = '#f5f5f0'; for (const n of G.npcs) { if (Math.abs(n.x - P.x) > 200 || Math.abs(n.z - P.z) > 200) continue; const q = mm(n.x, n.z); c.fillRect(q[0] - 3, q[1] - 3, 6, 6); }
  for (const tr of G.trains.blockers) { const q = mm(tr.x, tr.z); c.fillStyle = '#ffcf33'; c.fillRect(q[0] - 6, q[1] - 6, 12, 12); }
  if (m && m.free && tgt) { const q = mm(tgt.x, tgt.z); c.fillStyle = '#22e08a'; c.beginPath(); c.arc(...q, 9 * MAPS, 0, 7); c.fill(); }
  { const g = G.modeGoal(); if (g) { const q = mm(g.x, g.z); c.fillStyle = '#22e08a'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(...q, 11 * MAPS, 0, 7); c.fill(); c.stroke(); } }
  c.restore();
  c.save(); c.translate(W / 2, W / 2 + 40); c.fillStyle = '#ffd400'; c.strokeStyle = '#111'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(0, -13); c.lineTo(8, 9); c.lineTo(-8, 9); c.closePath(); c.fill(); c.stroke(); c.restore();
  c.save(); c.translate(W - 24, 24); c.rotate(P.yaw); c.fillStyle = '#e8352c'; c.beginPath(); c.moveTo(0, -14); c.lineTo(6, 2); c.lineTo(-6, 2); c.closePath(); c.fill(); c.fillStyle = '#f5f5f0'; c.font = '800 13px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('N', 0, 11); c.restore();
}

// ---- the car's own navi screen: the same map heading up with the route and the next turn, a few times a second;
// in R it shows the back camera, as real cars do. Left alone where the HUD covers it (phones, the compact layout)
const naviCv = G.naviTex.image, naviCx = naviCv.getContext('2d'), compact = matchMedia('(max-height: 520px)');
let naviT = 0, naviBack = false, monWas = false;
function drawNavi(dt, mon) {
  const back = !!mon && !!G.backCam;
  if (back !== naviBack) { naviBack = back; G.naviMat.map = back ? G.backCam.rt.texture : G.naviTex; G.naviMat.needsUpdate = true; }
  if (back || P.view !== 0 || (compact.matches && !mode()?.cruise)) return;
  naviT -= dt; if (naviT > 0) return; naviT = 0.25;
  const c = naviCx, w = naviCv.width, h = naviCv.height, top = 32, bot = 26, mh = h - top - bot - 6;
  c.fillStyle = '#10161e'; c.fillRect(0, 0, w, h);
  c.save(); c.beginPath(); c.rect(6, top, w - 12, mh); c.clip();
  c.fillStyle = '#2a2e33'; c.fillRect(6, top, w - 12, mh);
  const cx = w / 2, cy = top + mh * 0.7, sc = 0.8, mm = (x, z) => [(x - P.x) * MAPS, (z - P.z) * MAPS];
  c.translate(cx, cy); c.rotate(P.yaw); c.scale(sc, sc);
  c.drawImage(mapImg, -(P.x + HX) * MAPS, -(P.z + HZ) * MAPS);
  const route = activeRoute();
  if (route) {
    c.strokeStyle = '#3aa0ff'; c.lineWidth = 5 * MAPS; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
    let first = true; for (const ln of route) for (const p of ln.pts) { const q = mm(p[0], p[1]); if (first) { c.moveTo(...q); first = false; } else c.lineTo(...q); }
    c.stroke();
  }
  const m = mode();
  if (m && m.free && tgt) { const q = mm(tgt.x, tgt.z); c.fillStyle = '#22e08a'; c.beginPath(); c.arc(...q, 8 * MAPS, 0, 7); c.fill(); }
  { const g = G.modeGoal(); if (g) { const q = mm(g.x, g.z); c.fillStyle = '#22e08a'; c.beginPath(); c.arc(...q, 10 * MAPS, 0, 7); c.fill(); } }
  c.restore();
  c.save(); c.translate(cx, cy); c.fillStyle = '#ffd400'; c.strokeStyle = '#111'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(0, -11); c.lineTo(7, 8); c.lineTo(-7, 8); c.closePath(); c.fill(); c.stroke(); c.restore();
  c.textBaseline = 'middle';
  c.fillStyle = '#161b22'; c.fillRect(6, 5, w - 12, top - 9);
  c.fillStyle = '#ffd400'; c.font = '800 15px "M PLUS 1p",sans-serif';
  c.fillText(navEl.textContent || L('경로 안내 없음', 'ルート案内なし'), 14, top / 2 + 1, w - 28);
  c.fillStyle = '#161b22'; c.fillRect(6, h - bot - 1, w - 12, bot - 4);
  const road = P.loc && P.loc.e && P.loc.e.name;
  c.fillStyle = '#8fa4b8'; c.font = '700 12px "M PLUS 1p",sans-serif';
  c.fillText(L('후추시', '府中市') + (road ? ` ${road}` : ''), 14, h - bot / 2 - 3, w - 120);
  c.textAlign = 'right'; c.fillText('A/C 22.0°C', w - 14, h - bot / 2 - 3); c.textAlign = 'left';
  G.naviTex.needsUpdate = true;
}
// the back monitor sits top centre under the next-turn line, sized from the screen, clear of the hints below
// and of the touch controls on the sides
function placeMonitor() {
  const bc = G.backCam; if (!bc) return;
  const w = innerWidth, h = innerHeight, d = 0.6, th = Math.tan(cam.fov * PI / 360), tw = th * cam.aspect;
  // (on phones the instruction line is up there too: then the monitor goes under it)
  const sr = subEl.textContent ? subEl.getBoundingClientRect() : null, under = sr && sr.top < h / 2 ? sr.bottom + 8 : 0;
  const wpx = Math.max(170, Math.min(300, w * 0.21)), hpx = wpx / 1.6, top = Math.max((h < 520 ? 68 : 60) + safe.t, under);
  const yc = 1 - 2 * (top + hpx / 2) / h, s = (2 * wpx / w) * tw * d / 0.245;
  bc.screen.position.set(0, yc * th * d, -d); bc.frame.position.set(0, yc * th * d, -d - 0.001);
  bc.screen.scale.set(s, s, 1); bc.frame.scale.set(s, s, 1);
}

// ---- sound (WebAudio, starts on the first tap or click). Two buses under the master volume: the car and the
// world around it (engine, tyres, rain, horn, indicator, crossing bells, the crossing chirps), which ducks while
// the voice speaks, and the signals that must always be heard (corner sensors, chimes). Each has a setting
let ac = null, master, carBus, alertBus, engine, hornG, rainG, roadG, wetG, slowG, walkG;
G.muted = false;
// Synthesised four-stroke exhaust and intake. Both oscillators run through
// the same gate, so changing car, pausing and cutting the ignition stay quiet.
function createEngine() {
  const low = ac.createBiquadFilter(), gate = ac.createGain(), intake = ac.createGain();
  low.type = 'lowpass'; low.Q.value = -2;
  gate.gain.value = intake.gain.value = 0;
  low.connect(gate).connect(carBus);
  intake.connect(low);
  const tone = (partials, dest) => {
    const osc = ac.createOscillator();
    osc.setPeriodicWave(ac.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials)));
    osc.connect(dest); osc.start(); return osc;
  };
  const exhaust = tone([0,.86,.80,.46,.29,.34,.2,.14,.17,.09,.05,.04,.02], low);
  const induction = tone([0,.18,.12,.48,.64,.33,.21,.38,.19,.12,.08,.11,.07,.04], intake);
  return (t,P=G.player,active=running) => {
    const sport = P.id === 'roadster', hybrid = P.id === 'prius';
    const triple = P.id === 'nbox' || P.id === 'jimny' || P.id === 'yaris' || P.id === 'sienta';
    const load = Math.max(0,Math.min(1,P.thr)), revs = Math.min(1,P.rpm/5400);
    const flutter = 1 + (.006*Math.sin(t*14) + .003*Math.sin(t*31)) * (1-revs);
    const hz = Math.max(600,P.rpm) * (triple ? 3 : 4) / 120 * flutter;
    exhaust.frequency.setTargetAtTime(hz,t,.038);
    induction.frequency.setTargetAtTime(hz*(triple ? 2/3 : .5),t,.051);
    intake.gain.setTargetAtTime(.09 + load*(sport ? .78 : .47) + revs*.16,t,.085);
    low.frequency.setTargetAtTime(195 + revs*(sport ? 1160 : 790) + load*325,t,.068);
    const gain = (.048 + .068*load + .027*revs) * (hybrid ? .59 : sport ? 1.12 : 1);
    gate.gain.setTargetAtTime(active && !P.engineOff ? gain : 0,t,.06);
  };
}
function initAudio() {
  if (ac) { if (ac.state !== 'running' && ac.state !== 'closed') ac.resume().catch(() => {}); return; }   // (a phone call, the screen off)
  try { ac = new AudioContext(); } catch (e) { return; }
  if (G.sayUnlock) G.sayUnlock();
  master = ac.createGain(); master.gain.value = SET.volume; master.connect(ac.destination);
  carBus = ac.createGain(); carBus.gain.value = SET.vCar ?? 0.8; carBus.connect(master);
  alertBus = ac.createGain(); alertBus.gain.value = SET.vAlert ?? 1; alertBus.connect(master);
  engine = createEngine();
  hornG = ac.createGain(); hornG.gain.value = 0; const hf = ac.createBiquadFilter(); hf.frequency.value = 1800; hornG.connect(hf).connect(carBus);
  for (const fr of [415, 495]) { const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = fr; o.connect(hornG); o.start(); }
  // noise for rain and tyre roar
  const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const mk = (type, freq, q) => { const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = freq; fl.Q.value = q; const gg = ac.createGain(); gg.gain.value = 0; src.connect(fl).connect(gg).connect(carBus); src.start(); return gg; };
  rainG = mk('bandpass', 2800, 0.6); roadG = mk('lowpass', 380, 0.7);
  wetG = mk('highpass', 2200, 0.4); slowG = mk('bandpass', 650, 1.4); walkG = mk('bandpass', 1100, 0.9);
}
// a short tone, on the signal bus unless world is set (the car and the world around it)
function beep(freq, dur, vol = 0.08, type = 'square', when = 0, to, world) {
  if (!ac || G.muted) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + when;
  o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(world ? carBus : alertBus); o.start(t); o.stop(t + dur + 0.02);
}
G.beep = beep;
G.audioNodes = () => ({ ac, carBus, alertBus, master });   // (dev checks)
const sfx = G.sfx = k => { if (k === 'bad') beep(220, 0.25, 0.06); else if (k === 'ok') { beep(880, 0.12, 0.05, 'sine'); beep(1320, 0.18, 0.05, 'sine', 0.11); } else if (k === 'tick') beep(1900, 0.02, 0.05, 'square', 0, null, true); else beep(140, 0.06, 0.08, 'square', 0, null, true); };
let lastOn = false, bellT = 0, chirpT = 0, wipeN = 0, lidS = 0, surfN = 0, surf = 'road';
// what the wheels run on, under either side of the car: a gutter's lids (側溝の蓋) at the street's edge, a sidewalk's
// paving, or the road
function tyreSurface() {
  let out = 'road';
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), lx = -fz, lz = fx, o = P.W / 2 - 0.2;
  for (const sd of [1, -1]) {
    const loc = net.locate(P.x + lx * o * sd, P.z + lz * o * sd); if (!loc.e) continue;
    const e = loc.e, gw = G.gutterW && G.gutterW(e), au = Math.abs(loc.u), walk = loc.u > 0 ? e.sw[0] : e.sw[1];
    if (loc.kind === 'road' && gw && !walk && au > e.W / 2 - gw) return 'gutter';
    if (loc.kind === 'walk') out = 'walk';
  }
  return out;
}
G.tyreSurface = tyreSurface;   // (dev checks)
G.circuitAudio=(car,speed=0,gas=false)=>{
  if(car&&(!ac||ac.state==='suspended'))initAudio();
  if(!ac)return;
  master.gain.setTargetAtTime(G.muted?0:SET.volume,ac.currentTime,.04);
  const gear=speed<12?1:speed<22?1.75:2.6;
  engine(ac.currentTime,{id:car,rpm:850+speed*320/gear,thr:Number(gas)},!!car);
};
function audio(dt) {
  if (!ac) return;
  master.gain.setTargetAtTime(G.muted ? 0 : SET.volume, ac.currentTime, 0.05);
  // while the voice speaks the car and the world step back (quickly), and come up again after (slowly)
  carBus.gain.setTargetAtTime((SET.vCar ?? 0.8) * (G.speaking ? 0.35 : 1), ac.currentTime, G.speaking ? 0.06 : 0.3);
  alertBus.gain.setTargetAtTime(SET.vAlert ?? 1, ac.currentTime, 0.05);
  const t = ac.currentTime, on = (G.time % 0.8) < 0.4 && (P.blink || P.hazard);
  if (on !== lastOn && (P.blink || P.hazard)) sfx('tick'); lastOn = on;
  engine(t);
  hornG.gain.setTargetAtTime(running && keys.KeyF ? 0.05 : 0, t, 0.02);
  rainG.gain.setTargetAtTime(running && G.env.weather === 'rain' ? 0.05 : 0, t, 0.3);
  // the wipers: a soft sweep at each end of their travel (env.js moves them on the same beat)
  if (running && G.env.weather === 'rain') { const w = Math.floor(G.time / 1.21); if (w !== wipeN) { wipeN = w; beep(300, 0.14, 0.012, 'triangle', 0, null, true); } }
  // the tyres: a roar that grows with speed; a soft rolling sound while creeping (so the creep is heard); a hiss on a
  // wet road; a quicker patter on a sidewalk's paving; and a clunk at each joint of a gutter's lids under a wheel, the
  // sound of having drifted to the very edge. Every layer fades in and out (no clicks when one starts or stops)
  const v = Math.abs(P.v); if (running && ++surfN % 4 === 0) surf = tyreSurface();
  roadG.gain.setTargetAtTime(running ? Math.min(0.09, v * 0.006) * (surf === 'walk' ? 0.6 : 1) : 0, t, 0.2);
  slowG.gain.setTargetAtTime(running ? 0.022 * Math.min(1, v / 0.5) * Math.max(0, 1 - v / 3) : 0, t, 0.15);
  wetG.gain.setTargetAtTime(running && G.env.weather === 'rain' ? Math.min(0.05, v * 0.0035) : 0, t, 0.25);
  walkG.gain.setTargetAtTime(running && surf === 'walk' ? Math.min(0.05, 0.01 + v * 0.008) : 0, t, 0.1);
  if (running && surf === 'gutter' && v > 0.4) { lidS += v * dt; if (lidS > 0.6) { lidS = 0; beep(95, 0.07, 0.05, 'square', 0, 60, true); } } else lidS = 0.3;
  if (!running) return;
  // 踏切 bell: カンカン, louder as you get closer
  const ring = G.trains.ringing(P.x, P.z);
  if (ring > 0) { bellT -= dt; if (bellT <= 0) { bellT = 0.42; beep(740, 0.28, 0.05 * ring, 'triangle', 0, null, true); beep(1110, 0.2, 0.025 * ring, 'sine', 0, null, true); } }
  // crossing signals for the blind: ピヨピヨ on one axis, カッコー on the other, while walkers have green
  chirpT -= dt;
  if (chirpT <= 0) {
    let best = null, bd = 45;
    for (const J of net.signals) { if (J.mid) continue; const d = hyp(J.x - P.x, J.z - P.z); if (d < bd) { bd = d; best = J; } }
    chirpT = 0.25;
    if (best) for (const ph of [0, 1]) if (net.pedState(best, { phase: ph }, G.time) === 'go') {
      const v = 0.03 * (1 - bd / 45);
      if (ph === 0) { beep(2600, 0.07, v, 'sine', 0, 3300, true); beep(2600, 0.07, v, 'sine', 0.12, 3300, true); chirpT = 0.55; }
      else { beep(1000, 0.16, v, 'sine', 0, null, true); beep(800, 0.22, v, 'sine', 0.22, null, true); chirpT = 1.1; }
      break;
    }
  }
}

// ---- input
const block = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'];
const lotRetry = () => { const m = mode(); if (m && G.inLotStage() && !m.over) { G.LOT.retry(); for (const k in keys) keys[k] = false; } };
addEventListener('keydown', e0 => {
  // (keys as the player has set them: settings.js G.mapKey; Escape and the arrows stay as they are)
  const code = G.mapKey ? G.mapKey(e0.code) : e0.code, e = { code, repeat: e0.repeat, preventDefault: () => e0.preventDefault() };
  if (!code) return;
  if (block.includes(e.code) && running) e.preventDefault();
  if (e.code === 'KeyX' && running) { P.mlook = 0; P.look = 0; P.glanceT = 0; return; }   // (the view back to straight ahead)
  if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) back(); return; }
  if (!running) return;
  G.input = 'key';
  if (e.code === 'KeyM') toggleMute();
  if ((e.code === 'Enter' || e.code === 'Backspace') && !e.repeat) { lotRetry(); return; }
  if (!e.repeat) G.press(e.code);
  keys[e.code] = true;
});
addEventListener('keyup', e => { const code = G.mapKey ? G.mapKey(e.code) : e.code; if (code) keys[code] = false; });
// the touch pedals are analogue: a press gives a middle depth (an everyday stop on the brake, a gentle pull on
// the accelerator); sliding the finger up presses deeper, down lighter (a lighter brake lets the car inch along)
const tp = G.touchPed = { thr: null, brk: null }, pedBtns = [];
const letGo = G.letGo = () => { for (const k in keys) keys[k] = false; for (const b of pedBtns) b.release(); G.touchSteer = null; if (G.cancelGearDrag) G.cancelGearDrag(); };
addEventListener('blur', letGo);
// leaving the page (another app, a call, the screen off) pauses the drive and lets go of every pedal
const away = () => { G.rally.pause(); letGo(); if (running) pause(); if (ac && ac.state === 'running') ac.suspend().catch(() => {}); };
G.platform.onPause(away);   // (web: the page hidden or left)
// the touch steering wheel: turned by the finger, three quarters of a turn to full lock; let go, it stays where it
// is (and comes back by itself as the car rolls, like a real wheel)
const wheelEl = $('twheel'), wheelG = $('twg'), LOCK = 1.5 * PI;
G.touchSteer = null;
if (wheelEl) {
  let a0 = 0, s0 = 0, turned = 0, id = null;
  const ang = e => { const r = wheelEl.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); return Math.hypot(dx, dy) < 14 ? null : Math.atan2(dy, dx); };
  wheelEl.addEventListener('pointerdown', e => { e.preventDefault(); initAudio(); G.input = 'touch'; id = e.pointerId; try { wheelEl.setPointerCapture(id); } catch (er) { /* capture unsupported */ } a0 = ang(e); s0 = P.steer; turned = 0; G.touchSteer = s0; });
  wheelEl.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return; const a = ang(e); if (a === null) return; if (a0 === null) { a0 = a; return; }
    let d = a - a0; d -= Math.round(d / (2 * PI)) * 2 * PI; a0 = a; turned += d;   // clockwise on screen turns right
    G.touchSteer = Math.max(-1, Math.min(1, s0 - turned / LOCK));
    wheelG.style.transform = `rotate(${-G.touchSteer * 270}deg)`;
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) wheelEl.addEventListener(ev, e => { if (e.pointerId === id) { id = null; G.touchSteer = null; } });
}
let drag = null;
cv.addEventListener('pointerdown', e => { drag = e.clientX; cv.setPointerCapture(e.pointerId); if (e.pointerType === 'touch') G.input = 'touch'; });
cv.addEventListener('pointermove', e => { if (drag !== null) P.mlook = Math.max(-2.2, Math.min(2.2, (e.clientX - drag) * -0.006)); });
const endDrag = () => { drag = null; P.mlook = 0; };
cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
for (const b of document.querySelectorAll('#touch button')) {
  const k = b.dataset.k, ped = b.dataset.ped;
  if (ped) {
    const base = ped === 'brk' ? 0.55 : 0.3; let y0 = 0;
    // (one finger owns a pedal: a second finger on it, or any other finger lifting, changes nothing)
    let own = null;
    const set = d => { tp[ped] = d === null ? null : Math.max(0.1, Math.min(1, d)); b.style.setProperty('--d', tp[ped] || 0); };
    b.release = () => { own = null; set(null); }; pedBtns.push(b);
    b.addEventListener('pointerdown', e => { e.preventDefault(); if (own !== null) return; initAudio(); G.input = 'touch'; own = e.pointerId; try { b.setPointerCapture(e.pointerId); } catch (er) { /* capture unsupported */ } y0 = e.clientY; set(base); G.press(k); });
    b.addEventListener('pointermove', e => { if (e.pointerId === own && tp[ped] !== null) set(base + (y0 - e.clientY) / 160); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, e => { if (e.pointerId === own) b.release(); });
    continue;
  }
  b.addEventListener('pointerdown', e => { e.preventDefault(); initAudio(); G.input = 'touch'; keys[k] = true; G.press(k); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => { keys[k] = false; });
}

// the gear lever (phones): P R N D from the top, under the left thumb while the right one holds the brake. Drag the
// knob or tap a gear; the car's own rules decide (the brake to leave P; P, and R or D against the motion, only when
// stopped), and the knob always comes to rest on the gear the car is in
const gearBox = $('tgear'), gearStops = [...gearBox.querySelectorAll('span')], GEARS = ['P', 'R', 'N', 'D'];
const tabL = $('tQ'), tabR = $('tE'), pbBtn = $('tPB');
let gearDrag = null;
const gearAt = y => { const r = gearBox.getBoundingClientRect(); return Math.max(0, Math.min(3, Math.floor((y - r.top) / r.height * 4))); };
function gearUI() {
  const now = GEARS.indexOf(P.gear);
  gearBox.style.setProperty('--g', gearDrag !== null ? gearDrag : now);
  gearStops.forEach((s, i) => s.classList.toggle('on', i === (gearDrag !== null ? gearDrag : now)));
  gearBox.setAttribute('aria-valuetext', P.gear);
}
{
  let id = null;
  gearBox.addEventListener('pointerdown', e => { e.preventDefault(); initAudio(); G.input = 'touch'; id = e.pointerId; try { gearBox.setPointerCapture(id); } catch (er) { /* capture unsupported */ } gearDrag = gearAt(e.clientY); gearUI(); });
  gearBox.addEventListener('pointermove', e => { if (e.pointerId === id) { gearDrag = gearAt(e.clientY); gearUI(); } });
  // a gear is chosen only by lifting the finger on it: a touch taken away (a notification, the screen turning, the
  // finger sliding off the screen) leaves the car in the gear it was in
  const done = e => {
    if (e.pointerId !== id) return; id = null;
    const g = gearDrag; gearDrag = null;
    if (g !== null && GEARS[g] !== P.gear) { const was = P.gear; G.press('Digit' + (g + 1)); if (P.gear !== was && navigator.vibrate) navigator.vibrate(12); }
    gearUI();
  };
  const cancel = e => { if (e && e.pointerId !== undefined && e.pointerId !== id) return; id = null; gearDrag = null; gearUI(); };
  gearBox.addEventListener('pointerup', done);
  for (const ev of ['pointercancel', 'lostpointercapture']) gearBox.addEventListener(ev, cancel);
  addEventListener('orientationchange', () => cancel());
  G.cancelGearDrag = () => cancel();
}
let mapOpen = false;
$('mapBtn').addEventListener('click', () => { mapOpen = !mapOpen; $('mapBtn').classList.toggle('on', mapOpen); topLook = 0; });   // (the lines at the top move over at once)

// ---- menus: stages, the car picker, settings, pause and results
const go = $('go'), startEl = $('start');
const panels = { stages: $('stages'), settings: $('settings'), help: $('help'), zukan: $('zukan'), growth: $('growth'), shop: $('shop'), about: $('about') }, stageList = $('stagelist');
// the お手本 each car has (so no car is offered one that would not drive clean)
function supportTable() {
  const el = $('supportTbl'); if (!el || !G.demo.support) return;
  const ids = G.PLAYABLE, yes = b => (b ? '○' : '—');
  el.innerHTML = '<b>お手本が見られる車</b>';
  const t = document.createElement('table'); t.className = 'sup';
  t.innerHTML = '<tr><th></th><th>コース</th><th>クランク</th><th>路上（第二段階）</th><th>修了検定・外免</th></tr>' + ids.map(id => { const s = G.demo.support(id); return `<tr><td>${G.carName(id)}</td><td>${yes(s.course)}</td><td>${yes(s.crank)}</td><td>${yes(s.town)}</td><td>${yes(s.exam)}</td></tr>`; }).join('');
  el.appendChild(t);
}
const showPanel = name => {
  G.hub.page(name);
  if (name === 'about') supportTable();
  for (const k in panels) panels[k].hidden = k !== name; for (const b of document.querySelectorAll('[data-panel]')) b.setAttribute('aria-pressed', b.dataset.panel === name);
  if (name === 'zukan') G.zukan.render(); else if (name === 'shop') G.shop.render(); else if (name === 'growth') G.renderGrowth($('growth'));
};
G.hub.init(showPanel);
for (const b of document.querySelectorAll('[data-panel]')) b.addEventListener('click', () => showPanel(b.dataset.panel));
if ($('sumZukan')) $('sumZukan').addEventListener('click', () => showPanel('zukan'));
const goText = () => restartPending ? L('새 차로 이 단계 처음부터', '新しい車でこのステージを最初から') : L('계속 운전하기', '運転を続ける');
function resume() {
  if (!mode()) return begin('p1');
  if (restartPending) return begin(mode().st.id, mode().opts);   // another model was picked mid-stage
  // (a 危険予測 question still open: back to it, the drive stays stopped until it is answered)
  if (G.quiz && G.quiz.on) { startEl.style.display = 'none'; $('hud').classList.add('on'); preview.stop(); return; }
  // (an arrival card that came due while paused: shown now, the drive still stopped behind it)
  if (arriveWait && !arriveT) { const w = arriveWait; arriveWait = null; if (mode() === w.m && !w.m.finalizedAt && !tgt) { tgt = w.arr; startEl.style.display = 'none'; $('hud').classList.add('on'); preview.stop(); arriveCard(); return; } }
  initAudio(); if (ac && ac.resume) ac.resume().catch(() => {}); G.sayPause(false);
  if (pausedAt && performance.now() - pausedAt > 3000) G.sayClear(); pausedAt = 0;   // (speech paused with the game used to stay paused)
  running = G.running = true; startEl.style.display = 'none'; $('hud').classList.add('on'); cv.focus(); preview.stop(); portrait();
}
// ---- the home screen: 今日の練習 (G.recommend, modes.js), 駐車だけ, 自由に走る and the full menu. It is what the game
// opens on and where a finished stage goes back to; a stage paused halfway shows the full menu (to go on with it)
let homeList = [], homeI = 0;
let chapterCar = false;
function mountCar(spec) {
  if (!spec && !chapterCar) return;
  chapterCar = !!spec;
  const current = spec || { id: carId, color: carColor };
  G.setPlayerCar(current.id, current.color, current.rim);
  G.env.resetHeadlights();
  document.querySelector('#start .garage').inert = chapterCar;
  startEl.classList.toggle('crDriving', chapterCar);
  preview.set(current.id, current.color, current.rim);
}
function showHome(on) {
  startEl.classList.toggle('home', !!on);
  if (!on) return;
  mountCar(null);
  G.hub.home();
  G.career.home();
  homeList = G.recommend(); homeI = 0; renderHome();
}
function renderHome() {
  const r = homeList[homeI % Math.max(1, homeList.length)]; if (!r) return;
  $('todayName').textContent = r.opts && r.opts.aligned ? 'まっすぐバックで駐車' : r.st.name; $('todayWhy').textContent = r.why;
  const first = r.id==='t0' && !G.store.get('pd.career.v1',null)?.best?.t0;
  $('todayGo').querySelector('small').textContent=first?'CH 01　+120 P':'今日の練習';
  if(first) $('todayWhy').textContent='白線の手前で停止して、最初の星を獲得しよう';
  $('todayGo').onclick = () => first ? G.career.start(0) : begin(r.id, r.opts);
  $('todayOther').hidden = homeList.length < 2;
  $('todayOther').onclick = () => { G.passOver(r.id); homeI++; renderHome(); };
  if (startEl.style.display !== 'none' && !mode()) $('todayGo').focus({preventScroll:true,focusVisible:false});
}
G.showHome = showHome;
$('qPark').addEventListener('click', () => begin('p1'));
$('qFree').addEventListener('click', () => begin('free'));
$('qMenu').addEventListener('click', () => { showHome(false); G.renderStages(stageList,s=>begin(s.id)); G.hub.courses(); });
$('homeSet').addEventListener('click', () => { showHome(false); G.hub.settings(); });
$('homeBack').addEventListener('click', () => showHome(true));
let pausedAt = 0;
function pause() {
  if (mode()?.cruise && !mode().finalizedAt && !$('driveHud').hidden) { G.drive.pause(mode()); return; }
  running = G.running = false; letGo(); G.sayPause(true); showHome(false); pausedAt = performance.now();
  $('homeBack').hidden = !!(mode() && !mode().finalizedAt);
  $('redest').hidden = !(mode() && ((mode().free && !mode().finalizedAt) || G.inSelf())); $('redest').textContent = G.inSelf() ? '地図で次の目印を選ぶ' : '目的地を選び直す';   // (a drive about town: another place, the road and car kept)   // (halfway through a stage the way back is 運転を続ける)
  go.hidden = false; go.textContent = goText(); $('quit').hidden = false; startEl.style.display = ''; G.renderStages(stageList, st2 => begin(st2.id));
  // (an exam paused where the free tries are counted: how many are left today, before choosing to leave it)
  const m = mode(), left = m && m.exam && !m.finalizedAt && G.shop.on && !G.shop.pack ? `今日の無料の検定 あと${G.shop.examsLeft()}回` : '';
  // (the goal of the stage under way, to read again whenever it is paused)
  const goalLine = m && !m.finalizedAt ? (m.goalText ? `目標：${m.goalText}${m.goalTask ? '。' + m.goalTask : ''}` : m.st.goal ? `目標：${m.st.goal}` : '') : '';
  const ps = $('pauseStat'); ps.textContent = m ? [[stat1.textContent, stat2.textContent, left].filter(Boolean).join('・'), goalLine].filter(Boolean).join('\n') : ''; ps.hidden = !ps.textContent;
  G.hub.pause(m);
}
// one meaning for "back" (Esc, the pad's menu button): only the screen on top answers it. An offer is closed, a
// lesson or exam card goes back to the list, a result stays (its buttons choose), a 危険予測 question waits for its
// answer, the pause menu goes back to the drive and a drive pauses. (The title screen and a stage already over have
// nothing to go back to: their buttons start the next one)
function back() {
  if (rot.open) return;
  if(G.rally.active())return G.rally.back();
  if (G.drive.active()) return G.drive.back();
  if (G.career.active()) return G.career.close();
  if ((G.replay && G.replay.on) || !$('adBox').hidden || !destDlg.hidden) return;   // (the replay has its own; an ad plays to its end; where to drive waits for a choice)
  if (!$('shopDlg').hidden) return $('sdClose').click();
  if (!$('lesson').hidden) return $('lmenu').click();
  if (!$('report').hidden || (G.quiz && G.quiz.on)) return;
  if (running) return pause();
  if (startEl.style.display !== 'none' && !startEl.classList.contains('home')) G.hub.back();
}
const togglePause = back;
function begin(id, opts) {
  const st2 = G.stageById(id); if (!st2) return false;
  const spec = opts?.cruise ? G.career.fleet().cars.find(c => c.id === opts.car) : opts?.chapter ? G.career.prepare(id, opts) : null;
  if (opts?.cruise && (id !== 'free' || opts.chapter || !spec)) return false;
  if (opts && opts.chapter && !spec) return false;
  // may it start: open in the list (or every stage opened in the settings; the headless checks open any), and where
  // the app sells the 合格パック, a lesson it opens or an exam past today's free one waits for it. A card the start
  // came from stays until then: an offer closed goes back to it
  if (!G.canStart(st2, opts, () => begin(id, opts))) return false;
  leaveTry();
  mountCar(spec);
  if (G.demo.on) G.demo.stop();   // a お手本 still under way ends with the stage it belonged to
  if (st2.choose && !(opts && opts.time)) opts = { time: $('ftime').value, weather: $('fweather').value };
  G.noGuide = false;
  G.sayClear(); G.sayPause(false);
  resetRules(); stageCar = P.id; restartPending = false;
  const s = G.startStage(id, opts); s.opts = opts;
  G.car.position.set(P.x, 0, P.z); G.car.rotation.set(0, P.yaw, 0, 'YXZ');   // (behind a card already where it will start)
  if (s.cruise) s.performanceKit = spec.kit;
  tgt = goalRoute = null; goal.userData.g = null;
  goal.visible = flag.visible = s.free && !s.cruise;
  if (goal.visible) newGoal();
  G.spawnTraffic(s.cruise ? opts.traffic : st2.where === 'lot' || st2.quiet ? 0 : opts?.chapter ? Math.min(SET.traffic,8+G.career.rounds[opts.chapter-1].chapter*3) : SET.traffic); G.spawnPeds(); G.spawnBikes(); G.env.resetHeadlights();
  $('report').hidden = true; $('lesson').hidden = true;
  // a lesson starts behind its card (goal, why, what is watched); the お手本 drives it once before the player does.
  // An exam has the same card: what it covers, how it goes, what stops it, the record so far
  if ((st2.kind === 'lesson' || st2.exam || st2.card) && !(opts && (opts.noIntro || opts.demo)) && !G.dev) { hold(); G.lessonIntro(s); return; }
  if (opts && opts.demo) G.demo.start(s);
  // (the first three drives on a phone name the pedals in words)
  if (G.mobile) { const n = G.store.get('pd.touchN', 0); $('touch').classList.toggle('named', n < 3); if (n < 3) G.store.set('pd.touchN', n + 1); }
  // (a drive about town begins by choosing where to)
  if (s.free && !s.cruise && !G.dev) { chooseDest(true); return true; }
  resume();
  return true;
}
// what a try leaves on screen or still to come goes with it: a replay, a question, a parking card and its buttons,
// a fade, words still to be said, pedals still held
function leaveTry() {
  G.drive.leave(mode());
  $('rDrive').hidden = true;
  $('crResult').hidden = true;
  if (G.replay && G.replay.on) G.replay.stop(true);
  if (G.quiz) G.quiz.close();
  G.LOT.leave(); fadeN++; $('fade').classList.remove('on'); arriveDrop();
  $('report').hidden = true; $('lesson').hidden = true; $('shopDlg').hidden = true; destDlg.hidden = true;
  const rp = $('rreplay'); rp.hidden = true; rp.onclick = null; $('rnext').onclick = $('rretry').onclick = null;
  G.sayClear(); letGo();
}
G.canStart = (st2, opts, cont) => {
  const dev = G.dev;
  if (!dev && !G.unlocked(st2)) { G.toast(st2.no || st2.no2 ? '前のレッスンを★2以上にすると開きます' : 'まだ開いていません', 'warn'); return false; }
  return G.shop.allow(st2, opts, cont);
};
// a stage waiting behind a card: drawn, standing still, its first words held back
function hold() { running = G.running = false; letGo(); G.sayPause(true); startEl.style.display = 'none'; $('hud').classList.add('on'); preview.stop(); }
G.ui = { begin, hold, resume, back, drawPlaces, menu: () => { leaveTry(); pause(); go.hidden = true; $('quit').hidden = true; $('homeBack').hidden = false; showHome(true); }, paused: b => { running = G.running = !b; if (b) { letGo(); startEl.style.display = 'none'; } } };
go.addEventListener('click', resume);
// phones: fullscreen in landscape where the browser allows it (Android); held upright, a short suggestion to turn it
// ---- offline play (PWA), where the game has its own address: not inside the Claude viewer (it allows no service
// workers) nor from a file. Phones then keep every file and can put the game on the home screen
const framed = (() => { try { return window.top !== window; } catch (e) { return true; } })();
const appMode = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
{
  const man = document.querySelector('link[rel=manifest]'); if (man && G.lang === 'ko') man.href = 'manifest.ko.json';
  let sw = null; try { sw = navigator.serviceWorker || null; } catch (e) { sw = null; }
  const devShot = G.dev && !location.hash.includes('sw=1');
  if (sw && /^https?:$/.test(location.protocol) && !framed && !devShot) {
    const had = !!sw.controller;
    const reg = () => sw.register('sw.js').catch(() => {});
    if (document.readyState === 'complete') reg(); else addEventListener('load', reg);
    // a new version took over while this one runs: it is used from the next start
    sw.addEventListener('controllerchange', () => { if (had) $('updNote').hidden = false; else keepFonts(); });
  }
  // The very first visit loads its fonts before the service worker takes over, so they would only be kept from the
  // next visit on. Once it has taken over, the faces in use are looked up in the font CSS (the browser lists no font
  // files) and asked for once more through it, from the browser's cache, so one visit is enough for offline play
  async function keepFonts() {
    try {
      const link = document.querySelector('link[href*="fonts.googleapis.com/css"]');
      if (!link) return;
      await document.fonts.ready;
      const css = await (await fetch(link.href, { mode: 'cors', credentials: 'omit' })).text();
      const range = s => String(s || '').toLowerCase().replace(/\s/g, '').split(',').map(r => r.replace('u+', '').split('-').map(h => parseInt(h, 16)).join('-')).join(',');
      const key = (fam, w, ur) => fam + '|' + w + '|' + range(ur);
      const files = new Map();
      for (const b of css.split('@font-face').slice(1)) {
        const g = re => (b.match(re) || [])[1];
        files.set(key(g(/font-family:\s*['"]?([^;'"]+)/), g(/font-weight:\s*(\d+)/), g(/unicode-range:\s*([^;]+)/)), g(/url\((https:[^)]+)\)/));
      }
      const want = new Set();
      for (const f of document.fonts) if (f.status === 'loaded') { const u = files.get(key(f.family.replace(/["']/g, ''), f.weight, f.unicodeRange)); if (u) want.add(u); }
      for (const u of want) fetch(u, { mode: 'cors', credentials: 'omit' }).catch(() => {});
    } catch (er) { /* then they are kept on the next visit */ }
  }
  // Android / Chrome offer the install; on an iPhone it is Share → Add to Home Screen
  const btn = $('installBtn'); let ask = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); if (window.PD_STORE) return; ask = e; btn.textContent = G.mobile ? L('홈 화면에 추가', 'ホーム画面に追加') : L('앱으로 설치', 'アプリとしてインストール'); btn.hidden = false; });
  btn.addEventListener('click', async () => { if (!ask) return; const a = ask; ask = null; btn.hidden = true; a.prompt(); try { await a.userChoice; } catch (er) { /* dismissed */ } });
  addEventListener('appinstalled', () => { btn.hidden = true; G.toast(L('설치했어요. 오프라인에서도 열 수 있어요', 'インストールしました。オフラインでも開けます'), 'ok'); });
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  $('installNote').hidden = !(ios && !appMode && !framed && location.protocol === 'https:' && !window.PD_STORE);
}
// the information for telling of a problem (このゲームについて): the version, the device, the stage and what happened
// just before (G.events); nothing of the records or of the player
$('supportCopy').onclick = () => {
  const s = mode(), ev = (G.events || []).slice(-25).map(e => `${e.t}s ${e.name}` + Object.entries(e).filter(([k]) => k !== 't' && k !== 'name').map(([k, v]) => ` ${k}=${typeof v === 'object' ? JSON.stringify(v) : v}`).join('')).join('\n');
  const text = [`版：${G.VERSION || '?'}`, `端末：${navigator.userAgent}`, `画面：${innerWidth}×${innerHeight}（×${devicePixelRatio}）・画質 ${SET.quality}`, `ステージ：${s ? s.st.id + '（' + s.st.name + '）' : 'なし'}`,
    `エラー：${((document.documentElement.dataset.err || '').trim() || 'なし').slice(0, 300)}`, '直前の流れ：', ev || 'なし'].join('\n');
  const done = () => G.toast('問い合わせ用の情報をコピーしました', 'ok');
  const fallback = () => { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); done(); } catch (e) { /* no clipboard at all */ } t.remove(); };
  try { navigator.clipboard.writeText(text).then(done, fallback); } catch (e) { fallback(); }
};
const fsBtn = $('fsBtn');
if (fsBtn && G.mobile && document.fullscreenEnabled && !appMode && !window.PD_STORE) {   // (an installed game opens full screen already)
  fsBtn.hidden = false; $('homeFs').hidden = false; $('homeFs').addEventListener('click', () => fsBtn.click());
  fsBtn.addEventListener('click', () => {
    const lock = () => { try { const o = screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => {}); } catch (e) { /* not allowed here */ } };
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(lock).catch(() => {});
  });
  document.addEventListener('fullscreenchange', () => { fsBtn.textContent = document.fullscreenElement ? L('전체 화면 끝내기', '全画面をやめる') : L('전체 화면으로', '全画面で遊ぶ'); });
}
const rot = document.createElement('dialog');
rot.id = 'landscapeOnly';
rot.innerHTML = '<div><i></i><strong></strong><small>FUCHU DRIVE　 /　 LANDSCAPE</small></div>';
rot.oncancel = e => e.preventDefault();
document.body.appendChild(rot);
const portrait = () => {
  if (innerHeight <= innerWidth || G.dev) { if (rot.open) rot.close(); return; }
  // (a phone or tablet is turned; a PC's window is made wider)
  rot.querySelector('strong').textContent = G.mobile ? '画面を横向きにしてください' : 'ウィンドウを横長にしてください';
  G.rally.pause();
  if (running) pause();
  if (!rot.open) rot.showModal();
};
addEventListener('resize', portrait);
addEventListener('pageshow',portrait);
portrait();
// leaving a stage from the menu: free and road practice end normally, a lesson is "practice over", an exam is stopped
// (what it adds up to, an arrival or a car parked or nothing yet, is worked out from the try itself: modes.js)
$('quit').addEventListener('click', () => { const m = mode(); if (!m || m.finalizedAt) return; startEl.style.display = 'none'; G.finishStage('quit'); });
$('helpBtn').addEventListener('click', pause);
$('redest').addEventListener('click', () => { startEl.style.display = 'none'; if (G.inSelf()) G.viaDlg(); else chooseDest(false); });
retryBtn.addEventListener('click', () => { G.input = matchMedia('(pointer: coarse)').matches ? 'touch' : G.input; const m = mode(); if (m && m.offerRetry && !G.inLotStage()) begin(m.st.id, Object.assign({}, m.opts, { noIntro: true })); else lotRetry(); });
const layoutClasses = () => { document.body.classList.toggle('hudMin', SET.hud === 'minimal'); document.body.classList.toggle('lefty', !!SET.lefty); document.body.classList.toggle('steerBtns', SET.steerUI === 'buttons'); };
layoutClasses();
G.buildSettings($('setform'), key => {
  if (key === 'hud' || key === 'lefty' || key === 'steerUI') layoutClasses();
  if (key === 'lang') { location.reload(); return; }
  if (key === 'quality') applyQuality(); else if (key === 'fov') resize();
  else if (key === 'brands') renderPicker(); else if (key === 'allOpen') G.renderStages(stageList, s => begin(s.id));
  else if (key === 'volume') { if (master) master.gain.value = SET.volume; syncMuteUI(); }
  else if (key === 'uiScale') applyUiScale();
});

// ---- car picker with a studio turntable showroom preview (starts at 3/4 front hero angle)
const preview = (() => {
  const pc = $('preview'), pr = new T.WebGLRenderer({ canvas: pc, antialias: true, alpha: true });
  pr.setPixelRatio(Math.min(devicePixelRatio, G.mobile ? 1.5 : 2)); pr.outputEncoding = T.sRGBEncoding; pr.toneMapping = T.ACESFilmicToneMapping; pr.toneMappingExposure = 0.68;
  pr.shadowMap.enabled = true; pr.shadowMap.type = G.mobile ? T.PCFShadowMap : T.PCFSoftShadowMap;
  const sc = new T.Scene();
  sc.add(new T.HemisphereLight(0xeef4ff, 0x191f2b, 0.55));
  const dl = new T.DirectionalLight(0xfff7ec, 1.85); dl.position.set(-4.5, 7.2, 5.5);
  dl.castShadow = true; dl.shadow.mapSize.set(G.mobile ? 512 : 1024, G.mobile ? 512 : 1024); dl.shadow.bias = -0.0005;
  Object.assign(dl.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -3.5, near: 1, far: 18 });
  sc.add(dl);
  const rim = new T.DirectionalLight(0xb8d8ff, 1.55); rim.position.set(5.2, 3.8, -5.2); sc.add(rim);
  // The road renderer's PMREM is a GPU render target in another context.
  // Bake a small studio once, on the first visible garage frame.
  function lightStudio() {
    const studio = new T.Scene(), bake = new T.PMREMGenerator(pr);
    studio.background = new T.Color(0x242d40).convertSRGBToLinear();
    function panel(x,y,z,w,h,intensity,tint=0xffffff) {
      const m = new T.Mesh(new T.PlaneGeometry(w,h), new T.MeshBasicMaterial({
        color: G.C(tint).multiplyScalar(intensity), side: T.DoubleSide
      }));
      m.position.set(x,y,z); m.lookAt(0,0,0); studio.add(m);
    }
    panel(0,5,0,7,1.2,1.6);
    panel(-2.8,3,-4,2.9,2.1,3,0xff663c);
    panel(3.2,2,0,7,.15,6,0xd2ecff);
    panel(-3,2.85,1,7,.1,4.8);
    panel(0,1.05,-5,7,.16,4);
    panel(-4,2,0,8,.55,2.4);
    panel(4,1,0,8,.42,3,0x9ebcff);
    panel(0,2,-5,8,.55,1.5,0xaedaff);
    panel(0,1,5,8,.36,3.2);
    panel(0,-3,0,12,12,.12,0x98aacc);
    sc.environment = bake.fromScene(studio, 0.025).texture;
    bake.dispose();
    studio.children.forEach(m => {m.geometry.dispose(); m.material.dispose()});
  }
  const padTex=G.tex(1024,1024,(g,w,h)=>{
    const gr=g.createRadialGradient(512,512,50,512,512,520);
    gr.addColorStop(0,'#4a515f');gr.addColorStop(.66,'#303948');gr.addColorStop(.98,'#101621');
    g.fillStyle=gr;g.fillRect(0,0,w,h);
    g.translate(512,512);
    for(let i=0;i<156;i++){
      g.rotate(Math.PI/78);g.fillStyle=i%13?'#b4cbe674':'#ff604f';g.fillRect(0,424,2,i%13?7:15);
    }
    for(const r of [416,446]){
      g.strokeStyle='#899cb1';g.lineWidth=1.1;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke();
    }
  },false);
  const floor=new T.Mesh(new T.CircleGeometry(3.65,96).rotateX(-PI/2),new T.MeshStandardMaterial({
    map:padTex,transparent:true,opacity:.77,metalness:.34,roughness:.44,envMapIntensity:.26
  }));
  floor.receiveShadow=true;floor.renderOrder=-1;sc.add(floor);
  const pcam = new T.PerspectiveCamera(29, 1.6, 0.1, 50);
  let mirrored=null,show = null, raf = 0, ang = -1.98, last = 0, drag;
  pc.addEventListener('pointerdown',e=>{ pc.setPointerCapture(e.pointerId); drag={id:e.pointerId,x:e.clientX,y:e.clientY}; spin=false; goal=null; });
  pc.addEventListener('pointermove',e=>{
    if (drag?.id!==e.pointerId) return;
    ang+=(e.clientX-drag.x)*.014; pitch=Math.min(1.6,Math.max(-.8,pitch+(e.clientY-drag.y)*.009));drag.x=e.clientX;drag.y=e.clientY;
  });
  pc.addEventListener('lostpointercapture',()=>{drag=null});
  // A single backlit wall replaces the individual strip and panel meshes.
  const wallTex=G.tex(2048,512,(g,w,h)=>{
    const halo=g.createRadialGradient(w*.5,h*.74,7,w*.5,h*.74,710);
    halo.addColorStop(0,'#707b8d');halo.addColorStop(.49,'#222d40');halo.addColorStop(1,'#060d16');
    g.fillStyle=halo;g.fillRect(0,0,w,h);
    for(let x=0;x<w;x+=80){
      g.fillStyle='#07122496';g.fillRect(x,0,3,h);
      g.fillStyle='#dceaff23';g.fillRect(x+3,0,1,h);
    }
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        const x=w/2+side*(332+i*39);
        g.save();g.translate(x,0);g.transform(1,0,-.32,1,0,0);
        g.shadowColor=side===1?'#ff402a':'#a2c7ff';g.shadowBlur=26;g.fillStyle=side===1?'#ff5c48':'#d2e7ff';
        g.fillRect(103,268,11,202);g.restore();
      }
    }
    g.fillStyle='#f4faffb0';g.textAlign='center';g.font='italic 900 29px Arial';g.fillText('F U C H U    /    D R I V E',1024,345);
    g.fillStyle='#0b101a';g.fillRect(0,h-19,w,19);
    g.shadowBlur=15;g.shadowColor='#a4c9ff';g.fillStyle='#e6f4ff';g.fillRect(0,h-22,w,3);
  },false);
  const wall=new T.Group(); sc.add(wall);wall.rotation.y=.5;
  const cove=new T.Mesh(new T.PlaneGeometry(28,7),new T.MeshBasicMaterial({map:wallTex,toneMapped:false}));
  cove.position.set(0,3.45,-5);wall.add(cove);
  const base=new T.Mesh(new T.RingGeometry(3.63,32,112).rotateX(-PI/2),new T.MeshStandardMaterial({color:G.C(0x131a25),roughness:.38,envMapIntensity:.21}));
  base.position.y=-.009;base.receiveShadow=true;sc.add(base);
  const fixed=matchMedia('(prefers-reduced-motion: reduce)');
  let goal=null, spin=!fixed.matches, pitch=0;
  function angle(which){
    spin=which==='auto';
    goal=({front:.5-PI,side:.5-PI/2,rear:.5,hero:-1.98})[which]??null;
    if(goal!=null && fixed.matches){ang=goal;goal=null;}
    if(which==='hero'){pitch=0;spin=!fixed.matches;}
  }
  const set = (id, color, rim) => {
    const first = !show || show.id !== id;
    if (show) sc.remove(show.g);
    if (mirrored)sc.remove(mirrored);
    show = G.buildCar(id, color, { noAdd: true, noGlow: true, showroom: true, rim }); sc.add(show.g);
    mirrored=show.g.clone();
    mirrored.scale.y=-1;mirrored.position.y=-.015;
    mirrored.traverse(m=>{
      if(!m.isMesh)return;
      m.castShadow=m.receiveShadow=false;
      if(m.material.transparent)m.visible=false;
    });
    sc.add(mirrored);
    if (first) {ang=-1.92; pitch=0; goal=null; spin=!fixed.matches;}
  };
  const frame = (now) => {
    raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    const w = pc.clientWidth, h = pc.clientHeight; if (!w || !h) return;
    if (!sc.environment) lightStudio();
    if (goal!=null) {
      const diff=Math.atan2(Math.sin(goal-ang), Math.cos(goal-ang));
      ang+=diff*(1-Math.exp(-dt*11));
      if(Math.abs(diff)<.001){ang=goal;goal=null;}
    } else if (!drag && spin) ang+=dt*.115;
    if (pcam.aspect !== w / h || pc.width !== Math.floor(w * pr.getPixelRatio())) { pr.setSize(w, h, false); pcam.aspect = w / h; pcam.updateProjectionMatrix(); }
    if (show) { mirrored.rotation.y=show.g.rotation.y = ang; const s = show.s, d = Math.max(2.28+s.L*.89, (s.L+.55)*2.05/pcam.aspect); pcam.position.set(Math.sin(0.5) * d, .90 + s.H * .36 + pitch, Math.cos(0.5) * d); pcam.lookAt(0, s.H * .53, 0); }
    pr.render(sc, pcam);
  };
  return { set, angle, start() { last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); }, stop() { cancelAnimationFrame(raf); raf = 0; } };
})();
G.career.showroom(preview, () => { preview.stop(); preview.set(carId, carColor); });
const picker = $('cars'), swatches = $('swatch');
// a new colour is repainted where you stand; a different model mid-stage restarts that stage when you
// carry on (picking the stage's own car again cancels that)
function choose(id, color) {
  if (chapterCar) return;
  const s = G.CARS[id], sameModel = P.id === id; carId = id; carColor = color != null && s.colors.includes(color) ? color : s.colors[0];
  G.store.set('pd.car', id); G.store.set('pd.color', carColor);
  G.setPlayerCar(id, carColor); G.env.resetHeadlights();
  const m = mode(), live = m && !m.over;
  if (live) { restartPending = id !== stageCar; if (!go.hidden) go.textContent = goText(); }
  else if (!sameModel) { if (m && m.st.where === 'course') G.spawnCourse(); else G.spawn(); }
  preview.set(id, carColor);
  for (const b of picker.children) b.setAttribute('aria-pressed', b.dataset.id === id);
  $('carname').textContent = `${G.carMaker(id)} ${G.carName(id)}`.trim(); $('cartype').textContent = s.type;
  $('carblurb').textContent = s.blurb;
  $('carspec').textContent = L(`길이 ${s.L.toFixed(2)}m · 폭 ${s.W.toFixed(2)}m · 높이 ${s.H.toFixed(2)}m · 최소회전반경 ${s.turn}m · ${Math.round(s.kw * 1.36)}마력 · ${s.kg}kg · 난이도 ${s.rank}`, `全長 ${s.L.toFixed(2)}m・全幅 ${s.W.toFixed(2)}m・全高 ${s.H.toFixed(2)}m・最小回転半径 ${s.turn}m・${Math.round(s.kw * 1.36)}馬力・${s.kg}kg・難しさ ${s.rank}`);
  swatches.innerHTML = '';
  for (const c of s.colors) { const b = document.createElement('button'); b.className = 'sw'; b.style.background = '#' + c.toString(16).padStart(6, '0'); b.setAttribute('aria-label', L('색상', '色')); b.setAttribute('aria-pressed', c === carColor); b.onclick = () => choose(id, c); swatches.appendChild(b); }
}
G.chooseCar = (id,color) => choose(id,color);
function renderPicker() {
  picker.innerHTML = '';
  for (const id of G.PLAYABLE) {
    const s = G.CARS[id], b = document.createElement('button'); b.className = 'pick'; b.dataset.id = id;
    const n = document.createElement('b'); n.textContent = G.carName(id); const d = document.createElement('span'); d.textContent = `${G.carMaker(id) ? G.carMaker(id) + ' · ' : ''}${s.type}`;
    b.append(n, d); b.onclick = () => choose(id); picker.appendChild(b);
  }
  choose(carId, carColor);
}
renderPicker();
G.renderStages(stageList, s => begin(s.id));
showPanel('stages');

// ---- one simulation step (also used by the headless test autopilot)
function step(dt) {
  G.time += dt;
  if (G.demo.on) G.demo.step(dt);   // お手本: the game holds the controls
  G.updateLamps(); G.updatePlayer(dt); G.trains.update(dt); G.updateTraffic(dt); G.updatePeds(dt); G.updateBikes(dt);
  rules(dt);
  if (mode()?.cruise) { G.drive.tick(mode(), dt); return; }
  G.examiner(dt); G.updateHazard(dt, r => (G.check && G.check('飛び出しへの対応', r === 'wait' || r === 'stop', { wait: '止まって待てた', stop: '止まれたが早く動いた', slow: '速度を落としただけ', bad: '止まれなかった' }[r] || ''), 0) || r === 'wait' ? good('hz', L('위험 예측 OK — 멈춰서 아이가 다 건널 때까지 기다렸어요', '危険予測OK — 止まって、子どもが渡り終えるまで待てました'))
    : r === 'stop' ? good('hz', L('잘 멈췄어요. 아이가 다 건널 때까지 기다리면 더 좋아요', 'よく止まれました。子どもが渡り終えるまで待つとさらに良いです'))
    : r === 'slow' ? warn('hzslow', L('속도는 줄였어요. 공 뒤에는 아이가 와요 — 멈춰서 기다려요', '速度は落とせました。ボールのあとには子どもが来ます — 止まって待ちましょう'))
    : soft('hazard', L('공이 굴러오면 아이가 따라 나와요. 미리 멈춰요', 'ボールが出てきたら子どもが続きます。手前で止まりましょう')));
  G.modeUpdate(dt); hint(); updateRoute(); G.zukan.update(dt);
}
G.step = step;
// a fade to black and back, the change made while it is dark. It belongs to the try it began in: if another stage, a
// result or the menu came in between, what it was to do is dropped (and no black screen is left behind)
let fadeN = 0;
G.fade = fn => {
  const f = $('fade'), s0 = mode(), n = ++fadeN; f.classList.add('on');
  setTimeout(() => {
    if (n !== fadeN) return;   // (a new stage has already cleared it)
    try { if (mode() === s0 && !(s0 && s0.finalizedAt)) fn(); } finally { setTimeout(() => { if (n === fadeN) f.classList.remove('on'); }, 150); }
  }, 420);
};
// ---- loop
let last = performance.now(), frame = 0, fpsT = 0, fpsN = 0;
const v = new T.Vector3(), q = new T.Quaternion();
let menuFrames = 0, dynT = 0, dynN = 0, capT = 0;
// the words and buttons larger (設定 → 表示): everything on the page but the 3D view
const applyUiScale = () => { const z = SET.uiScale && SET.uiScale !== '1' ? SET.uiScale : ''; for (const el of document.body.children) if (el.id !== 'gl' && !/^(SCRIPT|STYLE)$/.test(el.tagName)) el.style.zoom = z; };
applyUiScale();
function loop(now) {
  requestAnimationFrame(loop);
  // a frame-rate limit (設定 → グラフィック): frames come no closer than that; the time step stays real time
  const cap = +SET.fpsCap || 0; if (cap && now - capT < 1000 / cap - 1.5) return; capT = now;
  const real = Math.min(0.25, (now - last) / 1000), dt = Math.min(0.05, real); last = now;   // (a longer gap: the tab was away)
  fpsT += real; fpsN++; if (fpsT > 1) { G.fps = Math.round(fpsN / fpsT); fpsT = 0; fpsN = 0; }
  if(G.rally.active()){G.rally.frame(real);return;}
  G.pollPad(dt, togglePause);
  const prof = G.profile();
  if (running) {
    // the simulation runs in steps of at most 1/30 s, so a slow phone keeps real time (up to four steps a frame)
    if (G.replay.on) G.replay.tick(real);   // a replay moves the car itself; nothing else runs
    else { let left = G.hold ? 0 : Math.min(real, 4 / 30); while (left > 1e-4) { const h = Math.min(1 / 30, left); step(h); left -= h; } }   // (G.hold: dev screenshots freeze the moment)
    if (frame % 3 === 0) hud();
    // a lesson's or exam's destination (自主経路設定): the same green box and flag as free driving's
    const mg = G.modeGoal();
    if (mg && goal.userData.g !== mg) { goal.position.set(mg.x, 0.05, mg.z); goal.rotation.y = G.face(mg.dx, mg.dz); flag.position.set(mg.x, 4, mg.z); goal.visible = flag.visible = true; goal.userData.g = mg; }
    else if (!mg && goal.userData.g) { goal.userData.g = null; goal.visible = flag.visible = !!(mode() && mode().free); }
    flag.position.y = 4 + Math.sin(G.time * 3) * 0.4; flag.rotation.y += dt;
  }
  audio(dt);
  // the menu covers the whole screen: after a couple of frames behind it (shaders warmed up) the city is not drawn;
  // paused under a result card it is redrawn only now and then
  const menu = startEl.style.display !== 'none';
  if (menu ? ++menuFrames > 2 : !running && frame % 12) { frame++; return; }
  if (!menu) menuFrames = 0;
  G.car.updateMatrixWorld(true);
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  if (G.camOverride) G.camOverride(cam);
  else if (P.view === 0) { G.eye.getWorldPosition(v); G.eye.getWorldQuaternion(q); cam.position.copy(v); cam.quaternion.copy(q); }
  else if (P.view === 1 && mode()?.cruise) G.drive.follow(cam,mode(),dt);
  else if (P.view === 1) { cam.position.set(P.x - fx * (P.len + 5), 2.6 + G.carSpec.H, P.z - fz * (P.len + 5)); cam.lookAt(P.x + fx * 6, 1.2, P.z + fz * 6); }
  else { cam.position.set(P.x - fx * 3.5, 10.5, P.z - fz * 3.5); cam.lookAt(P.x + fx * 2.5, 0, P.z + fz * 2.5); }
  G.env.update(dt, cam);
  G.drawPeds(); G.drawBikes();
  G.sky.position.copy(cam.position);
  const focus = G.camOverride ? cam.position : P;
  { const sn = G.sun, px = Math.round(focus.x / 4) * 4, pz = Math.round(focus.z / 4) * 4, sd = G.env.sunDir || G.sunDir; sn.target.position.set(px, 0, pz); sn.position.set(px + sd.x * 300, sd.y * 300, pz + sd.z * 300); sn.target.updateMatrixWorld(); }
  if (frame % 2 === 0) G.lodUpdate(cam.position);
  if (frame % prof.sEvery === 0) renderer.shadowMap.needsUpdate = true;
  // (the mirrors one a frame in turn; the one on the side the car is turning or signalling to gets every other turn)
  if (P.view === 0 && running && G.mirrors.length && frame % prof.mEvery === 0) { const side = P.blink || (P.steer > 0.3 ? 1 : P.steer < -0.3 ? -1 : 0), pri = side && G.mirrors.find(m => m.side === -side), k = frame / prof.mEvery | 0, mi = pri && k % 2 ? pri : G.mirrors[k % G.mirrors.length]; renderer.setRenderTarget(mi.rt); renderer.render(G.scene, mi.cam); renderer.setRenderTarget(null); }
  // back monitor in R (not in the exams, where you look for yourself)
  const bc = G.backCam, mon = !!bc && P.view === 0 && P.gear === 'R' && SET.backcam && !(mode() && mode().exam) && !G.camOverride;
  G.guideUpdate(mon); drawNavi(dt, mon); if (mon && (!monWas || frame % 15 === 0)) placeMonitor(); monWas = mon;
  if (bc) { bc.screen.visible = bc.frame.visible = mon; if (mon && (prof.mEvery === 1 || frame % prof.mEvery === 1)) { renderer.setRenderTarget(bc.rt); renderer.render(G.scene, bc.cam); renderer.setRenderTarget(null); } }
  renderer.render(G.scene, cam);
  post.render(G.scene, cam);
  insets.render();
  frame++;
  // 'auto': every two seconds of driving, nudge the resolution toward the profile's frame rate
  if (running && prof.dyn && !G.noDyn && real < 0.2) {
    dynT += real; dynN++;
    if (dynT > 2) {
      const fps = dynN / dynT, pr = renderer.getPixelRatio(), max = Math.min(devicePixelRatio, prof.dpr[1]);
      const np = fps < prof.dyn * 0.9 ? Math.max(prof.dpr[0], pr - (fps < prof.dyn * 0.6 ? 0.25 : 0.1)) : fps > prof.dyn * 1.3 ? Math.min(max, pr + 0.1) : pr;
      if (Math.abs(np - pr) > 0.01) { renderer.setPixelRatio(np); resize(); }
      G.dynInfo = { fps: Math.round(fps), pr: +np.toFixed(2) }; dynT = 0; dynN = 0;
    }
  } else { dynT = 0; dynN = 0; }
}
// (the version this page is, from the offline file list: kept with each exam's record)
if (/^https?:$/.test(location.protocol)) fetch('sw.js', { cache: 'no-store' }).then(r => r.text()).then(t => { const v = t.match(/VERSION = '([^']+)'/); if (v) G.VERSION = v[1]; }).catch(() => {});
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (running) pause(); G.toast('画面の描画が止まりました。元に戻ると、自動でやり直します', 'warn'); });
cv.addEventListener('webglcontextrestored', () => { location.reload(); });   // (what is kept is kept at each result: nothing more is lost)
const boot = () => {
  if (G.dev) G.noDyn = true;   // headless checks: a fixed resolution
  applyQuality(); syncMuteUI(); G.lodUpdate(cam.position); G.bootT = performance.now();
  { const bf = $('bootFail'); if (bf) bf.hidden = true; }   // (a slow start that the check took for a failed one: it did start)
  go.disabled = false; go.textContent = L('이어서 운전하기', '続きから運転'); go.hidden = true; $('quit').hidden = true;
  G.drawPeds(); renderer.shadowMap.needsUpdate = true;
  for (const mi of G.mirrors) { renderer.setRenderTarget(mi.rt); renderer.render(G.scene, mi.cam); } renderer.setRenderTarget(null);
  requestAnimationFrame(loop);
  startEl.classList.remove('booting');
  showHome(true);
};
G.debug = { get score() { return mode() ? mode().score : 100; }, rules, st, newGoal, get route() { return activeRoute(); }, get tgt() { return tgt; }, cam, renderer, begin, insets };
boot();
// a record that could not be read at the start: say what happened to it, once
if (G.storeIssue === 'restored' || G.storeIssue === 'lost') setTimeout(() => G.toast(G.storeIssue === 'restored' ? '前回の記録の一部が読めなかったため、ひとつ前の保存から戻しました' : '前回の記録が読めませんでした。ここから新しく記録します', 'warn'), 1500);
// dev hook for headless checks: index.html#shot=driver|top|chase&stage=id&run=SECONDS&at=x,z,h&car=id&look=rad&time=night&weather=rain
// (&test=name runs tools/name.js instead of the autopilot)
if (G.dev) {
  const h = Object.fromEntries(location.hash.slice(1).split('&').map(kv => kv.split('=')));
  if (h.car && G.CARS[h.car]) choose(h.car);
  if (h.qual && G.PROFILES[h.qual]) { SET.quality = h.qual; applyQuality(); }
  begin(h.stage || 'r1', h.time || h.weather ? { time: h.time || 'day', weather: h.weather || 'clear' } : undefined);
  const after = () => {
    if (h.at) { const [x, z, hh] = h.at.split(',').map(Number); G.camOverride = c => { c.position.set(x, hh || 60, z + (hh || 60) * 0.35); c.lookAt(x, 0, z); }; }
    else if (h.follow === 'bike') G.camOverride = c => { const b = G.bikes.slice().sort((a, b2) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b2.x - P.x, b2.z - P.z))[0]; c.position.set(b.x + 3.2, 2.2, b.z + 3.2); c.lookAt(b.x, 0.9, b.z); };
    else if (h.shot === 'top') G.camOverride = c => { c.position.set(P.x, 55, P.z + 20); c.lookAt(P.x, 0, P.z); };
    else if (h.shot === 'chase') P.view = 1;
    else if (h.shot === 'high') P.view = 2;
    if (h.look) P.mlook = +h.look;
    document.body.classList.toggle('cockpit', P.view === 0 && !G.camOverride);
  };
  if (h.test && /^[a-z0-9_-]+$/.test(h.test)) { const s = document.createElement('script'); s.src = `tools/${h.test}.js`; s.onload = after; document.body.appendChild(s); }
  else if (h.run) { const s = document.createElement('script'); s.src = 'tools/autotest.js'; s.onload = () => { window.AT.start = () => {}; const res = window.AT.run(+h.run); res.stage = mode() && mode().st.id; res.log2 = mode() ? mode().log.map(l => l.t) : []; res.bikes = G.bikes.filter(b => Math.hypot(b.x - P.x, b.z - P.z) < 150).length; res.fps = G.fps; res.npc = G.npcs.length; document.title = JSON.stringify(res).slice(0, 1400); after(); }; document.body.appendChild(s); }
  else after();
}
}
