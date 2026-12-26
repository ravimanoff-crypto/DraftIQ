import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  Briefcase,
  FileSearch,
  History,
  LayoutDashboard,
  Settings,
  Target,
  Upload,
  User,
  X,
} from 'lucide-react';
import { StatusBadge } from './StatusBadge';

export const APP_NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/resumes/upload', label: 'Resume Upload', icon: Upload },
  { to: '/resumes/analysis', label: 'Resume Analysis', icon: FileSearch },
  { to: '/jobs', label: 'Job Description', icon: Briefcase },
  { to: '/matches', label: 'Match Results', icon: BarChart3 },
  { to: '/skill-gaps', label: 'Skill Gap', icon: Target },
  { to: '/learning', label: 'Learning Paths', icon: BookOpen },
  { to: '/history', label: 'History', icon: History },
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function SidebarContent({ items, onNavigate, showClose = false, onClose }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 px-4 py-5 border-b border-[var(--color-border)]">
        <NavLink
          to="/"
          onClick={onNavigate}
          className="inline-flex items-center gap-2.5 font-semibold tracking-tight text-[var(--color-text)]"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] text-sm font-bold"
          >
            D
          </span>
          <span className="text-base">DraftIQ</span>
        </NavLink>
        {showClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--color-border)] text-[var(--color-text)] hover:bg-[var(--color-hover)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-1 list-none m-0 p-0">
          {items.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                onClick={onNavigate}
                className={({ isActive }) =>
                  [
                    'flex items-center gap-3 rounded-full px-3.5 py-2.5 text-sm transition-[background-color,color] duration-200',
                    isActive
                      ? 'bg-[var(--color-inverse-bg)] text-[var(--color-inverse-text)] font-semibold'
                      : 'text-[var(--color-text)] hover:bg-[var(--color-hover)] font-medium',
                  ].join(' ')
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="border-t border-[var(--color-border)] px-4 py-4">
        <StatusBadge variant="sample" className="w-full justify-center">
          Sample UI Preview
        </StatusBadge>
        <p className="mt-2 text-center text-xs text-[var(--color-text-muted)]">
          Phase 2 • No backend connected
        </p>
      </div>
    </div>
  );
}

export function Sidebar({
  items = APP_NAV_ITEMS,
  mobileOpen = false,
  onCloseMobile,
}) {
  return (
    <>
      {/* Desktop persistent left rail */}
      <aside
        aria-label="Workspace sidebar"
        className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-[var(--color-border)] bg-[var(--color-surface)]"
      >
        <SidebarContent items={items} />
      </aside>

      {/* Mobile / tablet drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          style={{ backgroundColor: 'var(--color-backdrop)' }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && onCloseMobile) {
              onCloseMobile();
            }
          }}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="h-full w-72 max-w-[85vw] border-r border-[var(--color-border)] bg-[var(--color-surface)] shadow-lg"
          >
            <SidebarContent
              items={items}
              showClose
              onClose={onCloseMobile}
              onNavigate={onCloseMobile}
            />
          </aside>
        </div>
      )}
    </>
  );
}
