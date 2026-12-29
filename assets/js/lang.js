// Switches language in place, so the radio and the visuals carry on: fetches the other language's page and swaps in
// its text. Without this script, or if the fetch fails, the language links are ordinary links.
const SWAP = ['.skip', '.brand', '.lang-switch', 'main', '.site-footer'];   // not the buttons or the visuals
let shown = location.pathname;
let latest = 0;

async function show(url, push) {
  const turn = ++latest;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const page = new DOMParser().parseFromString(await res.text(), 'text/html');
    if (turn !== latest) return;   // another switch came after this one
    const parts = SWAP.map((s) => [document.querySelector(s), page.querySelector(s)]);
    if (parts.some(([a, b]) => !a || !b)) throw new Error('unexpected page');
    const refocus = document.activeElement?.closest('.lang-switch');
    if (push) history.pushState(null, '', url);   // first: the new links are relative to the new address
    shown = location.pathname;
    for (const [a, b] of parts) a.replaceWith(document.adoptNode(b));
    document.documentElement.lang = page.documentElement.lang;
    document.title = page.title;
    if (refocus) document.querySelector('.lang-switch [aria-current]')?.focus({ preventScroll: true });
  } catch (err) {
    console.warn('[lang]', err);
    if (turn === latest) location.assign(url);
  }
}

document.addEventListener('click', (e) => {
  const a = e.target.closest?.('.lang-switch a, .brand');
  if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  if (a.pathname !== shown) show(a.href, true);
});
window.addEventListener('popstate', () => { if (location.pathname !== shown) show(location.href, false); });
