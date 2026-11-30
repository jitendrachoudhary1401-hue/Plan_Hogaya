import React, { useState } from 'react';
import { apiRequest } from '../lib/api';
import type { FareEstimateResult } from '../types/api';
import { TrustBadge } from './TrustBadge';

const MODES = [
  { value: 'auto_rickshaw', label: 'Auto-Rickshaw (MMR Metered)' },
  { value: 'black_yellow_taxi', label: 'Black-and-Yellow Taxi (MMR Metered)' },
  { value: 'BEST_non_ac', label: 'BEST Bus (Non-AC Adult)' },
  { value: 'BEST_ac', label: 'BEST Bus (AC Adult)' },
  { value: 'mumbai_metro_line_1', label: 'Mumbai Metro Line 1 (Versova-Ghatkopar)' },
  { value: 'navi_mumbai_metro_line_1', label: 'Navi Mumbai Metro Line 1' },
  { value: 'nmmt_bus', label: 'NMMT Bus (Navi Mumbai)' },
  { value: 'mumbai_suburban_train', label: 'Mumbai Suburban Local Train' },
  { value: 'app_cab', label: 'App-Based Cab (Uber/Ola Dynamic)' },
];

export function FareEstimatorDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [mode, setMode] = useState('auto_rickshaw');
  const [distanceKm, setDistanceKm] = useState('18');
  const [originStation, setOriginStation] = useState('BOM T2 / Andheri');
  const [destStation, setDestStation] = useState('Lower Parel');
  const [result, setResult] = useState<FareEstimateResult | null>(null);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const handleEstimate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiRequest<FareEstimateResult>('/fares/estimate', {
        method: 'POST',
        body: JSON.stringify({
          mode,
          distance_km: Number(distanceKm) || 10,
          origin_station: originStation,
          destination_station: destStation,
        }),
      });
      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end" role="dialog" aria-modal="true">
      <div className="bg-surface w-full max-w-md h-full overflow-y-auto p-6 shadow-2xl flex flex-col gap-5">
        <div className="flex items-center justify-between border-b border-surface-container pb-3">
          <div>
            <h3 className="font-headline text-lg font-bold">Mumbai &amp; MMR Fare Estimator</h3>
            <p className="text-xs text-on-surface-variant">
              Deterministic tariff calculator from Mumbai-Navi-Mumbai-Fare-Rules.csv
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-surface-container">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <form onSubmit={handleEstimate} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Transit Mode</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-surface-container-low text-xs"
            >
              {MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Estimated Road Distance (km)</label>
            <input
              type="number"
              step="0.5"
              min="0.5"
              max="200"
              value={distanceKm}
              onChange={(e) => setDistanceKm(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-surface-container-low text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold mb-1">Origin Stop</label>
              <input
                value={originStation}
                onChange={(e) => setOriginStation(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-surface-container-low text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Destination Stop</label>
              <input
                value={destStation}
                onChange={(e) => setDestStation(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-surface-container-low text-xs"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container"
          >
            {loading ? 'Calculating...' : 'Calculate Indicative Fare'}
          </button>
        </form>

        {result && (
          <div className="p-4 rounded-xl bg-surface-container-lowest shadow-sm space-y-3 border border-outline-variant/30">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-primary">{result.area}</span>
              <TrustBadge
                variant={result.is_fixed_tariff ? 'estimated' : 'needs_verification'}
                label={`Confidence: ${result.confidence}`}
              />
            </div>

            {result.estimated_min_inr !== null ? (
              <div>
                <div className="text-xs text-on-surface-variant">Expected Range ({result.currency})</div>
                <div className="font-headline text-2xl font-bold text-on-surface">
                  ₹{result.estimated_min_inr} – ₹{result.estimated_max_inr}
                </div>
                {result.formula_estimate_inr !== null && (
                  <div className="font-data-mono text-xs text-secondary mt-0.5">
                    Exact tariff formula: ₹{result.formula_estimate_inr}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-surface-container-low text-xs font-semibold text-on-surface">
                Quote unavailable in static tariff rules — live provider lookup required.
              </div>
            )}

            <ul className="space-y-1 text-xs text-on-surface-variant list-disc pl-4">
              {result.caveats.map((c, idx) => (
                <li key={idx}>{c}</li>
              ))}
            </ul>
            {result.valid_from && (
              <div className="text-[11px] font-data-mono text-outline">Tariff valid from: {result.valid_from}</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
