import { useState } from 'react';
import { Menu, Moon, Sun } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { MacToggle } from './MacToggle';
import { StatusBadge } from './StatusBadge';
import { useTheme } from '../context/ThemeContext';

export function AppShell({ title, subtitle, isSample = true, actions, children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isDark, toggleTheme } = useTheme();

  return (
    <div className="flex min-h-screen w-full bg-[var(--color-bg)] text-[var(--color-text)]">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[var(--color-bg)]/95 backdrop-blur-sm">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] text-[var(--color-text)] hover:bg-[var(--color-hover)] lg:hidden cursor-pointer"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <h1 className="truncate text-base sm:text-lg font-semibold text-[var(--color-text)]">
                    {title}
                  </h1>
                  {isSample && (
                    <span className="hidden sm:inline-flex shrink-0">
                      <StatusBadge variant="sample">Sample</StatusBadge>
                    </span>
                  )}
                </div>
                {subtitle && (
                  <p className="hidden md:block truncate text-xs text-[var(--color-text-muted)]">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              {actions && <div className="hidden sm:flex items-center gap-2">{actions}</div>}
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1">
                <Sun className="h-3.5 w-3.5 text-[var(--color-text)]" aria-hidden="true" />
                <MacToggle
                  checked={isDark}
                  onChange={toggleTheme}
                  size="sm"
                  aria-label="Dark mode"
                  id="header-theme-toggle"
                />
                <Moon className="h-3.5 w-3.5 text-[var(--color-text)]" aria-hidden="true" />
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {(isSample || actions) && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 sm:hidden">
              {isSample && <StatusBadge variant="sample">Sample Data</StatusBadge>}
              {actions && <div className="flex items-center gap-2">{actions}</div>}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
