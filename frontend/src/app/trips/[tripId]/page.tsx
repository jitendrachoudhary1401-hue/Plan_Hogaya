'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';

interface TripDetail {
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
  travelers: Array<{ id: string; full_name: string; email?: string | null }>;
}

export default function TripDetailPage() {
  const params = useParams<{ tripId: string }>();
  const tripId = params.tripId;
  const { user, loading } = useAuth();
  const router = useRouter();

  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
      return;
    }
    if (user && tripId) {
      apiRequest<{ trip: TripDetail }>(`/trips/${tripId}`)
        .then((res) => setTrip(res.trip))
        .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load trip'));
    }
  }, [user, loading, tripId, router]);

  if (loading || !user) return <div className="p-8 text-sm text-slate-500">Loading trip...</div>;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
      <Link href="/trips" className="text-xs font-semibold text-sky-700 hover:underline">
        ← Back to Trips
      </Link>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm font-semibold text-red-700">
          {error}
        </div>
      ) : !trip ? (
        <div className="p-8 text-sm text-slate-500">Fetching trip details...</div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-sky-700">{trip.reference_code}</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
                  {trip.trip_mode} • {trip.status}
                </span>
              </div>
              <h1 className="font-headline text-2xl font-bold text-slate-900 mt-1">{trip.title}</h1>
            </div>
            <div className="text-right font-mono text-xs text-slate-600">
              <div>
                {trip.start_date} → {trip.end_date}
              </div>
              <div>
                {trip.primary_timezone} • {trip.currency}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
            <div className="rounded-lg bg-slate-50 p-4">
              <div className="text-xs font-semibold uppercase text-slate-500">Corridor</div>
              <div className="mt-1 font-semibold text-slate-900">
                {trip.origin_city || 'Unspecified'} → {trip.destination_city || 'Unspecified'}
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <div className="text-xs font-semibold uppercase text-slate-500">Travelers</div>
              <div className="mt-1 space-y-0.5">
                {trip.travelers.map((tr) => (
                  <div key={tr.id} className="font-semibold text-slate-900">
                    {tr.full_name}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-5 text-xs text-slate-600">
            <strong>Phase 1 Milestone Complete:</strong> Base trip creation, tenant isolation, and retrieval are
            active. Connected itinerary items, dependency edges, bookings, and disruption recovery will be added in
            Phase 2+.
          </div>
        </div>
      )}
    </div>
  );
}
