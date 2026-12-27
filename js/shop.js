// 合格パック and the rewarded ad, as the plan has them: free are the first car-handling lessons (発進と停止, 外周), the
// everyday practice (parking, the 場面 scenes, Fuchu's streets, free driving) and one exam a day, with one more for an
// ad the player chooses to watch; the one-time pack opens every lesson, exams without limit and the replays, with no
// ads. It is sold only by the app: this web game has everything open and shows none of it. The app sets a store
// before the game loads (window.PD_STORE, the platform's billing and ad plugins):
//   price            the pack's price as the store gives it (no price yet: buying waits)
//   vehiclePrices    optional { car_yaris: localizedPrice, ... }. For these non-consumables return a verified
//                    {state, productId, tx} from buy, unfinished and deliver. restore/entitlements list all products.
//   buy(id)          → true / false, or { state: 'purchased' | 'cancelled' | 'pending' | 'failed', tx }
//   finish(tx)       optional: told once a purchase has been kept on this device, never before (a purchase not kept
//                    stays unfinished at the store, which hands it over again)
//   unfinished()     optional: the purchases the store holds as not yet finished → [{ state: 'purchased', tx }],
//                    asked at each start (one approved after waiting, or one this device could not keep). An app may
//                    also hand one over whenever the store reports it: G.shop.deliver({ state: 'purchased', tx })
//   restore()        → the ids owned (throws when the store cannot be reached)
//   entitlements()   optional: the ids owned now, asked at each start (a refund takes the pack away again). An answer
//                    asked for before a purchase, a restore or an unfinished one kept here is older than that: it is
//                    not used, and the store is asked again
//   showAd()         → true / false, or { rewarded, id } (one id a reward: a second report of it gives nothing)
//   adReady(), adConsent()   optional: an ad is loaded; the player's region and age allow one
// #shop=test in the address tries it all with a pretend store that takes no money and shows no ad: only on this
// computer (localhost), never in a released build, and what it "sells" is kept apart from a real purchase.
{
const $ = id => document.getElementById(id), esc = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const KEY = 'pd.shop', st = G.store.get(KEY, {}), save = () => G.store.set(KEY, st);
const PACK = 'goukaku_pack';
const vehicleIds = G.PLAYABLE.filter(id => id !== 'nbox').map(id => 'car_' + id);
const day = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const FREE = new Set(['t0', 'x0', 'p1', 'm4', 'm1', 'm2', 'm3', 'r1', 'r2', 'r3', 'r4', 'free', 'c0', 'c1']);
const devHost = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
st.tx = st.tx || []; st.grants = st.grants || [];
// the pretend store: buying and restoring always work, an ad is five seconds of a grey card
const TEST = {
  test: true, price: '¥1,980（テスト）',
  vehiclePrices: Object.fromEntries(vehicleIds.map(id => [id, '¥320（テスト）'])),
  buy: productId => new Promise(r => setTimeout(() => r({ state: 'purchased', productId, tx: 'test-' + Date.now() }), 600)),
  restore: () => Promise.resolve([...(st.testPack ? [PACK] : []), ...(st.testCars || [])]),
  showAd: () => new Promise(r => {
    const box = $('adBox'), n = $('adN'); let left = 5; box.hidden = false; n.textContent = left;
    const t = setInterval(() => { left--; n.textContent = left; if (left <= 0) { clearInterval(t); box.hidden = true; r({ rewarded: true, id: 'test-ad-' + Date.now() }); } }, 1000);
  })
};
const adapter = G.platform.purchase || (devHost && /[#&]shop=test/.test(location.hash) ? TEST : null);
const vehicleKey = adapter?.test ? 'testCars' : 'cars';
const ownedCars = () => st[vehicleKey] || [];
// (a session: one start of the game. The first one is for finding one's way about: no ad is offered in it)
if (adapter) { st.sessions = (st.sessions || 0) + 1; save(); }
const SH = G.shop = {
  restore,
  adapter,
  get on() { return !!SH.adapter; },
  carOwned: id => ownedCars().includes('car_' + id),
  carPrice: id => adapter?.vehiclePrices?.['car_' + id],
  get pack() { return SH.adapter && SH.adapter.test ? !!st.testPack : !!st.pack; },
  free: s => FREE.has(s.id),
  // today's exams without the pack: the day's free one first, then one earned with an ad (at most one kept)
  baseLeft() { if (st.day !== day()) { st.day = day(); st.used = 0; save(); } return Math.max(0, 1 - (st.used || 0)); },
  examsLeft() { return SH.baseLeft() + Math.min(1, st.extra || 0); },
  replayOK: () => !SH.on || SH.pack,
  // may this stage start? If not, say why and offer the way on; cont starts it after. An exam is only reserved here:
  // its ticket is taken with the first thing the driver does in the try (takeTicket, from modes.js), so the card, the
  // お手本, a pause, a car changed or a try left before anything was done costs nothing
  allow(s, opts, cont) {
    if (!SH.on || SH.pack || !s) return true;
    if (!s.exam && !SH.free(s)) { offer(`「${s.name}」は合格パックのレッスンです`, cont, false); return false; }
    if (s.exam && opts && opts.noIntro && !opts.demo && SH.examsLeft() <= 0 && !(st.openRun && st.openRun.id === s.id)) { offer('今日の無料の検定は終わりました', cont, true); return false; }
    return true;
  },
  // the exam's try has begun: one ticket, the day's free one first. A try left without a result (the game closed,
  // the car changed, another stage picked) keeps its ticket for the next try of the same exam
  takeTicket(S) {
    if (!SH.on || SH.pack || S.ticket) return;
    S.ticket = true;
    if (st.openRun && st.openRun.id === S.st.id) { st.openRun.runId = S.runId; save(); return; }
    if (SH.baseLeft() > 0) st.used = (st.used || 0) + 1; else if (st.extra > 0) st.extra--;
    st.openRun = { id: S.st.id, runId: S.runId }; save();
  },
  // (a try that never took its ticket leaves alone one still kept from an earlier try of the same exam)
  endRun(S) { if (S.ticket && st.openRun && st.openRun.id === S.st.id) { st.openRun = null; save(); } },
  render, sync: owned
};
// ---- purchases: one at a time. A store transaction is told done (finish) only once the pack it gives is kept on this
// device: kept nowhere (storage full or refused), it is usable for this visit and shown as being confirmed, the store
// is not told, and it comes again at the next start (unfinished, or the app's deliver), to be kept then. Each
// transaction is given once: one already kept here is only told done again
let buying = null;
SH.confirming = false;
// (each time this device gives itself the pack, counted: see owned() below)
let gave = 0;
async function deliver(r) {
  const product = r.productId || PACK;
  if (product !== PACK && (!vehicleIds.includes(product) || !r.tx || r.state !== 'purchased')) return null;
  const tx = r.tx || 'tx-' + Date.now(), had = ((G.store.get(KEY, {}) || {}).tx || []).includes(tx);
  if (product !== PACK) {
    st[vehicleKey] = [...new Set([...ownedCars(), product])];
    gave++;
    if (!st.tx.includes(tx)) st.tx.push(tx);
    const kept = save();
    G.career?.refresh();
    if (!kept) return 'unsaved';
    if (!had) G.track('purchase_kept', { product, test: !!adapter.test });
    try { await adapter.finish?.(tx); } catch { /* the store will redeliver */ }
    return had ? 'again' : 'kept';
  }
  if (SH.adapter.test) st.testPack = true; else st.pack = true;
  gave++;
  if (!st.tx.includes(tx)) st.tx.push(tx);
  if (!save()) { SH.confirming = true; G.track('purchase_unsaved'); render(); return 'unsaved'; }
  SH.confirming = false;
  if (!had) G.track('purchase_kept', { test: !!SH.adapter.test });
  try { if (SH.adapter.finish) await SH.adapter.finish(tx); } catch (e) { /* kept here: the store hands it over again, and is told then */ }
  render(); return had ? 'again' : 'kept';
}
SH.deliver = r => (SH.adapter && r && (!adapter.vehiclePrices || r.productId) && (r.state || 'purchased') === 'purchased' ? deliver(r) : Promise.resolve(null));
let buyingCar = false;
SH.buyCar = async id => {
  const product = 'car_' + id;
  if (buyingCar || buying || !vehicleIds.includes(product) || !SH.carPrice(id) || SH.carOwned(id)) return 'blocked';
  buyingCar = true;
  try {
    const r = await adapter.buy(product);
    if (r?.state !== 'purchased') return r?.state === 'pending' ? 'pending' : r?.state === 'cancelled' ? 'cancelled' : 'failed';
    if (r.productId !== product || !r.tx) return 'failed';
    return await deliver(r);
  } catch { return 'failed'; } finally { buyingCar = false; }
};
function buy() { return buying || (buying = buyOnce().finally(() => { buying = null; render(); })); }
async function buyOnce() {
  if (buyingCar) return false;
  if (!SH.adapter.price) { G.toast('価格を読み込んでいます。少し待ってからもう一度お試しください', 'warn'); return false; }
  let r; try { r = await SH.adapter.buy(PACK); } catch (e) { r = { state: 'failed' }; }
  if (r === true) r = { state: 'purchased' }; else if (!r || r === false) r = { state: 'failed' };
  G.track('purchase_result', { state: r.state, test: !!SH.adapter.test });
  if (r.state === 'purchased' && (!r.productId || r.productId === PACK)) {
    const k = await deliver(r);
    if (k === 'unsaved') G.toast('購入は受け付けました。この端末への保存を確認しています（もう一度購入する必要はありません）', 'warn');
    else G.toast('合格パックを購入しました。すべてのレッスンと検定が使えます', 'ok');
    G.renderStages && G.renderStages($('stagelist'), s2 => G.ui.begin(s2.id));
    return true;
  }
  if (r.state === 'pending') G.toast('購入の承認を待っています。承認されると使えるようになります', 'warn');
  else if (r.state === 'failed') G.toast('購入できませんでした。通信を確かめて、もう一度お試しください', 'warn');
  return false;   // (cancelled: back where it was, nothing said)
}
async function restore() {
  let ids;
  try { ids = await SH.adapter.restore(); } catch (e) { G.toast('購入を確認できませんでした。通信を確かめて、もう一度お試しください', 'warn'); return null; }
  const cars = vehicleIds.filter(id => Array.isArray(ids) && ids.includes(id));
  if (SH.adapter.authoritative && Array.isArray(ids)) {
    st[vehicleKey] = cars;
    st.pack = ids.includes(PACK);
    gave++; save(); render(); G.career?.refresh();
  } else if (cars.length) st[vehicleKey] = [...new Set([...ownedCars(), ...cars])];
  if (Array.isArray(ids) && ids.includes(PACK)) { if (adapter.test) st.testPack = true; else st.pack = true; }
  else if (!cars.length) { G.toast('復元できる購入はありませんでした', 'warn'); return false; }
  gave++;
  const ok = save();
  G.toast(ok ? '購入を復元しました' : '購入を復元しました（この端末に保存できませんでした。次に開いたときも使えないときは、もう一度「購入を復元」を押してください）', ok ? 'ok' : 'warn');
  G.career?.refresh();
  render();
  return ok || null;
}
// at each start: what the store says is owned now (a purchase made on another device, or one refunded)
// (and a purchase the store still holds as unfinished: kept here now, then told done)
if (adapter && adapter.unfinished) Promise.resolve().then(() => adapter.unfinished()).then(async list => {
  for (const r of list || []) if (await SH.deliver(r) === 'kept') G.toast(r.productId && r.productId !== PACK ? 'ガレージに車が届きました' : '合格パックの購入を確認しました。すべてのレッスンと検定が使えます', 'ok');
}).catch(() => { /* asked again at the next start */ });
// An answer is the store's word only from when it was asked: one that comes after the pack was given here since (a
// purchase, a restore, an unfinished one kept) is not used, and the store is asked again, so a refund still counts once
// the store says so then. No answer (the store not reached): kept as it was
let newest = 0;
function owned() {
  const ticket = ++newest;
  const at = gave;
  Promise.resolve().then(() => adapter.entitlements()).then(ids => {
    if (ticket !== newest) return;
    if (gave !== at) { owned(); return; }
    if (Array.isArray(ids)) {
      st[adapter.test ? 'testPack' : 'pack'] = ids.includes(PACK);
      st[vehicleKey] = vehicleIds.filter(id => ids.includes(id));
      save(); render(); G.career?.refresh();
    }
  }).catch(() => { /* kept as it was */ });
}
if (adapter && adapter.entitlements) owned();
// ---- the rewarded ad: only from the offer after today's free exam, when the player asks for it, not in the first
// session, once a day, with an ad loaded and allowed for this player, and not while a reward is still on its way
let adBusy = false;
const canAd = () => !!(SH.adapter && SH.adapter.showAd) && !SH.pack && (st.sessions || 0) > 1 && SH.baseLeft() === 0 && st.rewardDay !== day() && (st.extra || 0) < 1 && !adBusy
  && (!SH.adapter.adReady || SH.adapter.adReady()) && (!SH.adapter.adConsent || SH.adapter.adConsent());
const grant = (id,earned=day()) => {
  if (st.grants.includes(id) || st.rewardDay === earned) return false;
  st.grants.push(id); if (st.grants.length > 30) st.grants.splice(0, st.grants.length - 30);
  st.extra = Math.min(1, (st.extra || 0) + 1); st.rewardDay = earned;
  if (!save()) {
    const warn=()=>G.toast('保存容量不足です。追加の1回は今回の起動中に使ってください','warn');
    if(adapter?.backupTicket) adapter.backupTicket({id,earned}).catch(warn);
    else warn();
  }
  return true;
};
// A backup contains one earned ticket only. Never restore an entire purchase snapshot.
if(adapter?.ticket?.id && adapter.ticket.earned && !st.extra) grant(adapter.ticket.id,adapter.ticket.earned);
async function watchAd(cont, back) {
  adBusy = true; G.sayPause && G.sayPause(true);
  let r; try { r = await SH.adapter.showAd(); } catch (e) { r = {rewarded:false,unavailable:true}; }
  adBusy = false;
  if (r === true) r = { rewarded: true }; if (!r) r = { rewarded: false };
  G.track('ad_reward', { rewarded: !!r.rewarded });
  if (r.rewarded) grant(r.id || 'ad-' + day());
  // the reward is kept first; the test starts only when the player says so
  if ((st.extra || 0) > 0) confirm(cont, back); else { G.toast(r.unavailable ? '広告を読み込めませんでした。時間をおいてお試しください' : '視聴が完了しなかったため、回数は増えていません', 'warn'); back(); }
}
// the way on from a locked lesson or a used-up exam: the pack, or (an exam) an ad for one more try. It opens over the
// card it came from (a result, a lesson's card, the list), which stays: closing it, an ad not watched to the end, a
// purchase cancelled or failed all come back there, with the focus where it was
let updateOffer = null;
SH.refreshOffer = () => updateOffer?.();
function offer(why, cont, exam) {
  G.track('offer_view', { exam: !!exam, why });
  const box = $('shopDlg'), from = document.activeElement; $('sdWhy').textContent = why;
  const back = () => { box.hidden = true; if (from && from.focus && document.contains(from)) from.focus(); };
  const ad = $('sdAd');
  let shown;
  updateOffer = () => {
  const showAd = exam && canAd();
  $('sdText').textContent = !exam ? '合格パックで追加レッスンと夕方の帰り道が開放され、検定は回数無制限になります。進行条件は残ります。'
    : showAd ? '広告（動画）を1本最後まで見ると、今日もう1回受けられます。途中でやめた場合、回数は増えません。合格パックなら何度でも受けられます。'
    : '明日になると、また無料で1回受けられます。それまでは無料のレッスンや練習で準備しましょう。合格パックなら何度でも受けられます。';
  ad.hidden = !showAd; ad.textContent = '広告を見て検定を1回追加';
  // (an exam used up: the way on that costs nothing, the free practice the game would suggest next, a weak point first)
  const wk = $('sdWeak'), next = exam && G.recommend ? G.recommend().find(o => !o.st.exam && SH.free(o.st)) : null;
  wk.hidden = !next; wk.textContent = next && G.progressRaw && G.progressRaw().weak[next.id] ? '無料で苦手な場面を練習' : '無料の練習をする';
  wk.onclick = () => { box.hidden = true; if (next) G.ui.begin(next.id, next.opts); };
  ad.onclick = () => { box.hidden = true; watchAd(cont, back); };
  const pk = $('sdPack'); pk.hidden = false; pk.disabled = !SH.adapter.price;
  shown = SH.adapter.price;
  pk.textContent = SH.adapter.price ? `合格パック ${SH.adapter.price}` : unavailableLabel('合格パック');
  if (SH.pack) { pk.disabled=false; pk.textContent='購入済み・続ける'; }
  pk.onclick = async () => {
    if (shown !== SH.adapter.price) { updateOffer?.(); return; }
    box.hidden = true;
    if (SH.pack || await buy()) cont && cont(); else back();
  };
  };
  updateOffer();
  $('sdClose').textContent = exam ? '戻る' : '閉じる';
  $('sdClose').onclick = back;
  box.hidden = false; (!ad.hidden ? ad : $('sdClose')).focus();
}
// after an ad: the extra try is kept; starting it is the player's choice
function confirm(cont, back) {
  updateOffer = null;
  const box = $('shopDlg'); $('sdWhy').textContent = '検定をもう1回受けられます';
  $('sdText').textContent = '今日のうちに使わなくても、1回分は明日以降に持ち越せます。';
  const ad = $('sdAd'); ad.hidden = false; ad.textContent = '検定をはじめる'; ad.onclick = () => { box.hidden = true; cont && cont(); };
  $('sdPack').hidden = true; $('sdWeak').hidden = true; $('sdClose').textContent = 'あとで'; $('sdClose').onclick = back;
  box.hidden = false; ad.focus();
}
function unavailableLabel(prefix) {
  const status = SH.adapter.status;
  const text = !status || status === 'loading' ? '価格を読み込み中' :
    status === 'unavailable' ? 'この環境では購入できません' : 'ストアに接続できません';
  return prefix ? prefix + '（' + text + '）' : text;
}
function render() {
  if (!$('shopDlg').hidden) updateOffer?.();
  if ($('hubPack')) $('hubPack').textContent = SH.pack ? '購入済み ✓' : '合格パック';
  const tab = $('shopTab'); if (tab) tab.hidden = !SH.on;
  const root = $('shop'); if (!root || !SH.on) return;
  root.innerHTML = '';
  const add = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; root.appendChild(e); return e; };
  // (what is free and what the pack opens, from the stage list itself: the page and the game cannot say different things)
  // (a stage's group is the last one named above it in the list; a practice inside an exam's group goes by its own name)
  const all = G.STAGES || [], paid = all.filter(s => s.kind === 'lesson' && !SH.free(s)), freeL = all.filter(s => s.kind === 'lesson' && SH.free(s)), exams = all.filter(s => s.exam);
  let grp = ''; const grpOf = new Map(all.map(s => [s, grp = s.grp || grp])), examGrp = new Set(exams.map(s => grpOf.get(s)));
  const freeOther = [...new Set(all.filter(s => !s.exam && s.kind !== 'lesson' && SH.free(s)).map(s => examGrp.has(grpOf.get(s)) ? s.name : grpOf.get(s) || s.name))];
  root.dataset.owned = SH.pack ? 'yes' : 'no';
  const hero = add('section', 'passMain');
  hero.innerHTML = '<small>FUCHU DRIVE　 /　 ' + (SH.pack ? 'OWNED' : 'FULL ACCESS') + '</small>' +
    '<h2>合格パック' + (SH.pack ? '　✓ 購入済み' : '') + '</h2>' +
    '<p>追加レッスン <b>' + paid.length + ' 本</b>＋夕方の帰り道　 検定 <b>回数無制限</b></p>' +
    '<p>ミスのリプレイ　・　広告なし</p>' +
    '<footer>買い切り・車両と改造は別です。<br>コースの進行条件は変わりません。</footer>';
  const basic = add('section', 'passBase');
  basic.innerHTML = '<small>FREE DRIVE　 /　 基本プレイ</small><h2>' +
    (SH.pack ? '検定は何度でも' : '本日の検定　<span>あと ' + SH.examsLeft() + ' 回</span>') + '</h2><p>' +
    esc(freeL.map(s => s.name).join('・')) + '、' + esc(freeOther.join('、')) + '（夕方の帰り道を除く）' + '</p>' +
    '<p>検定は無料で1日1回。初回起動時を除き、動画広告が利用できる場合は視聴完了でもう1回。</p>' +
    '<details><summary>対象の検定を見る</summary>' + esc(exams.map(s => s.name.replace(/（.*）/, '')).join('・')) + '</details>';
  if (SH.confirming) add('p', 'note', '購入は受け付けました。この端末への保存を確認しています。もう一度購入する必要はありません。');
  const row = add('div', 'row');
  if (!SH.pack) { const b = document.createElement('button'); b.className = 'go'; b.disabled = !SH.adapter.price || !!buying; b.textContent = buying ? '購入の処理中…' : SH.adapter.price ? `購入する ${SH.adapter.price}` : unavailableLabel(); b.onclick = buy; hero.appendChild(b); }
  const r = document.createElement('button'); r.className = 'go alt'; r.textContent = '購入を復元'; r.onclick = restore; r.disabled = SH.adapter.status === 'unavailable'; row.appendChild(r);
  if (['offline','incomplete'].includes(SH.adapter.status)) {
    const retry = document.createElement('button'); retry.className = 'go alt';
    retry.textContent = '価格を再取得'; retry.onclick = () => SH.adapter.refresh(); row.appendChild(retry);
  }
  if (SH.adapter.privacy) {
    const btn = document.createElement('button'); btn.className = 'go alt';
    btn.textContent = '広告のプライバシー設定'; btn.onclick = SH.adapter.privacy; row.appendChild(btn);
  }
  if (SH.adapter.test) {
    add('p', 'note', 'テスト用のストアです。お金はかからず、広告も流れません。ここでの購入は本物の購入とは別に記録されます。');
    const x = document.createElement('button'); x.className = 'go alt'; x.textContent = 'テスト：購入と回数を元に戻す'; x.onclick = () => { st.testPack = false; st.testCars = []; st.used = 0; st.extra = 0; st.rewardDay = ''; st.openRun = null; save(); render(); G.career?.refresh(); }; row.appendChild(x);
  }
}
render();
}
