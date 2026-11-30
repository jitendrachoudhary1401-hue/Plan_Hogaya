'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';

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
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadOrg = useCallback(async () => {
    try {
      const res = await apiRequest<{ organization: OrgDetail }>(`/organizations/${orgId}`);
      setOrg(res.organization);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load organization');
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
      setNotice('Member added successfully.');
      await loadOrg();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add member');
    }
  };

  if (loading || !user) return <div className="p-8 text-sm text-slate-500">Loading...</div>;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/organizations" className="text-xs font-semibold text-sky-700 hover:underline">
            ← All Organizations
          </Link>
          <h1 className="font-headline text-2xl font-bold text-slate-900 mt-1">
            {org ? org.name : 'Organization'}
          </h1>
          {org && (
            <p className="text-xs text-slate-500">
              {org.org_type.toUpperCase()} • {org.default_currency} • {org.default_timezone}
            </p>
          )}
        </div>
        <Link
          href="/trips"
          className="rounded-lg bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800"
        >
          Manage Trips →
        </Link>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-xs font-semibold text-teal-800">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="font-headline text-base font-bold">Add Member with Role</h2>
          <form onSubmit={handleAddMember} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Member Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="agent@agency.in"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name (required if new user)
              </label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Rohan Mehta"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
              <select
                value={roleCode}
                onChange={(e) => setRoleCode(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="agency_agent">Agency Agent</option>
                <option value="corporate_manager">Corporate Manager</option>
                <option value="finance_viewer">Finance Viewer</option>
                <option value="traveler">Traveler</option>
                <option value="org_admin">Org Admin</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Spending Limit (INR, optional)
              </label>
              <input
                type="number"
                min="0"
                value={limitInr}
                onChange={(e) => setLimitInr(e.target.value)}
                placeholder="50000"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-sky-700"
            >
              Add Member
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="font-headline text-base font-bold">
            Organization Members ({org?.members.length ?? 0})
          </h2>
          <div className="divide-y divide-slate-100">
            {org?.members.map((m) => (
              <div key={m.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <div className="font-semibold text-slate-900">{m.full_name}</div>
                  <div className="font-mono text-xs text-slate-500">{m.email}</div>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  {m.role_name} ({m.role_code})
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
