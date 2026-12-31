import React, { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export type AppTheme = 'dark' | 'light';

const THEME_STORAGE_KEY = 'hospitalos_theme';
const THEME_CHANGE_EVENT = 'hospitalos-theme-change';
const DEFAULT_THEME: AppTheme = 'dark';

export const getCurrentTheme = (): AppTheme => {
  if (typeof window === 'undefined') return DEFAULT_THEME;
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  return saved === 'light' || saved === 'dark' ? saved : DEFAULT_THEME;
};

export const applyTheme = (next: AppTheme) => {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', next);
  }
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
    window.dispatchEvent(new CustomEvent<AppTheme>(THEME_CHANGE_EVENT, { detail: next }));
  }
};

export const initTheme = (): AppTheme => {
  const initial = getCurrentTheme();
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', initial);
  }
  return initial;
};

export const useTheme = () => {
  const [theme, setThemeState] = useState<AppTheme>(() => getCurrentTheme());

  useEffect(() => {
    const syncFromDomOrEvent = (event?: Event) => {
      if (event && 'detail' in event) {
        const detail = (event as CustomEvent<AppTheme>).detail;
        if (detail === 'dark' || detail === 'light') {
          setThemeState(detail);
          return;
        }
      }
      const attr = document.documentElement.getAttribute('data-theme');
      if (attr === 'dark' || attr === 'light') {
        setThemeState(attr);
      }
    };

    window.addEventListener(THEME_CHANGE_EVENT, syncFromDomOrEvent);
    const observer = new MutationObserver(() => syncFromDomOrEvent());
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    return () => {
      window.removeEventListener(THEME_CHANGE_EVENT, syncFromDomOrEvent);
      observer.disconnect();
    };
  }, []);

  const setTheme = (next: AppTheme) => {
    applyTheme(next);
    setThemeState(next);
  };

  const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark');

  return { theme, setTheme, toggleTheme };
};

export const ThemeToggle: React.FC<{ compact?: boolean; className?: string }> = ({
  compact = false,
  className = '',
}) => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      onClick={toggleTheme}
      title={isDark ? 'Switch to Fresh Healing Light Theme' : 'Switch to Luminous Aurora Dark Theme'}
      className={`group inline-flex items-center gap-2 rounded-full select-none cursor-pointer focus:outline-none ${className}`}
    >
      {!compact && (
        <span className="hidden md:inline text-[11px] font-semibold tracking-wide text-slate-500">
          {isDark ? 'Dark' : 'Light'}
        </span>
      )}
      <span className="relative inline-flex items-center w-14 h-7 rounded-full theme-switch-track p-0.5 transition-all">
        {/* Track icons */}
        <span className="w-full flex items-center justify-between px-1.5 pointer-events-none">
          <Sun className={`w-3.5 h-3.5 transition-opacity ${isDark ? 'text-slate-400 opacity-50' : 'text-amber-500 opacity-100'}`} />
          <Moon className={`w-3.5 h-3.5 transition-opacity ${isDark ? 'text-teal-300 opacity-100' : 'text-slate-400 opacity-55'}`} />
        </span>

        {/* Sliding Tactile Orb */}
        <span
          className="absolute left-0.5 top-0.5 w-6 h-6 rounded-full theme-switch-thumb flex items-center justify-center transition-transform duration-300"
          style={{
            transform: isDark ? 'translateX(28px)' : 'translateX(0px)',
            transitionTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
          }}
        >
          {isDark ? (
            <Moon className="w-3.5 h-3.5 text-white" />
          ) : (
            <Sun className="w-3.5 h-3.5 text-amber-500" />
          )}
        </span>
      </span>
    </button>
  );
};
