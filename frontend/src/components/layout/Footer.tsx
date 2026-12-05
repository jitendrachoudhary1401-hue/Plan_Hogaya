import React from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface/80">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-600 dark:bg-sky-500 text-sm font-bold text-white dark:text-slate-950">
                PH
              </div>
              <div>
                <div className="font-headline text-base font-bold text-ink leading-none">
                  Plan_Hogaya
                </div>
                <div className="text-[11px] font-medium text-ink-muted mt-0.5">
                  Connected Travel &amp; Disruption Recovery
                </div>
              </div>
            </div>
            <p className="max-w-sm text-sm text-ink-secondary leading-relaxed">
              Book Your Journey. Connect Every Booking. Recover When Things Go Wrong. Unified travel orchestration
              built for modern travelers, TMCs, and corporate mobility teams.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-line bg-elevated px-3 py-1.5 text-xs text-ink-secondary">
              <ShieldCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <span>Human-approved changes · Transparent provenance badges</span>
            </div>
          </div>

          <div className="md:col-span-2 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-ink-muted">Traveler</div>
            <ul className="space-y-2 text-sm text-ink-secondary">
              <li><Link href="/search" className="hover:text-ink transition-colors">Discover &amp; Book</Link></li>
              <li><Link href="/dashboard" className="hover:text-ink transition-colors">Traveler Hub</Link></li>
              <li><Link href="/trips" className="hover:text-ink transition-colors">Connected Journeys</Link></li>
              <li><Link href="/checkout" className="hover:text-ink transition-colors">Checkout &amp; Ledger</Link></li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-ink-muted">Operations</div>
            <ul className="space-y-2 text-sm text-ink-secondary">
              <li><Link href="/agency" className="hover:text-ink transition-colors">Agency TMC Console</Link></li>
              <li><Link href="/corporate" className="hover:text-ink transition-colors">Corporate Travel</Link></li>
              <li><Link href="/organizations" className="hover:text-ink transition-colors">Organizations &amp; RBAC</Link></li>
              <li><Link href="/admin" className="hover:text-ink transition-colors">Platform Admin</Link></li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-ink-muted">Data Integrity Pledge</div>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Plan_Hogaya distinguishes sandbox offers, estimated refunds, and simulated disruptions from confirmed
              provider transactions. No itinerary modification is committed without explicit authorization and provider
              verification.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-line pt-6 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <div>© 2026 Plan_Hogaya Travel Technologies. All rights reserved.</div>
          <div className="font-mono text-[11px]">
            ISO-8601 UTC + IANA TZ · Append-Only Financial Ledger · Modular Monolith
          </div>
        </div>
      </div>
    </footer>
  );
}
