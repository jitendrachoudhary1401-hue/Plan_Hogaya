'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Building2, Plus } from 'lucide-react';
import { useAuth, UserOrganization } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState, ErrorFromException } from '@/components/ui/EmptyErrorState';
import { TimelineSkeleton } from '@/components/ui/Skeleton';

export default function OrganizationsPage() {
  const { user, loading, refreshMe } = useAuth();
  const router = useRouter();

  const [orgs, setOrgs] = useState<UserOrganization[]>([]);
  const [name, setName] = useState('');
  const [orgType, setOrgType] = useState<'agency' | 'corporate'>('agency');
  const [gstin, setGstin] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [error, setError] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadOrgs = async () => {
    const res = await apiRequest<{ organizations: UserOrganization[] }>('/organizations');
    setOrgs(res.organizations);
  };

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
      return;
    }
    if (user) {
      void loadOrgs();
    }
  }, [user, loading, router]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<{ organization: { id: string } }>('/organizations', {
        method: 'POST',
        body: JSON.stringify({
          name,
          org_type: orgType,
          gstin_or_tax_id: gstin || null,
          default_currency: currency,
          default_timezone: timezone,
        }),
      });
      setName('');
      setGstin('');
      await refreshMe();
      await loadOrgs();
      router.push(`/organizations/${res.organization.id}`);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <TimelineSkeleton />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div>
        <div className="font-mono text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
          Multi-Tenant Workspaces
        </div>
        <h1 className="font-headline text-2xl sm:text-3xl font-bold text-ink mt-1">Organizations</h1>
        <p className="text-sm text-ink-secondary mt-1">
          Create a travel agency or corporate travel organization and assign granular team roles.
        </p>
      </div>

      <ErrorFromException error={error} />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <Card className="lg:col-span-5 p-6 space-y-4 h-fit">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-sky-500" />
            <h2 className="font-headline text-lg font-bold text-ink">Create Organization</h2>
          </div>

          <form onSubmit={handleCreate} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Organization Name</label>
              <input
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Horizon Travel Agency"
                className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">Organization Type</label>
              <select
                value={orgType}
                onChange={(e) => setOrgType(e.target.value as 'agency' | 'corporate')}
                className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
              >
                <option value="agency">Travel Agency (TMC)</option>
                <option value="corporate">Corporate Organization</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1">GSTIN / Tax ID (optional)</label>
              <input
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
                placeholder="27AAACH1234F1Z5"
                className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink-secondary mb-1">Currency</label>
                <input
                  value={currency}
                  maxLength={3}
                  onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                  className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-secondary mb-1">Timezone</label>
                <input
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent"
                />
              </div>
            </div>
            <Button type="submit" size="lg" loading={submitting} className="w-full">
              <Plus className="h-4 w-4" />
              <span>{submitting ? 'Creating...' : 'Create Organization'}</span>
            </Button>
          </form>
        </Card>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-headline text-lg font-bold text-ink">Your Organizations ({orgs.length})</h2>
          {orgs.length === 0 ? (
            <EmptyState
              title="No organizations yet"
              description="Create an agency or corporate workspace on the left to unlock B2B operations consoles."
            />
          ) : (
            orgs.map((org) => (
              <Card key={org.id} interactive className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="font-headline text-base font-bold text-ink">{org.name}</div>
                    <div className="text-xs text-ink-secondary mt-0.5">
                      {org.org_type.toUpperCase()} · {org.default_currency} · {org.default_timezone}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-full border border-line bg-elevated px-3 py-1 font-mono text-[11px] font-semibold text-ink-secondary">
                      {org.my_role}
                    </span>
                    <Link href={`/organizations/${org.id}`}>
                      <Button variant="secondary" size="sm">
                        <span>Manage</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
