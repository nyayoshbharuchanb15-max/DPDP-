import { useState } from 'react';
import { Check, Copy, Download, Printer } from 'lucide-react';
import { DpdpAuditReport } from '../types/dpdp';
import { downloadFullMarkdownPack, downloadMarkdownFile } from '../utils/export';
import { MarkdownDoc } from './MarkdownDoc';

interface PolicyDraftsViewProps {
  report: DpdpAuditReport;
}

type DraftKey =
  | 'standalone_privacy_notice'
  | 'just_in_time_consent_copy'
  | 'grievance_redressal_sop';

const DRAFT_TABS: Array<{
  key: DraftKey;
  label: string;
  citation: string;
  fileSuffix: string;
}> = [
  {
    key: 'standalone_privacy_notice',
    label: 'Privacy Notice',
    citation: 'Section 5 & Rule 3 — Standalone Notice',
    fileSuffix: 'privacy-notice',
  },
  {
    key: 'just_in_time_consent_copy',
    label: 'Consent Copy',
    citation: 'Section 6 — Itemized Just-in-Time Consent',
    fileSuffix: 'consent-copy',
  },
  {
    key: 'grievance_redressal_sop',
    label: 'Grievance SOP',
    citation: 'Section 8(10) & Rule 14(3) — ≤90-day SLA',
    fileSuffix: 'grievance-redressal-sop',
  },
];

export function PolicyDraftsView({ report }: PolicyDraftsViewProps) {
  const [activeTab, setActiveTab] = useState<DraftKey>('standalone_privacy_notice');
  const [viewMode, setViewMode] = useState<'formatted' | 'raw'>('formatted');
  const [copied, setCopied] = useState(false);

  const currentMeta = DRAFT_TABS.find((t) => t.key === activeTab)!;
  const content = report.policy_drafts[activeTab];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const handleDownloadSingle = () => {
    const host = (() => {
      try {
        return new URL(report.target_url).hostname.replace(/^www\./, '');
      } catch {
        return 'dpdp';
      }
    })();
    downloadMarkdownFile(`${host}-${currentMeta.fileSuffix}`, content);
  };

  return (
    <div className="max-w-5xl mx-auto py-8 px-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Audit-Ready Policy Drafts
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Drafted specifically from detected channels and processors. Review bracketed
            legal placeholders with counsel before publishing.
          </p>
        </div>

        <button
          type="button"
          onClick={() => downloadFullMarkdownPack(report)}
          className="h-9 px-3.5 bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Download All (.md)</span>
        </button>
      </div>

      {/* Tabs and toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-200/60 rounded-lg"
          role="tablist"
          aria-label="Policy draft selector"
        >
          {DRAFT_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.key
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('formatted')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                viewMode === 'formatted'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Document
            </button>
            <button
              type="button"
              onClick={() => setViewMode('raw')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                viewMode === 'raw'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Markdown
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="h-8 px-3 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-green-700" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadSingle}
            className="h-8 px-3 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>.md</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="h-8 px-3 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Document paper canvas */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-8 py-4 border-b border-slate-200 bg-slate-50/50 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span className="font-semibold text-slate-900">{currentMeta.citation}</span>
          <span className="font-mono">{report.target_url.replace(/^https?:\/\//, '')}</span>
        </div>

        <div className="px-8 py-8 lg:px-12 lg:py-10">
          {viewMode === 'formatted' ? (
            <MarkdownDoc content={content} />
          ) : (
            <pre className="font-mono text-xs leading-relaxed text-slate-800 whitespace-pre-wrap break-words bg-slate-50 p-5 rounded-lg border border-slate-200">
              {content}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
