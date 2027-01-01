import { useMemo, useState } from 'react';
import { Check, CheckCircle2, Copy, Download, AlertCircle } from 'lucide-react';
import {
  DpdpAuditReport,
  extractPureSchemaReport,
  validateDpdpReportSchema,
} from '../types/dpdp';
import { downloadPureJson } from '../utils/export';

interface RawJsonViewProps {
  report: DpdpAuditReport;
}

export function RawJsonView({ report }: RawJsonViewProps) {
  const [copied, setCopied] = useState(false);

  const pureReport = useMemo(() => extractPureSchemaReport(report), [report]);
  const jsonString = useMemo(() => JSON.stringify(pureReport, null, 2), [pureReport]);
  const validation = useMemo(() => validateDpdpReportSchema(pureReport), [pureReport]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(jsonString);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="max-w-6xl mx-auto py-8 px-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Structured JSON Output
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pure schema-compliant payload ready for API pipelines, GRC imports, or audit
            archives. Internal UI notes and remediation checks are excluded.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="h-9 px-3.5 bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-green-700" aria-hidden="true" />
                <span>Copied JSON</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copy JSON</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => downloadPureJson(report)}
            className="h-9 px-3.5 bg-blue-900 text-white text-xs font-medium rounded-lg hover:bg-blue-800 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download .json</span>
          </button>
        </div>
      </div>

      {/* Schema validation summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            JSON Schema compliance check
          </h2>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
              validation.valid ? 'text-green-800' : 'text-red-800'
            }`}
          >
            {validation.valid ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-green-700" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 text-red-700" aria-hidden="true" />
            )}
            <span>{validation.valid ? 'Schema valid' : 'Validation issues found'}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2 text-xs">
          {validation.checks.map((check) => (
            <div
              key={check.field}
              className="flex items-start gap-2 py-1.5 border-b border-slate-100"
            >
              {check.passed ? (
                <CheckCircle2
                  className="w-3.5 h-3.5 text-green-700 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <AlertCircle
                  className="w-3.5 h-3.5 text-red-700 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0">
                <p className="font-mono font-medium text-slate-900">{check.field}</p>
                <p className="text-slate-500">{check.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Monospace JSON output */}
      <section className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span className="font-mono">dpdp-audit-output.json</span>
          <span className="tabular-nums font-mono">
            {(new Blob([jsonString]).size / 1024).toFixed(1)} KB
          </span>
        </div>
        <pre className="p-5 overflow-x-auto max-h-[65vh] overflow-y-auto text-xs font-mono leading-relaxed text-slate-100">
          {jsonString}
        </pre>
      </section>
    </div>
  );
}
