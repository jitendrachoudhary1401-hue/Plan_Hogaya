import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { InteractiveGlobe3D } from '../components/InteractiveGlobe3D';
import { LegalTrustModal } from '../components/LegalTrustModal';
import { TiltCard3D } from '../components/TiltCard3D';
import { TrustBadge } from '../components/TrustBadge';
import { useAuth } from '../context/AuthContext';

export function PublicPortalPage() {
  const { user, demoLogin } = useAuth();
  const navigate = useNavigate();

  const [simMode, setSimMode] = useState<'delayed' | 'recovered' | 'reset'>('delayed');
  const [legalOpen, setLegalOpen] = useState(false);

  const handleLaunchDemo = async () => {
    if (!user) {
      await demoLogin();
    }
    navigate('/workspace');
  };

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-ops-grid text-slate-900 flex flex-col">
      {/* Sleek Glass Navigation Bar */}
      <header className="sticky top-0 z-40 glass-panel border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto h-16 px-4 md:px-8 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-600 to-teal-600 text-white flex items-center justify-center shadow-md">
              <span className="material-symbols-outlined text-xl">flight_takeoff</span>
            </div>
            <div>
              <span className="font-headline text-base font-bold tracking-tight block leading-none">
                Plan_Hogaya
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                Disruption Recovery Engine
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => scrollTo('demo-preview-view')}
              className="hover:text-slate-900 transition"
            >
              3D Simulator
            </button>
            <button
              type="button"
              onClick={() => scrollTo('features-view')}
              className="hover:text-slate-900 transition"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => setLegalOpen(true)}
              className="hover:text-slate-900 transition"
            >
              Trust &amp; Governance
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              to="/auth"
              className="px-3.5 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-200/60 transition"
            >
              {user ? user.display_name : 'Sign In'}
            </Link>
            <button
              type="button"
              onClick={handleLaunchDemo}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-sky-700 text-white text-sm font-semibold shadow-md transition-all hover:-translate-y-0.5"
            >
              Open Workspace
            </button>
          </div>
        </div>
      </header>

      {/* Hero + 3D Globe */}
      <section className="relative px-4 md:px-8 pt-12 pb-16 md:pt-16 md:pb-24 overflow-hidden">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6 animate-fade-up">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 border border-slate-200 shadow-xs text-xs font-semibold text-slate-700">
              <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" />
              <span>Dependency-Aware Travel Recovery</span>
            </div>

            <h1 className="font-headline text-4xl md:text-6xl font-bold tracking-tight text-slate-950 leading-[1.08]">
              Turn Travel Chaos into{' '}
              <span className="bg-gradient-to-r from-sky-600 via-blue-600 to-teal-600 bg-clip-text text-transparent">
                Clear Decisions
              </span>
            </h1>

            <p className="text-base md:text-lg text-slate-600 max-w-xl leading-relaxed">
              See how one flight delay ripples across transfers, hotels, dinners, and rail. Compare transparent
              recovery plans in seconds—simple to operate, built with full auditability.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <button
                type="button"
                onClick={handleLaunchDemo}
                className="px-6 py-3.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold shadow-lg shadow-sky-600/20 flex items-center gap-2 transition-all hover:-translate-y-0.5"
              >
                <span className="material-symbols-outlined text-xl">rocket_launch</span>
                Launch Live Workspace
              </button>
              <button
                type="button"
                onClick={() => scrollTo('demo-preview-view')}
                className="px-5 py-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold border border-slate-200 shadow-sm flex items-center gap-2 transition-all hover:-translate-y-0.5"
              >
                <span className="material-symbols-outlined text-xl text-sky-600">3d_rotation</span>
                Try 3D Scenario
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 animate-float-slow">
            <InteractiveGlobe3D mode={simMode} />
          </div>
        </div>
      </section>

      {/* Interactive 3D Scenario Simulator */}
      <section id="demo-preview-view" className="px-4 md:px-8 py-14">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-sky-700">
                Interactive Disruption Preview
              </span>
              <h2 className="font-headline text-2xl md:text-4xl font-bold text-slate-900 mt-1">
                Mumbai Arrival Cascade (#RT-8921)
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2 bg-white p-1.5 rounded-xl border border-slate-200 shadow-xs">
              <button
                type="button"
                onClick={() => setSimMode('delayed')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                  simMode === 'delayed'
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Delay +2h 15m
              </button>
              <button
                type="button"
                onClick={() => setSimMode('recovered')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                  simMode === 'recovered'
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Preview Applied Plan A
              </button>
              <button
                type="button"
                onClick={() => setSimMode('reset')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                  simMode === 'reset'
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Baseline
              </button>
            </div>
          </div>

          <div className="glass-panel rounded-3xl p-6 md:p-8 card-3d-shadow border border-white/80 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-sm font-semibold">
                <span
                  className={`w-3 h-3 rounded-full ${
                    simMode === 'delayed' ? 'bg-red-500 animate-beacon' : 'bg-teal-500'
                  }`}
                />
                <span className={simMode === 'delayed' ? 'text-red-700' : 'text-teal-700'}>
                  {simMode === 'delayed'
                    ? 'Cascading Disruption: AI-310 arrival shifted 18:30 → 20:45 IST'
                    : simMode === 'recovered'
                    ? 'Draft Recovery Plan Applied: Chauffeur & Dining synchronized'
                    : 'Healthy Baseline: All buffers verified'}
                </span>
              </div>
              <TrustBadge variant="demo" label="Synthetic Demo Data" />
            </div>

            {/* 3-Node Horizontal 3D Flow */}
            <div className="grid grid-cols-1 lg:grid-cols-11 gap-4 items-center">
              <TiltCard3D className="lg:col-span-3 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-slate-400">1. Flight</span>
                  <TrustBadge
                    variant={simMode === 'delayed' ? 'urgent' : simMode === 'recovered' ? 'estimated' : 'confirmed'}
                    label={simMode === 'delayed' ? '+135m Delay' : simMode === 'recovered' ? 'Lands 20:45' : 'On Time'}
                  />
                </div>
                <div className="font-headline text-base font-bold">Air India AI-310</div>
                <div className="font-data-mono text-xs text-slate-500">
                  DEL → BOM • {simMode === 'reset' ? '18:30 IST' : '20:45 IST'}
                </div>
              </TiltCard3D>

              <div className="lg:col-span-1 flex items-center justify-center">
                <svg width="48" height="20" viewBox="0 0 48 20" className="hidden lg:block">
                  <line
                    x1="0"
                    y1="10"
                    x2="40"
                    y2="10"
                    stroke={simMode === 'delayed' ? '#dc2626' : '#0d9488'}
                    strokeWidth="2.5"
                    className="animate-dash-flow"
                  />
                  <polygon
                    points="40,5 48,10 40,15"
                    fill={simMode === 'delayed' ? '#dc2626' : '#0d9488'}
                  />
                </svg>
              </div>

              <TiltCard3D className="lg:col-span-3 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-slate-400">2. Chauffeur</span>
                  <TrustBadge
                    variant={simMode === 'delayed' ? 'urgent' : simMode === 'recovered' ? 'estimated' : 'confirmed'}
                    label={
                      simMode === 'delayed'
                        ? 'Missed Pickup'
                        : simMode === 'recovered'
                        ? 'Shifted 21:15'
                        : '19:15 IST'
                    }
                  />
                </div>
                <div className="font-headline text-base font-bold">Blacklane BOM T2</div>
                <div className="text-xs text-slate-500">
                  {simMode === 'delayed'
                    ? 'Grace expires 20:00 (₹4,200 risk)'
                    : simMode === 'recovered'
                    ? '+₹650 est. reschedule'
                    : '30m baggage buffer healthy'}
                </div>
              </TiltCard3D>

              <div className="lg:col-span-1 flex items-center justify-center">
                <svg width="48" height="20" viewBox="0 0 48 20" className="hidden lg:block">
                  <line
                    x1="0"
                    y1="10"
                    x2="40"
                    y2="10"
                    stroke={simMode === 'delayed' ? '#dc2626' : '#0d9488'}
                    strokeWidth="2.5"
                    className="animate-dash-flow"
                  />
                  <polygon
                    points="40,5 48,10 40,15"
                    fill={simMode === 'delayed' ? '#dc2626' : '#0d9488'}
                  />
                </svg>
              </div>

              <TiltCard3D className="lg:col-span-3 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-slate-400">3. Client Dinner</span>
                  <TrustBadge
                    variant={simMode === 'delayed' ? 'at_risk' : simMode === 'recovered' ? 'estimated' : 'confirmed'}
                    label={
                      simMode === 'delayed'
                        ? 'Conflict'
                        : simMode === 'recovered'
                        ? 'In-Suite 22:15'
                        : '20:30 IST'
                    }
                  />
                </div>
                <div className="font-headline text-base font-bold">San-Qi Dining</div>
                <div className="text-xs text-slate-500">
                  {simMode === 'delayed'
                    ? 'Earliest arrival 21:45 IST'
                    : simMode === 'recovered'
                    ? 'Converted to St. Regis suite'
                    : '4 Pax VIP Table confirmed'}
                </div>
              </TiltCard3D>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-200/70">
              <div className="text-xs text-slate-600">
                Ready to edit bookings, test custom disruptions, or check Mumbai ground fares?
              </div>
              <button
                type="button"
                onClick={handleLaunchDemo}
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-sky-700 text-white text-xs font-semibold transition"
              >
                Open Full Recovery Workspace →
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Core Pillars */}
      <section id="features-view" className="px-4 md:px-8 py-12">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: 'hub',
              title: 'Connected Dependency Graph',
              desc: 'Cycle-checked links between flights, rail, transfers, hotels, and events with explicit transfer buffers.',
            },
            {
              icon: 'compare_arrows',
              title: 'Explainable Option Ranking',
              desc: 'Compare cost deltas, refunds, delay minutes, and changed bookings side-by-side with clear assumptions.',
            },
            {
              icon: 'history',
              title: 'Immutable Audit Revisions',
              desc: 'Every applied decision creates a new working revision while preserving the original baseline itinerary.',
            },
          ].map((card) => (
            <TiltCard3D
              key={card.title}
              className="bg-white p-6 rounded-2xl border border-slate-200/70 card-3d-shadow space-y-3"
            >
              <div className="w-11 h-11 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
                <span className="material-symbols-outlined text-2xl">{card.icon}</span>
              </div>
              <h3 className="font-headline text-lg font-bold text-slate-900">{card.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{card.desc}</p>
            </TiltCard3D>
          ))}
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="mt-auto border-t border-slate-200/80 bg-white/70 px-4 md:px-8 py-6">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>Plan_Hogaya — Decision-Support Prototype (Demo fixtures do not execute live bookings)</span>
          <button
            type="button"
            onClick={() => setLegalOpen(true)}
            className="font-semibold text-sky-700 hover:underline"
          >
            Trust &amp; Provenance Policy
          </button>
        </div>
      </footer>

      <LegalTrustModal open={legalOpen} onClose={() => setLegalOpen(false)} />
    </div>
  );
}
