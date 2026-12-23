// Light and dark theme. Loaded as a plain script in <head> so the saved choice applies
// before the page paints. With no saved choice the page follows the system setting, and
// styles.css does the rest through color-scheme and light-dark().
(() => {
  const KEY = 'ccaf.theme';
  const root = document.documentElement;
  const system = matchMedia('(prefers-color-scheme: dark)');

  const saved = () => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY));
      return v === 'light' || v === 'dark' ? v : null;
    } catch {
      return null;
    }
  };
  const current = () => root.dataset.theme || (system.matches ? 'dark' : 'light');

  // The button names the theme it switches to; CSS shows the matching icon from data-next.
  const label = () => {
    const btn = document.getElementById('theme');
    if (!btn) return;
    const next = current() === 'dark' ? 'light' : 'dark';
    btn.dataset.next = next;
    btn.setAttribute('aria-label', `Switch to ${next} theme`);
    btn.title = `Switch to ${next} theme`;
  };

  const choice = saved();
  if (choice) root.dataset.theme = choice;
  system.addEventListener('change', label);

  document.addEventListener('DOMContentLoaded', () => {
    label();
    document.getElementById('theme')?.addEventListener('click', () => {
      const next = current() === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {}
      label();
    });
  });
})();
