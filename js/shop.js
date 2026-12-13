// 合格パック and the rewarded ad, as the plan has them: free are the first car-handling lessons (発進と停止, 外周), the
// everyday practice (parking, the 場面 scenes, Fuchu's streets, free driving) and one exam a day, with one more for an
// ad the player chooses to watch; the one-time pack opens every lesson, exams without limit and the replays, with no
// ads. It is sold only by the app: this web game has everything open and shows none of it. The app sets a store
// before the game loads (window.PD_STORE: { price, buy(id), restore(), showAd() }, the platform's billing and ad
// plugins); #shop=test in the address tries it all here with a pretend store that takes no money and shows no ad.
{
const $ = id => document.getElementById(id);
const KEY = 'pd.shop', st = G.store.get(KEY, {}), save = () => G.store.set(KEY, st);
const PACK = 'goukaku_pack';
const day = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const FREE = new Set(['p1', 'm4', 'm1', 'm2', 'm3', 'r1', 'r2', 'r3', 'r4', 'free', 'c0', 'c1']);
// the pretend store: buying and restoring always work, an ad is five seconds of a grey card
const TEST = {
  test: true, price: '¥1,980（テスト）',
  buy: () => new Promise(r => setTimeout(() => r(true), 600)),
  restore: () => Promise.resolve(st.testPack ? [PACK] : []),
  showAd: () => new Promise(r => {
    const box = $('adBox'), n = $('adN'); let left = 5; box.hidden = false; n.textContent = left;
    const t = setInterval(() => { left--; n.textContent = left; if (left <= 0) { clearInterval(t); box.hidden = true; r(true); } }, 1000);
  })
};
const SH = G.shop = {
  adapter: window.PD_STORE || (/[#&]shop=test/.test(location.hash) ? TEST : null),
  get on() { return !!SH.adapter; },
  get pack() { return !!st.pack; },
  free: s => FREE.has(s.id),
  // exams left today without the pack: one, and one more for each ad watched today
  examsLeft() { if (st.day !== day()) { st.day = day(); st.used = 0; st.extra = 0; save(); } return 1 + st.extra - st.used; },
  replayOK: () => !SH.on || SH.pack,
  // may this stage start (and an exam's try be counted)? If not, say why and offer the way on; cont starts it after
  allow(s, opts, cont) {
    if (!SH.on || SH.pack || !s) return true;
    if (!s.exam && !SH.free(s)) { offer(`「${s.name}」は合格パックのレッスンです`, cont, false); return false; }
    if (s.exam && opts && opts.noIntro && !opts.demo) {
      if (SH.examsLeft() <= 0) { offer('今日の無料の検定は終わりました', cont, true); return false; }
      st.used++; save();
    }
    return true;
  },
  render
};
async function buy() {
  const ok = await SH.adapter.buy(PACK).catch(() => false);
  if (ok) { st.pack = true; if (SH.adapter.test) st.testPack = true; save(); G.toast('合格パックを購入しました。すべてのレッスンと検定が使えます', 'ok'); G.renderStages && G.renderStages($('stagelist'), s2 => G.ui.begin(s2.id)); }
  else G.toast('購入できませんでした', 'warn');
  render();
  return ok;
}
async function restore() {
  const ids = await SH.adapter.restore().catch(() => []);
  if (ids.includes(PACK)) { st.pack = true; save(); G.toast('購入を復元しました', 'ok'); } else G.toast('復元できる購入はありませんでした', 'warn');
  render();
}
// the way on from a locked lesson or a used-up exam: the pack, or (an exam) an ad for one more try
function offer(why, cont, exam) {
  const box = $('shopDlg'); $('sdWhy').textContent = why;
  $('sdText').textContent = exam ? '広告を1本見ると、今日もう1回受けられます。合格パックなら何度でも受けられます。' : '合格パックで、第一段階と第二段階のすべてのレッスンと、検定が何度でも使えます。';
  const ad = $('sdAd'); ad.hidden = !exam;
  ad.onclick = async () => { box.hidden = true; const ok = await SH.adapter.showAd().catch(() => false); if (ok) { st.extra++; save(); G.toast('検定をもう1回受けられます', 'ok'); cont && cont(); } };
  $('sdPack').onclick = async () => { box.hidden = true; if (await buy()) cont && cont(); };
  $('sdPack').textContent = `合格パック ${SH.adapter.price || ''}`.trim();
  $('sdClose').onclick = () => { box.hidden = true; };
  box.hidden = false;
}
function render() {
  const tab = $('shopTab'); if (tab) tab.hidden = !SH.on;
  const root = $('shop'); if (!root || !SH.on) return;
  root.innerHTML = '';
  const add = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; root.appendChild(e); return e; };
  add('div', 'steps').innerHTML = SH.pack ? '<b>合格パック</b> 購入済みです。すべてのレッスンと検定を、広告なしで使えます。'
    : '<b>合格パック</b> 一度の購入で、ずっと使えます。<br>・第一段階と第二段階のすべてのレッスン（お手本つき）<br>・修了検定、卒業検定、本免許、外免切替の検定が何度でも<br>・ミスの場面のリプレイ<br>・広告なし';
  add('div', 'steps').innerHTML = `<b>無料</b> 発進と停止・外周のレッスン、スーパーでの駐車、場面練習、府中の道、自由運転。検定は1日1回（広告を見るともう1回）。今日あと<b>${Math.max(0, SH.examsLeft())}</b>回。`;
  const row = add('div', 'row');
  if (!SH.pack) { const b = document.createElement('button'); b.className = 'go'; b.textContent = `購入する ${SH.adapter.price || ''}`.trim(); b.onclick = buy; row.appendChild(b); }
  const r = document.createElement('button'); r.className = 'go alt'; r.textContent = '購入を復元'; r.onclick = restore; row.appendChild(r);
  if (SH.adapter.test) {
    add('p', 'note', 'テスト用のストアです。お金はかからず、広告も流れません。');
    const x = document.createElement('button'); x.className = 'go alt'; x.textContent = 'テスト：購入と回数を元に戻す'; x.onclick = () => { st.pack = false; st.testPack = false; st.used = 0; st.extra = 0; save(); render(); }; row.appendChild(x);
  }
}
render();
}
