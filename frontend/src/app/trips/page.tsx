'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ArrowRight, Plus, Route, Sparkles, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ProvenanceBadge, StatusBadge } from '@/components/ui/Badge';
import { EmptyState, ErrorFromException } from '@/components/ui/EmptyErrorState';
import { TimelineSkeleton } from '@/components/ui/Skeleton';

interface TripSummary {
  id: string;
  reference_code: string;
  title: string;
  trip_mode: string;
  origin_city?: string | null;
  destination_city?: string | null;
  start_date: string;
  end_date: string;
  primary_timezone: string;
  currency: string;
  status: string;
  items_count?: number;
  open_disruptions_count?: number;
}

export default function TripsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [trips, setTrips] = useState<TripSummary[]>([]);
  const [title, setTitle] = useState('');
  const [orgId, setOrgId] = useState('');
  const [originCity, setOriginCity] = useState('Delhi');
  const [stops, setStops] = useState<string[]>(['Mumbai']);
  const [newStop, setNewStop] = useState('');
  const [destCity, setDestCity] = useState('Pune');
  const [startDate, setStartDate] = useState('2026-12-18');
  const [endDate, setEndDate] = useState('2026-12-20');
  const [travelerName, setTravelerName] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [fetching, setFetching] = useState(true);

  const loadTrips = useCallback(async () => {
    setFetching(true);
    try {
      const res = await apiRequest<{ trips: TripSummary[] }>('/trips');
      setTrips(res.trips);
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
      void loadTrips();
    }
  }, [user, loading, router, loadTrips]);

  const handleAddStop = () => {
    const trimmed = newStop.trim();
    if (!trimmed) return;
    setStops((prev) => [...prev, trimmed]);
    setNewStop('');
  };

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const selectedOrg = user?.organizations.find((o) => o.id === orgId);
    const mode = selectedOrg ? selectedOrg.org_type : 'b2c';

    try {
      const res = await apiRequest<{ trip: TripSummary }>('/trips', {
        method: 'POST',
        body: JSON.stringify({
          title,
          organization_id: orgId || null,
          trip_mode: mode,
          origin_city: originCity || null,
          destination_city: destCity || null,
          start_date: startDate,
          end_date: endDate,
          primary_timezone: selectedOrg?.default_timezone || 'Asia/Kolkata',
          currency: selectedOrg?.default_currency || 'INR',
          primary_traveler_name: travelerName || undefined,
        }),
      });

      // Optionally seed planned stopover legs so multi-city route structure appears immediately
      if (stops.length > 0) {
        let prevId: string | null = null;
        const routeCities = [originCity, ...stops, destCity].filter(Boolean);
        for (let i = 0; i < routeCities.length - 1; i++) {
          const legRes: { item: { id: string } } = await apiRequest(`/trips/${res.trip.id}/items`, {
            method: 'POST',
            body: JSON.stringify({
              item_type: i === 0 ? 'flight' : 'train',
              title: `${routeCities[i]} → ${routeCities[i + 1]} Planned Leg`,
              local_timezone: selectedOrg?.default_timezone || 'Asia/Kolkata',
              location_name: `${routeCities[i]} → ${routeCities[i + 1]}`,
              data_provenance: 'MANUAL',
              connect_from_item_id: prevId,
            }),
          });
          prevId = legRes.item.id;
        }
      }

      setTitle('');
      setTravelerName('');
      await loadTrips();
      router.push(`/trips/${res.trip.id}`);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSeedDemo = async () => {
    setSeeding(true);
    setError(null);
    try {
      const res = await apiRequest<{ trip: TripSummary }>('/trips/demo/seed', {
        method: 'POST',
        body: JSON.stringify({
          organization_id: orgId || null,
          scenario: 'delhi_mumbai_pune',
          with_disruption: true,
        }),
      });
      await loadTrips();
      router.push(`/trips/${res.trip.id}`);
    } catch (err) {
      setError(err);
    } finally {
      setSeeding(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <TimelineSkeleton />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="font-mono text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            Stage 2 · Plan &amp; Connect
          </div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-ink mt-1">
            Connected Trips &amp; Multi-Stop Planner
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Build personal or organization-managed multi-city trips and link every booking into one itinerary graph.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ProvenanceBadge provenance="SANDBOX" />
          <Button variant="secondary" size="sm" loading={seeding} onClick={handleSeedDemo}>
            <Sparkles className="h-3.5 w-3.5 text-sky-500" />
            <span>Launch Delhi → Mumbai → Pune Demo</span>
          </Button>
        </div>
      </div>

      <ErrorFromException error={error} />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Multi-Stop Trip Builder */}
        <Card className="lg:col-span-5 p-6 space-y-5 h-fit">
          <div className="flex items-center gap-2">
            <Route className="h-4 w-4 text-sky-500" />
            <h2 className="font-headline text-lg font-bold text-ink">Create Multi-Stop Trip</h2>
          </div>

          <form onSubmit={handleCreateTrip} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1.5">Trip Title</label>
              <input
                required
                minLength={2}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Delhi → Mumbai → Pune Leadership Circuit"
                className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1.5">Scope / Organization</label>
              <select
                value={orgId}
                onChange={(e) => setOrgId(e.target.value)}
                className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
              >
                <option value="">Personal Trip (B2C)</option>
                {user.organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name} ({org.org_type})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink-secondary mb-1.5">Origin City</label>
                <input
                  value={originCity}
                  onChange={(e) => setOriginCity(e.target.value)}
                  className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-secondary mb-1.5">Final Destination</label>
                <input
                  value={destCity}
                  onChange={(e) => setDestCity(e.target.value)}
                  className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
                />
              </div>
            </div>

            {/* Intermediate Stopovers */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-ink-secondary">
                Intermediate Stopovers (optional)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {stops.map((st, idx) => (
                  <span
                    key={`${st}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-elevated px-2.5 py-1 text-xs font-medium text-ink"
                  >
                    <span>{st}</span>
                    <button
                      type="button"
                      onClick={() => setStops((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Remove stop ${st}`}
                    >
                      <X className="h-3 w-3 text-ink-muted hover:text-ink" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={newStop}
                  onChange={(e) => setNewStop(e.target.value)}
                  placeholder="Add stop city (e.g. Jaipur)"
                  className="h-9 flex-1 rounded-xl border border-line-strong bg-canvas px-3 text-xs text-ink outline-none focus:border-accent"
                />
                <Button type="button" variant="secondary" size="sm" onClick={handleAddStop}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Stop</span>
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink-secondary mb-1.5">Start Date</label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-secondary mb-1.5">End Date</label>
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1.5">
                Primary Traveler Name (optional)
              </label>
              <input
                value={travelerName}
                onChange={(e) => setTravelerName(e.target.value)}
                placeholder={user.full_name}
                className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
              />
            </div>

            <Button type="submit" size="lg" loading={submitting} className="w-full">
              <span>{submitting ? 'Creating Journey...' : 'Create Connected Trip'}</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>
        </Card>

        {/* Saved Trips List */}
        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-headline text-lg font-bold text-ink">Saved Journeys ({trips.length})</h2>
          {fetching ? (
            <TimelineSkeleton />
          ) : trips.length === 0 ? (
            <EmptyState
              title="No trips yet"
              description="Create your own multi-stop journey on the left, or launch the pre-wired Delhi → Mumbai → Pune sandbox demo."
              action={
                <Button size="sm" loading={seeding} onClick={handleSeedDemo}>
                  Launch Demo Journey
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {trips.map((t) => (
                <Card key={t.id} interactive className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
                          {t.reference_code}
                        </span>
                        <StatusBadge status={t.status} />
                        <span className="rounded-full border border-line bg-elevated px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-ink-secondary">
                          {t.trip_mode}
                        </span>
                        {(t.open_disruptions_count ?? 0) > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-300">
                            <AlertTriangle className="h-3 w-3" />
                            {t.open_disruptions_count} active alert(s)
                          </span>
                        )}
                      </div>
                      <h3 className="font-headline text-base font-bold text-ink mt-1.5">{t.title}</h3>
                      <div className="text-xs text-ink-secondary mt-0.5">
                        {t.origin_city || 'Origin'} → {t.destination_city || 'Destination'} · {t.start_date} to{' '}
                        {t.end_date} · {t.items_count ?? 0} leg(s)
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link href={`/trips/${t.id}`}>
                        <Button variant="secondary" size="sm">Connected View</Button>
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
      </div>
    </div>
  );
}
