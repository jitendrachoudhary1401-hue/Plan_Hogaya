import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Briefcase,
  Building2,
  Bus,
  Car,
  CheckCircle2,
  Compass,
  FileCheck2,
  Layers,
  Lock,
  Plane,
  RefreshCw,
  ShieldCheck,
  Train,
} from 'lucide-react';
import { ProvenanceBadge } from '@/components/ui/Badge';

const CATEGORIES = [
  {
    id: 'flight',
    title: 'Domestic & Global Flights',
    desc: 'NDC & full-service carriers with flexi fare policy snapshots.',
    Icon: Plane,
    href: '/search?category=flight',
  },
  {
    id: 'train',
    title: 'Express & Vande Bharat Rail',
    desc: 'High-speed intercity rail connected directly to airport cabs.',
    Icon: Train,
    href: '/search?category=train',
  },
  {
    id: 'hotel',
    title: 'Business & Luxury Stays',
    desc: 'Hotels with late-arrival holds tied to upstream flight status.',
    Icon: Building2,
    href: '/search?category=hotel',
  },
  {
    id: 'cab',
    title: 'Airport & Intercity Cabs',
    desc: 'Grace wait windows & smart slot reallocation during delays.',
    Icon: Car,
    href: '/search?category=cab',
  },
  {
    id: 'bus',
    title: 'Intercity Coaches & Buses',
    desc: 'Expressway multi-axle & sleeper routes across key corridors.',
    Icon: Bus,
    href: '/search?category=bus',
  },
  {
    id: 'activity',
    title: 'Meetings & Curated Events',
    desc: 'Anchor boardrooms and experiences inside your dependency graph.',
    Icon: Compass,
    href: '/search?category=activity',
  },
];

const DESTINATIONS = [
  {
    title: 'Mumbai Financial Corridor',
    route: 'DEL → BOM → BKC',
    image: '/images/dest-mumbai.jpg',
    legs: 'Flight + Priority Cab + Sea-View Stay',
    href: '/search?category=flight&origin=Delhi&destination=Mumbai',
  },
  {
    title: 'New Delhi Aviation Hub',
    route: 'BOM → DEL → JAI',
    image: '/images/dest-delhi.jpg',
    legs: 'Morning Air Shuttle + Express Transfer',
    href: '/search?category=flight&origin=Mumbai&destination=Delhi',
  },
  {
    title: 'Pune Tech & Rail Express',
    route: 'BOM → PNQ',
    image: '/images/dest-pune.jpg',
    legs: 'Vande Bharat Rail + Last-Mile Cab',
    href: '/search?category=train&origin=Mumbai&destination=Pune',
  },
  {
    title: 'Bengaluru–Hyderabad Circuit',
    route: 'BLR → HYD',
    image: '/images/dest-bengaluru.jpg',
    legs: 'Executive Air + EV Airport Transfer',
    href: '/search?category=flight&origin=Bengaluru&destination=Hyderabad',
  },
];

const SIX_STAGES = [
  { num: '01', name: 'Discover', desc: 'Search all 6 travel modes across unified corridors.' },
  { num: '02', name: 'Plan', desc: 'Compose multi-city dates, travelers, and target stops.' },
  { num: '03', name: 'Book', desc: 'Transparent fare breakdown & idempotent checkout.' },
  { num: '04', name: 'Connect', desc: 'Link every leg into a cycle-safe dependency timeline.' },
  { num: '05', name: 'Monitor', desc: 'Track buffer margins, schedule health, and delay alerts.' },
  { num: '06', name: 'Recover', desc: 'Compare ranked alternatives & execute after approval.' },
];

export function EcosystemSections() {
  return (
    <>
      {/* 1. Booking Categories */}
      <section className="border-b border-line py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl space-y-2">
              <div className="font-mono text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                01 · Unified Booking
              </div>
              <h2 className="font-headline text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                Book flights, trains, cabs &amp; hotels in one place
              </h2>
              <p className="text-sm text-ink-secondary">
                Every booking attaches automatically to your master journey with transparent cancellation policies and
                explicit provider provenance.
              </p>
            </div>
            <ProvenanceBadge provenance="SANDBOX" />
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CATEGORIES.map(({ id, title, desc, Icon, href }) => (
              <Link
                key={id}
                href={href}
                className="group rounded-2xl border border-line bg-surface p-6 transition hover:border-sky-500/40 hover:shadow-elevated"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-elevated text-sky-600 dark:text-sky-400 transition group-hover:bg-sky-500/15">
                    <Icon className="h-5 w-5" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-ink-muted transition-transform group-hover:translate-x-1 group-hover:text-sky-500" />
                </div>
                <h3 className="font-headline mt-4 text-base font-bold text-ink">{title}</h3>
                <p className="mt-1.5 text-sm text-ink-secondary leading-relaxed">{desc}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Popular Destinations */}
      <section className="border-b border-line bg-surface/40 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-2">
              <div className="font-mono text-xs font-bold uppercase tracking-wider text-ink-muted">
                Curated Multi-City Corridors
              </div>
              <h2 className="font-headline text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                Popular Destinations &amp; Connected Routes
              </h2>
            </div>
            <Link
              href="/search"
              className="text-sm font-semibold text-sky-600 dark:text-sky-400 hover:underline"
            >
              Explore All Routes →
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {DESTINATIONS.map((dest) => (
              <Link
                key={dest.title}
                href={dest.href}
                className="group overflow-hidden rounded-2xl border border-line bg-surface shadow-card transition hover:border-line-strong hover:shadow-elevated"
              >
                <div className="relative h-48 w-full overflow-hidden bg-slate-900">
                  <img
                    src={dest.image}
                    alt={dest.title}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/90 to-transparent" />
                  <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between">
                    <span className="rounded-full bg-slate-950/75 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-sky-300 backdrop-blur">
                      {dest.route}
                    </span>
                  </div>
                </div>
                <div className="p-4">
                  <h3 className="font-headline text-base font-bold text-ink">{dest.title}</h3>
                  <p className="mt-1 text-xs text-ink-secondary">{dest.legs}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 3. How Plan_Hogaya Works (6-Stage Lifecycle) */}
      <section className="border-b border-line py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-2">
            <div className="font-mono text-xs font-bold uppercase tracking-wider text-ink-muted">
              Complete Travel Lifecycle
            </div>
            <h2 className="font-headline text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              How Plan_Hogaya Orchestrates Every Trip
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
            {SIX_STAGES.map((stage) => (
              <div
                key={stage.num}
                className="rounded-2xl border border-line bg-surface p-5 space-y-2.5"
              >
                <div className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
                  STAGE {stage.num}
                </div>
                <div className="font-headline text-base font-bold text-ink">{stage.name}</div>
                <p className="text-xs text-ink-secondary leading-relaxed">{stage.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Benefits for Travelers */}
      <section className="border-b border-line bg-surface/40 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                Icon: Layers,
                title: 'Zero Fragmented Itineraries',
                desc: 'Keep airline PNRs, IRCTC coach tickets, airport pickups, and hotel holds in a single revision-controlled timeline.',
              },
              {
                Icon: RefreshCw,
                title: 'Smart Buffer Protection',
                desc: 'Automatically calculates transfer margins in local IANA timezones and flags tight or infeasible handoffs before departure.',
              },
              {
                Icon: FileCheck2,
                title: 'Transparent Refunds & Ledger',
                desc: 'Separates estimated refunds from settled refunds inside an append-only ledger so financial reality is never obscured.',
              },
            ].map(({ Icon, title, desc }) => (
              <div key={title} className="rounded-2xl border border-line bg-surface p-6 space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-elevated text-teal-600 dark:text-teal-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-headline text-lg font-bold text-ink">{title}</h3>
                <p className="text-sm text-ink-secondary leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Agency & Corporate Solutions */}
      <section className="border-b border-line py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-2 mb-10">
            <div className="font-mono text-xs font-bold uppercase tracking-wider text-ink-muted">
              B2B Workspaces
            </div>
            <h2 className="font-headline text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Purpose-Built Consoles for Agencies &amp; Corporates
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-line bg-surface p-7 space-y-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300">
                  <Briefcase className="h-3.5 w-3.5" /> Travel Agency (TMC)
                </span>
                <span className="font-mono text-xs text-ink-muted">Multi-Client Isolation</span>
              </div>
              <h3 className="font-headline text-xl font-bold text-ink">
                Manage Client Journeys &amp; Disruption Triage in One Queue
              </h3>
              <ul className="space-y-2 text-sm text-ink-secondary">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-500 shrink-0" />
                  <span>Client roster, active trips, and live disruption priority feed</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-500 shrink-0" />
                  <span>Compare recovery plans and dispatch traveler/agent approvals</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-500 shrink-0" />
                  <span>Team role permissions &amp; commission tracking</span>
                </li>
              </ul>
              <Link
                href="/agency"
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-sky-600 dark:bg-sky-500 px-4 text-xs font-semibold text-white dark:text-slate-950 hover:bg-sky-700 dark:hover:bg-sky-400"
              >
                <span>Open Agency Console</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="rounded-2xl border border-line bg-surface p-7 space-y-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-700 dark:text-teal-300">
                  <Building2 className="h-3.5 w-3.5" /> Corporate Travel
                </span>
                <span className="font-mono text-xs text-ink-muted">Policy &amp; Spend Controls</span>
              </div>
              <h3 className="font-headline text-xl font-bold text-ink">
                Enforce Travel Policies, Spending Caps &amp; Duty of Care
              </h3>
              <ul className="space-y-2 text-sm text-ink-secondary">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-500 shrink-0" />
                  <span>Employee profiles with role-based spending ceilings</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-500 shrink-0" />
                  <span>Trip &amp; recovery approval workflows with immutable audit trails</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-teal-500 shrink-0" />
                  <span>Expense &amp; refund reconciliation ledger</span>
                </li>
              </ul>
              <Link
                href="/corporate"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-line-strong bg-elevated px-4 text-xs font-semibold text-ink hover:bg-surface"
              >
                <span>Open Corporate Portal</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Trust & Security Section */}
      <section className="py-16 sm:py-20 bg-surface/50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-line bg-surface p-8 sm:p-10 flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                <Lock className="h-4 w-4" />
                <span>Trust, Authorization &amp; Financial Integrity</span>
              </div>
              <h2 className="font-headline text-2xl font-bold text-ink">
                No silent rebookings. No simulated inventory masquerading as live availability.
              </h2>
              <p className="text-sm text-ink-secondary leading-relaxed">
                Every modification requires explicit traveler or authorized agent approval, executes strictly through
                verified provider adapters, and commits an immutable itinerary revision only after provider confirmation.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                href="/register"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-sky-600 dark:bg-sky-500 px-5 text-sm font-semibold text-white dark:text-slate-950 hover:bg-sky-700 dark:hover:bg-sky-400"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Get Started Free</span>
              </Link>
              <Link
                href="/search"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-line-strong bg-canvas px-5 text-sm font-semibold text-ink hover:bg-elevated"
              >
                <span>Browse Sandbox Inventory</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
