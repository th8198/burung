// Language: Japanese (the drivers this is for) unless the browser is set to Korean; switchable in the settings
// (the page reloads). Text in code is written G.L('한국어', '日本語'); static page text keeps its Korean in the
// HTML and carries its Japanese in data-ja (inner HTML) and data-ja-label (aria-label).
{
  let saved = null;
  try { saved = (JSON.parse(localStorage.getItem('pd.settings') || '{}') || {}).lang; } catch (e) { saved = null; }
  const forced = (location.hash.match(/lang=(ja|ko)/) || [])[1];
  const nav = (navigator.languages && navigator.languages[0]) || navigator.language || '';
  G.lang = forced || (saved === 'ja' || saved === 'ko' ? saved : /^ko/i.test(nav) ? 'ko' : 'ja');
  G.L = (ko, ja) => (G.lang === 'ja' ? ja : ko);
  document.documentElement.lang = G.lang;
  if (G.lang === 'ja') {
    for (const el of document.querySelectorAll('[data-ja]')) el.innerHTML = el.dataset.ja;
    for (const el of document.querySelectorAll('[data-ja-label]')) el.setAttribute('aria-label', el.dataset.jaLabel);
    document.title = 'ペーパードライバー練習 — 府中の実際の道';
  }
}
