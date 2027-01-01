import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FileText,
  Layers,
  LayoutDashboard,
  Menu,
  Plus,
  Scale,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  AuditRunMetadata,
  DpdpAuditReport,
  extractPureSchemaReport,
  OrganizationContext,
  SavedAuditEntry,
} from './types/dpdp';
import { downloadPureJson } from './utils/export';
import { AuditFormView } from './components/AuditFormView';
import { OverviewView } from './components/OverviewView';
import { ChannelsView } from './components/ChannelsView';
import { TrackersView } from './components/TrackersView';
import { GapAssessmentView } from './components/GapAssessmentView';
import { PolicyDraftsView } from './components/PolicyDraftsView';
import { RawJsonView } from './components/RawJsonView';

type ViewId = 'new' | 'overview' | 'channels' | 'trackers' | 'gaps' | 'policies' | 'json';

const STORAGE_KEY = 'vidhidpdp_audit_history_v1';

const VIEW_LABELS: Record<ViewId, string> = {
  new: 'New Audit',
  overview: 'Overview',
  channels: 'Data Channels',
  trackers: 'Trackers & Processors',
  gaps: 'Gap Assessment',
  policies: 'Policy Drafts',
  json: 'JSON Schema',
};

function loadSavedHistory(): SavedAuditEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [history, setHistory] = useState<SavedAuditEntry[]>(() => loadSavedHistory());
  const [activeAuditId, setActiveAuditId] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<ViewId>('new');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [isRunning, setIsRunning] = useState(false);
  const [runningStep, setRunningStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [copiedHeaderJson, setCopiedHeaderJson] = useState(false);

  const stepTimerRef = useRef<number | null>(null);

  const activeAudit = history.find((item) => item.id === activeAuditId) || null;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch {
      // ignore quota failures
    }
  }, [history]);

  useEffect(() => {
    return () => {
      if (stepTimerRef.current !== null) {
        window.clearInterval(stepTimerRef.current);
      }
    };
  }, []);

  const handleRunAudit = async (payload: {
    mode: 'url' | 'paste';
    targetUrl: string;
    pastedContent: string;
    orgContext: OrganizationContext;
  }) => {
    setError(null);
    setIsRunning(true);
    setRunningStep(0);

    if (stepTimerRef.current !== null) {
      window.clearInterval(stepTimerRef.current);
    }
    stepTimerRef.current = window.setInterval(() => {
      setRunningStep((prev) => (prev < 3 ? prev + 1 : 3));
    }, 3800);

    try {
      const response = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        report?: DpdpAuditReport;
        meta?: AuditRunMetadata;
        error?: string;
      };

      if (!response.ok || !data.report || !data.meta) {
        throw new Error(data.error || 'The audit request failed. Please try again.');
      }

      const id = `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const entry: SavedAuditEntry = {
        id,
        createdAt: new Date().toISOString(),
        report: data.report,
        meta: data.meta,
        orgContext: payload.orgContext,
        remediationChecks: {},
      };

      setHistory((prev) => [entry, ...prev].slice(0, 20));
      setActiveAuditId(id);
      setActiveView('overview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete the audit.');
    } finally {
      if (stepTimerRef.current !== null) {
        window.clearInterval(stepTimerRef.current);
        stepTimerRef.current = null;
      }
      setIsRunning(false);
    }
  };

  const handleSelectAudit = (id: string) => {
    setActiveAuditId(id);
    setActiveView('overview');
    setError(null);
    setSidebarOpen(false);
  };

  const handleDeleteAudit = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    if (activeAuditId === id) {
      setActiveAuditId(null);
      setActiveView('new');
    }
  };

  const handleUpdateRemediationCheck = (
    index: number,
    state: 'open' | 'in_progress' | 'done'
  ) => {
    if (!activeAuditId) return;
    setHistory((prev) =>
      prev.map((entry) =>
        entry.id === activeAuditId
          ? {
              ...entry,
              remediationChecks: {
                ...entry.remediationChecks,
                [index]: state,
              },
            }
          : entry
      )
    );
  };

  const handleCopyHeaderJson = async () => {
    if (!activeAudit) return;
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(extractPureSchemaReport(activeAudit.report), null, 2)
      );
      setCopiedHeaderJson(true);
      setTimeout(() => setCopiedHeaderJson(false), 1800);
    } catch {
      // ignore
    }
  };

  const reportNavItems: Array<{
    id: Exclude<ViewId, 'new'>;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    {
      id: 'channels',
      label: 'Data Channels',
      icon: Layers,
      count: activeAudit?.report.collection_channels.length,
    },
    {
      id: 'trackers',
      label: 'Trackers & Processors',
      icon: ShieldCheck,
      count: activeAudit
        ? (activeAudit.report.tracking_and_third_parties?.third_party_pixels?.length ?? 0) +
          (activeAudit.report.tracking_and_third_parties?.processors_identified?.length ?? 0)
        : undefined,
    },
    {
      id: 'gaps',
      label: 'Gap Assessment',
      icon: Scale,
      count: activeAudit?.report.dpdp_gap_assessment.length,
    },
    { id: 'policies', label: 'Policy Drafts', icon: FileText },
    { id: 'json', label: 'JSON Schema', icon: Code2 },
  ];

  const handleNavClick = (view: ViewId) => {
    setActiveView(view);
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#f7f8fa] text-slate-900">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/30 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar (248px) */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-[248px] shrink-0 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-14 px-5 border-b border-slate-200 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => handleNavClick('new')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            VidhiDPDP
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 flex-1 overflow-y-auto flex flex-col gap-6">
          <div>
            <button
              type="button"
              onClick={() => handleNavClick('new')}
              className={`w-full h-9 px-3 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                activeView === 'new'
                  ? 'bg-blue-900 text-white'
                  : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
              }`}
            >
              <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">New Audit</span>
            </button>
          </div>

          {activeAudit && (
            <div>
              <p className="px-3 mb-2 text-xs font-medium text-slate-500 truncate">
                {activeAudit.report.target_url.replace(/^https?:\/\//, '')}
              </p>
              <nav aria-label="Audit report sections" className="space-y-0.5">
                {reportNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavClick(item.id)}
                      className={`w-full h-9 px-3 rounded-lg text-[13px] font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-blue-50 text-blue-900'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="truncate whitespace-nowrap">{item.label}</span>
                      </span>
                      {typeof item.count === 'number' && (
                        <span
                          className={`text-xs font-mono tabular-nums shrink-0 ${
                            isActive ? 'text-blue-800' : 'text-slate-400'
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
          )}

          {history.length > 0 && (
            <div>
              <p className="px-3 mb-2 text-xs font-medium text-slate-500">Saved audits</p>
              <ul className="space-y-0.5">
                {history.map((entry) => {
                  const isCurrent = entry.id === activeAuditId && activeView !== 'new';
                  return (
                    <li
                      key={entry.id}
                      className={`group flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 transition-colors ${
                        isCurrent ? 'bg-slate-100' : 'hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectAudit(entry.id)}
                        className="flex-1 text-left text-xs text-slate-700 hover:text-slate-900 truncate cursor-pointer px-1"
                        title={entry.report.target_url}
                      >
                        {entry.report.target_url.replace(/^https?:\/\//, '')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAudit(entry.id)}
                        aria-label={`Remove ${entry.report.target_url}`}
                        className="p-1 text-slate-300 hover:text-red-700 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        {/* Statutory Milestone Reference Footer */}
        <div className="px-5 py-4 border-t border-slate-200 text-xs text-slate-500 space-y-1.5 shrink-0">
          <p className="font-semibold text-slate-800">DPDP Rules, 2025</p>
          <p className="leading-snug tabular-nums">Consent Manager · Nov 2026</p>
          <p className="leading-snug tabular-nums">Core Compliance · May 2027</p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract */}
        <header className="sticky top-0 z-20 h-14 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-xs text-slate-500 min-w-0"
            >
              <button
                type="button"
                onClick={() => handleNavClick('new')}
                className="hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Audits
              </button>
              {activeAudit && activeView !== 'new' && (
                <>
                  <span aria-hidden="true">/</span>
                  <span className="truncate max-w-[180px] sm:max-w-[260px] text-slate-700">
                    {activeAudit.report.target_url.replace(/^https?:\/\//, '')}
                  </span>
                </>
              )}
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 whitespace-nowrap shrink-0">
                {VIEW_LABELS[activeView]}
              </span>
            </nav>
          </div>

          {activeAudit && activeView !== 'new' ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyHeaderJson}
                className="h-8 px-3 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedHeaderJson ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-green-700" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Copy JSON</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => downloadPureJson(activeAudit.report)}
                className="h-8 px-3 bg-blue-900 text-white rounded-lg text-xs font-medium hover:bg-blue-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Export JSON</span>
              </button>
            </div>
          ) : (
            <span className="text-xs text-slate-500 whitespace-nowrap shrink-0 hidden sm:inline">
              Section 5 · Section 6 · Section 8(10)
            </span>
          )}
        </header>

        <main className="flex-1 min-w-0">
          {activeView === 'new' || !activeAudit ? (
            <AuditFormView
              isRunning={isRunning}
              runningStep={runningStep}
              error={error}
              history={history}
              onRunAudit={handleRunAudit}
              onSelectAudit={handleSelectAudit}
              onDeleteAudit={handleDeleteAudit}
            />
          ) : activeView === 'overview' ? (
            <OverviewView
              audit={activeAudit}
              onNavigate={(v) => setActiveView(v)}
            />
          ) : activeView === 'channels' ? (
            <ChannelsView report={activeAudit.report} />
          ) : activeView === 'trackers' ? (
            <TrackersView audit={activeAudit} />
          ) : activeView === 'gaps' ? (
            <GapAssessmentView
              audit={activeAudit}
              onUpdateCheck={handleUpdateRemediationCheck}
            />
          ) : activeView === 'policies' ? (
            <PolicyDraftsView report={activeAudit.report} />
          ) : (
            <RawJsonView report={activeAudit.report} />
          )}
        </main>
      </div>
    </div>
  );
}
