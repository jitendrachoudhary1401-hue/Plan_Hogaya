import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FareEstimatorDrawer } from '../components/FareEstimatorDrawer';
import { InteractiveGlobe3D } from '../components/InteractiveGlobe3D';
import { TelemetryRing } from '../components/TelemetryRing';
import { TiltCard3D } from '../components/TiltCard3D';
import { TrustBadge } from '../components/TrustBadge';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { formatMinorCurrency, formatShortTime, formatZonedDateTime } from '../lib/format';
import type { RecoveryOption, TripDetail, TripSummary } from '../types/api';

type WorkspaceTab = 'overview' | 'cases' | 'itinerary' | 'impact' | 'options' | 'review';

export function WorkspacePage() {
  const { user, logout } = useAuth();

  const [tab, setTab] = useState<WorkspaceTab>('overview');
  const [trips, setTrips] = useState<TripSummary[]>([]);
  const [activeTripId, setActiveTripId] = useState<string | null>(null);
  const [tripDetail, setTripDetail] = useState<TripDetail | null>(null);
  const [selectedOption, setSelectedOption] = useState<RecoveryOption | null>(null);

  const [loading, setLoading] = useState(true);
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [fareOpen, setFareOpen] = useState(false);

  const [caseSearch, setCaseSearch] = useState('');
  const [caseStatusFilter, setCaseStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'recommended' | 'cost' | 'speed' | 'least_change'>('recommended');
  const [avoidCancels, setAvoidCancels] = useState(false);
  const [maxExtraCost, setMaxExtraCost] = useState('');
  const [noOptionReasons, setNoOptionReasons] = useState<string[]>([]);

  const [travelerAck, setTravelerAck] = useState(true);
  const [decisionNotes, setDecisionNotes] = useState('');

  const [showCreateTrip, setShowCreateTrip] = useState(false);
  const [newTripForm, setNewTripForm] = useState({
    traveler_label: '',
    traveler_role: 'Corporate Traveler',
    start_date: '2026-12-05',
    end_date: '2026-12-06',
    display_timezone: 'Asia/Kolkata',
    currency: 'INR',
  });

  const [showAddBooking, setShowAddBooking] = useState(false);
  const [newBooking, setNewBooking] = useState({
    kind: 'transfer' as const,
    title: '',
    provider_name: '',
    starts_at: '',
    ends_at: '',
    timezone: 'Asia/Kolkata',
    estimated_price_minor: '',
    cancellation_policy: '',
  });

  const [showAddDep, setShowAddDep] = useState(false);
  const [newDep, setNewDep] = useState({
    predecessor_booking_id: '',
    successor_booking_id: '',
    relationship_type: 'transfer' as const,
    minimum_buffer_minutes: '15',
    transfer_duration_minutes: '30',
    label: '',
  });

  const [showReportDisruption, setShowReportDisruption] = useState(false);
  const [disruptionForm, setDisruptionForm] = useState({
    booking_id: '',
    type: 'delay' as const,
    severity: 'high' as const,
    estimated_delay_minutes: '90',
    description: '',
    source_type: 'agent',
    confidence: '0.9',
  });

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 5000);
  };

  const fetchTrips = useCallback(
    async (preferredId?: string) => {
      const res = await apiRequest<{ trips: TripSummary[] }>('/trips');
      setTrips(res.trips);
      if (res.trips.length > 0) {
        const nextId =
          preferredId && res.trips.some((t) => t.id === preferredId)
            ? preferredId
            : activeTripId && res.trips.some((t) => t.id === activeTripId)
            ? activeTripId
            : res.trips[0].id;
        setActiveTripId(nextId);
        return nextId;
      }
      setActiveTripId(null);
      setTripDetail(null);
      return null;
    },
    [activeTripId]
  );

  const fetchTripDetail = useCallback(async (tripId: string) => {
    const detail = await apiRequest<TripDetail>(`/trips/${tripId}`);
    setTripDetail(detail);
    const latestDisruption = detail.disruptions[0];
    if (latestDisruption?.recovery_options?.length) {
      const activeOpt =
        latestDisruption.recovery_options.find((o) => o.status === 'proposed') ||
        latestDisruption.recovery_options[0];
      setSelectedOption(activeOpt);
    } else {
      setSelectedOption(null);
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const id = await fetchTrips();
      if (id) await fetchTripDetail(id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load workspace');
    } finally {
      setLoading(false);
    }
  }, [fetchTrips, fetchTripDetail]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openTrip = async (tripId: string, targetTab: WorkspaceTab = 'itinerary') => {
    setActiveTripId(tripId);
    setNoOptionReasons([]);
    await fetchTripDetail(tripId);
    setTab(targetTab);
  };

  const handleResetDemo = async () => {
    setBusyMsg('Resetting demo scenarios...');
    try {
      const res = await apiRequest<{ primary_trip_id: string }>('/demo-scenarios/reset', { method: 'POST' });
      await fetchTrips(res.primary_trip_id);
      await fetchTripDetail(res.primary_trip_id);
      setNoOptionReasons([]);
      showNotice('Workspace restored to baseline demo scenarios.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Reset failed');
    } finally {
      setBusyMsg(null);
    }
  };

  const handleLoadScenario = async (key: string) => {
    setBusyMsg(`Loading scenario...`);
    try {
      const res = await apiRequest<{ trip_id: string }>(`/demo-scenarios/${key}/load`, { method: 'POST' });
      await fetchTrips(res.trip_id);
      await fetchTripDetail(res.trip_id);
      setTab('itinerary');
      showNotice('Demo scenario loaded.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load scenario');
    } finally {
      setBusyMsg(null);
    }
  };

  const handleCreateTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const res = await apiRequest<{ trip: { id: string } }>('/trips', {
        method: 'POST',
        body: JSON.stringify({ ...newTripForm, bookings: [] }),
      });
      setShowCreateTrip(false);
      setNewTripForm({ ...newTripForm, traveler_label: '' });
      await fetchTrips(res.trip.id);
      await fetchTripDetail(res.trip.id);
      setTab('itinerary');
      showNotice('New trip created.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create trip');
    }
  };

  const handleAddBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tripDetail) return;
    setErrorMsg(null);
    try {
      await apiRequest(`/trips/${tripDetail.trip.id}/bookings`, {
        method: 'POST',
        body: JSON.stringify({
          kind: newBooking.kind,
          title: newBooking.title,
          provider_name: newBooking.provider_name || null,
          starts_at: newBooking.starts_at ? new Date(newBooking.starts_at).toISOString() : null,
          ends_at: newBooking.ends_at ? new Date(newBooking.ends_at).toISOString() : null,
          timezone: newBooking.timezone || null,
          estimated_price_minor: newBooking.estimated_price_minor
            ? Math.round(Number(newBooking.estimated_price_minor) * 100)
            : null,
          currency: tripDetail.trip.currency,
          cancellation_policy: newBooking.cancellation_policy || null,
          source_type: 'manual',
        }),
      });
      setShowAddBooking(false);
      setNewBooking({ ...newBooking, title: '', provider_name: '', starts_at: '', ends_at: '' });
      await fetchTripDetail(tripDetail.trip.id);
      showNotice('Booking added.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add booking');
    }
  };

  const handleAddDependency = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tripDetail) return;
    setErrorMsg(null);
    try {
      await apiRequest(`/trips/${tripDetail.trip.id}/dependencies`, {
        method: 'POST',
        body: JSON.stringify({
          predecessor_booking_id: newDep.predecessor_booking_id,
          successor_booking_id: newDep.successor_booking_id,
          relationship_type: newDep.relationship_type,
          minimum_buffer_minutes: Number(newDep.minimum_buffer_minutes) || 0,
          transfer_duration_minutes: newDep.transfer_duration_minutes
            ? Number(newDep.transfer_duration_minutes)
            : null,
          label: newDep.label,
        }),
      });
      setShowAddDep(false);
      setNewDep({ ...newDep, label: '' });
      await fetchTripDetail(tripDetail.trip.id);
      showNotice('Dependency link added.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to link bookings');
    }
  };

  const handleReportDisruption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tripDetail) return;
    setErrorMsg(null);
    try {
      await apiRequest(`/trips/${tripDetail.trip.id}/disruptions`, {
        method: 'POST',
        body: JSON.stringify({
          booking_id: disruptionForm.booking_id || null,
          type: disruptionForm.type,
          severity: disruptionForm.severity,
          estimated_delay_minutes: disruptionForm.estimated_delay_minutes
            ? Number(disruptionForm.estimated_delay_minutes)
            : null,
          description: disruptionForm.description,
          source_type: disruptionForm.source_type,
          confidence: Number(disruptionForm.confidence) || 0.9,
        }),
      });
      setShowReportDisruption(false);
      await fetchTripDetail(tripDetail.trip.id);
      await fetchTrips(tripDetail.trip.id);
      setTab('impact');
      showNotice('Disruption analyzed across connected bookings.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to analyze disruption');
    }
  };

  const handleGenerateOptions = async (
    customSort: 'recommended' | 'cost' | 'speed' | 'least_change' = sortBy
  ) => {
    if (!tripDetail || !tripDetail.disruptions[0]) return;
    setErrorMsg(null);
    setNoOptionReasons([]);
    try {
      const res = await apiRequest<{
        status: string;
        rejected_reasons: string[];
        recovery_options: RecoveryOption[];
      }>(`/trips/${tripDetail.trip.id}/recovery-options`, {
        method: 'POST',
        body: JSON.stringify({
          disruption_id: tripDetail.disruptions[0].id,
          sort_by: customSort,
          avoid_cancellations: avoidCancels,
          max_extra_cost_minor: maxExtraCost ? Math.round(Number(maxExtraCost) * 100) : null,
        }),
      });
      if (res.status === 'no_feasible_options') {
        setNoOptionReasons(res.rejected_reasons);
      }
      await fetchTripDetail(tripDetail.trip.id);
      setTab('options');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate recovery options');
    }
  };

  const handleDismissOption = async (optionId: string) => {
    if (!tripDetail) return;
    await apiRequest(`/trips/${tripDetail.trip.id}/recovery-options/${optionId}/dismiss`, {
      method: 'POST',
    });
    await fetchTripDetail(tripDetail.trip.id);
    showNotice('Option dismissed.');
  };

  const handleMarkManualReview = async () => {
    if (!tripDetail) return;
    await apiRequest(`/trips/${tripDetail.trip.id}/manual-review`, {
      method: 'POST',
      body: JSON.stringify({
        disruption_id: tripDetail.disruptions[0]?.id || null,
        reason: 'Escalated by agent for manual provider verification.',
      }),
    });
    await fetchTripDetail(tripDetail.trip.id);
    await fetchTrips(tripDetail.trip.id);
    showNotice('Trip marked for manual verification.');
  };

  const handleApplyDecision = async () => {
    if (!tripDetail || !tripDetail.disruptions[0] || !selectedOption) return;
    setBusyMsg('Applying decision to working itinerary...');
    setErrorMsg(null);
    try {
      const idemKey = `apply-${tripDetail.trip.id}-${selectedOption.id}-${Date.now()}`;
      await apiRequest(`/trips/${tripDetail.trip.id}/decisions`, {
        method: 'POST',
        body: JSON.stringify({
          disruption_id: tripDetail.disruptions[0].id,
          recovery_option_id: selectedOption.id,
          traveler_acknowledged: travelerAck,
          notes: decisionNotes || 'Confirmed working itinerary update.',
          idempotency_key: idemKey,
        }),
      });
      await fetchTripDetail(tripDetail.trip.id);
      await fetchTrips(tripDetail.trip.id);
      showNotice('Revision saved! Original plan preserved in audit history.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to apply decision');
    } finally {
      setBusyMsg(null);
    }
  };

  const latestDisruption = tripDetail?.disruptions[0] || null;
  const activeOptions = useMemo(
    () => (latestDisruption?.recovery_options || []).filter((o) => o.status !== 'stale' && o.status !== 'dismissed'),
    [latestDisruption]
  );

  const filteredTrips = useMemo(() => {
    return trips.filter((t) => {
      const matchStatus = caseStatusFilter === 'all' || t.status === caseStatusFilter;
      const q = caseSearch.trim().toLowerCase();
      const matchSearch =
        !q ||
        t.case_code.toLowerCase().includes(q) ||
        t.traveler_label.toLowerCase().includes(q) ||
        (t.latest_disruption?.description || '').toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [trips, caseSearch, caseStatusFilter]);

  const bookingsById = useMemo(() => {
    const map = new Map<string, NonNullable<typeof tripDetail>['bookings'][number]>();
    tripDetail?.bookings.forEach((b) => map.set(b.id, b));
    return map;
  }, [tripDetail]);

  const completedCount = trips.filter((t) => t.status === 'completed').length;
  const resolutionPct = trips.length ? Math.round((completedCount / trips.length) * 100) : 0;
  const isTripStep = tab === 'itinerary' || tab === 'impact' || tab === 'options' || tab === 'review';

  return (
    <div className="min-h-screen bg-ops-grid text-slate-900 flex flex-col lg:flex-row">
      {/* Sleek Navigation Rail */}
      <aside className="w-full lg:w-64 glass-panel border-b lg:border-b-0 lg:border-r border-slate-200/80 p-5 flex flex-col justify-between shrink-0">
        <div className="space-y-6">
          <Link to="/" className="flex items-center gap-3 px-1">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-600 to-teal-600 text-white flex items-center justify-center shadow-md">
              <span className="material-symbols-outlined text-lg">flight_takeoff</span>
            </div>
            <div>
              <div className="font-headline text-base font-bold leading-none">Plan_Hogaya</div>
              <div className="text-[11px] font-medium text-slate-500 mt-0.5">Recovery Console</div>
            </div>
          </Link>

          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto">
            {(
              [
                ['overview', 'grid_view', 'Dashboard'],
                ['cases', 'cases', `Trips (${trips.length})`],
                ['itinerary', 'account_tree', 'Active Trip'],
              ] as const
            ).map(([key, icon, label]) => {
              const active = key === 'itinerary' ? isTripStep : tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition-all ${
                    active
                      ? 'bg-slate-900 text-white shadow-md'
                      : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900'
                  }`}
                >
                  <span className="material-symbols-outlined text-[19px]">{icon}</span>
                  <span>{label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setFareOpen(true)}
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 whitespace-nowrap transition"
            >
              <span className="material-symbols-outlined text-[19px] text-sky-600">local_taxi</span>
              <span>Mumbai Fares</span>
            </button>
          </nav>
        </div>

        <div className="hidden lg:flex flex-col gap-2 pt-5 border-t border-slate-200/80">
          <div className="px-2 py-1">
            <div className="text-xs font-bold text-slate-900">{user?.display_name}</div>
            <div className="text-[11px] text-slate-500 truncate">{user?.tenant.name}</div>
          </div>
          <Link
            to="/org-admin"
            className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/60 flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-base">settings</span>
            Org Weights &amp; Audit
          </Link>
          <button
            type="button"
            onClick={logout}
            className="px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2 text-left"
          >
            <span className="material-symbols-outlined text-base">logout</span>
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Canvas */}
      <main className="flex-1 p-4 md:p-8 max-w-[1360px] w-full mx-auto space-y-6">
        {/* Clean Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-2xl md:text-3xl font-bold text-slate-950">
              {tab === 'overview'
                ? 'Operations Overview'
                : tab === 'cases'
                ? 'Trips & Cases'
                : tripDetail
                ? `${tripDetail.trip.case_code} — ${tripDetail.trip.traveler_label}`
                : 'Recovery Workspace'}
            </h1>
            <p className="text-xs md:text-sm text-slate-500 mt-0.5">
              {tripDetail
                ? `Timezone: ${tripDetail.trip.display_timezone} • Working itinerary decision-support`
                : 'Select or create a trip to begin'}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowCreateTrip(true)}
              className="px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold shadow-xs flex items-center gap-1.5 transition"
            >
              <span className="material-symbols-outlined text-base">add</span> New Trip
            </button>
            <button
              type="button"
              onClick={handleResetDemo}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-sky-700 text-white text-xs font-semibold shadow-sm flex items-center gap-1.5 transition"
            >
              <span className="material-symbols-outlined text-base">restart_alt</span> Reset Demo
            </button>
          </div>
        </div>

        {/* Simple 4-Step Flow Switcher when inside a trip */}
        {isTripStep && tripDetail && (
          <div className="glass-panel p-1.5 rounded-2xl border border-slate-200/80 grid grid-cols-2 sm:grid-cols-4 gap-1.5 shadow-xs">
            {(
              [
                ['itinerary', '1. Itinerary & Graph'],
                ['impact', '2. Impact Cascade'],
                ['options', '3. Recovery Options'],
                ['review', '4. Apply & History'],
              ] as const
            ).map(([stepKey, label]) => (
              <button
                key={stepKey}
                type="button"
                onClick={() => setTab(stepKey)}
                className={`py-2.5 px-3 rounded-xl text-xs font-semibold transition-all ${
                  tab === stepKey
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center justify-between">
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg(null)} className="underline ml-3">
              Dismiss
            </button>
          </div>
        )}

        {busyMsg && (
          <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-xs font-semibold">
            {busyMsg}
          </div>
        )}

        {toast && (
          <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl bg-slate-900 text-white shadow-2xl text-xs font-semibold flex items-center gap-2 animate-fade-up">
            <span className="material-symbols-outlined text-teal-400 text-lg">check_circle</span>
            <span>{toast}</span>
          </div>
        )}

        {loading ? (
          <div className="p-16 text-center text-sm text-slate-500">Loading recovery workspace...</div>
        ) : (
          <>
            {/* OVERVIEW DASHBOARD */}
            {tab === 'overview' && (
              <div className="space-y-6 animate-fade-up">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <TiltCard3D className="p-5 rounded-2xl bg-white border border-slate-200/70 card-3d-shadow">
                    <div className="text-xs font-semibold text-slate-500">Active Trips</div>
                    <div className="font-headline text-3xl font-bold mt-1">{trips.length}</div>
                  </TiltCard3D>
                  <TiltCard3D className="p-5 rounded-2xl bg-white border border-slate-200/70 card-3d-shadow">
                    <div className="text-xs font-semibold text-slate-500">Open Disruptions</div>
                    <div className="font-headline text-3xl font-bold text-red-600 mt-1">
                      {trips.filter((t) => t.status === 'active' && t.latest_disruption).length}
                    </div>
                  </TiltCard3D>
                  <TiltCard3D className="p-5 rounded-2xl bg-white border border-slate-200/70 card-3d-shadow">
                    <div className="text-xs font-semibold text-slate-500">Schedule Warnings</div>
                    <div className="font-headline text-3xl font-bold text-amber-600 mt-1">
                      {trips.reduce((sum, t) => sum + t.warning_count, 0)}
                    </div>
                  </TiltCard3D>
                  <TiltCard3D className="p-5 rounded-2xl bg-white border border-slate-200/70 card-3d-shadow">
                    <div className="text-xs font-semibold text-slate-500">Resolved Cases</div>
                    <div className="font-headline text-3xl font-bold text-teal-600 mt-1">{completedCount}</div>
                  </TiltCard3D>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                  <div className="lg:col-span-7">
                    <InteractiveGlobe3D mode={tripDetail?.trip.status === 'completed' ? 'recovered' : 'delayed'} />
                  </div>
                  <div className="lg:col-span-5 bg-white p-6 rounded-3xl border border-slate-200/70 card-3d-shadow flex flex-col justify-between gap-5">
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="font-headline text-base font-bold">Live Health</h3>
                        <span className="w-2.5 h-2.5 rounded-full bg-teal-500 animate-pulse" />
                      </div>
                      <div className="flex items-center justify-around py-6">
                        <TelemetryRing percent={94} label="Graph Integrity" colorClass="text-sky-600" />
                        <TelemetryRing percent={Math.max(33, resolutionPct)} label="Resolved" colorClass="text-teal-600" />
                      </div>
                    </div>

                    {tripDetail && (
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-sky-700">{tripDetail.trip.case_code}</span>
                          <TrustBadge
                            variant={tripDetail.trip.status === 'completed' ? 'confirmed' : 'urgent'}
                            label={tripDetail.trip.status === 'completed' ? 'Resolved' : 'Needs Review'}
                          />
                        </div>
                        <p className="text-xs text-slate-600">
                          {latestDisruption?.description || 'Ready for inspection.'}
                        </p>
                        <button
                          type="button"
                          onClick={() => setTab('options')}
                          className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition"
                        >
                          Compare Recovery Options →
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* 1-Click Scenario Loader */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    ['mumbai_arrival', 'Mumbai AI-310 Delay (+135m)', 'Priya Sharma • 5 connected legs'],
                    ['london_fog', 'London LHR Fog Hold (+45m)', 'David Chen • LHR → JFK + transfer'],
                    ['singapore_resolved', 'Frankfurt Gate Shift (Resolved)', 'Helena Vance • Audit revision history'],
                  ].map(([key, title, desc]) => (
                    <TiltCard3D
                      key={key}
                      intensity={5}
                      className="p-5 rounded-2xl bg-white border border-slate-200/70 card-3d-shadow flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="font-headline text-sm font-bold">{title}</div>
                        <p className="text-xs text-slate-500 mt-1">{desc}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleLoadScenario(key)}
                        className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-900 hover:text-white text-xs font-semibold text-left transition"
                      >
                        Load Scenario →
                      </button>
                    </TiltCard3D>
                  ))}
                </div>
              </div>
            )}

            {/* CASES LIST */}
            {tab === 'cases' && (
              <div className="bg-white p-6 rounded-3xl border border-slate-200/70 card-3d-shadow space-y-5 animate-fade-up">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-headline text-lg font-bold">All Trips</h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={caseSearch}
                      onChange={(e) => setCaseSearch(e.target.value)}
                      placeholder="Search traveler or case..."
                      className="h-9 px-3 rounded-xl bg-slate-100 text-xs outline-none"
                    />
                    <select
                      value={caseStatusFilter}
                      onChange={(e) => setCaseStatusFilter(e.target.value)}
                      className="h-9 px-3 rounded-xl bg-slate-100 text-xs"
                    >
                      <option value="all">All Statuses</option>
                      <option value="active">Active</option>
                      <option value="completed">Completed</option>
                      <option value="manual_review">Manual Review</option>
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 uppercase text-[11px]">
                      <tr>
                        <th className="p-3">Case</th>
                        <th className="p-3">Traveler</th>
                        <th className="p-3">Dates</th>
                        <th className="p-3">Disruption</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredTrips.map((t) => (
                        <tr key={t.id} className="hover:bg-slate-50/80 transition">
                          <td className="p-3 font-data-mono font-bold text-sky-700">{t.case_code}</td>
                          <td className="p-3 font-semibold">{t.traveler_label}</td>
                          <td className="p-3 font-data-mono text-[11px] text-slate-500">
                            {t.start_date} → {t.end_date}
                          </td>
                          <td className="p-3 text-slate-600">{t.latest_disruption?.description || 'None'}</td>
                          <td className="p-3">
                            <TrustBadge
                              variant={t.status === 'completed' ? 'confirmed' : 'at_risk'}
                              label={t.status.replace('_', ' ')}
                            />
                          </td>
                          <td className="p-3 text-right">
                            <button
                              type="button"
                              onClick={() => openTrip(t.id)}
                              className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-sky-700 transition"
                            >
                              Open
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* STEP 1: ITINERARY & DEPENDENCY GRAPH */}
            {tab === 'itinerary' && tripDetail && (
              <div className="space-y-6 animate-fade-up">
                <div className="bg-white p-5 rounded-2xl border border-slate-200/70 card-3d-shadow flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="font-headline text-lg font-bold">{tripDetail.trip.traveler_label}</div>
                    <div className="text-xs text-slate-500">{tripDetail.trip.policy_summary || 'Standard policy'}</div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddBooking(true)}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold transition"
                    >
                      + Booking
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNewDep((p) => ({
                          ...p,
                          predecessor_booking_id: tripDetail.bookings[0]?.id || '',
                          successor_booking_id: tripDetail.bookings[1]?.id || '',
                        }));
                        setShowAddDep(true);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold transition"
                    >
                      + Link Edge
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDisruptionForm((p) => ({ ...p, booking_id: tripDetail.bookings[0]?.id || '' }));
                        setShowReportDisruption(true);
                      }}
                      className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-sm flex items-center gap-1.5 transition"
                    >
                      <span className="material-symbols-outlined text-base">crisis_alert</span>
                      Report Disruption
                    </button>
                  </div>
                </div>

                {tripDetail.warnings.length > 0 && (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-1">
                    <div className="text-xs font-bold text-amber-800">Schedule Buffer Warnings</div>
                    {tripDetail.warnings.map((w) => (
                      <div key={w.dependency_id} className="text-xs text-amber-900">
                        {w.title}: {w.reason}
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {tripDetail.bookings.map((b, idx) => (
                    <TiltCard3D
                      key={b.id}
                      intensity={6}
                      className={`p-5 rounded-2xl bg-white border border-slate-200/80 card-3d-shadow border-t-4 flex flex-col justify-between gap-3 ${
                        b.status === 'disrupted' || b.status === 'cancelled'
                          ? 'border-t-red-500'
                          : 'border-t-teal-500'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-bold uppercase text-slate-400">
                            #{idx + 1} • {b.kind}
                          </span>
                          <TrustBadge
                            variant={
                              b.status === 'disrupted' || b.status === 'cancelled'
                                ? 'urgent'
                                : b.source_type === 'demo'
                                ? 'demo'
                                : 'confirmed'
                            }
                            label={b.status}
                          />
                        </div>
                        <h3 className="font-headline text-sm font-bold text-slate-900">{b.title}</h3>
                        <div className="text-xs text-slate-500 mt-1.5 space-y-0.5">
                          <div>Start: {formatZonedDateTime(b.starts_at, b.timezone || tripDetail.trip.display_timezone)}</div>
                          <div>End: {formatZonedDateTime(b.ends_at, b.timezone || tripDetail.trip.display_timezone)}</div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                        <span className="text-slate-500">{b.provider_name || 'Manual'}</span>
                        <span className="font-data-mono font-bold">
                          {formatMinorCurrency(b.estimated_price_minor, b.currency || tripDetail.trip.currency)}
                        </span>
                      </div>
                    </TiltCard3D>
                  ))}
                </div>

                {/* Animated Edges */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200/70 card-3d-shadow space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-headline text-sm font-bold">Connected Dependency Graph</h3>
                    {latestDisruption && (
                      <button
                        type="button"
                        onClick={() => setTab('impact')}
                        className="text-xs font-semibold text-sky-700 hover:underline"
                      >
                        Next: View Impact Cascade →
                      </button>
                    )}
                  </div>
                  <div className="space-y-2">
                    {tripDetail.dependencies.map((dep) => (
                      <div
                        key={dep.id}
                        className="p-3 rounded-xl bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">
                            {bookingsById.get(dep.predecessor_booking_id)?.title}
                          </span>
                          <svg width="32" height="12" viewBox="0 0 32 12">
                            <line
                              x1="0"
                              y1="6"
                              x2="26"
                              y2="6"
                              stroke="#0284c7"
                              strokeWidth="2"
                              className="animate-dash-flow"
                            />
                            <polygon points="26,2 32,6 26,10" fill="#0284c7" />
                          </svg>
                          <span className="font-semibold">
                            {bookingsById.get(dep.successor_booking_id)?.title}
                          </span>
                        </div>
                        <span className="font-data-mono text-[11px] text-slate-500">
                          buffer {dep.minimum_buffer_minutes}m
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: IMPACT CASCADE */}
            {tab === 'impact' && tripDetail && (
              <div className="space-y-5 animate-fade-up">
                {!latestDisruption ? (
                  <div className="bg-white p-12 rounded-3xl text-center space-y-3">
                    <h3 className="font-headline text-lg font-bold">No Disruption Reported</h3>
                    <button
                      type="button"
                      onClick={() => setTab('itinerary')}
                      className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold"
                    >
                      Return to Itinerary
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="bg-white p-5 rounded-2xl border border-slate-200/70 card-3d-shadow flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <TrustBadge variant="urgent" label={latestDisruption.type.toUpperCase()} />
                        <h2 className="font-headline text-lg font-bold mt-1.5">{latestDisruption.description}</h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleGenerateOptions()}
                        className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shadow-sm transition"
                      >
                        Next: Compare Recovery Options →
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {latestDisruption.findings.map((f) => {
                        const b = bookingsById.get(f.booking_id);
                        return (
                          <TiltCard3D
                            key={f.id}
                            intensity={5}
                            className="bg-white p-5 rounded-2xl border border-slate-200/70 card-3d-shadow space-y-2.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold uppercase text-slate-400">
                                {f.impact_type} Impact
                              </span>
                              <TrustBadge
                                variant={
                                  f.impact_type === 'unknown'
                                    ? 'needs_verification'
                                    : f.impact_type === 'safe'
                                    ? 'confirmed'
                                    : f.impact_type === 'at_risk'
                                    ? 'at_risk'
                                    : 'urgent'
                                }
                                label={
                                  f.impact_type === 'unknown' ? 'Needs Verification' : f.severity.toUpperCase()
                                }
                              />
                            </div>
                            <h3 className="font-headline text-sm font-bold">{b?.title || 'Booking'}</h3>
                            <p className="text-xs text-slate-600">{f.reason}</p>
                          </TiltCard3D>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* STEP 3: RECOVERY OPTIONS */}
            {tab === 'options' && tripDetail && (
              <div className="space-y-5 animate-fade-up">
                <div className="bg-white p-5 rounded-2xl border border-slate-200/70 card-3d-shadow flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-headline text-lg font-bold">Compare Recovery Options</h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      placeholder="Max cost"
                      value={maxExtraCost}
                      onChange={(e) => setMaxExtraCost(e.target.value)}
                      className="w-28 h-8 px-2.5 rounded-lg bg-slate-100 text-xs"
                    />
                    <label className="flex items-center gap-1.5 text-xs bg-slate-100 px-2.5 h-8 rounded-lg cursor-pointer">
                      <input
                        type="checkbox"
                        checked={avoidCancels}
                        onChange={(e) => setAvoidCancels(e.target.checked)}
                        className="accent-sky-600"
                      />
                      No cancels
                    </label>
                    {(
                      [
                        ['recommended', 'Recommended'],
                        ['cost', 'Lowest Cost'],
                        ['speed', 'Fastest'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setSortBy(key);
                          void handleGenerateOptions(key);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                          sortBy === key ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {noOptionReasons.length > 0 || activeOptions.length === 0 ? (
                  <div className="bg-white p-10 rounded-3xl text-center space-y-3 card-3d-shadow">
                    <h3 className="font-headline text-lg font-bold">No Feasible Automated Options</h3>
                    <p className="text-xs text-slate-600">Relax filters or mark for manual agent support.</p>
                    <div className="flex justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setAvoidCancels(false);
                          setMaxExtraCost('');
                          void handleGenerateOptions('recommended');
                        }}
                        className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-semibold"
                      >
                        Reset Filters
                      </button>
                      <button
                        type="button"
                        onClick={handleMarkManualReview}
                        className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold"
                      >
                        Mark Manual Support
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                    {activeOptions.map((opt) => (
                      <TiltCard3D
                        key={opt.id}
                        intensity={6}
                        className={`p-6 rounded-3xl bg-white border card-3d-shadow flex flex-col justify-between gap-4 ${
                          opt.rank === 1 ? 'border-sky-500 ring-2 ring-sky-500/20' : 'border-slate-200/80'
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase text-sky-700">
                              Option #{opt.rank} {opt.rank === 1 ? '• Best Fit' : ''}
                            </span>
                            <span className="font-data-mono text-xs font-bold">
                              {opt.score_components?.composite_score ?? '—'}/100
                            </span>
                          </div>
                          <h3 className="font-headline text-base font-bold">{opt.title}</h3>
                          <p className="text-xs text-slate-600">{opt.summary}</p>
                          <TrustBadge
                            variant={opt.needs_verification ? 'needs_verification' : 'estimated'}
                            label={opt.needs_verification ? 'Demo Estimate • Verify' : 'Estimated'}
                          />

                          <div className="p-3.5 rounded-2xl bg-slate-50 space-y-1.5 text-xs">
                            <div className="flex justify-between">
                              <span className="text-slate-500">Extra Cost:</span>
                              <span className="font-data-mono font-bold">
                                {formatMinorCurrency(opt.estimated_extra_cost_minor, opt.currency)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">Delay:</span>
                              <span className="font-data-mono font-semibold">{opt.estimated_delay_minutes ?? 0}m</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">Changed Legs:</span>
                              <span className="font-data-mono font-semibold">{opt.affected_booking_count}</span>
                            </div>
                          </div>

                          <div className="space-y-1.5 text-[11px]">
                            {(
                              [
                                ['Cost', opt.score_components.cost ?? 0.5, 'bg-sky-600'],
                                ['Time', opt.score_components.time ?? 0.5, 'bg-teal-600'],
                                ['Convenience', opt.score_components.convenience ?? 0.5, 'bg-indigo-600'],
                              ] as const
                            ).map(([lbl, val, cls]) => (
                              <div key={lbl}>
                                <div className="flex justify-between text-slate-500">
                                  <span>{lbl}</span>
                                  <span className="font-data-mono">{Math.round(val * 100)}%</span>
                                </div>
                                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                  <div className={`h-full rounded-full ${cls}`} style={{ width: `${Math.round(val * 100)}%` }} />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleDismissOption(opt.id)}
                            className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold"
                          >
                            Dismiss
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedOption(opt);
                              setTab('review');
                            }}
                            className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-sky-700 text-white text-xs font-semibold transition"
                          >
                            Select &amp; Apply →
                          </button>
                        </div>
                      </TiltCard3D>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* STEP 4: APPLY & HISTORY */}
            {tab === 'review' && tripDetail && (
              <div className="space-y-6 animate-fade-up">
                {selectedOption && selectedOption.status === 'proposed' && (
                  <div className="bg-white p-6 rounded-3xl border border-slate-200/70 card-3d-shadow space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="font-headline text-lg font-bold">Apply Plan: {selectedOption.title}</h2>
                        <p className="text-xs text-slate-500">
                          Updates working itinerary only — does not execute live provider bookings.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="p-4 rounded-2xl bg-slate-50 space-y-2">
                        <div className="text-xs font-bold uppercase text-red-600">Original Baseline (Rev #1)</div>
                        {tripDetail.revisions[0]?.bookings.map((rb, idx) => (
                          <div key={idx} className="p-2.5 rounded-xl bg-white text-xs border border-slate-100">
                            <div className="font-semibold">{String(rb.snapshot.title)}</div>
                            <div className="font-data-mono text-[11px] text-slate-500">
                              {formatShortTime(rb.snapshot.starts_at as string, tripDetail.trip.display_timezone)} •{' '}
                              {String(rb.snapshot.status)}
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="p-4 rounded-2xl bg-teal-50/60 border border-teal-200/60 space-y-2">
                        <div className="text-xs font-bold uppercase text-teal-700">Proposed Updates</div>
                        {selectedOption.changes.map((ch) => (
                          <div key={ch.id} className="p-2.5 rounded-xl bg-white text-xs border border-teal-100">
                            <div className="flex justify-between font-semibold">
                              <span className="uppercase text-sky-700">{ch.action}</span>
                              <span className="font-data-mono">
                                {formatMinorCurrency(ch.cost_delta_minor, ch.currency)}
                              </span>
                            </div>
                            <div className="font-semibold mt-0.5">{String(ch.proposed_booking?.title || '')}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 space-y-3">
                      <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={travelerAck}
                          onChange={(e) => setTravelerAck(e.target.checked)}
                          className="accent-sky-600"
                        />
                        Traveler acknowledged updated working itinerary
                      </label>
                      <input
                        value={decisionNotes}
                        onChange={(e) => setDecisionNotes(e.target.value)}
                        placeholder="Decision audit notes..."
                        className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs outline-none"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={handleApplyDecision}
                          className="px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shadow-sm transition"
                        >
                          Confirm &amp; Commit Revision
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="bg-white p-6 rounded-3xl border border-slate-200/70 card-3d-shadow space-y-3">
                  <h3 className="font-headline text-base font-bold">
                    Audit History ({tripDetail.revisions.length} Revisions)
                  </h3>
                  {tripDetail.revisions.map((rev) => (
                    <div key={rev.id} className="p-4 rounded-2xl bg-slate-50 space-y-2">
                      <div className="flex justify-between text-xs font-bold">
                        <span>
                          Revision #{rev.revision_number} — {rev.reason}
                        </span>
                        <span className="font-data-mono text-[11px] text-slate-500">
                          {new Date(rev.created_at).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Modals */}
      {showCreateTrip && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleCreateTrip} className="bg-white p-6 rounded-3xl max-w-md w-full space-y-3 shadow-2xl animate-fade-up">
            <h3 className="font-headline text-lg font-bold">Create New Trip</h3>
            <input
              required
              placeholder="Traveler name"
              value={newTripForm.traveler_label}
              onChange={(e) => setNewTripForm({ ...newTripForm, traveler_label: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-slate-100 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                required
                value={newTripForm.start_date}
                onChange={(e) => setNewTripForm({ ...newTripForm, start_date: e.target.value })}
                className="h-10 px-3 rounded-xl bg-slate-100 text-xs"
              />
              <input
                type="date"
                required
                value={newTripForm.end_date}
                onChange={(e) => setNewTripForm({ ...newTripForm, end_date: e.target.value })}
                className="h-10 px-3 rounded-xl bg-slate-100 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreateTrip(false)} className="px-3 py-1.5 text-xs">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold">
                Create Trip
              </button>
            </div>
          </form>
        </div>
      )}

      {showAddBooking && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleAddBooking} className="bg-white p-6 rounded-3xl max-w-md w-full space-y-3 shadow-2xl animate-fade-up">
            <h3 className="font-headline text-lg font-bold">Add Booking</h3>
            <select
              value={newBooking.kind}
              onChange={(e) => setNewBooking({ ...newBooking, kind: e.target.value as typeof newBooking.kind })}
              className="w-full h-10 px-3 rounded-xl bg-slate-100 text-xs"
            >
              <option value="flight">Flight</option>
              <option value="rail">Rail</option>
              <option value="hotel">Hotel</option>
              <option value="transfer">Transfer</option>
              <option value="activity">Activity / Dinner</option>
            </select>
            <input
              required
              placeholder="Booking title"
              value={newBooking.title}
              onChange={(e) => setNewBooking({ ...newBooking, title: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-slate-100 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="datetime-local"
                value={newBooking.starts_at}
                onChange={(e) => setNewBooking({ ...newBooking, starts_at: e.target.value })}
                className="h-10 px-2 rounded-xl bg-slate-100 text-xs"
              />
              <input
                type="datetime-local"
                value={newBooking.ends_at}
                onChange={(e) => setNewBooking({ ...newBooking, ends_at: e.target.value })}
                className="h-10 px-2 rounded-xl bg-slate-100 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddBooking(false)} className="px-3 py-1.5 text-xs">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold">
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {showAddDep && tripDetail && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleAddDependency} className="bg-white p-6 rounded-3xl max-w-md w-full space-y-3 shadow-2xl animate-fade-up">
            <h3 className="font-headline text-lg font-bold">Link Dependency</h3>
            <select
              value={newDep.predecessor_booking_id}
              onChange={(e) => setNewDep({ ...newDep, predecessor_booking_id: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-slate-100 text-xs"
            >
              {tripDetail.bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  From: {b.title}
                </option>
              ))}
            </select>
            <select
              value={newDep.successor_booking_id}
              onChange={(e) => setNewDep({ ...newDep, successor_booking_id: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-slate-100 text-xs"
            >
              {tripDetail.bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  To: {b.title}
                </option>
              ))}
            </select>
            <input
              required
              placeholder="Relationship label"
              value={newDep.label}
              onChange={(e) => setNewDep({ ...newDep, label: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-slate-100 text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddDep(false)} className="px-3 py-1.5 text-xs">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold">
                Add Edge
              </button>
            </div>
          </form>
        </div>
      )}

      {showReportDisruption && tripDetail && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleReportDisruption} className="bg-white p-6 rounded-3xl max-w-md w-full space-y-3 shadow-2xl animate-fade-up">
            <h3 className="font-headline text-lg font-bold">Report Disruption</h3>
            <select
              value={disruptionForm.booking_id}
              onChange={(e) => setDisruptionForm({ ...disruptionForm, booking_id: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-slate-100 text-xs"
            >
              <option value="">Trip-wide disruption</option>
              {tripDetail.bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={disruptionForm.type}
                onChange={(e) =>
                  setDisruptionForm({ ...disruptionForm, type: e.target.value as typeof disruptionForm.type })
                }
                className="h-10 px-3 rounded-xl bg-slate-100 text-xs"
              >
                <option value="delay">Delay</option>
                <option value="cancellation">Cancellation</option>
                <option value="weather">Weather</option>
                <option value="transfer_failure">Transfer Failure</option>
              </select>
              <input
                type="number"
                placeholder="Delay (min)"
                value={disruptionForm.estimated_delay_minutes}
                onChange={(e) => setDisruptionForm({ ...disruptionForm, estimated_delay_minutes: e.target.value })}
                className="h-10 px-3 rounded-xl bg-slate-100 text-xs"
              />
            </div>
            <textarea
              required
              rows={3}
              placeholder="Disruption details..."
              value={disruptionForm.description}
              onChange={(e) => setDisruptionForm({ ...disruptionForm, description: e.target.value })}
              className="w-full p-3 rounded-xl bg-slate-100 text-xs"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowReportDisruption(false)} className="px-3 py-1.5 text-xs">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold">
                Analyze Impact
              </button>
            </div>
          </form>
        </div>
      )}

      <FareEstimatorDrawer open={fareOpen} onClose={() => setFareOpen(false)} />
    </div>
  );
}
