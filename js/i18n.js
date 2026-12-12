// Language: Japanese, like the roads, signs and rules it teaches, whatever the browser's language. Korean only when it
// is picked in the settings (the page reloads), or with #lang=ko in the address. Text in code is written
// G.L('한국어', '日本語'); the page is written in Japanese and carries its Korean in data-ko (inner HTML) and
// data-ko-label (aria-label).
{
  let saved = null;
  // only a choice made in the settings counts (marked lv 2): before that the browser's language was saved along with
  // any other setting, which put Korean phones in Korean without anyone choosing it
  try { const s = JSON.parse(localStorage.getItem('pd.settings') || '{}') || {}; if (s.lv >= 2) saved = s.lang; } catch (e) { saved = null; }
  const forced = (location.hash.match(/lang=(ja|ko)/) || [])[1];
  G.lang = forced || (saved === 'ko' ? 'ko' : 'ja');
  G.L = (ko, ja) => (G.lang === 'ja' ? ja : ko);
  document.documentElement.lang = G.lang;
  if (G.lang === 'ko') {
    for (const el of document.querySelectorAll('[data-ko]')) el.innerHTML = el.dataset.ko;
    for (const el of document.querySelectorAll('[data-ko-label]')) el.setAttribute('aria-label', el.dataset.koLabel);
    document.title = '페이퍼 드라이버 연습 — 후추 면허시험장';
  }
}
