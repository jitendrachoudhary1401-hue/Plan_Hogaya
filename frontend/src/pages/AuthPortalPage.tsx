import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { InteractiveGlobe3D } from '../components/InteractiveGlobe3D';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';

type AuthView = 'signin' | 'signup' | 'forgot' | 'verify';

export function AuthPortalPage() {
  const { login, demoLogin, signup } = useAuth();
  const navigate = useNavigate();

  const [view, setView] = useState<AuthView>('signin');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [email, setEmail] = useState('sarah.jenkins@horizontravel.com');
  const [password, setPassword] = useState('ResolveTrip2026!');
  const [showPwd, setShowPwd] = useState(false);

  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupOrg, setSignupOrg] = useState('');
  const [signupTz, setSignupTz] = useState('Asia/Kolkata');
  const [signupPwd, setSignupPwd] = useState('');

  const [forgotEmail, setForgotEmail] = useState('sarah.jenkins@horizontravel.com');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      await login(email, password);
      navigate('/workspace');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoSignIn = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await demoLogin();
      navigate('/workspace');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Demo sign in failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      await signup({
        display_name: signupName,
        email: signupEmail,
        organization_name: signupOrg,
        primary_timezone: signupTz,
        password: signupPwd,
      });
      setView('verify');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Signup failed');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyEmail = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await apiRequest('/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ email: signupEmail || email }),
      });
      navigate('/onboarding');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setBusy(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await apiRequest<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: forgotEmail }),
      });
      setInfoMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Reset request failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCommitNewPassword = async () => {
    if (newPwd !== confirmPwd || newPwd.length < 8) {
      setErrorMsg('Passwords must match and be at least 8 characters.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email: forgotEmail, new_password: newPwd }),
      });
      setInfoMsg('Passphrase updated. You may now sign in.');
      setView('signin');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update password');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-ops-grid flex flex-col justify-center py-8 px-4">
      <div className="max-w-5xl mx-auto w-full space-y-6 animate-fade-up">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-600 to-teal-600 text-white flex items-center justify-center shadow-md">
              <span className="material-symbols-outlined">flight_takeoff</span>
            </div>
            <span className="font-headline text-lg font-bold text-slate-900">Plan_Hogaya</span>
          </Link>
          <Link to="/" className="text-xs font-semibold text-slate-600 hover:text-slate-900">
            ← Back to Home
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Form Card */}
          <div className="lg:col-span-6 glass-panel p-8 rounded-3xl card-3d-shadow border border-white flex flex-col justify-between gap-6">
            <div>
              <div className="flex gap-2 mb-6 bg-slate-100 p-1 rounded-xl">
                {(
                  [
                    ['signin', 'Sign In'],
                    ['signup', 'Create Workspace'],
                    ['forgot', 'Reset Access'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setInfoMsg(null);
                      setView(key);
                    }}
                    className={`flex-1 py-2 rounded-lg text-xs font-semibold transition ${
                      view === key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {errorMsg && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                  {errorMsg}
                </div>
              )}
              {infoMsg && (
                <div className="mb-4 p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold">
                  {infoMsg}
                </div>
              )}

              {view === 'signin' && (
                <form onSubmit={handleSignIn} className="space-y-4">
                  <h1 className="font-headline text-2xl font-bold">Welcome back</h1>
                  <div>
                    <label className="block text-xs font-semibold mb-1" htmlFor="login-email">
                      Email
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl bg-white border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-sky-500/30"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1" htmlFor="login-password">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPwd ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full h-11 px-3.5 pr-10 rounded-xl bg-white border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-sky-500/30"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwd(!showPwd)}
                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-700"
                        aria-label="Toggle password"
                      >
                        <span className="material-symbols-outlined text-lg">
                          {showPwd ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 rounded-xl bg-slate-900 hover:bg-sky-700 text-white text-sm font-semibold shadow-md transition"
                  >
                    {busy ? 'Signing in...' : 'Sign In'}
                  </button>
                </form>
              )}

              {view === 'signup' && (
                <form onSubmit={handleSignUp} className="space-y-3.5">
                  <h2 className="font-headline text-2xl font-bold">Create Organization</h2>
                  <input
                    required
                    placeholder="Your full name"
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl bg-white border border-slate-200 text-sm"
                  />
                  <input
                    type="email"
                    required
                    placeholder="Work email"
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl bg-white border border-slate-200 text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      required
                      placeholder="Organization name"
                      value={signupOrg}
                      onChange={(e) => setSignupOrg(e.target.value)}
                      className="h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm"
                    />
                    <select
                      value={signupTz}
                      onChange={(e) => setSignupTz(e.target.value)}
                      className="h-10 px-3 rounded-xl bg-white border border-slate-200 text-sm"
                    >
                      <option value="Asia/Kolkata">Asia/Kolkata</option>
                      <option value="UTC">UTC</option>
                      <option value="America/New_York">America/New_York</option>
                      <option value="Europe/London">Europe/London</option>
                    </select>
                  </div>
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="Password (min 8 chars)"
                    value={signupPwd}
                    onChange={(e) => setSignupPwd(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl bg-white border border-slate-200 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold shadow-md"
                  >
                    {busy ? 'Provisioning...' : 'Create Workspace'}
                  </button>
                </form>
              )}

              {view === 'verify' && (
                <div className="text-center py-6 space-y-4">
                  <span className="material-symbols-outlined text-4xl text-sky-600">mark_email_read</span>
                  <h2 className="font-headline text-xl font-bold">Verify Email</h2>
                  <p className="text-xs text-slate-600">Confirm {signupEmail || email} to enter setup.</p>
                  <button
                    type="button"
                    onClick={handleVerifyEmail}
                    className="px-6 py-2.5 rounded-xl bg-teal-600 text-white text-xs font-semibold"
                  >
                    Verify &amp; Continue →
                  </button>
                </div>
              )}

              {view === 'forgot' && (
                <div className="space-y-4">
                  <h2 className="font-headline text-xl font-bold">Reset Password</h2>
                  <form onSubmit={handleForgotSubmit} className="space-y-2.5">
                    <input
                      type="email"
                      required
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      className="w-full h-10 px-3.5 rounded-xl bg-white border border-slate-200 text-sm"
                    />
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                    >
                      Request Reset
                    </button>
                  </form>
                  <div className="pt-3 border-t border-slate-200 space-y-2.5">
                    <input
                      type="password"
                      placeholder="New password"
                      value={newPwd}
                      onChange={(e) => setNewPwd(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs"
                    />
                    <input
                      type="password"
                      placeholder="Confirm password"
                      value={confirmPwd}
                      onChange={(e) => setConfirmPwd(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleCommitNewPassword}
                      className="w-full py-2 rounded-lg bg-teal-600 text-white text-xs font-semibold"
                    >
                      Apply New Password
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-slate-900 text-white flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold">1-Click Evaluation</div>
                <div className="text-[11px] text-slate-300">Open pre-seeded Mumbai &amp; London cases</div>
              </div>
              <button
                type="button"
                onClick={handleDemoSignIn}
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold shrink-0 transition"
              >
                Demo Agent →
              </button>
            </div>
          </div>

          {/* Right 3D Globe Showcase */}
          <div className="lg:col-span-6 flex flex-col justify-center">
            <InteractiveGlobe3D />
          </div>
        </div>
      </div>
    </div>
  );
}
