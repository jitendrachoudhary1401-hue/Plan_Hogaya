'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Briefcase, Compass, User } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { ErrorFromException } from '@/components/ui/EmptyErrorState';

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [accountType, setAccountType] = useState<'b2c' | 'b2b_user'>('b2c');
  const [error, setError] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await register({
        email,
        password,
        full_name: fullName,
        phone: phone || undefined,
        account_type: accountType,
      });
      router.push(accountType === 'b2b_user' ? '/organizations' : '/dashboard');
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-line bg-surface p-7 sm:p-10 shadow-elevated space-y-6">
          <div>
            <h1 className="font-headline text-2xl sm:text-3xl font-bold text-ink">
              Create your Plan_Hogaya account
            </h1>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Choose your traveler or operations track. You can join organizations anytime.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              {
                id: 'b2c' as const,
                title: 'Individual Traveler (B2C)',
                desc: 'Book multi-city trips, connect legs & recover disruptions',
                Icon: User,
              },
              {
                id: 'b2b_user' as const,
                title: 'Agency / Corporate (B2B)',
                desc: 'Manage client journeys, travel policies & team roles',
                Icon: Briefcase,
              },
            ].map(({ id, title, desc, Icon }) => {
              const active = accountType === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setAccountType(id)}
                  className={`rounded-xl border p-4 text-left transition ${
                    active
                      ? 'border-sky-500 bg-sky-500/10'
                      : 'border-line bg-canvas hover:border-line-strong'
                  }`}
                >
                  <div className="flex items-center gap-2 font-headline text-sm font-bold text-ink">
                    <Icon className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                    <span>{title}</span>
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary">{desc}</p>
                </button>
              );
            })}
          </div>

          <ErrorFromException error={error} />

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-ink-secondary mb-1.5" htmlFor="reg-name">
                  Full Name
                </label>
                <input
                  id="reg-name"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Priya Sharma"
                  className="h-11 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink outline-none focus:border-accent"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-secondary mb-1.5" htmlFor="reg-phone">
                  Phone (optional)
                </label>
                <input
                  id="reg-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98201 54321"
                  className="h-11 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink outline-none focus:border-accent"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1.5" htmlFor="reg-email">
                Email Address
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="priya@example.com"
                className="h-11 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-secondary mb-1.5" htmlFor="reg-password">
                Password (min 8 characters)
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 w-full rounded-xl border border-line-strong bg-canvas px-3.5 text-sm text-ink outline-none focus:border-accent"
              />
            </div>

            <Button type="submit" size="lg" loading={submitting} className="w-full">
              <span>{submitting ? 'Creating Account...' : 'Create Account'}</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <p className="text-center text-xs text-ink-secondary">
            Already have an account?{' '}
            <Link href="/login" className="font-semibold text-sky-600 dark:text-sky-400 hover:underline">
              Sign in
            </Link>
          </p>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-line bg-surface/60 p-7 sm:p-9 space-y-6 bg-telemetry-grid">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
            <Compass className="h-5 w-5" />
          </div>
          <div className="space-y-2">
            <h2 className="font-headline text-xl font-bold text-ink">
              What unlocks immediately after signup
            </h2>
            <p className="text-sm text-ink-secondary leading-relaxed">
              Start building real connected itineraries or launch our pre-wired Delhi → Mumbai → Pune sandbox scenario
              to test cascading delay analysis and recovery execution.
            </p>
          </div>
          <div className="space-y-3 text-xs text-ink-secondary">
            <div className="rounded-xl border border-line bg-surface p-4">
              <div className="font-semibold text-ink">1. Connected Journey Builder</div>
              <p className="mt-1">Combine flights, trains, cabs, hotels, and meetings with transfer buffer alerts.</p>
            </div>
            <div className="rounded-xl border border-line bg-surface p-4">
              <div className="font-semibold text-ink">2. Recovery Command Center</div>
              <p className="mt-1">Simulate upstream delays, compare before-vs-after plans, and authorize provider updates.</p>
            </div>
            <div className="rounded-xl border border-line bg-surface p-4">
              <div className="font-semibold text-ink">3. Financial &amp; Revision Ledger</div>
              <p className="mt-1">Track payment intents, estimated vs settled refunds, and immutable trip versions.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
