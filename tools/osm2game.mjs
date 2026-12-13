// OpenStreetMap (Overpass JSON) -> compact game map script (maps/<key>.js).
// usage:
//   node tools/osm2game.mjs <raw.osm.json> <out.js> <key> <lat0> <lon0> <halfX m> [halfZ m] [--title "..."] [--svg out.svg]
// The crop is a rectangle centred on lat0/lon0. x grows east, z grows south (three.js ground plane).
// Map data (c) OpenStreetMap contributors, ODbL 1.0. Keep the attribution in the game.
import fs from 'node:fs';

const args = process.argv.slice(2), opt = {}, pos = [];
for (let i = 0; i < args.length; i++) { if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[++i]; else pos.push(args[i]); }
const [inPath, outPath, key, lat0s, lon0s, hxs, hzs] = pos;
if (!inPath || !outPath || !key || !hxs) { console.error('usage: node tools/osm2game.mjs raw.json out.js key lat0 lon0 halfX [halfZ] [--title t] [--svg f]'); process.exit(1); }
const lat0 = +lat0s, lon0 = +lon0s, HX = +hxs, HZ = +(hzs || hxs);
const phi = lat0 * Math.PI / 180;
const MLAT = 111132.92 - 559.82 * Math.cos(2 * phi) + 1.175 * Math.cos(4 * phi);
const MLON = 111412.84 * Math.cos(phi) - 93.5 * Math.cos(3 * phi);
const proj = n => [(n.lon - lon0) * MLON, -(n.lat - lat0) * MLAT];

const raw = JSON.parse(fs.readFileSync(inPath, 'utf8'));
const N = new Map(), W = new Map(), REL = [];
for (const e of raw.elements) {
  if (e.type === 'node') { const o = N.get(e.id); if (!o || (!o.tags && e.tags)) N.set(e.id, e); }
  else if (e.type === 'way') W.set(e.id, e);
  else REL.push(e);
}
const inside = ([x, z], m = 0) => Math.abs(x) <= HX - m && Math.abs(z) <= HZ - m;

// ---- clipping helpers
function clipSeg(p, q) { // Liang-Barsky against the crop rectangle -> [t0,t1] or null
  let t0 = 0, t1 = 1; const dx = q[0] - p[0], dz = q[1] - p[1];
  for (const [pp, qq] of [[-dx, p[0] + HX], [dx, HX - p[0]], [-dz, p[1] + HZ], [dz, HZ - p[1]]]) {
    if (pp === 0) { if (qq < 0) return null; continue; }
    const r = qq / pp;
    if (pp < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
  }
  return [t0, t1];
}
let synth = -1; const SYN = new Map();
function clipLine(ids) { // -> runs of {id, p}; boundary points get synthetic ids
  const pts = ids.map(id => N.get(id)).filter(Boolean).map(n => ({ id: n.id, p: proj(n) }));
  const runs = []; let cur = null;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], c = clipSeg(a.p, b.p);
    if (!c) { if (cur) { runs.push(cur); cur = null; } continue; }
    const at = t => [a.p[0] + (b.p[0] - a.p[0]) * t, a.p[1] + (b.p[1] - a.p[1]) * t];
    if (!cur) { cur = []; if (c[0] > 0) { const id = synth--; SYN.set(id, at(c[0])); cur.push({ id, p: at(c[0]) }); } else cur.push(a); }
    if (c[1] < 1) { const id = synth--; SYN.set(id, at(c[1])); cur.push({ id, p: at(c[1]) }); runs.push(cur); cur = null; }
    else cur.push(b);
  }
  if (cur) runs.push(cur);
  return runs.filter(r => r.length >= 2);
}
function clipPoly(pts) { // Sutherland-Hodgman against the rectangle
  const edges = [[p => p[0] >= -HX, (a, b) => { const t = (-HX - a[0]) / (b[0] - a[0]); return [-HX, a[1] + (b[1] - a[1]) * t]; }],
    [p => p[0] <= HX, (a, b) => { const t = (HX - a[0]) / (b[0] - a[0]); return [HX, a[1] + (b[1] - a[1]) * t]; }],
    [p => p[1] >= -HZ, (a, b) => { const t = (-HZ - a[1]) / (b[1] - a[1]); return [a[0] + (b[0] - a[0]) * t, -HZ]; }],
    [p => p[1] <= HZ, (a, b) => { const t = (HZ - a[1]) / (b[1] - a[1]); return [a[0] + (b[0] - a[0]) * t, HZ]; }]];
  let out = pts;
  for (const [ins, cut] of edges) {
    const inp = out; out = [];
    for (let i = 0; i < inp.length; i++) {
      const a = inp[i], b = inp[(i + 1) % inp.length];
      if (ins(b)) { if (!ins(a)) out.push(cut(a, b)); out.push(b); } else if (ins(a)) out.push(cut(a, b));
    }
    if (!out.length) break;
  }
  return out;
}
const area = pts => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const ringOf = ids => { const p = ids.map(id => N.get(id)).filter(Boolean).map(proj); if (p.length > 1 && p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1]) p.pop(); return p; };
// multipolygon outers: join open member ways into closed rings
function outerRings(rel) {
  const segs = rel.members.filter(m => m.type === 'way' && (m.role === 'outer' || m.role === '')).map(m => W.get(m.ref)).filter(Boolean).map(w => w.nodes.slice());
  const rings = [];
  while (segs.length) {
    let ring = segs.shift();
    let grew = true;
    while (ring[0] !== ring[ring.length - 1] && grew) {
      grew = false;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i], end = ring[ring.length - 1];
        if (s[0] === end) { ring = ring.concat(s.slice(1)); } else if (s[s.length - 1] === end) { ring = ring.concat(s.slice(0, -1).reverse()); }
        else if (s[s.length - 1] === ring[0]) { ring = s.slice(0, -1).concat(ring); } else if (s[0] === ring[0]) { ring = s.slice(1).reverse().concat(ring); }
        else continue;
        segs.splice(i, 1); grew = true; break;
      }
    }
    if (ring[0] === ring[ring.length - 1]) rings.push(ring);
  }
  return rings;
}

// ---- node index shared by roads and rails
const idx = new Map(), P = [];
const index = (id, p) => { if (idx.has(id)) return idx.get(id); const k = P.length / 2; P.push(Math.round(p[0] * 10), Math.round(p[1] * 10)); idx.set(id, k); return k; };

const DRIVE = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);
const num = v => { const n = parseFloat(v); return isFinite(n) ? n : undefined; };
const roads = [], rails = [], water = [], barriers = [];
for (const w of W.values()) {
  const t = w.tags || {};
  if (DRIVE.has(t.highway) && t.area !== 'yes' && !/^(private|no)$/.test(t.access || '') && !/^(parking_aisle|drive-through|driveway|emergency_access)$/.test(t.service || '')) {
    for (const run of clipLine(w.nodes)) {
      const r = { h: t.highway, ids: run.map(o => index(o.id, o.p)) };
      if (t.name) r.n = t.name;
      if (t.ref) r.ref = t.ref;
      const ln = num(t.lanes), lf = num(t['lanes:forward']), lb = num(t['lanes:backward']);
      if (ln) r.l = ln; if (lf) r.lf = lf; if (lb) r.lb = lb;
      const ow = t.oneway; if (/^(yes|1|true)$/.test(ow || '') || t.junction === 'roundabout') r.o = 1; else if (ow === '-1') r.o = -1;
      const ms = num(t.maxspeed); if (ms) r.m = ms;
      const wd = num(t.width); if (wd) r.w = wd;
      const sw = t.sidewalk || t['sidewalk:both'] || (t['sidewalk:left'] && t['sidewalk:right'] ? (t['sidewalk:left'] !== 'no' ? (t['sidewalk:right'] !== 'no' ? 'both' : 'left') : (t['sidewalk:right'] !== 'no' ? 'right' : 'no')) : '');
      if (sw) r.sw = sw;
      if (t.bridge && t.bridge !== 'no') r.br = 1;
      if (t.tunnel && t.tunnel !== 'no') r.tu = 1;
      if (num(t.layer)) r.ly = num(t.layer);
      if (t.service) r.sv = t.service;
      roads.push(r);
    }
  } else if (/^(rail|light_rail|subway|narrow_gauge)$/.test(t.railway || '')) {
    for (const run of clipLine(w.nodes)) { const r = { ids: run.map(o => index(o.id, o.p)) }; if (t.service) r.sv = t.service; if (t.bridge && t.bridge !== 'no') r.br = 1; if (t.name) r.n = t.name; rails.push(r); }
  } else if (/^(river|stream|canal|ditch|drain)$/.test(t.waterway || '') && !w.nodes.every((id, i, a) => i === 0 || id !== a[0])) {
    // closed waterways are areas, handled below
  } else if (/^(river|stream|canal|ditch|drain)$/.test(t.waterway || '')) {
    for (const run of clipLine(w.nodes)) water.push([t.waterway === 'river' ? 8 : t.waterway === 'stream' || t.waterway === 'canal' ? 3 : 1.2, ...run.flatMap(o => [Math.round(o.p[0] * 10), Math.round(o.p[1] * 10)])]);
  } else if (/^(hedge|fence|wall|retaining_wall|guard_rail)$/.test(t.barrier || '')) {
    for (const run of clipLine(w.nodes)) barriers.push([t.barrier, ...run.flatMap(o => [Math.round(o.p[0] * 10), Math.round(o.p[1] * 10)])]);
  }
}

// ---- node flags on the road/rail graph
const flags = {};
for (const [id, k] of idx) {
  if (id < 0) { flags[k] = (flags[k] || '') + 'e'; continue; }
  const t = N.get(id)?.tags; if (!t) continue;
  let f = '';
  if (t.highway === 'traffic_signals') f += 's';
  if (t.highway === 'stop') f += 'k';
  if (t.highway === 'give_way') f += 'g';
  if (t.highway === 'crossing' || t.crossing) f += t.crossing === 'traffic_signals' ? 'C' : t.crossing === 'unmarked' || t.crossing === 'no' ? '' : 'c';
  if (t.railway === 'level_crossing') f += 'l';
  if (f) flags[k] = f;
}

// ---- buildings
const KIND = { house: 'h', detached: 'h', residential: 'h', semidetached_house: 'h', terrace: 'h', bungalow: 'h', apartments: 'a', dormitory: 'a',
  commercial: 'c', retail: 'c', office: 'c', hotel: 'c', supermarket: 'c', kiosk: 'c', industrial: 'i', warehouse: 'i', factory: 'i', manufacture: 'i',
  public: 'p', school: 'p', university: 'p', college: 'p', government: 'p', hospital: 'p', train_station: 'p', civic: 'p', fire_station: 'p', kindergarten: 'p', sports_hall: 'p', sports_centre: 'p',
  temple: 'r', shrine: 'r', church: 'r', religious: 'r', garage: 'g', garages: 'g', carport: 'g', roof: 'g', shed: 'g', hut: 'g', service: 'g', parking: 'g' };
const blds = [];
const addBuilding = (ring, t) => {
  if (ring.length < 3) return;
  const c = ring.reduce((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length], [0, 0]);
  if (!inside(c, 3)) return;
  let pts = ring; if (area(pts) < 0) pts = pts.slice().reverse(); // counter-clockwise in x/z (z south)
  const lv = num(t['building:levels']), ht = num(t.height), kind = KIND[t.building] || 'y';
  blds.push([kind, lv ? Math.round(lv) : -1, ht ? Math.round(ht * 10) : -1, ...pts.flatMap(p => [Math.round(p[0] * 10), Math.round(p[1] * 10)])]);
};
for (const w of W.values()) { const t = w.tags || {}; if (t.building && t.building !== 'no' && w.nodes[0] === w.nodes[w.nodes.length - 1]) addBuilding(ringOf(w.nodes), t); }
for (const r of REL) { const t = r.tags || {}; if (t.building && t.type === 'multipolygon') for (const ring of outerRings(r)) addBuilding(ringOf(ring), t); }

// ---- areas (ground cover)
const AREA = t => t.landuse === 'cemetery' || t.amenity === 'grave_yard' ? 'ce' : t.amenity === 'parking' && t.parking !== 'underground' && t.parking !== 'multi-storey' ? 'pk'
  : /^(school|university|college|kindergarten)$/.test(t.amenity || '') ? 'sc' : t.leisure === 'pitch' || t.leisure === 'track' ? 'pt'
  : /^(park|garden|playground|dog_park)$/.test(t.leisure || '') ? 'pa' : /^(grass|meadow|recreation_ground|village_green)$/.test(t.landuse || '') ? 'gr'
  : t.landuse === 'forest' || t.natural === 'wood' ? 'fo' : t.natural === 'scrub' || t.natural === 'heath' ? 'sb'
  : /^(farmland|orchard|allotments|farmyard|plant_nursery)$/.test(t.landuse || '') ? (t.crop === 'rice' ? 'ri' : 'fa') : t.natural === 'water' || t.waterway === 'riverbank' ? 'wa'
  : t.landuse === 'railway' ? 'rw' : /^(brownfield|construction|greenfield)$/.test(t.landuse || '') ? 'br' : t.leisure === 'sports_centre' ? 'sp' : null;
const areas = [];
const addArea = (ring, kind) => {
  let pts = clipPoly(ring); if (pts.length < 3 || Math.abs(area(pts)) < 4) return;
  if (area(pts) < 0) pts = pts.slice().reverse();
  areas.push([kind, ...pts.flatMap(p => [Math.round(p[0] * 10), Math.round(p[1] * 10)])]);
};
for (const w of W.values()) { const t = w.tags || {}; const k = AREA(t); if (k && w.nodes[0] === w.nodes[w.nodes.length - 1]) addArea(ringOf(w.nodes), k); }
for (const r of REL) { const t = r.tags || {}; const k = AREA(t); if (k && t.type === 'multipolygon') for (const ring of outerRings(r)) addArea(ringOf(ring), k); }
const order = { ce: 0, fo: 1, sb: 2, fa: 2, ri: 2, gr: 3, pa: 4, sc: 5, sp: 5, br: 5, rw: 6, pt: 7, pk: 8, wa: 9 };
areas.sort((a, b) => (order[a[0]] ?? 5) - (order[b[0]] ?? 5) || Math.abs(area(pairs(b))) - Math.abs(area(pairs(a))));
function pairs(r) { const o = []; for (let i = 1; i + 1 < r.length; i += 2) o.push([r[i], r[i + 1]]); return o; }

// ---- points of interest
const pois = [];
for (const n of N.values()) {
  const t = n.tags; if (!t) continue; const p = proj(n); if (!inside(p, 2)) continue;
  const kind = t.shop === 'convenience' ? 'conv' : t.shop === 'supermarket' ? 'super' : t.amenity === 'vending_machine' ? 'vend' : t.amenity === 'fuel' ? 'fuel'
    : t.highway === 'bus_stop' ? 'bus' : t.amenity === 'post_box' ? 'post' : t.amenity === 'police' ? 'police' : t.natural === 'tree' ? 'tree' : t.highway === 'street_lamp' ? 'lamp'
    : t.shop ? 'shop' : /^(restaurant|cafe|fast_food)$/.test(t.amenity || '') ? 'food' : null;
  if (!kind) continue;
  const o = [kind, Math.round(p[0] * 10), Math.round(p[1] * 10)]; if (t.name && kind !== 'tree') o.push(t.name); pois.push(o);
}
// shops and conveniences drawn as building outlines carry their tags on the way
for (const w of W.values()) {
  const t = w.tags || {}; if (!(t.shop === 'convenience' || t.shop === 'supermarket') || w.nodes[0] !== w.nodes[w.nodes.length - 1]) continue;
  const ring = ringOf(w.nodes), c = ring.reduce((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length], [0, 0]);
  if (inside(c, 2)) pois.push([t.shop === 'convenience' ? 'conv' : 'super', Math.round(c[0] * 10), Math.round(c[1] * 10), ...(t.name ? [t.name] : [])]);
}

// named landmarks (the licence test centre, stations) with their outline when they have one
const marks = [];
for (const w of W.values()) {
  const t = w.tags || {}; if (!(t.government === 'drivers_license' || /試験場$/.test(t.name || '') || (t.building === 'train_station' && t.name))) continue;
  if (w.nodes[0] !== w.nodes[w.nodes.length - 1]) continue;
  const ring = ringOf(w.nodes), c = ring.reduce((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length], [0, 0]);
  const pts = clipPoly(ring); if (pts.length < 3) continue;
  marks.push([t.government === 'drivers_license' ? 'test' : 'station', t.name || '', Math.round(c[0] * 10), Math.round(c[1] * 10), ...pts.flatMap(p => [Math.round(p[0] * 10), Math.round(p[1] * 10)])]);
}
for (const n of N.values()) { const t = n.tags; if (t && t.railway === 'station' && t.name) { const p = proj(n); if (inside(p, 2)) pois.push(['station', Math.round(p[0] * 10), Math.round(p[1] * 10), t.name]); } }
const out = { key, title: opt.title || key, origin: [lat0, lon0], half: [HX, HZ], P, flags, roads, rails, water, barriers, blds, areas, pois, marks,
  attribution: '© OpenStreetMap contributors (ODbL)' };
const js = `// ${out.title} - generated by tools/osm2game.mjs from OpenStreetMap data.\n// Map data © OpenStreetMap contributors. This file is a Derivative Database of OpenStreetMap, made available under the Open Database License (ODbL) 1.0: https://opendatacommons.org/licenses/odbl/1-0/\nwindow.MAPS = window.MAPS || {};\nwindow.MAPS[${JSON.stringify(key)}] = ${JSON.stringify(out)};\n`;
fs.writeFileSync(outPath, js);
console.log(`wrote ${outPath}: ${(js.length / 1024).toFixed(0)} KB, nodes ${P.length / 2}, roads ${roads.length}, rails ${rails.length}, buildings ${blds.length}, areas ${areas.length}, pois ${pois.length}, barriers ${barriers.length}, water ${water.length}`);

if (opt.svg) {
  const C = { ce: '#c9d8b6', fo: '#9fc28d', sb: '#b9d39b', fa: '#e6e2b0', ri: '#cfe3a5', gr: '#cfe6b0', pa: '#bfe3a8', sc: '#efe1cf', sp: '#e0e8d0', br: '#ddd5c4', rw: '#d9d2d9', pt: '#a8d39a', pk: '#d6d6d6', wa: '#9cc9ef' };
  const WID = { trunk: 14, primary: 12, secondary: 9, tertiary: 8, unclassified: 6, residential: 4.5, living_street: 4, service: 3.5 };
  const pt = k => `${(P[k * 2] / 10).toFixed(1)},${(P[k * 2 + 1] / 10).toFixed(1)}`;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-HX} ${-HZ} ${2 * HX} ${2 * HZ}" width="${Math.round(2 * HX)}" height="${Math.round(2 * HZ)}" style="background:#f3efe6;font-family:sans-serif">`;
  for (const a of areas) s += `<polygon fill="${C[a[0]] || '#ddd'}" points="${pairs(a).map(p => `${p[0] / 10},${p[1] / 10}`).join(' ')}"/>`;
  for (const b of blds) s += `<polygon fill="${b[0] === 'a' ? '#b49b8c' : b[0] === 'p' ? '#b6a2b8' : b[0] === 'c' ? '#c7a26b' : '#a9a49c'}" points="${pairs(b.slice(2)).map(p => `${p[0] / 10},${p[1] / 10}`).join(' ')}"/>`;
  for (const w of water) s += `<polyline fill="none" stroke="#6aa9e0" stroke-width="${w[0]}" points="${pairs(w).map(p => `${p[0] / 10},${p[1] / 10}`).join(' ')}"/>`;
  for (const r of roads) s += `<polyline fill="none" stroke="${r.o ? '#e2a33a' : r.h === 'service' ? '#fff' : '#fdfcf8'}" stroke-opacity="0.95" stroke-linecap="round" stroke-width="${WID[r.h.replace('_link', '')] || 4}" points="${r.ids.map(pt).join(' ')}"><title>${r.h} ${r.n || ''} l=${r.l || ''} o=${r.o || ''} m=${r.m || ''}</title></polyline>`;
  for (const r of roads) s += `<polyline fill="none" stroke="#555" stroke-width="0.4" points="${r.ids.map(pt).join(' ')}"/>`;
  for (const r of rails) s += `<polyline fill="none" stroke="#333" stroke-width="${r.sv ? 1.2 : 2.4}" stroke-dasharray="6 4" points="${r.ids.map(pt).join(' ')}"/>`;
  for (const k in flags) { const f = flags[k], c = f.includes('l') ? '#ff7a00' : f.includes('s') ? '#e8352c' : f.includes('k') ? '#2255dd' : f.includes('C') ? '#cc44cc' : f.includes('c') ? '#999' : null; if (c) s += `<circle cx="${P[k * 2] / 10}" cy="${P[k * 2 + 1] / 10}" r="${f.includes('l') || f.includes('s') ? 4 : 2.2}" fill="${c}"/>`; }
  for (const p of pois) if (p[0] === 'conv' || p[0] === 'bus' || p[0] === 'super') s += `<circle cx="${p[1] / 10}" cy="${p[2] / 10}" r="4" fill="${p[0] === 'bus' ? '#1a8' : '#f0a'}"/>`;
  for (let g = -2000; g <= 2000; g += 100) s += `<line x1="${g}" y1="${-HZ}" x2="${g}" y2="${HZ}" stroke="#000" stroke-opacity="${g % 500 ? 0.06 : 0.25}"/><line x1="${-HX}" y1="${g}" x2="${HX}" y2="${g}" stroke="#000" stroke-opacity="${g % 500 ? 0.06 : 0.25}"/>`;
  for (let g = -2000; g <= 2000; g += 500) s += `<text x="${g + 4}" y="${-HZ + 24}" font-size="20">${g}</text><text x="${-HX + 4}" y="${g - 4}" font-size="20">${g}</text>`;
  s += '</svg>';
  fs.writeFileSync(opt.svg, s);
  console.log('svg', opt.svg);
}
