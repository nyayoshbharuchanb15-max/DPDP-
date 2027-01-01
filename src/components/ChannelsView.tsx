import { useMemo, useState } from 'react';
import { Download, ExternalLink, Search } from 'lucide-react';
import { DpdpAuditReport } from '../types/dpdp';
import { downloadChannelsCsv, safeExternalHref } from '../utils/export';

interface ChannelsViewProps {
  report: DpdpAuditReport;
}

export function ChannelsView({ report }: ChannelsViewProps) {
  const [query, setQuery] = useState('');

  const filteredChannels = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return report.collection_channels;
    return report.collection_channels.filter(
      (ch) =>
        ch.channel_name.toLowerCase().includes(q) ||
        (ch.page_url || '').toLowerCase().includes(q) ||
        ch.input_fields.some((f) => f.toLowerCase().includes(q)) ||
        ch.personal_data_categories.some((c) => c.toLowerCase().includes(q))
    );
  }, [report.collection_channels, query]);

  const categorySummary = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ch of report.collection_channels) {
      for (const cat of ch.personal_data_categories) {
        const key = cat.trim();
        if (key) counts.set(key, (counts.get(key) || 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [report.collection_channels]);

  return (
    <div className="max-w-6xl mx-auto py-8 px-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Data Collection Channels
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Inventory of first-party forms, checkout flows, chat widgets, cookies, and
            personal data categories mapped from {report.target_url.replace(/^https?:\/\//, '')}.
          </p>
        </div>

        <button
          type="button"
          onClick={() => downloadChannelsCsv(report)}
          className="h-9 px-3.5 bg-white border border-slate-300 text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Export RoPA CSV</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative max-w-sm w-full">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter channels, fields, or categories..."
            className="w-full h-9 pl-9 pr-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-800"
          />
        </div>
        <span className="text-xs text-slate-500 tabular-nums">
          Showing {filteredChannels.length} of {report.collection_channels.length} channels
        </span>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                <th className="py-3 px-4 w-[24%]">Channel</th>
                <th className="py-3 px-4 w-[38%]">Input fields captured</th>
                <th className="py-3 px-4 w-[38%]">Personal data categories</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm align-top">
              {filteredChannels.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-10 px-4 text-center text-sm text-slate-500">
                    No channels match &ldquo;{query}&rdquo;.
                  </td>
                </tr>
              ) : (
                filteredChannels.map((ch, idx) => {
                  const href = ch.page_url ? safeExternalHref(ch.page_url) : null;
                  return (
                    <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900">{ch.channel_name}</p>
                        {ch.page_url && (
                          <div className="mt-1 text-xs font-mono text-slate-500 truncate max-w-[240px]">
                            {href ? (
                              <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 hover:text-blue-900 hover:underline"
                              >
                                <span className="truncate">
                                  {ch.page_url.replace(/^https?:\/\//, '')}
                                </span>
                                <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                              </a>
                            ) : (
                              ch.page_url
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 leading-relaxed">
                        {ch.input_fields.length ? (
                          ch.input_fields.join(' · ')
                        ) : (
                          <span className="text-slate-400">Automated / implicit collection</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 leading-relaxed">
                        {ch.personal_data_categories.join(' · ')}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {categorySummary.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">
            Personal data category frequency
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-2.5">
            {categorySummary.map(([category, count]) => (
              <div
                key={category}
                className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100 text-xs"
              >
                <span className="text-slate-700 truncate">{category}</span>
                <span className="font-mono tabular-nums text-slate-900 shrink-0">
                  {count} {count === 1 ? 'channel' : 'channels'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
