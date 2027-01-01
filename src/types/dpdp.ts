export type ComplianceStatus = 'Compliant' | 'Non-Compliant' | 'Partial';

export interface CollectionChannel {
  channel_name: string;
  page_url?: string;
  input_fields: string[];
  personal_data_categories: string[];
}

export interface TrackingAndThirdParties {
  cookies_detected: boolean;
  third_party_pixels: string[];
  processors_identified: string[];
}

export interface DpdpGapItem {
  statutory_requirement: string;
  status: ComplianceStatus;
  finding_details: string;
  remediation_action: string;
}

export interface PolicyDrafts {
  standalone_privacy_notice: string;
  just_in_time_consent_copy: string;
  grievance_redressal_sop: string;
}

/**
 * Strict output schema matching the user's DPDP specification.
 * Exported JSON files contain ONLY these fields.
 */
export interface DpdpAuditReport {
  target_url: string;
  audit_timestamp?: string;
  collection_channels: CollectionChannel[];
  tracking_and_third_parties?: TrackingAndThirdParties;
  dpdp_gap_assessment: DpdpGapItem[];
  policy_drafts: PolicyDrafts;
}

export interface GroundedSource {
  url: string;
  title?: string;
}

export interface AuditRunMetadata {
  scan_mode: 'live_html' | 'live_html_plus_web' | 'web_grounded' | 'pasted_content';
  pages_fetched: string[];
  cmp_detected: string[];
  cookie_header_count: number;
  fetch_warning?: string;
  sources: GroundedSource[];
}

export interface SavedAuditEntry {
  id: string;
  createdAt: string;
  report: DpdpAuditReport;
  meta: AuditRunMetadata;
  orgContext?: OrganizationContext;
  remediationChecks: Record<number, 'open' | 'in_progress' | 'done'>;
}

export interface OrganizationContext {
  organizationName: string;
  sector: string;
  dpoEmail: string;
  isSdf: boolean;
  processesChildrenData: boolean;
}

export interface SchemaValidationResult {
  valid: boolean;
  checks: Array<{
    field: string;
    passed: boolean;
    detail: string;
  }>;
}

export function validateDpdpReportSchema(data: unknown): SchemaValidationResult {
  const checks: SchemaValidationResult['checks'] = [];

  const isObj = typeof data === 'object' && data !== null && !Array.isArray(data);
  if (!isObj) {
    return {
      valid: false,
      checks: [{ field: 'root', passed: false, detail: 'Payload must be a JSON object.' }],
    };
  }

  const obj = data as Record<string, unknown>;

  const hasTargetUrl = typeof obj.target_url === 'string' && obj.target_url.trim().length > 0;
  checks.push({
    field: 'target_url',
    passed: hasTargetUrl,
    detail: hasTargetUrl ? 'Non-empty string' : 'Required non-empty string missing',
  });

  const hasTimestamp = typeof obj.audit_timestamp === 'string' && obj.audit_timestamp.trim().length > 0;
  checks.push({
    field: 'audit_timestamp',
    passed: hasTimestamp,
    detail: hasTimestamp ? 'ISO timestamp recorded' : 'Optional timestamp omitted',
  });

  const channels = obj.collection_channels;
  const channelsValid =
    Array.isArray(channels) &&
    channels.every((c) => {
      if (typeof c !== 'object' || c === null) return false;
      const item = c as Record<string, unknown>;
      return (
        typeof item.channel_name === 'string' &&
        Array.isArray(item.input_fields) &&
        Array.isArray(item.personal_data_categories)
      );
    });
  checks.push({
    field: 'collection_channels[]',
    passed: channelsValid,
    detail: channelsValid
      ? `${(channels as unknown[]).length} valid channel entries`
      : 'Each entry requires channel_name, input_fields[], personal_data_categories[]',
  });

  const tracking = obj.tracking_and_third_parties;
  const trackingValid =
    tracking === undefined ||
    (typeof tracking === 'object' &&
      tracking !== null &&
      typeof (tracking as Record<string, unknown>).cookies_detected === 'boolean');
  checks.push({
    field: 'tracking_and_third_parties',
    passed: trackingValid,
    detail: trackingValid ? 'Valid tracking structure' : 'cookies_detected must be boolean',
  });

  const gaps = obj.dpdp_gap_assessment;
  const validStatuses = new Set(['Compliant', 'Non-Compliant', 'Partial']);
  const gapsValid =
    Array.isArray(gaps) &&
    gaps.every((g) => {
      if (typeof g !== 'object' || g === null) return false;
      const item = g as Record<string, unknown>;
      return (
        typeof item.statutory_requirement === 'string' &&
        typeof item.status === 'string' &&
        validStatuses.has(item.status) &&
        typeof item.finding_details === 'string' &&
        typeof item.remediation_action === 'string'
      );
    });
  checks.push({
    field: 'dpdp_gap_assessment[]',
    passed: gapsValid,
    detail: gapsValid
      ? `${(gaps as unknown[]).length} statutory findings with valid status enums`
      : 'Invalid status enum or missing required finding fields',
  });

  const drafts = obj.policy_drafts;
  const draftsValid =
    typeof drafts === 'object' &&
    drafts !== null &&
    typeof (drafts as Record<string, unknown>).standalone_privacy_notice === 'string' &&
    typeof (drafts as Record<string, unknown>).just_in_time_consent_copy === 'string' &&
    typeof (drafts as Record<string, unknown>).grievance_redressal_sop === 'string';
  checks.push({
    field: 'policy_drafts',
    passed: draftsValid,
    detail: draftsValid
      ? 'All 3 statutory drafts present'
      : 'Requires standalone_privacy_notice, just_in_time_consent_copy, grievance_redressal_sop',
  });

  const valid = hasTargetUrl && channelsValid && trackingValid && gapsValid && draftsValid;
  return { valid, checks };
}

export function extractPureSchemaReport(report: DpdpAuditReport): DpdpAuditReport {
  return {
    target_url: report.target_url,
    ...(report.audit_timestamp ? { audit_timestamp: report.audit_timestamp } : {}),
    collection_channels: report.collection_channels.map((ch) => ({
      channel_name: ch.channel_name,
      ...(ch.page_url ? { page_url: ch.page_url } : {}),
      input_fields: ch.input_fields,
      personal_data_categories: ch.personal_data_categories,
    })),
    ...(report.tracking_and_third_parties
      ? {
          tracking_and_third_parties: {
            cookies_detected: Boolean(report.tracking_and_third_parties.cookies_detected),
            third_party_pixels: report.tracking_and_third_parties.third_party_pixels ?? [],
            processors_identified: report.tracking_and_third_parties.processors_identified ?? [],
          },
        }
      : {}),
    dpdp_gap_assessment: report.dpdp_gap_assessment.map((gap) => ({
      statutory_requirement: gap.statutory_requirement,
      status: gap.status,
      finding_details: gap.finding_details,
      remediation_action: gap.remediation_action,
    })),
    policy_drafts: {
      standalone_privacy_notice: report.policy_drafts.standalone_privacy_notice,
      just_in_time_consent_copy: report.policy_drafts.just_in_time_consent_copy,
      grievance_redressal_sop: report.policy_drafts.grievance_redressal_sop,
    },
  };
}
