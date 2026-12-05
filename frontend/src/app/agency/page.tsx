'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Building2,
  Compass,
  IndianRupee,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ProvenanceBadge, StatusBadge } from '@/components/ui/Badge';
import { EmptyState, ErrorFromException } from '@/components/ui/EmptyErrorState';
import { TimelineSkeleton } from '@/components/ui/Skeleton';

interface AgencyOverview {
  organizations: Array<{ id: string; name: string; slug: string; currency: string }>;
  metrics: {
    total_clients: number;
    active_trips: number;
    total_trips: number;
    total_bookings: number;
    open_disruptions: number;
    pending_recovery_approvals: number;
    gross_booking_volume_minor: number;
    estimated_commission_minor: number;
  };
  trips: Array<{
    id: string;
    reference_code: string;
    title: string;
    origin_city?: string | null;
    destination_city?: string | null;
    start_date: string;
    end_date: string;
    status: string;
  }>;
  disruption_queue: Array<{
    id: string;
    trip_id: string;
    disruption_type: string;
    severity: string;
    status: string;
    description: string;
    source_provenance: string;
    detected_at: string;
  }>;
  team_activity: Array<{
    member_name: string;
    email: string;
    role_code: string;
    status: string;
  }>;
  recent_audit: Array<{
    id: string;
    action: string;
    entity_type: string;
    created_at: string;
  }>;
}

export default function AgencyDashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [data, setData] = useState<AgencyOverview | null>(null);
  const [fetching, setFetching] = useState(true);
  const [busySeed, setBusySeed] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const loadOverview = useCallback(async () => {
    setFetching(true);
    setError(null);
    try {
      const res = await apiRequest<AgencyOverview>('/agency/overview');
      setData(res);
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
      void loadOverview();
    }
  }, [user, loading, router, loadOverview]);

  const handleSeedClientTrip = async () => {
    if (!data?.organizations.length) return;
    setBusySeed(true);
    try {
      await apiRequest('/trips/demo/seed', {
        method: 'POST',
        body: JSON.stringify({
          organization_id: data.organizations[0].id,
          scenario: 'delhi_mumbai_pune',
          with_disruption: true,
        }),
      });
      await loadOverview();
    } catch (err) {
      setError(err);
    } finally {
      setBusySeed(false);
    }
  };

  if (loading || !user || fetching) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10">
        <TimelineSkeleton />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            <Briefcase className="h-3.5 w-3.5" />
            <span>Travel Agency (TMC) Console</span>
          </div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-ink mt-1">
            Client Operations &amp; Disruption Triage
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Monitor client itineraries, active bookings, recovery approvals, agent roster, and agency commission volume.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {data && data.organizations.length > 0 && (
            <Button variant="secondary" size="sm" loading={busySeed} onClick={handleSeedClientTrip}>
              <Sparkles className="h-3.5 w-3.5 text-sky-500" />
              <span>Seed Client Disrupted Trip</span>
            </Button>
          )}
          <Link href="/organizations">
            <Button size="sm">Manage Organizations</Button>
          </Link>
        </div>
      </div>

      <ErrorFromException error={error} />

      {data && data.organizations.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6 text-sky-500" />}
          title="No Travel Agency organization found"
          description="Create an Agency (TMC) organization to unlock client itinerary triage, team member roles, and agency commission tracking."
          action={
            <Link href="/organizations">
              <Button size="sm">Create Agency Organization</Button>
            </Link>
          }
        />
      ) : (
        data && (
          <>
            {/* Agency KPI Row */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                  <span>Total Clients</span>
                  <Users className="h-4 w-4 text-sky-500" />
                </div>
                <div className="mt-2 font-headline text-2xl font-bold text-ink">
                  {data.metrics.total_clients}
                </div>
                <div className="mt-1 text-xs text-ink-secondary">
                  Across {data.organizations.length} agency workspace(s)
                </div>
              </Card>

              <Card className="p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                  <span>Active Client Trips</span>
                  <Compass className="h-4 w-4 text-teal-500" />
                </div>
                <div className="mt-2 font-headline text-2xl font-bold text-ink">
                  {data.metrics.active_trips} / {data.metrics.total_trips}
                </div>
                <div className="mt-1 text-xs text-ink-secondary">
                  {data.metrics.total_bookings} confirmed bookings managed
                </div>
              </Card>

              <Card className="p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                  <span>Disruption Queue</span>
                  <AlertTriangle className="h-4 w-4 text-rose-500" />
                </div>
                <div className="mt-2 font-headline text-2xl font-bold text-ink">
                  {data.metrics.open_disruptions}
                </div>
                <div className="mt-1 text-xs text-ink-secondary">
                  {data.metrics.pending_recovery_approvals} pending recovery plan(s)
                </div>
              </Card>

              <Card className="p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                  <span>Est. Agency Commission</span>
                  <IndianRupee className="h-4 w-4 text-indigo-500" />
                </div>
                <div className="mt-2 font-headline text-2xl font-bold text-ink">
                  {formatMoney(data.metrics.estimated_commission_minor)}
                </div>
                <div className="mt-1 text-xs text-ink-secondary">
                  Gross volume {formatMoney(data.metrics.gross_booking_volume_minor)}
                </div>
              </Card>
            </div>

            {/* Disruption Triage Queue & Managed Trips */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-7 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-headline text-lg font-bold text-ink">
                    Live Disruption Triage Queue ({data.disruption_queue.length})
                  </h2>
                  <ProvenanceBadge provenance="SIMULATED_EVENT" />
                </div>
                {data.disruption_queue.length === 0 ? (
                  <p className="text-xs text-ink-secondary">
                    No active client disruptions. Use &ldquo;Seed Client Disrupted Trip&rdquo; above to test triage.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {data.disruption_queue.map((d) => (
                      <div
                        key={d.id}
                        className="rounded-xl border border-line bg-canvas p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="space-y-1 max-w-lg">
                          <div className="flex items-center gap-2">
                            <StatusBadge status={d.severity} />
                            <StatusBadge status={d.status} />
                            <ProvenanceBadge provenance={d.source_provenance} />
                          </div>
                          <p className="text-xs font-medium text-ink">{d.description}</p>
                        </div>
                        <Link href={`/trips/${d.trip_id}/recovery`}>
                          <Button size="sm">
                            <span>Triage Recovery</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <div className="lg:col-span-5 space-y-6">
                <Card className="p-6 space-y-4">
                  <h2 className="font-headline text-base font-bold text-ink">
                    Agency Team Roster ({data.team_activity.length})
                  </h2>
                  <div className="divide-y divide-line">
                    {data.team_activity.map((m) => (
                      <div key={m.email} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-semibold text-ink">{m.member_name}</div>
                          <div className="font-mono text-[11px] text-ink-muted">{m.email}</div>
                        </div>
                        <span className="rounded-full border border-line bg-elevated px-2.5 py-0.5 font-mono text-[10px] font-semibold text-ink-secondary">
                          {m.role_code}
                        </span>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card className="p-6 space-y-4">
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-sky-500" />
                    <h2 className="font-headline text-base font-bold text-ink">Recent Team Activity</h2>
                  </div>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {data.recent_audit.map((a) => (
                      <div key={a.id} className="flex items-center justify-between text-xs border-b border-line pb-2">
                        <span className="font-mono text-ink">{a.action}</span>
                        <span className="text-ink-muted">{a.entity_type}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </div>

            {/* Client Trips Table */}
            <Card className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-lg font-bold text-ink">
                  Managed Client Bookings &amp; Trips ({data.trips.length})
                </h2>
                <Link href="/trips" className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline">
                  Create Client Trip →
                </Link>
              </div>
              {data.trips.length === 0 ? (
                <p className="text-xs text-ink-secondary">No agency client trips yet.</p>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {data.trips.map((t) => (
                    <div key={t.id} className="rounded-xl border border-line bg-canvas p-4 flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
                            {t.reference_code}
                          </span>
                          <StatusBadge status={t.status} />
                        </div>
                        <div className="font-headline text-sm font-bold text-ink mt-1">{t.title}</div>
                        <div className="text-xs text-ink-secondary">
                          {t.origin_city} → {t.destination_city} · {t.start_date}
                        </div>
                      </div>
                      <Link href={`/trips/${t.id}`}>
                        <Button variant="secondary" size="sm">Open</Button>
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </>
        )
      )}
    </div>
  );
}
