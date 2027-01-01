import { CheckCircle2, AlertCircle } from 'lucide-react';
import { SavedAuditEntry } from '../types/dpdp';

interface TrackersViewProps {
  audit: SavedAuditEntry;
}

export function TrackersView({ audit }: TrackersViewProps) {
  const tracking = audit.report.tracking_and_third_parties;
  const cookiesDetected = Boolean(tracking?.cookies_detected);
  const pixels = tracking?.third_party_pixels ?? [];
  const processors = tracking?.processors_identified ?? [];
  const cmpDetected = audit.meta.cmp_detected;

  return (
    <div className="max-w-6xl mx-auto py-8 px-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Trackers &amp; Third-Party Processors
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Detected cookies, third-party pixels, consent management tools, and downstream
          Data Processors identified during inspection.
        </p>
      </div>

      {/* Top factual summary strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 bg-white border border-slate-200 rounded-xl divide-y md:divide-y-0 md:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Cookies detected</p>
          <div className="mt-2 flex items-center gap-2">
            {cookiesDetected ? (
              <>
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                <span className="text-base font-semibold text-slate-900">Yes — Active</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-green-700 shrink-0" aria-hidden="true" />
                <span className="text-base font-semibold text-slate-900">None observed</span>
              </>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {audit.meta.cookie_header_count} Set-Cookie headers recorded
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Consent Management Platform</p>
          <p className="mt-2 text-base font-semibold text-slate-900">
            {cmpDetected.length > 0 ? cmpDetected.join(', ') : 'Not detected publicly'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Checked against Nov 2026 interoperability milestone
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Third-party entities mapped</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {pixels.length + processors.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {pixels.length} pixels · {processors.length} processors
          </p>
        </div>
      </div>

      {/* Two-column lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Third-party pixels &amp; trackers
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {pixels.length}
            </span>
          </div>
          {pixels.length === 0 ? (
            <p className="px-6 py-8 text-sm text-slate-500">
              No third-party marketing or analytics pixels were observed in the inspected
              source or public disclosures.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pixels.map((pixel, idx) => (
                <li
                  key={`${pixel}-${idx}`}
                  className="px-6 py-3 flex items-center justify-between gap-3 text-sm"
                >
                  <span className="text-slate-900">{pixel}</span>
                  <span className="text-xs text-slate-500 shrink-0">
                    Requires Section 6 opt-in
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Data Processors identified
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {processors.length}
            </span>
          </div>
          {processors.length === 0 ? (
            <p className="px-6 py-8 text-sm text-slate-500">
              No specific third-party Data Processors were identified from public markup
              or privacy disclosures. Verify internal vendors manually.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {processors.map((processor, idx) => (
                <li
                  key={`${processor}-${idx}`}
                  className="px-6 py-3 flex items-center justify-between gap-3 text-sm"
                >
                  <span className="text-slate-900">{processor}</span>
                  <span className="text-xs text-slate-500 shrink-0">
                    Verify Sec. 8(2) DPA
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Consent Manager Interoperability Checklist */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-sm font-semibold text-slate-900 mb-2">
          Consent Manager interoperability readiness (November 2026 milestone)
        </h2>
        <p className="text-xs text-slate-600 leading-relaxed mb-4 max-w-3xl">
          Under Section 6(7)–(9) of the DPDP Act, 2023 and the DPDP Rules, 2025, Data
          Fiduciaries should ensure consent records and withdrawal workflows can
          interoperate with Board-registered Consent Managers ahead of the core May 2027
          enforcement deadline.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4 border-t border-slate-100 text-xs">
          <div>
            <p className="font-semibold text-slate-900 mb-1">01. Prior Consent Blocking</p>
            <p className="text-slate-600 leading-relaxed">
              Suppress non-essential analytics and ad pixels until an affirmative,
              unbundled user opt-in signal is recorded.
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-900 mb-1">02. Auditable Consent Ledger</p>
            <p className="text-slate-600 leading-relaxed">
              Persist notice version, timestamp, itemized purpose IDs, language served,
              and affirmative action proof to satisfy Section 6(10).
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-900 mb-1">03. Ease-of-Withdrawal Parity</p>
            <p className="text-slate-600 leading-relaxed">
              Expose a persistent preference center enabling revocation in as few clicks
              as consent was granted, propagating deletion hooks to processors.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
