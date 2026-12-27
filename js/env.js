// Time of day and weather: day, dusk (sun setting behind Mt Fuji), night (headlights, street lamps,
// lit windows), and rain (overcast sky, wet roads, falling rain, wipers, less grip).
{
const T = THREE, X = G.T, R = G.rand, scene = G.scene;
// puddles: dark, mirror-like patches by the kerb of the small streets, every 40-60 m here and there; on a flat map
// the gutter is where water stands
let puddles = null;
function makePuddles() {
  const T = THREE, net = G.net, geos = [];
  if (!net) return null;
  for (const ln of net.lanes) {
    const e = ln.e; if (e.course || e.rank > 4 || ln.k !== ln.n - 1 || ln.len < 30) continue;
    for (let s = 12 + (ln.id * 7.31 % 1) * 30; s < ln.len - 10; s += 40 + ((ln.id * 3.7 + s) % 20)) {
      if (((ln.id * 12.9898 + s * 78.233) % 1 + 1) % 1 > 0.38) continue;
      const p = G.polyAt(ln.pts, ln.cum, s), [lx, lz] = G.leftOf(p.dx, p.dz), off = e.lw / 2 - 0.6;   // (the kerb lane's left edge is the street's)
      const w = 0.8 + ((s * 0.37) % 1) * 0.9, l = 1.6 + ((s * 0.61) % 1) * 2.4, g = new T.CircleGeometry(1, 18); g.scale(w / 2, l / 2, 1); g.rotateX(-Math.PI / 2); g.rotateY(G.face(p.dx, p.dz));
      g.translate(p.x + lx * off, 0.007, p.z + lz * off); geos.push(g.toNonIndexed());
    }
  }
  if (!geos.length) return null;
  const m = new T.Mesh(T.BufferGeometryUtils.mergeBufferGeometries(geos), new T.MeshStandardMaterial({ color: 0x2a3036, roughness: 0.04, metalness: 0.7, envMapIntensity: 2.2, transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
  m.renderOrder = 1; m.receiveShadow = true; G.scene.add(m);
  return m;
}
const env = G.env = { time: 'day', weather: 'clear', grip: 1, night: false };
// ---- painted skies (dusk, night, rain) with realistic cloud bands (matching RGB at alpha=0 so no dark fringe rings)
const toAlpha0 = rgba => rgba.replace(/rgba\(([^,]+,[^,]+,[^,]+),[^)]+\)/, 'rgba($1,0)');
const paintSky = (o) => G.tex(2048, 1024, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); for (const [t, c] of o.grad) gr.addColorStop(t, c); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  if (o.stars) for (let k = 0; k < 1100; k++) { const y = R() * h * 0.45, a = 0.25 + R() * 0.75; g.fillStyle = `rgba(245,248,255,${a * (1 - y / (h * 0.48))})`; const sz = R() < 0.08 ? 2 : 1; g.fillRect(R() * w, y, sz, sz); }
  if (o.sun) {
    const s = o.sun.dir, sx = ((Math.atan2(s.z, -s.x) / (2 * Math.PI)) % 1 + 1) % 1 * w, sy = Math.acos(s.y) / Math.PI * h, cEnd = toAlpha0(o.sun.c2);
    for (const ox of [-w, 0, w]) { const sg = g.createRadialGradient(sx + ox, sy, 0, sx + ox, sy, o.sun.r); sg.addColorStop(0, o.sun.c0); sg.addColorStop(0.08, o.sun.c1); sg.addColorStop(0.35, o.sun.c2); sg.addColorStop(1, cEnd); g.fillStyle = sg; g.fillRect(sx + ox - o.sun.r, sy - o.sun.r, 2 * o.sun.r, 2 * o.sun.r); }
  }
  const cZero = o.cloudB ? toAlpha0(o.cloudB) : 'rgba(150,156,160,0)';
  for (let k = 0; k < (o.clouds || 0); k++) {
    const cy = h * (o.cloudY0 + R() * o.cloudY1), cx = R() * w, cw = 90 + R() * 240 * (0.4 + cy / h), ch = cw * (0.12 + R() * 0.09);
    for (const ox of [-w, 0, w]) for (let j = 0; j < 14; j++) {
      const px = cx + ox + (R() - 0.5) * cw, py = cy - R() * ch, rx = cw * (0.16 + R() * 0.22), ry = rx * (0.34 + R() * 0.18);
      g.save(); g.translate(px, py); g.scale(1, ry / rx);
      const pg = g.createRadialGradient(0, -rx * 0.28, 0, 0, 0, rx); pg.addColorStop(0, o.cloudA); pg.addColorStop(0.58, o.cloudB); pg.addColorStop(1, cZero);
      g.fillStyle = pg; g.fillRect(-rx, -rx, 2 * rx, 2 * rx); g.restore();
    }
  }
  if (o.glow) { const gg = g.createLinearGradient(0, h * 0.38, 0, h * 0.52); gg.addColorStop(0, toAlpha0(o.glow)); gg.addColorStop(1, o.glow); g.fillStyle = gg; g.fillRect(0, h * 0.38, w, h * 0.14); }
}, false);
const duskDir = new T.Vector3(-0.86, 0.16, 0.48).normalize(), moonDir = new T.Vector3(0.35, 0.62, -0.7).normalize();
// photo skies for dusk, rain and night (textures/sky_*.jpg), drawn over the painted ones once they arrive: into the
// upper half of the dome like the day sky, with the picture's two ends cross-faded so the 360° join does not show.
// The dusk photo has its glow in the middle (tools/textures.py) and is turned so the glow sits where the sun sets;
// the moon is drawn again over the night photo
const skyAt = d => ((Math.atan2(d.z, -d.x) / (2 * Math.PI)) % 1 + 1) % 1;
const photoSky = (tex, file, o = {}) => {
  if (location.protocol === 'file:') return tex;
  const im = new Image();
  im.onload = () => {
    const c = tex.image, w = c.width, h = c.height, g = c.getContext('2d'), hh = Math.round(h * 0.512);
    const sw = im.naturalWidth, sh = im.naturalHeight, bw = Math.max(32, Math.round(sw * 0.1));
    const sc = document.createElement('canvas'); sc.width = sw; sc.height = sh; const sg = sc.getContext('2d'); sg.drawImage(im, 0, 0);
    const Lt = sg.getImageData(0, 0, bw, sh), Rt = sg.getImageData(sw - bw, 0, bw, sh);
    for (let x = 0; x < bw; x++) {
      const wl = 0.5 + 0.5 * x / bw, wr = 1 - wl;
      for (let y = 0; y < sh; y++) { const i = (y * bw + x) * 4, j = (y * bw + (bw - 1 - x)) * 4; for (let k = 0; k < 3; k++) { const l0 = Lt.data[i + k], r0 = Rt.data[j + k]; Lt.data[i + k] = l0 * wl + r0 * wr; Rt.data[j + k] = r0 * wl + l0 * wr; } }
    }
    sg.putImageData(Lt, 0, 0); sg.putImageData(Rt, sw - bw, 0);
    // the photo's colours at its top and bottom carry on over the zenith and below the horizon
    const avg = y0 => { const d = sg.getImageData(0, y0, sw, 2).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; } const n = d.length / 4; return [r / n | 0, gg / n | 0, b / n | 0]; };
    const top = avg(0), bot = avg(sh - 2), lo = bot.map(v => v * 0.55 | 0), css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, css(top)); bg.addColorStop(0.512, css(bot)); bg.addColorStop(0.56, css(lo)); bg.addColorStop(1, css(lo.map(v => v * 0.8 | 0)));
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const dx = o.sun ? (skyAt(o.sun) - 0.5) * w : 0;
    for (const ox of [-w, 0, w]) g.drawImage(sc, dx + ox, 0, w, hh);
    const zg = g.createLinearGradient(0, 0, 0, h * 0.08); zg.addColorStop(0, css(top, 0.95)); zg.addColorStop(1, css(top, 0)); g.fillStyle = zg; g.fillRect(0, 0, w, h * 0.08);
    if (o.moon) {
      const mx = skyAt(o.moon) * w, my = Math.acos(o.moon.y) / Math.PI * h;
      for (const ox of [-w, 0, w]) { const mg = g.createRadialGradient(mx + ox, my, 0, mx + ox, my, 60); mg.addColorStop(0, 'rgba(244,246,255,1)'); mg.addColorStop(0.1, 'rgba(232,236,255,.9)'); mg.addColorStop(0.35, 'rgba(150,165,215,.18)'); mg.addColorStop(1, 'rgba(120,140,200,0)'); g.fillStyle = mg; g.fillRect(mx + ox - 60, my - 60, 120, 120); }
    }
    tex.needsUpdate = true;
    if (G.sky.material.map === tex) { G.sky.material.needsUpdate = true; env.makeEnv && env.makeEnv(tex); }
  };
  im.src = (G.texBase || '') + 'textures/' + file;
  return tex;
};
const SKY = {};
const sky = (key) => SKY[key] || (SKY[key] = key === 'day' ? X.sky
  : key === 'dusk' ? photoSky(paintSky({ grad: [[0, '#28345e'], [0.25, '#5b5a8a'], [0.4, '#d9837a'], [0.48, '#ffb46a'], [0.51, '#ffd59a'], [0.54, '#8a7a70'], [1, '#4a4540']], sun: { dir: duskDir, r: 300, c0: 'rgba(255,236,190,1)', c1: 'rgba(255,190,120,.95)', c2: 'rgba(255,140,90,.35)' }, clouds: 26, cloudY0: 0.3, cloudY1: 0.16, cloudA: 'rgba(255,190,160,.75)', cloudB: 'rgba(175,125,145,.38)' }), 'sky_dusk.jpg', { sun: duskDir })
  : key === 'night' ? photoSky(paintSky({ grad: [[0, '#02040b'], [0.35, '#071026'], [0.47, '#16213f'], [0.5, '#3a3346'], [0.53, '#14141a'], [1, '#08080a']], stars: true, sun: { dir: moonDir, r: 70, c0: 'rgba(240,244,255,1)', c1: 'rgba(220,228,255,.9)', c2: 'rgba(120,140,200,.15)' }, glow: 'rgba(255,170,90,.22)' }), 'sky_night.jpg', { moon: moonDir })
  : key === 'rain' ? photoSky(paintSky({ grad: [[0, '#6e7780'], [0.38, '#8d969e'], [0.5, '#adb5ba'], [0.53, '#8c9092'], [1, '#6a6d6e']], clouds: 45, cloudY0: 0.06, cloudY1: 0.4, cloudA: 'rgba(124,131,138,.55)', cloudB: 'rgba(148,155,161,.28)' }), 'sky_overcast.jpg')
  : paintSky({ grad: [[0, '#020308'], [0.4, '#0a0f1a'], [0.5, '#2a2a30'], [0.53, '#121214'], [1, '#060607']], clouds: 40, cloudY0: 0.06, cloudY1: 0.4, cloudA: 'rgba(38,41,48,.65)', cloudB: 'rgba(28,31,36,.35)', glow: 'rgba(255,150,80,.25)' }));

// ---- night: headlights, glows on other cars, street lamps with pools of light, lit windows
const glowFront = new T.SpriteMaterial({ map: X.glow, color: G.C(0xfff2d8), blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
const glowRear = new T.SpriteMaterial({ map: X.glow, color: G.C(0xff2a18), blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
const orig = G.buildCar;
G.buildCar = (id, color, opt = {}) => {
  const m = orig(id, color, opt), s = G.CARS[id];
  if (!opt.noGlow) {
    const h = m.lamps?.front || s.head[0], rear=m.lamps?.rear, fz = -s.L / 2 - 0.12, rz = s.L / 2 + 0.1;
    for (const sd of [-1, 1]) {
      const f = new T.Sprite(glowFront); f.position.set(sd * (h.x || 0.55), h.y, fz); f.scale.set(1.3, 1.3, 1); m.g.add(f);
      const r = new T.Sprite(glowRear); r.position.set(sd * (rear?.x ?? Math.min(0.7, s.W / 2 - 0.15)), rear?.y ?? s.tail[0]?.y ?? 0.9, rz); r.scale.set(0.7, 0.7, 1); m.g.add(r);
    }
  }
  return m;
};
const lamps = (G.poleSpots || []).filter((p, i) => i % 2 === 0);
const lampHead = new T.InstancedMesh(new T.BoxGeometry(0.5, 0.12, 0.25), new T.MeshBasicMaterial({ color: G.C(0x8d8f90) }), Math.max(1, lamps.length));
{
  const m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), v = new T.Vector3(), sc = new T.Vector3(1, 1, 1);
  lamps.forEach((p, k) => { m4.compose(v.set(p.x + p.rx * 0.9, 7.2, p.z + p.rz * 0.9), q.setFromAxisAngle(up, Math.atan2(p.rx, p.rz)), sc); lampHead.setMatrixAt(k, m4); });
  lampHead.count = lamps.length; scene.add(lampHead);
}
const pools = (() => {
  const pos = [], uv = [];
  // street lamps, and the crosswalks (横断歩道照明): someone crossing stands out dark against the lit road
  for (const [cx, cz, r] of lamps.map(p => [p.x + p.rx * 2.6, p.z + p.rz * 2.6, 6.5]).concat((G.xwalkSpots || []).map(c => [c[0], c[1], 5]))) {
    const q = [[cx - r, cz - r, 0, 0], [cx + r, cz - r, 1, 0], [cx + r, cz + r, 1, 1], [cx - r, cz + r, 0, 1]];
    for (const k of [0, 2, 1, 0, 3, 2]) { pos.push(q[k][0], 0.03, q[k][1]); uv.push(q[k][2], q[k][3]); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: X.glow, color: G.C(0xffcf8a), blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4 }));
  m.renderOrder = 3; m.frustumCulled = false; scene.add(m); return m;
})();
// window masks matching where the photo textures have glass (house window, apartment balcony, 4-bay office & 4-bay shop)
const mask = (rects) => {
  const t = G.tex(256, 256, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
    for (const [x0, y0, x1, y1, a, col] of rects) {
      const gr = g.createLinearGradient(0, y0 * 256, 0, y1 * 256);
      const c = col || '255,214,152';
      gr.addColorStop(0, `rgba(${c},${a * 0.75})`); gr.addColorStop(0.5, `rgba(${c},${a})`); gr.addColorStop(1, `rgba(${c},${a * 0.85})`);
      g.fillStyle = gr; g.fillRect(x0 * 256, y0 * 256, (x1 - x0) * 256, (y1 - y0) * 256);
    }
  });
  t.encoding = T.sRGBEncoding; return t;
};
const WIN = {
  house:mask([[.271,.293,.487,.655,.95],[.508,.293,.727,.655,.81]]),
  house2:mask([[.267,.31,.488,.645,.88],[.506,.31,.733,.645,.96]]),
  apt:mask([[.265,.164,.489,.912,.82],[.509,.164,.735,.912,.95],[.096,.168,.13,.25,.63]]),
  office:mask(Array.from({length:5},(_,j)=>[j*.2+.006,.267,(j+1)*.2-.006,.664,.76,'214,234,255'])),
  office2:mask([[0,.33,1,.57,.75,'235,242,255']]),
  porch:mask([[.329,.114,.39,.926,.85],[.217,.256,.265,.335,.9],[.492,.063,.534,.115,1]]),
  shop:mask([[.025,.23,.972,.941,1,'255,245,223'],[0,.03,1,.17,.68,'214,248,250']]),
  shop2:mask([[.056,.21,.221,.857,.94],[.271,.189,.961,.743,1],[.256,.34,.966,.413,.6]])
};
// Keep the photographed interiors and mullions readable even with the lights on.
for(const k of ['shop','shop2','porch']){
  G.mats[k].onBeforeCompile=sh=>{
    sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance *= .055+diffuseColor.rgb*1.22;`);
  };
}
// homes and offices at night: not every window lit alike. Each window tile of a wall (its texture repeat, a storey
// high) is lit or not, and brighter or dimmer (a curtain drawn, nobody home), steadily from where it is; shops stay lit
for (const k of ['house', 'apt', 'office', 'house2', 'office2']) {
  const m = G.mats[k]; if (!m) continue;
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  #ifdef USE_EMISSIVEMAP
  // Reuse the illuminated windows' mask to shade the actual panes by day.
  { vec3 wallRay = inverseTransformDirection(normalize(vViewPosition), viewMatrix);
    vec3 wallEye = cameraPosition-wallRay*length(vViewPosition);
    vec3 wallN = inverseTransformDirection(normal,viewMatrix);
    float block=floor(abs(dot(wallEye.xz,wallN.xz))*.48);
    float h = fract(sin(dot(floor(vUv)+block, vec2(12.9898, 78.233))) * 43758.5453);
    float pane = smoothstep(.03, .48, emissiveColor.r);
    vec3 dir = wallRay;
    float skyline = smoothstep(-.085,.04,-dir.y+.047*sin(dir.x*17.+dir.z*29.));
    vec3 reflection = mix(vec3(.029,.054,.095),vec3(.21,.32,.45),skyline);
    float grazing=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
    vec3 curtain=diffuseColor.rgb;
    diffuseColor.rgb = mix(curtain, .68*curtain+reflection*(.13+.12*h+grazing*.8),pane);
    roughnessFactor = mix(roughnessFactor, .17, pane);
    totalEmissiveRadiance *= step(0.3, h) * (0.43 + 0.71 * fract(h * 13.7)) * (.4+curtain*1.85); }
  #endif`); };
}
// Four additional homes and four apartment / shop modules. Mirrored repeats
// preserve derivatives at bay seams. Keep the glazing mask tied to the tile.
for(const key of ['house','house2','apt','shop','shop2']){
  const mat=G.mats[key],original=mat.onBeforeCompile;
  const residential=key.startsWith('house'),retail=key.startsWith('shop');
  mat.customProgramCacheKey=()=> 'frontage-'+(residential?'home':retail?'retail':'flat');
  mat.onBeforeCompile=function(sh,renderer){
    original.call(this,sh,renderer);
    sh.uniforms.uBays={value:residential?X.district:X.arcade};
    const mask=residential?'vec4(.209,.273,.791,.748)':retail?'vec4(.053,.087,.947,.805)':'vec4(.242,.088,.758,.796)';
    sh.fragmentShader='uniform sampler2D uBays;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
      float panel=floor((vUv.x+.001)/128.);
      vec2 cell=1.-abs(fract(vUv*.5)*2.-1.);
      vec2 tile=vec2(mod(panel-1.,2.),1.-step(2.5,panel));
      vec2 sampleUV=(tile+mix(vec2(.009),vec2(.991),cell))*.5;
      vec4 wallColor;
      if(panel>.5)wallColor=texture2D(uBays,sampleUV);
      else wallColor=texture2D(map,vUv);
      diffuseColor*=mapTexelToLinear(wallColor);
    `).replace('#include <emissivemap_fragment>',`
      #ifdef USE_EMISSIVEMAP
      vec4 emissiveColor=texture2D(emissiveMap,vUv);
      emissiveColor.rgb=emissiveMapTexelToLinear(emissiveColor).rgb;
      if(panel>.5){
        vec4 limits=${mask};
        vec2 edge=min(cell-limits.xy,limits.zw-cell);
        float lit=smoothstep(0.,.024,min(edge.x,edge.y));
        float split=smoothstep(.006,.019,abs(.5-cell.x));
        emissiveColor.rgb=vec3(1.,.754,.486)*lit*(.18+.82*split);
        roughnessFactor=mix(.84,.24,lit);
      }
      totalEmissiveRadiance*=emissiveColor.rgb;
      #endif
    `);
  };
}
// player's headlights: one pair per car. They are rebuilt only for a new car (a stage start used to add a pair
// each time, so lamps piled up, burnt people out to white at night and stayed lit, unseen but drawn, by day).
// Low beams light the road far more than anything upright, and a spotlight cannot cut off above the horizon,
// so the lamps are kept moderate and the pool of light on the road ahead is a soft glow laid on it
const HEAD = 0.95;   // lamp strength (ACES tone mapping in three r128 scales by exposure / 0.6, so upright things facing the lamps saturate quickly)
let heads = null, pool = null, headCar = null;
const poolTex = G.tex(256, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  // twin low-beam cones fanning forward from the two headlamps, fading smoothly to zero at all four borders (no hard line at the bumper)
  for (const cx of [w * 0.39, w * 0.61]) {
    g.save(); g.translate(cx, h * 0.94); g.scale(0.54, 1.0);
    const rg = g.createRadialGradient(0, -h * 0.1, 4, 0, -h * 0.42, h * 0.56);
    rg.addColorStop(0, 'rgba(255,255,255,0.4)'); rg.addColorStop(0.42, 'rgba(255,255,255,0.37)'); rg.addColorStop(1, 'rgba(255,255,255,0)');   // flat in the middle: no white hot spot ahead
    g.fillStyle = rg; g.fillRect(-w, -h, w * 2, h * 1.2); g.restore();
  }
  const maskV = g.createLinearGradient(0, h, 0, 0);
  maskV.addColorStop(0, 'rgba(0,0,0,1)'); maskV.addColorStop(0.13, 'rgba(0,0,0,0)'); maskV.addColorStop(0.84, 'rgba(0,0,0,0)'); maskV.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = maskV; g.fillRect(0, 0, w, h);
  const side = g.createLinearGradient(0, 0, w, 0); side.addColorStop(0, 'rgba(0,0,0,1)'); side.addColorStop(0.22, 'rgba(0,0,0,0)'); side.addColorStop(0.78, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = side; g.fillRect(0, 0, w, h);
}, false);
const poolMat = new T.MeshBasicMaterial({ map: poolTex, color: G.C(0xffe9c4), transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
// One decal shared between cars. Split it into two streaks at the actual lamp spacing.
const wake = new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({
  map:G.tex(128,128,(g,w,h)=>{
    const pix=g.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const t=y/h, dx=(Math.abs(x/w-.5)-.259)/(.046+t*.075);
      const a=Math.exp(-dx*dx)*Math.pow(1-t,1.55)*Math.min(1,t*15);
      const grain=.61+.26*Math.sin(y*1.65+x*.14)+.12*Math.cos(x*.31-y*2.57);
      pix.data.set([255,52,32,255*a*grain],4*(x+y*w));
    }
    g.putImageData(pix,0,0);
  },false),transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending
}));
wake.visible=false;wake.renderOrder=4;
function headlights(on) {
  wake.visible=on && env.weather==='rain' && !!G.car;
  if(wake.visible){
    const {s,lamps}=G.carModel;
    wake.scale.set((lamps?.rear?.x||s.W*.34)/.259,1,3.4);
    wake.position.set(0,.034,s.L*.5+1.52);
    if(wake.parent!==G.car)G.car.add(wake);
  }else wake.parent?.remove(wake);
  if (heads && headCar !== G.car) {
    for (const l of heads) { l.parent && l.parent.remove(l); l.target.parent && l.target.parent.remove(l.target); if (l.dispose) l.dispose(); }
    if (pool) { pool.parent && pool.parent.remove(pool); pool.geometry.dispose(); }
    heads = pool = null;
  }
  if (!heads && on && G.car) {
    heads = []; headCar = G.car;
    const s = G.carModel.s;
    for (const sd of [-1, 1]) {
      const l = new T.SpotLight(G.C(0xfff1d6), 0, 70, 0.6, 0.8, 1.2);
      const lamp = G.carModel.lamps?.front || s.head[0];
      l.position.set(sd * lamp.x, lamp.y, -s.L / 2 - 0.045);
      l.target.position.set(sd * 0.4, 0, -s.L / 2 - 22);
      G.car.add(l); G.car.add(l.target); heads.push(l);
    }
    pool = new T.Mesh(new T.PlaneGeometry(8, 30).rotateX(-Math.PI / 2), poolMat);
    pool.position.set(0, 0.03, -s.L / 2 - 15.5); pool.renderOrder = 4; G.car.add(pool);
  }
  // switched off they are hidden too: a hidden light is left out of the shaders, a dark one is not
  if (heads) for (const l of heads) { l.intensity = on ? HEAD : 0; l.visible = on; }
  if (pool) pool.visible = on;
}
env.resetHeadlights = () => headlights(env.night || env.weather === 'rain');

// ---- rain
const RAIN = 2600, rainG = new T.BufferGeometry(), rp = new Float32Array(RAIN * 6);
for (let i = 0; i < RAIN; i++) { const x = (R() - 0.5) * 60, y = R() * 26, z = (R() - 0.5) * 60; rp.set([x, y, z, x + 0.06, y - 0.55, z + 0.03], i * 6); }
rainG.setAttribute('position', new T.BufferAttribute(rp, 3));
const rain = new T.LineSegments(rainG, new T.LineBasicMaterial({ color: G.C(0xc8d2dc), transparent: true, opacity: 0.38, depthWrite: false }));
rain.frustumCulled = false; rain.visible = false; scene.add(rain);
const rainOff = new Float32Array(RAIN); for (let i = 0; i < RAIN; i++) rainOff[i] = R() * 26;

env.set = (time, weather) => {
  env.time = time; env.weather = weather; env.night = time === 'night';
  const wet = weather === 'rain', key = wet ? (env.night ? 'nightrain' : 'rain') : time;
  const P = {
    day: { sun: 2.16, sunC: 0xffe7c6, dir: G.sunDir, hemi: 0.77, hs: 0xaaccff, hg: 0x77675e, fog: 0xc0d5ef, near: 60, far: 830, exp: .9 },
    dusk: { sun: 1.96, sunC: 0xffae6d, dir: duskDir, hemi: 0.58, hs: 0xc5caff, hg: 0x705c72, fog: 0xe0aa94, near: 180, far: 1100, exp: 1.05 },
    night: { sun: 0.23, sunC: 0xaabdf4, dir: moonDir, hemi: 0.40, hs: 0x829bd1, hg: 0x514c59, fog: 0x192537, near: 40, far: 560, exp: 1.25 },
    rain: { sun: 0.75, sunC: 0xdde4ea, dir: G.sunDir, hemi: 0.95, hs: 0xc8d0d6, hg: 0x5c5c58, fog: 0x9aa3a8, near: 30, far: 520, exp: 1.05 },
    nightrain: { sun: 0.095, sunC: 0x97aeda, dir: moonDir, hemi: 0.54, hs: 0x80aeef, hg: 0x525170, fog: 0x233853, near: 25, far: 380, exp: 1.3 }
  }[key];
  const prof = G.profile();
  (G.glassLight ||= {value:1}).value=env.night ? .09 : wet ? .44 : time==='dusk' ? .58 : 1;
  G.sun.intensity = P.sun; G.sun.color.copy(G.C(P.sunC)); G.sun.castShadow = (key === 'day' || key === 'dusk') && prof.shadow > 0;
  env.sunDir = P.dir;
  G.hemi.intensity = P.hemi; G.hemi.color.copy(G.C(P.hs)); G.hemi.groundColor.copy(G.C(P.hg));
  // the profile's view distance caps the fog (things beyond it are not drawn)
  scene.fog.color.copy(G.C(P.fog)); scene.fog.far = Math.min(P.far, prof.view); scene.fog.near = Math.min(P.near, scene.fog.far * 0.35); scene.background = G.C(P.fog);
  G.sky.material.map = sky(key); G.sky.material.needsUpdate = true;
  if (env.renderer) { env.renderer.toneMappingExposure = P.exp; env.makeEnv && env.makeEnv(sky(key)); }
  // lights after dark
  const dark = env.night;
  glowFront.opacity = dark ? 0.85 : 0; glowRear.opacity = dark ? 0.6 : 0;
  glowFront.visible = glowRear.visible = dark;   // by day the ~170 lamp sprites are skipped, not drawn see-through
  pools.material.opacity = dark ? (wet ? 0.5 : 0.36) : 0; pools.visible = dark;
  lampHead.material.color.copy(G.C(dark ? 0xfff0c8 : 0x8d8f90)); lampHead.material.toneMapped = !dark;
  const M = G.carMat; M.head.emissive.copy(G.C(dark ? 0xfff6e0 : 0x899aae)); M.head.emissiveIntensity = dark ? 1.6 : 1; M.tailOff.emissive.copy(G.C(dark ? 0x5a0a06 : 0x000000));
  for (const k of ['house', 'apt', 'office', 'shop', 'house2', 'office2', 'shop2','porch']) { const m = G.mats[k]; if (!m) continue; m.emissiveMap = WIN[k]; m.emissive.copy(G.C(dark ? 0xffffff : 0x000000)); m.emissiveIntensity = dark ? (k.startsWith('shop') ? 0.9 : 0.55) : 0; m.needsUpdate = true; }
  headlights(dark || wet);
  // wet asphalt & sidewalks shine with patchy puddle variation; grip drops (and puddles lie along the kerbs, where
  // the water runs to on a flat street: built the first time it rains)
  const road = G.mats.road; if (G.roadWet) G.roadWet.value = wet ? 1 : 0; road.roughness = wet ? 0.36 : 0.9; road.metalness = wet ? 0.08 : 0; road.envMapIntensity = wet ? (env.night ? 2.5 : 1.46) : 0.65; road.color.copy(G.C(wet ? 0xb1bec8 : 0xdfe4eb));
  if (G.mats.walk) { G.mats.walk.roughness = wet ? 0.32 : 0.88; G.mats.walk.envMapIntensity = wet ? 1.25 : 0.75; }
  rain.visible = wet; env.grip = wet ? 0.72 : 1;
  if (wet && !puddles) puddles = makePuddles(); if (puddles) puddles.visible = wet;
  // distant hills, skyline and Mt Fuji fade naturally into the evening, the night and the rain mist
  const tint = { day: [1, 1, 1, 0], dusk: [0.62, 0.5, 0.6, 0], night: [0.07, 0.08, 0.12, 0], rain: [0.82, 0.85, 0.88, 0.74], nightrain: [0.05, 0.05, 0.07, 0.35] }[key];
  for (const m of G.far || []) { const b = m.userData.base; m.material.color.setRGB(b.r * tint[0], b.g * tint[1], b.b * tint[2]).lerp(scene.fog.color, tint[3]); }
};
let wipeT = 0;
env.update = (dt, cam) => {
  if(wake.visible)wake.material.opacity=(env.night?.78:.24)*(G.carModel.stop?.material===G.carMat.tailOn?1.65:1);
  if (env.weather === 'rain') {
    rain.position.set(Math.round(cam.position.x), 0, Math.round(cam.position.z));
    const a = rainG.attributes.position.array, fall = 14 * dt;
    for (let i = 0; i < RAIN; i++) { let y = a[i * 6 + 1] - fall; if (y < 0) y += 26; a[i * 6 + 1] = y; a[i * 6 + 4] = y - 0.55; }
    rainG.attributes.position.needsUpdate = true;
    wipeT += dt;
  }
  if (G.wipers) { const on = env.weather === 'rain', ph = on ? (Math.sin(wipeT * 2.6) + 1) / 2 : 0; for (const w of G.wipers) w.rotation.z = w.userData.dir * ph * 1.55; }
  if (env.sunDir && G.sun) { const p = G.sun.target.position; G.sun.position.set(p.x + env.sunDir.x * 300, env.sunDir.y * 300, p.z + env.sunDir.z * 300); }
};
}
