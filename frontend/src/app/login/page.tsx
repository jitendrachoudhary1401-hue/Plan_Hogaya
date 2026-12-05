'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Lock, Plane, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { ErrorFromException } from '@/components/ui/EmptyErrorState';

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(email, password);
      router.push('/dashboard');
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
        <div className="lg:col-span-6 rounded-2xl border border-line bg-surface p-7 sm:p-10 shadow-elevated space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-line bg-elevated px-3 py-1 font-mono text-[11px] font-semibold text-sky-600 dark:text-sky-400">
              <Lock className="h-3 w-3" /> SECURE SESSION AUTH
            </div>
            <h1 className="font-headline text-2xl sm:text-3xl font-bold text-ink">
              Sign in to Plan_Hogaya
            </h1>
            <p className="text-sm text-ink-secondary">
              Access your connected journeys, disruption recovery queue, and organization workspaces.
            </p>
          </div>

          <ErrorFromException error={error} />

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1.5" htmlFor="login-email">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="priya@example.com"
                className="h-11 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1.5" htmlFor="login-password">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink outline-none focus:border-accent"
              />
            </div>

            <Button type="submit" size="lg" loading={submitting} className="w-full">
              <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <p className="text-center text-xs text-ink-secondary">
            New to Plan_Hogaya?{' '}
            <Link href="/register" className="font-semibold text-sky-600 dark:text-sky-400 hover:underline">
              Create an account
            </Link>
          </p>
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-line bg-surface/60 p-7 sm:p-10 flex flex-col justify-between gap-6 bg-telemetry-grid">
          <div className="space-y-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
              <Plane className="h-5 w-5" />
            </div>
            <h2 className="font-headline text-xl font-bold text-ink">
              Every Booking Connected. Every Disruption Covered.
            </h2>
            <p className="text-sm text-ink-secondary leading-relaxed">
              Sign in to manage multi-city itineraries across flights, trains, cabs, and hotels, review cascading
              disruption alerts, and authorize verified recovery proposals.
            </p>
          </div>

          <div className="space-y-3 rounded-xl border border-line bg-surface p-5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
              <ShieldCheck className="h-4 w-4" />
              <span>Workspace Guarantees</span>
            </div>
            <ul className="space-y-2 text-xs text-ink-secondary">
              <li>• Strict multi-tenant isolation between B2C, Agency, and Corporate data</li>
              <li>• Immutable itinerary revisions preserve every baseline and recovery change</li>
              <li>• Clear Sandbox vs Live Provider provenance badges on every quote</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
