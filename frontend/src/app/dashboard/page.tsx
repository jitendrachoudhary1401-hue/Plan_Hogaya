'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Plus, Search } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { ErrorFromException } from '@/components/ui/EmptyErrorState';
import { TimelineSkeleton } from '@/components/ui/Skeleton';

interface TripItem {
  id: string;
  reference_code: string;
  title: string;
  trip_mode: string;
  origin_city?: string | null;
  destination_city?: string | null;
  start_date: string;
  end_date: string;
  currency: string;
  status: string;
  items_count?: number;
  open_disruptions_count?: number;
}

interface NotificationItem {
  id: string;
  trip_id?: string | null;
  title: string;
  body: string;
  read_at?: string | null;
  created_at: string;
}

interface FinanceSummary {
  total_spend_minor: number;
  pending_refunds_minor: number;
  payments: Array<{
    id: string;
    trip_id: string;
    amount_minor: number;
    currency: string;
    purpose: string;
    status: string;
    created_at: string;
  }>;
  refunds: Array<{
    id: string;
    booking_id: string;
    amount_minor: number;
    currency: string;
    status: string;
    reason: string;
  }>;
}

function StatusTag({ status }: { status: string }) {
  const norm = status.toUpperCase();
  const tone =
    norm === 'DISRUPTED' || norm === 'AT_RISK' || norm === 'CANCELLED'
      ? 'border-red-500/40 text-red-600 dark:text-red-400'
      : norm === 'ESTIMATED_REFUND' || norm === 'WATCH' || norm === 'DRAFT'
      ? 'border-amber-500/40 text-amber-700 dark:text-amber-400'
      : 'border-line-strong text-ink-secondary';

  return (
    <span
      className={`inline-flex items-center rounded-[4px] border bg-elevated px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider ${tone}`}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export default function TravelerDashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [trips, setTrips] = useState<TripItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [finance, setFinance] = useState<FinanceSummary | null>(null);
  const [busySeed, setBusySeed] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const loadDashboard = useCallback(async () => {
    setFetching(true);
    setError(null);
    try {
      const [tripsRes, notesRes, finRes] = await Promise.all([
        apiRequest<{ trips: TripItem[] }>('/trips'),
        apiRequest<{ notifications: NotificationItem[] }>('/notifications'),
        apiRequest<FinanceSummary>('/finance/summary'),
      ]);
      setTrips(tripsRes.trips);
      setNotifications(notesRes.notifications);
      setFinance(finRes);
    } catch (err) {
      setError(err);
    } finally {
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
      return;
    }
    if (user) {
      void loadDashboard();
    }
  }, [user, loading, router, loadDashboard]);

  const handleSeedDemo = async (withDisruption: boolean) => {
    setBusySeed(true);
    setError(null);
    try {
      const res = await apiRequest<{ trip: TripItem }>('/trips/demo/seed', {
        method: 'POST',
        body: JSON.stringify({ scenario: 'delhi_mumbai_pune', with_disruption: withDisruption }),
      });
      router.push(withDisruption ? `/trips/${res.trip.id}/recovery` : `/trips/${res.trip.id}`);
    } catch (err) {
      setError(err);
    } finally {
      setBusySeed(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <TimelineSkeleton />
      </div>
    );
  }

  const disruptedTrips = trips.filter((t) => t.status === 'disrupted' || (t.open_disruptions_count ?? 0) > 0);
  const spotlightTrip = disruptedTrips[0] || trips[0];

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
            Traveler Overview
          </div>
          <h1 className="font-headline text-2xl font-bold text-ink mt-0.5">
            {user.full_name}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/search"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line bg-surface px-3 text-xs font-medium text-ink hover:border-line-strong"
          >
            <Search className="h-3.5 w-3.5 text-ink-muted" />
            <span>Search</span>
          </Link>
          <Link
            href="/trips"
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-white hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New trip</span>
          </Link>
        </div>
      </div>

      <ErrorFromException error={error} />

      {/* 4-Metric Unified Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-line rounded-lg border border-line bg-surface">
        <div className="p-4">
          <div className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">Journeys</div>
          <div className="mt-1.5 font-headline text-2xl font-bold text-ink tabular-nums">
            {trips.length}
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-ink-secondary tabular-nums">
            {trips.filter((t) => t.status === 'active').length} active / {trips.filter((t) => t.status === 'draft').length} draft
          </div>
        </div>

        <div className="p-4 border-l border-line lg:border-l-0">
          <div className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">Disruptions</div>
          <div
            className={`mt-1.5 font-headline text-2xl font-bold tabular-nums ${
              disruptedTrips.length > 0 ? 'text-red-600 dark:text-red-400' : 'text-ink'
            }`}
          >
            {disruptedTrips.length}
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-ink-secondary">
            {disruptedTrips.length > 0 ? 'Requires decision' : 'Nominal'}
          </div>
        </div>

        <div className="p-4">
          <div className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">Spend</div>
          <div className="mt-1.5 font-headline text-2xl font-bold text-ink tabular-nums">
            {formatMoney(finance?.total_spend_minor ?? 0)}
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-ink-secondary tabular-nums">
            {finance?.payments.length ?? 0} captured
          </div>
        </div>

        <div className="p-4 border-l border-line lg:border-l-0">
          <div className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">Pending Refunds</div>
          <div className="mt-1.5 font-headline text-2xl font-bold text-ink tabular-nums">
            {formatMoney(finance?.pending_refunds_minor ?? 0)}
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-ink-secondary">
            Estimated, unsettled
          </div>
        </div>
      </div>

      {/* Active Spotlight Strip OR Sandbox Seed Bar */}
      {fetching ? (
        <TimelineSkeleton />
      ) : spotlightTrip ? (
        <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-ink">
                {spotlightTrip.reference_code}
              </span>
              <StatusTag status={spotlightTrip.status} />
              <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                {spotlightTrip.items_count ?? 0} legs
              </span>
            </div>
            <div className="font-headline text-base font-semibold text-ink truncate">
              {spotlightTrip.title}
            </div>
            <div className="font-mono text-xs text-ink-secondary tabular-nums">
              {spotlightTrip.origin_city || 'Origin'} → {spotlightTrip.destination_city || 'Destination'} ·{' '}
              {spotlightTrip.start_date} / {spotlightTrip.end_date}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href={`/trips/${spotlightTrip.id}`}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-line bg-elevated px-3 text-xs font-medium text-ink hover:border-line-strong"
            >
              <span>Timeline</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-ink-muted" />
            </Link>
            <Link
              href={`/trips/${spotlightTrip.id}/recovery`}
              className={`inline-flex h-8 items-center rounded-md px-3 text-xs font-medium ${
                spotlightTrip.status === 'disrupted'
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'bg-accent text-white hover:opacity-90'
              }`}
            >
              Recovery
            </Link>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4 rounded-lg border border-dashed border-line-strong bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1 max-w-xl">
            <div className="flex items-center gap-2">
              <span className="font-headline text-sm font-semibold text-ink">
                No itineraries recorded
              </span>
              <StatusTag status="SANDBOX" />
            </div>
            <p className="text-xs text-ink-secondary">
              Seed a 5-leg Delhi → Mumbai → Pune itinerary (Flight, Cab, Hotel, Meeting, Train) to test connected
              buffers and disruption recovery.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={busySeed}
              onClick={() => handleSeedDemo(false)}
              className="inline-flex h-8 items-center rounded-md bg-accent px-3 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
            >
              {busySeed ? 'Seeding...' : 'Seed trip'}
            </button>
            <button
              type="button"
              disabled={busySeed}
              onClick={() => handleSeedDemo(true)}
              className="inline-flex h-8 items-center rounded-md border border-line bg-elevated px-3 text-xs font-medium text-ink hover:border-line-strong disabled:opacity-50"
            >
              Seed with disruption
            </button>
          </div>
        </div>
      )}

      {/* Asymmetric Workspace: 8-col Journeys Table + 4-col Alerts & Ledger */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Journeys Table */}
        <div className="lg:col-span-8 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-sm font-semibold text-ink">
              Saved Journeys <span className="font-mono text-xs text-ink-muted">({trips.length})</span>
            </h2>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={busySeed}
                onClick={() => handleSeedDemo(true)}
                className="font-mono text-[11px] font-medium text-ink-secondary hover:text-ink disabled:opacity-50"
              >
                {busySeed ? 'Seeding...' : '+ Seed demo'}
              </button>
              <Link href="/trips" className="font-mono text-[11px] font-medium text-accent hover:underline">
                All trips →
              </Link>
            </div>
          </div>

          {trips.length === 0 ? (
            <div className="rounded-lg border border-line bg-surface p-8 text-center space-y-3">
              <p className="text-xs text-ink-secondary">
                Create a multi-city itinerary or search sandbox flights, trains, cabs, and hotels.
              </p>
              <Link
                href="/trips"
                className="inline-flex h-8 items-center rounded-md border border-line bg-elevated px-3 text-xs font-medium text-ink hover:border-line-strong"
              >
                Create first trip
              </Link>
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-line bg-surface">
              {/* Desktop Table Header */}
              <div className="hidden md:grid md:grid-cols-12 border-b border-line bg-elevated px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                <div className="col-span-2">Ref</div>
                <div className="col-span-5">Journey</div>
                <div className="col-span-2">Status</div>
                <div className="col-span-3 text-right">Actions</div>
              </div>

              <div className="divide-y divide-line">
                {trips.map((t) => (
                  <div
                    key={t.id}
                    className="grid grid-cols-1 gap-2 px-4 py-3 text-xs transition-colors hover:bg-elevated/50 md:grid-cols-12 md:items-center"
                  >
                    <div className="md:col-span-2 flex items-center gap-2">
                      <span className="font-mono font-semibold text-ink">{t.reference_code}</span>
                      <span className="font-mono text-[10px] uppercase text-ink-muted md:hidden">
                        {t.trip_mode}
                      </span>
                    </div>

                    <div className="md:col-span-5 min-w-0">
                      <div className="font-medium text-ink truncate">{t.title}</div>
                      <div className="font-mono text-[11px] text-ink-muted tabular-nums truncate">
                        {t.origin_city || 'Origin'} → {t.destination_city || 'Dest'} · {t.start_date}
                      </div>
                    </div>

                    <div className="md:col-span-2 flex items-center gap-1.5">
                      <StatusTag status={t.status} />
                    </div>

                    <div className="md:col-span-3 flex items-center md:justify-end gap-2 pt-1 md:pt-0">
                      <Link
                        href={`/trips/${t.id}`}
                        className="rounded-md border border-line px-2.5 py-1 text-[11px] font-medium text-ink hover:border-line-strong"
                      >
                        Timeline
                      </Link>
                      <Link
                        href={`/trips/${t.id}/recovery`}
                        className="rounded-md px-2 py-1 text-[11px] font-medium text-ink-secondary hover:bg-elevated hover:text-ink"
                      >
                        Recovery
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Compact Alerts & Ledger Rail */}
        <div className="lg:col-span-4 space-y-6">
          {/* Travel Alerts */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-sm font-semibold text-ink">Alerts</h2>
              <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                {notifications.length}
              </span>
            </div>

            <div className="rounded-lg border border-line bg-surface">
              {notifications.length === 0 ? (
                <p className="p-4 text-xs text-ink-secondary">No active travel alerts.</p>
              ) : (
                <div className="divide-y divide-line max-h-64 overflow-y-auto">
                  {notifications.map((n) => (
                    <div key={n.id} className="p-3.5 text-xs space-y-1">
                      <div className="font-medium text-ink">{n.title}</div>
                      <p className="text-ink-secondary leading-relaxed">{n.body}</p>
                      {n.trip_id && (
                        <Link
                          href={`/trips/${n.trip_id}/recovery`}
                          className="inline-block font-mono text-[11px] font-medium text-accent hover:underline"
                        >
                          Open recovery →
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Payment & Refund Ledger */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-sm font-semibold text-ink">Ledger</h2>
              <Link href="/checkout" className="font-mono text-[11px] text-ink-muted hover:text-ink">
                Full ledger →
              </Link>
            </div>

            <div className="rounded-lg border border-line bg-surface">
              {!finance || (finance.payments.length === 0 && finance.refunds.length === 0) ? (
                <p className="p-4 text-xs text-ink-secondary">No transactions recorded.</p>
              ) : (
                <div className="divide-y divide-line">
                  {finance.refunds.slice(0, 4).map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                      <div className="min-w-0">
                        <div className="font-mono font-semibold text-ink tabular-nums">
                          {formatMoney(r.amount_minor, r.currency)}
                        </div>
                        <div className="text-[11px] text-ink-muted truncate">{r.reason}</div>
                      </div>
                      <StatusTag status={r.status} />
                    </div>
                  ))}
                  {finance.payments.slice(0, 4).map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                      <div className="min-w-0">
                        <div className="font-mono font-semibold text-ink tabular-nums">
                          {formatMoney(p.amount_minor, p.currency)}
                        </div>
                        <div className="font-mono text-[11px] text-ink-muted truncate">{p.purpose}</div>
                      </div>
                      <StatusTag status={p.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
