import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';

interface SessionItem {
  id: string;
  device_label: string;
  location_label: string;
  is_current: boolean;
  last_active_at: string;
}

interface OrgData {
  tenant: { name: string; primary_timezone: string; settings: { weights?: Record<string, number> } };
  members: Array<{ id: string; display_name: string; email: string; role: string }>;
  tokens: Array<{ id: string; name: string; scope: string; token_prefix: string; status: string; expires_at: string }>;
  audit_logs: Array<{ id: string; actor_name: string; action_event: string; ip_address: string; status: string; created_at: string }>;
}

export function AccountAdminPage({ initialTab = 'profile' }: { initialTab?: 'profile' | 'org' }) {
  const { user, refreshUser } = useAuth();
  const [tab, setTab] = useState<'profile' | 'org'>(initialTab);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [orgData, setOrgData] = useState<OrgData | null>(null);

  const [currency, setCurrency] = useState(user?.preferences?.currency || 'INR');
  const [timeFormat, setTimeFormat] = useState(user?.preferences?.time_format || '24h');
  const [smsAlerts, setSmsAlerts] = useState(user?.preferences?.sms_alerts ?? true);
  const [slackWebhook, setSlackWebhook] = useState(user?.preferences?.slack_webhook ?? true);

  const [tokenName, setTokenName] = useState('');
  const [tokenScope, setTokenScope] = useState('Read-Only Schedule Polling');
  const [newTokenPlain, setNewTokenPlain] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const [sessRes, orgRes] = await Promise.all([
        apiRequest<{ sessions: SessionItem[] }>('/auth/sessions'),
        apiRequest<OrgData>('/org'),
      ]);
      setSessions(sessRes.sessions);
      setOrgData(orgRes);
    } catch {
      // handled gracefully
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleSavePrefs = async () => {
    await apiRequest('/auth/preferences', {
      method: 'PATCH',
      body: JSON.stringify({
        currency,
        time_format: timeFormat,
        sms_alerts: smsAlerts,
        slack_webhook: slackWebhook,
      }),
    });
    await refreshUser();
    setNotice('Preferences saved.');
  };

  const handleRevokeSession = async (id: string) => {
    await apiRequest(`/auth/sessions/${id}`, { method: 'DELETE' });
    await loadData();
    setNotice('Session revoked.');
  };

  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenName.trim()) return;
    const res = await apiRequest<{ token: { plaintext_once: string } }>('/org/tokens', {
      method: 'POST',
      body: JSON.stringify({ name: tokenName, scope: tokenScope }),
    });
    setNewTokenPlain(res.token.plaintext_once);
    setTokenName('');
    await loadData();
  };

  const handleRevokeToken = async (id: string) => {
    await apiRequest(`/org/tokens/${id}`, { method: 'DELETE' });
    await loadData();
    setNotice('API token revoked.');
  };

  return (
    <div className="min-h-screen bg-surface py-8 px-4 md:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="bg-surface-container-lowest p-5 rounded-xl shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-xl font-bold">Account, Preferences &amp; Organization Admin</h1>
            <p className="text-xs text-on-surface-variant">
              {user?.display_name} • {user?.tenant.name} ({user?.role})
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('profile')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold ${
                tab === 'profile' ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface'
              }`}
            >
              Agent Profile
            </button>
            <button
              type="button"
              onClick={() => setTab('org')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold ${
                tab === 'org' ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface'
              }`}
            >
              Org Tokens &amp; Audit Log
            </button>
            <Link
              to="/onboarding"
              className="px-3.5 py-2 rounded-lg bg-surface-container-high text-xs font-semibold hover:bg-surface-container-highest"
            >
              Onboarding Wizard
            </Link>
            <Link
              to="/workspace"
              className="px-3.5 py-2 rounded-lg bg-secondary text-on-secondary text-xs font-semibold"
            >
              Back to Workspace
            </Link>
          </div>
        </div>

        {notice && (
          <div className="p-3 rounded-lg bg-secondary-container text-on-secondary-container text-xs font-semibold">
            {notice}
          </div>
        )}

        {tab === 'profile' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-surface-container-lowest p-6 rounded-xl shadow-sm space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-primary text-on-primary font-bold flex items-center justify-center">
                  {user?.display_name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="font-headline font-bold">{user?.display_name}</div>
                  <div className="font-data-mono text-xs text-on-surface-variant">{user?.email}</div>
                </div>
              </div>
              <div className="pt-3 border-t border-surface-container-high space-y-2">
                <div className="text-xs font-bold">Active Console Sessions ({sessions.length})</div>
                {sessions.map((s) => (
                  <div key={s.id} className="p-2.5 rounded-lg bg-surface-container-low flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold">{s.device_label}</div>
                      <div className="font-data-mono text-[11px] text-on-surface-variant">
                        {s.location_label} {s.is_current ? '• Current' : ''}
                      </div>
                    </div>
                    {!s.is_current && (
                      <button
                        type="button"
                        onClick={() => handleRevokeSession(s.id)}
                        className="text-error font-semibold hover:underline"
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 bg-surface-container-lowest p-6 rounded-xl shadow-sm space-y-5">
              <h2 className="font-headline text-lg font-bold">Display &amp; Notification Preferences</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Display Currency</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-surface-container-low text-sm"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Time Format</label>
                  <select
                    value={timeFormat}
                    onChange={(e) => setTimeFormat(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-surface-container-low text-sm"
                  >
                    <option value="24h">24-Hour Operational (20:45 IST)</option>
                    <option value="12h">12-Hour Local</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <label className="p-3 rounded-lg bg-surface-container-low flex items-center justify-between cursor-pointer">
                  <span className="font-semibold">Urgent Disruption Alerts</span>
                  <input
                    type="checkbox"
                    checked={smsAlerts}
                    onChange={(e) => setSmsAlerts(e.target.checked)}
                    className="accent-primary"
                  />
                </label>
                <label className="p-3 rounded-lg bg-surface-container-low flex items-center justify-between cursor-pointer">
                  <span className="font-semibold">Ops Webhook Summaries</span>
                  <input
                    type="checkbox"
                    checked={slackWebhook}
                    onChange={(e) => setSlackWebhook(e.target.checked)}
                    className="accent-primary"
                  />
                </label>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSavePrefs}
                  className="px-5 py-2.5 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container"
                >
                  Save Preferences
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'org' && orgData && (
          <div className="space-y-6">
            <div className="bg-surface-container-lowest p-6 rounded-xl shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-headline text-lg font-bold">Provider Adapter Tokens</h2>
                  <p className="text-xs text-on-surface-variant">
                    Manage credentials for future GDS/NDC integrations (currently running fixture adapters).
                  </p>
                </div>
                <form onSubmit={handleCreateToken} className="flex flex-wrap gap-2">
                  <input
                    placeholder="Adapter token name"
                    value={tokenName}
                    onChange={(e) => setTokenName(e.target.value)}
                    className="h-9 px-3 rounded-lg bg-surface-container-low text-xs"
                  />
                  <select
                    value={tokenScope}
                    onChange={(e) => setTokenScope(e.target.value)}
                    className="h-9 px-3 rounded-lg bg-surface-container-low text-xs"
                  >
                    <option>Read-Only Schedule Polling</option>
                    <option>Fixture Sandbox Adapter</option>
                  </select>
                  <button type="submit" className="px-3.5 h-9 rounded-lg bg-primary text-on-primary text-xs font-semibold">
                    Generate Token
                  </button>
                </form>
              </div>

              {newTokenPlain && (
                <div className="p-3 rounded-lg bg-primary-fixed text-on-primary-fixed text-xs font-data-mono">
                  New token (copy now): {newTokenPlain}
                </div>
              )}

              <div className="space-y-2">
                {orgData.tokens.map((t) => (
                  <div key={t.id} className="p-3 rounded-lg bg-surface-container-low flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold">{t.name}</span>
                      <span className="ml-2 font-data-mono text-on-surface-variant">{t.token_prefix}...</span>
                      <span className="ml-2 text-outline">({t.scope})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRevokeToken(t.id)}
                      className="text-error font-semibold hover:underline"
                    >
                      Revoke
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-surface-container-lowest p-6 rounded-xl shadow-sm space-y-3">
              <h2 className="font-headline text-lg font-bold">Organization Security &amp; Decision Audit Trail</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-container text-on-surface-variant uppercase">
                    <tr>
                      <th className="p-2.5">Timestamp</th>
                      <th className="p-2.5">Operator</th>
                      <th className="p-2.5">Action Event</th>
                      <th className="p-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-container-high">
                    {orgData.audit_logs.map((log) => (
                      <tr key={log.id}>
                        <td className="p-2.5 font-data-mono">{new Date(log.created_at).toLocaleString()}</td>
                        <td className="p-2.5 font-semibold">{log.actor_name}</td>
                        <td className="p-2.5">{log.action_event}</td>
                        <td className="p-2.5 font-semibold text-secondary">{log.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
