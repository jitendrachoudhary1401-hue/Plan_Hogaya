'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Building2,
  Bus,
  Car,
  ChevronDown,
  Clock,
  Compass,
  Plane,
  Trash2,
  Train,
  Users,
  XCircle,
} from 'lucide-react';
import { BookingDTO, DependencyEdgeDTO, ItineraryItemDTO } from '@/lib/api';
import { formatDuration, formatLocalDate, formatLocalTime, formatMoney } from '@/lib/format';
import { ProvenanceBadge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

const ITEM_ICONS: Record<string, React.ElementType> = {
  flight: Plane,
  train: Train,
  cab: Car,
  hotel: Building2,
  bus: Bus,
  activity: Users,
  custom: Compass,
};

export function JourneyTimeline({
  items,
  edges,
  bookings,
  selectedItemId,
  onSelectItem,
  onSimulateDisruption,
  onCancelBooking,
  onDeleteItem,
}: {
  items: ItineraryItemDTO[];
  edges: DependencyEdgeDTO[];
  bookings: BookingDTO[];
  selectedItemId?: string | null;
  onSelectItem?: (id: string) => void;
  onSimulateDisruption?: (item: ItineraryItemDTO) => void;
  onCancelBooking?: (bookingId: string) => void;
  onDeleteItem?: (itemId: string) => void;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(items[0]?.id || null);
  const bookingMap = Object.fromEntries(bookings.map((b) => [b.id, b]));

  const getOutgoingEdges = (itemId: string) => edges.filter((e) => e.predecessor_item_id === itemId);

  return (
    <div className="space-y-4">
      {items.map((item, idx) => {
        const Icon = ITEM_ICONS[item.item_type] || Compass;
        const tz = item.local_timezone || 'Asia/Kolkata';
        const booking = item.booking_id ? bookingMap[item.booking_id] : undefined;
        const outgoing = getOutgoingEdges(item.id);
        const isOpen = expandedId === item.id;
        const isSelected = selectedItemId === item.id;

        const durMins =
          item.scheduled_start_utc && item.scheduled_end_utc
            ? Math.max(
                0,
                Math.round(
                  (new Date(item.scheduled_end_utc).getTime() - new Date(item.scheduled_start_utc).getTime()) /
                    60000
                )
              )
            : null;

        return (
          <div key={item.id} className="relative flex items-stretch gap-3.5 sm:gap-4">
            {/* Timeline Spine */}
            <div className="flex flex-col items-center pt-1">
              <button
                type="button"
                onClick={() => onSelectItem?.(item.id)}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${
                  item.dependency_status === 'DIRECT' || item.dependency_status === 'AT_RISK'
                    ? 'border-rose-500/40 bg-rose-500/15 text-rose-600 dark:text-rose-400'
                    : isSelected
                    ? 'border-sky-500 bg-sky-500/20 text-sky-600 dark:text-sky-300'
                    : 'border-line-strong bg-elevated text-sky-600 dark:text-sky-400'
                }`}
              >
                <Icon className="h-4 w-4" />
              </button>
              {idx < items.length - 1 && <div className="my-1.5 w-px flex-1 bg-line-strong min-h-[28px]" />}
            </div>

            {/* Card Content */}
            <div className="flex-1 min-w-0 space-y-2 pb-2">
              <div
                className={`rounded-2xl border bg-surface transition ${
                  isSelected ? 'border-sky-500/50 shadow-elevated' : 'border-line hover:border-line-strong'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setExpandedId(isOpen ? null : item.id);
                    onSelectItem?.(item.id);
                  }}
                  className="w-full p-4 sm:p-5 text-left"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-bold uppercase text-sky-600 dark:text-sky-400">
                          {item.item_type}
                        </span>
                        <span className="font-mono text-xs text-ink-secondary">
                          {formatLocalDate(item.scheduled_start_utc, tz)} ·{' '}
                          {formatLocalTime(item.scheduled_start_utc, tz)} –{' '}
                          {formatLocalTime(item.scheduled_end_utc, tz)} ({tz})
                        </span>
                      </div>

                      <h3 className="font-headline text-base font-bold text-ink">{item.title}</h3>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-ink-secondary">
                        <span>{item.location_name || 'Location TBD'}</span>
                        {durMins !== null && (
                          <span className="font-mono text-[11px]">Duration {formatDuration(durMins)}</span>
                        )}
                        {booking && (
                          <span className="font-mono text-[11px] text-sky-600 dark:text-sky-400">
                            Ref {booking.provider_reference}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <ProvenanceBadge provenance={item.data_provenance} />
                      <StatusBadge status={booking ? booking.status : item.dependency_status} />
                      {item.dependency_status !== 'SAFE' && (
                        <StatusBadge status={item.dependency_status} />
                      )}
                      <ChevronDown
                        className={`h-4 w-4 text-ink-muted transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </div>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-line px-4 py-4 sm:px-5 space-y-4 bg-canvas/50 rounded-b-2xl">
                    <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                      <div>
                        <div className="text-ink-muted font-medium">Provider / Source</div>
                        <div className="mt-0.5 font-semibold text-ink">
                          {String(item.metadata?.provider_code || item.data_provenance)}
                        </div>
                        {booking && (
                          <div className="font-mono text-[11px] text-ink-secondary mt-0.5">
                            PNR/Ref: {booking.provider_reference}
                          </div>
                        )}
                      </div>
                      <div>
                        <div className="text-ink-muted font-medium">Fare &amp; Cancellation Policy</div>
                        <div className="mt-0.5 font-semibold text-ink">
                          {booking ? formatMoney(booking.total_amount_minor, booking.currency) : 'Manual / Unpriced'}
                        </div>
                        {booking?.cancellation_policy_snapshot?.summary && (
                          <div className="text-ink-secondary mt-0.5">
                            {booking.cancellation_policy_snapshot.summary}
                          </div>
                        )}
                      </div>
                      <div>
                        <div className="text-ink-muted font-medium">UTC Window</div>
                        <div className="mt-0.5 font-mono text-[11px] text-ink-secondary">
                          {item.scheduled_start_utc || 'Missing start'} →{' '}
                          {item.scheduled_end_utc || 'Missing end'}
                        </div>
                        {item.actual_end_utc && (
                          <div className="mt-1 font-mono text-[11px] text-rose-600 dark:text-rose-400">
                            Projected delayed end: {formatLocalTime(item.actual_end_utc, tz)}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {onSimulateDisruption && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => onSimulateDisruption(item)}
                          >
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                            <span>Simulate Disruption</span>
                          </Button>
                        )}
                        <Link href={`/search?tripId=${item.trip_id}`}>
                          <Button variant="ghost" size="sm">Book Connecting Segment</Button>
                        </Link>
                      </div>
                      <div className="flex items-center gap-2">
                        {booking && booking.status !== 'cancelled' && onCancelBooking && (
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => onCancelBooking(booking.id)}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Cancel Booking</span>
                          </Button>
                        )}
                        {!booking && onDeleteItem && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onDeleteItem(item.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                            <span>Remove</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Outgoing Connection Buffers */}
              {outgoing.map((edge) => {
                const colorClass =
                  edge.status === 'infeasible'
                    ? 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                    : edge.status === 'tight'
                    ? 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                    : edge.status === 'unknown'
                    ? 'border-slate-400/30 bg-slate-500/10 text-slate-600 dark:text-slate-300'
                    : 'border-teal-500/25 bg-teal-500/10 text-teal-700 dark:text-teal-300';

                return (
                  <div
                    key={edge.id}
                    className={`inline-flex flex-wrap items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium ${colorClass}`}
                  >
                    <Clock className="h-3 w-3 shrink-0" />
                    <span className="font-mono uppercase">{edge.dependency_type}</span>
                    <span>
                      {edge.net_buffer_minutes !== null
                        ? `${edge.net_buffer_minutes}m net buffer (${edge.required_buffer_minutes}m min, ${edge.estimated_transit_minutes ?? 0}m transit)`
                        : 'Buffer unknown — verify timestamps/timezone'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
