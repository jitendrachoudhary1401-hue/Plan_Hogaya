'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  GitBranch,
  History,
  Link2,
  Plus,
  Receipt,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiRequest, BookingDTO, ItineraryItemDTO, TripGraphDTO } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { AlertBanner, EmptyState, ErrorFromException } from '@/components/ui/EmptyErrorState';
import { TimelineSkeleton } from '@/components/ui/Skeleton';
import { JourneyTimeline } from '@/components/itinerary/JourneyTimeline';
import { RouteMapVisualizer } from '@/components/itinerary/RouteMapVisualizer';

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

interface RevisionDTO {
  id: string;
  revision_number: number;
  trigger_type: string;
  summary: string;
  created_at?: string | null;
  items: Array<{ id: string; change_type: string; snapshot: Record<string, unknown> }>;
}

export default function TripDetailPage() {
  const params = useParams<{ tripId: string }>();
  const tripId = params.tripId;
  const { user, loading } = useAuth();
  const router = useRouter();

  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [graph, setGraph] = useState<TripGraphDTO | null>(null);
  const [bookings, setBookings] = useState<BookingDTO[]>([]);
  const [revisions, setRevisions] = useState<RevisionDTO[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'timeline' | 'revisions'>('timeline');
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Add Item Modal
  const [addOpen, setAddOpen] = useState(false);
  const [itemType, setItemType] = useState<'flight' | 'train' | 'cab' | 'hotel' | 'bus' | 'activity' | 'custom'>('cab');
  const [itemTitle, setItemTitle] = useState('');
  const [itemStart, setItemStart] = useState('2026-12-18T17:15');
  const [itemEnd, setItemEnd] = useState('2026-12-18T18:00');
  const [itemLoc, setItemLoc] = useState('Mumbai');
  const [itemTz, setItemTz] = useState('Asia/Kolkata');
  const [connectFrom, setConnectFrom] = useState('');

  // Link Dependency Modal
  const [linkOpen, setLinkOpen] = useState(false);
  const [predId, setPredId] = useState('');
  const [succId, setSuccId] = useState('');
  const [depType, setDepType] = useState<'connection' | 'transfer' | 'check_in' | 'schedule'>('connection');
  const [reqBuffer, setReqBuffer] = useState(30);
  const [estTransit, setEstTransit] = useState(15);

  // Simulate Disruption Modal
  const [disruptOpen, setDisruptOpen] = useState(false);
  const [disruptItem, setDisruptItem] = useState<ItineraryItemDTO | null>(null);
  const [disruptType, setDisruptType] = useState<'delay' | 'cancellation' | 'weather'>('delay');
  const [delayMinutes, setDelayMinutes] = useState(135);
  const [disruptDesc, setDisruptDesc] = useState(
    'Inbound aircraft rotation delay (+135m). Downstream airport cab and hotel check-in impacted.'
  );
  const [submittingModal, setSubmittingModal] = useState(false);
  const [modalError, setModalError] = useState<unknown>(null);

  const loadAll = useCallback(async () => {
    setFetching(true);
    setError(null);
    try {
      const [tRes, gRes, bRes, rRes] = await Promise.all([
        apiRequest<{ trip: TripDetail }>(`/trips/${tripId}`),
        apiRequest<TripGraphDTO>(`/trips/${tripId}/graph`),
        apiRequest<{ bookings: BookingDTO[] }>(`/trips/${tripId}/bookings`),
        apiRequest<{ revisions: RevisionDTO[] }>(`/trips/${tripId}/revisions`),
      ]);
      setTrip(tRes.trip);
      setGraph(gRes);
      setBookings(bRes.bookings);
      setRevisions(rRes.revisions);
      if (gRes.items.length > 0) {
        setSelectedItemId((cur) => cur || gRes.items[0].id);
      }
    } catch (err) {
      setError(err);
    } finally {
      setFetching(false);
    }
  }, [tripId]);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
      return;
    }
    if (user && tripId) {
      void loadAll();
    }
  }, [user, loading, tripId, router, loadAll]);

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingModal(true);
    setModalError(null);
    try {
      await apiRequest(`/trips/${tripId}/items`, {
        method: 'POST',
        body: JSON.stringify({
          item_type: itemType,
          title: itemTitle,
          scheduled_start_utc: itemStart ? new Date(itemStart).toISOString() : null,
          scheduled_end_utc: itemEnd ? new Date(itemEnd).toISOString() : null,
          local_timezone: itemTz || null,
          location_name: itemLoc,
          data_provenance: 'MANUAL',
          connect_from_item_id: connectFrom || null,
        }),
      });
      setAddOpen(false);
      setItemTitle('');
      setNotice('Itinerary leg added and new revision snapshot recorded.');
      await loadAll();
    } catch (err) {
      setModalError(err);
    } finally {
      setSubmittingModal(false);
    }
  };

  const handleLinkDependency = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingModal(true);
    setModalError(null);
    try {
      await apiRequest(`/trips/${tripId}/dependencies`, {
        method: 'POST',
        body: JSON.stringify({
          predecessor_item_id: predId,
          successor_item_id: succId,
          dependency_type: depType,
          required_buffer_minutes: reqBuffer,
          estimated_transit_minutes: estTransit,
        }),
      });
      setLinkOpen(false);
      setNotice('Dependency edge linked and buffer health evaluated.');
      await loadAll();
    } catch (err) {
      setModalError(err);
    } finally {
      setSubmittingModal(false);
    }
  };

  const handleSimulateDisruption = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingModal(true);
    setModalError(null);
    try {
      const res = await apiRequest<{ disruption: { id: string } }>(`/trips/${tripId}/disruptions`, {
        method: 'POST',
        body: JSON.stringify({
          affected_item_id: disruptItem?.id || graph?.items[0]?.id,
          disruption_type: disruptType,
          severity: 'high',
          delay_minutes: disruptType === 'cancellation' ? 240 : delayMinutes,
          source_provenance: 'SIMULATED_EVENT',
          description: disruptDesc,
        }),
      });
      await apiRequest(`/disruptions/${res.disruption.id}/plans`, { method: 'POST' });
      setDisruptOpen(false);
      router.push(`/trips/${tripId}/recovery`);
    } catch (err) {
      setModalError(err);
    } finally {
      setSubmittingModal(false);
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    setError(null);
    try {
      const res = await apiRequest<{ refund_status: string; estimated_refund_minor: number }>(
        `/bookings/${bookingId}/cancel`,
        { method: 'POST' }
      );
      setNotice(
        `Booking cancelled via sandbox provider. Refund status: ${res.refund_status} (${formatMoney(
          res.estimated_refund_minor
        )}).`
      );
      await loadAll();
    } catch (err) {
      setError(err);
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    setError(null);
    try {
      await apiRequest(`/trips/${tripId}/items/${itemId}`, { method: 'DELETE' });
      setNotice('Manual itinerary leg removed.');
      await loadAll();
    } catch (err) {
      setError(err);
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
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/trips" className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to All Journeys</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/search?tripId=${tripId}`}>
            <Button variant="secondary" size="sm">
              <Search className="h-3.5 w-3.5" />
              <span>Book &amp; Attach Segment</span>
            </Button>
          </Link>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setModalError(null);
              setAddOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Manual Leg</span>
          </Button>
          {(graph?.items.length ?? 0) >= 2 && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setModalError(null);
                setPredId(graph!.items[0].id);
                setSuccId(graph!.items[1].id);
                setLinkOpen(true);
              }}
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>Link Dependency</span>
            </Button>
          )}
          <Link href={`/trips/${tripId}/recovery`}>
            <Button variant={graph?.journey_health === 'DISRUPTED' ? 'danger' : 'primary'} size="sm">
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Recovery Command Center</span>
            </Button>
          </Link>
        </div>
      </div>

      <ErrorFromException error={error} />
      {notice && <AlertBanner type="success" message={notice} />}

      {trip && graph && (
        <>
          {/* Master Journey Header Card */}
          <Card elevated className="p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
                    {trip.reference_code}
                  </span>
                  <StatusBadge status={trip.status} />
                  <StatusBadge status={graph.journey_health} />
                  <span className="rounded-full border border-line bg-elevated px-2.5 py-0.5 font-mono text-[10px] uppercase text-ink-secondary">
                    {trip.trip_mode} · {graph.revisions_count} Revision(s)
                  </span>
                </div>
                <h1 className="font-headline text-2xl sm:text-3xl font-bold text-ink">{trip.title}</h1>
                <div className="text-xs sm:text-sm text-ink-secondary">
                  {trip.origin_city || 'Origin'} → {trip.destination_city || 'Destination'} · {trip.start_date} to{' '}
                  {trip.end_date} · {trip.primary_timezone} ({trip.currency}) · Travelers:{' '}
                  {trip.travelers.map((t) => t.full_name).join(', ')}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Link href="/checkout">
                  <Button variant="ghost" size="sm">
                    <Receipt className="h-3.5 w-3.5" />
                    <span>Trip Ledger</span>
                  </Button>
                </Link>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setDisruptItem(graph.items[0] || null);
                    setModalError(null);
                    setDisruptOpen(true);
                  }}
                >
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                  <span>Simulate Disruption</span>
                </Button>
              </div>
            </div>

            {graph.warnings.length > 0 && (
              <AlertBanner
                type="info"
                title="Schedule & Buffer Warnings Detected"
                message={graph.warnings.join(' · ')}
              />
            )}
          </Card>

          {/* Tab Switcher */}
          <div className="flex items-center gap-2 border-b border-line pb-3">
            <button
              type="button"
              onClick={() => setActiveTab('timeline')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === 'timeline'
                  ? 'bg-sky-600 dark:bg-sky-500 text-white dark:text-slate-950'
                  : 'text-ink-secondary hover:bg-elevated hover:text-ink'
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              <span>Connected Journey ({graph.items.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('revisions')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === 'revisions'
                  ? 'bg-sky-600 dark:bg-sky-500 text-white dark:text-slate-950'
                  : 'text-ink-secondary hover:bg-elevated hover:text-ink'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>Revision History ({revisions.length})</span>
            </button>
          </div>

          {activeTab === 'timeline' ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-8">
                {graph.items.length === 0 ? (
                  <EmptyState
                    title="Your itinerary canvas is ready"
                    description="Book a flight, train, hotel, or cab from Search, or add a manual trip leg to build your dependency-aware journey."
                    action={
                      <div className="flex flex-wrap gap-2 justify-center">
                        <Link href={`/search?tripId=${tripId}`}>
                          <Button size="sm">Book First Segment</Button>
                        </Link>
                        <Button variant="secondary" size="sm" onClick={() => setAddOpen(true)}>
                          Add Manual Leg
                        </Button>
                      </div>
                    }
                  />
                ) : (
                  <JourneyTimeline
                    items={graph.items}
                    edges={graph.edges}
                    bookings={bookings}
                    selectedItemId={selectedItemId}
                    onSelectItem={setSelectedItemId}
                    onSimulateDisruption={(it) => {
                      setDisruptItem(it);
                      setModalError(null);
                      setDisruptOpen(true);
                    }}
                    onCancelBooking={handleCancelBooking}
                    onDeleteItem={handleDeleteItem}
                  />
                )}
              </div>

              <div className="lg:col-span-4 space-y-4">
                <RouteMapVisualizer
                  items={graph.items}
                  edges={graph.edges}
                  selectedItemId={selectedItemId}
                  onSelectItem={setSelectedItemId}
                />

                {graph.missing_data_flags.length > 0 && (
                  <Card className="p-4 space-y-2">
                    <div className="font-headline text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      Needs Verification ({graph.missing_data_flags.length})
                    </div>
                    {graph.missing_data_flags.map((flag) => (
                      <div key={flag.item_id} className="text-xs text-ink-secondary">
                        <strong>{flag.title}</strong> is missing: {flag.missing_fields.join(', ')}
                      </div>
                    ))}
                  </Card>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {revisions.map((rev) => (
                <Card key={rev.id} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
                        REVISION #{rev.revision_number}
                      </span>
                      <StatusBadge status={rev.trigger_type} />
                    </div>
                    <span className="font-mono text-[11px] text-ink-muted">{rev.created_at}</span>
                  </div>
                  <p className="text-sm font-semibold text-ink">{rev.summary}</p>
                  {rev.items.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {rev.items.map((ri) => (
                        <span
                          key={ri.id}
                          className="rounded-lg border border-line bg-canvas px-2.5 py-1 text-[11px] text-ink-secondary"
                        >
                          <strong className="uppercase font-mono text-ink">{ri.change_type}:</strong>{' '}
                          {String(ri.snapshot.title || 'Leg')}
                        </span>
                      ))}
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {/* Add Manual Leg Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Itinerary Leg"
        subtitle="Creates a connected leg with UTC timestamps & local timezone."
      >
        <form onSubmit={handleAddItem} className="space-y-4">
          <ErrorFromException error={modalError} />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Leg Type</label>
              <select
                value={itemType}
                onChange={(e) => setItemType(e.target.value as typeof itemType)}
                className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink"
              >
                <option value="flight">Flight</option>
                <option value="train">Train</option>
                <option value="cab">Cab</option>
                <option value="hotel">Hotel</option>
                <option value="bus">Bus</option>
                <option value="activity">Meeting / Activity</option>
                <option value="custom">Custom Stop</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Local Timezone</label>
              <input
                value={itemTz}
                onChange={(e) => setItemTz(e.target.value)}
                className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1">Title</label>
            <input
              required
              value={itemTitle}
              onChange={(e) => setItemTitle(e.target.value)}
              placeholder="Client Strategy Meeting at BKC"
              className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1">Location</label>
            <input
              value={itemLoc}
              onChange={(e) => setItemLoc(e.target.value)}
              className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Start (Local Input)</label>
              <input
                type="datetime-local"
                value={itemStart}
                onChange={(e) => setItemStart(e.target.value)}
                className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-xs text-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">End (Local Input)</label>
              <input
                type="datetime-local"
                value={itemEnd}
                onChange={(e) => setItemEnd(e.target.value)}
                className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-xs text-ink"
              />
            </div>
          </div>

          {(graph?.items.length ?? 0) > 0 && (
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">
                Connect From Predecessor Leg (optional)
              </label>
              <select
                value={connectFrom}
                onChange={(e) => setConnectFrom(e.target.value)}
                className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink"
              >
                <option value="">None (standalone leg)</option>
                {graph?.items.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submittingModal}>
              Add Leg
            </Button>
          </div>
        </form>
      </Modal>

      {/* Link Dependency Modal */}
      <Modal
        open={linkOpen}
        onClose={() => setLinkOpen(false)}
        title="Link Dependency Between Legs"
        subtitle="Enforces acyclic graph rules and computes buffer margins."
      >
        <form onSubmit={handleLinkDependency} className="space-y-4">
          <ErrorFromException error={modalError} />
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1">Predecessor Leg</label>
            <select
              value={predId}
              onChange={(e) => setPredId(e.target.value)}
              className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink"
            >
              {graph?.items.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1">Successor Leg</label>
            <select
              value={succId}
              onChange={(e) => setSuccId(e.target.value)}
              className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink"
            >
              {graph?.items.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.title}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Type</label>
              <select
                value={depType}
                onChange={(e) => setDepType(e.target.value as typeof depType)}
                className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-2 text-xs text-ink"
              >
                <option value="connection">Connection</option>
                <option value="transfer">Transfer</option>
                <option value="check_in">Check-in</option>
                <option value="schedule">Schedule</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Min Buffer (m)</label>
              <input
                type="number"
                min={0}
                value={reqBuffer}
                onChange={(e) => setReqBuffer(Number(e.target.value))}
                className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Transit (m)</label>
              <input
                type="number"
                min={0}
                value={estTransit}
                onChange={(e) => setEstTransit(Number(e.target.value))}
                className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setLinkOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submittingModal}>
              Link Edge
            </Button>
          </div>
        </form>
      </Modal>

      {/* Simulate Disruption Modal */}
      <Modal
        open={disruptOpen}
        onClose={() => setDisruptOpen(false)}
        title="Simulate Travel Disruption"
        subtitle="Generates cascading impact assessment & ranked recovery proposals (tagged SIMULATED_EVENT)."
      >
        <form onSubmit={handleSimulateDisruption} className="space-y-4">
          <ErrorFromException error={modalError} />
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1">Affected Leg</label>
            <select
              value={disruptItem?.id || ''}
              onChange={(e) => {
                const found = graph?.items.find((x) => x.id === e.target.value) || null;
                setDisruptItem(found);
              }}
              className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink"
            >
              {graph?.items.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Disruption Type</label>
              <select
                value={disruptType}
                onChange={(e) => setDisruptType(e.target.value as typeof disruptType)}
                className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink"
              >
                <option value="delay">Flight / Transit Delay</option>
                <option value="cancellation">Carrier Cancellation</option>
                <option value="weather">Severe Weather Grounding</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Delay (minutes)</label>
              <input
                type="number"
                min={15}
                value={delayMinutes}
                onChange={(e) => setDelayMinutes(Number(e.target.value))}
                className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1">Description</label>
            <textarea
              rows={3}
              required
              value={disruptDesc}
              onChange={(e) => setDisruptDesc(e.target.value)}
              className="w-full rounded-xl border border-line-strong bg-canvas p-3 text-xs text-ink outline-none focus:border-accent"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setDisruptOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={submittingModal}>
              Run Impact Analysis &amp; Open Command Center
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
