// Language: Japanese only, like the roads, signs and rules it teaches. Text in code is written G.L('한국어', '日本語')
// and the page carries Korean in data-ko / data-ko-label from when there was a Korean version; both are unused.
{
  G.lang = 'ja';
  G.L = (ko, ja) => ja;
  document.documentElement.lang = 'ja';
}
