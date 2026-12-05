'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  Building2,
  Bus,
  Car,
  CheckCircle2,
  Compass,
  Filter,
  Plane,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Train,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiRequest, SearchOffer } from '@/lib/api';
import { formatDuration, formatLocalDate, formatLocalTime, formatMoney } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ProvenanceBadge, StatusBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { AlertBanner, EmptyState, ErrorFromException } from '@/components/ui/EmptyErrorState';
import { TimelineSkeleton } from '@/components/ui/Skeleton';

const MODES = [
  { id: 'flight', label: 'Flights', Icon: Plane },
  { id: 'train', label: 'Trains', Icon: Train },
  { id: 'bus', label: 'Buses', Icon: Bus },
  { id: 'hotel', label: 'Hotels', Icon: Building2 },
  { id: 'cab', label: 'Cabs', Icon: Car },
  { id: 'activity', label: 'Activities', Icon: Compass },
] as const;

interface TripListRow {
  id: string;
  reference_code: string;
  title: string;
  origin_city?: string | null;
  destination_city?: string | null;
}

function SearchWorkbench() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();

  const [category, setCategory] = useState<(typeof MODES)[number]['id']>(
    (searchParams.get('category') as (typeof MODES)[number]['id']) || 'flight'
  );
  const [origin, setOrigin] = useState(searchParams.get('origin') || 'Delhi');
  const [destination, setDestination] = useState(searchParams.get('destination') || 'Mumbai');
  const [travelDate, setTravelDate] = useState(searchParams.get('date') || '2026-12-18');
  const [guests, setGuests] = useState(Number(searchParams.get('guests') || 1));
  const [refundableOnly, setRefundableOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'recommended' | 'price_asc' | 'duration_asc' | 'reliability_desc'>('recommended');

  const [offers, setOffers] = useState<SearchOffer[]>([]);
  const [provenanceNotice, setProvenanceNotice] = useState('');
  const [loadingOffers, setLoadingOffers] = useState(true);
  const [error, setError] = useState<unknown>(null);

  // Booking / Checkout modal state
  const [selectedOffer, setSelectedOffer] = useState<SearchOffer | null>(null);
  const [trips, setTrips] = useState<TripListRow[]>([]);
  const [targetTripId, setTargetTripId] = useState(searchParams.get('tripId') || '');
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingError, setBookingError] = useState<unknown>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<{
    tripId: string;
    providerRef: string;
    title: string;
  } | null>(null);

  const runSearch = useCallback(async () => {
    setLoadingOffers(true);
    setError(null);
    try {
      const res = await apiRequest<{
        offers: SearchOffer[];
        provenance_notice: string;
      }>(`/search/${category}`, {
        method: 'POST',
        body: JSON.stringify({
          origin,
          destination,
          travel_date: travelDate,
          guests,
          refundable_only: refundableOnly,
          sort_by: sortBy,
        }),
      });
      setOffers(res.offers);
      setProvenanceNotice(res.provenance_notice);
    } catch (err) {
      setError(err);
    } finally {
      setLoadingOffers(false);
    }
  }, [category, origin, destination, travelDate, guests, refundableOnly, sortBy]);

  useEffect(() => {
    void runSearch();
  }, [runSearch]);

  useEffect(() => {
    if (!user) return;
    apiRequest<{ trips: TripListRow[] }>('/trips')
      .then((res) => {
        setTrips(res.trips);
        if (!targetTripId && res.trips.length > 0) {
          setTargetTripId(res.trips[0].id);
        }
      })
      .catch(() => {});
  }, [user, targetTripId]);

  const handleOpenBooking = (offer: SearchOffer) => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('plan_hogaya_selected_offer', JSON.stringify(offer));
    }
    setConfirmedBooking(null);
    setBookingError(null);
    setSelectedOffer(offer);
  };

  const handleConfirmBooking = async () => {
    if (!selectedOffer) return;
    if (!user) {
      router.push('/login');
      return;
    }
    setBookingBusy(true);
    setBookingError(null);
    try {
      let tripIdToUse = targetTripId;
      if (!tripIdToUse) {
        const created = await apiRequest<{ trip: TripListRow }>('/trips', {
          method: 'POST',
          body: JSON.stringify({
            title: `${origin} → ${destination} Connected Journey`,
            trip_mode: 'b2c',
            origin_city: origin,
            destination_city: destination,
            start_date: travelDate,
            end_date: travelDate,
            primary_timezone: 'Asia/Kolkata',
            currency: 'INR',
          }),
        });
        tripIdToUse = created.trip.id;
      }

      const booked = await apiRequest<{
        booking: { provider_reference: string };
      }>(`/trips/${tripIdToUse}/bookings`, {
        method: 'POST',
        body: JSON.stringify({
          booking_kind: selectedOffer.category,
          provider_code: selectedOffer.provider_code,
          title: selectedOffer.title,
          total_amount_minor: selectedOffer.fare_breakdown.total_minor,
          currency: selectedOffer.fare_breakdown.currency,
          provenance: selectedOffer.provenance,
          departure_utc: selectedOffer.departure_utc,
          arrival_utc: selectedOffer.arrival_utc,
          local_timezone: selectedOffer.local_timezone,
          origin_name: selectedOffer.origin_name,
          origin_code: selectedOffer.origin_code,
          destination_name: selectedOffer.destination_name,
          destination_code: selectedOffer.destination_code,
          cancellation_policy_snapshot: selectedOffer.cancellation_policy,
          details: selectedOffer.details,
          idempotency_key: `chk_${selectedOffer.offer_id}_${Date.now()}`,
          auto_capture_payment: true,
        }),
      });

      setConfirmedBooking({
        tripId: tripIdToUse,
        providerRef: booked.booking.provider_reference,
        title: selectedOffer.title,
      });
    } catch (err) {
      setBookingError(err);
    } finally {
      setBookingBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="font-mono text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            Stage 1 &amp; 3 · Discover &amp; Book
          </div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-ink mt-1">
            Unified Travel Search &amp; Booking
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Compare flights, trains, buses, hotels, cabs, and meetings—and attach confirmed bookings directly to your
            master journey.
          </p>
        </div>
        <ProvenanceBadge provenance="SANDBOX" />
      </div>

      {provenanceNotice && (
        <AlertBanner
          type="info"
          title="Sandbox Provider Inventory Notice"
          message={provenanceNotice}
        />
      )}

      {/* Search Form Bar */}
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-1.5 border-b border-line pb-3">
          {MODES.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setCategory(id)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                category === id
                  ? 'bg-sky-600 dark:bg-sky-500 text-white dark:text-slate-950'
                  : 'text-ink-secondary hover:bg-elevated hover:text-ink'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runSearch();
          }}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12"
        >
          <div className="lg:col-span-3">
            <label className="block text-[11px] font-semibold uppercase text-ink-muted mb-1">Origin</label>
            <input
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
            />
          </div>
          <div className="lg:col-span-3">
            <label className="block text-[11px] font-semibold uppercase text-ink-muted mb-1">Destination</label>
            <input
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold uppercase text-ink-muted mb-1">Date</label>
            <input
              type="date"
              value={travelDate}
              onChange={(e) => setTravelDate(e.target.value)}
              className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold uppercase text-ink-muted mb-1">Travelers</label>
            <select
              value={guests}
              onChange={(e) => setGuests(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'Traveler' : 'Travelers'}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2 flex items-end">
            <Button type="submit" loading={loadingOffers} className="w-full">
              <Search className="h-4 w-4" />
              <span>Search</span>
            </Button>
          </div>
        </form>
      </Card>

      <ErrorFromException error={error} />

      {/* Filters + Results */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-3 p-5 space-y-5 h-fit">
          <div className="flex items-center gap-2 font-headline text-sm font-bold text-ink">
            <SlidersHorizontal className="h-4 w-4 text-sky-500" />
            <span>Filter &amp; Sort</span>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-ink-secondary">Sort Results By</label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-xs font-semibold text-ink outline-none focus:border-accent"
            >
              <option value="recommended">Recommended (Reliability + Price)</option>
              <option value="price_asc">Lowest Total Price</option>
              <option value="duration_asc">Shortest Duration</option>
              <option value="reliability_desc">Highest On-Time Reliability</option>
            </select>
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-line bg-canvas p-3 text-xs font-semibold text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={refundableOnly}
              onChange={(e) => setRefundableOnly(e.target.checked)}
              className="h-4 w-4 rounded border-line-strong accent-sky-600"
            />
            <span>Refundable / Flexible only</span>
          </label>

          <div className="rounded-xl border border-line bg-elevated p-3 text-[11px] text-ink-secondary space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-ink">
              <Filter className="h-3.5 w-3.5 text-teal-500" />
              <span>Transparent Pricing</span>
            </div>
            <p>All quotes display itemized base fare, taxes, and sandbox service fees before checkout.</p>
          </div>
        </Card>

        <div className="lg:col-span-9 space-y-4">
          {loadingOffers ? (
            <TimelineSkeleton />
          ) : offers.length === 0 ? (
            <EmptyState
              title="No matching sandbox offers"
              description="Try disabling the refundable-only filter or choosing another category or route."
              action={
                <Button variant="secondary" size="sm" onClick={() => setRefundableOnly(false)}>
                  Reset Filters
                </Button>
              }
            />
          ) : (
            offers.map((offer) => (
              <Card key={offer.offer_id} interactive className="p-5">
                <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <ProvenanceBadge provenance={offer.provenance} />
                      <StatusBadge status={offer.refundable ? 'CONFIRMED' : 'WATCH'} />
                      <span className="font-mono text-[11px] text-ink-muted">
                        Reliability {offer.reliability_score}% · {offer.provider_name}
                      </span>
                    </div>

                    <h3 className="font-headline text-lg font-bold text-ink">{offer.title}</h3>
                    <p className="text-xs text-ink-secondary">{offer.subtitle}</p>

                    <div className="flex flex-wrap items-center gap-4 pt-1 font-mono text-xs text-ink">
                      <span>
                        {offer.origin_code} {formatLocalTime(offer.departure_utc, offer.local_timezone)}
                      </span>
                      <span className="text-ink-muted">→ {formatDuration(offer.duration_minutes)} →</span>
                      <span>
                        {offer.destination_code} {formatLocalTime(offer.arrival_utc, offer.local_timezone)}
                      </span>
                      <span className="text-[11px] text-ink-muted">
                        ({formatLocalDate(offer.departure_utc, offer.local_timezone)} · {offer.local_timezone})
                      </span>
                    </div>

                    <p className="text-xs text-ink-secondary pt-1">{offer.cancellation_policy.summary}</p>
                  </div>

                  <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-3 border-t lg:border-t-0 lg:border-l border-line pt-4 lg:pt-0 lg:pl-6 shrink-0">
                    <div className="text-left lg:text-right">
                      <div className="font-headline text-2xl font-bold text-ink">
                        {formatMoney(offer.fare_breakdown.total_minor, offer.fare_breakdown.currency)}
                      </div>
                      <div className="font-mono text-[11px] text-ink-muted">
                        Base {formatMoney(offer.fare_breakdown.base_minor)} + Tax{' '}
                        {formatMoney(offer.fare_breakdown.taxes_minor)}
                      </div>
                    </div>
                    <Button size="sm" onClick={() => handleOpenBooking(offer)}>
                      <span>Select &amp; Book</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>

      {/* Checkout / Attach to Trip Modal */}
      <Modal
        open={Boolean(selectedOffer)}
        onClose={() => setSelectedOffer(null)}
        title={confirmedBooking ? 'Sandbox Booking Confirmed' : 'Review Fare & Attach to Journey'}
        subtitle={selectedOffer?.provider_name}
      >
        {selectedOffer && (
          <div className="space-y-5">
            {confirmedBooking ? (
              <div className="space-y-4">
                <AlertBanner
                  type="success"
                  title={`Confirmed · Provider Ref ${confirmedBooking.providerRef}`}
                  message={`${confirmedBooking.title} has been booked via sandbox provider, payment captured to your trip ledger, and added as a new itinerary revision.`}
                />
                <div className="flex flex-wrap gap-3">
                  <Link href={`/trips/${confirmedBooking.tripId}`}>
                    <Button>
                      <span>Open Connected Journey</span>
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Button variant="secondary" onClick={() => setSelectedOffer(null)}>
                    Continue Searching
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-line bg-canvas p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-headline text-base font-bold text-ink">{selectedOffer.title}</span>
                    <ProvenanceBadge provenance={selectedOffer.provenance} />
                  </div>
                  <p className="text-xs text-ink-secondary">{selectedOffer.cancellation_policy.summary}</p>
                </div>

                {/* Transparent Price Breakdown */}
                <div className="rounded-xl border border-line bg-elevated p-4 space-y-2 text-xs">
                  <div className="font-bold uppercase tracking-wider text-ink-muted">Price Breakdown</div>
                  <div className="flex justify-between text-ink-secondary">
                    <span>Base Fare</span>
                    <span className="font-mono">{formatMoney(selectedOffer.fare_breakdown.base_minor)}</span>
                  </div>
                  <div className="flex justify-between text-ink-secondary">
                    <span>Taxes &amp; Carrier Fees</span>
                    <span className="font-mono">{formatMoney(selectedOffer.fare_breakdown.taxes_minor)}</span>
                  </div>
                  <div className="flex justify-between text-ink-secondary">
                    <span>Platform Fee</span>
                    <span className="font-mono">{formatMoney(selectedOffer.fare_breakdown.service_fee_minor)}</span>
                  </div>
                  <div className="flex justify-between border-t border-line pt-2 font-headline text-sm font-bold text-ink">
                    <span>Total Payable (Sandbox Capture)</span>
                    <span>{formatMoney(selectedOffer.fare_breakdown.total_minor)}</span>
                  </div>
                </div>

                {user ? (
                  <div>
                    <label className="block text-xs font-semibold text-ink-secondary mb-1.5">
                      Attach to Master Trip
                    </label>
                    <select
                      value={targetTripId}
                      onChange={(e) => setTargetTripId(e.target.value)}
                      className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
                    >
                      <option value="">+ Create New Trip for {origin} → {destination}</option>
                      {trips.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.reference_code} · {t.title}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <AlertBanner
                    type="info"
                    message="Sign in to confirm this sandbox booking and attach it to your master itinerary."
                  />
                )}

                <ErrorFromException error={bookingError} />

                <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
                  <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
                    <ShieldCheck className="h-4 w-4 text-teal-500" />
                    <span>Idempotent checkout · Sandbox only</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="secondary" onClick={() => setSelectedOffer(null)}>
                      Cancel
                    </Button>
                    <Button loading={bookingBusy} onClick={handleConfirmBooking}>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{user ? 'Confirm & Add to Trip' : 'Sign In to Book'}</span>
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-10">
          <TimelineSkeleton />
        </div>
      }
    >
      <SearchWorkbench />
    </Suspense>
  );
}
