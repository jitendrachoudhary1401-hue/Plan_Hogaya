'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  Car,
  ChevronDown,
  Clock,
  Plane,
  Train,
  Users,
} from 'lucide-react';
import { ProvenanceBadge, StatusBadge } from '@/components/ui/Badge';

interface DemoLeg {
  id: string;
  mode: 'flight' | 'cab' | 'hotel' | 'activity' | 'train';
  title: string;
  provider: string;
  time: string;
  location: string;
  duration: string;
  status: string;
  bufferLabel: string | null;
  bufferHealth: 'healthy' | 'tight';
  pnr: string;
  policy: string;
}

const DEMO_LEGS: DemoLeg[] = [
  {
    id: 'leg-1',
    mode: 'flight',
    title: 'Delhi to Mumbai · Air India AI-805',
    provider: 'Amadeus NDC Sandbox',
    time: '18 Dec · 14:15 – 16:25 IST',
    location: 'DEL Terminal 3 → BOM Terminal 2',
    duration: '2h 10m',
    status: 'CONFIRMED',
    bufferLabel: '45m connection buffer to Airport Cab (20m transit)',
    bufferHealth: 'healthy',
    pnr: 'PNR-9K4M2A',
    policy: 'Flexi Saver · 85% refund or free disruption shift',
  },
  {
    id: 'leg-2',
    mode: 'cab',
    title: 'Airport Chauffeur · BOM T2 → Bandra West',
    provider: 'Uber & Regional Mobility Sandbox',
    time: '18 Dec · 17:10 – 17:55 IST',
    location: 'Mumbai T2 Pickup Bay → Taj Lands End',
    duration: '45m',
    status: 'CONFIRMED',
    bufferLabel: '20m check-in buffer at Hotel Front Desk',
    bufferHealth: 'healthy',
    pnr: 'MOB-40219',
    policy: '45m flight-delay grace wait + smart slot reallocation eligible',
  },
  {
    id: 'leg-3',
    mode: 'hotel',
    title: 'Hotel Check-in · Taj Lands End Mumbai',
    provider: 'Hotelbeds Stay Sandbox',
    time: '18 Dec 18:15 – 19 Dec 11:00 IST',
    location: 'Bandra West, Mumbai',
    duration: '1 Night',
    status: 'CONFIRMED',
    bufferLabel: '50m transit window before BKC Strategy Meeting',
    bufferHealth: 'healthy',
    pnr: 'HTL-78210',
    policy: 'Late arrival hold protected until 23:30 IST',
  },
  {
    id: 'leg-4',
    mode: 'activity',
    title: 'Executive Strategy Meeting & Dinner',
    provider: 'Experiences & Meetings Sandbox',
    time: '18 Dec · 19:30 – 21:15 IST',
    location: 'BKC Convention Hub, Mumbai',
    duration: '1h 45m',
    status: 'CONFIRMED',
    bufferLabel: 'Overnight rest before 06:40 IST Mumbai → Pune Train',
    bufferHealth: 'healthy',
    pnr: 'MTG-11904',
    policy: 'Reschedulable window if inbound flight delays',
  },
  {
    id: 'leg-5',
    mode: 'train',
    title: 'Mumbai to Pune · Vande Bharat Express (22223)',
    provider: 'IRCTC Rail Partner Sandbox',
    time: '19 Dec · 06:40 – 09:55 IST',
    location: 'Mumbai CSMT → Pune Junction',
    duration: '3h 15m',
    status: 'CONFIRMED',
    bufferLabel: null,
    bufferHealth: 'healthy',
    pnr: '421-8894012',
    policy: 'Executive Chair Car · Full refund minus INR 240 up to 4h prior',
  },
];

const MODE_ICONS = {
  flight: Plane,
  cab: Car,
  hotel: Building2,
  activity: Users,
  train: Train,
};

export function ConnectedJourneyPreview() {
  const [expandedId, setExpandedId] = useState<string>('leg-1');

  return (
    <section className="border-b border-line bg-surface/50 py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-2">
            <div className="font-mono text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
              02 · Signature Experience — Connected Journey
            </div>
            <h2 className="font-headline text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Connect the entire journey into one itinerary
            </h2>
            <p className="text-sm sm:text-base text-ink-secondary leading-relaxed">
              Instead of scattering flights, cabs, hotels, meetings, and rail tickets across five inboxes,
              Plan_Hogaya models every leg as a connected dependency graph with transfer buffers and timezone rigor.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <ProvenanceBadge provenance="DEMO_ESTIMATE" />
            <Link
              href="/trips"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-line-strong bg-surface px-4 text-xs font-semibold text-ink hover:bg-elevated"
            >
              <span>Open Live Trip Builder</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Interactive Connected Timeline Showcase */}
        <div className="mt-10 rounded-2xl border border-line bg-surface p-5 sm:p-8 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-5 mb-6">
            <div>
              <div className="font-mono text-xs font-semibold text-sky-600 dark:text-sky-400">
                SAMPLE CORRIDOR · DEL → BOM → PNQ
              </div>
              <h3 className="font-headline text-lg font-bold text-ink mt-0.5">
                Delhi → Mumbai → Pune Multi-Modal Itinerary
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status="HEALTHY" />
              <span className="rounded-full border border-line bg-elevated px-3 py-1 font-mono text-[11px] font-semibold text-ink-secondary">
                5 Connected Legs · Revision #1
              </span>
            </div>
          </div>

          <div className="relative space-y-4">
            {DEMO_LEGS.map((leg, idx) => {
              const Icon = MODE_ICONS[leg.mode];
              const isOpen = expandedId === leg.id;

              return (
                <div key={leg.id} className="relative">
                  <div className="flex items-stretch gap-4">
                    {/* Vertical Timeline Marker & Line */}
                    <div className="flex flex-col items-center pt-1">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400">
                        <Icon className="h-4 w-4" />
                      </div>
                      {idx < DEMO_LEGS.length - 1 && (
                        <div className="my-1.5 w-px flex-1 bg-line-strong min-h-[28px]" />
                      )}
                    </div>

                    {/* Expandable Booking Card */}
                    <div className="flex-1 min-w-0 pb-1">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isOpen ? '' : leg.id)}
                        className="w-full rounded-xl border border-line bg-canvas/70 p-4 text-left transition hover:border-line-strong"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[11px] font-bold uppercase text-ink-muted">
                                {leg.mode}
                              </span>
                              <span className="text-ink-muted">·</span>
                              <span className="font-mono text-xs text-ink-secondary">{leg.time}</span>
                            </div>
                            <div className="font-headline text-base font-bold text-ink mt-1">
                              {leg.title}
                            </div>
                            <div className="text-xs text-ink-secondary mt-0.5">
                              {leg.location} · Duration {leg.duration}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <StatusBadge status={leg.status} />
                            <ChevronDown
                              className={`h-4 w-4 text-ink-muted transition-transform ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </div>
                        </div>

                        {isOpen && (
                          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-line pt-3 text-xs sm:grid-cols-3">
                            <div>
                              <div className="text-ink-muted font-medium">Provider &amp; Ref</div>
                              <div className="mt-0.5 font-semibold text-ink">{leg.provider}</div>
                              <div className="font-mono text-[11px] text-sky-600 dark:text-sky-400">
                                {leg.pnr}
                              </div>
                            </div>
                            <div className="sm:col-span-2">
                              <div className="text-ink-muted font-medium">Policy &amp; Protection</div>
                              <div className="mt-0.5 text-ink-secondary">{leg.policy}</div>
                            </div>
                          </div>
                        )}
                      </button>

                      {/* Connection Buffer Pill between legs */}
                      {leg.bufferLabel && (
                        <div className="mt-2 ml-2 inline-flex items-center gap-1.5 rounded-full border border-teal-500/25 bg-teal-500/10 px-3 py-1 text-[11px] font-medium text-teal-700 dark:text-teal-300">
                          <Clock className="h-3 w-3 shrink-0" />
                          <span>{leg.bufferLabel}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
