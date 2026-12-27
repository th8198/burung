// Traffic on the real lane graph: random but sensible routes, car-following (IDM), signals, 止まれ,
// right turns that wait for oncoming cars, level crossings, crosswalks, narrow-street manners,
// plus cars parked in real parking lots. Traffic is kept dense around the player.
{
const T = THREE, R = G.rand, net = G.net, PI = Math.PI, hyp = Math.hypot;
const npcs = G.npcs = [];
G.forced = [];   // this frame's cars braking because the player is in their way: { n, a } (main.js judges them)
const MIX =[['nbox', 15], ['yaris', 10], ['prius', 12], ['sienta', 8], ['alphard', 6], ['jimny', 4], ['roadster', 1], ['jpntaxi', 7], ['hiace', 7], ['carry', 6], ['elf', 4]];
const TOTAL = MIX.reduce((s, m) => s + m[1], 0);
const GENERIC = [0xf2f1ec, 0xf2f1ec, 0xf2f1ec, 0xf2f1ec, 0xb8bcc0, 0xb8bcc0, 0x1c1d20, 0x1c1d20, 0x6d7276, 0x29466b, 0xb1121c, 0xd9cfba];
const pickType = () => { let r = R() * TOTAL; for (const [id, w] of MIX) { if ((r -= w) < 0) return id; } return 'nbox'; };
const colorFor = id => { const s = G.CARS[id]; return s.npc || R() < 0.45 ? s.colors[R() * s.colors.length | 0] : GENERIC[R() * GENERIC.length | 0]; };

// Lightweight street silhouettes beyond the interaction distance. One opaque
// draw per vehicle, shared across matching coats. The brake/turn cues still
// follow the real traffic simulation and remain visible outside the near tier.
const fleetCache=new WeakMap(), parked=[];
const fleetMat=G.std(0xffffff,{vertexColors:true,roughness:.41,metalness:.19,envMapIntensity:1.24,side:T.DoubleSide});
// Lamp faces use a marker in the vertex stream. At night they stay lit
// beyond the sprite range without adding four separate glow draws per car.
fleetMat.onBeforeCompile=sh=>{
  sh.uniforms.uFleetLight=G.glassLight ||= {value:1};
  sh.vertexShader='attribute float lamp; varying float vLamp;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLamp=lamp;');
  sh.fragmentShader='uniform float uFleetLight; varying float vLamp;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    totalEmissiveRadiance+=(max(vLamp,0.)*vec3(1.,.91,.75)+max(-vLamp,0.)*vec3(.75,.012,.006))*(1.-uFleetLight);
  `);
};
const tyreColour=0x16191e;
function silhouette(id,s,colour){
  if(!fleetCache.has(s))fleetCache.set(s,new Map());
  const group=fleetCache.get(s);
  if(group.has(colour))return group.get(colour);
  const {L,W,H,tr,wb,fo,sill,roof,belt}=s, front=belt[0],rear=belt[1], h=L/2, w=W/2;
  const paint=G.pearlCol(colour), glass=G.C(0x253648),parts=[],signals=[[],[],[]];
  function add(g,c,target=parts){
    const b=g.index?g.toNonIndexed():g;
    if(!b.attributes.normal)b.computeVertexNormals();
    b.deleteAttribute('uv');
    if(target===parts){
      const tint=c.isColor?c:G.C(c),v=new Float32Array(b.attributes.position.count*3);
      for(let i=0;i<v.length;i+=3)tint.toArray(v,i);
      b.setAttribute('color',new T.BufferAttribute(v,3));
      const marker=c===0xdfeeff?1:c===0xb71a15?-1:0;
      b.setAttribute('lamp',new T.BufferAttribute(new Float32Array(v.length/3).fill(marker),1));
    }
    target.push(b);
  }
  const box=(x,y,z,a,b,c,col,target)=>add(new T.BoxGeometry(a,b,c).translate(x,y,z),col,target);
  // Each ring describes the front, roof and rear corners at that height.
  const ring=(f,b,y,r,inset=0)=>{
    const l=f-h,t=b-h,W=w-inset;
    return [[-W+r,y,l],[W-r,y,l],[W,y,l+r],[W,y,t-r],[W-r,y,t],[-W+r,y,t],[-W,y,t-r],[-W,y,l+r]];
  };
  const band=(p,q,c)=>{
    const xyz=[];
    for(let i=0;i<8;i++){const k=(i+1)%8;xyz.push(...p[i],...q[i],...p[k],...p[k],...q[i],...q[k]);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));add(g,c);
  };
  const cargo=s.box||s.bed, end=cargo?rear[0]:L;
  const nose=front[1]-(cargo?.035:.127),shoulder=ring(.02,end-.03,nose,.147,.025);
  band(ring(.058,end-.046,sill-.065,.129,.055),ring(0,end,sill+.055,.142),tyreColour);
  band(ring(0,end,sill+.055,.142),shoulder,paint);
  const beltline=ring(front[0],rear[0],front[1],.081,.049);
  band(shoulder,beltline,paint);
  const top=ring(roof[0],roof[1],H-.073,.105,.114);
  band(beltline,top,glass);
  band(top,ring(roof[0]+.046,roof[1]-.046,H,.102,.14),s.roofCol||paint);
  box(0,H-.026,(roof[0]+roof[1]-L)*.5,W-.286,.052,roof[1]-roof[0]-.08,s.roofCol||paint);
  if(cargo){
    const low=s.box?cargo.y0:cargo.y,high=s.box?cargo.y1:cargo.y+cargo.h;
    box(0,(low+high)/2,(cargo.f1+cargo.f0-L)/2,cargo.W||W,high-low,cargo.f1-cargo.f0,0xd1d3d4);
    box(0,low-.145,(cargo.f1+cargo.f0-L)/2,W-.25,.29,cargo.f1-cargo.f0,tyreColour);
  }
  if(s.taxi)box(0,H+.092,roof[0]-h+.52,.5,.184,.235,0xfef8d5);
  box(0,nose*.68,-h-.011,W*.58,.19,.024,tyreColour);
  for(const d of [-1,1]){
    for(const f of [fo,fo+wb]){
      for(const [r,len,offset,col] of [[tr,s.tw,0,tyreColour],[tr*.59,.02,s.tw*.5,0x9a9fa8]]){
        add(new T.CylinderGeometry(r,r,len,12).rotateZ(PI/2).translate(d*(w-s.tw*.49+offset),tr,f-h),col);
      }
    }
    for(const z of s.pillars)box(d*(w-.082),(H+front[1])*.5,z-h,.069,H-front[1]-.092,.09,tyreColour);
    box(d*(w+.058),front[1]+.063,front[0]-h+.13,.174,.098,.108,paint);
    box(d*w*.68,nose-.114,-h-.011,.259,.098,.029,0xdfeeff);
    const tailY=cargo?(s.box?.8:.59):nose-.058;
    box(d*w*.68,tailY,h-.021,.249,.118,.057,0xb71a15);
    box(d*w*.68,tailY,h+.012,.254,.12,.012,0,signals[0]);
    for(const a of [-1,1])box(d*w*.79,a<0?nose-.104:tailY,a*(h+.027),.101,.09,.028,0,signals[d<0?1:2]);
  }
  for(const d of [-1,1])box(0,d<0?s.plateF:s.plateR,d*(h+.029),.33,.168,.02,s.kei?0xf6d64f:0xe2e1d7);
  const merge=items=>T.BufferGeometryUtils.mergeBufferGeometries(items);
  const out={solid:merge(parts),lamps:signals.map(a=>merge(a)),shade:new T.PlaneGeometry(W+.55,L+.46).rotateX(-PI/2).translate(0,.029,0)};
  group.set(colour,out);
  return out;
}
function streetCar(id,colour,stationary=false){
  const s=G.carLook(id),g=new T.Group(),mid=new T.Group(),mat=G.carMat;
  const shell=silhouette(id,s,colour);
  const body=new T.Mesh(shell.solid,fleetMat);body.castShadow=true;body.receiveShadow=true;
  const shade=new T.Mesh(shell.shade,mat.shadow);
  mid.add(body,shade);g.add(mid);
  const signals=stationary?[]:shell.lamps.map((geo,i)=>{
    const m=new T.Mesh(geo,i?mat.ambOn:mat.tailOn);m.visible=false;mid.add(m);return m;
  });
  let detail=null,close=false,delta=0,steer=0,brake=false,turn=0,hazard=false;
  function lights(b,t,h){
    brake=b;turn=t;hazard=h;
    if(close&&!stationary)detail.setLights(b,t,h);
    if(stationary||close)return;
    const on=G.time%.8<.4;
    signals[0].visible=!!b;signals[1].visible=on&&(h||t===1);signals[2].visible=on&&(h||t===-1);
  }
  return {g,id,s,len:s.L,W:s.W,setLights:lights,level:()=>!g.visible?'outside':close?'near':'far',
    roll(d,a){steer=a;if(close)detail.roll(d,a);else delta=(delta+d)%(2*PI*s.tr);},
    update(d,near){
      shade.visible=d<92;body.castShadow=d<75;
      if(close===near)return;
      if(near&&!detail){
        detail=G.buildCar(id,colour,{street:true,parked:stationary,noAdd:true,noGlow:stationary});
        g.add(detail.g);
      }
      close=near;mid.visible=!near;
      if(detail)detail.g.visible=near;
      if(near&&!stationary){detail.roll(delta,steer);delta=0;}
      lights(brake,turn,hazard);
    }};
}
G.streetPark=(id,colour,x,z,yaw,parent=G.scene)=>{
  const m=streetCar(id,colour,true);
  m.g.position.set(x,0,z);m.g.rotation.y=yaw;parent.add(m.g);
  parked.push({x,z,m});
};
// LOD only changes drawing. Never remove a vehicle from physics or use the
// simulation's RNG for decorations. Hysteresis prevents flicker in slow traffic.
const candidates=[];
G.trafficDetail=pos=>{
  const q=G.profile(),low=q===G.PROFILES.low,phone=low||q===G.PROFILES.phone||q.dyn===30;
  const range=low?21:phone?32:52, cap=low?3:phone?5:12;
  const inLot=!!G.inLot?.(pos.x,pos.z);
  candidates.length=0;
  function visit(n,fixed){
    const m=n.m;if(!m?.level)return;
    const d=hyp(pos.x-n.x,pos.z-n.z),was=m.level()==='near';
    m.g.visible=!fixed||d<(phone?160:380);
    if(fixed){
      // The supervised car park needs accurate silhouettes in the mirrors
      // even when more cars are close than would be allowed in moving traffic.
      m.update(d,d<(inLot?47:range)+(was?4:0));return;
    }
    const score=d-(was?4:0);
    if(score<range){m.rank=score;m.dist=d;candidates.push(m);}
    else m.update(d,false);
  }
  for(const n of npcs)visit(n,false);
  for(const n of parked)visit(n,true);
  candidates.sort((a,b)=>a.rank-b.rank);
  candidates.forEach((m,i)=>m.update(m.dist,i<cap));
};

// City parking and the practice lot use the same presentation and preserve
// the original spot generation and collision polygons.
{
  const place = (id, x, z, yaw) => {
    const s=G.CARS[id];
    G.streetPark(id,colorFor(id),x,z,yaw);
    const c = Math.cos(yaw), sn = Math.sin(yaw), hw = s.W / 2, hl = s.L / 2;
    G.solidPoly([[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]].map(([lx, lz]) => [x + lx * c + lz * sn, z - lx * sn + lz * c]));
  };
  let budget = 170;
  const lots = (G.areaPolys || []).filter(a => a.k === 'pk');
  for (const a of lots) {
    if (budget <= 0) break;
    const pts = a.pts; let best = null;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q2 = pts[(i + 1) % pts.length], L = hyp(q2[0] - p[0], q2[1] - p[1]); if (L < 4) continue;
      const ux = (q2[0] - p[0]) / L, uz = (q2[1] - p[1]) / L; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
      for (const r of pts) { const u = r[0] * ux + r[1] * uz, v = -r[0] * uz + r[1] * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      const A = (u1 - u0) * (v1 - v0); if (!best || A < best.A) best = { A, ux, uz, u0, u1, v0, v1 };
    }
    if (!best || best.A > 9000) continue;
    const { ux, uz, u0, u1, v0, v1 } = best;
    for (let v = v0 + 3; v < v1 - 2.4; v += 5.6) for (let u = u0 + 1.4; u < u1 - 1.2; u += 2.5) {
      if (R() > 0.55 || budget <= 0) continue;
      const x = u * ux - v * uz, z = u * uz + v * ux;
      if (!G.inPoly(pts, x, z) || net.locate(x, z).kind !== 'off' || G.hitSolid(x, z, 1.2)) continue;
      const id = R() < 0.4 ? 'nbox' : ['yaris', 'prius', 'sienta', 'alphard', 'jimny', 'hiace'][R() * 6 | 0];
      place(id, x, z, Math.atan2(uz, -ux) + (Math.floor((v - v0) / 5.6) % 2 ? PI : 0) + (R() - 0.5) * 0.06); budget--;
    }
  }
  for (const p of G.parkSpots || []) if (R() < 0.7 && !G.hitSolid(p.x, p.z, 1.0)) place(R() < 0.5 ? 'nbox' : ['yaris', 'sienta', 'prius', 'jimny'][R() * 4 | 0], p.x, p.z, p.yaw + (R() < 0.5 ? 0 : PI));
}

// ---- route building: lanes and connectors share {pts, cum, len}
function extend(n) {
  while (n.path.length - n.i < 4) {
    const last = n.path[n.path.length - 1];
    if (last.conn) { n.path.push(last.to); continue; }
    if (!last.next.length) { n.exitAt = n.path.length - 1; return; }
    // (a dead-end street, often ending at a house wall, only now and then: the cars of the town mostly go through)
    const dead = l => !l.next.length || l.next.every(c => c.turn === 'U');
    const opts = last.next, w = opts.map(c => (c.turn === 'S' ? 5 : c.turn === 'U' ? 0.05 : c.turn === 'L' ? 2.2 : 1.6) * (c.turn !== 'U' && dead(c.to) ? 0.02 : 1));
    let r = R() * w.reduce((a, b) => a + b, 0), pick = opts[0];
    for (let k = 0; k < opts.length; k++) { if ((r -= w[k]) < 0) { pick = opts[k]; break; } }
    n.path.push(pick);
  }
}
function place(n, ln, s) {
  n.path = [ln]; n.i = 0; n.s = s; n.exitAt = -1; n.stopped = false; n.stopT = 0; n.waitT = 0; n.lat = 0; n.latT = 0;
  extend(n); pose(n);
}
// a point on the car's path, s metres along its current element (negative: on the element before;
// past the end: on the next ones), carried on in a straight line where the path runs out
function pathPt(n, s) {
  let i = n.i, el = n.path[i];
  while (s > el.len && n.path[i + 1]) { s -= el.len; el = n.path[++i]; }
  while (s < 0 && i > 0) { el = n.path[--i]; s += el.len; }
  const c = Math.max(0, Math.min(el.len, s)), p = G.polyAt(el.pts, el.cum, c);
  return c === s ? p : { x: p.x + p.dx * (s - c), z: p.z + p.dz * (s - c), dx: p.dx, dz: p.dz };
}
// front and rear axles both ride the path and the body lies between them, so at a sharp bend in the street
// line the car turns through it over a wheelbase instead of snapping round; the front wheels show the steer
function pose(n) {
  const h = (n.m && n.m.s ? n.m.s.wb : 2.5) / 2, f = pathPt(n, n.s + h), r = pathPt(n, n.s - h);
  let dx = f.x - r.x, dz = f.z - r.z; const d = hyp(dx, dz);
  if (d > 0.05) { dx /= d; dz /= d; } else { dx = f.dx; dz = f.dz; }
  const [lx, lz] = G.leftOf(dx, dz);
  n.x = (f.x + r.x) / 2 + lx * n.lat; n.z = (f.z + r.z) / 2 + lz * n.lat; n.hx = dx; n.hz = dz; n.yaw = G.face(dx, dz);
  n.steerT = Math.asin(Math.max(-0.6, Math.min(0.6, f.dx * dz - f.dz * dx)));
}
const lanesByLen = []; let lenSum = 0;
for (const ln of net.lanes) if (ln.len > 20 && ln.next.length && !ln.e.course) { lenSum += ln.len; lanesByLen.push([lenSum, ln]); }
function randomLane(cond) {
  for (let t = 0; t < 60; t++) {
    const r = R() * lenSum; let lo = 0, hi = lanesByLen.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (lanesByLen[m][0] < r) lo = m + 1; else hi = m; }
    const ln = lanesByLen[lo][1], s = 4 + R() * (ln.len - 10), p = G.polyAt(ln.pts, ln.cum, s);
    if (cond(p, ln)) return { ln, s };
  }
  return null;
}
function spawnOne(n, near) {
  const P = G.player, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  const spot = randomLane((p, ln) => {
    const d = hyp(p.x - P.x, p.z - P.z);
    // Scene setup precedes traffic spawning. Keep the bicycle turn and exit clear at departure.
    const m=G.mode?.s;
    if(near && m?.opts?.club!=null && m.st.scene==='bike' && m.sc?.turn){
      const exit=m.sc.turn.to.pts[0];
      if(hyp(p.x-exit[0],p.z-exit[1])<190)return false;
    }
    if (near ? (d < 40 || d > 380) : (d < 220 || d > 430)) return false;
    if (!near && ((p.x - P.x) * fx + (p.z - P.z) * fz) / d > 0.35 && d < 330) return false;   // pop in out of sight
    return !npcs.some(o => o !== n && hyp(o.x - p.x, o.z - p.z) < 16);
  });
  if (!spot) return false;
  dropModel(n.m);
  const id = pickType(); n.m = takeModel(id, colorFor(id)); n.len = n.m.len; n.W = n.m.W;
  n.vf = 0.85 + R() * 0.2; n.v = 0; n.ghost = 0; n.stuck = 0; n.pri = R(); n.cap = undefined; n.gaveWay = null;
  place(n, spot.ln, spot.s); n.v = Math.min(8, spot.ln.limit / 3.6 * 0.6);
  return true;
}
// scenes put a car where they need it (and send the others in the way elsewhere)
G.npcPlace = (n, ln, s, v = 0) => { place(n, ln, s); n.v = v; n.ghost = 0; n.stuck = 0; n.gaveWay = null; pose(n); };
G.npcAway = n => spawnOne(n, false);
// car models kept for reuse: building one makes new geometry, so a model taken off the street waits here for the
// next car of the same kind and colour (a few of each), instead of new ones piling up over a long session
const modelPool = new Map();
function takeModel(id,col){
  const k=id+'|'+col, list=modelPool.get(k), m=list?.pop()||streetCar(id,col);
  m.poolKey=k;m.update(Infinity,false);m.setLights(false,0,false);
  G.scene.add(m.g);return m;
}
function dropModel(m) { if (!m) return; G.scene.remove(m.g); const l = modelPool.get(m.poolKey) || []; if (m.poolKey && l.length < 6) { l.push(m); modelPool.set(m.poolKey, l); } }
G.spawnTraffic = count => {
  for (const n of npcs) dropModel(n.m);
  npcs.length = 0;
  for (let k = 0; k < count; k++) { const n = { npc: true }; if (spawnOne(n, true)) npcs.push(n); }
};

// ---- per-frame spatial grid of everything that can block a car
const CELL = 10, grid = new Map(), gk = (x, z) => Math.floor(x / CELL) * 100003 + Math.floor(z / CELL);
function rebuild() {
  grid.clear();
  const P = G.player, all = npcs.concat([P], G.peds || [], G.bikes || [], G.trains ? G.trains.blockers.filter(car=>car.clearance<=3.5) : []);
  for (const o of all) { const k = gk(o.x, o.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(o); }
}
function near(x, z) { const out = []; const i0 = Math.floor(x / CELL), j0 = Math.floor(z / CELL); for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const c = grid.get(i * 100003 + j); if (c) out.push(...c); } return out; }
G.nearMovers = near;

// controls on the lane we are on: signals, 止まれ, level crossings, crosswalks with walkers
let tickDt = 1 / 60;   // this update's time step, for the waits counted while scanning ahead
function controlGap(n, el, s, v, distBase, out) {
  if (el.conn) return;
  const t = G.time, toStop = el.stopAt - s;
  if (el.ctrl === 'sig' && toStop > -0.5) {
    const st = net.sigState(el.to, el.end.phase, t), stopD = v * v / 6;
    let must = st === 'R' || (st === 'Y' && toStop > stopD * 0.8);
    // right turn across oncoming traffic: wait while someone is coming the other way
    const nx = n.path[n.path.indexOf(el) + 1];
    if (!must && nx && nx.conn && nx.turn === 'R' && toStop < 25 && opposingTraffic(el)) must = true;
    if (must) out.gap = Math.min(out.gap, distBase + toStop - 0.3);
  }
  if (el.ctrl === 'stop' && toStop > -0.5 && el === n.path[n.i]) {
    if (!n.stopped) { out.gap = Math.min(out.gap, distBase + toStop - 0.3); if (v < 0.25 && toStop < 2.5) { n.stopT += tickDt; if (n.stopT > 1.2) n.stopped = true; } }
    else if (crossTraffic(el)) { n.waitT += tickDt; if (n.waitT < 14) out.gap = Math.min(out.gap, distBase + toStop - 0.3); }
  }
  for (const m of el.marks) {
    const d = m.s - s;
    if (d < -1 || d > 60) continue;
    if (m.f.includes('l')) {
      const lx = G.trains && G.trains.closedAt(el.e, el.dir, m.s);
      const key = el.id + ':' + m.s.toFixed(0);
      // cars settle about 6.3 m before the rails (4.5 m plus the following gap), so the stop counts within 8 m
      if (lx || !(n.lxDone === key)) { out.gap = Math.min(out.gap, distBase + d - 4.5); if (!lx && v < 0.3 && distBase + d < 8) { n.lxT = (n.lxT || 0) + tickDt; if (n.lxT > 1.0) { n.lxDone = key; n.lxT = 0; } } }
    }
  }
}
function opposingTraffic(el) {
  const J = el.to, my = el.end;
  for (const o of near(J.x, J.z).concat(nearFar(J))) {
    if (o.ped || o === undefined) continue;
    const ox = o.x - J.x, oz = o.z - J.z, d = hyp(ox, oz); if (d > 48 || d < 1) continue;
    const hx = o.npc ? o.hx : -Math.sin(o.yaw), hz = o.npc ? o.hz : -Math.cos(o.yaw);
    // coming toward the junction from the opposite arm
    if ((ox * my.dd[0] + oz * my.dd[1]) / d < -0.6 && (hx * ox + hz * oz) / d < -0.6 && Math.abs(o.v) > 0.5) return true;
  }
  return false;
}
function nearFar(J) { const out = [], i0 = Math.floor(J.x / CELL), j0 = Math.floor(J.z / CELL); for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) { if (Math.abs(dx) <= 1 && Math.abs(dz) <= 1) continue; const c = grid.get((i0 + dx) * 100003 + j0 + dz); if (c) out.push(...c); } return out; }
function crossTraffic(el) {
  const J = el.to;
  for (const o of near(J.x, J.z).concat(nearFar(J))) {
    if (o.ped || o === undefined) continue;
    const ox = o.x - J.x, oz = o.z - J.z, d = hyp(ox, oz); if (d > 30) continue;
    if (d < 7) return true;                                  // someone already in the junction
    const hx = o.npc ? o.hx : -Math.sin(o.yaw), hz = o.npc ? o.hz : -Math.cos(o.yaw);
    if ((hx * ox + hz * oz) / d < -0.5 && Math.abs(o.v) > 1.5 && d / Math.abs(o.v) < 4.5) return true;
  }
  return false;
}

// look ahead along our own path for anything in the way; returns gap (m) and the blocker's speed
function scan(n) {
  const out = { gap: 1e9, vl: 0, who: null };
  let el = n.path[n.i], s = n.s, k = n.i, dist = 0;
  const myHalf = n.len / 2, look = 12 + n.v * 3.2;
  while (dist < look && el) {
    controlGap(n, el, s, n.v, dist, out);
    for (let t = s + 2; t <= el.len + 0.01 && dist + (t - s) < look; t += 2) {
      const p = G.polyAt(el.pts, el.cum, t), dd = dist + (t - s);
      for (const o of near(p.x, p.z)) {
        if (o === n || (n.ghost > 0 && !o.ped)) continue;
        const ox = o.x - p.x, oz = o.z - p.z, lat = Math.abs(-ox * p.dz + oz * p.dx), al = ox * p.dx + oz * p.dz;
        const ohw = o.ped ? 0.3 : o.bike ? 0.25 : (o.W || 1.7) / 2;
        if (lat > (n.W || 1.7) / 2 + ohw + (o.ped || o.bike ? 0.1 : 0.25) || Math.abs(al) > 1.6 + (o.ped ? 0 : (o.len || 4) / 2)) continue;
        if (o.ped && !o.onRoad) continue;
        const ohx = o.npc ? o.hx : o.ped ? 0 : -Math.sin(o.yaw), ohz = o.npc ? o.hz : o.ped ? 0 : -Math.cos(o.yaw);
        const head = ohx * p.dx + ohz * p.dz;
        if (!o.ped && head < -0.6 && !el.conn) continue;          // oncoming in its own lane
        const g = dd + al - myHalf - (o.ped ? 1.2 : (o.len || 4) / 2) - 0.8;
        if (g < out.gap) { out.gap = g; out.vl = o.ped ? 0 : Math.max(0, (o.v || 0) * head); out.who = o; }
      }
    }
    dist += el.len - s; s = 0; k++; el = n.path[k];
  }
  return out;
}

G.updateTraffic = dt => {
  tickDt = dt;
  const P = G.player;
  rebuild();
  for (const n of npcs) {
    if (hyp(n.x - P.x, n.z - P.z) > 520) { spawnOne(n, false); continue; }
    const el = n.path[n.i];
    if (n.ghost > 0) n.ghost -= dt;
    // desired speed: limits, slowing for the coming turn, narrow streets
    let v0 = (el.conn ? el.limit : el.limit * n.vf) / 3.6;
    const nxt = n.path[n.i + 1];
    if (!el.conn && nxt && nxt.conn && nxt.turn !== 'S') { const toEnd = el.len - n.s, vt = (nxt.turn === 'L' ? 15 : 20) / 3.6; v0 = Math.min(v0, Math.sqrt(vt * vt + 2 * 1.6 * Math.max(0, toEnd))); }
    const narrow = !el.conn && el.e.center === 'none' && el.e.W < 5.8 && el.e.nB > 0 && el.e.nF > 0;
    if (n.cap !== undefined) v0 = Math.min(v0, n.cap);
    let forP = false;   // stopping this frame to let the player through on a narrow street
    if (narrow) {
      n.latT = -(el.u - 0.5);
      // an oncoming car on this street: back to our own side, as near the edge as there is room, and slowly, until
      // it is past (looking from just ahead of us, so a car alongside still counts); if there will not be room
      // beside it (it is not keeping to its side), stop and let it through. Between two traffic cars one gives way
      if (n.passT > 0) { n.passT -= dt; n.latT = Math.max(0, el.e.lw / 2 - (n.W || 1.7) / 2 - 0.15); v0 = Math.min(v0, el.e.W < 4.6 ? 3 : 4.5); }
      for (const o of near(n.x + n.hx * 12, n.z + n.hz * 12)) {
        if (o === n || o.ped || o.bike) continue;
        const hx = o.npc ? o.hx : -Math.sin(o.yaw), hz = o.npc ? o.hz : -Math.cos(o.yaw), ox = o.x - n.x, oz = o.z - n.z, d = hyp(ox, oz);
        if (hx * n.hx + hz * n.hz >= -0.6 || d >= 40 || ox * n.hx + oz * n.hz <= -((n.len || 4) + (o.len || 4)) / 2) continue;
        n.latT = Math.max(0, el.e.lw / 2 - (n.W || 1.7) / 2 - 0.15); v0 = Math.min(v0, el.e.W < 4.6 ? 3 : 4.5); n.passT = 1.5;
        const room = Math.abs(ox * n.hz - oz * n.hx) + (n.latT - n.lat) - ((n.W || 1.7) + (o.W || 1.7)) / 2;
        if (room < 0.25 && d < 22 && (o === P || n.pri < (o.pri || 0))) { v0 = 0; n.gaveWay = o; forP = o === P; }
        break;
      }
    } else n.latT = 0;
    n.lat += Math.max(-0.9 * dt, Math.min(0.9 * dt, n.latT - n.lat));
    const sc = scan(n);
    const a0 = 1.6, b0 = 3;
    let acc = a0 * (1 - Math.pow(n.v / Math.max(0.5, v0), 4));
    if (v0 < 0.05) acc = Math.min(acc, -3 * Math.min(1, n.v / 0.5));   // (told to stop: it stops, rather than creeping at 0.5 m/s)
    if (sc.gap < 1e8) { const ss = 1.8 + Math.max(0, n.v * 1.2 + n.v * (n.v - sc.vl) / (2 * Math.sqrt(a0 * b0))); acc -= a0 * (ss / Math.max(0.1, sc.gap)) ** 2; }
    acc = Math.max(-8, acc); n.acc = acc;
    // the player in the way made this car brake: main.js decides whether the player should have given way
    if ((sc.who === P || forP) && acc < -2 && n.v > 1.5) G.forced.push({ n, a: -acc });
    n.v = sc.gap <= 0.05 ? 0 : Math.max(0, n.v + acc * dt);
    n.brake = acc < -0.7 || n.v < 0.2;
    // deadlock breaker: if stuck behind another stopped car for long, briefly ignore cars
    if (n.v < 0.05 && sc.who && !sc.who.ped && sc.who !== P) { n.stuck += dt; if (n.stuck > 10) { n.ghost = 3; n.stuck = 0; } } else if (n.v > 1) n.stuck = 0;
    // advance along the path
    n.s += n.v * dt;
    while (n.s > n.path[n.i].len) {
      if (n.exitAt === n.i) { spawnOne(n, false); break; }
      n.s -= n.path[n.i].len; n.i++; n.stopped = false; n.stopT = 0; n.waitT = 0;
      // drop the path behind us, but keep the element just passed: the rear axle may still be on it
      if (n.i > 3) { const cut = n.i - 1; n.path.splice(0, cut); n.i -= cut; if (n.exitAt >= 0) n.exitAt -= cut; }
      extend(n);
    }
    pose(n);
    n.steer = (n.steer || 0) + ((n.steerT || 0) - (n.steer || 0)) * Math.min(1, dt * 8);
    const m = n.m; m.g.position.set(n.x, 0, n.z); m.g.rotation.y = n.yaw; m.roll(n.v * dt, n.steer);
    const cur = n.path[n.i], nx2 = n.path[n.i + 1];
    let sig = 0; const turnOf = c => c && c.conn ? (c.turn === 'L' ? 1 : c.turn === 'R' ? -1 : 0) : 0;
    if (cur.conn) sig = turnOf(cur); else if (nx2 && cur.len - n.s < 32) sig = turnOf(nx2);
    m.setLights(n.brake, sig, false);
  }
};
}
