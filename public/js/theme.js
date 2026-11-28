const STORAGE_KEY = 'meeting-schedule-theme';

function readTheme() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeTheme(theme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    return;
  }
}

function apply(theme) {
  document.documentElement.dataset.theme = theme;
  const button = document.getElementById('themeToggle');
  const dark = theme === 'dark';
  button.textContent = dark ? '☀' : '◐';
  button.setAttribute('aria-label', dark ? 'Gunakan tema terang' : 'Gunakan tema gelap');
  button.setAttribute('title', dark ? 'Tema terang' : 'Tema gelap');
}

export function initTheme() {
  const stored = readTheme();
  const systemDark = globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  apply(stored ?? (systemDark ? 'dark' : 'light'));

  document.getElementById('themeToggle').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    apply(next);
    writeTheme(next);
  });
}
