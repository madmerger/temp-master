import { useLayoutEffect, useState } from 'react';

const storageKey = 'temp-master-theme';
const themes = ['light', 'dark', 'system'] as const;
type Theme = (typeof themes)[number];

function readTheme(): Theme {
  try {
    const stored = localStorage.getItem(storageKey);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch {
    return 'system';
  }
}

export function ThemeControl() {
  const [theme, setTheme] = useState(readTheme);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  function chooseTheme(nextTheme: Theme) {
    setTheme(nextTheme);
    try {
      localStorage.setItem(storageKey, nextTheme);
    } catch {
      // Storage can be disabled; the selection still works for this visit.
    }
  }

  return (
    <fieldset className="theme-control">
      <legend>Theme</legend>
      <div className="theme-options">
        {themes.map((option) => (
          <button key={option} type="button" aria-pressed={theme === option} onClick={() => chooseTheme(option)}>
            {option[0].toUpperCase() + option.slice(1)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
