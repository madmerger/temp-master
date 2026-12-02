import { useEffect, useState } from 'react';

type Theme = 'light' | 'dark';
const THEME_KEY = 'temp-master-theme';
const COLOR_SCHEME_QUERY = '(prefers-color-scheme: dark)';

function getSavedTheme(): Theme | null {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' || saved === 'dark' ? saved : null;
  } catch {
    return null;
  }
}

export function useDarkMode() {
  const [theme, setTheme] = useState(getSavedTheme);
  const [systemDark, setSystemDark] = useState(() => matchMedia(COLOR_SCHEME_QUERY).matches);
  const dark = theme === null ? systemDark : theme === 'dark';

  useEffect(() => {
    const query = matchMedia(COLOR_SCHEME_QUERY);
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  function toggleDarkMode() {
    const next = dark ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // The current session can still switch themes without storage.
    }
  }

  return { dark, toggleDarkMode };
}
