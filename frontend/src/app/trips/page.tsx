'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';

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
  organization_id?: string | null;
}

export default function TripsPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [trips, setTrips] = useState<TripSummary[]>([]);
  const [title, setTitle] = useState('');
  const [orgId, setOrgId] = useState('');
  const [originCity, setOriginCity] = useState('Mumbai');
  const [destCity, setDestCity] = useState('Pune');
  const [startDate, setStartDate] = useState('2026-12-10');
  const [endDate, setEndDate] = useState('2026-12-12');
  const [travelerName, setTravelerName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadTrips = useCallback(async () => {
    const res = await apiRequest<{ trips: TripSummary[] }>('/trips');
    setTrips(res.trips);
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
      setTitle('');
      setTravelerName('');
      await loadTrips();
      router.push(`/trips/${res.trip.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create trip');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !user) return <div className="p-8 text-sm text-slate-500">Loading trips...</div>;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-8">
      <div>
        <h1 className="font-headline text-2xl font-bold text-slate-900">Your Trips</h1>
        <p className="text-sm text-slate-600 mt-1">
          Create a personal B2C trip or an organization-managed B2B trip.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="font-headline text-lg font-bold">Create New Trip</h2>
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}
          <form onSubmit={handleCreateTrip} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Trip Title</label>
              <input
                required
                minLength={2}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Delhi to Mumbai & Pune Summit"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Scope / Organization</label>
              <select
                value={orgId}
                onChange={(e) => setOrgId(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">Origin City</label>
                <input
                  value={originCity}
                  onChange={(e) => setOriginCity(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Destination City</label>
                <input
                  value={destCity}
                  onChange={(e) => setDestCity(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Primary Traveler Name (optional)
              </label>
              <input
                value={travelerName}
                onChange={(e) => setTravelerName(e.target.value)}
                placeholder={user.full_name}
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-sky-700 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60"
            >
              {submitting ? 'Creating Trip...' : 'Create Trip'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-3">
          <h2 className="font-headline text-lg font-bold">Saved Trips ({trips.length})</h2>
          {trips.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No trips yet. Create your first trip using the form.
            </div>
          ) : (
            trips.map((t) => (
              <Link
                key={t.id}
                href={`/trips/${t.id}`}
                className="block rounded-xl border border-slate-200 bg-white p-5 hover:border-sky-500 transition"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-sky-700">{t.reference_code}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-600">
                        {t.trip_mode}
                      </span>
                    </div>
                    <h3 className="font-headline text-base font-bold text-slate-900 mt-1">{t.title}</h3>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {t.origin_city || 'Origin'} → {t.destination_city || 'Destination'} • {t.start_date} to{' '}
                      {t.end_date} ({t.primary_timezone})
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-sky-700">View →</span>
                </div>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
