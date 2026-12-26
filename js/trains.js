// Trains on the real line (four-car electric units shuttling through the map, stopping at the station)
// and level crossings (踏切) with flashing lamps, bells and barrier arms that close before each train.
{
const T = THREE, R = G.rand, net = G.net, PI = Math.PI, hyp = Math.hypot, X = G.T;
const lines = (G.rail || []).filter(l => l.main).sort((a, b) => b.len - a.len);
const line = lines[0];
const api = G.trains = { list: [], blockers: [], gates: [], closedAt: () => false, ringing: () => 0 };
if (!line) { api.update = () => {}; }
else {
  // ---- stainless commuter train car body: reflective glass windows, Seibu-inspired livery stripe, roof AC pods & bogies
  const side = G.tex(1024, 192, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#eef0f2'); bg.addColorStop(0.55, '#dfe3e8'); bg.addColorStop(1, '#c8ced5');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0e7ac4'; g.fillRect(0, 122, w, 14); g.fillStyle = '#6ec228'; g.fillRect(0, 136, w, 7);
    const win = (x, ww) => {
      g.fillStyle = '#2d3339'; g.fillRect(x - 3, 34, ww + 6, 70);
      const gr = g.createLinearGradient(0, 36, 0, 102); gr.addColorStop(0, '#18242e'); gr.addColorStop(0.45, '#59758a'); gr.addColorStop(1, '#1e2830');
      g.fillStyle = gr; g.fillRect(x, 37, ww, 64);
    };
    for (const dx of [150, 400, 650, 900]) {
      g.fillStyle = '#c4c9cf'; g.fillRect(dx - 32, 22, 64, 162); g.strokeStyle = '#8b9198'; g.lineWidth = 2; g.strokeRect(dx - 32, 22, 64, 162);
      g.beginPath(); g.moveTo(dx, 22); g.lineTo(dx, 184); g.stroke();
      win(dx - 24, 19); win(dx + 5, 19);
    }
    for (const [a, b] of [[20, 110], [190, 360], [440, 610], [690, 860], [940, 1008]]) win(a, b - a);
    g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 0, w, 5); g.fillRect(0, h - 7, w, 7);
  }, false);
  const sideRough = G.dataTex(512, 96, (g, w, h) => {
    g.fillStyle = 'rgb(110,110,110)'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgb(20,20,20)';
    for (const dx of [75, 200, 325, 450]) { g.fillRect(dx - 12, 18, 10, 32); g.fillRect(dx + 2, 18, 10, 32); }
    for (const [a, b] of [[10, 55], [95, 180], [220, 305], [345, 430], [470, 504]]) g.fillRect(a, 18, b - a, 32);
  }, false);
  const face = G.tex(256, 256, (g) => {
    g.fillStyle = '#e6e9ed'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#182026'; g.fillRect(22, 34, 212, 98);
    const wg = g.createLinearGradient(0, 38, 0, 128); wg.addColorStop(0, '#1b2b38'); wg.addColorStop(0.5, '#58748a'); wg.addColorStop(1, '#18222a');
    g.fillStyle = wg; g.fillRect(28, 44, 92, 78); g.fillRect(136, 44, 92, 78);
    g.fillStyle = '#0e7ac4'; g.fillRect(0, 162, 256, 18); g.fillStyle = '#6ec228'; g.fillRect(0, 180, 256, 9);
    g.fillStyle = '#12161a'; g.fillRect(82, 10, 92, 22); g.fillStyle = '#ffb81c'; g.font = '800 15px sans-serif'; g.textAlign = 'center'; g.fillText('各停 多磨', 128, 26);
    g.fillStyle = '#fff9de'; g.beginPath(); g.arc(48, 208, 13, 0, 7); g.arc(208, 208, 13, 0, 7); g.fill();
    g.fillStyle = '#c81e1e'; g.beginPath(); g.arc(76, 210, 7, 0, 7); g.arc(180, 210, 7, 0, 7); g.fill();
  }, false);
  const sideM = G.std(0xffffff, { map: side, roughnessMap: sideRough, roughness: 1.0, metalness: 0.42, envMapIntensity: 1.35 });
  const faceM = G.std(0xffffff, { map: face, roughness: 0.28, metalness: 0.3, envMapIntensity: 1.25 });
  const roofM = G.std(0x9ca2a8, { roughness: 0.62, metalness: 0.25 }), underM = G.std(0x282b2f, { roughness: 0.78, metalness: 0.3 });
  const body = [sideM, sideM, roofM, underM, faceM, faceM];
  const CL = 19.5, GAP = 0.7, NC = 4;
  const mkCar = () => {
    const g = new T.Group();
    const b = new T.Mesh(new T.BoxGeometry(2.84, 2.95, CL), body); b.position.y = 2.62; b.castShadow = true; g.add(b);
    // curved roof crown & AC pods
    const crown = new T.Mesh(new T.BoxGeometry(2.46, 0.2, CL - 0.3), roofM); crown.position.y = 4.18; g.add(crown);
    for (const az of [-4.8, 4.8]) { const ac = new T.Mesh(new T.BoxGeometry(1.75, 0.24, 3.2), G.std(0xc8cdd2, { roughness: 0.48, metalness: 0.3 })); ac.position.set(0, 4.35, az); g.add(ac); }
    // underframe equipment boxes & wheeled bogies
    const eq = new T.Mesh(new T.BoxGeometry(2.1, 0.52, 8.5), underM); eq.position.y = 0.92; g.add(eq);
    for (const z of [-6.8, 6.8]) {
      const bg = new T.Mesh(new T.BoxGeometry(2.35, 0.58, 2.5), underM); bg.position.set(0, 0.76, z); g.add(bg);
      for (const wz of [-0.85, 0.85]) { const wh = new T.Mesh(new T.CylinderGeometry(0.43, 0.43, 2.15, 16).rotateZ(PI / 2), G.std(0x464a4f, { metalness: 0.7, roughness: 0.35 })); wh.position.set(0, 0.45, z + wz); g.add(wh); }
    }
    const pan = new T.Mesh(new T.BoxGeometry(1.5, 0.55, 0.08), G.std(0x4b5056, { metalness: 0.7, roughness: 0.3 })); pan.position.set(0, 4.55, -7.2); g.add(pan);
    G.scene.add(g); return g;
  };
  // station stop and level-crossing positions along the line
  const nearestS = (x, z) => { let bs = 0, bd = 1e9; for (let s = 0; s <= line.len; s += 2) { const p = G.polyAt(line.pts, line.cum, s), d = hyp(p.x - x, p.z - z); if (d < bd) { bd = d; bs = s; } } return [bs, bd]; };
  const station = G.station ? nearestS(G.station.x, G.station.z) : null;
  const stopS = station && station[1] < 60 ? station[0] : -1;
  for (const lx of net.levelX) { const [s, d] = nearestS(lx.x, lx.z); if (d < 12) api.gates.push({ lx, s, closed: false, arm: 0 }); }
  for (let k = 0; k < 2; k++) {
    const tr = { dir: k ? -1 : 1, s: 0, v: 0, wait: 30 + k * 95, cars: [], state: 'wait', dwell: 0 };
    for (let c = 0; c < NC; c++) tr.cars.push(mkCar());
    tr.s = tr.dir > 0 ? -60 : line.len + 60;
    api.list.push(tr);
  }
  const span = NC * (CL + GAP);
  const VMAX = 16.5;
  // ---- level-crossing hardware: X sign, twin red lamps, barrier arm per road side
  const xTex = G.tex(128, 128, (g) => { g.translate(64, 64); for (const r of [PI / 4, -PI / 4]) { g.save(); g.rotate(r); g.fillStyle = '#f2c230'; g.fillRect(-60, -12, 120, 24); g.fillStyle = '#1b1b1b'; for (let k = -60; k < 60; k += 24) g.fillRect(k, -12, 12, 24); g.restore(); } }, false);
  const armTex = G.tex(256, 16, (g) => { for (let k = 0; k < 16; k++) { g.fillStyle = k % 2 ? '#1b1b1b' : '#f2c230'; g.fillRect(k * 16, 0, 16, 16); } }, true);
  const lampOn = new T.MeshBasicMaterial({ color: G.C(0xff2a18), toneMapped: false }), lampOff = G.std(0x3a1d1b, { roughness: 0.3 });
  const glowM = new T.MeshBasicMaterial({ map: X.glow, color: G.C(0xff3b24), transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
  const postM = G.std(0xdfe0dd, { roughness: 0.5 }), xM = G.std(0xffffff, { map: xTex, transparent: true, alphaTest: 0.5, side: T.DoubleSide }), armM = G.std(0xffffff, { map: armTex, roughness: 0.6 });
  for (const gt of api.gates) {
    const { e, s: es } = gt.lx, p = G.polyAt(e.pts, e.cum, es), [lx, lz] = G.leftOf(p.dx, p.dz);
    gt.parts = [];
    // panel of rubber/concrete across the road
    const pan = new T.Mesh(G.flat(e.W, 4.2), G.std(0x3d3f42, { roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 })); pan.position.set(p.x, 0.015, p.z); pan.rotation.y = Math.atan2(p.dx, p.dz); pan.renderOrder = 1; G.scene.add(pan);
    for (const dir of [1, -1]) {
      if (dir < 0 && e.oneway) continue;
      // each approach: post on its left kerb, 4 m before the track centre
      const cx = p.x - p.dx * dir * 4.2, cz = p.z - p.dz * dir * 4.2, sd = dir, sw = sd > 0 ? e.sw[0] : e.sw[1];
      const px = cx + lx * sd * (e.W / 2 + (sw ? 0.6 : 0.45)), pz = cz + lz * sd * (e.W / 2 + (sw ? 0.6 : 0.45));
      // group +z faces the approaching driver, +x points from the post toward the road centre
      const g = new T.Group(); g.position.set(px, 0, pz); g.rotation.y = Math.atan2(-p.dx * dir, -p.dz * dir); G.scene.add(g);
      const post = new T.Mesh(new T.CylinderGeometry(0.08, 0.09, 3.6, 10), postM); post.position.y = 1.8; post.castShadow = true; g.add(post);
      const xs = new T.Mesh(new T.PlaneGeometry(1.0, 1.0), xM); xs.position.set(0, 3.35, 0.06); g.add(xs);
      const lamps = [];
      for (const k of [-1, 1]) { const l = new T.Mesh(new T.CircleGeometry(0.13, 16), lampOff); l.position.set(k * 0.24, 2.45, 0.12); g.add(l); const gw = new T.Mesh(new T.PlaneGeometry(0.9, 0.9), glowM); gw.position.set(k * 0.24, 2.45, 0.14); gw.visible = false; g.add(gw); lamps.push([l, gw]); }
      const armPivot = new T.Group(); armPivot.position.set(0, 1.0, 0.25); g.add(armPivot);
      const armLen = e.W / 2 + 0.3;
      const arm = new T.Mesh(new T.BoxGeometry(armLen, 0.09, 0.09).translate(armLen / 2, 0, 0), armM); arm.castShadow = true; armPivot.add(arm);
      // the arm swings down across this approach (toward the road centre = the group's +x after rotation)
      armPivot.rotation.z = PI / 2 - 0.05; armPivot.userData.sd = 1;
      gt.parts.push({ lamps, armPivot });
      G.solidCircle(px, pz, 0.15);
    }
  }
  // a gate closes 25 s before a train reaches it and opens once the last car has cleared
  const gateClosed = gt => api.list.some(tr => {
    if (tr.state !== 'run' && tr.state !== 'dwell') return false;
    const head = tr.s, tail = tr.s - tr.dir * span, ahead = (gt.s - head) * tr.dir, behind = (gt.s - tail) * tr.dir;
    return (ahead > -2 && ahead < Math.max(35, tr.v * 25)) || (ahead <= -2 && behind > -6);
  });
  api.closedAt = (e, dir, sLane) => { for (const gt of api.gates) if (gt.lx.e === e) return gt.closed; return false; };
  api.ringing = (x, z) => { let best = 0; for (const gt of api.gates) if (gt.closed) { const d = hyp(gt.lx.x - x, gt.lx.z - z); if (d < 150) best = Math.max(best, 1 - d / 150); } return best; };
  api.update = dt => {
    api.blockers.length = 0;
    for (const tr of api.list) {
      if (tr.state === 'wait') { tr.wait -= dt; if (tr.wait <= 0) { tr.state = 'run'; tr.v = VMAX; } }
      else if (tr.state === 'dwell') { tr.dwell -= dt; if (tr.dwell <= 0) tr.state = 'run'; }
      else {
        // brake for the station platform, then accelerate away
        let vt = VMAX;
        if (stopS >= 0 && !tr.stopped) { const d = (stopS - tr.s) * tr.dir + span / 2 - 10; if (d > 0) vt = Math.min(VMAX, Math.sqrt(2 * 0.8 * d) + 0.3); if (d <= 0.3 && tr.v < 1) { tr.state = 'dwell'; tr.dwell = 22; tr.stopped = true; tr.v = 0; } }
        tr.v += Math.max(-1.0, Math.min(0.8, vt - tr.v)) * dt;
        tr.s += tr.dir * tr.v * dt;
        const out = tr.dir > 0 ? tr.s - span > line.len + 40 : tr.s + span < -40;
        if (out) { tr.dir = -tr.dir; tr.state = 'wait'; tr.wait = 70 + R() * 60; tr.stopped = false; tr.v = 0; tr.s = tr.dir > 0 ? -60 : line.len + 60; }
      }
      for (let c = 0; c < tr.cars.length; c++) {
        const sm = tr.s - tr.dir * (c * (CL + GAP) + CL / 2), g = tr.cars[c];
        const sc = Math.max(0, Math.min(line.len, sm)), p = G.polyAt(line.pts, line.cum, sc);
        const ext = sm - sc;     // beyond the mapped track: carry on straight
        const x = p.x + p.dx * ext, z = p.z + p.dz * ext;
        g.position.set(x, line.heightAt(sc) + 0.55, z); g.rotation.y = Math.atan2(p.dx, p.dz);
        g.visible = tr.state !== 'wait';
        // Retain every visible carriage for the map. Only low tracks can intersect road traffic.
        // Reuse the consist as one contact identity across frames and adjacent carriages.
        if (g.visible) api.blockers.push({ x, z, len: CL, W: 2.9, v: tr.v, hx: p.dx * tr.dir, hz: p.dz * tr.dir, npc: true, train: true, clearance:g.position.y, consist:tr });
      }
    }
    const blink = (G.time % 0.9) < 0.45;
    for (const gt of api.gates) {
      gt.closed = gateClosed(gt);
      gt.arm += ((gt.closed ? 1 : 0) - gt.arm) * Math.min(1, dt * (gt.closed ? 0.7 : 1.2));
      for (const pt of gt.parts) {
        pt.armPivot.rotation.z = (PI / 2 - 0.05) * (1 - Math.min(1, gt.arm * 1.15));
        pt.lamps.forEach(([l, gw], k) => { const on = gt.closed && (k === 0 ? blink : !blink); l.material = on ? lampOn : lampOff; gw.visible = on; });
      }
    }
  };
}
}
