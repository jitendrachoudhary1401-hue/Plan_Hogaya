'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, UserPlus } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { AlertBanner, ErrorFromException } from '@/components/ui/EmptyErrorState';
import { TimelineSkeleton } from '@/components/ui/Skeleton';

interface MemberItem {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  role_code: string;
  role_name: string;
  status: string;
  spending_limit_minor?: number | null;
}

interface OrgDetail {
  id: string;
  name: string;
  org_type: string;
  slug: string;
  default_currency: string;
  default_timezone: string;
  members: MemberItem[];
}

export default function OrganizationDetailPage() {
  const params = useParams<{ orgId: string }>();
  const orgId = params.orgId;
  const { user, loading } = useAuth();
  const router = useRouter();

  const [org, setOrg] = useState<OrgDetail | null>(null);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [roleCode, setRoleCode] = useState('agency_agent');
  const [limitInr, setLimitInr] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadOrg = useCallback(async () => {
    try {
      const res = await apiRequest<{ organization: OrgDetail }>(`/organizations/${orgId}`);
      setOrg(res.organization);
    } catch (err) {
      setError(err);
    }
  }, [orgId]);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
      return;
    }
    if (user && orgId) {
      void loadOrg();
    }
  }, [user, loading, orgId, router, loadOrg]);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/organizations/${orgId}/members`, {
        method: 'POST',
        body: JSON.stringify({
          email,
          full_name: fullName || undefined,
          role_code: roleCode,
          spending_limit_minor: limitInr ? Math.round(Number(limitInr) * 100) : null,
        }),
      });
      setEmail('');
      setFullName('');
      setLimitInr('');
      setNotice('Member added to organization successfully.');
      await loadOrg();
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <TimelineSkeleton />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/organizations" className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>All Organizations</span>
          </Link>
          <h1 className="font-headline text-2xl font-bold text-ink mt-1">
            {org ? org.name : 'Organization'}
          </h1>
          {org && (
            <p className="text-xs text-ink-secondary font-mono mt-0.5">
              {org.org_type.toUpperCase()} · {org.default_currency} · {org.default_timezone}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Link href={org?.org_type === 'corporate' ? '/corporate' : '/agency'}>
            <Button variant="secondary" size="sm">
              Open {org?.org_type === 'corporate' ? 'Corporate' : 'Agency'} Console
            </Button>
          </Link>
          <Link href="/trips">
            <Button size="sm">Manage Trips</Button>
          </Link>
        </div>
      </div>

      <ErrorFromException error={error} />
      {notice && <AlertBanner type="success" message={notice} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 p-6 space-y-4 h-fit">
          <div className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-sky-500" />
            <h2 className="font-headline text-base font-bold text-ink">Add Member with Role</h2>
          </div>

          <form onSubmit={handleAddMember} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Member Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="agent@agency.in"
                className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">
                Full Name (required if new user)
              </label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Rohan Mehta"
                className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Role</label>
              <select
                value={roleCode}
                onChange={(e) => setRoleCode(e.target.value)}
                className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
              >
                <option value="agency_agent">Agency Agent</option>
                <option value="corporate_manager">Corporate Manager</option>
                <option value="finance_viewer">Finance Viewer</option>
                <option value="traveler">Traveler</option>
                <option value="org_admin">Org Admin</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">
                Spending Limit (INR, optional)
              </label>
              <input
                type="number"
                min="0"
                value={limitInr}
                onChange={(e) => setLimitInr(e.target.value)}
                placeholder="50000"
                className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
              />
            </div>
            <Button type="submit" loading={submitting} className="w-full">
              Add Member
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-7 p-6 space-y-4">
          <h2 className="font-headline text-base font-bold text-ink">
            Organization Members ({org?.members.length ?? 0})
          </h2>
          <div className="divide-y divide-line">
            {org?.members.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <div className="font-semibold text-ink">{m.full_name}</div>
                  <div className="font-mono text-xs text-ink-muted">{m.email}</div>
                </div>
                <div className="text-right space-y-0.5">
                  <span className="inline-block rounded-full border border-line bg-elevated px-3 py-1 font-mono text-[11px] font-semibold text-ink-secondary">
                    {m.role_name} ({m.role_code})
                  </span>
                  {m.spending_limit_minor !== null && m.spending_limit_minor !== undefined && (
                    <div className="font-mono text-[11px] text-ink-muted">
                      Cap {formatMoney(m.spending_limit_minor, org.default_currency)}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
