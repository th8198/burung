// 場面練習: short practice of one situation each, on real streets of the map. A scene picks its place when the
// stage starts, brings in the other road user once the drive is under way, watches how the driver handles it,
// and says what went well or what to try next time. Practice only: nothing is scored.
//   pass:   a narrow street and an oncoming car (keep left, slow down, or stop and let it through)
//   bike:   a left turn with a bicycle coming up on the left (look, let it go first: 巻き込み)
//   cross:  a crosswalk without signals and someone waiting to cross (stop and let them go)
//   market: drive from home to the supermarket, then back into a bay there
{
const net = G.net, P = G.player, L = G.L, hyp = Math.hypot;
const straightish = (l, a, b) => { const p = G.polyAt(l.pts, l.cum, a), q = G.polyAt(l.pts, l.cum, b); return hyp(q.x - p.x, q.z - p.z) > (b - a) * 0.985; };
const home = () => G.testCenter ? G.testCenter.gate : [0, 0];
const nearest = list => { const [hx, hz] = home(); return list.map(l => { const p = G.polyAt(l.pts, l.cum, l.len / 2); return [hyp(p.x - hx, p.z - hz), l]; }).sort((a, b) => a[0] - b[0]).map(x => x[1])[0] || null; };
const inside = l => { const p = G.polyAt(l.pts, l.cum, l.len / 2); return Math.abs(p.x) < G.HX - 120 && Math.abs(p.z) < G.HZ - 120; };
const startOn = (ln, s) => { const p = G.polyAt(ln.pts, ln.cum, s); G.spawnAt(p.x, p.z, G.face(p.dx, p.dz)); P.spawnLane = ln; };
const fwd = () => [-Math.sin(P.yaw), -Math.cos(P.yaw)];
const laneS = ln => { const [fx, fz] = fwd(), la = net.laneAt(P.x, P.z, fx, fz); return la && la.lane === ln ? la.s : null; };
// the street's left edge from the car's left side (positive: room left)
const leftRoom = () => { const [fx, fz] = fwd(), la = net.laneAt(P.x, P.z, fx, fz); if (!la || !la.lane) return null; const e = la.lane.e, u = la.loc.u * (la.lane.dir > 0 ? 1 : -1); return e.W / 2 - u - P.W / 2; };
// what the driver had to look for: where it first came into view (within 30 m of the car), and the last point the car
// could still stop with room (stopping distance at about 0.3 G, plus 2 m); told on the result
function watch(S, sc, who, dist, what, where) {
  if (!who || dist <= 0) return;
  const d = Math.hypot(who.x - P.x, who.z - P.z);
  if (!sc.seen && d < 30) sc.seen = { d: dist, t: S.t };
  if (sc.seen && dist > P.v * P.v / 6 + 2) sc.safe = dist;
  if (sc.seen && !sc.noted && dist < 1) { sc.noted = true; (S.notes = S.notes || []).push({ t: `${what}が見えた位置`, tip: `${what}が見え始めたのは${where}の約${Math.round(sc.seen.d)}m手前。余裕をもって止まれたのは約${Math.round(sc.safe || 0)}m手前まででした` }); }
}
// the faint mark where there is room to wait (m1, first variant): hidden until a scene shows it
const mark = new THREE.Mesh(G.flat(1.0, 7), new THREE.MeshBasicMaterial({ color: 0x22e08a, transparent: true, opacity: 0.28, depthWrite: false })); mark.visible = false; mark.renderOrder = 2; G.scene.add(mark);
G.sceneReset = () => { mark.visible = false; };
// other traffic near a place is sent elsewhere so the scene is not crowded out
const clearNear = (x, z, r, keep) => { for (const n of G.npcs) if (n !== keep && hyp(n.x - x, n.z - z) < r) G.npcAway(n); };

const SCENES = G.SCENES = {
  // ---- すれ違い: a narrow two-way residential street, an oncoming car
  pass: {
    setup(S) {
      const hasHouses = l => {
        if (l.e.limit < 20) return false;
        const p = G.polyAt(l.pts, l.cum, 38), [lx, lz] = G.leftOf(p.dx, p.dz);
        const sideHas = sd => (G.solidsNear(p.x + lx * sd * 8, p.z + lz * sd * 8) || []).some(it => it.poly);
        return sideHas(1) && sideHas(-1);
      };
      const ok = w => net.lanes.filter(l => !l.e.course && !l.e.oneway && l.e.center === 'none' && l.e.W <= w && l.e.nF === 1 && l.e.nB === 1 && l.len >= 85 && inside(l) && straightish(l, 6, 80));
      const ln = nearest(ok(4.6).filter(hasHouses)) || nearest(ok(5.2).filter(hasHouses)) || nearest(ok(4.6)) || nearest(ok(5.2));
      if (!ln) return null;
      startOn(ln, 7);
      S.sc = { ln, opp: ln.dir > 0 ? ln.e.lanesB[0] : ln.e.lanesF[0], car: null, phase: 0, maxKmh: 0, minGap: 9, waited: false, done: false, still: 0 };
      // a different situation each time: first a faint mark where there is room to wait, then none, then the other
      // car giving way first (so that stopping every time is not the only thing learnt)
      const v = S.sc.variant = ['mark', 'none', 'they'][G.runsOf ? G.runsOf('m1') % 3 : 0];
      if (v === 'mark') { const p = G.polyAt(ln.pts, ln.cum, 34), [lx, lz] = G.leftOf(p.dx, p.dz), off = ln.e.lw / 2 - 0.5; mark.position.set(p.x + lx * off, 0.03, p.z + lz * off); mark.rotation.y = G.face(p.dx, p.dz); mark.visible = true; }
      return [{ t: 'start' }, { t: 'scene', say: L('좁은 길이에요. 맞은편에서 차가 와요. 왼쪽으로 붙고, 천천히 지나가거나 멈춰서 먼저 보내요', '狭い道です。向こうから車が来ます。左に寄せて、ゆっくりすれ違うか、止まって先に通しましょう') }, { t: 'curbstop' }];
    },
    update(S, dt = 1 / 30) {
      const sc = S.sc, [fx, fz] = fwd();
      if (!sc.car) {
        // the oncoming car waits at the far end until we are on our way (on a sub-4.3 m lane, pick a compact/kei traffic car so two cars can physically pass)
        const n = (sc.ln.e.W < 4.3 && G.npcs.find(q => q.W <= 1.55)) || G.npcs[0]; if (!n || !sc.opp) return;
        const p0 = G.polyAt(sc.ln.pts, sc.ln.cum, 7);
        clearNear(p0.x + fx * 50, p0.z + fz * 50, 120, n);
        for (const p of G.peds || []) if (p.e === sc.ln.e) { p.e = null; p.x = p.z = 1e5; }
        G.npcPlace(n, sc.opp, Math.max(2, sc.opp.len - 7 - 62), 0); n.cap = 0; sc.car = n; return;
      }
      const o = sc.car; if (sc.phase === 0 && P.v > 1) { o.cap = 5; sc.phase = 1; }
      if (sc.phase === 1) {
        const rx0 = o.x - P.x, rz0 = o.z - P.z, al0 = rx0 * fx + rz0 * fz;
        // the other car gives way: it keeps to its edge and stops while the player comes by
        if (sc.variant === 'they' && al0 > 0 && al0 < 36 && !sc.theyStop) { sc.theyStop = true; o.cap = 0; G.modeSay('対向車が左に寄せて止まってくれました。ゆっくりすれ違いましょう', true); }
        if (sc.theyStop && Math.abs(P.v) < 0.1 && al0 > 0) { sc.still += dt; if (sc.still > 4 && !sc.nudged) { sc.nudged = true; G.modeSay('対向車は止まって待っています。左に寄せたまま、ゆっくり進みましょう', true); } }
        // both standing: the one that can go safely goes (the other car if the player is at the edge, else a flash of its
        // lights to say "after you"); still stuck after 10 s, the scene can be started again. Waiting is never a fault
        if (al0 > 0 && al0 < 30 && Math.abs(P.v) < 0.1 && Math.abs(o.v) < 0.1 && !sc.theyStop) {
          sc.still += dt;
          if (sc.still > 4 && !sc.nudged) { sc.nudged = true; const r = leftRoom(); if (r !== null && r < 0.7) { o.cap = 2; G.modeSay('左に寄せて待っているので、対向車が先に動きます', true); } else G.modeSay('対向車がパッシングしました。「お先にどうぞ」の合図です。左に寄せて、ゆっくり進みましょう', true); }
          if (sc.still > 10 && !S.offerRetry) { S.offerRetry = true; G.modeSay('動けないときは、右上のボタンでこの場面をやり直せます'); }
        } else sc.still = 0;
      }
      if (sc.phase !== 1 && sc.phase !== 2) return;
      const rx = o.x - P.x, rz = o.z - P.z, al = rx * fx + rz * fz, lat = Math.abs(rx * fz - rz * fx), half = (o.len + P.len) / 2;
      // stopping close to the left edge while it comes on is the textbook way to give way
      if (al > 0 && al < 25 && Math.abs(P.v) < 0.3) { const r = leftRoom(); if (r !== null && r < 0.7) sc.waited = true; }
      if (sc.phase === 2) {
        // the praise waits until the car is well clear of the narrow part (10 m on, or stopped at the kerb further
        // on) without touching anything on the way: pulling away from the edge is part of passing
        if (P.wall || sc.hit) { sc.phase = 3; return; }
        if (hyp(P.x - sc.at[0], P.z - sc.at[1]) > 10) { sc.phase = 3; G.good('passok', sc.praise); }
        return;
      }
      if (Math.abs(al) < half + 0.5) { sc.maxKmh = Math.max(sc.maxKmh, Math.abs(P.v) * 3.6); const g = lat - (o.W + P.W) / 2; if (g < sc.minGap) { sc.minGap = g; sc.dbg = { npcLat: +o.lat.toFixed(2), npcLatT: +o.latT.toFixed(2), myLeftRoom: +(leftRoom() || 0).toFixed(2), npcW: o.W, al: +al.toFixed(1) }; } }
      if (hyp(rx, rz) < half + 1 && P.hitV > 0) sc.hit = true;
      if (sc.phase === 1 && (al < -half - 1 || hyp(rx, rz) > 140)) {
        sc.phase = 3; sc.done = true; o.cap = undefined; mark.visible = false;
        if (sc.minGap > 8) return;   // it went elsewhere: nothing to judge
        const bad = [o.gaveWay === P && 'passleft', sc.maxKmh > 15 && 'passfast', sc.minGap < 0.3 && 'passgap'].filter(Boolean);
        for (const k of bad) G.pen(k);
        if (bad.length || sc.hit) return;
        sc.praise = sc.waited ? '左に寄せて止まり、先に通せました。とても良いです' : sc.maxKmh <= 10 && sc.minGap >= 0.3 ? '左に寄せ、ゆっくりすれ違えました' : '';
        if (sc.praise) { sc.phase = 2; sc.at = [P.x, P.z]; }
      }
    }
  },

  // ---- 左折の巻き込み確認: a left turn with a bicycle coming up on the left
  bike: {
    setup(S) {
      const cands = net.lanes.filter(l => !l.e.course && l.k === l.n - 1 && !l.ctrl && l.e.rank >= 2 && l.e.rank <= 4 && l.len >= 75 && inside(l) && straightish(l, l.len - 65, l.len - 1)
        && l.next.some(c => c.turn === 'L' && c.to.len >= 30) && l.next.some(c => c.turn === 'S'));
      const ln = nearest(cands); if (!ln) return null;
      startOn(ln, ln.len - 64);
      const turn = ln.next.find(c => c.turn === 'L' && c.to.len >= 30);
      if (S.st.scene === 'bike') { const e = G.polyAt(ln.pts, ln.cum, ln.len); clearNear(e.x, e.z, 70); }
      S.sc = { ln, turn, bike: null, phase: 0, done: false };
      // by tries: the bicycle coming up from behind, no bicycle at all, a bicycle already beside the car
      S.sc.variant = S.st.scene === 'bike' ? ['behind', 'none', 'beside'][G.runsOf ? G.runsOf(S.st.id) % 3 : 0] : 'behind';
      // If a side-by-side spawn would overlap a wide vehicle, let the bike approach from behind.
      if(S.sc.variant==='beside' && ln.e.lw/2-.45<P.W/2+.3)S.sc.variant='behind';
      return [{ t: 'start' }, { t: 'drive', to: turn.to, say: L('다음 교차로를 좌회전해요. 왼쪽 뒤에서 자전거가 올 수 있어요. 거울과 눈으로 확인해요', '次の交差点を左折します。左後ろから自転車が来るかもしれません。ミラーと目で確かめましょう') }, { t: 'curbstop' }];
    },
    update(S) {
      const sc = S.sc, ln = sc.ln;
      if (sc.variant === 'none') {
        // nobody coming: the look is still the thing (and nothing is said about someone missed)
        const s0 = laneS(ln), out = s0 === null ? P.loc && P.loc.kind === 'junc' : s0 + P.len / 2 > ln.len + 0.5;
        if (!sc.done && out) { sc.done = true; if (G.time - G.looks.left < 6) G.good('makiok', '自転車はいませんでしたが、左後ろを確かめてから左折できました'); }
        return;
      }
      if (sc.bike) watch(S, sc, sc.bike, ln.len - ((laneS(ln) ?? ln.len) + P.len / 2), '自転車', '曲がり角');
      if (!sc.bike && sc.variant === 'beside') {
        // already beside the car: it sets off with it and keeps level
        if (P.v < 0.5) return;
        const b = G.bikes[0], s0 = laneS(ln); if (!b || s0 === null) return;
        G.bikePlace(b, ln, Math.max(0, s0 - 1.5), P.v); b.go = 'S'; sc.phase = 1;
        b.pace = bb => (bb.el === ln && laneS(ln) !== null ? Math.max(2.2, P.v + 0.15) : 4.6);
        sc.bike = b; return;
      }
      if (!sc.bike) {
        const b = G.bikes[0]; if (!b) return;
        G.bikePlace(b, ln, Math.max(0, ln.len - 64 - 12), 0); b.go = 'S';
        // it sets off with the car and closes in from behind, so that it is coming up on the left as the car reaches
        // the corner; once level with the car it keeps a little faster than it, and rides on at its own pace after
        b.pace = bb => { const s = laneS(ln); if (bb.el !== ln || s === null) return sc.phase === 0 ? 0 : 4.6; if (P.v < 0.5 && sc.phase === 0) return 0; sc.phase = 1; const gap = s - bb.s; return Math.max(2.5, Math.min(6.5, P.v + (gap > 6 ? 2.2 : gap > 1 ? 1.0 : 0.5))); };
        sc.bike = b; return;
      }
      if (sc.praiseAt) {
        // the turn is judged once out of the corner's crosswalk: anyone hit on the way there, no praise
        const hits = S.log.slice(sc.logN).some(l => l.key === 'pedhit' || l.key === 'bikehit' || l.key === 'crash' || l.key === 'ped');
        if (hits) sc.praiseAt = null;
        else if (hyp(P.x - sc.praiseAt[0], P.z - sc.praiseAt[1]) > 12) { sc.praiseAt = null; G.good('makiok', '自転車を先に行かせ、横断歩道も確かめて左折できました'); }
        return;
      }
      if (sc.done) return;
      const b = sc.bike, s = laneS(ln), [fx, fz] = fwd();
      // the bicycle gone, people at the corner are the next thing to look for (once)
      if (!sc.pedCue && s !== null && ln.len - s < 14 && b.el !== ln) {
        const c = sc.turn.to.pts[0];
        if ((G.peds || []).some(p => hyp(p.x - c[0], p.z - c[1]) < 9)) { sc.pedCue = true; G.modeSay('自転車は行きました。曲がる先の横断歩道に、歩行者がいないかも確かめます'); }
      }
      // the moment the car leaves its street for the corner: where is the bicycle?
      const front = s === null ? null : s + P.len / 2;
      const leaving = s === null ? P.loc && P.loc.kind === 'junc' : front > ln.len + 0.5;
      if (!leaving || sc.phase === 0) return;
      sc.done = true; b.pace = null;
      const fxp = P.x + fx * P.len / 2, fzp = P.z + fz * P.len / 2, alB = (b.x - fxp) * fx + (b.z - fzp) * fz;
      const stillComing = (b.el === ln && b.s < ln.len - 0.5) || (b.el && b.el.conn && b.el.from === ln && b.s < 3);
      if (stillComing && alB > -9) G.pen('makikomi');
      else if (alB > -9) { sc.praiseAt = [P.x, P.z]; sc.logN = S.log.length; }
    }
  },

  // ---- 信号のない横断歩道: someone waiting at the kerb to cross
  cross: {
    setup(S) {
      const cands = net.lanes.filter(l => !l.e.course && l.k === l.n - 1 && l.end && l.end.cross && !l.to.sig && l.e.rank >= 2 && l.e.rank <= 4 && l.len >= 60 && inside(l) && straightish(l, l.len - 55, l.len - 1) && l.next.some(c => c.turn === 'S'));
      const ln = nearest(cands); if (!ln) return null;
      startOn(ln, ln.len - 56);
      const go = ln.next.find(c => c.turn === 'S');
      S.sc = { ln, go, ped: null, done: false };
      // by tries: someone waiting at the kerb, someone already crossing, someone stepping out from behind the corner
      S.sc.variant = ['wait', 'crossing', 'hidden'][G.runsOf ? G.runsOf(S.st.id) % 3 : 0];
      return [{ t: 'start' }, { t: 'drive', to: go.to, say: L('이 앞에 신호 없는 횡단보도가 있어요. 건너려는 사람이 있으면 멈춰서 먼저 보내요', 'この先に信号のない横断歩道があります。渡ろうとしている人がいたら止まって先に渡ってもらいます') }, { t: 'curbstop' }];
    },
    update(S) {
      const sc = S.sc, ln = sc.ln;
      if (!sc.ped) {
        // an adult on the left kerb (the side the car comes along), not a child
        const p = G.peds.find(q => !q.kid && !q.dash); if (!p) return;
        G.pedWaitAt(p, ln.e, ln.dir > 0 ? 1 : -1, ln.to, ln.end); p.hold = true; sc.ped = p;
        // (hidden: kept back behind the building line until the car is near)
        if (sc.variant === 'hidden') { const a = p.wps[0], b = p.wps[1], dx = a[0] - b[0], dz = a[1] - b[1], d = Math.hypot(dx, dz) || 1; sc.kerb = [p.x, p.z]; p.x += dx / d * 4; p.z += dz / d * 4; }
        return;
      }
      const s0 = laneS(ln), toCw = s0 === null ? 0 : ln.e.mlen - 4.6 - (s0 + P.len / 2);
      if (sc.variant === 'crossing' && sc.ped.hold && s0 !== null && ln.len - s0 < 48) { sc.ped.hold = false; sc.ped.waitT = 16; }
      if (sc.variant === 'hidden' && sc.kerb && s0 !== null && ln.len - s0 < 27) { [sc.ped.x, sc.ped.z] = sc.kerb; sc.kerb = null; sc.ped.hold = false; sc.ped.waitT = 16; }
      if (!sc.kerb) watch(S, sc, sc.ped, toCw, '歩行者', '横断歩道');
      if (sc.ped.hold && s0 !== null && ln.len - s0 < 22) sc.ped.hold = false;
      // the car has stopped for them: they go (instead of waiting for every other car round the junction too)
      if (!sc.ped.hold && sc.ped.wi === 1 && !sc.ped.crossing && s0 !== null && ln.len - s0 < 22 && Math.abs(P.v) < 0.3) sc.ped.waitT = 16;
      // the rules judge it (横断歩行者妨害, or "let them cross"); the scene is over once the car is past
      const s = laneS(ln); if (s === null && sc.ped.cross === null) sc.done = true;
    }
  },

  // ---- スーパーまで: from home to the supermarket, then back into a bay in its car park
  market: {
    setup(S) {
      const ln = marketExit(); if (!ln) return null;
      G.spawn();
      // Match the approach to the chapter. Use a suffix of the real market route.
      if(S.opts?.chapter){
        const chapter=G.career.rounds[S.opts.chapter-1].chapter;
        // Routes on the bundled Fuchu map. Validate the lane before using it
        // so a map refresh falls back to the normal starting position.
        const [laneId,from]=({1:[27,147],2:[27,57],3:[27,12],
          5:[545,125],6:[143,216],7:[545,88]})[chapter];
        const start=net.lanes[laneId];
        const path=start && net.route(start,ln);
        if(start?.len>from+8 && path?.at(-1)===ln)startOn(start,from);
      }
      S.sc = { ln, done: false };
      // the way there, for the card (how far) and for the one task on it: the first time a crosswalk without signals
      // with someone waiting, then by turns a bicycle coming up on the left before a left turn (never both at once)
      const la = net.laneAt(P.x, P.z, ...fwd()), route = la && la.lane && net.route(la.lane, ln);
      S.sc.km = route ? route.reduce((a, l) => a + l.len, 0) / 1000 : 0;
      const runs = G.tripRuns ? G.tripRuns('m4') : 0;
      // the people on the way, one kind at a time and told beforehand: a crosswalk without signals where someone
      // waits, or else on the longest quiet street (no signal or stop, 120 m or more, past the first 100 m) a ball and
      // a child the first time, then by turns a bicycle riding ahead to pass with room
      const at = i => route.slice(0, i).reduce((a, q) => a + q.len, 0);
      const cw = route && route.find((l, i) => i > 0 && l.end && l.end.cross && !l.to.sig && !l.e.course && at(i) > 80);
      const quiet = route && route.filter((l, i) => !l.ctrl && l.len >= 120 && at(i) > 100 && !l.e.course).sort((a, b) => b.len - a.len)[0];
      if (cw && runs % 2 === 0) { S.xlanes = [cw]; S.goalTask = '途中の信号のない横断歩道で、渡ろうとする人に先を譲ります'; }
      else if (quiet && runs % 2 === 0) { S.sc.people = { ln: quiet, k: 'ball' }; S.goalTask = '住宅街の道で、子どもが飛び出してきても止まれる速さで走ります'; }
      else if (quiet) { S.sc.people = { ln: quiet, k: 'bike' }; S.goalTask = '前を走る自転車は、横を1m以上あけて追い越すか、後ろについて待ちます'; }
      else S.goalTask = '曲がる30m手前で合図を出し、スーパーまで安全に走ります';
      S.goalText = `スーパーまで約${S.sc.km.toFixed(1)}km。駐車場ではバックで枠に入れます`;
      return [{ t: 'start' }, { t: 'drive', to: ln, east: true, say: L('집에서 마트까지 운전해요. 안내를 따라가요', '家からスーパーまで運転します。案内に従って走りましょう') }, { t: 'market' }];
    },
    update(S) {
      const pp = S.sc.people; if (!pp || S.inLot || pp.done) return;
      const s = laneS(pp.ln); if (s === null) return;
      const front = s + P.len / 2;
      if (!pp.told) { pp.told = true; G.modeSay(pp.k === 'ball' ? 'この先は住宅街です。子どもが出てくるかもしれません。すぐ止まれる速さで走りましょう' : 'この先、前を自転車が走っています。横を1m以上あけるか、後ろについて待ちましょう', true); }
      if (pp.k === 'ball' && front > 18 && P.v > 2) { pp.done = true; G.hazardAt(pp.ln, Math.min(pp.ln.len - 8, front + 28)); }
      if (pp.k === 'bike' && front > 6) {
        pp.done = true; const b = G.bikes[0];
        if (b) { G.bikePlace(b, pp.ln, Math.min(pp.ln.len - 30, front + 35), 0); b.go = 'S'; b.pace = bb => (bb.el === pp.ln ? 3.6 : bb.sp); }
      }
    }
  },
  // ---- the way home at dusk: from the supermarket's street back to the street the drive to it began on, as long as
  // the map has a way back (checked before it is offered: G.SCENES.home.ok())
  home: {
    ok() { if (this.ok_ === undefined) { const w = homeWay(); this.ok_ = !!(w && w.route); } return this.ok_; },
    setup(S) {
      const w = homeWay(); if (!w || !w.route) return null;
      startOn(w.from, 6);
      S.sc = { done: false, home: w.home };
      S.goalText = `家まで約${(w.route.reduce((a, l) => a + l.len, 0) / 1000).toFixed(1)}km。夕方は早めにライトを確かめ、家の前の道で左に寄せて止めます`;
      return [{ t: 'start' }, { t: 'drive', to: w.home, say: '夕方の道を家まで帰ります。まぶしさと、暗くなりかけた歩道の人に気をつけましょう' }, { t: 'curbstop' }];
    },
    update() {}
  }
};
// the street that leaves the map on the east, nearest the car park (the drive to the supermarket ends there)
function marketExit() {
  const O = G.LOT.origin, exits = net.lanes.filter(l => l.exit && !l.e.course && l.len > 30 && l.pts[l.pts.length - 1][0] > G.HX - 40 && G.polyAt(l.pts, l.cum, l.len).dx > 0.5);
  return exits.map(l => [Math.abs(l.pts[l.pts.length - 1][1] - O.z), l]).sort((a, b) => a[0] - b[0]).map(x => x[1])[0] || null;
}
// the way back: the same street the other way, to the home street (where G.spawn parks the car)
function homeWay() {
  const ex = marketExit(); if (!ex) return null;
  const from = ex.dir > 0 ? ex.e.lanesB[0] : ex.e.lanesF[0]; if (!from) return null;
  // (G.spawn finds the home street by placing the car there: put everything back as it was)
  const keep = {}; for (const k of ['x', 'z', 'yaw', 'v', 'steer', 'thr', 'brk', 'brkHold', 'emerg', 'glanceT', 'gear', 'pbrake', 'blink', 'hazard', 'spawnLane']) keep[k] = P[k];
  G.spawn(); const home = P.spawnLane; Object.assign(P, keep);
  return { from, home, route: home && net.route(from, home) };
}

// ---- 危険予測 (the second-stage lesson): three short scenes one after another, each stopped just before its
// dangerous moment with a question (quiz.js), then driven: a ball and then a child on a narrow street, someone waiting
// at a crosswalk without signals, a bicycle coming up on the left before a left turn. Between scenes the car is moved
// on (a fade) and stands at the kerb, to set off again the usual way
const QZ = {
  ball: { q: 'この先で、いちばん起こりそうなことは？', opts: ['ボールを追って、子どもが道路に飛び出してくる', '前の車が急に止まる', '対向車がセンターラインをはみ出してくる'], short: 'ボールのあとの子ども', exp: 'ボールが転がってきたら、追いかけて子どもが出てきます。すぐ止まれる速さまで落とし、子どもが渡り終えるまで待ちます' },
  cross: { q: 'この先の横断歩道で、いちばん気をつけることは？', opts: ['歩道に立っている人が渡り始める', '信号が黄色に変わる', '後ろの車が追い越してくる'], short: '横断歩道の歩行者', exp: '横断歩道のそばの人は、渡ろうとしているかもしれません。手前で止まれる速さで近づき、渡ろうとしていたら止まって先に渡ってもらいます（歩行者優先）' },
  bike: { q: '左折する前に、いちばん確かめることは？', opts: ['左後ろから来る自転車（巻き込み）', '右から来る車', '前の信号の色'], short: '左後ろの自転車', exp: '左折の前は、左のミラーと目で左後方を確かめます。自転車が来ていたら先に行かせてから曲がります（巻き込み事故を防ぐため）' }
};
const hzPlace = sc => { startOn(sc.ln, sc.k === 'ball' ? 8 : sc.k === 'cross' ? sc.ln.len - 56 : sc.ln.len - 64); };
const HZT = G.HZT = {
  plan(S) {
    G.hazard.enabled = false; G.hazard.manual = true;
    const nar = net.lanes.filter(l => !l.e.course && !l.e.oneway && l.e.center === 'none' && l.e.W <= 5.6 && l.e.nF === 1 && l.e.nB === 1 && l.len >= 100 && inside(l) && straightish(l, 6, 92) && l.e.limit >= 20);
    const ball = nearest(nar);
    const cross = nearest(net.lanes.filter(l => !l.e.course && l.k === l.n - 1 && l.end && l.end.cross && !l.to.sig && l.e.rank >= 2 && l.e.rank <= 4 && l.len >= 60 && inside(l) && straightish(l, l.len - 55, l.len - 1) && l.next.some(c => c.turn === 'S')));
    const bike = nearest(net.lanes.filter(l => !l.e.course && l.k === l.n - 1 && !l.ctrl && l.e.rank >= 2 && l.e.rank <= 4 && l.len >= 75 && inside(l) && straightish(l, l.len - 65, l.len - 1) && l.next.some(c => c.turn === 'L' && c.to.len >= 30) && l.next.some(c => c.turn === 'S')));
    S.hz = { list: [] };
    if (ball) S.hz.list.push({ k: 'ball', ln: ball });
    if (cross) S.hz.list.push({ k: 'cross', ln: cross, go: cross.next.find(c => c.turn === 'S').to });
    if (bike) S.hz.list.push({ k: 'bike', ln: bike, go: bike.next.find(c => c.turn === 'L' && c.to.len >= 30).to });
    if (!S.hz.list.length) return null;
    hzPlace(S.hz.list[0]);
    return [{ t: 'start' }, ...S.hz.list.map((sc, n) => ({ t: 'hzs', n })), { t: 'curbstop' }];
  },
  update(S, step, dt) {
    const list = S.hz.list, sc = list[step.n], n = step.n + 1, of = list.length;
    const intro = () => {
      S.route = [sc.ln].concat(sc.go ? [sc.go] : []); S.routeTo = sc.go || sc.ln;
      G.modeSay(sc.k === 'ball' ? `場面${n}：住宅街の狭い道を進みます` : sc.k === 'cross' ? `場面${n}：この先の交差点をまっすぐ進みます` : `場面${n}：次の交差点を左折します`, true);
      if (sc.k === 'cross' && !(S.xlanes = S.xlanes || []).includes(sc.ln)) S.xlanes.push(sc.ln);
    };
    if (!sc.started) {
      sc.started = true; sc.t = 0;
      if (step.n === 0 && !sc.again) { intro(); return; }
      // on to this scene's street
      sc.moving = true; const s0 = S;
      G.fade(() => { if (G.mode.s !== s0 || s0.over) return; hzPlace(sc); Object.assign(s0, { depart: true, waitAtKerb: true, startSigSeen: false, needStartSig: true }); sc.moving = false; intro(); });
      return;
    }
    if (sc.moving) return;
    sc.t += dt;
    const s = laneS(sc.ln), front = s === null ? null : s + P.len / 2;
    const done = () => { S.i++; S.task = null; if (S.i === list.length + 1) G.modeSay('このまま進んで、左に寄せて止まりましょう'); };
    // (a scene that ran out of time before it was played through is not done)
    // (once: the same scene again from its start, the car moved back to it, the question not asked twice; only a
    // second run that also runs out is not done)
    const timeout = () => {
      if (!sc.again) { const keep = { k: sc.k, ln: sc.ln, go: sc.go, asked: sc.asked, again: true }; for (const key of Object.keys(sc)) delete sc[key]; Object.assign(sc, keep); G.modeSay(`場面${n}を、もう一度はじめから走ります`, true); return; }
      S.missed.push({ t: `危険予測 場面${n}`, tip: '場面の終わりまで走ると判定されます。もう一度はじめると、また出てきます' }); done();
    };
    if (sc.k === 'ball') {
      // the ball comes out about 26 m ahead of the car once it is under way; the question while it rolls
      if (!sc.hz && front !== null && P.v > 2 && front > 18) sc.hz = G.hazardAt(sc.ln, Math.min(sc.ln.len - 8, front + 26));
      if (sc.hz && !sc.asked && sc.hz.t > 0.25) { sc.asked = true; G.quiz.ask(QZ.ball, n, of); }
      if (sc.hz && (sc.hz.done || G.hazard.active !== sc.hz)) done(); else if (sc.t > 120) timeout();
      return;
    }
    if (sc.k === 'cross') {
      if (!sc.asked && front !== null && sc.ln.e.mlen - 4.6 - front < 42 && Math.abs(P.v) > 1) { sc.asked = true; G.quiz.ask(QZ.cross, n, of); }
      if (s === null && laneS(sc.go) !== null) done(); else if (sc.t > 150) timeout();
      return;
    }
    // bike: it sets off with the car from behind on the left and is coming up beside it at the corner (as the
    // 場面練習 巻き込み確認); the question 32 m before the corner; judged as the car leaves its street
    if (!sc.bike) {
      const b = G.bikes[0]; if (!b) return;
      G.bikePlace(b, sc.ln, Math.max(0, sc.ln.len - 64 - 12), 0); b.go = 'S'; sc.phase = 0;
      b.pace = bb => { const q = laneS(sc.ln); if (bb.el !== sc.ln || q === null) return sc.phase === 0 ? 0 : 4.6; if (P.v < 0.5 && sc.phase === 0) return 0; sc.phase = 1; const gap = q - bb.s; return Math.max(2.5, Math.min(6.5, P.v + (gap > 6 ? 2.2 : gap > 1 ? 1.0 : 0.5))); };
      sc.bike = b; return;
    }
    if (!sc.asked && front !== null && sc.ln.len - front < 32 && Math.abs(P.v) > 1) { sc.asked = true; G.quiz.ask(QZ.bike, n, of); }
    if (!sc.judged) {
      const [fx, fz] = fwd(), leaving = s === null ? P.loc && P.loc.kind === 'junc' : front > sc.ln.len + 0.5;
      if (leaving && sc.phase) {
        sc.judged = true; const b = sc.bike; b.pace = null;
        const fxp = P.x + fx * P.len / 2, fzp = P.z + fz * P.len / 2, alB = (b.x - fxp) * fx + (b.z - fzp) * fz;
        const stillComing = (b.el === sc.ln && b.s < sc.ln.len - 0.5) || (b.el && b.el.conn && b.el.from === sc.ln && b.s < 3);
        if (G.check && alB > -9) G.check('左折の巻き込み確認（自転車）', !stillComing, stillComing ? '自転車より先に曲がった' : '先に行かせた');
        if (stillComing && alB > -9) G.pen('makikomi'); else if (alB > -9) G.good('makiok', '自転車を先に行かせてから左折できました');
      }
    }
    if (sc.judged && laneS(sc.go) !== null) done(); else if (sc.t > 150) timeout();
  }
};
}
