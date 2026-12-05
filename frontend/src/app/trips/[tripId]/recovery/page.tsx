'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Car,
  CheckCircle2,
  GitCompare,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import {
  apiRequest,
  DisruptionDTO,
  RecoveryPlanDTO,
  TripGraphDTO,
} from '@/lib/api';
import { formatDuration, formatLocalTime, formatMoney, formatSignedMoney } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ProvenanceBadge, StatusBadge } from '@/components/ui/Badge';
import { AlertBanner, EmptyState, ErrorFromException } from '@/components/ui/EmptyErrorState';
import { TimelineSkeleton } from '@/components/ui/Skeleton';

export default function RecoveryCommandCenterPage() {
  const params = useParams<{ tripId: string }>();
  const tripId = params.tripId;
  const { user, loading } = useAuth();
  const router = useRouter();

  const [graph, setGraph] = useState<TripGraphDTO | null>(null);
  const [disruptions, setDisruptions] = useState<DisruptionDTO[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [approvalNotes, setApprovalNotes] = useState('Approved after reviewing net delta and downstream buffers.');
  const [simulateProviderFail, setSimulateProviderFail] = useState(false);
  const [cabCheckResult, setCabCheckResult] = useState<string | null>(null);

  const [fetching, setFetching] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setFetching(true);
    setError(null);
    try {
      const [gRes, dRes] = await Promise.all([
        apiRequest<TripGraphDTO>(`/trips/${tripId}/graph`),
        apiRequest<{ disruptions: DisruptionDTO[] }>(`/trips/${tripId}/disruptions`),
      ]);
      setGraph(gRes);
      setDisruptions(dRes.disruptions);
      const active = dRes.disruptions[0];
      if (active?.plans?.length) {
        setSelectedPlanId((cur) => cur || active.plans[0].id);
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
      void loadData();
    }
  }, [user, loading, tripId, router, loadData]);

  const activeDisruption = disruptions[0] || null;
  const selectedPlan: RecoveryPlanDTO | null =
    activeDisruption?.plans.find((p) => p.id === selectedPlanId) ||
    activeDisruption?.plans[0] ||
    null;

  const handleQuickSimulate = async () => {
    if (!graph?.items.length) return;
    setActionBusy(true);
    setError(null);
    try {
      const disRes = await apiRequest<{ disruption: DisruptionDTO }>(`/trips/${tripId}/disruptions`, {
        method: 'POST',
        body: JSON.stringify({
          affected_item_id: graph.items[0].id,
          disruption_type: 'delay',
          severity: 'high',
          delay_minutes: 135,
          source_provenance: 'SIMULATED_EVENT',
          description:
            'Your incoming flight is delayed (+135m). Your airport transfer and hotel arrival may be affected.',
        }),
      });
      await apiRequest(`/disruptions/${disRes.disruption.id}/plans`, { method: 'POST' });
      setSuccessMsg('Simulated disruption assessed and ranked recovery proposals generated.');
      await loadData();
    } catch (err) {
      setError(err);
    } finally {
      setActionBusy(false);
    }
  };

  const handleGeneratePlans = async () => {
    if (!activeDisruption) return;
    setActionBusy(true);
    setError(null);
    try {
      await apiRequest(`/disruptions/${activeDisruption.id}/plans`, { method: 'POST' });
      await loadData();
    } catch (err) {
      setError(err);
    } finally {
      setActionBusy(false);
    }
  };

  const handleDecision = async (decision: 'approved' | 'rejected') => {
    if (!selectedPlan) return;
    setActionBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await apiRequest(`/recovery-plans/${selectedPlan.id}/approve`, {
        method: 'POST',
        body: JSON.stringify({ decision, notes: approvalNotes }),
      });
      setSuccessMsg(
        decision === 'approved'
          ? `Proposal #${selectedPlan.rank} authorized. You may now execute changes through the provider adapter.`
          : `Proposal #${selectedPlan.rank} rejected.`
      );
      await loadData();
    } catch (err) {
      setError(err);
    } finally {
      setActionBusy(false);
    }
  };

  const handleExecute = async () => {
    if (!selectedPlan) return;
    setActionBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiRequest<{ revision_number: number }>(
        `/recovery-plans/${selectedPlan.id}/execute`,
        {
          method: 'POST',
          body: JSON.stringify({ simulate_provider_failure: simulateProviderFail }),
        }
      );
      setSuccessMsg(
        `Provider confirmation verified! Committed Itinerary Revision #${res.revision_number} and updated trip status.`
      );
      await loadData();
    } catch (err) {
      setError(err);
    } finally {
      setActionBusy(false);
    }
  };

  const handleCheckCabReallocation = async () => {
    if (!graph) return;
    const cabItem = graph.items.find((it) => it.item_type === 'cab' && it.booking_id);
    if (!cabItem?.booking_id) {
      setCabCheckResult('No booked cab leg found on this trip.');
      return;
    }
    const delayedDt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    try {
      const res = await apiRequest<{ eligible: boolean; reason: string; estimated_penalty_saved_minor?: number }>(
        '/cabs/reallocation-check',
        {
          method: 'POST',
          body: JSON.stringify({
            booking_id: cabItem.booking_id,
            delayed_arrival_utc: cabItem.scheduled_start_utc || delayedDt,
          }),
        }
      );
      setCabCheckResult(
        `${res.eligible ? 'Eligible' : 'Not Eligible'}: ${res.reason}`
      );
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
      {/* Command Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href={`/trips/${tripId}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Connected Journey</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <h1 className="font-headline text-2xl sm:text-3xl font-bold text-ink">
              Disruption Recovery Command Center
            </h1>
            {graph && <StatusBadge status={graph.journey_health} />}
          </div>
          <p className="text-sm text-ink-secondary">
            Inspect cascading dependency impacts, compare ranked options, authorize changes, and verify provider
            confirmation before committing a new itinerary revision.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleCheckCabReallocation}>
            <Car className="h-3.5 w-3.5 text-teal-500" />
            <span>Cab Reallocation Check</span>
          </Button>
          <Button variant="danger" size="sm" loading={actionBusy} onClick={handleQuickSimulate}>
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Simulate Flight Delay (+135m)</span>
          </Button>
        </div>
      </div>

      <ErrorFromException error={error} />
      {successMsg && <AlertBanner type="success" message={successMsg} />}
      {cabCheckResult && <AlertBanner type="info" title="Mobility Sandbox Check" message={cabCheckResult} />}

      {!activeDisruption ? (
        <EmptyState
          icon={<CheckCircle2 className="h-6 w-6 text-teal-500" />}
          title="No active disruptions detected on this journey"
          description="All itinerary buffers are currently clear. You can simulate a +135m inbound delay to test Plan_Hogaya's cascading impact analysis and recovery engine."
          action={
            <Button variant="danger" loading={actionBusy} onClick={handleQuickSimulate}>
              <AlertTriangle className="h-4 w-4" />
              <span>Trigger Simulated Disruption (+135m)</span>
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Active Disruption Alert */}
          <Card elevated className="p-6 border-rose-500/30 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <ProvenanceBadge provenance={activeDisruption.source_provenance} />
                  <StatusBadge status={activeDisruption.status} />
                  <span className="font-mono text-xs font-bold uppercase text-rose-600 dark:text-rose-400">
                    Severity: {activeDisruption.severity}
                    {activeDisruption.delay_minutes ? ` · +${activeDisruption.delay_minutes}m` : ''}
                  </span>
                </div>
                <h2 className="font-headline text-xl font-bold text-ink">
                  {activeDisruption.affected_item_title || 'Affected Itinerary Leg'}
                </h2>
                <p className="text-sm text-ink-secondary">{activeDisruption.description}</p>
              </div>

              {activeDisruption.plans.length === 0 && (
                <Button loading={actionBusy} onClick={handleGeneratePlans}>
                  <Sparkles className="h-4 w-4" />
                  <span>Generate Recovery Plans</span>
                </Button>
              )}
            </div>

            {/* Cascading Impact Assessments */}
            <div className="pt-2">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-3">
                Cascading Dependency Impact Analysis ({activeDisruption.impacts.length} Components)
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {activeDisruption.impacts.map((imp) => (
                  <div
                    key={imp.id}
                    className="rounded-xl border border-line bg-canvas p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase text-ink-muted">
                        {imp.item_type}
                      </span>
                      <StatusBadge status={imp.classification} />
                    </div>
                    <div className="font-headline text-sm font-bold text-ink">{imp.item_title}</div>
                    <p className="text-xs text-ink-secondary leading-relaxed">{imp.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          {/* Ranked Recovery Options + Before/After Comparison */}
          {activeDisruption.plans.length > 0 && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left: Ranked Options List */}
              <div className="lg:col-span-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-headline text-lg font-bold text-ink">
                    Recovery Proposals ({activeDisruption.plans.length})
                  </h2>
                  <ProvenanceBadge provenance="SANDBOX" />
                </div>

                {activeDisruption.plans.map((plan) => {
                  const isSelected = selectedPlan?.id === plan.id;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedPlanId(plan.id)}
                      className={`w-full rounded-2xl border p-5 text-left transition ${
                        isSelected
                          ? 'border-sky-500 bg-surface shadow-elevated'
                          : 'border-line bg-surface/70 hover:border-line-strong'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
                          OPTION #{plan.rank} · SCORE {plan.score_breakdown.weighted_score ?? 90}
                        </span>
                        <StatusBadge status={plan.status} />
                      </div>
                      <h3 className="font-headline text-base font-bold text-ink mt-1.5">{plan.title}</h3>
                      <p className="text-xs text-ink-secondary mt-1 leading-relaxed">{plan.summary}</p>

                      <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
                        <div className="rounded-lg border border-line bg-canvas p-2">
                          <div className="text-[10px] text-ink-muted">Time Saved</div>
                          <div className="font-mono font-bold text-teal-600 dark:text-teal-400">
                            {formatDuration(plan.score_breakdown.time_saved_minutes ?? 0)}
                          </div>
                        </div>
                        <div className="rounded-lg border border-line bg-canvas p-2">
                          <div className="text-[10px] text-ink-muted">Est. Refund</div>
                          <div className="font-mono font-bold text-amber-600 dark:text-amber-400">
                            {formatMoney(plan.estimated_refund_minor, plan.currency)}
                          </div>
                        </div>
                        <div className="rounded-lg border border-line bg-canvas p-2">
                          <div className="text-[10px] text-ink-muted">Net Delta</div>
                          <div className="font-mono font-bold text-ink">
                            {formatSignedMoney(plan.net_delta_minor, plan.currency)}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right: Before vs After Comparison & Execution Gate */}
              {selectedPlan && (
                <div className="lg:col-span-7 space-y-5">
                  <Card elevated className="p-6 space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <GitCompare className="h-4 w-4 text-sky-500" />
                          <span className="font-mono text-xs font-bold uppercase text-sky-600 dark:text-sky-400">
                            Before vs After Comparison · Option #{selectedPlan.rank}
                          </span>
                        </div>
                        <h2 className="font-headline text-xl font-bold text-ink mt-1">
                          {selectedPlan.title}
                        </h2>
                      </div>
                      <StatusBadge status={selectedPlan.status} />
                    </div>

                    {/* WHY Recommended Box */}
                    {selectedPlan.score_breakdown.why_recommended && (
                      <div className="rounded-xl border border-teal-500/30 bg-teal-500/5 p-4 text-xs text-ink-secondary space-y-1">
                        <div className="font-bold text-teal-700 dark:text-teal-300 flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>Why Plan_Hogaya recommends this option</span>
                        </div>
                        <p className="leading-relaxed">{selectedPlan.score_breakdown.why_recommended}</p>
                      </div>
                    )}

                    {/* Financial & Score Breakdown */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                      <div className="rounded-xl border border-line bg-canvas p-3">
                        <div className="text-ink-muted">Additional Charge</div>
                        <div className="mt-1 font-mono text-sm font-bold text-ink">
                          {formatMoney(selectedPlan.additional_cost_minor, selectedPlan.currency)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-line bg-canvas p-3">
                        <div className="text-ink-muted">Estimated Refund</div>
                        <div className="mt-1 font-mono text-sm font-bold text-amber-600 dark:text-amber-400">
                          {formatMoney(selectedPlan.estimated_refund_minor, selectedPlan.currency)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-line bg-canvas p-3">
                        <div className="text-ink-muted">Convenience</div>
                        <div className="mt-1 font-mono text-sm font-bold text-sky-600 dark:text-sky-400">
                          {selectedPlan.score_breakdown.convenience ?? 90}/100
                        </div>
                      </div>
                      <div className="rounded-xl border border-line bg-canvas p-3">
                        <div className="text-ink-muted">Modifications</div>
                        <div className="mt-1 font-mono text-sm font-bold text-ink">
                          {selectedPlan.modification_count} leg(s)
                        </div>
                      </div>
                    </div>

                    {/* Side-by-Side Original vs Proposed Actions */}
                    <div className="space-y-3">
                      <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                        Itinerary Changes Required
                      </div>
                      {selectedPlan.actions.map((act) => {
                        const orig = graph?.items.find((i) => i.id === act.target_item_id);
                        return (
                          <div
                            key={act.id}
                            className="grid grid-cols-1 gap-3 rounded-xl border border-line bg-canvas p-4 sm:grid-cols-2 text-xs"
                          >
                            <div className="space-y-1">
                              <div className="font-mono text-[10px] font-bold uppercase text-rose-600 dark:text-rose-400">
                                Original State
                              </div>
                              <div className="font-semibold text-ink">{orig?.title || 'Target Segment'}</div>
                              <div className="font-mono text-[11px] text-ink-muted">
                                {formatLocalTime(orig?.scheduled_start_utc)} →{' '}
                                {formatLocalTime(orig?.actual_end_utc || orig?.scheduled_end_utc)}
                              </div>
                            </div>
                            <div className="space-y-1 sm:border-l sm:border-line sm:pl-4">
                              <div className="font-mono text-[10px] font-bold uppercase text-teal-600 dark:text-teal-400">
                                Proposed ({act.action_type})
                              </div>
                              <div className="font-semibold text-ink">
                                {String(act.proposed_payload?.new_title || 'Updated Segment')}
                              </div>
                              <div className="font-mono text-[11px] text-ink-secondary">
                                {formatLocalTime(act.proposed_payload?.new_start_utc as string)} →{' '}
                                {formatLocalTime(act.proposed_payload?.new_end_utc as string)}
                              </div>
                              <p className="text-[11px] text-ink-muted">{act.policy_notes}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Authorization & Execution Gate */}
                    <div className="rounded-2xl border border-line-strong bg-elevated p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-headline text-sm font-bold text-ink">
                          <Lock className="h-4 w-4 text-sky-500" />
                          <span>Human Authorization &amp; Provider Verification Gate</span>
                        </div>
                        <StatusBadge status={selectedPlan.status} />
                      </div>

                      {selectedPlan.status !== 'completed' && (
                        <>
                          <div>
                            <label className="block text-xs font-semibold text-ink-secondary mb-1">
                              Approval / Audit Note
                            </label>
                            <input
                              value={approvalNotes}
                              onChange={(e) => setApprovalNotes(e.target.value)}
                              className="h-10 w-full rounded-xl border border-line-strong bg-surface px-3 text-xs text-ink outline-none focus:border-accent"
                            />
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                variant="teal"
                                size="sm"
                                loading={actionBusy}
                                disabled={selectedPlan.status === 'approved'}
                                onClick={() => handleDecision('approved')}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>
                                  {selectedPlan.status === 'approved' ? 'Approved' : 'Approve Proposal'}
                                </span>
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                loading={actionBusy}
                                onClick={() => handleDecision('rejected')}
                              >
                                <XCircle className="h-3.5 w-3.5 text-rose-500" />
                                <span>Reject</span>
                              </Button>
                            </div>

                            <Button
                              size="sm"
                              loading={actionBusy}
                              disabled={selectedPlan.status !== 'approved'}
                              onClick={handleExecute}
                            >
                              <Play className="h-3.5 w-3.5" />
                              <span>Execute via Sandbox Provider</span>
                            </Button>
                          </div>

                          <label className="flex items-center gap-2 text-[11px] text-ink-secondary cursor-pointer">
                            <input
                              type="checkbox"
                              checked={simulateProviderFail}
                              onChange={(e) => setSimulateProviderFail(e.target.checked)}
                              className="h-3.5 w-3.5 rounded accent-rose-600"
                            />
                            <span>
                              Test failure guardrail: simulate provider 503 timeout (verifies original bookings are NOT
                              mutated without confirmation)
                            </span>
                          </label>
                        </>
                      )}

                      {selectedPlan.executions.length > 0 && (
                        <div className="space-y-2 border-t border-line pt-3">
                          <div className="font-mono text-[11px] font-bold uppercase text-ink-muted">
                            Provider Execution Receipts
                          </div>
                          {selectedPlan.executions.map((ex) => (
                            <div
                              key={ex.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-xs"
                            >
                              <div className="flex items-center gap-2">
                                <ShieldCheck className="h-4 w-4 text-teal-500" />
                                <span className="font-mono font-bold text-ink">
                                  {ex.provider_confirmation_ref || 'NO_REF'}
                                </span>
                                {ex.error_detail && (
                                  <span className="text-rose-500">{ex.error_detail}</span>
                                )}
                              </div>
                              <StatusBadge status={ex.execution_status} />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </Card>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
