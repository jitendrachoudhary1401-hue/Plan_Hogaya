import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';

export function OnboardingPage() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [orgType, setOrgType] = useState(user?.tenant.org_type || 'Travel Management Company (TMC)');
  const [seatTier, setSeatTier] = useState(user?.tenant.seat_tier || '26 - 100 Triage Specialists (Tier 2)');
  const [hqCountry, setHqCountry] = useState(user?.tenant.hq_country || 'IN');
  const [timezone, setTimezone] = useState(user?.tenant.primary_timezone || 'Asia/Kolkata');
  const [autoSync, setAutoSync] = useState(user?.tenant.auto_sync_iata ?? true);

  const [weights, setWeights] = useState({
    cost: user?.tenant.settings?.weights?.cost ?? 35,
    arrival_time: user?.tenant.settings?.weights?.arrival_time ?? 45,
    minimal_connections: user?.tenant.settings?.weights?.minimal_connections ?? 60,
    comfort_parity: user?.tenant.settings?.weights?.comfort_parity ?? 50,
  });

  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'agent' | 'manager' | 'admin'>('agent');
  const [invitedList, setInvitedList] = useState<Array<{ display_name: string; email: string; role: string }>>([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleInvite = async () => {
    if (!inviteName || !inviteEmail) return;
    setSaving(true);
    try {
      await apiRequest('/org/members', {
        method: 'POST',
        body: JSON.stringify({ display_name: inviteName, email: inviteEmail, role: inviteRole }),
      });
      setInvitedList((prev) => [...prev, { display_name: inviteName, email: inviteEmail, role: inviteRole }]);
      setInviteName('');
      setInviteEmail('');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Invite failed');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAndFinish = async () => {
    setSaving(true);
    setMsg(null);
    try {
      await apiRequest('/org', {
        method: 'PATCH',
        body: JSON.stringify({
          org_type: orgType,
          seat_tier: seatTier,
          hq_country: hqCountry,
          primary_timezone: timezone,
          auto_sync_iata: autoSync,
          weights,
        }),
      });
      await refreshUser();
      setStep(4);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to save onboarding settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface py-10 px-4">
      <div className="max-w-3xl mx-auto bg-surface-container-lowest rounded-2xl shadow-md p-6 md:p-10 space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
              Organization Setup Wizard
            </span>
            <h1 className="font-headline text-2xl font-bold">{user?.tenant.name || 'Workspace Onboarding'}</h1>
          </div>
          <span className="font-data-mono text-xs bg-surface-container px-2.5 py-1 rounded">Step {step} / 4</span>
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-4 gap-2">
          {['Org Profile', 'Team & Roles', 'Algo Weights', 'Activation'].map((label, idx) => {
            const num = idx + 1;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setStep(num)}
                className={`p-2 rounded-lg text-xs font-semibold transition ${
                  step >= num ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface-variant'
                }`}
              >
                {num}. {label}
              </button>
            );
          })}
        </div>

        {msg && <div className="p-3 rounded-lg bg-error-container text-on-error-container text-xs">{msg}</div>}

        {step === 1 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Organization Type</label>
                <select
                  value={orgType}
                  onChange={(e) => setOrgType(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-surface-container-low text-sm"
                >
                  <option>Travel Management Company (TMC)</option>
                  <option>Corporate Internal Travel Operations</option>
                  <option>Regional Travel Agency</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Seat Tier</label>
                <select
                  value={seatTier}
                  onChange={(e) => setSeatTier(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-surface-container-low text-sm"
                >
                  <option>10 - 25 Triage Specialists</option>
                  <option>26 - 100 Triage Specialists (Tier 2)</option>
                  <option>100+ Enterprise Multi-Regional</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">HQ Country</label>
                <select
                  value={hqCountry}
                  onChange={(e) => setHqCountry(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-surface-container-low text-sm"
                >
                  <option value="IN">India (IN)</option>
                  <option value="US">United States (US)</option>
                  <option value="UK">United Kingdom (UK)</option>
                  <option value="SG">Singapore (SG)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Primary Timezone</label>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-surface-container-low text-sm"
                >
                  <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                  <option value="UTC">UTC</option>
                  <option value="America/New_York">America/New_York</option>
                  <option value="Europe/London">Europe/London</option>
                </select>
              </div>
            </div>
            <label className="flex items-center justify-between p-4 rounded-lg bg-surface-container-low cursor-pointer">
              <span className="text-xs font-semibold">Enable IATA schedule reference sync</span>
              <input
                type="checkbox"
                checked={autoSync}
                onChange={(e) => setAutoSync(e.target.checked)}
                className="accent-primary w-4 h-4"
              />
            </label>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-5 py-2.5 rounded-lg bg-primary text-on-primary text-xs font-semibold"
              >
                Continue to Team &amp; Roles →
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="font-headline text-lg font-bold">Invite Support Agents &amp; Managers</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
              <input
                placeholder="Full name"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                className="h-9 px-3 rounded-lg bg-surface-container-low text-xs"
              />
              <input
                placeholder="Email address"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="h-9 px-3 rounded-lg bg-surface-container-low text-xs"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as 'agent' | 'manager' | 'admin')}
                className="h-9 px-3 rounded-lg bg-surface-container-low text-xs"
              >
                <option value="agent">Travel Agent</option>
                <option value="manager">Ops Lead (Manager)</option>
                <option value="admin">Admin</option>
              </select>
              <button
                type="button"
                onClick={handleInvite}
                disabled={saving}
                className="h-9 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-xs font-semibold"
              >
                + Add Teammate
              </button>
            </div>
            {invitedList.length > 0 && (
              <div className="space-y-2">
                {invitedList.map((m) => (
                  <div key={m.email} className="p-2.5 rounded-lg bg-surface-container-low flex justify-between text-xs">
                    <span>
                      <strong>{m.display_name}</strong> ({m.email})
                    </span>
                    <span className="uppercase font-semibold text-primary">{m.role}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-between pt-2">
              <button type="button" onClick={() => setStep(1)} className="text-xs font-semibold text-on-surface-variant">
                ← Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="px-5 py-2.5 rounded-lg bg-primary text-on-primary text-xs font-semibold"
              >
                Next: Algorithm Weights →
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="font-headline text-lg font-bold">Configure Deterministic Ranking Weights</h2>
            <p className="text-xs text-on-surface-variant">
              These weights govern how recovery options are scored across your organization.
            </p>
            <div className="space-y-4 bg-surface-container-low p-5 rounded-xl">
              {(
                [
                  ['cost', 'Minimize Extra Cost Delta'],
                  ['arrival_time', 'Minimize Arrival Delay'],
                  ['minimal_connections', 'Minimize Changed Bookings'],
                  ['comfort_parity', 'Preserve Traveler Convenience'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span>{label}</span>
                    <span className="font-data-mono">{weights[key]}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={weights[key]}
                    onChange={(e) => setWeights({ ...weights, [key]: Number(e.target.value) })}
                    className="w-full accent-primary"
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-between pt-2">
              <button type="button" onClick={() => setStep(2)} className="text-xs font-semibold text-on-surface-variant">
                ← Back
              </button>
              <button
                type="button"
                onClick={handleSaveAndFinish}
                disabled={saving}
                className="px-5 py-2.5 rounded-lg bg-primary text-on-primary text-xs font-semibold"
              >
                {saving ? 'Saving...' : 'Save Weights & Activate →'}
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="text-center space-y-5 py-4">
            <div className="w-16 h-16 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-4xl">verified</span>
            </div>
            <h2 className="font-headline text-2xl font-bold">Organization Workspace Ready</h2>
            <p className="text-sm text-on-surface-variant max-w-md mx-auto">
              Your tenant settings and deterministic ranking weights are saved. Launch the Recovery Workspace to manage
              trips and disruptions.
            </p>
            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/workspace')}
                className="px-6 py-2.5 rounded-lg bg-primary text-on-primary text-xs font-semibold"
              >
                Open Recovery Workspace
              </button>
              <button
                type="button"
                onClick={() => navigate('/org-admin')}
                className="px-5 py-2.5 rounded-lg bg-surface-container-low text-on-surface text-xs font-semibold"
              >
                Open Org Admin
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
