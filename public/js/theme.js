(function(){
  const root = document.documentElement;
  const body = document.body;
  const toggleKey = 'madadalo:theme';

  function applyTheme(theme) {
    if (theme === 'dark') {
      body.classList.remove('light');
      body.classList.add('dark');
    } else {
      body.classList.remove('dark');
      body.classList.add('light');
    }
    // update toggle UI
    const btn = document.getElementById('themeToggle');
    if (!btn) return;
    btn.innerHTML = theme === 'dark' ? '🌙' : '☀️';
    btn.setAttribute('aria-pressed', theme === 'dark');
  }

  function getPreferred() {
    const stored = localStorage.getItem(toggleKey);
    if (stored === 'dark' || stored === 'light') return stored;
    // fall back to system preference
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
    return 'light';
  }

  function toggleTheme() {
    const current = body.classList.contains('dark') ? 'dark' : 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    localStorage.setItem(toggleKey, next);
    applyTheme(next);
  }

  // Initialize
  document.addEventListener('DOMContentLoaded', () => {
    const theme = getPreferred();
    applyTheme(theme);
    const btn = document.getElementById('themeToggle');
    if (btn) btn.addEventListener('click', toggleTheme);
  });
})();