'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Compass,
  CreditCard,
  Plane,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ProvenanceBadge, StatusBadge } from '@/components/ui/Badge';
import { EmptyState, ErrorFromException } from '@/components/ui/EmptyErrorState';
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
      <div className="mx-auto max-w-6xl px-4 py-10">
        <TimelineSkeleton />
      </div>
    );
  }

  const disruptedTrips = trips.filter((t) => t.status === 'disrupted' || (t.open_disruptions_count ?? 0) > 0);
  const spotlightTrip = disruptedTrips[0] || trips[0];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="font-mono text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            Traveler Command Hub
          </div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-ink mt-1">
            Welcome back, {user.full_name}
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Monitor upcoming connected journeys, buffer health, active travel alerts, and refund statuses.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/search">
            <Button variant="secondary" size="sm">
              <Search className="h-3.5 w-3.5" />
              <span>Book Segment</span>
            </Button>
          </Link>
          <Link href="/trips">
            <Button size="sm">
              <Plus className="h-3.5 w-3.5" />
              <span>Plan New Trip</span>
            </Button>
          </Link>
        </div>
      </div>

      <ErrorFromException error={error} />

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Saved Journeys</span>
            <Compass className="h-4 w-4 text-sky-500" />
          </div>
          <div className="mt-2 font-headline text-2xl font-bold text-ink">{trips.length}</div>
          <div className="mt-1 text-xs text-ink-secondary">
            {trips.filter((t) => t.status === 'active').length} active · {trips.filter((t) => t.status === 'draft').length} planning
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Disruption Alerts</span>
            <ShieldAlert className={`h-4 w-4 ${disruptedTrips.length > 0 ? 'text-rose-500' : 'text-teal-500'}`} />
          </div>
          <div className="mt-2 font-headline text-2xl font-bold text-ink">{disruptedTrips.length}</div>
          <div className="mt-1 text-xs text-ink-secondary">
            {disruptedTrips.length > 0 ? 'Action or review recommended' : 'All tracked trips healthy'}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Total Travel Spend</span>
            <CreditCard className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-2 font-headline text-2xl font-bold text-ink">
            {formatMoney(finance?.total_spend_minor ?? 0)}
          </div>
          <div className="mt-1 text-xs text-ink-secondary">
            {finance?.payments.length ?? 0} captured payment intent(s)
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Estimated / Pending Refunds</span>
            <RefreshCw className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 font-headline text-2xl font-bold text-ink">
            {formatMoney(finance?.pending_refunds_minor ?? 0)}
          </div>
          <div className="mt-1 text-xs text-ink-secondary">
            Tracked separately from settled refunds
          </div>
        </Card>
      </div>

      {/* Active Journey Spotlight OR Quick Demo Launcher */}
      {fetching ? (
        <TimelineSkeleton />
      ) : spotlightTrip ? (
        <Card elevated className="p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
                  {spotlightTrip.reference_code}
                </span>
                <StatusBadge status={spotlightTrip.status} />
                <span className="text-xs text-ink-muted">
                  {spotlightTrip.items_count ?? 0} connected component(s)
                </span>
              </div>
              <h2 className="font-headline text-xl font-bold text-ink">{spotlightTrip.title}</h2>
              <p className="text-xs text-ink-secondary">
                {spotlightTrip.origin_city || 'Origin'} → {spotlightTrip.destination_city || 'Destination'} ·{' '}
                {spotlightTrip.start_date} to {spotlightTrip.end_date}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link href={`/trips/${spotlightTrip.id}`}>
                <Button variant="secondary" size="sm">
                  <span>Connected Timeline</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
              <Link href={`/trips/${spotlightTrip.id}/recovery`}>
                <Button variant={spotlightTrip.status === 'disrupted' ? 'danger' : 'primary'} size="sm">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>Recovery Center</span>
                </Button>
              </Link>
            </div>
          </div>
        </Card>
      ) : (
        <Card className="p-6 sm:p-8 space-y-5 bg-telemetry-grid">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-sky-500" />
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  Instant Interactive Sandbox Journey
                </span>
              </div>
              <h2 className="font-headline text-xl font-bold text-ink">
                Launch the Delhi → Mumbai → Pune Connected Trip Demo
              </h2>
              <p className="text-sm text-ink-secondary max-w-2xl">
                Seed a 5-leg multi-modal trip (Flight + Airport Cab + Taj Hotel + Executive Meeting + Vande Bharat
                Rail) backed by real FastAPI dependency graph &amp; recovery records.
              </p>
            </div>
            <ProvenanceBadge provenance="SANDBOX" />
          </div>
          <div className="flex flex-wrap gap-3">
            <Button loading={busySeed} onClick={() => handleSeedDemo(false)}>
              <Plane className="h-4 w-4" />
              <span>Seed Connected Journey</span>
            </Button>
            <Button variant="secondary" loading={busySeed} onClick={() => handleSeedDemo(true)}>
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              <span>Seed + Trigger Simulated Disruption</span>
            </Button>
          </div>
        </Card>
      )}

      {/* Main 2-Column Workspace: Trips + Alerts/Finance */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-lg font-bold text-ink">Your Trips ({trips.length})</h2>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                loading={busySeed}
                onClick={() => handleSeedDemo(true)}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Seed Demo</span>
              </Button>
              <Link href="/trips" className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline">
                View All →
              </Link>
            </div>
          </div>

          {trips.length === 0 ? (
            <EmptyState
              title="No itineraries created yet"
              description="Plan a multi-city trip manually, book segments from Search, or launch our sandbox Delhi → Mumbai → Pune trip."
              action={
                <Link href="/trips">
                  <Button size="sm">Create First Trip</Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {trips.map((t) => (
                <Card key={t.id} interactive className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
                          {t.reference_code}
                        </span>
                        <StatusBadge status={t.status} />
                        <span className="rounded-full border border-line bg-elevated px-2 py-0.5 font-mono text-[10px] uppercase text-ink-secondary">
                          {t.trip_mode}
                        </span>
                      </div>
                      <h3 className="font-headline text-base font-bold text-ink mt-1">{t.title}</h3>
                      <div className="text-xs text-ink-secondary mt-0.5">
                        {t.origin_city || 'Origin'} → {t.destination_city || 'Destination'} · {t.start_date} to{' '}
                        {t.end_date}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link href={`/trips/${t.id}`}>
                        <Button variant="secondary" size="sm">Timeline</Button>
                      </Link>
                      <Link href={`/trips/${t.id}/recovery`}>
                        <Button variant="ghost" size="sm">Recovery</Button>
                      </Link>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-6">
          {/* Travel Alerts */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-sky-500" />
                <h2 className="font-headline text-base font-bold text-ink">Travel Alerts &amp; Feed</h2>
              </div>
              <span className="font-mono text-xs text-ink-muted">{notifications.length}</span>
            </div>
            {notifications.length === 0 ? (
              <p className="text-xs text-ink-secondary">
                No active travel alerts. Disruption notices and confirmed recovery commits appear here.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {notifications.map((n) => (
                  <div key={n.id} className="rounded-xl border border-line bg-canvas p-3 text-xs space-y-1">
                    <div className="font-semibold text-ink">{n.title}</div>
                    <p className="text-ink-secondary leading-relaxed">{n.body}</p>
                    {n.trip_id && (
                      <Link
                        href={`/trips/${n.trip_id}/recovery`}
                        className="inline-block font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                      >
                        Inspect Recovery →
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Payment & Refund History */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-base font-bold text-ink">Payment &amp; Refund Ledger</h2>
              <ProvenanceBadge provenance="SANDBOX" />
            </div>

            {(!finance || (finance.payments.length === 0 && finance.refunds.length === 0)) ? (
              <p className="text-xs text-ink-secondary">
                No payments or refund estimates recorded yet. Confirm a sandbox booking to view ledger entries.
              </p>
            ) : (
              <div className="space-y-2.5">
                {finance.refunds.slice(0, 4).map((r) => (
                  <div key={r.id} className="flex items-center justify-between rounded-xl border border-line bg-canvas p-3 text-xs">
                    <div>
                      <div className="font-semibold text-ink">{formatMoney(r.amount_minor, r.currency)}</div>
                      <div className="text-ink-secondary truncate max-w-[200px]">{r.reason}</div>
                    </div>
                    <StatusBadge status={r.status} />
                  </div>
                ))}
                {finance.payments.slice(0, 4).map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded-xl border border-line bg-canvas p-3 text-xs">
                    <div>
                      <div className="font-semibold text-ink">{formatMoney(p.amount_minor, p.currency)}</div>
                      <div className="font-mono text-[11px] text-ink-muted">{p.purpose}</div>
                    </div>
                    <StatusBadge status={p.status} />
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
