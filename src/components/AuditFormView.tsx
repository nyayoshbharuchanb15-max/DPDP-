import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  FileText,
  Globe,
  Loader2,
  Trash2,
} from 'lucide-react';
import { OrganizationContext, SavedAuditEntry } from '../types/dpdp';
import { formatAuditDate } from '../utils/export';

interface AuditFormViewProps {
  isRunning: boolean;
  runningStep: number;
  error: string | null;
  history: SavedAuditEntry[];
  onRunAudit: (payload: {
    mode: 'url' | 'paste';
    targetUrl: string;
    pastedContent: string;
    orgContext: OrganizationContext;
  }) => void;
  onSelectAudit: (id: string) => void;
  onDeleteAudit: (id: string) => void;
}

const RUNNING_STEPS = [
  'Fetching target URL and linked privacy or grievance pages',
  'Extracting forms, input fields, cookies, pixels, and processors',
  'Running DPDP Act, 2023 & Rules, 2025 gap assessment',
  'Drafting Privacy Notice, Consent Copy, and Grievance SOP',
];

const QUICK_SAMPLES = [
  'https://zerodha.com',
  'https://razorpay.com',
  'https://swiggy.com',
];

export function AuditFormView({
  isRunning,
  runningStep,
  error,
  history,
  onRunAudit,
  onSelectAudit,
  onDeleteAudit,
}: AuditFormViewProps) {
  const [mode, setMode] = useState<'url' | 'paste'>('url');
  const [targetUrl, setTargetUrl] = useState('');
  const [pastedContent, setPastedContent] = useState('');
  const [showContext, setShowContext] = useState(false);
  const [orgContext, setOrgContext] = useState<OrganizationContext>({
    organizationName: '',
    sector: '',
    dpoEmail: '',
    isSdf: false,
    processesChildrenData: false,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isRunning) return;
    onRunAudit({ mode, targetUrl, pastedContent, orgContext });
  };

  const handleQuickRun = (url: string) => {
    if (isRunning) return;
    setMode('url');
    setTargetUrl(url);
    onRunAudit({ mode: 'url', targetUrl: url, pastedContent: '', orgContext });
  };

  return (
    <div className="max-w-4xl mx-auto py-8 px-6 lg:py-12">
      <div className="mb-8">
        <p className="text-xs font-medium text-blue-900 mb-2">
          India DPDP Act, 2023 · DPDP Rules, 2025
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 leading-tight mb-3">
          Website Compliance Auditor
        </h1>
        <p className="text-[15.5px] leading-relaxed text-slate-600 max-w-2xl">
          Inspect any public website to inventory personal data collection channels, cookies,
          and third-party processors, evaluate compliance gaps against statutory milestones,
          and generate audit-ready Privacy Notices, Consent Copy, and Grievance Redressal SOPs.
        </p>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-6 mb-8">
        <div className="flex items-center justify-between flex-wrap gap-3 mb-5">
          <div
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
            role="tablist"
            aria-label="Audit input mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'url'}
              onClick={() => setMode('url')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'url'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Scan Website URL
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'paste'}
              onClick={() => setMode('paste')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'paste'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Paste HTML or Policy
            </button>
          </div>

          <span className="text-xs text-slate-500">
            Strict JSON Schema · Zero mock output
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'url' ? (
            <div>
              <label
                htmlFor="target-url-input"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                Target website URL
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Globe
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="target-url-input"
                    type="text"
                    value={targetUrl}
                    onChange={(e) => setTargetUrl(e.target.value)}
                    placeholder="https://example.in"
                    disabled={isRunning}
                    className="w-full h-11 pl-10 pr-4 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800 disabled:bg-slate-50"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isRunning || !targetUrl.trim()}
                  className="h-11 px-5 bg-blue-900 text-white text-sm font-medium rounded-lg hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isRunning ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Auditing Site</span>
                    </>
                  ) : (
                    <>
                      <span>Run Compliance Audit</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <span>Try a live scan:</span>
                {QUICK_SAMPLES.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    disabled={isRunning}
                    onClick={() => handleQuickRun(sample)}
                    className="text-blue-900 hover:underline font-medium disabled:opacity-50 cursor-pointer"
                  >
                    {sample.replace('https://', '')}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="paste-url-input"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Site or page label (optional)
                </label>
                <input
                  id="paste-url-input"
                  type="text"
                  value={targetUrl}
                  onChange={(e) => setTargetUrl(e.target.value)}
                  placeholder="https://staging.example.in/signup"
                  disabled={isRunning}
                  className="w-full h-10 px-3.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                />
              </div>
              <div>
                <label
                  htmlFor="pasted-content-input"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  HTML source or Privacy Policy text
                </label>
                <textarea
                  id="pasted-content-input"
                  rows={7}
                  value={pastedContent}
                  onChange={(e) => setPastedContent(e.target.value)}
                  placeholder="Paste page HTML (including forms, scripts, cookie banners) or full privacy policy copy to run a DPDP assessment on staging or authenticated pages..."
                  disabled={isRunning}
                  className="w-full p-3.5 bg-white border border-slate-300 rounded-lg text-xs font-mono text-slate-900 placeholder:text-slate-400 placeholder:font-sans placeholder:text-sm focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isRunning || pastedContent.trim().length < 40}
                  className="h-10 px-5 bg-blue-900 text-white text-sm font-medium rounded-lg hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isRunning ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Auditing Content</span>
                    </>
                  ) : (
                    <>
                      <FileText className="w-4 h-4" aria-hidden="true" />
                      <span>Analyze Pasted Content</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowContext((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              {showContext ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Optional organization context (for tailored policy drafts)</span>
            </button>

            {showContext && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4 pt-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Legal entity name
                  </label>
                  <input
                    type="text"
                    value={orgContext.organizationName}
                    onChange={(e) =>
                      setOrgContext({ ...orgContext, organizationName: e.target.value })
                    }
                    placeholder="e.g., Acme Technologies Pvt. Ltd."
                    className="w-full h-9 px-3 border border-slate-300 rounded-md text-sm text-slate-900 focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Industry / sector
                  </label>
                  <input
                    type="text"
                    value={orgContext.sector}
                    onChange={(e) =>
                      setOrgContext({ ...orgContext, sector: e.target.value })
                    }
                    placeholder="e.g., FinTech, E-commerce, Healthcare"
                    className="w-full h-9 px-3 border border-slate-300 rounded-md text-sm text-slate-900 focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    DPO / Grievance Officer email
                  </label>
                  <input
                    type="email"
                    value={orgContext.dpoEmail}
                    onChange={(e) =>
                      setOrgContext({ ...orgContext, dpoEmail: e.target.value })
                    }
                    placeholder="privacy@company.in"
                    className="w-full h-9 px-3 border border-slate-300 rounded-md text-sm text-slate-900 focus:outline-none focus:border-blue-800"
                  />
                </div>
                <div className="flex flex-col justify-center gap-2 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={orgContext.isSdf}
                      onChange={(e) =>
                        setOrgContext({ ...orgContext, isSdf: e.target.checked })
                      }
                      className="rounded border-slate-300 text-blue-900 focus:ring-blue-800"
                    />
                    <span>Significant Data Fiduciary (Section 10)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={orgContext.processesChildrenData}
                      onChange={(e) =>
                        setOrgContext({
                          ...orgContext,
                          processesChildrenData: e.target.checked,
                        })
                      }
                      className="rounded border-slate-300 text-blue-900 focus:ring-blue-800"
                    />
                    <span>May process children&apos;s data (&lt;18 yrs, Section 9)</span>
                  </label>
                </div>
              </div>
            )}
          </div>
        </form>

        {isRunning && (
          <div className="mt-6 pt-5 border-t border-slate-200" aria-live="polite">
            <p className="text-xs font-semibold text-slate-800 mb-3">
              Audit in progress — this typically takes 15–30 seconds
            </p>
            <ol className="space-y-2">
              {RUNNING_STEPS.map((label, idx) => {
                const isActive = idx === runningStep;
                const isDone = idx < runningStep;
                return (
                  <li
                    key={label}
                    className={`flex items-center gap-2.5 text-xs ${
                      isDone
                        ? 'text-green-800'
                        : isActive
                        ? 'text-blue-900 font-medium'
                        : 'text-slate-400'
                    }`}
                  >
                    <span className="font-mono tabular-nums w-5 text-right shrink-0">
                      0{idx + 1}.
                    </span>
                    <span>{label}</span>
                    {isActive && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {error && !isRunning && (
          <div
            role="alert"
            className="mt-5 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3 text-sm text-red-900"
          >
            <AlertTriangle className="w-4 h-4 text-red-700 mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Audit could not be completed</p>
              <p className="text-red-800 mt-0.5 text-xs leading-relaxed">{error}</p>
            </div>
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-6 py-6 border-t border-slate-200">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 mb-1.5">
            01. Section 5 &amp; Rule 3 Notice
          </h2>
          <p className="text-xs leading-relaxed text-slate-600">
            Standalone, plain-language Privacy Notice detailing itemized personal data,
            processing purposes, withdrawal links, and Eighth Schedule language readiness.
          </p>
        </div>
        <div>
          <h2 className="text-sm font-semibold text-slate-900 mb-1.5">
            02. Section 6 Consent &amp; Nov 2026
          </h2>
          <p className="text-xs leading-relaxed text-slate-600">
            Unbundled just-in-time consent copy per purpose with Consent Manager
            interoperability checks aligned to the November 2026 statutory milestone.
          </p>
        </div>
        <div>
          <h2 className="text-sm font-semibold text-slate-900 mb-1.5">
            03. Section 8(10) Grievance SOP
          </h2>
          <p className="text-xs leading-relaxed text-slate-600">
            Rule 14(3) redressal workflow with published DPO contact points, strict
            &le;90-day resolution SLA, and Data Protection Board escalation paths.
          </p>
        </div>
      </section>

      {history.length > 0 && (
        <section className="mt-4 pt-6 border-t border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Recent audits</h2>
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                    <th className="py-2.5 px-4">Target website</th>
                    <th className="py-2.5 px-4">Audited</th>
                    <th className="py-2.5 px-4 text-right">Channels</th>
                    <th className="py-2.5 px-4 text-right">Non-Compliant</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {history.map((entry) => {
                    const nonCompliantCount = entry.report.dpdp_gap_assessment.filter(
                      (g) => g.status === 'Non-Compliant'
                    ).length;
                    return (
                      <tr key={entry.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-4">
                          <button
                            type="button"
                            onClick={() => onSelectAudit(entry.id)}
                            className="font-medium text-slate-900 hover:text-blue-900 hover:underline truncate max-w-xs block cursor-pointer"
                          >
                            {entry.report.target_url.replace(/^https?:\/\//, '')}
                          </button>
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatAuditDate(entry.report.audit_timestamp || entry.createdAt)}
                        </td>
                        <td className="py-2.5 px-4 text-right text-xs text-slate-700 font-mono tabular-nums">
                          {entry.report.collection_channels.length}
                        </td>
                        <td className="py-2.5 px-4 text-right text-xs font-mono tabular-nums text-red-800">
                          {nonCompliantCount}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onDeleteAudit(entry.id)}
                            aria-label={`Delete audit for ${entry.report.target_url}`}
                            className="p-1.5 text-slate-400 hover:text-red-700 rounded transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
