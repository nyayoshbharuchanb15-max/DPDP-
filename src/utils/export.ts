import { DpdpAuditReport, extractPureSchemaReport } from '../types/dpdp';

function slugifyHost(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, '').replace(/[^a-z0-9.-]+/gi, '-').toLowerCase();
  } catch {
    return 'dpdp-audit';
  }
}

export function formatAuditDate(iso?: string): string {
  if (!iso) return 'Date not recorded';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function safeExternalHref(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}

function escapeCsvCell(value: string): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadPureJson(report: DpdpAuditReport): void {
  const pure = extractPureSchemaReport(report);
  const filename = `${slugifyHost(report.target_url)}-dpdp-audit.json`;
  triggerDownload(filename, JSON.stringify(pure, null, 2), 'application/json;charset=utf-8');
}

export function downloadChannelsCsv(report: DpdpAuditReport): void {
  const headers = ['Channel Name', 'Page URL', 'Input Fields', 'Personal Data Categories'];
  const rows = report.collection_channels.map((ch) => [
    escapeCsvCell(ch.channel_name),
    escapeCsvCell(ch.page_url || report.target_url),
    escapeCsvCell(ch.input_fields.join('; ')),
    escapeCsvCell(ch.personal_data_categories.join('; ')),
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const filename = `${slugifyHost(report.target_url)}-data-channels-ropa.csv`;
  triggerDownload(filename, csv, 'text/csv;charset=utf-8');
}

export function downloadGapAssessmentCsv(report: DpdpAuditReport): void {
  const headers = ['Statutory Requirement', 'Status', 'Finding Details', 'Remediation Action'];
  const rows = report.dpdp_gap_assessment.map((gap) => [
    escapeCsvCell(gap.statutory_requirement),
    escapeCsvCell(gap.status),
    escapeCsvCell(gap.finding_details),
    escapeCsvCell(gap.remediation_action),
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const filename = `${slugifyHost(report.target_url)}-dpdp-gap-assessment.csv`;
  triggerDownload(filename, csv, 'text/csv;charset=utf-8');
}

export function downloadMarkdownFile(filenameBase: string, content: string): void {
  triggerDownload(`${filenameBase}.md`, content, 'text/markdown;charset=utf-8');
}

export function downloadFullMarkdownPack(report: DpdpAuditReport): void {
  const slug = slugifyHost(report.target_url);
  const md = [
    `# DPDP Act, 2023 & Rules, 2025 Compliance Pack`,
    ``,
    `- **Target URL:** ${report.target_url}`,
    `- **Audit Timestamp:** ${report.audit_timestamp || 'N/A'}`,
    ``,
    `---`,
    ``,
    `## 1. Standalone Privacy Notice (Section 5 & Rule 3)`,
    ``,
    report.policy_drafts.standalone_privacy_notice,
    ``,
    `---`,
    ``,
    `## 2. Just-in-Time Consent Copy (Section 6)`,
    ``,
    report.policy_drafts.just_in_time_consent_copy,
    ``,
    `---`,
    ``,
    `## 3. Grievance Redressal SOP (Section 8(10) & Rule 14(3))`,
    ``,
    report.policy_drafts.grievance_redressal_sop,
  ].join('\n');
  triggerDownload(`${slug}-dpdp-policy-pack.md`, md, 'text/markdown;charset=utf-8');
}
