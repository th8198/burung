// お手本 (demo drive): the game drives a 第一段階 lesson itself, the right way, so a first-time driver sees the
// whole sequence before trying it: the start procedure, the signal 30 m before each turn, the head checks, full
// stops with a look both ways at 止まれ and level crossings, slowing before curves, crawling through S字 and
// クランク, and pulling over at the end. It drives the player's own car through the same physics and rules, so a
// demo that collects a mistake is a bug (tools/lessons.js drives every lesson and lists what it was told off for).
{
const P = G.player, net = G.net, k = G.keys, hyp = Math.hypot, F = G.COURSE.feats;
// cars with no clean line through the course crank (see CRANK below) get no お手本 for that lesson
const NO_CRANK = new Set(['prius', 'alphard']);
// (the 第一段階 lessons and their exam, 修了検定, which takes in the crank too)
const crankIn = st => st.plan === 'crank' || st.plan === 'exam';
const D = G.demo = { on: false, trails: {}, quiet: false, can: st => !!(st && (st.no || st.id === 'x1')) && !(crankIn(st) && NO_CRANK.has(P.id)), tooBig: st => !!(st && crankIn(st) && NO_CRANK.has(P.id)) };
let S = null, st = null, view = 0, did = 0;
const idOf = o => o.__did || (o.__did = ++did);
const cap = text => { if (S) S.say = 'お手本：' + text; G.say(text); };
const capOnce = (key, text) => { if (st.said.has(key)) return; st.said.add(key); cap(text); };
const glance = dir => { P.glanceDir = dir; P.glanceT = 0.9; };   // dir 1: left, -1: right (as the Z and C keys)
const narrow = el => { const e = el && (el.conn ? el.to.e : el.e); return e && (e.kind === 's' || e.kind === 'crank') ? e.kind : null; };
// how far along an element (a lane, or a junction connection) a point is: searched near the last answer when there is one
const along = (el, x, z, from) => {
  let a = 0, b = el.len, step = 0.5;
  if (from != null) { a = Math.max(0, from - 3); b = Math.min(el.len, from + 9); step = 0.2; }
  let bs = a, bd = 1e9;
  for (let s = a; s <= b + 1e-6; s += step) { const p = G.polyAt(el.pts, el.cum, Math.min(s, el.len)), d = hyp(p.x - x, p.z - z); if (d < bd) { bd = d; bs = s; } }
  return bs;
};
// クランク: the line a learner is taught, found by simulating each car through the course crank (all four wheels
// within the road): straight on until the front is past the corner, then round it on an arc a little wider than
// full lock. Per car: the rear axle's radius on the arcs and how far toward each corner's outside to keep. (The
// Prius and the Alphard have no clean line through this 3.3 m crank: they brush the edge at best, as a large car
// really can, so they get no お手本 for it.)
const CRANK = { nbox: [3.2, 0], yaris: [3.4, 0], prius: [4.4, 0.2], sienta: [3.5, 0], alphard: [4.7, 0.2], jimny: [3.8, 0.2], roadster: [3.9, 0.2] };
const crankLine = ln => {
  if (ln.__crank && ln.__crank.car === P.id) return ln.__crank;
  const sp = G.carSpec, full = Math.sqrt(sp.turn * sp.turn - P.wb * P.wb) - (sp.W / 2 - sp.tw * 0.55);
  // (built on the road's own centreline, which the wheels are judged against, not the lane's line beside it)
  const [R, d] = CRANK[P.id] || [full + 0.15, 0.2], mid = ln.e.mid || ln.pts, src = ln.dir < 0 ? mid.slice().reverse() : mid, n = src.length;
  const unit = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); return [dx / l, dz / l]; };
  const corners = [];
  for (let i = 1; i < n - 1; i++) {
    const u = unit(src[i - 1], src[i]), v = unit(src[i], src[i + 1]), side = Math.sign(u[0] * v[1] - u[1] * v[0]);
    const iu = [-side * u[1], side * u[0]], iv = [-side * v[1], side * v[0]];   // toward the inside of the turn
    const b = [src[i][0] - (iu[0] + iv[0]) * d, src[i][1] - (iu[1] + iv[1]) * d], ang = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))), t = R * Math.tan(ang / 2);
    const p0 = [b[0] - u[0] * t, b[1] - u[1] * t], p1 = [b[0] + v[0] * t, b[1] + v[1] * t], c = [p0[0] + iu[0] * R, p0[1] + iu[1] * R];
    corners.push({ p0, p1, c, iu, iv });
  }
  const out = [], line = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(L / 0.5)); for (let j = out.length ? 1 : 0; j <= m; j++) out.push([a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m]); };
  let at = corners.length ? [src[0][0] - corners[0].iu[0] * d, src[0][1] - corners[0].iu[1] * d] : src[0];
  for (const k of corners) {
    line(at, k.p0);
    const a0 = Math.atan2(k.p0[1] - k.c[1], k.p0[0] - k.c[0]), a1 = Math.atan2(k.p1[1] - k.c[1], k.p1[0] - k.c[0]), da = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)), m = 24;
    for (let j = 1; j <= m; j++) { const a = a0 + da * j / m; out.push([k.c[0] + R * Math.cos(a), k.c[1] + R * Math.sin(a)]); }
    at = k.p1;
  }
  const last = corners[corners.length - 1];
  line(at, last ? [src[n - 1][0] - last.iv[0] * d, src[n - 1][1] - last.iv[1] * d] : src[n - 1]);
  const cum = G.polyLen(out);
  return (ln.__crank = { pts: out, cum, len: cum[cum.length - 1], car: P.id });
};
// following such a tight line: steer for the line's bend just ahead, corrected for how far off it and how askew the
// rear axle is (pure pursuit would cut every corner)
const track = (line, rx, rz) => {
  st.cs = along(line, rx, rz, st.csLine === line ? st.cs : null); st.csLine = line;
  const lead = 0.12 + Math.abs(P.v) * 0.12, p = G.polyAt(line.pts, line.cum, st.cs);
  const a = G.polyAt(line.pts, line.cum, Math.max(0, st.cs + lead - 0.4)), b = G.polyAt(line.pts, line.cum, Math.min(line.len, st.cs + lead + 0.4));
  const bendLeft = Math.atan2(b.dx * a.dz - b.dz * a.dx, a.dx * b.dx + a.dz * b.dz) / 0.8;
  const [lx, lz] = G.leftOf(p.dx, p.dz), off = (rx - p.x) * lx + (rz - p.z) * lz;
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), skew = Math.atan2(fx * p.dz - fz * p.dx, fx * p.dx + fz * p.dz);
  st.trk = [+off.toFixed(2), +skew.toFixed(2), +bendLeft.toFixed(2)];
  st.crankBend = Math.abs(bendLeft) > 0.05 || Math.abs(off) > 0.12;
  return Math.max(-1, Math.min(1, (Math.atan(P.wb * bendLeft) - 1.4 * off - 1.8 * skew) / P.maxSteer));
};
// a point some distance ahead along a list of elements
const ahead = (path, s0, d) => { let i = 0, s = s0 + d; while (path[i + 1] && s > path[i].len) { s -= path[i].len; i++; } const e = path[i]; return G.polyAt(e.pts, e.cum, Math.max(0, Math.min(s, e.len))); };

D.start = s => {
  S = s; D.on = true; view = P.view; P.view = 1; s.demo = true;
  st = { phase: 'start', t: 0, el: null, s: null, said: new Set(), looked: new Set(), lookT: {}, amber: new Map(), held: null, holdT: 0, lookStage: 0, stuck: 0, blinkT: 0, cornerAt: -99, x0: P.x, z0: P.z };
  if (!(s.steps[0] && s.steps[0].t === 'board')) capOnce('startD', 'ブレーキを踏んだまま、Dに入れます');   // (an exam: once in the seat)
};
D.stop = () => { D.on = false; for (const c in k) k[c] = false; G.demoSteer = null; P.view = view; P.blink = 0; P.glanceT = 0; };
D.done = (s, result) => {
  // the お手本's line stays for the replay's comparison; then back to the lesson card
  if (s.rec && s.rec.length) D.trails[s.st.id] = s.rec.map(r => [r[1], r[2]]);
  D.last = Object.assign({ id: s.st.id, result, pens: s.log.map(l => l.key), t: +s.t.toFixed(1) }, D.why ? { why: D.why } : {});
  D.why = null; D.stop();
  if (D.quiet) return;
  G.sayClear(); G.ui.hold(); G.lessonIntro(s, result === 'done' ? 'demo' : 'demofail');
};
const abort = why => { D.why = why; G.finishStage('quit'); };

D.step = dt => {
  if (!D.on || !S || S !== G.mode.s || S.over) return;
  for (const c in k) k[c] = false;   // the demo has the controls
  st.t += dt;
  if (S.t > 900) return abort('time');
  // an exam's getting in and out: exam.js goes through it; the foot stays on the brake (and the start's own pace
  // begins once in the seat)
  const sp = S.steps[S.i];
  if (sp && (sp.t === 'board' || sp.t === 'alight')) { k.KeyS = true; G.demoSteer = 0; st.t = 0; return; }
  if (st.phase === 'start') return startSeq();
  if (S.i >= S.steps.length) { k.KeyS = true; return; }   // all done: the stage ends a moment later
  drive(dt);
};

// the start procedure, at a learner's pace: brake, D, parking brake off, right signal, a look over the right shoulder
function startSeq() {
  const t = st.t; k.KeyS = true; G.demoSteer = 0;
  capOnce('startD', 'ブレーキを踏んだまま、Dに入れます');
  if (t > 0.8 && P.gear !== 'D') G.shift('D');
  if (t > 1.6 && P.pbrake) { P.pbrake = false; cap('パーキングブレーキを戻します'); }
  if (t > 2.5 && P.blink !== -1) { P.blink = -1; cap('右の合図を出します'); }
  if (t > 3.6 && !st.looked.has('start')) { st.looked.add('start'); glance(-1); cap('右後方を目で確認して、発進します'); }
  if (t > 4.8) { st.phase = 'drive'; st.t = 0; st.x0 = P.x; st.z0 = P.z; }
}

// the route ahead: the present instruction's route carried on into the next one's, so a turn right after where an
// instruction ends is signalled in time
function routeAhead() {
  const r0 = S.route; if (!r0 || !r0.length) return r0;
  const end = r0[r0.length - 1], nd = S.steps.slice(S.i).find(x => x.t === 'drive' && x.to !== end && x !== S.steps[S.i]);
  if (!nd) return r0;
  if (st.extFrom !== r0 || st.extTo !== nd.to) { st.extFrom = r0; st.extTo = nd.to; const r1 = net.route(end, nd.to); st.ext = r1 && r1[0] === end ? r0.concat(r1.slice(1)) : r0; }
  return st.ext;
}

function drive(dt) {
  const step = S.steps[S.i] || {}, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  // where the car is: on a lane, or in the junction connection it is taking (from the route, else straight on)
  const la = net.laneAt(P.x, P.z, fx, fz), onRoad = !!(la && la.lane && P.loc && P.loc.kind === 'road');
  if (onRoad && st.el !== la.lane) { st.el = la.lane; st.s = null; }
  const RT = routeAhead();
  if (!onRoad && st.el && !st.el.conn) {
    const r = RT, i = r ? r.indexOf(st.el) : -1;
    const c = i >= 0 && r[i + 1] ? net.connBetween(r[i], r[i + 1]) : (st.el.next.find(q => q.turn === 'S') || st.el.next[0]);
    if (c) { st.el = c; st.s = null; }
  }
  const cur = st.el; if (!cur) { k.KeyS = true; return; }
  // the way ahead: this element, then up to three more junctions along the route (or straight on)
  const path = [cur]; let last = cur.conn ? cur.to : cur; if (cur.conn) path.push(cur.to);
  let ri = RT ? RT.indexOf(last) : -1;
  for (let q = 0; q < 3; q++) {
    let nx = null;
    if (ri >= 0 && RT[ri + 1]) { nx = net.connBetween(RT[ri], RT[ri + 1]); ri++; } else nx = last.next.find(c => c.turn === 'S') || last.next[0];
    if (!nx) break; path.push(nx, nx.to); last = nx.to;
  }
  // steering: pure pursuit from the middle of the rear axle (the car turns about a point in line with it)
  const rx = P.x + Math.sin(P.yaw) * P.dr, rz = P.z + Math.cos(P.yaw) * P.dr;
  st.s = along(cur, rx, rz, st.s);
  const nar = narrow(cur) || narrow(path[1]), kerbside = step.t === 'curbstop' ? 0.38 : 0;
  if (!cur.conn && nar === 'crank') G.demoSteer = track(crankLine(cur), rx, rz);
  else {
    const look = nar ? 2.3 + Math.abs(P.v) * 0.35 : 3.6 + Math.abs(P.v) * 0.55, tp = ahead(path, st.s, look);
    const [lx, lz] = G.leftOf(tp.dx, tp.dz), tx = tp.x + lx * kerbside, tz = tp.z + lz * kerbside;
    const dx = tx - rx, dz = tz - rz, ang = Math.atan2(dx * fz - dz * fx, dx * fx + dz * fz);
    G.demoSteer = Math.max(-1, Math.min(1, Math.atan2(2 * P.wb * Math.sin(ang), hyp(dx, dz)) / P.maxSteer));
  }

  // speed: the road's limit, slower in narrow places, and slow enough for every bend within 44 m
  const lane = cur.conn ? cur.to : cur, lim = (lane.e.limit || 30) / 3.6;
  let vT = Math.min(lim * 0.82, 9.6);
  if (nar === 's') vT = Math.min(vT, 2.6); else if (nar === 'crank') vT = Math.min(vT, st.crankBend ? 0.8 : 1.2);
  // (just over 40 km/h: a quick car lifting off at the last moment still stays under the 42 km/h that counts as too fast)
  if (step.t === 'accel') { vT = 11.3; capOnce('accel', '外周の直線では40km/hまで加速します'); }
  let bend = 99, bendAt = 0;
  for (let d = 2; d <= 44; d += 2) {
    const a = ahead(path, st.s, d), b = ahead(path, st.s, d + 2), turn = Math.abs(Math.atan2(a.dx * b.dz - a.dz * b.dx, a.dx * b.dx + a.dz * b.dz));
    if (turn < 1e-3) continue;
    const vb = Math.sqrt(1.7 / (turn / 2)), ok = Math.sqrt(vb * vb + 2 * 1.3 * Math.max(0, d - 2));
    if (ok < bend) { bend = ok; bendAt = d; }
  }
  vT = Math.min(vT, bend);
  if (!nar && bend < P.v - 1.5 && bendAt > 6 && st.t - st.cornerAt > 12) { st.cornerAt = st.t; cap('カーブの手前で減速を終えます'); }

  // the next turn on the route: signal 30 m before it, a look to that side just before it, and slow into it
  let turn = null, tdist = 0;
  for (let i = 0; i < path.length; i++) {
    const e = path[i], rem = i === 0 ? Math.max(0, e.len - st.s) : e.len;
    if (e.conn && (e.turn === 'L' || e.turn === 'R') && !(i === 0 && rem < 3)) { turn = e; break; }
    tdist += rem; if (tdist > 60) break;
  }
  const tdir = turn ? (turn.turn === 'L' ? 1 : -1) : 0, side = tdir > 0 ? '左' : '右';
  const nearBox = step.t === 'stopbox' && P.x > F.start.x - 45 && P.x < F.start.x + 3 && Math.abs(P.z - F.start.z) < 4 && fx > 0.7;
  let wantBlink = 0;
  if (turn && (cur === turn || tdist < 35)) wantBlink = tdir;
  else if (step.t === 'curbstop' || nearBox) wantBlink = 1;
  else if (hyp(P.x - st.x0, P.z - st.z0) < 8) wantBlink = -1;   // the start's right signal, until under way
  else if (cur.conn && P.blink) wantBlink = P.blink;            // still in the junction
  if (wantBlink && turn && wantBlink === tdir) { st.blinkKeep = G.time + 0.8; if (cur !== turn) P.blinkMax = 0; }   // (signalling the next turn: the last one's wheel must not cancel it)
  else if (!wantBlink && P.blink && G.time < st.blinkKeep) wantBlink = P.blink;
  if (P.blink !== wantBlink) {
    if (wantBlink && turn && wantBlink === tdir && cur !== turn) capOnce('sig' + turn.id, `${side}折の30m手前。${side}の合図を出します`);
    if (wantBlink === 1 && (step.t === 'curbstop' || nearBox)) capOnce('end', step.t === 'curbstop' ? '左の合図を出し、左に寄せて止まります' : '左の合図を出して、発着点に止まります');
    P.blink = wantBlink;
  }
  st.blinkT = P.blink === 1 && (step.t === 'curbstop' || nearBox) ? st.blinkT + dt : 0;
  const stopAtNext = false;
  if (turn && cur !== turn && tdist < 35) {
    const lookedAt = st.lookT[turn.id] || -99;
    if (tdist < 11 && tdist > 1 && (G.time - lookedAt > 4) && (lookedAt < 0 || P.v > 0.3 || stopAtNext === false)) { st.lookT[turn.id] = G.time; glance(tdir); if (lookedAt < 0) cap(tdir > 0 ? '左後方を目で確認します（巻き込み確認）' : '右側を目で確認します'); }
    vT = Math.min(vT, Math.sqrt(16 + 2 * 1.2 * Math.max(0, tdist - 4)));
  }

  // where to stop: 止まれ and red lights at the stop line, level crossings at theirs (each with a look both ways),
  // the white marks of the first lesson, the 発着点, and the kerb at the end
  let stopAt = null, hold = null;
  const want = (d, h) => { if (stopAt === null || d < stopAt) { stopAt = d; hold = h; } };
  for (const L of path.filter(e => !e.conn).slice(0, 3)) {
    if (L.stopLine && L.ctrl) {
      const g = G.stopGap(L.stopLine);
      if (L.ctrl === 'stop' && st.held !== L.stopLine && g < 0.2 && g > -45) { want(-g - 0.8, L.stopLine); if (g > -26) capOnce('stop' + idOf(L), '「止まれ」。停止線の直前で止まります'); }
      if (L.ctrl === 'sig' && L.end && g < 0.2 && g > -60) {
        // stop or go is decided once, when the light leaves green, exactly as the examiner judges it: stop if slower
        // than 1.5 m/s or if, after 0.75 s to react, under 2.9 m/s² would stop it before the line
        const lt = net.sigState(L.to, L.end.phase, G.time), key = L.stopLine;
        if (lt === 'G') st.amber.delete(key);
        else if (!st.amber.has(key)) { const room = -g - Math.max(0, P.v) * 0.75; st.amber.set(key, lt === 'R' || P.v < 1.5 || (room > 0 && P.v * P.v / (2 * room) < 2.9) ? 'stop' : 'go'); }
        if (st.amber.get(key) === 'stop') { want(Math.max(0, -g - 0.6), null); if (g > -30) capOnce('red' + idOf(L) + '_' + Math.floor(G.time / 40), lt === 'R' ? '赤信号。停止線の手前で止まります' : '黄色。止まれるので、停止線の手前で止まります'); }
        else if (lt === 'G' && g > -40) vT = Math.min(vT, 6);
      }
    }
    for (const m of L.marks || []) if (m.line && st.held !== m.line) {
      const g = G.stopGap(m.line);
      if (g < 0.2 && g > -40) { want(-g - 0.8, m.line); if (g > -26) capOnce('lx' + idOf(m.line), '踏切。停止線の直前で止まります'); }
    }
  }
  if (step.t === 'mark') {
    const g = G.stopGap(step.line);
    vT = Math.min(vT, step.fast ? 5.9 : 2.6); stopAt = -g - 0.6; hold = 'mark';
    capOnce('mark' + S.i, step.fast ? '20km/hくらいまで加速してから、白い線の手前で止めます' : 'ゆっくり進んで、白い線の手前でぴたりと止めます');
  }
  if (nearBox) { stopAt = F.start.x + 1.5 - P.x; hold = 'end'; }
  if (step.t === 'curbstop' && st.blinkT > 3 && onRoad) { stopAt = Math.max(0, 6 - (st.blinkT - 3) * 3); hold = 'end'; }
  // the time stopped counts afresh for each place to stop (a wait at a red light is not a look at a crossing)
  if (hold !== st.holdOf || Math.abs(P.v) > 0.2) { st.holdT = 0; st.lookStage = 0; st.holdOf = hold; }
  if (stopAt !== null) {
    vT = Math.min(vT, Math.sqrt(2 * 1.25 * Math.max(0, stopAt)));
    if (Math.abs(P.v) < 0.05 && stopAt < 1.3) {
      st.holdT += dt;
      if (hold && typeof hold === 'object') {
        // stopped at the line: look left, then right, then go on
        if (st.holdT > 0.7 && st.lookStage === 0) { st.lookStage = 1; glance(1); cap('止まったまま、左右を目で確認します'); }
        if (st.holdT > 1.9 && st.lookStage === 1) { st.lookStage = 2; glance(-1); }
        if (st.holdT > 3.1) { st.held = hold; cap(hold.kind === 'lx' || (cur.marks || []).some(m => m.line === hold) ? '止まらずに渡ります' : '確認できたら、ゆっくり進みます'); }
      }
      if (hold === 'end') { if (P.gear !== 'P') { G.shift('P'); cap('Pに入れて、パーキングブレーキをかけます'); } P.pbrake = true; }
    }
  }
  if (nar) capOnce('nar' + nar, nar === 's' ? 'S字は歩くくらいの速さで。外側の縁石を見ながら進みます' : 'クランクはごくゆっくり。車の先端が角を過ぎてからハンドルを切ります');

  D.dbg = { trk: st.trk, tdist: turn ? +tdist.toFixed(1) : null, turn: turn ? turn.turn : null, hold: hold ? (typeof hold === 'object' ? 'line' : hold) : null, holdT: +st.holdT.toFixed(1), vT: +vT.toFixed(2), stopAt: stopAt === null ? null : +stopAt.toFixed(2), el: cur.conn ? 'conn ' + cur.turn : 'lane ' + (cur.e.n || cur.e.kind || ''), step: step.t, blink: P.blink };
  // pedals: gently, so as never to brake hard
  k.KeyW = P.v < vT - 0.25 && vT > 0.05; k.KeyS = P.v > vT + 0.35 || vT < 0.05;
  // a demo that cannot move on gives up rather than wait forever
  if (Math.abs(P.v) < 0.1 && stopAt === null) { st.stuck += dt; if (st.stuck > 15) abort('stuck'); } else st.stuck = 0;
}
}
