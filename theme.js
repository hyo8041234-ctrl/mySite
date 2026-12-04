(() => {
  const storageKey = 'ilhaeyaji.theme';
  const root = document.documentElement;

  function readTheme() {
    try {
      return localStorage.getItem(storageKey) === 'dark' ? 'dark' : 'light';
    } catch {
      return root.dataset.theme ?? 'light';
    }
  }

  root.dataset.theme = readTheme();

  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.querySelector('#theme-toggle');

    function applyTheme(theme) {
      root.dataset.theme = theme;
      toggle.setAttribute('aria-pressed', String(theme === 'dark'));
    }

    applyTheme(root.dataset.theme);
    toggle.hidden = false;

    toggle.addEventListener('click', () => {
      const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(theme);
      try {
        localStorage.setItem(storageKey, theme);
      } catch {
        // Switching still works on the current page if storage is unavailable.
      }
    });

    window.addEventListener('storage', event => {
      if (event.key === storageKey || event.key === null) applyTheme(readTheme());
    });
    window.addEventListener('pageshow', event => {
      if (event.persisted) applyTheme(readTheme());
    });
  });
})();
