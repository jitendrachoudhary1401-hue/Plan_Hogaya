export function LegalTrustModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div className="bg-surface rounded-2xl shadow-xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-surface-container pb-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-secondary text-2xl">verified_user</span>
            <h3 id="legal-modal-title" className="font-headline text-xl font-semibold text-on-surface">
              Trust, Provenance &amp; Decision-Support Governance
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface"
            aria-label="Close modal"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>
        <div className="flex flex-col gap-4 text-sm text-on-surface-variant leading-relaxed">
          <div>
            <h4 className="font-semibold text-on-surface mb-1">1. Decision-Support Boundary</h4>
            <p>
              Plan_Hogaya evaluates itinerary dependencies, schedule risks, and recovery options using curated
              fixture data or configured adapters. Applying a plan updates your working itinerary revision and
              records an audit decision—it does not execute live bookings, cancellations, refunds, or payments
              with airlines, hotels, or ground operators.
            </p>
          </div>
          <div>
            <h4 className="font-semibold text-on-surface mb-1">2. Provenance &amp; Uncertainty</h4>
            <p>
              Facts are explicitly labeled as <strong>Confirmed</strong>, <strong>Estimated</strong>,{' '}
              <strong>At Risk</strong>, or <strong>Needs Verification</strong>. When timestamps, transfer durations,
              or carrier policy details are missing or sourced from demo fixtures, Plan_Hogaya surfaces the gap
              rather than presenting estimates as guaranteed.
            </p>
          </div>
          <div>
            <h4 className="font-semibold text-on-surface mb-1">3. Explainable Deterministic Ranking</h4>
            <p>
              Recovery options are scored deterministically from weighted cost delta, arrival delay, itinerary
              change count, and convenience factors. Score components and assumptions are always inspectable.
            </p>
          </div>
        </div>
        <div className="flex justify-end pt-3 border-t border-surface-container">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-primary text-on-primary font-semibold text-sm hover:bg-primary-container"
          >
            Understood &amp; Acknowledged
          </button>
        </div>
      </div>
    </div>
  );
}
