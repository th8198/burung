// 標識図鑑: the signs, signals and road markings of the town, collected the first time each is seen from the
// driver's seat (a sign within about 26 m ahead and facing the car; a marking on the street being driven). Each one
// has what it means, how to drive by it, what the examiner looks for, and two ○× questions written for this game in
// the way the 学科 test asks, so collecting them is the revision for it. Found ones are kept (pd.zukan).
{
const $ = id => document.getElementById(id), P = G.player, net = G.net;
const KEY = 'pd.zukan', saved = G.store.get(KEY, {}), found = saved.found = saved.found || {};
const save = () => G.store.set(KEY, saved);
// [question, true or false, why]
const E = [
  { k: 'stop', name: '一時停止（止まれ）', cat: '規制標識', mean: 'この先の停止線の直前で、一時停止しなければなりません。', how: '停止線の直前（2m以内）でタイヤを完全に止め、左右を目で確かめてから進みます。交差する道の車が先です。', exam: '止まらずに越えると「指定場所不停止」で検定中止。止まる位置が手前すぎると「停止位置不適」。', where: '狭い道が交わる交差点',
    qs: [['「止まれ」の標識がある所では、徐行して安全を確かめれば、止まらずに進んでよい。', false, '必ず停止線の直前で一時停止します。徐行では足りません。'], ['停止線がない「止まれ」では、交差点の直前で一時停止する。', true, '停止線がなければ、交差点の直前で止まります。']] },
  { k: 'limit', name: '最高速度', cat: '規制標識', mean: '数字の速度（km/h）を超えて走ってはいけません。', how: 'メーターを見て、標識の速度以下で走ります。カーブや交差点の前では、さらに手前で速度を落とします。', exam: '超えると「速度超過」で減点。遅すぎて流れに乗れないのも減点の対象です。', where: '大きな通り',
    qs: [['最高速度40の標識がある道路では、40km/hを超えて走ってはいけない。', true, '標識の数字が、その道路で出してよい最高の速度です。'], ['最高速度の標識がない一般道路は、どこでも60km/hまで出してよい。', false, '中央線のない生活道路などは30km/hです（2026年9月から）。ほかの一般道路は60km/hです。']] },
  { k: 'oneway', name: '一方通行', cat: '規制標識', mean: '車は矢印の向きにしか進めません。', how: '矢印と反対向きには入りません。曲がる前に、入る道の標識を確かめます。', exam: '逆向きに入ると「通行禁止違反」で検定中止。', where: '細い通り',
    qs: [['一方通行の道路では、車は矢印の向きにしか進めない。', true, '反対向きに進むのは違反です。'], ['一方通行の道路では、向こうから自転車が来ることはない。', false, '「自転車を除く」の補助標識がある道では、自転車は両方向に通れます。']] },
  { k: 'noentry', name: '車両進入禁止', cat: '規制標識', mean: 'この標識の向こうへ、車は入れません。', how: '一方通行の出口などに立っています。この先へは曲がらずに、別の道を通ります。', exam: '入ると「通行禁止違反」で検定中止。', where: '一方通行の道の出口',
    qs: [['車両進入禁止の標識の先へ、車で入ってはいけない。', true, '標識の向こう側へは、車は入れません。'], ['車両進入禁止の標識がある道は、歩行者も通れない。', false, 'この標識が禁じているのは車の進入です。歩行者は通れます。']] },
  { k: 'xwalk', name: '横断歩道', cat: '指示標識', mean: 'ここに横断歩道があることを示しています。', how: '渡ろうとする人がいないとはっきりわからないときは、横断歩道の手前で止まれる速さで近づきます。渡ろうとする人がいれば止まって先に渡ってもらいます。', exam: '歩行者の通行を妨げると「横断歩行者等妨害」で検定中止。', where: '信号のない横断歩道',
    qs: [['横断歩道を渡ろうとしている人がいたら、横断歩道の手前で一時停止して、先に渡ってもらう。', true, '横断歩道では歩行者が優先です。'], ['横断歩道に人がいなければ、速度を上げて通り過ぎてよい。', false, '人の陰から出てくることもあります。止まれる速さで近づき、安全を確かめて通ります。']] },
  { k: 'rail', name: '踏切あり', cat: '警戒標識', mean: 'この先に踏切があることを知らせています。', how: '速度を落として準備します。踏切の手前の停止線の直前で一時停止し、左右を目で確かめ、止まらずに渡ります。', exam: '一時停止しないと「踏切不停止」で検定中止。左右を見ないと減点。', where: '線路の近く',
    qs: [['信号機のない踏切では、遮断機が上がっていても手前で一時停止する。', true, '踏切の手前では必ず一時停止して、左右を確かめます。'], ['踏切を渡っている途中で、前が詰まったら踏切内で止まって待つ。', false, '先に出られるだけの余地があるのを確かめてから渡り始めます。踏切内では止まりません。']] },
  { k: 'signal', name: '信号機', cat: '信号', mean: '青は進める、黄は止まれ（安全に止まれないときを除く）、赤は止まれ。', how: '黄色は、停止線の手前で安全に止まれるなら止まります。赤では車のどこも停止線を越えないように止めます。', exam: '赤で越えると「信号無視」で検定中止。止まれる黄色で進むのも同じです。', where: '大きな交差点',
    qs: [['黄色の信号は「注意して進め」という意味である。', false, '黄色は止まれの意味です。停止位置で安全に止まれないときだけ、そのまま進めます。'], ['赤信号で止まるときは、停止線を越えないように止まる。', true, '停止線がある所では、その手前で止まります。']] },
  { k: 'pedsig', name: '歩行者用信号', cat: '信号', mean: '横断歩道を渡る人のための信号です。', how: '曲がる先の横断歩道の信号も見ます。青なら人が渡ってくるので、右左折の前に横断歩道の手前で待ちます。', exam: '渡っている人を妨げると検定中止。', where: '信号のある交差点',
    qs: [['右左折する車は、横断歩道を渡っている人の通行を妨げてはいけない。', true, '曲がった先の横断歩道でも、歩行者が優先です。'], ['歩行者用信号が青の点滅のとき、歩行者はまだ渡り始めてよい。', false, '点滅は「渡り始めてはいけない」の合図です。']] },
  { k: 'tomare', name: '止まれ（路面）', cat: '規制標示', mean: '道路に書かれた「止まれ」。標識と同じく一時停止の場所です。', how: '停止線の直前で一時停止します。標識が見えにくいときも、路面の文字で気づけます。', exam: '標識と同じく、止まらないと検定中止。', where: '「止まれ」の交差点の手前',
    qs: [['路面に「止まれ」と書かれていたら、停止線の直前で一時停止する。', true, '標示も標識と同じように守ります。'], ['路面の「止まれ」は標識ではないので、守らなくてもよい。', false, '道路標示も法律で決められた規制です。']] },
  { k: 'stopline', name: '停止線', cat: '規制標示', mean: '止まるときは、この線の手前で止まります。', how: '車の前の端が線を越えない所で止めます。「止まれ」と踏切では、線の直前（2m以内）で止まります。', exam: '越えて止まると「停止位置不適」、赤で越えると「信号無視」。', where: '信号や「止まれ」の手前',
    qs: [['停止線がある所では、車の前の端が線を越えないように止める。', true, '線の手前で止まります。'], ['停止線は、信号のない交差点だけに引かれている。', false, '信号の交差点、「止まれ」、踏切の手前などにも引かれています。']] },
  { k: 'zebra', name: '横断歩道（路面）', cat: '指示標示', mean: '歩行者が道路を渡る場所です。', how: '横断歩道とその手前30mでは、前の車を追い越したり、前に出たりしません。渡る人がいれば手前で止まります。', exam: '歩行者を妨げると検定中止。手前で止まれる速さでないのも減点。', where: '交差点の近く',
    qs: [['横断歩道とその手前30m以内では、前を走る車の横を通って前に出てはいけない。', true, '止まっている車の陰から人が出てくるおそれがあるからです。'], ['横断歩道の上で止まって、信号待ちをしてよい。', false, '横断歩道の上や手前は、歩行者のために空けておきます。']] },
  { k: 'diamond', name: 'ひし形のマーク', cat: '指示標示', mean: 'この先に横断歩道か自転車横断帯があることを知らせています。', how: '見えたら速度を落とし、横断歩道の周りの人や自転車を探します。', exam: '横断歩道に止まれる速さで近づかないと減点の対象です。', where: '横断歩道の30m・50m手前',
    qs: [['道路のひし形のマークは、この先に横断歩道か自転車横断帯があることを示している。', true, '横断歩道に近づいている合図です。'], ['ひし形のマークを見たら、早く通り過ぎるために加速する。', false, '速度を落とし、渡ろうとする人がいないか確かめます。']] },
  { k: 'centerW', name: '中央線（白）', cat: '指示標示', mean: '道路の真ん中を示す白い線です。左側を通行します。', how: '中央線を越えて右側を走りません。右折で横切るときは、対向車を先に通します。', exam: '理由なく越えると「通行区分違反」で検定中止。', where: '2車線の道路',
    qs: [['白い破線の中央線は、安全を確かめれば追い越しのためにはみ出せる場合がある。', true, '黄色の線と違い、白い破線ははみ出し禁止ではありません。'], ['中央線のない道路では、道路の真ん中を走ってよい。', false, '中央線がなくても、左側を通行します。']] },
  { k: 'yellow', name: 'はみ出し禁止（黄色の線）', cat: '規制標示', mean: '追い越しのために、右側にはみ出して通行してはいけません。', how: '前の車が遅くても、この線を越えて追い越しません。', exam: 'はみ出すと「通行区分違反」。', where: '見通しの悪い道や交通量の多い道',
    qs: [['黄色の中央線がある所では、追い越しのために右側へはみ出してはいけない。', true, '黄色の線は、追い越しのためのはみ出し禁止です。'], ['黄色の中央線は、道路の外へ出る右折のためにも横切れない。', false, '禁止は追い越しのためのはみ出しです。道路の外へ出る右折などでは横切れます。']] },
  { k: 'laneline', name: '車線境界線', cat: '指示標示', mean: '同じ向きの車線どうしの境目です。', how: '車線を変えるときは、ミラーで後ろを見て、3秒前に合図を出し、目で確かめてからゆっくり移ります。', exam: '合図が遅い・ないは減点、後ろの車にブレーキを踏ませると検定中止。', where: '片側2車線の道路',
    qs: [['車線を変えるときは、変える3秒前に合図を出す。', true, '進路変更の合図は3秒前です。'], ['車線境界線が黄色の所でも、合図を出せば車線を変えてよい。', false, '黄色の車線境界線は、進路変更が禁止されている所です。']] },
  { k: 'mirror', name: 'カーブミラー', cat: '道路の設備', mean: '見通しの悪い交差点やカーブで、見えない所を映す鏡です。', how: '映っている車や人を参考にしますが、ミラーだけに頼らず、自分の目でも確かめます。', exam: '「止まれ」では、ミラーがあっても一時停止します。', where: '見通しの悪い狭い交差点',
    qs: [['カーブミラーに映った車は、実際より遠くにいるように見えることがある。', true, '凸面の鏡なので、小さく遠くに見えます。'], ['カーブミラーで車が見えなければ、止まらずに交差点に入ってよい。', false, 'ミラーには映らない所もあります。「止まれ」では止まり、目でも確かめます。']] }
];
const BY = {}; for (const e of E) BY[e.k] = e;

// ---- icons: the sign faces as drawn on the street (signals.js); the rest drawn here
const ICON = {
  signal: g => { g.fillStyle = '#5c6166'; rr(g, 6, 34, 84, 28, 8); g.fill(); [['#22f0c8', 20], ['#ffc41f', 48], ['#ff3b24', 76]].forEach(([c, x], i) => { g.fillStyle = i === 0 ? c : '#3a3d40'; g.beginPath(); g.arc(x, 48, 10, 0, 7); g.fill(); }); },
  pedsig: g => { g.fillStyle = '#5c6166'; rr(g, 30, 10, 36, 76, 6); g.fill(); g.fillStyle = '#ff3b24'; g.beginPath(); g.arc(48, 30, 9, 0, 7); g.fill(); g.fillStyle = '#22c8f0'; g.beginPath(); g.arc(48, 64, 9, 0, 7); g.fill(); },
  tomare: g => { asphalt(g); g.fillStyle = '#eceae2'; g.font = `900 30px ${G.JP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('止まれ', 48, 50); },
  stopline: g => { asphalt(g); g.fillStyle = '#eceae2'; g.fillRect(8, 56, 80, 9); },
  zebra: g => { asphalt(g); g.fillStyle = '#eceae2'; for (let x = 10; x < 90; x += 16) g.fillRect(x, 20, 9, 56); },
  diamond: g => { asphalt(g); g.strokeStyle = '#eceae2'; g.lineWidth = 5; g.beginPath(); g.moveTo(48, 12); g.lineTo(68, 48); g.lineTo(48, 84); g.lineTo(28, 48); g.closePath(); g.stroke(); },
  centerW: g => { asphalt(g); g.fillStyle = '#eceae2'; for (let y = 6; y < 96; y += 26) g.fillRect(44, y, 8, 14); },
  yellow: g => { asphalt(g); g.fillStyle = '#e8ab00'; g.fillRect(44, 0, 8, 96); },
  laneline: g => { asphalt(g); g.fillStyle = '#eceae2'; g.fillRect(10, 0, 5, 96); for (let y = 6; y < 96; y += 26) g.fillRect(46, y, 5, 14); },
  mirror: g => { g.fillStyle = '#e4762b'; g.fillRect(45, 40, 6, 56); g.beginPath(); g.arc(48, 32, 24, 0, 7); g.fill(); g.fillStyle = '#d9e4ea'; g.beginPath(); g.arc(48, 32, 19, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(41, 25, 6, 0, 7); g.fill(); }
};
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function asphalt(g) { g.fillStyle = '#4a4d52'; rr(g, 2, 2, 92, 92, 12); g.fill(); }
function icon(k, size) {
  const c = document.createElement('canvas'); c.width = c.height = 96; c.style.width = c.style.height = size + 'px';
  const g = c.getContext('2d'), t = G.SIGNTEX && G.SIGNTEX[k];
  if (t && t.image) { const im = t.image, w = im.width, h = im.height, s = Math.min(88 / w, 88 / h); g.drawImage(im, 48 - w * s / 2, 48 - h * s / 2, w * s, h * s); }
  else if (ICON[k]) ICON[k](g);
  return c;
}

// ---- seeing them: four times a second while driving (not in the car park, not in a replay)
// (a new entry is told once the car has stood still for a moment, several in one line: never while driving past,
// so a warning about someone on the road always comes first, and not before the car has first driven off, so the way
// to start is all that is said at the kerb)
let T = 0, still = 0;
const told = [];
const see = k => {
  if (found[k] || !BY[k]) return;
  found[k] = Date.now(); save();
  if (G.renderSummary) G.renderSummary();
  const m = G.mode.s;
  if (!(m && m.exam) && !(G.demo && G.demo.quiet)) told.push(BY[k].name);
};
const tell = () => {
  if (!told.length) return;
  G.toast(`図鑑に登録：${told[0]}${told.length > 1 ? ` ほか${told.length - 1}件` : ''}`, 'ok zk');
  told.length = 0;
};
const Z = G.zukan = { entries: E, found, see };
Z.update = dt => {
  still = Math.abs(P.v) < 0.3 ? still + dt : 0;
  const s0 = G.mode.s; if (s0 && Math.abs(P.v) > 2) s0.zkOff = true;
  if (still > 1 && told.length && G.running && s0 && s0.zkOff) tell();
  T -= dt; if (T > 0) return; T = 0.25;
  const m = G.mode.s; if (!m || G.inLotStage() || (G.replay && G.replay.on) || (G.proc && G.proc.on)) return;
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  for (const s of G.signs || []) {
    if (found[s.k]) continue;
    const dx = s.x - P.x, dz = s.z - P.z, al = dx * fx + dz * fz;
    if (al < 3 || al > 26 || Math.abs(dx * fz - dz * fx) > 9) continue;
    if (s.k !== 'xwalk' && Math.sin(s.th) * fx + Math.cos(s.th) * fz > -0.3) continue;   // (the face toward the driver)
    see(s.k);
  }
  for (const [x, z] of G.curveMirrors || []) { const dx = x - P.x, dz = z - P.z, al = dx * fx + dz * fz; if (al > 3 && al < 22 && Math.abs(dx * fz - dz * fx) < 8) see('mirror'); }
  const la = net.laneAt(P.x, P.z, fx, fz), ln = la && la.lane;
  if (!ln || !P.loc || P.loc.kind !== 'road') return;
  const e = ln.e, rest = ln.len - la.s;
  if (e.center === 'yellow') see('yellow'); else if (e.center === 'white' || e.center === 'whiteSolid') see('centerW');
  if (ln.n >= 2) see('laneline');
  if (ln.stopLine && rest < 30) { see('stopline'); if (ln.ctrl === 'stop' && (G.tomare || []).some(t => t.ln === ln)) see('tomare'); }
  if (ln.end && ln.end.cross && rest < 30) see('zebra');
  if (ln.end && ln.end.cross && !e.course && rest > 30 && rest < 62) see('diamond');
  if (ln.ctrl === 'sig' && rest < 70) { see('signal'); if (ln.end && ln.end.cross) see('pedsig'); }
};

// ---- the page (a tab of the menu): what has been found, each one opened with what it means and its questions
Z.render = () => {
  const root = $('zukan'); if (!root) return;
  root.innerHTML = '';
  const n = E.filter(e => found[e.k]).length;
  const h = document.createElement('p'); h.className = 'zhead';
  h.innerHTML = `見つけた標識・標示 <b>${n} / ${E.length}</b>　府中の道やコースを走ると、初めて見たものがここに入ります。開くと意味と○×問題があります。`;
  root.appendChild(h);
  const grid = document.createElement('div'); grid.className = 'zgrid';
  for (const e of E) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'zcard' + (found[e.k] ? '' : ' no');
    const ic = icon(e.k, 56); if (!found[e.k]) ic.style.filter = 'grayscale(1) brightness(.6) opacity(.45)';
    const t = document.createElement('b'); t.textContent = found[e.k] ? e.name : '？？？';
    const c = document.createElement('span'); c.textContent = found[e.k] ? e.cat : `ヒント：${e.where}`;
    b.append(ic, t, c); b.onclick = () => found[e.k] ? detail(e) : null; b.disabled = !found[e.k];
    grid.appendChild(b);
  }
  root.appendChild(grid);
};
function detail(e) {
  const root = $('zukan'); root.innerHTML = '';
  const top = document.createElement('div'); top.className = 'ztop';
  const back = document.createElement('button'); back.type = 'button'; back.className = 'tab'; back.textContent = '← 一覧へ'; back.onclick = Z.render;
  top.append(back); root.appendChild(top);
  const head = document.createElement('div'); head.className = 'zdhead';
  const ic = icon(e.k, 88); const tt = document.createElement('div'); tt.innerHTML = `<p class="lstep">${e.cat}</p><h3>${e.name}</h3>`;
  head.append(ic, tt); root.appendChild(head);
  const dl = document.createElement('dl'); dl.className = 'lrows';
  for (const [k, v] of [['意味', e.mean], ['運転', e.how], ['検定', e.exam]]) { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; dl.append(dt, dd); }
  root.appendChild(dl);
  const qh = document.createElement('p'); qh.className = 'lhead'; qh.textContent = '○×で確かめましょう（学科試験の形）'; root.appendChild(qh);
  for (const [q, ok, why] of e.qs) {
    const box = document.createElement('div'); box.className = 'zq';
    const p = document.createElement('p'); p.textContent = q;
    const row = document.createElement('div'); row.className = 'zqb';
    const res = document.createElement('p'); res.className = 'zqr'; res.hidden = true;
    for (const [lab, val] of [['○', true], ['×', false]]) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'zox'; b.textContent = lab;
      b.onclick = () => { for (const x of row.children) x.disabled = true; b.classList.add(val === ok ? 'right' : 'wrong'); res.textContent = `${val === ok ? '正解' : '不正解'}（答え：${ok ? '○' : '×'}）　${why}`; res.hidden = false; };
      row.appendChild(b);
    }
    box.append(p, row, res); root.appendChild(box);
  }
}
}
