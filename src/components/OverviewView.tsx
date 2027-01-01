import { ArrowRight, ExternalLink } from 'lucide-react';
import { SavedAuditEntry } from '../types/dpdp';
import { formatAuditDate, safeExternalHref } from '../utils/export';
import { StatusLabel } from './StatusLabel';

interface OverviewViewProps {
  audit: SavedAuditEntry;
  onNavigate: (view: 'channels' | 'trackers' | 'gaps' | 'policies' | 'json') => void;
}

const SCAN_MODE_LABELS: Record<SavedAuditEntry['meta']['scan_mode'], string> = {
  live_html: 'Live HTML & legal page inspection',
  live_html_plus_web: 'Live HTML inspection + public web lookup',
  web_grounded: 'Public web research grounding',
  pasted_content: 'User-provided HTML / policy text',
};

export function OverviewView({ audit, onNavigate }: OverviewViewProps) {
  const { report, meta } = audit;
  const gaps = report.dpdp_gap_assessment;
  const compliant = gaps.filter((g) => g.status === 'Compliant').length;
  const partial = gaps.filter((g) => g.status === 'Partial').length;
  const nonCompliant = gaps.filter((g) => g.status === 'Non-Compliant').length;
  const totalGaps = Math.max(gaps.length, 1);

  const pixelsCount = report.tracking_and_third_parties?.third_party_pixels?.length ?? 0;
  const processorsCount = report.tracking_and_third_parties?.processors_identified?.length ?? 0;
  const priorityGaps = gaps.filter((g) => g.status === 'Non-Compliant').slice(0, 4);
  const safeTargetUrl = safeExternalHref(report.target_url);

  return (
    <div className="max-w-6xl mx-auto py-8 px-6 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1.5">
            DPDP Compliance Audit Report
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 break-all">
            {report.target_url.replace(/^https?:\/\//, '')}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
            <span className="tabular-nums">
              {formatAuditDate(report.audit_timestamp || audit.createdAt)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{SCAN_MODE_LABELS[meta.scan_mode]}</span>
            {safeTargetUrl && (
              <>
                <span aria-hidden="true">·</span>
                <a
                  href={safeTargetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-900 hover:underline font-medium"
                >
                  <span>Visit site</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('policies')}
          className="h-10 px-4 bg-blue-900 text-white text-sm font-medium rounded-lg hover:bg-blue-800 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
        >
          <span>Review Policy Drafts</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {meta.fetch_warning && (
        <div className="px-4 py-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
          {meta.fetch_warning}
        </div>
      )}

      {/* 4-column metric strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <button
          type="button"
          onClick={() => onNavigate('gaps')}
          className="p-5 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">Compliant</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-green-800">
            {compliant}
            <span className="text-sm font-normal text-slate-400"> / {gaps.length}</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">Statutory controls met</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('gaps')}
          className="p-5 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">Non-Compliant</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-red-800">
            {nonCompliant}
          </p>
          <p className="mt-1 text-xs text-slate-500">Immediate remediation needed</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('channels')}
          className="p-5 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">Collection Channels</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {report.collection_channels.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Forms, flows, and widgets</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('trackers')}
          className="p-5 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">Pixels &amp; Processors</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {pixelsCount + processorsCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {pixelsCount} pixels · {processorsCount} processors
          </p>
        </button>
      </div>

      {/* Statutory status distribution bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Gap assessment distribution
          </h2>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 tabular-nums">
            <span>
              <strong className="text-green-800">{compliant}</strong> Compliant
            </span>
            <span>
              <strong className="text-amber-800">{partial}</strong> Partial
            </span>
            <span>
              <strong className="text-red-800">{nonCompliant}</strong> Non-Compliant
            </span>
          </div>
        </div>
        <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden flex">
          {compliant > 0 && (
            <div
              className="bg-green-700 h-full"
              style={{ width: `${(compliant / totalGaps) * 100}%` }}
              title={`${compliant} Compliant`}
            />
          )}
          {partial > 0 && (
            <div
              className="bg-amber-600 h-full"
              style={{ width: `${(partial / totalGaps) * 100}%` }}
              title={`${partial} Partial`}
            />
          )}
          {nonCompliant > 0 && (
            <div
              className="bg-red-700 h-full"
              style={{ width: `${(nonCompliant / totalGaps) * 100}%` }}
              title={`${nonCompliant} Non-Compliant`}
            />
          )}
        </div>
      </section>

      {/* Priority Non-Compliant findings preview */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Priority remediation items
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('gaps')}
            className="text-xs font-medium text-blue-900 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            View all {gaps.length} findings
          </button>
        </div>

        {priorityGaps.length === 0 ? (
          <div className="px-6 py-8 text-sm text-slate-600">
            No requirements were marked Non-Compliant in this audit. Review Partial items
            in the Gap Assessment tab to complete verification.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {priorityGaps.map((gap, idx) => (
              <div key={idx} className="px-6 py-4 grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-4">
                  <StatusLabel status={gap.status} />
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {gap.statutory_requirement}
                  </p>
                </div>
                <div className="md:col-span-8 text-sm text-slate-600 space-y-1">
                  <p className="leading-relaxed">{gap.finding_details}</p>
                  <p className="text-xs text-slate-800">
                    <span className="font-semibold">Action:</span> {gap.remediation_action}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Scan provenance & grounded sources */}
      {(meta.pages_fetched.length > 0 || meta.sources.length > 0) && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          {meta.pages_fetched.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-xs font-semibold text-slate-900 mb-3">
                Pages fetched directly
              </h3>
              <ul className="space-y-1.5 text-xs font-mono text-slate-600">
                {meta.pages_fetched.map((page) => {
                  const href = safeExternalHref(page);
                  return (
                    <li key={page} className="truncate">
                      {href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-blue-900 hover:underline"
                        >
                          {page}
                        </a>
                      ) : (
                        page
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {meta.sources.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-xs font-semibold text-slate-900 mb-3">
                Public web citations
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {meta.sources.map((src) => {
                  const href = safeExternalHref(src.url);
                  if (!href) return null;
                  return (
                    <li key={src.url} className="truncate">
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-900 hover:underline inline-flex items-center gap-1"
                      >
                        <span className="truncate">{src.title || src.url}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
