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
    { href: '/search', label: 'Search' },
    { href: '/trips', label: 'Trips' },
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/agency', label: 'Agency' },
    { href: '/corporate', label: 'Corporate' },
    { href: '/admin', label: 'Admin' },
  ];

  const workspaceLinks = [
    { href: '/dashboard', label: 'Overview', Icon: LayoutDashboard },
    { href: '/trips', label: 'Trips', Icon: Plane },
    { href: '/search', label: 'Search', Icon: Search },
    { href: '/agency', label: 'Agency', Icon: Briefcase },
    { href: '/corporate', label: 'Corporate', Icon: Building2 },
    { href: '/organizations', label: 'Organizations', Icon: UserCheck },
    { href: '/admin', label: 'Admin', Icon: Settings2 },
  ];

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-line bg-canvas">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-ink font-mono text-xs font-bold text-canvas">
                PH
              </span>
              <span className="font-headline text-sm font-bold tracking-tight text-ink">
                Plan_Hogaya
              </span>
              <span className="hidden sm:inline font-mono text-[11px] text-ink-muted">/</span>
              <span className="hidden sm:inline font-mono text-[11px] text-ink-muted">v2</span>
            </Link>

            <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1">
              {primaryLinks.map(({ href, label }) => {
                const active = isActive(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`rounded-md px-2.5 py-1.5 text-[13px] transition-colors ${
                      active
                        ? 'bg-elevated font-semibold text-ink'
                        : 'font-medium text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle compact />

            {user ? (
              <div className="hidden sm:flex items-center gap-2">
                <Link
                  href="/dashboard"
                  className="inline-flex h-8 items-center gap-2 rounded-md border border-line bg-surface px-2.5 font-mono text-xs text-ink hover:border-line-strong"
                >
                  <span className="max-w-[140px] truncate">{user.full_name}</span>
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Sign out"
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line px-2.5 text-xs font-medium text-ink-secondary hover:border-line-strong hover:text-ink"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign out</span>
                </button>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Link
                  href="/login"
                  className="inline-flex h-8 items-center rounded-md border border-line px-3 text-xs font-medium text-ink-secondary hover:border-line-strong hover:text-ink"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-8 items-center rounded-md bg-accent px-3 text-xs font-medium text-white hover:opacity-90"
                >
                  Get started
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label="Toggle navigation menu"
              className="flex h-8 w-8 items-center justify-center rounded-md border border-line text-ink-secondary lg:hidden hover:border-line-strong hover:text-ink"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-line bg-surface px-4 py-3 lg:hidden space-y-3">
            <div className="grid grid-cols-2 gap-1.5">
              {workspaceLinks.map(({ href, label, Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2 rounded-md border px-2.5 py-2 text-xs font-medium ${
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
                  <span className="font-mono text-xs text-ink truncate">{user.full_name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMobileMenuOpen(false);
                    }}
                    className="rounded-md border border-line px-2.5 py-1.5 text-xs font-medium text-ink-secondary"
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex-1 rounded-md border border-line py-1.5 text-center text-xs font-medium text-ink"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex-1 rounded-md bg-accent py-1.5 text-center text-xs font-medium text-white"
                  >
                    Get started
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content + Left Sidebar Rail */}
      <div className="flex-1 flex mx-auto w-full max-w-[1400px]">
        {isWorkspaceRoute && user && (
          <aside className="hidden xl:flex w-52 shrink-0 flex-col justify-between border-r border-line bg-canvas px-3 py-5">
            <div className="space-y-4">
              <div className="px-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
                Workspace
              </div>
              <nav aria-label="Workspace navigation" className="space-y-0.5">
                {workspaceLinks.map(({ href, label, Icon }) => {
                  const active = isActive(href);
                  return (
                    <Link
                      key={href}
                      href={href}
                      className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-colors ${
                        active
                          ? 'bg-elevated font-semibold text-ink border-l-2 border-accent rounded-l-none'
                          : 'font-medium text-ink-secondary hover:bg-elevated/60 hover:text-ink'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="border-t border-line pt-3 px-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                Approval gate active
              </div>
            </div>
          </aside>
        )}

        <main className="flex-1 min-w-0 pb-16 md:pb-0">{children}</main>
      </div>

      {/* Mobile Bottom Dock */}
      {isWorkspaceRoute && (
        <nav
          aria-label="Mobile workspace navigation"
          className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-line bg-canvas py-1.5 md:hidden"
        >
          {[
            { href: '/dashboard', label: 'Overview', Icon: LayoutDashboard },
            { href: '/search', label: 'Search', Icon: Search },
            { href: '/trips', label: 'Trips', Icon: Compass },
            { href: '/agency', label: 'Agency', Icon: Briefcase },
            { href: '/corporate', label: 'Corp', Icon: Building2 },
          ].map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              className={`flex min-w-[54px] flex-col items-center gap-0.5 py-1 text-[10px] font-medium ${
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
