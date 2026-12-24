// Chapter 1 uses the normal driving engine and its final result. The player's practice car,
// practice scores and the shop's non-consumable entitlements stay in their existing stores.
{
const $ = id => document.getElementById(id);
const KEY = 'pd.career.v1';
const rounds = [
  { id: 't0', name: '白線にぴたり', goal: 'ブレーキとDを覚えて、白線の手前で停止。', bonus: '白線の手前50cm以内', pay: 120 },
  { id: 'p1', name: '初めての車庫入れ', goal: 'ハンドルはまっすぐ。Rでゆっくり下がり、枠内でPに。', bonus: '中央から20cm以内・傾き4°以内', pay: 180 },
  { id: 'm3', name: '歩行者にゆずろう', goal: '横断歩道では歩行者を優先。通過後は左に寄せて停車。', bonus: '左の合図を出して停車', pay: 240 },
  { id: 'm1', name: '路地のすれ違い', goal: '左に寄せて対向車とすれ違い、道の左端に停車。', bonus: 'すれ違いは時速10km以下・間隔30cm以上', pay: 320 },
  { id: 'm4', name: 'ひとりでお買い物', goal: '家からスーパーまで安全に運転し、最後はバックで駐車。', bonus: '最初の駐車で中央から30cm以内', pay: 500 }
];
const prices = { nbox: 0, yaris: 300, jimny: 480, sienta: 650, prius: 850, roadster: 1100, alphard: 1350 };
const paints = [
  { name: '標準', cost: 0 }, { name: 'ラグーン', hex: 0x00ac9c, cost: 80 },
  { name: '夕焼け', hex: 0xff652e, cost: 100 }, { name: '藤色', hex: 0x9478ee, cost: 120 },
  { name: '黄金', hex: 0xffb509, cost: 0, trophy: true }
];
const rims = [
  { name: 'シルバー', hex: 0xd4d8dc, cost: 0 }, { name: 'ブロンズ', hex: 0xd69451, cost: 120 },
  { name: '黒鉄', hex: 0x303644, cost: 100 }, { name: 'ルビー', hex: 0xed3649, cost: 150 }
];
const rimMaterial = i => i ? (rims[i].mat ||= G.std(rims[i].hex, { userData:{wheelDesign:i}, metalness: 0.63, roughness: 0.26, envMapIntensity: 1.4 })) : undefined;
function read() {
  // Work on a snapshot even if an app's storage adapter returns its in-memory record.
  const d = G.store.get(KEY, null);
  if (!d) return { points: 0, best: {}, cars: ['nbox'], selected: 'nbox', parts: [], builds: {} };
  return { ...d, best: {...d.best}, cars: [...d.cars], parts: [...d.parts], builds: {...d.builds} };
}
const owns = (d, id) => d.cars.includes(id) || G.shop.carOwned(id);
const picked = d => owns(d, d.selected) ? d.selected : 'nbox';
const cleared = d => rounds.filter(r => d.best[r.id]).length;
const unlocked = (d, i) => i >= 0 && i < rounds.length && (!i || !!d.best[rounds[i-1].id]);
const stars = d => rounds.reduce((n,r) => n + (d.best[r.id] || 0), 0);
const money = n => n.toLocaleString('ja-JP') + ' P';
const no = i => String(i + 1).padStart(2,'0');
const grade = n => '★'.repeat(n) + '☆'.repeat(3-n);
const build = (d,id) => d.builds[id] || { paint: 0, rim: 0 };
function spec(id, tune) {
  return { id, color: paints[tune.paint].hex ?? G.CARS[id].colors[0], rim: rimMaterial(tune.rim) };
}
function prepare(id, opts) {
  const d = read(), i = opts.chapter - 1, car = picked(d);
  if (!unlocked(d,i) || rounds[i].id !== id || opts.demo || (opts.drill && id !== 't0')) return null;
  return spec(car, build(d,car));
}
function start(i) {
  if (!unlocked(read(), i)) return;
  close();
  G.ui.begin(rounds[i].id, { chapter: i+1, aligned: i === 1, noIntro: true });
}
// A clear, clean driving and a round-specific skill each earn a star. Only improvements
// pay the star bonus. A retry earns 20% of the first-clear value, even after a perfect run.
function finish(s) {
  if (s.chapterResult) return;
  const i = s.opts.chapter - 1, r = rounds[i], d = read(), tr = G.LOT.tr;
  const out = s.chapterResult = { i, gain: 0, n: 0, reason: 'もう一度挑戦できます' };
  if (!unlocked(d,i) || r.id !== s.st.id || G.devRun || s.opts.demo || (s.drill && i !== 0)) return;
  const has = (...keys) => s.log.some(l => keys.includes(l.key));
  if (s.outcome.outcome !== 'cleared' || s.outcome.severe || s.result !== 'done') {
    out.reason = s.outcome.severe ? '安全に走って、もう一度挑戦しましょう' : tr?.tip && i === 1 ? tr.tip : r.goal;
    return;
  }
  let precision = false;
  if (i === 0) {
    if (!s.complete || !(s.stopCm >= 0) || !s.checks?.some(c => c.ok && /白い線/.test(c.name))) { out.reason = '白線の手前でもう一度止まってみましょう'; return; }
    precision = s.stopCm >= 0 && s.stopCm <= 50;
  } else if (i === 1 || i === 4) {
    if (!s.outcome.parked || tr?.how !== 'parked' || tr.demo || (i === 4 && !s.inLot)) return;
    precision = i === 1 ? Math.abs(tr.off) <= .20 && tr.ang <= 4 : s.outcome.tries === 1 && Math.abs(tr.off) <= .30;
  } else {
    if (!s.complete || !s.sc?.done) return;
    if (i === 2 && has('ped')) { out.reason = '歩行者が渡り終わるまで待ちましょう'; return; }
    if (i === 3 && (s.sc.hit || has('passgap','passfast','passleft'))) { out.reason = '左に寄せて速度を落とし、間隔を空けましょう'; return; }
    precision = i === 2 ? !has('stopsig') : s.sc.maxKmh <= 10 && s.sc.minGap >= .3 && s.sc.minGap < 8;
  }
  // Practice records penalties with zero exam points. The event itself is the mistake.
  const clean = !s.log.length && (![1,4].includes(i) || !G.LOT.stats.touch);
  const n = 1 + Number(clean) + Number(precision), prev = d.best[r.id] || 0;
  const gain = (prev ? r.pay / 5 : r.pay) + Math.max(0, n - Math.max(1,prev)) * 30;
  d.points += gain;
  d.best[r.id] = Math.max(n,prev);
  if (!G.store.set(KEY, d)) { out.reason = '保存できませんでした。空き容量を確認してください'; out.unsaved = true; return; }
  Object.assign(out, { n, gain, clean, precision, first: !prev, best: d.best[r.id] });
  G.track('chapter_clear', { round: i+1, stars: n, points: gain, first: !prev });
}
function report(s) {
  const {i, gain, n, clean, precision, reason, first, best, unsaved} = s.chapterResult;
  const box = $('crResult'), next = $('rnext'), d = read(), final = i === rounds.length-1;
  box.hidden = false;
  $('rtitle').textContent = unsaved ? '保存できませんでした' : !n ? 'もう一度挑戦' : final ? '第1章 クリア！' : 'ラウンド ' + no(i) + ' クリア！';
  $('rtitle').className = n ? 'good' : 'neutral';
  $('rscore').innerHTML = [...grade(n)].map((star,k) => '<span class="cr-star' + (k<n?' earned':'') + '">' + star + '</span>').join('');
  $('runit').textContent = n ? 'ベスト ' + grade(best) : rounds[i].name;
  if (i === 1 && n) {
    const t = G.LOT.tr;
    $('rsub').textContent += '　中央から' + Math.round(Math.abs(t.off)*100) + 'cm・傾き' + t.ang.toFixed(1) + '°';
  }
  box.innerHTML = `<div><strong>${n ? '+' + money(gain) : 'ROUND ' + no(i)}</strong>　残高 ${money(d.points)}
    <small>${n ? (clean ? '✓' : '☆') + ' ミスなし　' + (precision ? '✓ ' : '☆ ') + rounds[i].bonus : ''}</small></div>
    <button type="button" id="crReward"></button>`;
  if (!n) box.querySelector('small').textContent = reason;
  if (n) {
    const line = document.createElement('small');
    line.textContent = final ? '第1章　★ ' + stars(d) + ' / 15　限定色「黄金」獲得' : '次の目標　' + rounds[i+1].goal;
    box.firstElementChild.appendChild(line);
  }
  $('crReward').textContent = final && n ? '黄金カラーを試す ›' : !owns(d,'yaris') && d.points >= prices.yaris ? '新しい車が買えます ›' : 'ガレージ ›';
  $('crReward').onclick = () => { G.ui.menu(); open('garage', final && n ? 4 : undefined); };
  next.hidden = !n; next.className = 'go';
  next.textContent = final ? '第1章の記録' : '次へ · ' + (rounds[i+1]?.name || '');
  next.onclick = !n ? null : final ? () => { G.ui.menu(); open('map'); } : () => start(i+1);
  $('rretry').className = n ? 'go alt' : 'go';
  $('rretry').onclick = () => start(i);
  $('rmenu').textContent = 'コース一覧';
  $('rmenu').onclick = () => { G.ui.menu(); open('map'); };
  if (final && n) $('rDrive').hidden = false;
  if (first && G.sfx) G.sfx('ok');
}

// Reuse the existing WebGL turntable. Changing the preview never changes the practice car.
const panel = document.createElement('dialog');
panel.id = 'career'; panel.setAttribute('aria-label','ドライブチャレンジ');
panel.innerHTML = `<div class="cr-head"><button id="crClose" aria-label="ホームに戻る">←</button>
  <button id="crMapTab">チャレンジ</button><button id="crCarTab">ガレージ</button>
  <b id="crFunds"></b></div><div id="crMap"></div>
  <div id="crShop" hidden><section><div id="crStudio"></div><div id="crStudioName"></div>
    <button id="crInspect" aria-label="拡大して見る" aria-expanded="false"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10V4h6m6 0h6v6M3 14v6h6m6 0h6v-6"/></svg></button>
    <div id="crAngles" hidden><button data-angle="front">フロント</button><button data-angle="side">サイド</button><button data-angle="rear">リア</button><button data-angle="auto">自動回転</button></div>
    <div id="crSpecs"></div></section><div id="crEdit"></div>
  <div id="crInventory"></div></div><div id="crNotice" role="status"></div>`;
document.body.append(panel);
const canvas = $('preview'), origin = canvas.parentNode;
let tab='looks', paintIndex=0;
let view, resetPreview, page, focusRound, car, tune, busy = false, confirming = '';
let noticeTimer;
function confirmFit(message){
  clearTimeout(noticeTimer);
  const notice=$('crNotice');
  notice.textContent=message;
  noticeTimer=setTimeout(()=>{if(notice.textContent===message) notice.textContent='';},2500);
}
function home() {
  const d = read(), level = cleared(d);
  $('hStars').textContent = stars(d);
  $('hRounds').textContent = level + '/5';
  $('hPoints').textContent = d.points.toLocaleString('ja-JP');
}
function inspect(on) {
  panel.classList.toggle('inspecting',on);
  $('crInspect').setAttribute('aria-expanded',String(on));
  $('crInspect').setAttribute('aria-label',on?'ガレージへ戻る':'拡大して見る');
  $('crAngles').hidden=!on;
  $('crEdit').inert=on;
  $('crInventory').inert=on;
  if(!on)view.angle('hero');
  $('crInspect').focus({preventScroll:true});
}
$('crInspect').onclick=()=>inspect(!panel.classList.contains('inspecting'));
panel.querySelectorAll('[data-angle]').forEach(button=>button.onclick=()=>view.angle(button.dataset.angle));
function close() {
  if (!panel.open || busy) return;
  if (panel.classList.contains('inspecting')) {inspect(false);return;}
  if (canvas.parentNode !== origin) { origin.prepend(canvas); resetPreview(); }
  panel.close(); home();
}
panel.oncancel = e => { e.preventDefault(); close(); };
$('crOpen').onclick = $('crMapTab').onclick = () => open('map');
$('crGarage').onclick = $('crCarTab').onclick = () => open('garage');
$('crClose').onclick = close;
function open(where, trophy, loan) {
  if (busy) return;
  const d = read();
  if (panel.classList.contains('inspecting')) inspect(false);
  page = where; confirming = ''; tab=loan?'loan':'looks';paintIndex=0;panel.dataset.page=where;
  $('crNotice').textContent = '';
  $('crMapTab').setAttribute('aria-pressed',page === 'map');
  $('crCarTab').setAttribute('aria-pressed',page === 'garage');
  $('crShop').hidden = page !== 'garage';
  $('crMap').hidden = page !== 'map';
  if (!panel.open) panel.showModal();
  if (page === 'garage') {
    $('crStudio').appendChild(canvas);
    car = loan || picked(d); tune = {...build(d,car)};
    if(loan) paintIndex=Math.max(0,G.CARS[loan].colors.indexOf(G.store.get('pd.color',null)));
    if (trophy) tune.paint = trophy;
  } else {
    if (canvas.parentNode !== origin) { origin.prepend(canvas); resetPreview(); }
    focusRound = Math.min(cleared(d), rounds.length-1);
  }
  refresh(); panel.scrollTop = 0;
}
function refresh() {
  home();
  if (!panel.open) return;
  const d = read();
  $('crFunds').textContent = money(d.points);
  if (page === 'garage') garage(d); else map(d);
}
function map(d) {
  const i = focusRound, r = rounds[i], done = cleared(d), full = done === rounds.length, best = d.best[r.id];
  const root = $('crMap');
  root.innerHTML = `<div class="cr-hero"><small>CHAPTER　01　 /　 FUCHU</small><h2>はじめての街乗り</h2>
    <b>${full ? '全ラウンド達成' : 'クリア ' + done + ' / 5'}　 <span>★ ${stars(d)} / 15</span></b></div>
    <div class="cr-track">${rounds.map((q,j) => `<button data-round="${j+1}" aria-pressed="${j===i}" class="${d.best[q.id]?'won':''}" ${unlocked(d,j)?'':'disabled'}>
    <b>${no(j)}</b><span>${q.name}</span><small>${d.best[q.id]?grade(d.best[q.id]):unlocked(d,j)?'挑戦する':'未開放'}</small></button>`).join('')}</div>
    <div class="cr-brief"><div><small>ROUND　${no(i)}　 /　 ${i===4?'FINAL':'難しさ ' + '●'.repeat(i+1) + '○'.repeat(4-i)}</small>
    <h3>${r.name}</h3><p>${r.goal}</p><p>★ クリア　★ ミスなし　★ ${r.bonus}</p></div>
    <div><b>${best?'再挑戦':'初クリア'}　+${money(best?r.pay/5:r.pay)}</b>
    <small>初めて取る★2・★3は各 +30 P</small>
    <button class="cr-go" id="crStart">${best?'もう一度走る':'スタート'}　→</button></div></div>
    <div class="cr-foot"><button id="crSwap">${G.carName(picked(d))}　変更 ›</button>
    <span>${full?'黄金カラーを獲得！':'第1章クリアで限定色「黄金」を獲得'}</span></div>`;
  root.querySelectorAll('[data-round]').forEach(b => b.onclick = () => { focusRound = Number(b.dataset.round)-1; map(d); $('crStart').focus({preventScroll:true}); });
  $('crStart').onclick = () => start(i);
  $('crSwap').onclick = () => open('garage');
}
function choices(list, key, d) {
  return list.map((part,i) => {
    const locked = part.trophy && cleared(d) < rounds.length;
    const hex = (part.hex ?? G.CARS[car].colors[0]).toString(16).padStart(6,'0');
    const label = locked ? '第1章クリアで開放' : part.cost && !d.parts.includes(key+i) ? money(part.cost) : '装着可能';
    return `<button data-${key}="${i}" aria-label="${part.name} ${label}" title="${part.name} ${label}" aria-pressed="${tune[key]===i}" ${locked?'disabled':''}><i style="background:#${hex}"></i></button>`;
  }).join('');
}
// Prices are incremental per vehicle. Lower tiers remain available after upgrading.
const equipment = [
  ['motor','エンジン','駆動力',8,[0,120,220,360]],
  ['brake','ブレーキ','制動力',6,[0,100,180,300]]
];
const partId = (key,i) => car + ':' + key + ':' + i;
function tuning(d) {
  return equipment.map(([key,label,unit,percent,costs])=>{
    const level=tune[key]||0;
    return `<div class="kitLine"><span>${label} <small>${unit} +${level*percent}%</small></span>
      <div>${costs.map((cost,i)=>{
        let price=0;
        for(let n=1;n<=i;n++) if(!d.parts.includes(partId(key,n))) price+=costs[n];
        return `<button data-kit="${key}" data-lv="${i}" aria-pressed="${level===i}">${i?'LV '+i:'標準'}<small>${price?money(price):'装着可'}</small></button>`;
      }).join('')}</div></div>`;
  }).join('');
}
function order(d) {
  const parts = [], price = owns(d,car) ? 0 : prices[car];
  let total = price;
  for (const [k, list] of [['paint',paints],['rim',rims]]) {
    const part = list[tune[k]];
    if (part.trophy && cleared(d) < rounds.length) return null;
    if (part.cost && !d.parts.includes(k+tune[k])) { total += part.cost; parts.push(k+tune[k]); }
  }
  for (const [key,,,,costs] of equipment) {
    for(let n=1;n<=(tune[key]||0);n++){
      const id=partId(key,n);
      if (!d.parts.includes(id)) { parts.push(id); total+=costs[n]; }
    }
  }
  return { total, parts, price };
}
// Side profiles are derived from each car's actual dimensions and paint.
function silhouette(id,color){
  const s=G.CARS[id],x=f=>Math.round(100*f/s.L),y=h=>Math.round(43-100*h/s.L);
  const line=pts=>pts.map(([f,h])=>x(f)+','+y(h)).join(' ');
  const windows=[s.belt[0],...s.prof.filter(([f,h])=>f>s.belt[0][0]&&f<s.belt[1][0]&&h>s.belt[0][1]),s.belt[1]];
  const paint='#'+color.toString(16).padStart(6,'0');
  const tyres=[s.fo,s.fo+s.wb].map(f=>'<circle cx="'+x(f)+'" cy="'+y(s.tr)+'" r="'+x(s.tr)+'" fill="#0d1825" stroke="#8699aa" stroke-width="1.3"/><circle cx="'+x(f)+'" cy="'+y(s.tr)+'" r="'+x(.57*s.tr)+'" fill="#c7d6e3"/>').join('');
  return '<svg class="carSketch" viewBox="-2 -11 104 58" aria-hidden="true"><polygon fill="'+paint+'" stroke="#bed7ea" points="'+line(s.prof)+'"/><polygon fill="#14283c" stroke="'+paint+'" stroke-width="3" points="'+line(windows)+'"/><path stroke="#486077" d="M4 31H97"/>'+tyres+'</svg>';
}
function garage(d) {
  const cfg = spec(car,tune), carSpec = G.CARS[car], plan = order(d), saved = build(d,car);
  const same = picked(d) === car && saved.paint === tune.paint && saved.rim === tune.rim &&
    equipment.every(([key])=>(tune[key]||0)===(saved[key]||0));
  const { total, price } = plan, left = total - d.points, canBuy = price && G.shop.carPrice(car);
  const loan = tab==='loan', ids=Object.keys(prices);
  view.set(car, loan ? carSpec.colors[paintIndex] : cfg.color, loan ? undefined : cfg.rim); view.start();
  $('crStudio').dataset.model = no(ids.indexOf(car));
  $('crStudioName').innerHTML = `<small>${loan?'PRACTICE　/　レンタル':owns(d,car)?'MY GARAGE　/　所有':'SHOWROOM　/　'+money(price)}</small><h2>${G.carName(car)}</h2>`;
  $('crSpecs').innerHTML = `<span>${Math.round(carSpec.kw*1.36)} <small>PS</small></span><span>${carSpec.kg} <small>kg</small></span><span>${carSpec.W.toFixed(2)} <small>m 幅</small></span><small>↔ ドラッグで回転</small>`;
  $('crInventory').innerHTML = Object.entries(prices).map(([id,p],i) => `<button data-car="${id}" aria-pressed="${car===id}"><b>${no(i)}　${loan?(G.player.id===id?'選択中':'無料'):picked(d)===id?'使用中':owns(d,id)?'所有':money(p)}</b>${silhouette(id,id===car?(loan?carSpec.colors[paintIndex]:cfg.color):spec(id,build(d,id)).color)}<span>${G.carName(id)}</span></button>`).join('');
  $('crEdit').innerHTML = `<nav>${['外装','強化','練習車'].map((t,i)=>`<button data-shopview="${['looks','kit','loan'][i]}" aria-pressed="${tab===['looks','kit','loan'][i]}">${t}</button>`).join('')}</nav>
    <div class="kitBody" ${tab==='looks'?'':'hidden'}>
    <div class="cr-parts"><span>ボディ <small>${paints[tune.paint].name}</small></span>${choices(paints,'paint',d)}</div>
    <div class="cr-parts"><span>ホイール・内装 <small>${rims[tune.rim].name}</small></span>${choices(rims,'rim',d)}</div></div>
    <div class="kitBody" ${tab==='kit'?'':'hidden'}>${tuning(d)}</div>
    <div class="kitBody" ${loan?'':'hidden'}><b>練習用カラー</b><div class="cr-parts">${carSpec.colors.map((v,i)=>`<button data-loan="${i}" aria-label="カラー ${i+1}" aria-pressed="${paintIndex===i}"><i style="background:#${v.toString(16).padStart(6,'0')}"></i></button>`).join('')}</div><small>教習・検定は全車種無料。標準の性能で走ります。</small>
      <button class="cr-go" id="useLoan">練習車に設定　→</button></div>
    <div ${loan?'hidden':''}>
      <small>${tab==='kit'?'車種別・ドライブ専用。下位レベルを含む価格。':'外装パーツは全車共通。'}${total && price?'　車両 '+money(price)+' ＋ パーツ '+money(total-price):''}</small>
      <div class="cr-actions"><button class="cr-go" id="crEquip" ${left>0||busy?'disabled':''}></button>
      ${canBuy?'<button id="crCash"></button>':''}${confirming?'<button id="crCancel">取消</button>':''}</div>
      <button id="crDrive" ${owns(d,car)?'':'hidden'} ${busy||!same?'disabled':''}>愛車でドライブ　→</button>
    </div>`;
  $('useLoan').onclick = () => { if(busy)return;close();G.chooseCar(car,carSpec.colors[paintIndex]);G.hub.afterPractice(); };
  $('crDrive').onclick = () => { if(!busy && same){close();G.drive.setup(car);} };
  panel.querySelectorAll('[data-kit],[data-shopview],[data-loan]').forEach(b=>b.onclick=()=>{
    if(busy)return;
    if(b.dataset.kit) tune[b.dataset.kit]=Number(b.dataset.lv);
    else if(b.dataset.shopview) tab=b.dataset.shopview;
    else paintIndex=Number(b.dataset.loan);
    confirming='';$('crNotice').textContent='';refresh();
  });
  $('crEquip').textContent = same ? 'チャレンジへ →' : left>0 ? 'あと ' + money(left) : total ? (confirming==='points'?'購入を確定　':'購入して装着　') + money(total) : 'この仕様を装着 →';
  $('crEquip').onclick = () => {
    if(busy || loan) return;
    if (same) { open('map'); return; }
    if (total && confirming !== 'points') { confirming = 'points'; garage(d); return; }
    const fresh = read(), check = order(fresh);
    if (!check || total !== check.total || total > fresh.points) { confirming = ''; refresh(); return; }
    fresh.points -= total; fresh.parts.push(...check.parts);
    if (check.price) fresh.cars.push(car);
    fresh.selected = car; fresh.builds[car] = {...tune};
    if (!G.store.set(KEY, fresh)) { $('crNotice').textContent = '保存できません。ポイントは使われていません。'; return; }
    confirming = '';
    if (!total) { refresh(); confirmFit('装着しました'); return; }
    G.track('garage_purchase',{car, points:total});
    refresh(); confirmFit(G.carName(car) + ' に装着しました　−' + money(total));
  };
  if (canBuy) {
    $('crCash').textContent = (confirming==='store'?'購入を確定　':'車両のみ　') + canBuy;
    $('crCash').disabled = busy; $('crCash').onclick = () => purchase(canBuy);
  }
  if ($('crCancel')) $('crCancel').onclick = () => { confirming=''; garage(d); };
  panel.querySelectorAll('[data-car],[data-paint],[data-rim]').forEach(b => {
    b.onclick = () => {
      if (busy) return;
      if (b.dataset.car) { car = b.dataset.car; paintIndex=0; tune = {...build(d,car)}; }
      else if ('rim' in b.dataset) tune.rim = Number(b.dataset.rim);
      else tune.paint = Number(b.dataset.paint);
      confirming = ''; $('crNotice').textContent = ''; refresh();
    };
  });
}
async function purchase(displayedPrice) {
  if (busy || owns(read(),car)) return;
  if (displayedPrice !== G.shop.carPrice(car)) { confirming = ''; refresh(); return; }
  if (confirming !== 'store') { confirming = 'store'; refresh(); return; }
  busy = true; confirming = '';
  $('crNotice').textContent = 'ストアに確認しています…'; refresh();
  const state = await G.shop.buyCar(car);
  busy = false; refresh();
  $('crNotice').textContent = ({
    kept: '購入しました。車を選んで装着してください。', again: '購入を確認しました。',
    unsaved: '購入済みです。保存を確認中です。再購入は不要です。', pending: '購入の承認待ちです。',
    cancelled: '購入をキャンセルしました。'
  })[state] || '購入を確認できませんでした。';
}
addEventListener('storage', e => { if (e.key === KEY) { confirming = ''; refresh(); } });
G.career = { garage:()=>open('garage'), practice(id){open('garage',undefined,id);}, home, prepare, finish, report, refresh, close, active: () => panel.open,
  fleet() {
    const d = read();
    return { current: picked(d), cars: Object.keys(prices).filter(id => owns(d,id)).map(id => {
      const t=build(d,id), kit={};
      for(const [key,,,percent] of equipment) kit[key]=1+Math.min(3,Math.max(0,t[key]||0))*percent/100;
      return {...spec(id,t),kit};
    }) };
  },
  showroom(p,restore) { view = p; resetPreview = restore; } };
}
