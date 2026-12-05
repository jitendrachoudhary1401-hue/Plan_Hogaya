'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, CreditCard, FileText, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiRequest, SearchOffer } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ProvenanceBadge, StatusBadge } from '@/components/ui/Badge';
import { EmptyState, ErrorFromException } from '@/components/ui/EmptyErrorState';
import { TimelineSkeleton } from '@/components/ui/Skeleton';

interface TripOption {
  id: string;
  reference_code: string;
  title: string;
}

interface LedgerResponse {
  trip_id: string;
  currency: string;
  summary: {
    total_charged_minor: number;
    pending_estimated_refunds_minor: number;
    settled_refunds_minor: number;
  };
  ledger: Array<{
    id: string;
    entry_type: string;
    direction: string;
    amount_minor: number;
    currency: string;
    notes?: string | null;
    created_at?: string | null;
  }>;
  refunds: Array<{
    id: string;
    booking_id: string;
    amount_minor: number;
    currency: string;
    status: string;
    reason: string;
  }>;
  invoices: Array<{
    id: string;
    invoice_number: string;
    subtotal_minor: number;
    tax_minor: number;
    total_minor: number;
    currency: string;
  }>;
}

export default function CheckoutAndLedgerPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [pendingOffer, setPendingOffer] = useState<SearchOffer | null>(null);
  const [trips, setTrips] = useState<TripOption[]>([]);
  const [selectedTripId, setSelectedTripId] = useState('');
  const [ledger, setLedger] = useState<LedgerResponse | null>(null);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = sessionStorage.getItem('plan_hogaya_selected_offer');
        if (raw) setPendingOffer(JSON.parse(raw));
      } catch {
        // ignore parse failure
      }
    }
  }, []);

  const loadLedger = useCallback(async (tripId: string) => {
    if (!tripId) return;
    const data = await apiRequest<LedgerResponse>(`/trips/${tripId}/ledger`);
    setLedger(data);
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
      return;
    }
    if (!user) return;
    setFetching(true);
    apiRequest<{ trips: TripOption[] }>('/trips')
      .then(async (res) => {
        setTrips(res.trips);
        if (res.trips.length > 0) {
          setSelectedTripId(res.trips[0].id);
          await loadLedger(res.trips[0].id);
        }
      })
      .catch((err) => setError(err))
      .finally(() => setFetching(false));
  }, [user, loading, router, loadLedger]);

  if (loading || !user) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <TimelineSkeleton />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="font-mono text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            Checkout &amp; Financial Ledger
          </div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-ink mt-1">
            Payments, Invoices &amp; Refund Ledger
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Inspect append-only transaction history, GST tax splits, and estimated vs settled refund states.
          </p>
        </div>
        <Link href="/search">
          <Button size="sm">Browse Search Offers</Button>
        </Link>
      </div>

      <ErrorFromException error={error} />

      {pendingOffer && (
        <Card elevated className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ProvenanceBadge provenance={pendingOffer.provenance} />
              <span className="text-xs font-semibold text-ink-muted">Last Selected Offer</span>
            </div>
            <div className="font-headline text-base font-bold text-ink">{pendingOffer.title}</div>
            <div className="text-xs text-ink-secondary">
              Total {formatMoney(pendingOffer.fare_breakdown.total_minor, pendingOffer.fare_breakdown.currency)}
            </div>
          </div>
          <Link href={`/search?category=${pendingOffer.category}`}>
            <Button size="sm">
              <span>Complete Booking in Search</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </Card>
      )}

      {fetching ? (
        <TimelineSkeleton />
      ) : trips.length === 0 ? (
        <EmptyState
          title="No trip financial ledgers yet"
          description="Book a segment via Search or create a trip to inspect itemized payment captures and refund statuses."
          action={
            <Link href="/trips">
              <Button size="sm">Go to Trips</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="text-xs font-semibold text-ink-secondary">Select Trip Ledger:</label>
            <select
              value={selectedTripId}
              onChange={(e) => {
                setSelectedTripId(e.target.value);
                void loadLedger(e.target.value);
              }}
              className="h-10 min-w-[260px] rounded-xl border border-line-strong bg-surface px-3 text-sm text-ink outline-none focus:border-accent"
            >
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.reference_code} · {t.title}
                </option>
              ))}
            </select>
          </div>

          {ledger && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Card className="p-5">
                  <div className="flex items-center justify-between text-xs text-ink-muted font-semibold">
                    <span>Total Captured Charges</span>
                    <CreditCard className="h-4 w-4 text-sky-500" />
                  </div>
                  <div className="mt-2 font-headline text-2xl font-bold text-ink">
                    {formatMoney(ledger.summary.total_charged_minor, ledger.currency)}
                  </div>
                </Card>
                <Card className="p-5">
                  <div className="flex items-center justify-between text-xs text-ink-muted font-semibold">
                    <span>Pending / Estimated Refunds</span>
                    <RefreshCw className="h-4 w-4 text-amber-500" />
                  </div>
                  <div className="mt-2 font-headline text-2xl font-bold text-amber-600 dark:text-amber-400">
                    {formatMoney(ledger.summary.pending_estimated_refunds_minor, ledger.currency)}
                  </div>
                </Card>
                <Card className="p-5">
                  <div className="flex items-center justify-between text-xs text-ink-muted font-semibold">
                    <span>Settled Refunds</span>
                    <ShieldCheck className="h-4 w-4 text-teal-500" />
                  </div>
                  <div className="mt-2 font-headline text-2xl font-bold text-teal-600 dark:text-teal-400">
                    {formatMoney(ledger.summary.settled_refunds_minor, ledger.currency)}
                  </div>
                </Card>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <Card className="lg:col-span-7 p-6 space-y-4">
                  <h2 className="font-headline text-base font-bold text-ink">
                    Append-Only Financial Ledger ({ledger.ledger.length})
                  </h2>
                  {ledger.ledger.length === 0 ? (
                    <p className="text-xs text-ink-secondary">No financial ledger entries recorded for this trip yet.</p>
                  ) : (
                    <div className="divide-y divide-line">
                      {ledger.ledger.map((e) => (
                        <div key={e.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                          <div>
                            <div className="font-semibold text-ink uppercase font-mono">
                              {e.entry_type} · {e.direction}
                            </div>
                            <div className="text-ink-secondary mt-0.5">{e.notes || 'Ledger entry'}</div>
                          </div>
                          <div className="font-mono font-bold text-ink">
                            {formatMoney(e.amount_minor, e.currency)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                <div className="lg:col-span-5 space-y-6">
                  <Card className="p-6 space-y-4">
                    <h2 className="font-headline text-base font-bold text-ink">
                      Refund Status Tracker ({ledger.refunds.length})
                    </h2>
                    {ledger.refunds.length === 0 ? (
                      <p className="text-xs text-ink-secondary">No cancellation or recovery refunds initiated.</p>
                    ) : (
                      <div className="space-y-3">
                        {ledger.refunds.map((r) => (
                          <div key={r.id} className="rounded-xl border border-line bg-canvas p-3 text-xs space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-bold text-ink">
                                {formatMoney(r.amount_minor, r.currency)}
                              </span>
                              <StatusBadge status={r.status} />
                            </div>
                            <p className="text-ink-secondary">{r.reason}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>

                  <Card className="p-6 space-y-4">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-sky-500" />
                      <h2 className="font-headline text-base font-bold text-ink">
                        Tax Invoices ({ledger.invoices.length})
                      </h2>
                    </div>
                    {ledger.invoices.length === 0 ? (
                      <p className="text-xs text-ink-secondary">No invoices generated yet.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {ledger.invoices.map((inv) => (
                          <div key={inv.id} className="flex items-center justify-between rounded-xl border border-line bg-canvas p-3 text-xs">
                            <div>
                              <div className="font-mono font-bold text-sky-600 dark:text-sky-400">
                                {inv.invoice_number}
                              </div>
                              <div className="text-ink-secondary">
                                Subtotal {formatMoney(inv.subtotal_minor, inv.currency)} + Tax{' '}
                                {formatMoney(inv.tax_minor, inv.currency)}
                              </div>
                            </div>
                            <div className="font-mono font-bold text-ink">
                              {formatMoney(inv.total_minor, inv.currency)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
