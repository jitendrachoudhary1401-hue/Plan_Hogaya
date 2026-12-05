'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  Bus,
  Calendar,
  Car,
  Compass,
  MapPin,
  Plane,
  Route,
  Search,
  Sparkles,
  Train,
  Users,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { ProvenanceBadge, StatusBadge } from '@/components/ui/Badge';
import { MOTION_EASE } from '@/lib/motion';

const MODES = [
  { id: 'flight', label: 'Flights', Icon: Plane },
  { id: 'train', label: 'Trains', Icon: Train },
  { id: 'bus', label: 'Buses', Icon: Bus },
  { id: 'hotel', label: 'Hotels', Icon: Building2 },
  { id: 'cab', label: 'Cabs', Icon: Car },
  { id: 'activity', label: 'Activities', Icon: Compass },
] as const;

const CORRIDOR_NODES = [
  {
    code: 'DEL',
    city: 'New Delhi',
    mode: 'Air India AI-805',
    time: '14:15 IST',
    status: 'CONFIRMED',
    buffer: 'Origin Departure',
    x: 72,
    y: 52,
  },
  {
    code: 'BOM',
    city: 'Mumbai',
    mode: 'T2 Cab → Taj Lands End → BKC',
    time: '16:25 IST',
    status: 'WATCH',
    buffer: '45m transfer margin',
    x: 196,
    y: 132,
  },
  {
    code: 'PNQ',
    city: 'Pune',
    mode: 'Vande Bharat 22223',
    time: '09:55 IST (+1d)',
    status: 'HEALTHY',
    buffer: '45m rail buffer',
    x: 320,
    y: 184,
  },
];

export function HeroSearchSection() {
  const [category, setCategory] = useState<(typeof MODES)[number]['id']>('flight');
  const [multiCity, setMultiCity] = useState(false);
  const [origin, setOrigin] = useState('Delhi');
  const [viaCity, setViaCity] = useState('Mumbai');
  const [destination, setDestination] = useState('Pune');
  const [travelDate, setTravelDate] = useState('2026-12-18');
  const [guests, setGuests] = useState(1);
  const [activeNode, setActiveNode] = useState(1);

  const searchHref = useMemo(() => {
    const params = new URLSearchParams({
      category,
      origin,
      destination: multiCity ? viaCity : destination,
      date: travelDate,
      guests: String(guests),
    });
    if (multiCity) params.set('nextStop', destination);
    return `/search?${params.toString()}`;
  }, [category, origin, viaCity, destination, travelDate, guests, multiCity]);

  const selected = CORRIDOR_NODES[activeNode];

  return (
    <section className="relative overflow-hidden border-b border-line bg-telemetry-grid">
      <div className="mx-auto max-w-7xl px-4 pt-12 pb-16 sm:px-6 lg:px-8 lg:pt-16 lg:pb-20">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
          {/* Left Hero Copy & Value Proposition */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: MOTION_EASE }}
            className="lg:col-span-7 space-y-6"
          >
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink-secondary shadow-card">
              <span className="h-2 w-2 rounded-full bg-teal-500" />
              <span>Book Your Journey. Connect Every Booking. Recover When Things Go Wrong.</span>
            </div>

            <h1 className="font-headline text-4xl font-extrabold tracking-tight text-ink sm:text-5xl lg:text-[3.4rem] lg:leading-[1.07]">
              Your Entire Journey.{' '}
              <span className="text-sky-600 dark:text-sky-400">One Intelligent Platform.</span>
            </h1>

            <p className="max-w-2xl text-base sm:text-lg text-ink-secondary leading-relaxed">
              Book every part of your journey, connect your travel plans and stay prepared when things change.
              Built for personal travelers, high-throughput travel agencies, and corporate mobility teams.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/trips"
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-sky-600 dark:bg-sky-500 px-6 text-sm font-semibold text-white dark:text-slate-950 shadow-sm transition hover:bg-sky-700 dark:hover:bg-sky-400"
              >
                <span>Plan Connected Trip</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#recovery-demo"
                className="inline-flex h-12 items-center gap-2 rounded-xl border border-line-strong bg-surface px-5 text-sm font-semibold text-ink transition hover:bg-elevated"
              >
                <Sparkles className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
                <span>Explore Recovery Command</span>
              </a>
              <Link
                href="/register"
                className="inline-flex h-12 items-center px-3 text-sm font-semibold text-ink-secondary hover:text-ink"
              >
                Create Free Account →
              </Link>
            </div>
          </motion.div>

          {/* Right Interactive Connected Corridor Visualization */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08, ease: MOTION_EASE }}
            className="lg:col-span-5"
          >
            <div className="rounded-2xl border border-line bg-surface p-5 shadow-elevated space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Interactive Corridor Telemetry
                  </div>
                  <div className="font-headline text-sm font-bold text-ink mt-0.5">
                    Delhi → Mumbai → Pune Connected Graph
                  </div>
                </div>
                <ProvenanceBadge provenance="DEMO_ESTIMATE" />
              </div>

              {/* Interactive SVG Corridor Map */}
              <div className="relative rounded-xl border border-line bg-canvas p-3 overflow-hidden">
                <svg viewBox="0 0 392 230" className="w-full h-auto" role="img" aria-label="Delhi Mumbai Pune route graph">
                  {/* Subtle coordinate lines */}
                  <line x1="20" y1="60" x2="372" y2="60" stroke="currentColor" className="text-line" strokeDasharray="3 4" />
                  <line x1="20" y1="120" x2="372" y2="120" stroke="currentColor" className="text-line" strokeDasharray="3 4" />
                  <line x1="20" y1="180" x2="372" y2="180" stroke="currentColor" className="text-line" strokeDasharray="3 4" />

                  {/* Flight Arc DEL -> BOM */}
                  <motion.path
                    d="M 72 52 Q 160 55 196 132"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    className="text-sky-500"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.9, ease: MOTION_EASE }}
                  />

                  {/* Rail Arc BOM -> PNQ */}
                  <motion.path
                    d="M 196 132 Q 260 155 320 184"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeDasharray="6 4"
                    className="text-teal-500"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.9, delay: 0.25, ease: MOTION_EASE }}
                  />

                  {/* Interactive City Nodes */}
                  {CORRIDOR_NODES.map((node, idx) => {
                    const isSelected = activeNode === idx;
                    return (
                      <g
                        key={node.code}
                        onClick={() => setActiveNode(idx)}
                        className="cursor-pointer"
                      >
                        {isSelected && (
                          <circle
                            cx={node.x}
                            cy={node.y}
                            r="18"
                            className="fill-sky-500/15 stroke-sky-500/40"
                            strokeWidth="1.5"
                          />
                        )}
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r="8"
                          className={
                            isSelected
                              ? 'fill-sky-500 stroke-surface'
                              : 'fill-elevated stroke-sky-500'
                          }
                          strokeWidth="2.5"
                        />
                        <text
                          x={node.x + 14}
                          y={node.y - 4}
                          className="fill-ink font-mono text-[11px] font-bold"
                        >
                          {node.code}
                        </text>
                        <text
                          x={node.x + 14}
                          y={node.y + 10}
                          className="fill-ink-secondary text-[10px]"
                        >
                          {node.city}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-2.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
                        {selected.code}
                      </span>
                      <span className="text-xs font-semibold text-ink">{selected.mode}</span>
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-ink-muted">
                      {selected.time} · {selected.buffer}
                    </div>
                  </div>
                  <StatusBadge status={selected.status} />
                </div>
              </div>

              {/* Stop Switcher Pills */}
              <div className="grid grid-cols-3 gap-2">
                {CORRIDOR_NODES.map((n, idx) => (
                  <button
                    key={n.code}
                    type="button"
                    onClick={() => setActiveNode(idx)}
                    className={`rounded-xl border px-3 py-2 text-left transition ${
                      activeNode === idx
                        ? 'border-sky-500/50 bg-sky-500/10 text-ink'
                        : 'border-line bg-elevated/60 text-ink-secondary hover:text-ink'
                    }`}
                  >
                    <div className="font-mono text-[11px] font-bold">{n.code}</div>
                    <div className="truncate text-[11px]">{n.city}</div>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        </div>

        {/* Prominent Unified Multi-Modal Search Bar */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.48, delay: 0.14, ease: MOTION_EASE }}
          className="mt-10 rounded-2xl border border-line bg-surface p-4 sm:p-6 shadow-elevated"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {MODES.map(({ id, label, Icon }) => {
                const active = category === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setCategory(id)}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                      active
                        ? 'bg-sky-600 dark:bg-sky-500 text-white dark:text-slate-950'
                        : 'text-ink-secondary hover:bg-elevated hover:text-ink'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMultiCity((m) => !m)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition ${
                  multiCity
                    ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300'
                    : 'border-line bg-elevated text-ink-secondary hover:text-ink'
                }`}
              >
                <Route className="h-3.5 w-3.5" />
                <span>{multiCity ? 'Multi-City Enabled' : 'Enable Multi-City'}</span>
              </button>
              <ProvenanceBadge provenance="SANDBOX" className="hidden sm:inline-flex" />
            </div>
          </div>

          <form
            action="/search"
            method="GET"
            onSubmit={(e) => {
              e.preventDefault();
              window.location.assign(searchHref);
            }}
            className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12"
          >
            <div className={multiCity ? 'lg:col-span-2' : 'lg:col-span-3'}>
              <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                <MapPin className="h-3 w-3" /> Origin
              </label>
              <input
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                placeholder="Delhi"
                className="h-11 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm font-medium text-ink outline-none focus:border-accent"
              />
            </div>

            {multiCity && (
              <div className="lg:col-span-2">
                <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  <Route className="h-3 w-3" /> Stopover
                </label>
                <input
                  value={viaCity}
                  onChange={(e) => setViaCity(e.target.value)}
                  placeholder="Mumbai"
                  className="h-11 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm font-medium text-ink outline-none focus:border-accent"
                />
              </div>
            )}

            <div className={multiCity ? 'lg:col-span-2' : 'lg:col-span-3'}>
              <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                <MapPin className="h-3 w-3" /> Destination
              </label>
              <input
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="Mumbai / Pune"
                className="h-11 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm font-medium text-ink outline-none focus:border-accent"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                <Calendar className="h-3 w-3" /> Departure
              </label>
              <input
                type="date"
                value={travelDate}
                onChange={(e) => setTravelDate(e.target.value)}
                className="h-11 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm font-medium text-ink outline-none focus:border-accent"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                <Users className="h-3 w-3" /> Travelers
              </label>
              <select
                value={guests}
                onChange={(e) => setGuests(Number(e.target.value))}
                className="h-11 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm font-medium text-ink outline-none focus:border-accent"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Traveler' : 'Travelers'}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2 flex items-end">
              <Link
                href={searchHref}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-sky-600 dark:bg-sky-500 px-4 text-sm font-semibold text-white dark:text-slate-950 transition hover:bg-sky-700 dark:hover:bg-sky-400"
              >
                <Search className="h-4 w-4" />
                <span>Search</span>
              </Link>
            </div>
          </form>
        </motion.div>
      </div>
    </section>
  );
}
