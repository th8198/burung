// 危険予測クイズ: the game stops just before a dangerous moment and asks what is about to happen, or what to watch for
// (the way 教習所 teach 危険予測 in the second stage). One right answer of three, shown in a new order each time; then
// why, and the drive goes on. The お手本 answers by itself. Each answer is kept on the stage (S.quiz) for its report.
{
const $ = id => document.getElementById(id);
const box = $('quiz'), head = $('qhead'), text = $('qtext'), opts = $('qopts'), feed = $('qfeed'), go = $('qgo');
let cur = null, timers = [];
const clear = () => { for (const t of timers) clearTimeout(t); timers = []; };
const Q = G.quiz = {
  get on() { return !!cur; },
  // q: { q, opts: [right, wrong, wrong], exp, short }; n/of: which question of how many
  ask(q, n, of, done) {
    clear();
    const s = G.mode.s, quiet = G.demo.on && G.demo.quiet;
    const rec = { short: q.short, ok: false };
    if (s) (s.quiz = s.quiz || []).push(rec);
    // (the headless check runs the steps itself: there the お手本 answers at once and nothing stops)
    if (quiet) { rec.ok = true; done && done(); return; }
    cur = { q, done, rec };
    G.ui.paused(true); G.sayClear && G.sayClear();
    head.textContent = `危険予測 ${n} / ${of}`; text.textContent = q.q; feed.hidden = true; go.hidden = true; feed.textContent = '';
    opts.innerHTML = '';
    const order = q.opts.map((t, i) => ({ t, right: i === 0 })).sort(() => Math.random() - 0.5);
    for (const o of order) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'qopt'; b.textContent = o.t;
      b.onclick = () => pick(o, b); opts.appendChild(b); o.b = b;
    }
    box.hidden = false; G.say(q.q, true);
    if (G.demo.on) { const r = order.find(o => o.right); timers.push(setTimeout(() => pick(r, r.b), 1800)); }
  },
  close() { clear(); if (cur) { cur = null; box.hidden = true; } }
};
function pick(o, b) {
  if (!cur || !go.hidden) return;
  cur.rec.ok = o.right;
  for (const x of opts.children) x.disabled = true;
  b.classList.add(o.right ? 'right' : 'wrong');
  if (!o.right) for (const x of opts.children) if (x.textContent === cur.q.opts[0]) x.classList.add('right');
  feed.textContent = (o.right ? '正解！ ' : 'ちがいます。 ') + cur.q.exp; feed.hidden = false; go.hidden = false;
  G.say((o.right ? '正解です。' : '') + cur.q.exp, true);
  if (G.sfx) G.sfx(o.right ? 'ok' : 'bad');
  if (G.demo.on) timers.push(setTimeout(resume, 3500));
}
function resume() {
  if (!cur) return;
  const d = cur.done; cur = null; clear(); box.hidden = true;
  G.ui.paused(false); d && d();
}
go.addEventListener('click', resume);
}
