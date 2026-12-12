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
      S.sc = { ln, opp: ln.dir > 0 ? ln.e.lanesB[0] : ln.e.lanesF[0], car: null, phase: 0, maxKmh: 0, minGap: 9, waited: false, done: false };
      return [{ t: 'start' }, { t: 'scene', say: L('좁은 길이에요. 맞은편에서 차가 와요. 왼쪽으로 붙고, 천천히 지나가거나 멈춰서 먼저 보내요', '狭い道です。向こうから車が来ます。左に寄せて、ゆっくりすれ違うか、止まって先に通しましょう') }, { t: 'curbstop' }];
    },
    update(S) {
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
      if (sc.phase !== 1) return;
      const rx = o.x - P.x, rz = o.z - P.z, al = rx * fx + rz * fz, lat = Math.abs(rx * fz - rz * fx), half = (o.len + P.len) / 2;
      // stopping close to the left edge while it comes on is the textbook way to give way
      if (al > 0 && al < 25 && Math.abs(P.v) < 0.3) { const r = leftRoom(); if (r !== null && r < 0.7) sc.waited = true; }
      if (Math.abs(al) < half + 0.5) { sc.maxKmh = Math.max(sc.maxKmh, Math.abs(P.v) * 3.6); const g = lat - (o.W + P.W) / 2; if (g < sc.minGap) { sc.minGap = g; sc.dbg = { npcLat: +o.lat.toFixed(2), npcLatT: +o.latT.toFixed(2), myLeftRoom: +(leftRoom() || 0).toFixed(2), npcW: o.W, al: +al.toFixed(1) }; } }
      if (hyp(rx, rz) < half + 1 && P.hitV > 0) sc.hit = true;
      if (al < -half - 1 || hyp(rx, rz) > 140) {
        sc.phase = 2; sc.done = true; o.cap = undefined;
        if (sc.minGap > 8) return;   // it went elsewhere: nothing to judge
        const bad = [o.gaveWay === P && 'passleft', sc.maxKmh > 15 && 'passfast', sc.minGap < 0.3 && 'passgap'].filter(Boolean);
        for (const k of bad) G.pen(k);
        if (bad.length || sc.hit) return;
        if (sc.waited) G.good('passok', L('왼쪽에 붙여 멈추고 먼저 보냈어요. 아주 좋아요', '左に寄せて止まり、先に通せました。とても良いです'));
        else if (sc.maxKmh <= 10 && sc.minGap >= 0.3) G.good('passok', L('왼쪽에 붙여 천천히 지나갔어요', '左に寄せ、ゆっくりすれ違えました'));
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
      S.sc = { ln, turn, bike: null, phase: 0, done: false };
      return [{ t: 'start' }, { t: 'drive', to: turn.to, say: L('다음 교차로를 좌회전해요. 왼쪽 뒤에서 자전거가 올 수 있어요. 거울과 눈으로 확인해요', '次の交差点を左折します。左後ろから自転車が来るかもしれません。ミラーと目で確かめましょう') }, { t: 'curbstop' }];
    },
    update(S) {
      const sc = S.sc, ln = sc.ln;
      if (!sc.bike) {
        const b = G.bikes[0]; if (!b) return;
        G.bikePlace(b, ln, Math.max(0, ln.len - 64 - 12), 0); b.go = 'S';
        // it sets off with the car and closes in from behind, so that it is coming up on the left as the car reaches
        // the corner; once level with the car it keeps a little faster than it, and rides on at its own pace after
        b.pace = bb => { const s = laneS(ln); if (bb.el !== ln || s === null) return sc.phase === 0 ? 0 : 4.6; if (P.v < 0.5 && sc.phase === 0) return 0; sc.phase = 1; const gap = s - bb.s; return Math.max(2.5, Math.min(6.5, P.v + (gap > 6 ? 2.2 : gap > 1 ? 1.0 : 0.5))); };
        sc.bike = b; return;
      }
      if (sc.done) return;
      const b = sc.bike, s = laneS(ln), [fx, fz] = fwd();
      // the moment the car leaves its street for the corner: where is the bicycle?
      const front = s === null ? null : s + P.len / 2;
      const leaving = s === null ? P.loc && P.loc.kind === 'junc' : front > ln.len + 0.5;
      if (!leaving || sc.phase === 0) return;
      sc.done = true; b.pace = null;
      const fxp = P.x + fx * P.len / 2, fzp = P.z + fz * P.len / 2, alB = (b.x - fxp) * fx + (b.z - fzp) * fz;
      const stillComing = (b.el === ln && b.s < ln.len - 0.5) || (b.el && b.el.conn && b.el.from === ln && b.s < 3);
      if (stillComing && alB > -9) G.pen('makikomi');
      else if (alB > -9) G.good('makiok', L('자전거를 먼저 보내고 좌회전했어요', '自転車を先に行かせてから左折できました'));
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
      return [{ t: 'start' }, { t: 'drive', to: go.to, say: L('이 앞에 신호 없는 횡단보도가 있어요. 건너려는 사람이 있으면 멈춰서 먼저 보내요', 'この先に信号のない横断歩道があります。渡ろうとしている人がいたら止まって先に渡ってもらいます') }, { t: 'curbstop' }];
    },
    update(S) {
      const sc = S.sc, ln = sc.ln;
      if (!sc.ped) {
        // an adult on the left kerb (the side the car comes along), not a child
        const p = G.peds.find(q => !q.kid && !q.dash); if (!p) return;
        G.pedWaitAt(p, ln.e, ln.dir > 0 ? 1 : -1, ln.to, ln.end); p.hold = true; sc.ped = p; return;
      }
      const s0 = laneS(ln); if (sc.ped.hold && s0 !== null && ln.len - s0 < 22) sc.ped.hold = false;
      // the car has stopped for them: they go (instead of waiting for every other car round the junction too)
      if (!sc.ped.hold && sc.ped.wi === 1 && !sc.ped.crossing && s0 !== null && ln.len - s0 < 22 && Math.abs(P.v) < 0.3) sc.ped.waitT = 16;
      // the rules judge it (横断歩行者妨害, or "let them cross"); the scene is over once the car is past
      const s = laneS(ln); if (s === null && sc.ped.cross === null) sc.done = true;
    }
  },

  // ---- スーパーまで: from home to the supermarket, then back into a bay in its car park
  market: {
    setup(S) {
      // the street that leaves the map on the east, nearest the car park
      const O = G.LOT.origin, exits = net.lanes.filter(l => l.exit && !l.e.course && l.len > 30 && l.pts[l.pts.length - 1][0] > G.HX - 40 && G.polyAt(l.pts, l.cum, l.len).dx > 0.5);
      const ln = exits.map(l => [Math.abs(l.pts[l.pts.length - 1][1] - O.z), l]).sort((a, b) => a[0] - b[0]).map(x => x[1])[0]; if (!ln) return null;
      G.spawn();
      S.sc = { ln, done: false };
      return [{ t: 'start' }, { t: 'drive', to: ln, say: L('집에서 마트까지 운전해요. 안내를 따라가요', '家からスーパーまで運転します。案内に従って走りましょう') }, { t: 'market' }];
    },
    update() {}
  }
};
}
