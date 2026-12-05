'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  Building2,
  CreditCard,
  Radio,
  Settings2,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiRequest, ApiError } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ProvenanceBadge, StatusBadge } from '@/components/ui/Badge';
import { AlertBanner, EmptyState, ErrorFromException } from '@/components/ui/EmptyErrorState';
import { TimelineSkeleton } from '@/components/ui/Skeleton';

interface AdminOverview {
  scope: string;
  metrics: {
    users_count: number;
    organizations_count: number;
    active_providers: number;
    bookings_count: number;
    disruptions_count: number;
    total_volume_minor: number;
    pending_refunds_minor: number;
  };
  users: Array<{
    id: string;
    full_name: string;
    email: string;
    account_type: string;
    is_active: boolean;
  }>;
  organizations: Array<{
    id: string;
    name: string;
    org_type: string;
    default_currency: string;
  }>;
  providers: Array<{
    id: string;
    code: string;
    name: string;
    category: string;
    mode: string;
    is_active: boolean;
    requests_logged: number;
  }>;
  support_tickets: Array<{
    id: string;
    trip_id: string;
    priority: string;
    status: string;
    summary: string;
    created_at: string;
  }>;
  audit_logs: Array<{
    id: string;
    entity_type: string;
    entity_id: string;
    action: string;
    created_at: string;
  }>;
}

export default function AdminDashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [data, setData] = useState<AdminOverview | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const loadAdmin = useCallback(async () => {
    setFetching(true);
    setForbidden(false);
    setError(null);
    try {
      const res = await apiRequest<AdminOverview>('/admin/overview');
      setData(res);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setForbidden(true);
      } else {
        setError(err);
      }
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
      void loadAdmin();
    }
  }, [user, loading, router, loadAdmin]);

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
          <div className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <Settings2 className="h-3.5 w-3.5" />
            <span>Platform Administration &amp; Provider Health</span>
          </div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-ink mt-1">
            Operations, Adapters &amp; Audit Console
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Monitor provider integrations, organization accounts, financial volume, support escalations, and audit logs.
          </p>
        </div>

        {data && (
          <span className="rounded-full border border-line bg-elevated px-3 py-1 font-mono text-xs font-semibold text-ink-secondary">
            Scope: {data.scope}
          </span>
        )}
      </div>

      <ErrorFromException error={error} />

      {forbidden ? (
        <EmptyState
          icon={<ShieldAlert className="h-6 w-6 text-amber-500" />}
          title="Organization Admin or Platform Admin Role Required"
          description="For tenant isolation and security, personal B2C accounts cannot access platform admin telemetry. Create a B2B organization to inspect organization-scoped admin operations."
          action={
            <Link href="/organizations">
              <Button size="sm">Create B2B Organization</Button>
            </Link>
          }
        />
      ) : (
        data && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                  <span>Users &amp; Organizations</span>
                  <Users className="h-4 w-4 text-sky-500" />
                </div>
                <div className="mt-2 font-headline text-2xl font-bold text-ink">
                  {data.metrics.users_count} / {data.metrics.organizations_count}
                </div>
                <div className="mt-1 text-xs text-ink-secondary">Active accounts &amp; tenants</div>
              </Card>

              <Card className="p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                  <span>Provider Adapters</span>
                  <Radio className="h-4 w-4 text-teal-500" />
                </div>
                <div className="mt-2 font-headline text-2xl font-bold text-ink">
                  {data.metrics.active_providers} Online
                </div>
                <div className="mt-1 text-xs text-ink-secondary">Sandbox multi-modal adapters</div>
              </Card>

              <Card className="p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                  <span>Bookings &amp; Disruptions</span>
                  <Activity className="h-4 w-4 text-amber-500" />
                </div>
                <div className="mt-2 font-headline text-2xl font-bold text-ink">
                  {data.metrics.bookings_count} / {data.metrics.disruptions_count}
                </div>
                <div className="mt-1 text-xs text-ink-secondary">Tracked orders &amp; alerts</div>
              </Card>

              <Card className="p-5">
                <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                  <span>Captured Volume</span>
                  <CreditCard className="h-4 w-4 text-indigo-500" />
                </div>
                <div className="mt-2 font-headline text-2xl font-bold text-ink">
                  {formatMoney(data.metrics.total_volume_minor)}
                </div>
                <div className="mt-1 text-xs text-ink-secondary">
                  Pending refunds {formatMoney(data.metrics.pending_refunds_minor)}
                </div>
              </Card>
            </div>

            {/* Provider Adapters Matrix */}
            <Card className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-lg font-bold text-ink">
                  Provider Adapter Registry ({data.providers.length})
                </h2>
                <ProvenanceBadge provenance="SANDBOX" />
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {data.providers.map((p) => (
                  <div key={p.id} className="rounded-xl border border-line bg-canvas p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold uppercase text-sky-600 dark:text-sky-400">
                        {p.category}
                      </span>
                      <StatusBadge status={p.is_active ? 'ACTIVE' : 'DRAFT'} />
                    </div>
                    <div className="font-headline text-sm font-bold text-ink">{p.name}</div>
                    <div className="flex items-center justify-between text-ink-muted font-mono text-[11px]">
                      <span>{p.code}</span>
                      <span>{p.requests_logged} req(s)</span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Users, Orgs & Audit Logs */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-6 p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-sky-500" />
                  <h2 className="font-headline text-base font-bold text-ink">
                    Organizations &amp; Users
                  </h2>
                </div>
                <div className="space-y-2">
                  {data.organizations.map((o) => (
                    <div key={o.id} className="flex items-center justify-between rounded-xl border border-line bg-canvas p-3 text-xs">
                      <span className="font-semibold text-ink">{o.name}</span>
                      <span className="font-mono text-ink-muted uppercase">
                        {o.org_type} · {o.default_currency}
                      </span>
                    </div>
                  ))}
                  {data.users.map((u) => (
                    <div key={u.id} className="flex items-center justify-between rounded-xl border border-line bg-canvas p-3 text-xs">
                      <div>
                        <div className="font-semibold text-ink">{u.full_name}</div>
                        <div className="font-mono text-[11px] text-ink-muted">{u.email}</div>
                      </div>
                      <span className="rounded-full border border-line bg-elevated px-2.5 py-0.5 font-mono text-[10px] uppercase text-ink-secondary">
                        {u.account_type}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="lg:col-span-6 p-6 space-y-4">
                <h2 className="font-headline text-base font-bold text-ink">
                  Immutable Audit Logs ({data.audit_logs.length})
                </h2>
                {data.audit_logs.length === 0 ? (
                  <AlertBanner type="info" message="No audit entries recorded yet." />
                ) : (
                  <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                    {data.audit_logs.map((a) => (
                      <div key={a.id} className="rounded-xl border border-line bg-canvas p-3 text-xs flex items-center justify-between gap-2">
                        <div>
                          <div className="font-mono font-semibold text-ink">{a.action}</div>
                          <div className="text-[11px] text-ink-muted">
                            {a.entity_type} · {a.entity_id.slice(0, 8)}
                          </div>
                        </div>
                        <span className="font-mono text-[10px] text-ink-muted">{a.created_at.slice(0, 19)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </>
        )
      )}
    </div>
  );
}
