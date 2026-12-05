'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Briefcase,
  Building2,
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  Plane,
  Search,
  Settings2,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { Footer } from '@/components/layout/Footer';

const WORKSPACE_ROUTES = ['/dashboard', '/trips', '/organizations', '/agency', '/corporate', '/admin', '/checkout'];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isWorkspaceRoute = WORKSPACE_ROUTES.some((p) => pathname.startsWith(p));

  const primaryLinks = [
    { href: '/search', label: 'Discover & Book', Icon: Search },
    { href: '/trips', label: 'Connected Trips', Icon: Compass },
    { href: '/dashboard', label: 'Traveler Hub', Icon: LayoutDashboard },
  ];

  const workspaceLinks = [
    { href: '/dashboard', label: 'Traveler Command', Icon: LayoutDashboard },
    { href: '/trips', label: 'All Journeys', Icon: Plane },
    { href: '/search', label: 'Book Segments', Icon: Search },
    { href: '/agency', label: 'Agency Console', Icon: Briefcase },
    { href: '/corporate', label: 'Corporate Portal', Icon: Building2 },
    { href: '/organizations', label: 'Organizations', Icon: UserCheck },
    { href: '/admin', label: 'Platform Admin', Icon: Settings2 },
  ];

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-line glass-bar">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-8">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-600 dark:bg-sky-500 font-headline text-sm font-extrabold text-white dark:text-slate-950 transition-transform group-hover:scale-105">
                PH
              </div>
              <div>
                <span className="font-headline block text-base font-bold tracking-tight text-ink leading-none">
                  Plan_Hogaya
                </span>
                <span className="text-[11px] font-medium text-ink-muted">
                  Connected Travel OS
                </span>
              </div>
            </Link>

            <nav className="hidden lg:flex items-center gap-1">
              {primaryLinks.map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive(href)
                      ? 'bg-elevated text-ink font-semibold'
                      : 'text-ink-secondary hover:bg-elevated/70 hover:text-ink'
                  }`}
                >
                  {label}
                </Link>
              ))}
              <Link
                href="/agency"
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive('/agency')
                    ? 'bg-elevated text-ink font-semibold'
                    : 'text-ink-secondary hover:bg-elevated/70 hover:text-ink'
                }`}
              >
                Agency
              </Link>
              <Link
                href="/corporate"
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive('/corporate')
                    ? 'bg-elevated text-ink font-semibold'
                    : 'text-ink-secondary hover:bg-elevated/70 hover:text-ink'
                }`}
              >
                Corporate
              </Link>
              <Link
                href="/admin"
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive('/admin')
                    ? 'bg-elevated text-ink font-semibold'
                    : 'text-ink-secondary hover:bg-elevated/70 hover:text-ink'
                }`}
              >
                Admin
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />

            {user ? (
              <div className="hidden sm:flex items-center gap-2.5">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:border-line-strong"
                >
                  <span className="h-2 w-2 rounded-full bg-teal-500" />
                  <span className="max-w-[140px] truncate">{user.full_name}</span>
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Sign out"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-semibold text-ink-secondary hover:bg-elevated hover:text-ink"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Link
                  href="/login"
                  className="rounded-lg px-3 py-2 text-xs font-semibold text-ink-secondary hover:bg-elevated hover:text-ink"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="rounded-lg bg-sky-600 dark:bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-950 hover:bg-sky-700 dark:hover:bg-sky-400"
                >
                  Create Account
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label="Toggle navigation menu"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink-secondary lg:hidden hover:bg-elevated hover:text-ink"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileMenuOpen && (
          <div className="border-t border-line bg-surface px-4 py-4 lg:hidden space-y-2">
            <div className="grid grid-cols-2 gap-2">
              {workspaceLinks.map(({ href, label, Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold ${
                    isActive(href)
                      ? 'border-accent bg-elevated text-ink'
                      : 'border-line text-ink-secondary hover:text-ink'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{label}</span>
                </Link>
              ))}
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
              {user ? (
                <>
                  <span className="text-xs font-semibold text-ink truncate">{user.full_name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMobileMenuOpen(false);
                    }}
                    className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-ink-secondary"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex-1 rounded-lg border border-line py-2 text-center text-xs font-semibold text-ink"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex-1 rounded-lg bg-sky-600 dark:bg-sky-500 py-2 text-center text-xs font-semibold text-white dark:text-slate-950"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content Area with optional Desktop Workspace Rail */}
      <div className="flex-1 flex">
        {isWorkspaceRoute && user && (
          <aside className="hidden xl:flex w-60 shrink-0 flex-col border-r border-line bg-surface/60 p-4">
            <div className="mb-3 px-2.5 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              Operations &amp; Journeys
            </div>
            <nav className="space-y-1 flex-1">
              {workspaceLinks.map(({ href, label, Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors ${
                    isActive(href)
                      ? 'bg-sky-600/10 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 border border-sky-500/20'
                      : 'text-ink-secondary hover:bg-elevated hover:text-ink border border-transparent'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </Link>
              ))}
            </nav>

            <div className="mt-4 rounded-xl border border-line bg-elevated p-3 text-[11px] text-ink-secondary space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-ink">
                <ShieldAlert className="h-3.5 w-3.5 text-teal-500" />
                <span>Recovery Guardrail</span>
              </div>
              <p className="leading-relaxed">
                All itinerary changes require explicit approval and verified provider confirmation.
              </p>
            </div>
          </aside>
        )}

        <main className="flex-1 min-w-0 pb-20 md:pb-0">{children}</main>
      </div>

      {/* Mobile Bottom Dock inside workspaces */}
      {isWorkspaceRoute && (
        <nav
          aria-label="Mobile workspace navigation"
          className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-line glass-bar py-2 md:hidden"
        >
          {[
            { href: '/dashboard', label: 'Hub', Icon: LayoutDashboard },
            { href: '/search', label: 'Book', Icon: Search },
            { href: '/trips', label: 'Trips', Icon: Compass },
            { href: '/agency', label: 'Agency', Icon: Briefcase },
            { href: '/corporate', label: 'Corp', Icon: Building2 },
          ].map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              className={`flex min-w-[56px] flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[10px] font-semibold ${
                isActive(href) ? 'text-accent' : 'text-ink-muted'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
      )}

      <Footer />
    </div>
  );
}
