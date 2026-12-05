'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  TimerReset,
} from 'lucide-react';
import { ProvenanceBadge, StatusBadge } from '@/components/ui/Badge';

type DemoScenarioState = 'disrupted' | 'recovered';

export function RecoveryDemoSection() {
  const [scenario, setScenario] = useState<DemoScenarioState>('disrupted');

  return (
    <section id="recovery-demo" className="border-b border-line py-16 sm:py-20 bg-telemetry-grid">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-2">
            <div className="font-mono text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              03 · Signature Experience — Intelligent Disruption Recovery
            </div>
            <h2 className="font-headline text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Get intelligent alternatives when disruptions occur
            </h2>
            <p className="text-sm sm:text-base text-ink-secondary leading-relaxed">
              When an upstream flight delays or cancels, Plan_Hogaya maps cascading effects across transfers,
              hotel check-ins, and meetings—then ranks transparent recovery options awaiting your authorization.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ProvenanceBadge provenance="SIMULATED_EVENT" />
            <ProvenanceBadge provenance="SANDBOX" />
          </div>
        </div>

        {/* Interactive Mode Switcher */}
        <div className="mt-8 rounded-2xl border border-line bg-surface p-5 sm:p-7 shadow-elevated space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-semibold text-ink-muted">
                  Simulated Disruption Scenario · DEL → BOM (Air India AI-805)
                </div>
                <div className="font-headline text-base font-bold text-ink">
                  Your incoming flight is delayed (+135m). Your airport transfer and hotel arrival may be affected.
                </div>
              </div>
            </div>

            <div className="inline-flex rounded-xl border border-line bg-canvas p-1">
              <button
                type="button"
                onClick={() => setScenario('disrupted')}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  scenario === 'disrupted'
                    ? 'bg-rose-600 text-white'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Impact View (Original)
              </button>
              <button
                type="button"
                onClick={() => setScenario('recovered')}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  scenario === 'recovered'
                    ? 'bg-teal-600 dark:bg-teal-500 text-white dark:text-slate-950'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Authorized Plan #1 Preview
              </button>
            </div>
          </div>

          {/* Side-by-Side Before vs After Comparison */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-ink-muted">
                  {scenario === 'disrupted'
                    ? 'Original Itinerary Under +135m Delay'
                    : 'Before Recovery (Broken Connections)'}
                </span>
                <StatusBadge status="AT_RISK" />
              </div>

              <div className="space-y-2.5">
                {[
                  {
                    leg: 'Flight AI-805 · DEL → BOM',
                    detail: 'Scheduled 16:25 IST → Delayed to 18:40 IST (+135m)',
                    badge: 'DIRECT',
                  },
                  {
                    leg: 'Airport Priority Sedan · BOM T2',
                    detail: '17:10 IST pickup infeasible (-90m miss · ₹1,650 no-show risk)',
                    badge: 'AT_RISK',
                  },
                  {
                    leg: 'Taj Lands End Check-in & BKC Meeting',
                    detail: 'Arrival slips to 19:45 IST · BKC meeting buffer drops below minimum',
                    badge: 'DOWNSTREAM',
                  },
                ].map((row) => (
                  <div
                    key={row.leg}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas p-3.5"
                  >
                    <div>
                      <div className="text-sm font-semibold text-ink">{row.leg}</div>
                      <div className="text-xs text-ink-secondary mt-0.5">{row.detail}</div>
                    </div>
                    <StatusBadge status={row.badge} />
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                  Proposed Option #1 · Seamless Express Rebook &amp; Cab Reallocation
                </span>
                <StatusBadge status={scenario === 'recovered' ? 'CONFIRMED' : 'PROPOSED'} />
              </div>

              <div className="rounded-xl border border-teal-500/30 bg-teal-500/5 p-4 space-y-4">
                <div className="flex items-start gap-2.5">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                  <p className="text-xs text-ink-secondary leading-relaxed">
                    <strong className="text-ink">Why recommended:</strong> Rebooks priority slot arriving 80m
                    earlier than delayed flight, reallocates cab via sandbox mobility partner (avoiding ₹1,650
                    forfeiture), and shifts meeting +30m to preserve a 45m healthy buffer.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg border border-line bg-surface p-2.5">
                    <div className="text-[11px] text-ink-muted">Time Saved</div>
                    <div className="font-mono text-sm font-bold text-teal-600 dark:text-teal-400">
                      80 mins
                    </div>
                  </div>
                  <div className="rounded-lg border border-line bg-surface p-2.5">
                    <div className="text-[11px] text-ink-muted">Net Delta</div>
                    <div className="font-mono text-sm font-bold text-ink">+₹500</div>
                  </div>
                  <div className="rounded-lg border border-line bg-surface p-2.5">
                    <div className="text-[11px] text-ink-muted">Reliability</div>
                    <div className="font-mono text-sm font-bold text-sky-600 dark:text-sky-400">95%</div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-ink-secondary">
                    <ShieldCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                    <span>
                      {scenario === 'recovered'
                        ? 'Provider confirmation verified · Rev #2 committed'
                        : 'Awaiting explicit traveler or agent approval'}
                    </span>
                  </div>
                  <Link
                    href="/trips"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 dark:bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-950 hover:bg-sky-700 dark:hover:bg-sky-400"
                  >
                    {scenario === 'recovered' ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Try Live Recovery</span>
                      </>
                    ) : (
                      <>
                        <TimerReset className="h-3.5 w-3.5" />
                        <span>Test in Workspace</span>
                      </>
                    )}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
