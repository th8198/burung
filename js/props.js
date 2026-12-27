// Buildings from real footprints (houses with tiled roofs, apartments, shops, schools), block walls and
// hedges along lanes, utility poles with wires, trees, graves, vending machines, shops and landmarks.
// Also the collision index for the player's car.
{
const T = THREE, X = G.T, R = G.rand, PI = Math.PI, M = G.MAP, net = G.net, scene = G.scene;
const hyp = Math.hypot;
const coords = (a, start) => { const o = []; for (let i = start; i + 1 < a.length; i += 2) o.push([a[i] / 10, a[i + 1] / 10]); return o; };
const area = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };

// ---- collision index: polygons (buildings), segments (walls), circles (poles, trees, machines)
const CS = 16, cells = new Map(), key = (i, j) => i * 92837111 ^ j * 689287499;
const put = (x0, z0, x1, z1, it) => { for (let i = Math.floor(x0 / CS); i <= Math.floor(x1 / CS); i++) for (let j = Math.floor(z0 / CS); j <= Math.floor(z1 / CS); j++) { const k = key(i, j); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(it); } };
G.solidPoly = pts => { const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]); const it = { poly: pts, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] }; put(...it.box, it); return it; };
G.solidSeg = (a, b, r) => put(Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r, { seg: [a, b], r });
G.solidCircle = (x, z, r) => { const it = { c: [x, z, r] }; put(x - r, z - r, x + r, z + r, it); return it; };
const segDist = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1e-9; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / L2; t = Math.max(0, Math.min(1, t)); return hyp(x - a[0] - dx * t, z - a[1] - dz * t); };
// does a circle of radius r at (x,z) hit anything solid?
G.hitSolid = (x, z, r) => {
  if ((Math.abs(x) > G.HX - 2 || Math.abs(z) > G.HZ - 2) && !(G.inLot && G.inLot(x, z))) return true;   // the map edge is a wall (the practice car park lies beyond it)
  for (const it of cells.get(key(Math.floor(x / CS), Math.floor(z / CS))) || []) {
    if (it.c) { if (hyp(x - it.c[0], z - it.c[1]) < r + it.c[2]) return true; }
    else if (it.seg) { if (segDist(x, z, it.seg[0], it.seg[1]) < r + it.r) return true; }
    else if (it.poly) {
      const b = it.box; if (x < b[0] - r || x > b[2] + r || z < b[1] - r || z > b[3] + r) continue;
      if (G.inPoly(it.poly, x, z)) return true;
      const p = it.poly; for (let i = 0; i < p.length; i++) if (segDist(x, z, p[i], p[(i + 1) % p.length]) < r) return true;
    }
  }
  return false;
};
G.solidsNear = (x, z) => cells.get(key(Math.floor(x / CS), Math.floor(z / CS))) || [];

// ---- the player's car against solid things, exactly. The car is its outline, a W × L box, as in every other
// check (parking bays, distances in the results), so a touch and a measured gap always agree. In the car's
// frame lx runs to the right and lz to the back (the front bumper is at lz = -hl).
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// signed distance from a point to the box (negative inside), and the nearest point of the outline
const boxPt = (x, z, hw, hl) => {
  const qx = Math.abs(x) - hw, qz = Math.abs(z) - hl;
  if (qx > 0 || qz > 0) { const cx = clamp(x, -hw, hw), cz = clamp(z, -hl, hl); return { d: hyp(x - cx, z - cz), cx, cz }; }
  return qx > qz ? { d: qx, cx: x < 0 ? -hw : hw, cz: z } : { d: qz, cx: x, cz: z < 0 ? -hl : hl };
};
// a segment against the box: the closest pair of points (o on the segment, c on the outline); d <= 0 when the
// segment reaches into the box (then o is its deepest point there)
const segBox = (ax, az, bx, bz, hw, hl) => {
  const dx = bx - ax, dz = bz - az; let t0 = 0, t1 = 1, inside = true;
  for (const [p, q] of [[-dx, ax + hw], [dx, hw - ax], [-dz, az + hl], [dz, hl - az]]) {
    if (p === 0) { if (q < 0) { inside = false; break; } continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) { inside = false; break; } if (r > t0) t0 = r; } else { if (r < t0) { inside = false; break; } if (r < t1) t1 = r; }
  }
  let best = null;
  if (inside) {
    for (const t of [t0, (t0 + t1) / 2, t1]) { const ox = ax + dx * t, oz = az + dz * t, b = boxPt(ox, oz, hw, hl); if (!best || b.d < best.d) best = { d: Math.min(0, b.d), ox, oz, cx: b.cx, cz: b.cz }; }
    return best;
  }
  for (const [ox, oz] of [[ax, az], [bx, bz]]) { const b = boxPt(ox, oz, hw, hl); if (!best || b.d < best.d) best = { d: b.d, ox, oz, cx: b.cx, cz: b.cz }; }
  const L2 = dx * dx + dz * dz || 1e-12;
  for (const [cx, cz] of [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]]) {
    const t = clamp(((cx - ax) * dx + (cz - az) * dz) / L2, 0, 1), ox = ax + dx * t, oz = az + dz * t, d = hyp(ox - cx, oz - cz);
    if (d < best.d) best = { d, ox, oz, cx, cz };
  }
  return best;
};
const frame = (px, pz, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); return { c, s, toL: (x, z) => { const dx = x - px, dz = z - pz; return [dx * c - dz * s, dx * s + dz * c]; }, toW: (lx, lz) => [px + lx * c + lz * s, pz - lx * s + lz * c] }; };
const polyGap = (f, hw, hl, poly) => {
  const p = poly.map(q => f.toL(q[0], q[1])); let best = null;
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], r = segBox(a[0], a[1], b[0], b[1], hw, hl); if (!best || r.d < best.d) best = r; }
  return best;
};
const done = (f, r, it) => { if (!r) return null; const [x, z] = f.toW(r.ox, r.oz); return { d: r.d, x, z, lx: r.cx, lz: r.cz, olx: r.ox, olz: r.oz, it, kind: it && it.kind }; };
// the gap between a car outline (centre px, pz, heading yaw, half sizes hw, hl) and one polygon
G.boxGap = (px, pz, yaw, hw, hl, poly) => { const f = frame(px, pz, yaw); return done(f, polyGap(f, hw, hl, poly)); };
// the nearest solid thing within `reach` of the car outline (d < 0: overlapping), or null
const EDGE = { kind: 'edge' };
G.carContact = (px, pz, yaw, hw, hl, reach = 0) => {
  const f = frame(px, pz, yaw), rad = hyp(hw, hl) + reach; let best = null, bit = null;
  const take = (r, it) => { if (r && r.d <= reach && (!best || r.d < best.d)) { best = r; bit = it; } };
  // the map edge is a wall (the practice car park lies beyond it)
  for (const [lx, lz] of [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]]) {
    const [x, z] = f.toW(lx, lz);
    if ((Math.abs(x) > G.HX - 2 || Math.abs(z) > G.HZ - 2) && !(G.inLot && G.inLot(x, z))) take({ d: 0, ox: lx, oz: lz, cx: lx, cz: lz }, EDGE);
  }
  const seen = new Set();
  for (let i = Math.floor((px - rad) / CS); i <= Math.floor((px + rad) / CS); i++) for (let j = Math.floor((pz - rad) / CS); j <= Math.floor((pz + rad) / CS); j++) {
    for (const it of cells.get(key(i, j)) || []) {
      if (seen.has(it)) continue; seen.add(it);
      if (it.c) {
        const [x, z, r] = it.c; if (Math.abs(x - px) > rad + r || Math.abs(z - pz) > rad + r) continue;
        const [lx, lz] = f.toL(x, z), b = boxPt(lx, lz, hw, hl), ux = b.cx - lx, uz = b.cz - lz, ul = hyp(ux, uz) || 1, k = b.d > 0 ? Math.min(r, b.d) / ul : 0;
        take({ d: b.d - r, ox: lx + ux * k, oz: lz + uz * k, cx: b.cx, cz: b.cz }, it);
      } else if (it.seg) {
        const [a, b] = it.seg; if (Math.min(a[0], b[0]) > px + rad + it.r || Math.max(a[0], b[0]) < px - rad - it.r || Math.min(a[1], b[1]) > pz + rad + it.r || Math.max(a[1], b[1]) < pz - rad - it.r) continue;
        const [ax, az] = f.toL(a[0], a[1]), [bx, bz] = f.toL(b[0], b[1]), r = segBox(ax, az, bx, bz, hw, hl); r.d -= it.r; take(r, it);
      } else if (it.poly) {
        const bb = it.box; if (bb[0] > px + rad || bb[2] < px - rad || bb[1] > pz + rad || bb[3] < pz - rad) continue;
        take(polyGap(f, hw, hl, it.poly), it);
        if (G.inPoly(it.poly, px, pz)) take({ d: -hw, ox: 0, oz: 0, cx: 0, cz: 0 }, it);   // wholly inside
      }
    }
  }
  return done(f, best, bit);
};

// ---- buildings
const WALL = [0xf3f0e8, 0xe9dfcc, 0xdcd7cf, 0xcdbb9f, 0xeae5da, 0xbcc6ca, 0xa89a88, 0xf7f4ee, 0xd8d2c6, 0xc4c9c4];
const APT = [0xf2efe9, 0xe6ddd0, 0xd8d9d6, 0xcbb9a6, 0xe8e2d4];
const ROOF = [0x5d6670, 0x6b5242, 0x3c3f45, 0x4f5b63, 0x7b7f86, 0x8a5040, 0x4b5a4a];
const houseG = [], aptG = [], officeG = [], shopG = [], sidingG = [], roofG = [], flatG = [], signG = [], plinthG = [];
const facadeTrim = [], porchG=[], shutterG=[];
const house2G = [], office2G = [], shop2G = [];   // second faces: dark metal siding, a window band in tan tiles, a closed shutter
// a steady 0..1 for a place (the second faces and the tree kinds come from here, so the town's random numbers, and
// with them its layout, stay as they were)
const vary = (x, z, k) => { const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };
// wall quads around a footprint, UV running along the perimeter (tile tu x tv metres), with subtle ground-contact & under-eave AO
function walls(list, pts, y0, y1, tu, tv, col, vOff = 0, rng = R) {
  const pos = [], uv = []; let run = rng() * tu;
  const ccw = area(pts) > 0, tall = y1 - y0 > 0.8 && y0 < 0.5;
  const ym = tall ? Math.min(y1 - 0.2, y0 + 1.05) : null;
  const house=list===houseG||list===house2G, apt=list===aptG;
  const office=list===officeG||list===office2G, shop=list===shopG||list===shop2G;
  const modular=house||apt||office||shop;
  // UV offset is an integer number of original bays. It carries the
  // building's finish into its existing batch without a new mesh per wall.
  const design=vary(pts[0][0],pts[0][1],71);
  const style=G.noPhotos?0:house?Math.max(0,Math.floor(design*6)-1):
    apt?Math.floor(design*3):shop&&design>.45?(design>.72?3:4):0;
  // Fit complete glazed bays between corners. Retain the one original random
  // draw above for the simulation, using stable spatial variation for decor.
  const floors=modular?Math.max(1,Math.round((y1-y0)/tv)):1;
  if(modular){tv=(y1-y0)/floors;vOff=-y0/tv;}
  let front=-1, best=-1;
  if(house||apt){
    for(let i=0;i<pts.length;i++){
      const [x,z]=pts[i],[ex,ez]=pts[(i+1)%pts.length],L=hyp(ex-x,ez-z);
      if(L<3.1)continue;
      const r=(ccw?1:-1)*6/L;
      const at=net.locate((x+ex)*.5+(ez-z)*r,(z+ez)*.5-(ex-x)*r);
      const score=Math.min(16,L)+(at.kind==='road'||at.kind==='junc'?25:at.kind==='walk'?15:0);
      if(score>best){front=i;best=score;}
    }
  }
  for (let i = 0; i < pts.length; i++) {
    let a = pts[i], b = pts[(i + 1) % pts.length]; if (!ccw) { a = pts[(i + 1) % pts.length]; b = pts[i]; }
    const L = hyp(b[0] - a[0], b[1] - a[1]); if (L < 0.05) continue;
    const bays=Math.max(1,Math.round(L/tu)), bay=L/bays;
    const narrow=modular&&L<2.25;
    const u0 = modular?0:run/tu, u1 = modular?(narrow?.16:bays):(run + L)/tu;
    const band = (ya, yb) => {
      const va = vOff + ya / tv, vb = vOff + yb / tv;
      const q = [[a[0], ya, a[1], u0, va], [a[0], yb, a[1], u0, vb], [b[0], ya, b[1], u1, va], [b[0], yb, b[1], u1, vb]];
      for (const k of [0, 1, 2, 2, 1, 3]) { pos.push(q[k][0], q[k][1], q[k][2]); uv.push(q[k][3]+style*128, q[k][4]); }
    };
    if (ym === null) band(y0, y1);
    else {
      band(y0, ym);
      const eave = y1 - .48;
      if (eave > ym + .2) { band(ym, eave); band(eave, y1); }
      else band(ym, y1);
    }
    if(modular&&!narrow&&tv>1.65) {
      const dx=(b[0]-a[0])/L, dz=(b[1]-a[1])/L;
      const trim = (along,y,out,w,h,d,c) => {
        facadeTrim.push({ x:a[0]+along*dx+out*dz, y, z:a[1]+along*dz-out*dx,
          yaw:-Math.atan2(dz,dx),w,h,d,c });
      };
      const dark=list===house2G,metal=style?[0,0x423933,0x79808b,0x553a28,0x40383c][style]:dark?0x323844:0x605856;
      const shade=vary(a[0],a[1],5),entry=i===front?Math.floor(shade*bays):-1;
      if(entry>=0){
        const garage=dark&&bays>=2&&shade<.54;
        const end=y0+tv, start=bay*entry, center=start+bay/2;
        const pos=[],uv=[];
        for(const k of [0,1,2,2,1,3]){
          const u=k>>1,v=k&1,x=start+bay*u;
          pos.push(a[0]+dx*x+dz*.045,v?end:.086,a[1]+dz*x-dx*.045);uv.push(u,v);
        }
        (garage?shutterG:porchG).push(G.soup(pos,uv,0xffffff));
        trim(center,end-.05,.26,bay+.04,.115,.57,metal);
        trim(center,.083,.17,bay*.98,.154,.36,0x898684);
        for(const d of [-1,1])trim(center+d*(bay-.09)/2,(end+.12)/2,.06,.088,end-.12,.16,metal);
      }
      if(house){
        trim(.12,(y0+y1)/2,.05,.09,y1-y0,.108,dark?0x272932:0xb1aa9e);
        trim(L/2,y1-.09,.066,L,.166,.15,metal);
        for(let j=0;j<Math.min(5,floors);j++){
          if(j)trim(L/2,y0+tv*j,.024,L,.055,.065,dark?0x262a2d:0x948b7c);
          for(let k=0;k<bays;k++){
            if(!j&&k===entry)continue;
            const x=(k+.5)*bay, y=y0+tv*j;
            const sill=y+tv*(style?.234:.296),variant=vary(a[0]+k,a[1]+j,36);
            trim(x,y+tv*(style?.807:dark?.735:.77),.105,bay*(style?.68:.55),.065,.24,metal);
            trim(x,sill,.056,bay*(style?.66:.523),.056,.128,metal);
            if(variant<.21&&j>0){
              // Window planter with a small irregular crown under the sill.
              trim(x,sill-.069,.148,bay*.46,.135,.252,style===1?0x373630:0x804530);
              for(let n=0;n<3;n++)trim(x+bay*(n-1)*.135,sill+.037,.153,bay*.152,.107+.09*vary(x,y,n),.228,[0x466236,0x66853d,0x344e32][n]);
            }else if(variant>.73&&bay>3){
              // Sliding exterior sun screen kept to one side of the opening.
              trim(x-bay*.414,y+tv*.512,.051,bay*.116,tv*.55,.063,metal);
            }
          }
        }
      }
      if(apt&&L>4){
        const paint=style===1?0x506372:style===2?0x694a37:shade>.52?0x505864:0x7b7068;
        for(let j=1;j<Math.min(floors,8);j++){
          const y=y0+tv*j;
          trim(L/2,y,.33,L-.18,.165,.7,0xc8c2b7);
          trim(L/2,y+.44,.62,L-.18,style===1?.43:.69,.076,paint);
          if(style===1)trim(L/2,y+.784,.62,L-.18,.05,.076,0xb7c5cc);
          trim(L/2,y+.95,.62,L-.14,.056,.094,0x282e36);
          for(let k=0;k<=bays;k++)trim(.13+k*(L-.26)/bays,y+.52,.62,.054,.9,.079,0x333b41);
          for(let k=1;k<bays;k++)trim(k*bay,y+tv*.46,.28,.06,tv*.86,.52,0xbab9b4);
        }
      }
      if(office||shop){
        for(let j=0;j<Math.min(floors,9);j++){
          const y=y0+tv*j;
          trim(L/2,y+tv-.055,.09,L,.11,.22,0x4c555a);
          if(office)trim(L/2,y+tv*.31,.068,L,.07,.154,0x636c78);
        }
        for(let j=0;j<=bays;j++)trim(.054+(L-.108)*j/bays,(y1+y0)/2,.071,.112,y1-y0,.155,shop?0x383b3f:0x88959e);
        if(shop){
          const cafe=list===shop2G;
          const fabric=style===3?0x9c3829:style===4?0x315c45:cafe?0xb37436:0x146567;
          trim(L/2,y0+tv*.853,.31,L,.157,.64,fabric);
          trim(L/2,y0+tv*.829,.612,L,.159,.052,style?fabric:cafe?0xdf9c48:0x138280);
          if(style)trim(L/2,y0+tv*.816,.641,L,.034,.02,0xffe2b3);
        }
      }
    }
    run += L;
  }
  if (!pos.length) return;
  const g = G.soup(pos, uv, col);
  if (tall) {
    const p = g.attributes.position, c = g.attributes.color;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), ao = y <= y0 + 0.02 ? 0.54 : y >= y1 - 0.02 ? 0.59 : 1.0;
      if (ao !== 1.0) c.setXYZ(i, c.getX(i) * ao, c.getY(i) * ao, c.getZ(i) * ao);
    }
  }
  list.push(g);
}
function flatRoof(pts, y, col, parapet) {
  const pos = [], uv = [];
  try { for (const f of T.ShapeUtils.triangulateShape(pts.map(p => new T.Vector2(p[0], p[1])), [])) G.upTri(pos, uv, pts[f[0]], pts[f[1]], pts[f[2]], y, 4); } catch (e) { return; }
  if (pos.length) flatG.push(G.soup(pos, uv, col));
  if (parapet) walls(flatG, pts, y, y + parapet, 4, 4, col);
}
// minimum-area rectangle from the footprint's own edge directions
function obb(pts) {
  let best = null;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], L = hyp(b[0] - a[0], b[1] - a[1]); if (L < 0.5) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const p of pts) { const u = p[0] * ux + p[1] * uz, v = -p[0] * uz + p[1] * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const A = (u1 - u0) * (v1 - v0);
    if (!best || A < best.A) best = { A, ux, uz, u0, u1, v0, v1 };
  }
  if (!best) return null;
  const b = best, cu = (b.u0 + b.u1) / 2, cv = (b.v0 + b.v1) / 2;
  let hu = (b.u1 - b.u0) / 2, hv = (b.v1 - b.v0) / 2, ax = [b.ux, b.uz], bx = [-b.uz, b.ux];
  if (hv > hu) { [hu, hv] = [hv, hu]; [ax, bx] = [bx, [-ax[0], -ax[1]]]; }
  return { A: b.A, c: [cu * b.ux - cv * b.uz, cu * b.uz + cv * b.ux], hu, hv, ax, bx };
}
function pitched(o, y, col, wallCol, hip) {
  const e = 0.48, rise = Math.min(2.6, 0.5 * o.hv), sl = rise / o.hv, ye = y - e * sl, th = 0.13;
  const P = (u, v, h) => [o.c[0] + o.ax[0] * u + o.bx[0] * v, h, o.c[1] + o.ax[1] * u + o.bx[1] * v];
  const U = o.hu + e, V = o.hv + e, rU = hip ? Math.max(0.2, o.hu - o.hv) : U;
  const pos = [], uv = [], fPos = [], fUv = [], sw = Math.hypot(V, rise + e * sl);
  const cross = (p0, p1, p2) => { const a = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], b = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]]; return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; };
  const face = (pts, uvs, dir = [0, 1, 0], P2 = pos, U2 = uv) => {
    for (const t of pts.length === 3 ? [[0, 1, 2]] : [[0, 1, 2], [0, 2, 3]]) {
      const n = cross(pts[t[0]], pts[t[1]], pts[t[2]]), ok = n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] >= 0;
      for (const k of ok ? t : [t[0], t[2], t[1]]) { P2.push(...pts[k]); U2.push(...uvs[k]); }
    }
  };
  for (const s of [-1, 1]) {
    const a = P(-U, s * V, ye), b = P(U, s * V, ye), c = P(rU, 0, y + rise), d = P(-rU, 0, y + rise);
    const q = s > 0 ? [a, b, c, d] : [b, a, d, c], t = s > 0 ? [[-U / 2, 0], [U / 2, 0], [rU / 2, sw / 2], [-rU / 2, sw / 2]] : [[U / 2, 0], [-U / 2, 0], [-rU / 2, sw / 2], [rU / 2, sw / 2]];
    face(q, t);
    // eaves fascia (鼻隠し) & dark soffit underside (軒天) so roofs have solid 3D thickness
    const aB = P(-U, s * V, ye - th), bB = P(U, s * V, ye - th), wA = P(-o.hu, s * o.hv, ye - th), wB = P(o.hu, s * o.hv, ye - th);
    face([aB, bB, b, a], [[0, 0], [U, 0], [U, th], [0, th]], [s * o.bx[0], 0, s * o.bx[1]], fPos, fUv);
    face([aB, bB, wB, wA], [[0, 0], [U, 0], [U, e], [0, e]], [0, -1, 0], fPos, fUv);
  }
  if (hip) for (const s of [-1, 1]) {
    const a = P(s * U, -V, ye), b = P(s * U, V, ye), c = P(s * rU, 0, y + rise);
    const q = s > 0 ? [a, b, c] : [b, a, c]; face(q, [[-V / 2, 0], [V / 2, 0], [0, sw / 2]]);
    const aB = P(s * U, -V, ye - th), bB = P(s * U, V, ye - th), wA = P(s * o.hu, -o.hv, ye - th), wB = P(s * o.hu, o.hv, ye - th);
    face([aB, bB, b, a], [[0, 0], [V, 0], [V, th], [0, th]], [s * o.ax[0], 0, s * o.ax[1]], fPos, fUv);
    face([aB, bB, wB, wA], [[0, 0], [V, 0], [V, e], [0, e]], [0, -1, 0], fPos, fUv);
  }
  roofG.push(G.soup(pos, uv, col));
  // raised ridge cap tiles (棟瓦)
  if (rU > 0.15) {
    const rg = G.box(rU * 2 + 0.08, 0.13, 0.22, 0, 0, 0, 1, 1, 0x3b3f45);
    rg.rotateY(-Math.atan2(o.ax[1], o.ax[0]));
    rg.translate(o.c[0], y + rise + 0.04, o.c[1]);
    roofG.push(rg);
  }
  if (!hip) {   // gable end walls + bargeboard rake fascia (破風板)
    const tp = [], tu = [];
    for (const s of [-1, 1]) {
      const a = P(s * o.hu, -o.hv, y), b = P(s * o.hu, o.hv, y), c = P(s * o.hu, 0, y + rise);
      face([a, c, b], [[0, (y - 0.3) / 2.9], [o.hv / 4, (y + rise - 0.3) / 2.9], [o.hv / 2, (y - 0.3) / 2.9]], [s * o.ax[0], 0, s * o.ax[1]], tp, tu);
      for (const sv of [-1, 1]) {
        const r0 = P(s * U, sv * V, ye), r1 = P(s * U, 0, y + rise), r0b = P(s * U, sv * V, ye - th), r1b = P(s * U, 0, y + rise - th);
        face([r0b, r1b, r1, r0], [[0, 0], [sw / 2, 0], [sw / 2, th], [0, th]], [s * o.ax[0], 0, s * o.ax[1]], fPos, fUv);
      }
    }
    // No half-windows on triangular gable ends.
    flatG.push(G.soup(tp, tu, wallCol));
  }
  if (fPos.length) flatG.push(G.soup(fPos, fUv, 0x46484c));
}
// shops and conveniences mapped as points: the nearest footprint becomes a shop
const shopAt = new Map();
const blds = M.blds.map(b => ({ kind: b[0], lv: b[1], ht: b[2] / 10, pts: coords(b, 3) }));
// a building standing in a street, on its sidewalk or in a junction (the minor streets' widths are estimates, at
// least 4 m, and the outlines are traced by hand): its corners are moved back to just past the street's edge, and a
// wall that cuts across a street corner gets a corner of its own there, so that no wall stands on the asphalt, for
// the car, the traffic or the eye. (A corner on the street's very middle goes to the building's side)
{
  let moved = 0, added = 0;
  // where a point of a building should be instead, or null where it may stay
  const outOf = (p, cx, cz) => {
    if (G.inCourse(p[0], p[1], 2)) return null;
    const loc = G.net.locate(p[0], p[1]); if (!loc) return null;
    if (loc.kind === 'junc') {
      const q = loc.J.poly; let best = null, bd = 1e9;
      for (let i = 0; i < q.length; i++) {
        const a = q[i], b = q[(i + 1) % q.length], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1e-9;
        const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2)), x = a[0] + dx * t, z = a[1] + dz * t, d = Math.hypot(x - p[0], z - p[1]);
        if (d < bd) { bd = d; best = [x, z]; }
      }
      const ox = best[0] - p[0], oz = best[1] - p[1], L = Math.hypot(ox, oz) || 1;
      return [best[0] + ox / L * 0.25, best[1] + oz / L * 0.25];
    }
    if ((loc.kind !== 'road' && loc.kind !== 'walk') || !loc.e || loc.e.course) return null;
    const e = loc.e, [lx, lz] = G.leftOf(loc.dx, loc.dz);
    const sgn = Math.abs(loc.u) > 0.05 ? Math.sign(loc.u) : Math.sign((cx - p[0]) * lx + (cz - p[1]) * lz) || 1;
    const side = (sgn > 0 ? e.sw[0] : e.sw[1]) || 0, d = e.W / 2 + side + 0.25 - Math.abs(loc.u);
    return d > 0 ? [p[0] + lx * sgn * d, p[1] + lz * sgn * d] : null;
  };
  for (const b of blds) {
    const n = b.pts.length, cx = b.pts.reduce((a, p) => a + p[0], 0) / n, cz = b.pts.reduce((a, p) => a + p[1], 0) / n;
    // (a corner moved out of one street can land in another, or in a junction: a few times over)
    for (const p of b.pts) for (let k = 0; k < 3; k++) { const q = outOf(p, cx, cz); if (!q) break; p[0] = q[0]; p[1] = q[1]; if (!k) moved++; }
    for (let pass = 0; pass < 2; pass++) {
      const out = [];
      for (let i = 0; i < b.pts.length; i++) {
        const a = b.pts[i], c = b.pts[(i + 1) % b.pts.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); out.push(a);
        let worst = null;
        for (let s = 0.5; s < L - 0.3; s += 0.5) { const p = [a[0] + (c[0] - a[0]) * s / L, a[1] + (c[1] - a[1]) * s / L], q = outOf(p, cx, cz); if (q) { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d > 0.1 && (!worst || d > worst.d)) worst = { q, d }; } }
        if (worst) { out.push(worst.q); added++; }
      }
      b.pts = out;
    }
  }
  G.bldMoved = moved; G.bldAdded = added;
}
for (const b of blds) { b.A = Math.abs(area(b.pts)); b.c = b.pts.reduce((s, p) => [s[0] + p[0] / b.pts.length, s[1] + p[1] / b.pts.length], [0, 0]); }
for (const p of M.pois) if (/conv|super|shop|food/.test(p[0])) {
  const x = p[1] / 10, z = p[2] / 10; let best = null, bd = 30;
  for (const b of blds) { const d = G.inPoly(b.pts, x, z) ? 0 : hyp(b.c[0] - x, b.c[1] - z); if (d < bd) { bd = d; best = b; } }
  if (best) { best.shop = p[0] === 'conv' ? 'conv' : 'shop'; best.name = p[3] || ''; }
}
G.buildings = blds;
for (const b of blds) {
  const { pts, A } = b; if (pts.length < 3 || A < 6) continue;
  if (G.inCourse(b.c[0], b.c[1], 3)) { b.skip = true; continue; }
  let k = b.kind;
  if (k === 'y') k = A < 160 ? 'h' : A < 600 ? (R() < 0.6 ? 'a' : 'h') : 'p';
  if (b.shop) k = 'c';
  const fl = b.lv > 0 ? b.lv : k === 'h' ? (A < 45 ? 1 : 2) : k === 'a' ? (A < 260 ? 3 : A < 700 ? 4 : 5) : k === 'c' ? (b.shop === 'conv' ? 1 : A < 200 ? 2 : 3) : k === 'i' ? 1 : k === 'p' ? (A < 300 ? 2 : A < 1500 ? 3 : 4) : k === 'r' ? 1 : 1;
  const fh = k === 'h' ? 2.9 : k === 'a' ? 2.9 : k === 'c' ? 3.4 : k === 'i' ? 6.5 : k === 'p' ? 3.8 : k === 'g' ? 2.5 : 5.5;
  const H = b.ht > 2 ? b.ht : fl * fh + (k === 'h' ? 0.3 : 0.5);
  b.H = H; b.type = k;
  G.solidPoly(pts);
  // concrete foundation plinth (基礎) slightly proud of the walls so buildings sit solidly on the ground
  const pOut = pts.map(p => { const dx = p[0] - b.c[0], dz = p[1] - b.c[1], l = hyp(dx, dz) || 1; return [p[0] + dx / l * 0.025, p[1] + dz / l * 0.025]; });
  if (k !== 'c') walls(plinthG, pOut, -0.02, 0.32, 2, 2, 0x9b9890);
  if (k === 'h' || k === 'r') {
    const col = WALL[R() * WALL.length | 0], o = obb(pts), rect = o && A / o.A > 0.8 && pts.length <= 10 && o.hv > 1.6;
    // about a quarter are newer houses in dark metal siding (shown in its own colour)
    if (vary(b.c[0], b.c[1], 1) < 0.26) walls(house2G, pts, 0.3, H, 4, 2.9, 0xffffff, -0.3 / 2.9);
    else walls(houseG, pts, 0.3, H, 4, 2.9, col, -0.3 / 2.9);
    if (rect) pitched(o, H, ROOF[R() * ROOF.length | 0], col, R() < 0.55);
    else flatRoof(pts, H, 0xb3b1aa, 0.3);
  } else if (k === 'a') {
    walls(aptG, pts, 0.28, H, 4, 2.9, APT[R() * APT.length | 0], -0.28 / 2.9);
    flatRoof(pts, H, 0xb9b8b2, 0.65);
  } else if (k === 'c') {
    walls(plinthG, pOut, -0.02, 0.14, 2, 2, 0x8f8e88);
    // Glazed street-level market or cafe. Upper floors retain two office styles.
    walls(b.shop !== 'conv' && vary(b.c[0], b.c[1], 2) < 0.57 ? shop2G : shopG, pts, 0.12, Math.min(H, 3.6), 7.5, 3.48, 0xffffff, -0.12 / 3.48);
    if (H > 3.7) walls(vary(b.c[0], b.c[1], 3) < 0.5 ? office2G : officeG, pts, 3.6, H, 8, 3.6, 0xe9e6df, 0);
    flatRoof(pts, H, 0xb9b8b2, 0.45);
    if (b.shop === 'conv') walls(signG, pts.map(p => [p[0] + (p[0] - b.c[0]) * 0.015, p[1] + (p[1] - b.c[1]) * 0.015]), H - 0.95, H + 0.18, 6, 1.13, 0xffffff);
  } else if (k === 'i' || k === 'g') {
    walls(sidingG, pts, 0.25, H, 4, 4, k === 'g' ? 0xb8bcbe : [0xd2d6d6, 0xc0c8cc, 0xd9d2c4][R() * 3 | 0]);
    flatRoof(pts, H, 0x9a9c9c, 0.18);
  } else {
    const oc = [0xf1efe9, 0xe4e0d6, 0xd9dcdc][R() * 3 | 0];
    walls(vary(b.c[0], b.c[1], 3) < 0.5 ? office2G : officeG, pts, 0.3, H, 8, 3.8, oc, -0.3 / 3.8);
    flatRoof(pts, H, 0xb9b8b2, 0.8);
  }
}
// ---- residential infill on unmapped parcels (uses its own PRNG so G.rand and every road/traffic test stay identical)
const FR = (() => { let s = 51487; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
const infillPolys = [], infillYards = [];
{
  const special = (G.areaPolys || []).filter(a => a.k !== 'br').map(a => {
    const xs = a.pts.map(p => p[0]), zs = a.pts.map(p => p[1]);
    return { pts: a.pts, k: a.k, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
  });
  const inSpecial = (x, z) => { for (const a of special) { const b = a.box; if (x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3] && G.inPoly(a.pts, x, z)) return true; } return false; };
  const taken = [];
  let budget = 950;
  for (const e of net.edges) {
    if (budget <= 0) break;
    if (e.course || e.rank < 2 || e.rank > 3 || e.mlen < 24 || e.cls === 'service') continue;
    for (const side of [1, -1]) {
      const sw = side > 0 ? e.sw[0] : e.sw[1];
      for (let s = 12; s < e.mlen - 12 && budget > 0; s += 14.5) {
        const p = G.polyAt(e.mid, e.midCum, s), [lx, lz] = G.leftOf(p.dx, p.dz);
        const hw = 3.4 + FR() * 0.8, hd = 2.9 + FR() * 0.6, setback = e.W / 2 + sw + 2.8 + hd;
        const cx = p.x + lx * side * setback, cz = p.z + lz * side * setback;
        if (Math.abs(cx) > G.HX - 40 || Math.abs(cz) > G.HZ - 40 || G.inCourse(cx, cz, 12) || inSpecial(cx, cz)) continue;
        let near = false;
        for (const it of G.solidsNear(cx, cz)) if (it.poly) { const b = it.box; if (cx > b[0] - 9.5 && cx < b[2] + 9.5 && cz > b[1] - 9.5 && cz < b[3] + 9.5) { near = true; break; } }
        if (near || taken.some(q => hyp(cx - q[0], cz - q[1]) < 12.5)) continue;
        const ax = [p.dx, p.dz], bx = [lx * side, lz * side];
        const corners = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([u, v]) => [cx + ax[0] * u + bx[0] * v, cz + ax[1] * u + bx[1] * v]);
        let clear = true;
        for (const [qx, qz] of corners.concat([[cx, cz]])) {
          const loc = net.locate(qx, qz);
          if (loc.kind !== 'off' || (loc.e && Math.abs(loc.u) < loc.e.W / 2 + 2.6) || G.hitSolid(qx, qz, 1.4) || inSpecial(qx, qz)) { clear = false; break; }
        }
        if (!clear) continue;
        taken.push([cx, cz]); infillPolys.push(corners); budget--;
        const H = (FR() < 0.18 ? 1 : 2) * 2.9 + 0.3, col = WALL[FR() * WALL.length | 0];
        const pOut = corners.map(q2 => [q2[0] + (q2[0] - cx) * 0.01, q2[1] + (q2[1] - cz) * 0.01]);
        walls(plinthG, pOut, -0.02, 0.32, 2, 2, 0x9b9890, 0, FR);
        if (FR() < 0.32) walls(house2G, corners, 0.3, H, 4, 2.9, 0xffffff, -0.3 / 2.9, FR);
        else walls(houseG, corners, 0.3, H, 4, 2.9, col, -0.3 / 2.9, FR);
        const o = { c: [cx, cz], hu: hw, hv: hd, ax, bx: [-ax[1], ax[0]] };
        if (hd > hw) { [o.hu, o.hv] = [o.hv, o.hu]; o.ax = [bx[0], bx[1]]; o.bx = [-bx[1], bx[0]]; }
        pitched(o, H, ROOF[FR() * ROOF.length | 0], col, FR() < 0.58);
        infillYards.push({ x: p.x + lx * side * (e.W / 2 + sw + 1.5), z: p.z + lz * side * (e.W / 2 + sw + 1.5), ax, side, lx, lz });
      }
    }
  }
}
const vc = { vertexColors: true };
const convTex = G.tex(512, 64, (g, w, h) => { g.fillStyle = '#f8f8f5'; g.fillRect(0, 0, w, h); g.fillStyle = '#188c48'; g.fillRect(0, 0, w, 17); g.fillStyle = '#e5432e'; g.fillRect(0, 17, w, 6); g.fillStyle = '#1b62a6'; g.fillRect(0, h - 11, w, 11); g.fillStyle = '#1d242b'; g.font = `900 24px ${G.JP}`; g.textBaseline = 'middle'; g.fillText('コンビニ  24H', 22, 37); g.fillText('コンビニ  24H', 278, 37); });
// Avoid retaining a complete geometry for every sill, pipe or railing.
const trimScale = new T.Vector3(), trimTransform = new T.Matrix4();
G.noMirror(G.inst(new T.BoxGeometry(), G.std(0xffffff, {roughness:.77}), facadeTrim, b =>
  trimTransform.makeRotationY(b.yaw).scale(trimScale.set(b.w,b.h,b.d)).setPosition(b.x,b.y,b.z),
  {kind:'detail', tile:92, cast:false, margin:21}));
facadeTrim.length = 0;
G.noMirror(G.chunked(plinthG, G.std(0xffffff, { ...vc, map: X.concrete, roughness: 0.88 }), { cast: false }));
// Door panels occupy the street-facing bay; the wall behind remains continuous.
for(const [list,key] of [[porchG,'porch'],[shutterG,'shutter']]){
  G.chunked(list,G.mats[key]=G.std(0xffffff,{...vc,map:X[key],roughness:.67,envMapIntensity:.62}),{cast:false});
}
G.chunked(houseG, G.mats.house = G.std(0xffffff, { ...vc, map: X.house, bumpMap: X.house.bump, bumpScale: 0.015, roughnessMap: X.house.rough, roughness: 1.0, envMapIntensity: 1.2 }), { cast: true });
G.chunked(aptG, G.mats.apt = G.std(0xffffff, { ...vc, map: X.apt, bumpMap: X.apt.bump, bumpScale: 0.016, roughnessMap: X.apt.rough, roughness: 1.0, envMapIntensity: 1.2 }), { cast: true });
G.chunked(officeG, G.mats.office = G.std(0xffffff, { ...vc, map: X.office, bumpMap: X.office.bump, bumpScale: 0.014, roughnessMap: X.office.rough, roughness: 1.0, envMapIntensity: 1.3 }), { cast: true });
G.chunked(shopG, G.mats.shop = G.std(0xffffff, { ...vc, map: X.shop, roughnessMap: X.shop.rough, roughness: 1.0, envMapIntensity: 1.35 }), { cast: true });
G.chunked(house2G, G.mats.house2 = G.std(0xffffff, { ...vc, map: X.house2, bumpMap: X.house2.bump, bumpScale: 0.012, roughnessMap: X.house2.rough, roughness: 1.0, metalness: 0.25, envMapIntensity: 1.2 }), { cast: true });
G.chunked(office2G, G.mats.office2 = G.std(0xffffff, { ...vc, map: X.office2, bumpMap: X.office2.bump, bumpScale: 0.014, roughnessMap: X.office2.rough, roughness: 1.0, envMapIntensity: 1.3 }), { cast: true });
G.chunked(shop2G, G.mats.shop2 = G.std(0xffffff, { ...vc, map: X.shop2, roughnessMap: X.shop2.rough, roughness: 1.0, metalness: 0.2, envMapIntensity: 1.2 }), { cast: true });
G.chunked(sidingG, G.std(0xffffff, { ...vc, map: X.siding, roughness: 0.58, metalness: 0.22 }), { cast: true });
G.chunked(roofG, G.std(0xffffff, { ...vc, map: X.roof, bumpMap: X.roof.bump, bumpScale: 0.032, roughnessMap: X.roof.rough, roughness: 0.96, envMapIntensity: 0.9, side: T.DoubleSide }), { cast: true });
G.chunked(flatG, G.std(0xffffff, { ...vc, map: X.concrete, roughness: 0.85 }), { cast: true });
G.noMirror(G.chunked(signG, G.std(0xffffff, { ...vc, map: convTex, roughness: 0.35, emissive: G.C(0x3a3a36) }), { cast: true }));

// ---- walls, hedges and fences
const blockG = [], hedgeG = [], fenceG = [];
function wallAlong(list, a, b, h, th, tile = 2, tileV = 1, col) {
  const L = hyp(b[0] - a[0], b[1] - a[1]); if (L < 0.3) return;
  const g = G.box(L, h, th, 0, h / 2, 0, tile, tileV, col);
  { const p = g.attributes.position, c = g.attributes.color; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.05) c.setXYZ(i, c.getX(i) * 0.74, c.getY(i) * 0.74, c.getZ(i) * 0.74); }
  g.rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0])); g.translate((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2);
  list.push(g); G.solidSeg(a, b, th / 2);
}
for (const br of M.barriers) {
  const pts = coords(br, 1), kind = br[0];
  if (pts.some(p => G.inCourse(p[0], p[1], 2))) continue;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    // (a wall that reaches onto the road or into a junction anywhere along it is left out)
    const n = Math.max(1, Math.ceil(hyp(b[0] - a[0], b[1] - a[1]))); let onRoad = false;
    for (let k = 0; k <= n && !onRoad; k++) { const kd = net.locate(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n).kind; onRoad = kd === 'road' || kd === 'junc'; }
    if (onRoad) continue;
    if (kind === 'hedge') wallAlong(hedgeG, a, b, 1.0, 0.6, 1.2, 1.2);
    else if (kind === 'wall' || kind === 'retaining_wall') wallAlong(blockG, a, b, 1.2, 0.15);
    else if (kind === 'fence') wallAlong(fenceG, a, b, 1.8, 0.04, 1, 1);
  }
}
// residential frontage: a block wall or hedge on the property line, with gaps for gates and car spaces
G.parkSpots = []; G.vendSpots = [];
const nearBuilding = (x, z, r) => { for (const it of G.solidsNear(x, z)) if (it.poly) { const b = it.box; if (x > b[0] - r && x < b[2] + r && z > b[1] - r && z < b[3] + r) return true; } return false; };
for (const e of net.edges) {
  if (e.rank > 3 || e.mlen < 12 || e.course) continue;
  for (const side of [1, -1]) {
    if (side > 0 ? e.sw[0] : e.sw[1]) continue;
    const off = side * (e.W / 2 + 0.45);
    const line = G.polyOffset(e.mid, off), cum = G.polyLen(line), L = cum[cum.length - 1];
    let s = 2 + R() * 3;
    while (s < L - 3) {
      const seg = 6 + R() * 10, gap = 2.6 + R() * 2.2, s1 = Math.min(L - 2, s + seg);
      const pa = G.polyAt(line, cum, s), pb = G.polyAt(line, cum, s1), mid = G.polyAt(line, cum, (s + s1) / 2);
      const [lx, lz] = G.leftOf(mid.dx, mid.dz), out = [mid.x + lx * side * 4, mid.z + lz * side * 4];
      const loc = net.locate(out[0], out[1]);
      if (nearBuilding(out[0], out[1], 3) && loc.kind !== 'road' && loc.kind !== 'junc' && !G.hitSolid(mid.x, mid.z, 0.6)) {
        const hedge = R() < 0.18;
        // follow the polyline in short straight pieces
        for (let t = s; t < s1 - 0.2; t += 3) { const p = G.polyAt(line, cum, t), q = G.polyAt(line, cum, Math.min(s1, t + 3)); if (net.nearDrive(p.x, p.z, 1.3) || net.nearDrive(q.x, q.z, 1.3)) continue; wallAlong(hedge ? hedgeG : blockG, [p.x, p.z], [q.x, q.z], hedge ? 1.0 : 1.15 + R() * 0.25, hedge ? 0.55 : 0.15, hedge ? 1.2 : 2, hedge ? 1.2 : 1); }
        if (R() < 0.35) { const g = G.polyAt(line, cum, s1 + gap / 2); G.parkSpots.push({ x: g.x + lx * side * 2.6, z: g.z + lz * side * 2.6, yaw: Math.atan2(lx * side, lz * side) }); }
        else if (R() < 0.08) G.vendSpots.push({ x: pb.x + pb.dx * 1.2 + lx * side * 0.5, z: pb.z + pb.dz * 1.2 + lz * side * 0.5, yaw: Math.atan2(lx * side, lz * side) + PI });
      }
      s = s1 + gap;
    }
  }
}
const fenceTex = G.tex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.strokeStyle = '#3d5b45'; g.lineWidth = 3; for (let k = -64; k < 128; k += 12) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 64, 64); g.stroke(); g.beginPath(); g.moveTo(k, 64); g.lineTo(k + 64, 0); g.stroke(); } g.fillStyle = '#3d5b45'; g.fillRect(0, 0, 64, 4); }, true);
G.chunked(blockG, G.std(0xffffff, { ...vc, map: X.block, bumpMap: X.block.bump, bumpScale: 0.025, roughness: 0.88 }), { cast: true });
G.chunked(hedgeG, G.std(0xffffff, { ...vc, map: X.leaf, roughness: 0.92 }), { cast: true });
G.noMirror(G.chunked(fenceG, G.std(0xffffff, { ...vc, map: fenceTex, transparent: true, alphaTest: 0.4, side: T.DoubleSide }), {}));

// ---- instanced props, in 200 m tiles (G.inst) so tiles off screen or far away are skipped
const m4 = new T.Matrix4(), q = new T.Quaternion(), v3 = new T.Vector3(), sc = new T.Vector3(), up = new T.Vector3(0, 1, 0);
const inst = (geo, mat, list, fn, cast = true, kind = 'prop', lods = null) => G.inst(geo, mat, list, fn, { cast, kind, lods });
// trees and shrubs: photo cut-outs standing at the foot of the trunk (G.spriteTrees, textures/trees.webp). A street
// keeps one kind along its length (ginkgo, zelkova or cherry, as in Fuchu); parks, cemeteries and the rest are mixed.
// A file:// page has no photos and keeps the drawn trunk-and-crown trees
const trunks = [], crowns = [], sprites = [];
const KIND = {
  poi: [['keyaki_1', 0.35], ['ichou', 0.25], ['sakura', 0.2], ['kusunoki', 0.2]],
  pa: [['sakura', 0.35], ['keyaki_1', 0.25], ['kusunoki', 0.25], ['ichou', 0.1], ['matsu', 0.05]],
  ce: [['matsu', 0.3], ['kusunoki', 0.3], ['keyaki_1', 0.2], ['sakura', 0.2]],
  fo: [['kusunoki', 0.4], ['keyaki_1', 0.4], ['matsu', 0.2]],
  sc: [['sakura', 0.5], ['ichou', 0.25], ['keyaki_1', 0.25]],
  any: [['keyaki_1', 0.3], ['sakura', 0.25], ['kusunoki', 0.25], ['ichou', 0.15], ['matsu', 0.05]]
};
const HEIGHT = { ichou: [9, 12.5], keyaki_1: [10, 14], sakura: [6, 8.5], kusunoki: [9, 13], matsu: [4, 6.5], tsutsuji: [0.85, 1.05] };
const pickKind = (mix, r) => { for (const [k, w] of mix) if ((r -= w) < 0) return k; return mix[mix.length - 1][0]; };
const hex = (r, g, b) => (Math.min(255, r * 255 | 0) << 16) | (Math.min(255, g * 255 | 0) << 8) | Math.min(255, b * 255 | 0);
// each picture a little lighter or darker, warmer or cooler, and half of them mirrored
const sprite = (x, z, y, sp, h) => { const t = 0.9 + vary(x, z, 6) * 0.18; sprites.push({ x, z, y, sp, h, flip: vary(x, z, 7) < 0.5, c: hex(t * (0.97 + vary(x, z, 8) * 0.06), t, t * (0.95 + vary(x, z, 9) * 0.06)) }); };
// (one random draw per tree, as the drawn trees had, so everything placed after them stays where it was)
function tree(x, z, s, y = 0, kind = 'keyaki_1', scale = 1) {
  if (G.inCourse(x, z, 1)) return;
  trunks.push([x, z, y, s, 2.4 * s]); crowns.push(Object.assign([x, z, y + 2.4 * s + 1.2 * s, s * 1.4], { c: [0x4e8a3c, 0x3f7a35, 0x5f9944, 0x6e9a40, 0x55803a][R() * 5 | 0] }));
  const sp = kind === 'ichou' ? (vary(x, z, 4) < 0.5 ? 'ichou_1' : 'ichou_2') : kind, [h0, h1] = HEIGHT[kind];
  sprite(x, z, y, sp, (h0 + (h1 - h0) * vary(x, z, 5)) * scale);
  G.solidCircle(x, z, G.noPhotos ? 0.25 * s : kind === 'matsu' ? 0.22 : 0.3);
}
// a clipped azalea (only with photos)
const planters=[];
function shrub(x,z,y,e,s){
  if(G.noPhotos||G.inCourse(x,z,1))return;
  const h=.72+vary(x,z,5)*.45;
  sprite(x,z,y,'tsutsuji',h);
  G.solidCircle(x,z,.45*h/.95);
  const p=G.polyAt(e.mid,e.midCum,s);
  planters.push({x,z,y,angle:Math.atan2(p.dx,p.dz),h});
}
// the next bush along a row: 1.8 to 2.8 m on, and about one in eight left out
const nextShrub = (e, s, k) => { let n = s + 1.8 + vary(e.id, s, k) ; while (vary(e.id, n, k + 1) < 0.12) n += 1.8 + vary(e.id, n, k); return n; };
for (const p of M.pois) if (p[0] === 'tree') { const x = p[1] / 10, z = p[2] / 10, s = 0.8 + R() * 0.5; tree(x, z, s, 0, pickKind(KIND.poi, vary(x, z, 2)), 0.75 + (s - 0.8) * 0.5); }
const at = (e, s, u) => { const p = G.polyAt(e.mid, e.midCum, s), [lx, lz] = G.leftOf(p.dx, p.dz); return [p.x + lx * u, p.z + lz * u]; };
for (const e of net.edges) {
  if (e.rank < 4) continue;
  const kind = ['ichou', 'keyaki_1', 'ichou', 'sakura', 'keyaki_1'][vary(e.id, e.rank, 1) * 5 | 0];
  if (e.median) {
    for (let s = 10 + R() * 6; s < e.mlen - 10; s += 13 + R() * 4) { const [x, z] = at(e, s, -(e.W / 2 + 0.75)); tree(x, z, 0.6 + R() * 0.15, 0.15, kind, 0.7); }
    for (let s = 3; s < e.mlen - 3; s = nextShrub(e, s, 11)) { const [x, z] = at(e, s, -(e.W / 2 + 0.75)); shrub(x,z,.15,e,s); }
  }
  for (const side of [1, -1]) {
    const sw = side > 0 ? e.sw[0] : e.sw[1]; if (sw < 2) continue;
    const u = side * (e.W / 2 + sw - 0.7), row = [];
    for (let s = 8 + R() * 6; s < e.mlen - 8; s += 10 + R() * 3) { const [x, z] = at(e, s, u); tree(x, z, 0.75 + R() * 0.2, 0.15, kind); row.push(s); }
    // azaleas in the planting strip between the street trees
    for (let i = 1; i < row.length; i++) for (let s = row[i - 1] + 2.6; s < row[i] - 2.4; s = nextShrub(e, s, 13 + side)) { const [x, z] = at(e, s, u); shrub(x,z,.15,e,s); }
  }
}
// Foliage is sampled independently of the driving simulation. Low clusters
// fill out the lawn without changing the roadside or the collision index.
const verge=[];
function sprig(x,z,y,h,r) {
  if(G.noPhotos || verge.length>=11800)return;
  const warm=vary(x,z,38);
  verge.push({x,z,y:y-.027,sp:r<.62?'plume':'daisy',h,flip:warm<.5,
    c:hex(.65+.17*warm,.78+.12*r,.68+.16*warm)});
}
if(!G.noPhotos){
  for(const {k,pts} of G.areaPolys){
    if(!['pa','ce','gr','sb','fo'].includes(k))continue;
    for(let i=0;i<pts.length&&verge.length<9200;i++){
      const [x,z]=pts[i],[ex,ez]=pts[(i+1)%pts.length],dx=ex-x,dz=ez-z,L=hyp(dx,dz);
      if(L<.22)continue;
      const count=Math.ceil(Math.min(90,L*.81));
      for(let n=0;n<count;n++){
        const f=(n+vary(x,z,n))/count,r=.4+vary(z,x,n+2)*2;
        const cx=x+dx*f,cz=z+dz*f;
        let px=cx+dz*r/L,pz=cz-dx*r/L;
        if(!G.inPoly(pts,px,pz)){px=2*cx-px;pz=2*cz-pz;if(!G.inPoly(pts,px,pz))continue;}
        const loc=net.locate(px,pz);
        if(loc.kind!=='off'||loc.e&&Math.abs(loc.u)<loc.e.W/2+1.13)continue;
        const seed=vary(px,pz,5);
        for(let j=0;j<3+Math.floor(seed*4);j++){
          const a=vary(px,pz,41+j),b=vary(px,pz,52+j);
          sprig(px+(a-.5)*1.38,pz+(b-.5)*1.38,0,.14+.18*seed+.17*a,b);
          if(j===0&&verge.length<8700){
            const distance=(2.6+seed*8)/r;
            const tx=px+(px-cx)*distance,tz=pz+(pz-cz)*distance;
            if(G.inPoly(pts,tx,tz)&&net.locate(tx,tz).kind==='off')
              for(let k=0;k<7;k++)sprig(tx+vary(tx,tz,k)*2-1,tz+vary(tz,tx,k)*2-1,0,.11+.23*vary(tx,tz,k+11),b);
          }
        }
      }
    }
  }
}
// park, forest and cemetery planting; graves in tidy rows
const graves = [];
const density = { fo: 55, pa: 160, ce: 140, gr: 500, sb: 120, sc: 900, pt: 0, sp: 400 };
let treeBudget = 1900;
for (const a of G.areaPolys) {
  const d = density[a.k]; if (!d) continue;
  const A = Math.abs(area(a.pts)), n = Math.min(400, Math.round(A / d));
  const xs = a.pts.map(p => p[0]), zs = a.pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  for (let k = 0, tries = 0; k < n && tries < n * 4 && treeBudget > 0; tries++) {
    const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0);
    if (!G.inPoly(a.pts, x, z)) continue;
    const loc = net.locate(x, z); if (loc.kind !== 'off' || (loc.e && Math.abs(loc.u) < loc.e.W / 2 + 2.5)) continue;
    if (nearBuilding(x, z, 1)) continue;
    const s = 0.9 + R() * 0.9; tree(x, z, s, 0, pickKind(KIND[a.k] || KIND.any, vary(x, z, 2)), 0.8 + (s - 0.9) * 0.3); k++; treeBudget--;
  }
  if (a.k === 'ce' && graves.length < 7000) {
    const A2 = Math.min(A, 9000), cnt = Math.round(A2 / 9);
    for (let k = 0, tries = 0; k < cnt && tries < cnt * 3; tries++) {
      const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0);
      const gx = Math.round(x / 2.2) * 2.2, gz = Math.round(z / 3.2) * 3.2;
      if (!G.inPoly(a.pts, gx, gz)) continue;
      const loc = net.locate(gx, gz); if (loc.kind !== 'off' || (loc.e && Math.abs(loc.u) < loc.e.W / 2 + 2)) continue;
      graves.push([gx, gz, R()]); k++;
    }
  }
}
if (G.noPhotos) {
  const trunkGeo = T.BufferGeometryUtils.mergeBufferGeometries([
    new T.CylinderGeometry(0.095, 0.175, 1, 10).translate(0, 0.5, 0),
    new T.CylinderGeometry(0.055, 0.09, 0.55, 8).rotateZ(0.52).translate(-0.14, 1.12, 0.04),
    new T.CylinderGeometry(0.05, 0.085, 0.52, 8).rotateZ(-0.48).rotateY(1.1).translate(0.11, 1.1, -0.09)
  ]);
  inst(trunkGeo, G.std(0x5e4a3b, { roughness: 0.92 }), trunks, ([x, z, y, s, h]) => m4.compose(v3.set(x, y, z), q.setFromAxisAngle(up, (x * 5 + z * 9) % 6.28), sc.set(s, h, s)), true, 'tree');
  // organic multi-lobe smooth-shaded foliage canopy with hemispherical dome normals & self-shadow AO gradient, in
  // three levels of detail (about 1900, 480 and 120 triangles): near, middle and far
  const makeCrown = detail => {
    const lobes = [[0, 0.16, 0, 0.96], [0.64, -0.14, 0.24, 0.75], [-0.58, -0.06, -0.34, 0.78], [0.16, -0.2, -0.6, 0.7], [-0.34, 0.34, 0.46, 0.68], [0.42, 0.28, -0.32, 0.66]];
    const g = T.BufferGeometryUtils.mergeBufferGeometries(lobes.map(([x, y, z, r]) => {
      const lg = new T.IcosahedronGeometry(r, detail).toNonIndexed(), p = lg.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
        const h = Math.sin(vx * 7.3 + vy * 11.7 + vz * 9.1 + x * 3.7) * 43758.5;
        const k = 0.88 + (h - Math.floor(h)) * 0.22;
        p.setXYZ(i, vx * k + x, vy * k * 0.88 + y, vz * k + z);
      }
      lg.computeVertexNormals(); lg.deleteAttribute('uv'); return lg;
    }));
    const p = g.attributes.position, n = g.attributes.normal, uvs = new Float32Array(p.count * 2), cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      // blend smooth outward dome normal with local normal so foliage catches lush volumetric sunlight without harsh dark triangles
      let dx = vx, dy = vy + 0.68, dz = vz; const dl = hyp(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
      let nx = dx * 0.76 + n.getX(i) * 0.24, ny = dy * 0.76 + n.getY(i) * 0.24, nz = dz * 0.76 + n.getZ(i) * 0.24;
      const nl = hyp(nx, ny, nz) || 1; n.setXYZ(i, nx / nl, ny / nl, nz / nl);
      uvs[i * 2] = (vx + vz * 0.4) * 0.95; uvs[i * 2 + 1] = (vy + vz * 0.6) * 0.95;
      const ao = Math.max(0.58, Math.min(1.12, 0.84 + vy * 0.24 + (hyp(vx, vz) - 0.6) * 0.14));
      cols[i * 3] = ao * 0.98; cols[i * 3 + 1] = ao * 1.02; cols[i * 3 + 2] = ao * 0.92;
    }
    g.setAttribute('uv', new T.BufferAttribute(uvs, 2));
    g.setAttribute('color', new T.BufferAttribute(cols, 3));
    return g;
  };
  const crownLods = [2, 1, 0].map(makeCrown), crownGeo = crownLods[0];
  G.crownGeo = crownGeo; G.crownLods = crownLods; G.trunkGeo = trunkGeo;
  inst(crownGeo, G.std(0xffffff, { map: X.leaf, vertexColors: true, roughness: 0.86, envMapIntensity: 0.55 }), crowns, ([x, z, y, s]) => m4.compose(v3.set(x, y, z), q.setFromAxisAngle(up, (x * 7 + z * 3) % 6.28), sc.set(s, s * 0.88, s)), true, 'tree', crownLods);
  inst(new T.CircleGeometry(1.45, 14).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: X.shadow, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), trunks, ([x, z, y, s]) => m4.compose(v3.set(x, y + 0.018, z), q.identity(), sc.set(s * 1.35, 1, s * 1.35)), false, 'tree');
} else {
  // garden trees for infill yards and leafy sakura/pine rows along park-cemetery avenues (using FR so G.rand is untouched)
  for (const yd of infillYards) {
    if (FR() < 0.68) {
      const tx = yd.x + yd.ax[0] * (FR() - 0.5) * 3.4, tz = yd.z + yd.ax[1] * (FR() - 0.5) * 3.4;
      const loc = net.locate(tx, tz);
      if (loc.kind === 'off' && (!loc.e || Math.abs(loc.u) > loc.e.W / 2 + 1.4)) {
        const sp = ['matsu', 'sakura', 'tsutsuji', 'keyaki_1'][FR() * 4 | 0];
        sprite(tx, tz, 0, sp, sp === 'tsutsuji' ? 0.9 : sp === 'matsu' ? 4.4 + FR() * 1.3 : 6.2 + FR() * 1.8);
      }
    }
  }
  const ceAreas = (G.areaPolys || []).filter(a => a.k === 'ce');
  if (ceAreas.length) {
    const inCe = (x, z) => ceAreas.some(a => G.inPoly(a.pts, x, z));
    let ceBudget = 320;
    for (const e of net.edges) {
      if (ceBudget <= 0 || e.course || e.mlen < 22 || e.rank > 4) continue;
      const mid = G.polyAt(e.mid, e.midCum, e.mlen / 2);
      if (!inCe(mid.x, mid.z)) continue;
      for (const side of [1, -1]) {
        const u = side * (e.W / 2 + (side > 0 ? e.sw[0] : e.sw[1]) + 1.8);
        for (let s = 8; s < e.mlen - 8 && ceBudget > 0; s += 13.5) {
          const [tx, tz] = at(e, s, u), loc = net.locate(tx, tz);
          if (loc.kind !== 'off' || (loc.e && Math.abs(loc.u) < loc.e.W / 2 + 1.5) || !inCe(tx, tz)) continue;
          const sp = ['sakura', 'kusunoki', 'matsu', 'keyaki_1'][vary(tx, tz, 3) * 4 | 0];
          sprite(tx, tz, 0, sp, sp === 'matsu' ? 4.8 : sp === 'sakura' ? 6.8 : 9.6);
          if (FR() < 0.55) { const [sx, sz] = at(e, s + 4.5, u * 0.92); if (net.locate(sx, sz).kind === 'off') sprite(sx, sz, 0, 'tsutsuji', 0.9); }
          ceBudget--;
        }
      }
    }
  }
  // Keep species grouped along an avenue. Scatter blossoms in soft bands
  // and vary silhouette and colour within the rows instead of changing scale alone.
  const wells=[], stems=[];
  for(const t of planters){
    for(const d of [-1,1]){
      const a=t.angle+d*.45,r=.61*t.h;
      sprig(t.x+d*Math.sin(a)*r,t.z+d*Math.cos(a)*r,t.y+.024,.23+.1*t.h,.88);
    }
  }
  G.noMirror(G.inst(new T.BoxGeometry(1.02,.085,1.7),G.std(0x534039,{map:X.earth,roughness:.98}),planters,t=>
    m4.compose(v3.set(t.x,t.y+.021,t.z),q.setFromAxisAngle(up,t.angle),sc.set(1,1,t.h)),
    {kind:'detail',tile:88,margin:4,cast:false}));
  for(const t of sprites){
    const {x,z,y,h}=t, r=vary(x,z,12),patch=vary(Math.floor(x/33),Math.floor(z/33),35);
    if(t.sp==='tsutsuji'){
      t.y-=.062;
      if(patch<.36||r<.14)t.sp='azalea';
      else if(r>.51)t.sp='nandina';
    }else{
      if(t.sp==='sakura'&&r<.83)t.sp='blossom';
      else if(t.sp!=='matsu'&&r>.91)t.sp='maple';
      else if(t.sp==='keyaki_1'&&r<.67)t.sp='zelkova';
      else if(t.sp==='kusunoki'&&r<.72)t.sp='camphor';
      else if(t.sp.startsWith('ichou')&&patch<.28)t.sp='zelkova';
      if(t.sp==='zelkova') t.c=0xbed8cb;
      const radius=Math.min(.235,.096+h*.012);
      stems.push({x,z,y,h,radius,c:r<.4?0x58473c:0x493d31});
      if(y>0)wells.push(t);
    }
    if(h>2&&(y>0||r<.7)){
      for(let j=0;j<7;j++){
        const a=j*2.4+r, d=(y>0?.28:.43)*(1+.7*vary(x,z,j));
        sprig(x+Math.cos(a)*d,z+Math.sin(a)*d,y,.2+.24*vary(x,z,37+j),vary(x,z,19+j));
      }
    }
  }
  G.spriteTrees(sprites);
  G.noMirror(G.spriteTrees(verge,{kind:'verge',cast:false,tile:58,margin:3}));
  // True near-field trunk and planting beds make the feet solid in oblique views.
  const bark=new T.CylinderGeometry(.54,1,1,7).translate(0,.5,0);
  G.noMirror(G.inst(bark,G.std(0xffffff,{roughness:.93}),stems,t=>
    m4.compose(v3.set(t.x,t.y,t.z),q.identity(),sc.set(t.radius,t.h*.375,t.radius)),
    {kind:'detail',tile:88,margin:6,cast:false}));
  G.noMirror(G.inst(new T.CylinderGeometry(.58,.6,.054,12),G.std(0x574336,{roughness:1}),wells,t=>
    m4.makeTranslation(t.x,t.y+.004,t.z),{kind:'detail',tile:88,margin:4,cast:false}));
  // a soft shade under each crown or shrub, for when shadows are off or far away
  inst(new T.PlaneGeometry(2.9,2.9).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: X.shadow, transparent: true, opacity: 0.64, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), sprites, t => { const r = t.h * G.TREE_ATLAS[t.sp][4] * (t.h<2 ? .57 : .47) / 1.45; return m4.compose(v3.set(t.x, (t.y || 0) + 0.018, t.z), q.identity(), sc.set(r, 1, r)); }, false, 'tree');
}
G.noMirror(inst(new T.BoxGeometry(0.75, 1.25, 0.32).translate(0, 0.62, 0), G.std(0x8f918f, { roughness: 0.4, metalness: 0.1 }), graves, ([x, z, r]) => m4.compose(v3.set(x, 0, z), q.setFromAxisAngle(up, r < 0.5 ? 0 : 0.02), sc.set(1, 0.85 + r * 0.4, 1)), false));
G.noMirror(inst(new T.BoxGeometry(1.6, 0.25, 2.0).translate(0, 0.12, 0.3), G.std(0xb5b2aa, { map: X.concrete }), graves, ([x, z]) => m4.compose(v3.set(x, 0, z), q.identity(), sc.set(1, 1, 1)), false));

// ---- utility poles (電柱) along minor roads, with sagging wires
const poles = [], arms = [], trans = [], wire = [];
for (const e of net.edges) {
  if (e.rank > 4 || e.mlen < 25 || e.cls === 'service' || e.course) continue;
  const side = (e.id % 2) ? 1 : -1, sw = side > 0 ? e.sw[0] : e.sw[1];
  const u = side * (sw ? e.W / 2 + sw - 0.45 : e.W / 2 + 0.3);
  let prev = null, c = 0;
  for (let s = 6 + R() * 8; s < e.mlen - 6; s += 28 + R() * 6) {
    const p = G.polyAt(e.mid, e.midCum, s), [lx, lz] = G.leftOf(p.dx, p.dz), x = p.x + lx * u, z = p.z + lz * u;
    if (G.hitSolid(x, z, 0.25) || net.nearDrive(x, z, 1.45)) { prev = null; continue; }
    poles.push([x, z]); arms.push([x, z, Math.atan2(p.dx, p.dz)]); G.solidCircle(x, z, 0.22);
    (G.poleSpots = G.poleSpots || []).push({ x, z, rx: -lx * side, rz: -lz * side });
    if (c++ % 3 === 1) trans.push([x - lx * side * 0.45, z - lz * side * 0.45]);
    if (prev) for (const [o, y] of [[-0.6, 9.3], [0, 9.3], [0.6, 9.3], [0, 7.4]]) {
      for (let k = 0; k < 4; k++) {
        const f0 = k / 4, f1 = (k + 1) / 4, sag = f => 0.45 * 4 * f * (1 - f);
        wire.push(prev[0] + (x - prev[0]) * f0 + lx * o, y - sag(f0), prev[1] + (z - prev[1]) * f0 + lz * o, prev[0] + (x - prev[0]) * f1 + lx * o, y - sag(f1), prev[1] + (z - prev[1]) * f1 + lz * o);
      }
    }
    prev = [x, z];
  }
}
// spun-concrete poles: the photo about 2 m to a repeat up the 10.3 m pole, once round it
X.pole.repeat.set(1, 5);
const poleM = G.std(0xe4e3dc, { map: X.pole, bumpMap: X.pole.bump, bumpScale: 0.008, roughness: 0.86 });
inst(new T.CylinderGeometry(0.14, 0.2, 1, 10), poleM, poles, ([x, z]) => m4.compose(v3.set(x, 5.15, z), q.identity(), sc.set(1, 10.3, 1)));
inst(new T.BoxGeometry(1.6, 0.1, 0.1), G.std(0x6e6d68, { metalness: 0.4, roughness: 0.6 }), arms, ([x, z, a]) => m4.compose(v3.set(x, 9.2, z), q.setFromAxisAngle(up, a + PI / 2), sc.set(1, 1, 1)));
inst(new T.CylinderGeometry(0.32, 0.32, 0.9, 12), G.std(0x8d9296, { metalness: 0.5, roughness: 0.45 }), trans, ([x, z]) => m4.compose(v3.set(x, 7.9, z), q.identity(), sc.set(1, 1, 1)));
{ const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(wire, 3)); scene.add(new T.LineSegments(g, new T.LineBasicMaterial({ color: G.C(0x26272a) }))); }

// ---- vending machines (photorealistic front face + clean painted metal cabinet), bus stops, test-centre gate, station sign
const vend = G.vendSpots.concat(M.pois.filter(p => p[0] === 'vend').map(p => ({ x: p[1] / 10, z: p[2] / 10, yaw: R() * 6 }))).filter(v => !G.inCourse(v.x, v.z, 2));
const vendSideM = G.std(0xffffff, { roughness: 0.32, metalness: 0.16 }), vendFrontM = G.std(0xffffff, { map: X.vendFront, roughness: 0.26, emissive: G.C(0x282a2c), emissiveMap: X.vendFront, emissiveIntensity: 0.38 });
G.vendMats = [vendSideM, vendSideM, vendSideM, vendSideM, vendFrontM, vendSideM];
inst(new T.BoxGeometry(0.98, 1.86, 0.74).translate(0, 0.93, 0), G.vendMats, vend.map(v => Object.assign([v.x, v.z, v.yaw], { c: [0xf4f5f6, 0xf4f5f6, 0xd82a32, 0x2466ba][R() * 4 | 0] })), ([x, z, a]) => m4.compose(v3.set(x, 0, z), q.setFromAxisAngle(up, a), sc.set(1, 1, 1)));
for (const v of vend) G.solidCircle(v.x, v.z, 0.55);
const signTex = (text, bg, fg, w = 512, h = 128, size = 64) => G.tex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = `800 ${size}px ${G.JP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4); }, false);
const busTex = G.tex(128, 128, (g) => { g.fillStyle = '#f4f4f0'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.fillStyle = '#1d5fa8'; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `900 30px ${G.JP}`; g.textAlign = 'center'; g.fillText('バス', 64, 58); g.font = `700 18px ${G.JP}`; g.fillText('のりば', 64, 86); }, false);
const busM = G.std(0xffffff, { map: busTex, roughness: 0.5 }), postM = G.std(0x9ca1a5, { metalness: 0.6, roughness: 0.4 });
for (const p of M.pois) if (p[0] === 'bus') {
  const x = p[1] / 10, z = p[2] / 10, loc = net.locate(x, z);
  if (G.inCourse(x, z, 2)) continue;
  if (loc.kind === 'road' || loc.kind === 'junc' || net.nearDrive(x, z, 1.6)) continue;
  G.add(new T.CylinderGeometry(0.04, 0.04, 2.3, 8), postM, x, 1.15, z).castShadow = true;
  const d = G.add(new T.CylinderGeometry(0.32, 0.32, 0.04, 24).rotateX(PI / 2), busM, x, 2.4, z); if (loc.e) d.rotation.y = G.face(loc.dx, loc.dz);
  G.solidCircle(x, z, 0.15);
}
for (const m of M.marks) {
  const pts = coords(m, 4), cx = m[2] / 10, cz = m[3] / 10;
  if (m[0] !== 'test') continue;
  // gate sign on the side facing the nearest road
  let best = null, bd = 1e9;
  for (const p of pts) { const loc = net.locate(p[0], p[1]); if (loc.e && Math.abs(loc.u) < loc.e.W / 2 + 25) { const d = Math.abs(loc.u); if (d < bd && loc.e.rank >= 3 && !loc.e.course) { bd = d; best = { p, loc }; } } }
  if (!best) continue;
  const { p, loc } = best, [lx, lz] = G.leftOf(loc.dx, loc.dz), sgn = loc.u > 0 ? 1 : -1, off = loc.e.W / 2 + (sgn > 0 ? loc.e.sw[0] : loc.e.sw[1]) + 1.2;
  const sx = p[0] - lx * (loc.u - sgn * off), sz = p[1] - lz * (loc.u - sgn * off);
  const g = new T.Group(); g.position.set(sx, 0, sz); g.rotation.y = Math.atan2(-lx * sgn, -lz * sgn) + PI; scene.add(g);
  const stone = new T.Mesh(new T.BoxGeometry(4.6, 1.5, 0.5).translate(0, 0.75, 0), G.std(0x8d8a84, { map: X.concrete })); stone.castShadow = true; g.add(stone);
  const pl = new T.Mesh(new T.PlaneGeometry(4.2, 0.9), G.std(0xffffff, { map: signTex(m[1] || '運転免許試験場', '#eceae4', '#1d1f22', 1024, 200, 110), roughness: 0.5 })); pl.position.set(0, 0.85, 0.26); g.add(pl);
  G.solidCircle(sx, sz, 2.4);
  G.testCenter = { x: cx, z: cz, gate: [sx, sz], name: m[1] };
}
for (const p of M.pois) if (p[0] === 'station') {
  const x = p[1] / 10, z = p[2] / 10;
  const g = new T.Group(); g.position.set(x, 0, z); scene.add(g);
  for (const s of [-1, 1]) { const post = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 3.2, 8), postM); post.position.set(s * 1.3, 1.6, 0); g.add(post); }
  const pl = new T.Mesh(new T.BoxGeometry(3.0, 0.75, 0.08), G.std(0xffffff, { map: signTex(`${p[3]} 駅`, '#ffffff', '#1d1f22', 512, 128, 72) })); pl.position.y = 3.0; g.add(pl);
  G.station = { x, z, name: p[3] };
}
for (const pts of infillPolys) G.solidPoly(pts);
// ---- the three kinds of place on the way to the supermarket, told apart at a glance: in front of the houses a
// mailbox on a post or a bicycle left by the gate (residential streets); along the shopping streets an awning over
// each shop's front (the supermarket's car park has its own guide lines and cart shelter: lot.js)
{
  const mail = [], mailRed = [], bike = [], bikeCol = [], awn = [];
  const box = (w, h, d, x, y, z, yaw, list) => { const g = new T.BoxGeometry(w, h, d); g.rotateY(yaw); g.translate(x, y, z); list.push(G.prep(g)); };
  for (const ln of net.lanes) {
    const e = ln.e; if (e.course || e.rank > 3 || ln.k !== ln.n - 1 || ln.len < 30) continue;
    for (let s = 8 + vary(ln.id, 1, 3) * 20; s < ln.len - 8; s += 26 + vary(ln.id, s, 4) * 18) {
      const p = G.polyAt(ln.pts, ln.cum, s), [lx, lz] = G.leftOf(p.dx, p.dz), side = (ln.dir > 0 ? e.sw[0] : e.sw[1]) || 0, off = e.lw / 2 + side + 0.55 + (e.W / 2 - Math.abs(ln.u) - e.lw / 2);
      const x = p.x + lx * off, z = p.z + lz * off, yaw = G.face(p.dx, p.dz), r = vary(x, z, 9);
      if (r > 0.75 || G.inCourse(x, z, 3)) continue;
      const loc = net.locate(x, z); if (loc.kind === 'road' || loc.kind === 'junc' || net.nearDrive(x, z, 0.9) || G.hitSolid(x, z, 0.45) || !nearBuilding(x, z, 3.5)) continue;
      if (r < 0.42) {
        // a mailbox on its post, by the gate (dark red, grey or white)
        box(0.06, 1.0, 0.06, x, 0.5, z, yaw, mail); box(0.38, 0.32, 0.24, x, 1.12, z, yaw, r < 0.16 ? mailRed : mail);
        G.solidCircle(x, z, 0.22);
      } else {
        // a bicycle left standing by the gate, along the street
        const c = Math.cos(yaw), sn = Math.sin(yaw), at = (a, h) => [x - sn * a, h, z - c * a];
        for (const a of [-0.52, 0.52]) { const g = new T.TorusGeometry(0.32, 0.028, 6, 18); g.rotateY(yaw + PI / 2); g.translate(...at(a, 0.33)); bike.push(G.prep(g)); }
        const bar = (a0, h0, a1, h1) => { const [x0, y0, z0] = at(a0, h0), [x1, y1, z1] = at(a1, h1), L = Math.hypot(x1 - x0, y1 - y0, z1 - z0), g = new T.CylinderGeometry(0.022, 0.022, L, 5); const m4 = new T.Matrix4().lookAt(new T.Vector3(x0, y0, z0), new T.Vector3(x1, y1, z1), new T.Vector3(0, 1, 0)); g.rotateX(PI / 2); g.applyMatrix4(m4); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); bikeCol.push(G.prep(g)); };
        bar(-0.52, 0.33, 0, 0.36); bar(0, 0.36, 0.45, 0.8); bar(-0.52, 0.33, -0.15, 0.82); bar(-0.15, 0.82, 0.45, 0.8); bar(0.52, 0.33, 0.45, 0.8); bar(-0.15, 0.82, -0.1, 0.95); bar(0.45, 0.8, 0.42, 1.0);
        G.solidCircle(x, z, 0.35);
      }
    }
  }
  // shop fronts: an awning over the side of each shop that faces a street
  for (const b of blds) {
    if (b.type !== 'c' || b.skip || b.pts.length < 3) continue;
    let best = null;
    for (let i = 0; i < b.pts.length; i++) {
      const a = b.pts[i], c = b.pts[(i + 1) % b.pts.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 3) continue;
      const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2; let nx = -(c[1] - a[1]) / L, nz = (c[0] - a[0]) / L;
      if ((mx - b.c[0]) * nx + (mz - b.c[1]) * nz < 0) { nx = -nx; nz = -nz; }
      const k = net.locate(mx + nx * 2.5, mz + nz * 2.5).kind; if ((k === 'road' || k === 'walk') && (!best || L > best.L)) best = { mx, mz, nx, nz, L, yaw: Math.atan2(c[0] - a[0], c[1] - a[1]) };
    }
    if (!best) continue;
    const w = Math.min(best.L - 0.6, 9), g = new T.BoxGeometry(w, 0.06, 1.1); g.rotateX(-0.28); g.rotateY(best.yaw + PI / 2); g.translate(best.mx + best.nx * 0.55, 2.75, best.mz + best.nz * 0.55);
    awn.push(G.prep(g, [0x2f7a52, 0xa8322b, 0x2d4f8f, 0xd2902a][Math.floor(vary(best.mx, best.mz, 7) * 4)]));
  }
  if (mail.length) G.noMirror(G.chunked(mail, G.std(0x5b5d60, { roughness: 0.55, metalness: 0.3 }), { cast: true }));
  if (mailRed.length) G.noMirror(G.chunked(mailRed, G.std(0x8e2a26, { roughness: 0.5, metalness: 0.2 }), { cast: true }));
  if (bike.length) G.noMirror(G.chunked(bike, G.std(0x1d1f22, { roughness: 0.7 }), { cast: true }));
  if (bikeCol.length) G.noMirror(G.chunked(bikeCol, G.std(0xb9bcc0, { roughness: 0.4, metalness: 0.6 }), { cast: true }));
  if (awn.length) G.noMirror(G.chunked(awn, G.std(0xffffff, { vertexColors: true, roughness: 0.8, side: T.DoubleSide }), { cast: true }));
  G.decorCount = { mail: mail.length / 2 + mailRed.length, bike: bike.length / 2, awn: awn.length };
}
}
