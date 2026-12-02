import { useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';

export function useTheme(initialTheme: ThemeMode = 'dark') {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('terra_theme') as ThemeMode | null;
    return saved || initialTheme;
  });

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => {
      const isDark =
        theme === 'dark' || (theme === 'system' && media.matches);
      root.classList.toggle('dark', isDark);
    };

    apply();
    localStorage.setItem('terra_theme', theme);

    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);

  const toggleTheme = () => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return { theme, setTheme: setThemeState, toggleTheme };
}
