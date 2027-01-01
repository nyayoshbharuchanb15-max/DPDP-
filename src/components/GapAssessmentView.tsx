import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { ComplianceStatus, SavedAuditEntry } from '../types/dpdp';
import { downloadGapAssessmentCsv } from '../utils/export';
import { StatusLabel } from './StatusLabel';

interface GapAssessmentViewProps {
  audit: SavedAuditEntry;
  onUpdateCheck: (index: number, state: 'open' | 'in_progress' | 'done') => void;
}

export function GapAssessmentView({ audit, onUpdateCheck }: GapAssessmentViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | ComplianceStatus>('all');
  const [query, setQuery] = useState('');

  const gaps = audit.report.dpdp_gap_assessment;

  const counts = useMemo(() => {
    return {
      all: gaps.length,
      'Non-Compliant': gaps.filter((g) => g.status === 'Non-Compliant').length,
      Partial: gaps.filter((g) => g.status === 'Partial').length,
      Compliant: gaps.filter((g) => g.status === 'Compliant').length,
    };
  }, [gaps]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return gaps
      .map((gap, originalIndex) => ({ gap, originalIndex }))
      .filter(({ gap }) => {
        if (statusFilter !== 'all' && gap.status !== statusFilter) return false;
        if (!q) return true;
        return (
          gap.statutory_requirement.toLowerCase().includes(q) ||
          gap.finding_details.toLowerCase().includes(q) ||
          gap.remediation_action.toLowerCase().includes(q)
        );
      });
  }, [gaps, statusFilter, query]);

  const resolvedCount = Object.values(audit.remediationChecks).filter(
    (s) => s === 'done'
  ).length;

  return (
    <div className="max-w-6xl mx-auto py-8 px-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            DPDP Gap Assessment
          </h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            Statutory evaluation under the DPDP Act, 2023 and DPDP Rules, 2025 ·{' '}
            {resolvedCount} of {gaps.length} tracked as remediated locally
          </p>
        </div>

        <button
          type="button"
          onClick={() => downloadGapAssessmentCsv(audit.report)}
          className="h-9 px-3.5 bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Export Gaps CSV</span>
        </button>
      </div>

      {/* Filter & search toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/60 rounded-lg">
          {(['all', 'Non-Compliant', 'Partial', 'Compliant'] as const).map((tab) => {
            const isActive = statusFilter === tab;
            const label = tab === 'all' ? 'All' : tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label} ({counts[tab]})
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search statutory section or finding..."
            className="w-full h-9 pl-9 pr-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-800"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                <th className="py-3 px-4 w-[24%]">Statutory requirement</th>
                <th className="py-3 px-4 w-[13%]">Status</th>
                <th className="py-3 px-4 w-[28%]">Finding details</th>
                <th className="py-3 px-4 w-[23%]">Remediation action</th>
                <th className="py-3 px-4 w-[12%] text-right">Tracking</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs align-top">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 px-4 text-center text-sm text-slate-500">
                    No findings match your current filter.
                  </td>
                </tr>
              ) : (
                filtered.map(({ gap, originalIndex }) => {
                  const trackState = audit.remediationChecks[originalIndex] || 'open';
                  return (
                    <tr
                      key={originalIndex}
                      className={`hover:bg-slate-50/70 transition-colors ${
                        trackState === 'done' ? 'bg-slate-50/40' : ''
                      }`}
                    >
                      <td className="py-4 px-4">
                        <p className="text-sm font-semibold text-slate-900 leading-snug">
                          {gap.statutory_requirement}
                        </p>
                      </td>
                      <td className="py-4 px-4">
                        <StatusLabel status={gap.status} />
                      </td>
                      <td className="py-4 px-4 text-slate-600 leading-relaxed">
                        {gap.finding_details}
                      </td>
                      <td className="py-4 px-4 text-slate-800 leading-relaxed">
                        {gap.remediation_action}
                      </td>
                      <td className="py-4 px-4 text-right">
                        <select
                          aria-label={`Remediation tracking for ${gap.statutory_requirement}`}
                          value={trackState}
                          onChange={(e) =>
                            onUpdateCheck(
                              originalIndex,
                              e.target.value as 'open' | 'in_progress' | 'done'
                            )
                          }
                          className="h-8 px-2 bg-white border border-slate-300 rounded-md text-xs text-slate-800 focus:outline-none focus:border-blue-800 cursor-pointer"
                        >
                          <option value="open">Open</option>
                          <option value="in_progress">In Progress</option>
                          <option value="done">Done</option>
                        </select>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
