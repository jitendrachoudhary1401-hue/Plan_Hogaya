'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth, UserOrganization } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';

export default function OrganizationsPage() {
  const { user, loading, refreshMe } = useAuth();
  const router = useRouter();

  const [orgs, setOrgs] = useState<UserOrganization[]>([]);
  const [name, setName] = useState('');
  const [orgType, setOrgType] = useState<'agency' | 'corporate'>('agency');
  const [gstin, setGstin] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [error, setError] = useState<string | null>(null);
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
      setError(err instanceof Error ? err.message : 'Unable to create organization');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !user) return <div className="p-8 text-sm text-slate-500">Loading organizations...</div>;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 space-y-8">
      <div>
        <h1 className="font-headline text-2xl font-bold text-slate-900">Organizations</h1>
        <p className="text-sm text-slate-600 mt-1">
          Create a travel agency or corporate travel organization and manage team roles.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="font-headline text-lg font-bold">Create Organization</h2>
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}
          <form onSubmit={handleCreate} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Organization Name</label>
              <input
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Horizon Travel Agency"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Organization Type</label>
              <select
                value={orgType}
                onChange={(e) => setOrgType(e.target.value as 'agency' | 'corporate')}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="agency">Travel Agency (TMC)</option>
                <option value="corporate">Corporate Organization</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">GSTIN / Tax ID (optional)</label>
              <input
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
                placeholder="27AAACH1234F1Z5"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Currency</label>
                <input
                  value={currency}
                  maxLength={3}
                  onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Timezone</label>
                <input
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-sky-700 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-60"
            >
              {submitting ? 'Creating...' : 'Create Organization'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-3">
          <h2 className="font-headline text-lg font-bold">Your Organizations ({orgs.length})</h2>
          {orgs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              You do not belong to any organization yet. Create one on the left to unlock B2B agency or corporate
              workspaces.
            </div>
          ) : (
            orgs.map((org) => (
              <Link
                key={org.id}
                href={`/organizations/${org.id}`}
                className="block rounded-xl border border-slate-200 bg-white p-5 hover:border-sky-500 transition"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-headline text-base font-bold text-slate-900">{org.name}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {org.org_type.toUpperCase()} • {org.default_currency} • {org.default_timezone}
                    </div>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                    Role: {org.my_role}
                  </span>
                </div>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
