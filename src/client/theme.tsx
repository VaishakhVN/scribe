import { Moon, Sun } from 'lucide-react';
import { useSyncExternalStore } from 'react';

type Theme = 'light' | 'dark';
const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set<() => void>();

const currentTheme = (): Theme =>
  (document.documentElement.dataset.theme as Theme | undefined) ??
  (systemDark.matches ? 'dark' : 'light');

function subscribe(listener: () => void) {
  listeners.add(listener);
  systemDark.addEventListener('change', listener);
  return () => {
    listeners.delete(listener);
    systemDark.removeEventListener('change', listener);
  };
}

/** Applied through the data-theme attribute; public/theme.js restores it on the next visit. */
function chooseTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem('scribe-theme', theme);
  } catch {
    // Storage is blocked: the choice lasts until the page is reloaded.
  }
  listeners.forEach((listener) => listener());
}

export function ThemeToggle() {
  const other = useSyncExternalStore(subscribe, currentTheme) === 'dark' ? 'light' : 'dark';
  return (
    <button
      className="icon-button"
      aria-label={`Use ${other} theme`}
      title={`Use ${other} theme`}
      onClick={() => chooseTheme(other)}
    >
      {other === 'dark' ? <Moon /> : <Sun />}
    </button>
  );
}
