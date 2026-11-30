'use client';

import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-700 text-sm font-bold text-white">
            PH
          </div>
          <div>
            <span className="font-headline block text-base font-bold text-slate-900 leading-none">
              Plan_Hogaya
            </span>
            <span className="text-[11px] font-medium text-slate-500">
              Connected Travel &amp; Recovery
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-5 text-sm font-medium text-slate-600">
          {user ? (
            <>
              <Link href="/trips" className="hover:text-slate-900">
                Trips
              </Link>
              <Link href="/organizations" className="hover:text-slate-900">
                Organizations
              </Link>
              <span className="hidden sm:inline text-xs text-slate-400">|</span>
              <span className="hidden sm:inline text-xs font-semibold text-slate-700">
                {user.full_name}
              </span>
              <button
                type="button"
                onClick={logout}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="hover:text-slate-900">
                Sign In
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800"
              >
                Create Account
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
