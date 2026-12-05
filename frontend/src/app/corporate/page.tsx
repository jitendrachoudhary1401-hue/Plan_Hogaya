'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Building2,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  Plus,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, ErrorFromException } from '@/components/ui/EmptyErrorState';
import { TimelineSkeleton } from '@/components/ui/Skeleton';

interface CorporateOverview {
  organizations: Array<{ id: string; name: string; slug: string; currency: string }>;
  metrics: {
    employees_enrolled: number;
    active_corporate_trips: number;
    pending_approvals: number;
    total_travel_spend_minor: number;
    active_policies_count: number;
  };
  employees: Array<{
    id: string;
    full_name: string;
    email: string;
    role_code: string;
    spending_limit_minor?: number | null;
    status: string;
  }>;
  trips: Array<{
    id: string;
    reference_code: string;
    title: string;
    origin_city?: string | null;
    destination_city?: string | null;
    start_date: string;
    status: string;
  }>;
  policies: Array<{
    id: string;
    organization_id: string;
    name: string;
    scope: string;
    is_active: boolean;
    rules: Record<string, unknown>;
  }>;
  approval_queue: Array<{
    plan_id: string;
    trip_id: string;
    title: string;
    net_delta_minor?: number | null;
    currency: string;
    status: string;
  }>;
}

export default function CorporateDashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [data, setData] = useState<CorporateOverview | null>(null);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [policyModal, setPolicyModal] = useState(false);
  const [policyName, setPolicyName] = useState('Domestic Executive Travel Cap');
  const [maxSpendInr, setMaxSpendInr] = useState('25000');
  const [refundablePref, setRefundablePref] = useState(true);
  const [savingPolicy, setSavingPolicy] = useState(false);

  const loadCorporate = useCallback(async () => {
    setFetching(true);
    setError(null);
    try {
      const res = await apiRequest<CorporateOverview>('/corporate/overview');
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
      void loadCorporate();
    }
  }, [user, loading, router, loadCorporate]);

  const handleCreatePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.organizations.length) return;
    setSavingPolicy(true);
    try {
      await apiRequest('/corporate/policies', {
        method: 'POST',
        body: JSON.stringify({
          organization_id: data.organizations[0].id,
          name: policyName,
          scope: 'corporate_travel',
          rules_json: {
            max_trip_spend_minor: Math.round(Number(maxSpendInr) * 100),
            refundable_preferred: refundablePref,
          },
        }),
      });
      setPolicyModal(false);
      await loadCorporate();
    } catch (err) {
      setError(err);
    } finally {
      setSavingPolicy(false);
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
          <div className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
            <Building2 className="h-3.5 w-3.5" />
            <span>Corporate Travel &amp; Policy Portal</span>
          </div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-ink mt-1">
            Employee Travel, Policies &amp; Approvals
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Enforce company travel policies, monitor employee spending ceilings, and review trip recovery approvals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {data && data.organizations.length > 0 && (
            <Button variant="secondary" size="sm" onClick={() => setPolicyModal(true)}>
              <Plus className="h-3.5 w-3.5" />
              <span>Add Travel Policy</span>
            </Button>
          )}
          <Link href="/organizations">
            <Button size="sm">Manage Corporate Team</Button>
          </Link>
        </div>
      </div>

      <ErrorFromException error={error} />

      {data && data.organizations.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6 text-teal-500" />}
          title="No Corporate organization found"
          description="Create a Corporate Organization under Organizations to configure employee travel policies, spending limits, and approval queues."
          action={
            <Link href="/organizations">
              <Button size="sm">Create Corporate Organization</Button>
            </Link>
          }
        />
      ) : (
        data && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                  <span>Enrolled Employees</span>
                  <Users className="h-4 w-4 text-sky-500" />
                </div>
                <div className="mt-2 font-headline text-2xl font-bold text-ink">
                  {data.metrics.employees_enrolled}
                </div>
                <div className="mt-1 text-xs text-ink-secondary">With role &amp; spend limits</div>
              </Card>

              <Card className="p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                  <span>Active Employee Trips</span>
                  <CheckCircle2 className="h-4 w-4 text-teal-500" />
                </div>
                <div className="mt-2 font-headline text-2xl font-bold text-ink">
                  {data.metrics.active_corporate_trips}
                </div>
                <div className="mt-1 text-xs text-ink-secondary">Duty-of-care monitored</div>
              </Card>

              <Card className="p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                  <span>Pending Approvals</span>
                  <ShieldCheck className="h-4 w-4 text-amber-500" />
                </div>
                <div className="mt-2 font-headline text-2xl font-bold text-ink">
                  {data.metrics.pending_approvals}
                </div>
                <div className="mt-1 text-xs text-ink-secondary">Recovery proposals awaiting review</div>
              </Card>

              <Card className="p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                  <span>Corporate Travel Spend</span>
                  <CreditCard className="h-4 w-4 text-indigo-500" />
                </div>
                <div className="mt-2 font-headline text-2xl font-bold text-ink">
                  {formatMoney(data.metrics.total_travel_spend_minor)}
                </div>
                <div className="mt-1 text-xs text-ink-secondary">
                  {data.metrics.active_policies_count} active travel policy rules
                </div>
              </Card>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-6 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileCheck2 className="h-4 w-4 text-teal-500" />
                    <h2 className="font-headline text-lg font-bold text-ink">
                      Company Travel Policies ({data.policies.length})
                    </h2>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setPolicyModal(true)}>
                    + New Rule
                  </Button>
                </div>

                {data.policies.length === 0 ? (
                  <p className="text-xs text-ink-secondary">
                    No policy rules configured yet. Add a spending limit and refund preference rule.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {data.policies.map((pol) => (
                      <div key={pol.id} className="rounded-xl border border-line bg-canvas p-4 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-headline text-sm font-bold text-ink">{pol.name}</span>
                          <StatusBadge status={pol.is_active ? 'ACTIVE' : 'DRAFT'} />
                        </div>
                        <div className="font-mono text-[11px] text-ink-secondary">
                          Scope: {pol.scope} · Max Spend:{' '}
                          {pol.rules.max_trip_spend_minor
                            ? formatMoney(Number(pol.rules.max_trip_spend_minor))
                            : 'Unlimited'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="lg:col-span-6 p-6 space-y-4">
                <h2 className="font-headline text-lg font-bold text-ink">
                  Employee Roster &amp; Spending Caps ({data.employees.length})
                </h2>
                <div className="divide-y divide-line">
                  {data.employees.map((emp) => (
                    <div key={emp.id} className="py-3 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-semibold text-ink">{emp.full_name}</div>
                        <div className="font-mono text-[11px] text-ink-muted">{emp.email}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono font-bold text-ink">
                          {emp.spending_limit_minor
                            ? formatMoney(emp.spending_limit_minor)
                            : 'Standard Policy'}
                        </div>
                        <div className="font-mono text-[10px] text-ink-muted uppercase">{emp.role_code}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>

            {/* Approvals & Corporate Trips */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-6 p-6 space-y-4">
                <h2 className="font-headline text-lg font-bold text-ink">
                  Pending Recovery Approvals ({data.approval_queue.length})
                </h2>
                {data.approval_queue.length === 0 ? (
                  <p className="text-xs text-ink-secondary">No pending recovery approvals right now.</p>
                ) : (
                  <div className="space-y-3">
                    {data.approval_queue.map((aq) => (
                      <div key={aq.plan_id} className="rounded-xl border border-line bg-canvas p-4 flex items-center justify-between gap-3">
                        <div>
                          <div className="font-headline text-sm font-bold text-ink">{aq.title}</div>
                          <div className="font-mono text-xs text-ink-secondary">
                            Delta: {formatMoney(aq.net_delta_minor ?? 0, aq.currency)}
                          </div>
                        </div>
                        <Link href={`/trips/${aq.trip_id}/recovery`}>
                          <Button size="sm">Review &amp; Approve</Button>
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="lg:col-span-6 p-6 space-y-4">
                <h2 className="font-headline text-lg font-bold text-ink">
                  Employee Trips ({data.trips.length})
                </h2>
                {data.trips.length === 0 ? (
                  <p className="text-xs text-ink-secondary">No corporate trips created yet.</p>
                ) : (
                  <div className="space-y-3">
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
                        </div>
                        <Link href={`/trips/${t.id}`}>
                          <Button variant="secondary" size="sm">Inspect</Button>
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </>
        )
      )}

      <Modal
        open={policyModal}
        onClose={() => setPolicyModal(false)}
        title="Create Corporate Travel Policy"
        subtitle="Stored as versioned policy rules evaluated during booking and recovery."
      >
        <form onSubmit={handleCreatePolicy} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1">Policy Name</label>
            <input
              required
              value={policyName}
              onChange={(e) => setPolicyName(e.target.value)}
              className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink-secondary mb-1">
              Max Booking Spend Cap (INR)
            </label>
            <input
              type="number"
              min={1000}
              value={maxSpendInr}
              onChange={(e) => setMaxSpendInr(e.target.value)}
              className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={refundablePref}
              onChange={(e) => setRefundablePref(e.target.checked)}
              className="h-4 w-4 rounded accent-sky-600"
            />
            <span>Require refundable / flexible fares when available</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setPolicyModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingPolicy}>
              Save Policy Rule
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
