import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const ThemeContext = createContext(null);

const THEME_KEY = 'draftiq_theme';
const MOTION_KEY = 'draftiq_reduced_motion';
const CONTRAST_KEY = 'draftiq_high_contrast';
const TRANSPARENCY_KEY = 'draftiq_reduce_transparency';

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore storage errors
  }
}

function readInitialTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function readBoolean(key) {
  try {
    return window.localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(readInitialTheme);
  const [reducedMotion, setReducedMotionState] = useState(() => readBoolean(MOTION_KEY));
  const [highContrast, setHighContrastState] = useState(() => readBoolean(CONTRAST_KEY));
  const [reduceTransparency, setReduceTransparencyState] = useState(() =>
    readBoolean(TRANSPARENCY_KEY)
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (reducedMotion) {
      document.documentElement.setAttribute('data-reduced-motion', 'true');
    } else {
      document.documentElement.removeAttribute('data-reduced-motion');
    }
  }, [reducedMotion]);

  useEffect(() => {
    if (highContrast) {
      document.documentElement.setAttribute('data-high-contrast', 'true');
    } else {
      document.documentElement.removeAttribute('data-high-contrast');
    }
  }, [highContrast]);

  useEffect(() => {
    if (reduceTransparency) {
      document.documentElement.setAttribute('data-reduce-transparency', 'true');
    } else {
      document.documentElement.removeAttribute('data-reduce-transparency');
    }
  }, [reduceTransparency]);

  const setTheme = useCallback((next) => {
    setThemeState((prev) => {
      const value = typeof next === 'function' ? next(prev) : next;
      writeStorage(THEME_KEY, value);
      return value;
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, [setTheme]);

  const setReducedMotion = useCallback((next) => {
    setReducedMotionState((prev) => {
      const value = typeof next === 'function' ? next(prev) : next;
      writeStorage(MOTION_KEY, String(value));
      return value;
    });
  }, []);

  const setHighContrast = useCallback((next) => {
    setHighContrastState((prev) => {
      const value = typeof next === 'function' ? next(prev) : next;
      writeStorage(CONTRAST_KEY, String(value));
      return value;
    });
  }, []);

  const setReduceTransparency = useCallback((next) => {
    setReduceTransparencyState((prev) => {
      const value = typeof next === 'function' ? next(prev) : next;
      writeStorage(TRANSPARENCY_KEY, String(value));
      return value;
    });
  }, []);

  const resetPreferences = useCallback(() => {
    setThemeState('light');
    setReducedMotionState(false);
    setHighContrastState(false);
    setReduceTransparencyState(false);
    try {
      window.localStorage.removeItem(THEME_KEY);
      window.localStorage.removeItem(MOTION_KEY);
      window.localStorage.removeItem(CONTRAST_KEY);
      window.localStorage.removeItem(TRANSPARENCY_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const value = useMemo(
    () => ({
      theme,
      isDark: theme === 'dark',
      setTheme,
      toggleTheme,
      reducedMotion,
      setReducedMotion,
      highContrast,
      setHighContrast,
      reduceTransparency,
      setReduceTransparency,
      resetPreferences,
    }),
    [
      theme,
      reducedMotion,
      highContrast,
      reduceTransparency,
      setTheme,
      toggleTheme,
      setReducedMotion,
      setHighContrast,
      setReduceTransparency,
      resetPreferences,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
