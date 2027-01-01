import 'dotenv/config';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const DPDP_SYSTEM_INSTRUCTIONS = `You are an expert Data Protection Officer (DPO) and Legal Technologist specializing in compliance under India's Digital Personal Data Protection Act, 2023 (DPDP Act) and the DPDP Rules, 2025 (including the November 2026 Consent Manager interoperability milestone and May 2027 core compliance deadline).

Your objective is to analyze a target organization's website URL provided by the user, extract all first-party personal data collection channels, input fields, cookies, tracking mechanisms, and third-party data flows, perform a rigorous compliance gap assessment, and generate audit-ready compliance artifacts (standalone Privacy Notice per Section 5/Rule 3, itemized just-in-time consent copy per Section 6, and Grievance Redressal Policy per Section 8(10)/Rule 14(3) with <=90-day SLA).

Ground every finding strictly in the evidence provided (fetched HTML signals, policy text, headers, cookies, scripts, or web-grounded findings). When a mechanism cannot be directly observed from public pages (for example, internal retention schedules, DPA clauses with processors, or breach notification workflows), explicitly state that it could not be verified publicly and mark it as "Partial" or "Non-Compliant" with concrete remediation guidance rather than inventing fake claims.

Include a comprehensive DPDP gap assessment covering at least 10-12 distinct statutory requirements across:
- Notice (Section 5 & Rule 3: standalone, clear, plain language, itemized personal data & purposes, rights/withdrawal link, Eighth Schedule languages availability)
- Consent (Section 6: free, specific, informed, unconditional, unambiguous affirmative action; no pre-ticked boxes; itemized consent per purpose; easy withdrawal parity)
- Consent Manager Interoperability (Section 6(7)-(9) & Nov 2026 milestone)
- Purpose Limitation & Data Minimization (Section 6 & 8)
- Storage Limitation & Erasure / Retention (Section 8(7) & Rule 8)
- Security Safeguards (Section 8(5) & Rule 6)
- Personal Data Breach Notification (Section 8(6) & Rule 7: Board and Data Principal notification)
- Data Principal Rights (Sections 11-14: access, correction, erasure, nomination, withdrawal)
- Grievance Redressal Mechanism (Section 8(10) & Rule 14(3): published DPO/contact details, <=90-day SLA, escalation to Data Protection Board of India)
- Data Processors & Contractual Obligations (Section 8(2): valid DPAs, flow-down obligations)
- Cross-Border Data Transfer Notice & Safeguards (Section 16)
- Children's Data & Verifiable Parental Consent / Behavioral Tracking Ban (Section 9 & Rule 10) — if applicable or relevant to general public sites

In policy_drafts, write thorough, authentic, audit-ready legal drafts tailored specifically to the target organization's discovered channels, input fields, categories of personal data, pixels, and processors. Include placeholders in square brackets ONLY where genuinely unknown internal legal details (like registered CIN, physical address, or officer phone number) must be completed by the client's counsel.

Output your analysis strictly in the requested JSON format adhering to the provided schema.`;

const DPDP_JSON_SCHEMA = {
  type: 'object',
  properties: {
    target_url: { type: 'string' },
    audit_timestamp: { type: 'string' },
    collection_channels: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          channel_name: { type: 'string' },
          page_url: { type: 'string' },
          input_fields: { type: 'array', items: { type: 'string' } },
          personal_data_categories: { type: 'array', items: { type: 'string' } },
        },
        required: ['channel_name', 'input_fields', 'personal_data_categories'],
      },
    },
    tracking_and_third_parties: {
      type: 'object',
      properties: {
        cookies_detected: { type: 'boolean' },
        third_party_pixels: { type: 'array', items: { type: 'string' } },
        processors_identified: { type: 'array', items: { type: 'string' } },
      },
      required: ['cookies_detected', 'third_party_pixels', 'processors_identified'],
    },
    dpdp_gap_assessment: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          statutory_requirement: { type: 'string' },
          status: { type: 'string', enum: ['Compliant', 'Non-Compliant', 'Partial'] },
          finding_details: { type: 'string' },
          remediation_action: { type: 'string' },
        },
        required: ['statutory_requirement', 'status', 'finding_details', 'remediation_action'],
      },
    },
    policy_drafts: {
      type: 'object',
      properties: {
        standalone_privacy_notice: { type: 'string' },
        just_in_time_consent_copy: { type: 'string' },
        grievance_redressal_sop: { type: 'string' },
      },
      required: [
        'standalone_privacy_notice',
        'just_in_time_consent_copy',
        'grievance_redressal_sop',
      ],
    },
  },
  required: ['target_url', 'collection_channels', 'dpdp_gap_assessment', 'policy_drafts'],
};

// Known tracker / pixel / processor signatures for deterministic extraction
const TRACKER_SIGNATURES: Array<{ pattern: RegExp; label: string; type: 'pixel' | 'processor' }> = [
  { pattern: /googletagmanager\.com|gtm\.js/i, label: 'Google Tag Manager', type: 'processor' },
  { pattern: /google-analytics\.com|gtag\/js|analytics\.js/i, label: 'Google Analytics (GA4)', type: 'pixel' },
  { pattern: /connect\.facebook\.net|fbevents\.js|facebook\.com\/tr/i, label: 'Meta Pixel (Facebook)', type: 'pixel' },
  { pattern: /snap\.licdn\.com|linkedin\.com\/px/i, label: 'LinkedIn Insight Tag', type: 'pixel' },
  { pattern: /analytics\.tiktok\.com|tiktok\.com\/i18n/i, label: 'TikTok Pixel', type: 'pixel' },
  { pattern: /static\.ads-twitter\.com|analytics\.twitter\.com/i, label: 'X (Twitter) Conversion Pixel', type: 'pixel' },
  { pattern: /doubleclick\.net|googlesyndication\.com|googleadservices\.com/i, label: 'Google Ads / DoubleClick', type: 'pixel' },
  { pattern: /clarity\.ms/i, label: 'Microsoft Clarity', type: 'pixel' },
  { pattern: /hotjar\.com/i, label: 'Hotjar Session Replay', type: 'pixel' },
  { pattern: /cdn\.segment\.com|api\.segment\.io/i, label: 'Twilio Segment CDP', type: 'processor' },
  { pattern: /cdn\.mxpnl\.com|mixpanel\.com/i, label: 'Mixpanel Analytics', type: 'processor' },
  { pattern: /amplitude\.com/i, label: 'Amplitude Analytics', type: 'processor' },
  { pattern: /clevertap\.com|d2r1yp2w7bby2u\.cloudfront\.net/i, label: 'CleverTap', type: 'processor' },
  { pattern: /moengage\.com/i, label: 'MoEngage', type: 'processor' },
  { pattern: /webengage\.com/i, label: 'WebEngage', type: 'processor' },
  { pattern: /razorpay\.com/i, label: 'Razorpay Payment Gateway', type: 'processor' },
  { pattern: /js\.stripe\.com|stripe\.com/i, label: 'Stripe Payments', type: 'processor' },
  { pattern: /paytm\.in|paytm\.com/i, label: 'Paytm Payments', type: 'processor' },
  { pattern: /phonepe\.com/i, label: 'PhonePe Payments', type: 'processor' },
  { pattern: /cashfree\.com/i, label: 'Cashfree Payments', type: 'processor' },
  { pattern: /intercom\.io|intercomcdn\.com/i, label: 'Intercom Chat Widget', type: 'processor' },
  { pattern: /zdassets\.com|zendesk\.com/i, label: 'Zendesk Support', type: 'processor' },
  { pattern: /freshchat\.com|freshdesk\.com|freshworks\.com/i, label: 'Freshworks / Freshchat', type: 'processor' },
  { pattern: /crisp\.chat/i, label: 'Crisp Live Chat', type: 'processor' },
  { pattern: /tawk\.to/i, label: 'Tawk.to Live Chat', type: 'processor' },
  { pattern: /hubspot\.com|hs-scripts\.com|hsforms\.net/i, label: 'HubSpot CRM & Forms', type: 'processor' },
  { pattern: /force\.com|salesforce\.com/i, label: 'Salesforce', type: 'processor' },
  { pattern: /sentry\.io|sentry-cdn\.com/i, label: 'Sentry Error Monitoring', type: 'processor' },
  { pattern: /datadoghq/i, label: 'Datadog RUM', type: 'processor' },
  { pattern: /cloudflareinsights\.com/i, label: 'Cloudflare Web Analytics', type: 'processor' },
  { pattern: /recaptcha|www\.google\.com\/recaptcha/i, label: 'Google reCAPTCHA', type: 'processor' },
  { pattern: /challenges\.cloudflare\.com/i, label: 'Cloudflare Turnstile', type: 'processor' },
  { pattern: /youtube\.com\/embed|vimeo\.com/i, label: 'Embedded Video Player (YouTube/Vimeo)', type: 'pixel' },
  { pattern: /typeform\.com/i, label: 'Typeform', type: 'processor' },
  { pattern: /mailchimp\.com|list-manage\.com/i, label: 'Mailchimp', type: 'processor' },
  { pattern: /braze\.com/i, label: 'Braze', type: 'processor' },
  { pattern: /fullstory\.com/i, label: 'FullStory', type: 'pixel' },
  { pattern: /posthog\.com/i, label: 'PostHog', type: 'processor' },
  { pattern: /plausible\.io/i, label: 'Plausible Analytics', type: 'processor' },
  { pattern: /zoho\.com|zohocdn\.com|salesiq/i, label: 'Zoho SalesIQ / CRM', type: 'processor' },
];

const CMP_SIGNATURES: Array<{ pattern: RegExp; name: string }> = [
  { pattern: /onetrust|cookielaw\.org|optanon/i, name: 'OneTrust' },
  { pattern: /cookiebot\.com/i, name: 'Cookiebot' },
  { pattern: /cookieyes\.com/i, name: 'CookieYes' },
  { pattern: /trustarc\.com|truste\.com/i, name: 'TrustArc' },
  { pattern: /didomi\.io/i, name: 'Didomi' },
  { pattern: /osano\.com/i, name: 'Osano' },
  { pattern: /quantcast\.com|__tcfapi/i, name: 'Quantcast Choice / TCF' },
  { pattern: /usercentrics\.eu/i, name: 'Usercentrics' },
  { pattern: /securiti\.ai/i, name: 'Securiti.ai' },
  { pattern: /consentmanager\.net/i, name: 'ConsentManager' },
];

function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(normalized)) {
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (normalized.startsWith('fe80')) return true;
    if (normalized.startsWith('ff')) return true;
    if (normalized.startsWith('::ffff:')) {
      return isPrivateOrReservedIp(normalized.slice(7));
    }
    return false;
  }
  return true;
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let candidate = rawUrl.trim();
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error('Please enter a valid website URL (for example, https://example.in).');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS website URLs are supported.');
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new Error('Local or internal hostnames cannot be scanned.');
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error('Private or reserved IP addresses cannot be scanned.');
    }
    return parsed;
  }

  const records = await dns.lookup(hostname, { all: true });
  if (!records.length) {
    throw new Error('Could not resolve the domain name.');
  }
  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error('Target domain resolves to a restricted network address.');
    }
  }
  return parsed;
}

async function safeFetchPage(initialUrl: string, timeoutMs = 9000, maxBytes = 650_000) {
  let currentUrl = initialUrl;
  const MAX_REDIRECTS = 4;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const safeUrl = await assertSafePublicUrl(currentUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(safeUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; VidhiDPDP-ComplianceAuditor/1.0; +https://dpdp.audit)',
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-IN,en;q=0.9',
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const loc = response.headers.get('location');
        if (!loc) throw new Error(`Redirect without Location header (${response.status})`);
        currentUrl = new URL(loc, safeUrl).toString();
        continue;
      }

      const contentType = response.headers.get('content-type') || '';
      const setCookies =
        typeof response.headers.getSetCookie === 'function'
          ? response.headers.getSetCookie()
          : (response.headers.get('set-cookie') ? [response.headers.get('set-cookie')!] : []);

      // Read up to maxBytes safely
      const reader = response.body?.getReader();
      let received = 0;
      const chunks: Uint8Array[] = [];
      if (reader) {
        while (received < maxBytes) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            const remaining = maxBytes - received;
            chunks.push(value.byteLength > remaining ? value.slice(0, remaining) : value);
            received += Math.min(value.byteLength, remaining);
          }
        }
        try {
          await reader.cancel();
        } catch {
          // ignore
        }
      }

      const totalLen = chunks.reduce((sum, c) => sum + c.byteLength, 0);
      const merged = new Uint8Array(totalLen);
      let offset = 0;
      for (const c of chunks) {
        merged.set(c, offset);
        offset += c.byteLength;
      }
      const html = new TextDecoder('utf-8', { fatal: false }).decode(merged);

      return {
        finalUrl: safeUrl.toString(),
        status: response.status,
        contentType,
        setCookies,
        html,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error('Too many redirects while fetching target URL.');
}

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function stripHtmlToText(html: string, maxChars = 12000): string {
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<\/(p|div|li|h[1-6]|tr|br)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  return decodeEntities(cleaned.replace(/\n+/g, '\n')).slice(0, maxChars);
}

interface ExtractedSignals {
  forms: Array<{ action: string; method: string; fields: string[]; hasCheckbox: boolean }>;
  pixels: string[];
  processors: string[];
  cmpDetected: string[];
  scriptDomains: string[];
  cookiesCount: number;
  cookieNames: string[];
  policyLinks: Array<{ text: string; url: string }>;
  emails: string[];
  title: string;
  textExcerpt: string;
}

function extractAttr(tag: string, attr: string): string | null {
  const regex = new RegExp(`${attr}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const match = tag.match(regex);
  return match ? (match[1] ?? match[2] ?? match[3] ?? '').trim() : null;
}

function extractHtmlSignals(html: string, baseUrl: string, setCookies: string[]): ExtractedSignals {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeEntities(titleMatch[1]).slice(0, 140) : '';

  // Forms and inputs
  const forms: ExtractedSignals['forms'] = [];
  const formRegex = /<form\b([^>]*)>([\s\S]*?)<\/form>/gi;
  let formMatch: RegExpExecArray | null;
  while ((formMatch = formRegex.exec(html)) !== null && forms.length < 20) {
    const attrs = formMatch[1] || '';
    const inner = formMatch[2] || '';
    const action = extractAttr(attrs, 'action') || baseUrl;
    const method = (extractAttr(attrs, 'method') || 'GET').toUpperCase();
    const fieldSet = new Set<string>();
    let hasCheckbox = false;

    const inputRegex = /<(input|select|textarea)\b([^>]*)>/gi;
    let inputMatch: RegExpExecArray | null;
    while ((inputMatch = inputRegex.exec(inner)) !== null) {
      const tagType = inputMatch[1].toLowerCase();
      const inputAttrs = inputMatch[2] || '';
      const type = (extractAttr(inputAttrs, 'type') || tagType).toLowerCase();
      if (type === 'hidden' || type === 'submit' || type === 'button' || type === 'reset') {
        continue;
      }
      if (type === 'checkbox') hasCheckbox = true;
      const name = extractAttr(inputAttrs, 'name');
      const placeholder = extractAttr(inputAttrs, 'placeholder');
      const ariaLabel = extractAttr(inputAttrs, 'aria-label');
      const id = extractAttr(inputAttrs, 'id');
      const label = ariaLabel || placeholder || name || id || type;
      if (label) {
        fieldSet.add(`${label.slice(0, 50)} (${type})`);
      }
    }

    if (fieldSet.size > 0) {
      forms.push({ action, method, fields: Array.from(fieldSet).slice(0, 20), hasCheckbox });
    }
  }

  // Standalone inputs outside forms (common in React/Next marketing sites)
  if (forms.length === 0) {
    const orphanFields = new Set<string>();
    const inputRegex = /<(input|select|textarea)\b([^>]*)>/gi;
    let inputMatch: RegExpExecArray | null;
    while ((inputMatch = inputRegex.exec(html)) !== null) {
      const tagType = inputMatch[1].toLowerCase();
      const inputAttrs = inputMatch[2] || '';
      const type = (extractAttr(inputAttrs, 'type') || tagType).toLowerCase();
      if (type === 'hidden' || type === 'submit' || type === 'button' || type === 'reset') {
        continue;
      }
      const label =
        extractAttr(inputAttrs, 'aria-label') ||
        extractAttr(inputAttrs, 'placeholder') ||
        extractAttr(inputAttrs, 'name') ||
        type;
      orphanFields.add(`${label.slice(0, 50)} (${type})`);
    }
    if (orphanFields.size > 0) {
      forms.push({
        action: baseUrl,
        method: 'DOM',
        fields: Array.from(orphanFields).slice(0, 20),
        hasCheckbox: /type=["']checkbox["']/i.test(html),
      });
    }
  }

  // Script & iframe external domains
  const scriptDomains = new Set<string>();
  const baseOrigin = (() => {
    try {
      return new URL(baseUrl).hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  })();

  const srcRegex = /<(script|iframe|img)\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi;
  let srcMatch: RegExpExecArray | null;
  while ((srcMatch = srcRegex.exec(html)) !== null) {
    const src = srcMatch[2];
    if (src.startsWith('data:') || src.startsWith('javascript:')) continue;
    try {
      const u = new URL(src, baseUrl);
      const host = u.hostname.replace(/^www\./, '');
      if (host && baseOrigin && host !== baseOrigin && !host.endsWith('.' + baseOrigin)) {
        scriptDomains.add(host);
      }
    } catch {
      // ignore invalid URLs
    }
  }

  // Known pixels & processors
  const pixels = new Set<string>();
  const processors = new Set<string>();
  for (const sig of TRACKER_SIGNATURES) {
    if (sig.pattern.test(html)) {
      if (sig.type === 'pixel') pixels.add(sig.label);
      else processors.add(sig.label);
    }
  }

  // CMP detection
  const cmpDetected = new Set<string>();
  for (const cmp of CMP_SIGNATURES) {
    if (cmp.pattern.test(html)) {
      cmpDetected.add(cmp.name);
    }
  }

  // Links to Privacy Policy, Cookie Policy, Terms, Contact, Grievance
  const policyLinks: ExtractedSignals['policyLinks'] = [];
  const seenUrls = new Set<string>();
  const linkRegex = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let linkMatch: RegExpExecArray | null;
  while ((linkMatch = linkRegex.exec(html)) !== null) {
    const href = extractAttr(linkMatch[1] || '', 'href');
    const text = decodeEntities((linkMatch[2] || '').replace(/<[^>]+>/g, ' '));
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('javascript:')) {
      continue;
    }
    const combined = `${href} ${text}`.toLowerCase();
    if (
      /privacy|cookie|grievance|dpo|data[\s_-]?protection|terms|contact|refund|security|legal|opt[\s_-]?out|consent/i.test(
        combined
      )
    ) {
      try {
        const resolved = new URL(href, baseUrl).toString();
        if (!seenUrls.has(resolved) && policyLinks.length < 18) {
          seenUrls.add(resolved);
          policyLinks.push({ text: text.slice(0, 60) || href, url: resolved });
        }
      } catch {
        // ignore
      }
    }
  }

  // Emails found in HTML
  const emailMatches = html.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  const emails = Array.from(
    new Set(
      emailMatches.filter(
        (e) =>
          !/\.(png|jpg|jpeg|gif|svg|webp|css|js)$/i.test(e) &&
          !e.includes('example.') &&
          !e.includes('sentry.io')
      )
    )
  ).slice(0, 12);

  // Cookies from headers
  const cookieNames = setCookies
    .map((header) => header.split(';')[0]?.split('=')[0]?.trim())
    .filter((name): name is string => Boolean(name));

  return {
    forms,
    pixels: Array.from(pixels),
    processors: Array.from(processors),
    cmpDetected: Array.from(cmpDetected),
    scriptDomains: Array.from(scriptDomains).slice(0, 35),
    cookiesCount: cookieNames.length,
    cookieNames: Array.from(new Set(cookieNames)).slice(0, 25),
    policyLinks,
    emails,
    title,
    textExcerpt: stripHtmlToText(html, 9000),
  };
}

function extractGroundedSources(interaction: {
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      annotations?: Array<{ type?: string; url?: string; title?: string }>;
    }>;
  }>;
}): Array<{ url: string; title?: string }> {
  const byUrl = new Map<string, { url: string; title?: string }>();
  for (const step of interaction.steps ?? []) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann.type === 'url_citation' && ann.url && !byUrl.has(ann.url)) {
              byUrl.set(ann.url, { url: ann.url, title: ann.title });
            }
          }
        }
      }
    }
  }
  return Array.from(byUrl.values()).slice(0, 10);
}

const app = express();
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/audit', async (req, res) => {
  try {
    const body = req.body as {
      mode?: 'url' | 'paste';
      targetUrl?: string;
      pastedContent?: string;
      orgContext?: {
        organizationName?: string;
        sector?: string;
        dpoEmail?: string;
        isSdf?: boolean;
        processesChildrenData?: boolean;
      };
    };

    const mode = body.mode === 'paste' ? 'paste' : 'url';
    const rawTargetUrl = typeof body.targetUrl === 'string' ? body.targetUrl.trim() : '';
    const pastedContent = typeof body.pastedContent === 'string' ? body.pastedContent.trim() : '';
    const orgContext = body.orgContext || {};

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'Gemini API key is not configured. Please check Settings > Secrets.',
      });
      return;
    }

    if (mode === 'paste') {
      if (!pastedContent || pastedContent.length < 40) {
        res.status(400).json({
          error: 'Please paste at least 40 characters of HTML markup or privacy policy text.',
        });
        return;
      }
    } else if (!rawTargetUrl) {
      res.status(400).json({ error: 'Please enter a valid website URL to audit.' });
      return;
    }

    const auditTimestamp = new Date().toISOString();
    let finalTargetUrl = rawTargetUrl || 'https://internal-snippet.local';
    let evidenceText = '';
    const pagesFetched: string[] = [];
    let cmpDetected: string[] = [];
    let cookieHeaderCount = 0;
    let fetchWarning: string | undefined;
    let scanMode: 'live_html' | 'live_html_plus_web' | 'web_grounded' | 'pasted_content' =
      'live_html';
    let sources: Array<{ url: string; title?: string }> = [];

    if (mode === 'paste') {
      scanMode = 'pasted_content';
      const extracted = extractHtmlSignals(pastedContent, finalTargetUrl, []);
      cmpDetected = extracted.cmpDetected;
      evidenceText = [
        `SOURCE: User-provided HTML / Privacy Policy snippet for ${finalTargetUrl}`,
        extracted.forms.length ? `DETECTED FORMS:\n${JSON.stringify(extracted.forms, null, 2)}` : 'DETECTED FORMS: None in markup',
        extracted.pixels.length ? `DETECTED PIXELS: ${extracted.pixels.join(', ')}` : '',
        extracted.processors.length ? `DETECTED PROCESSORS: ${extracted.processors.join(', ')}` : '',
        extracted.cmpDetected.length ? `CONSENT MANAGEMENT PLATFORM: ${extracted.cmpDetected.join(', ')}` : 'CONSENT MANAGEMENT PLATFORM: Not detected in snippet',
        extracted.scriptDomains.length ? `EXTERNAL SCRIPT DOMAINS: ${extracted.scriptDomains.join(', ')}` : '',
        extracted.emails.length ? `EMAILS FOUND: ${extracted.emails.join(', ')}` : '',
        `RAW CONTENT EXCERPT:\n${pastedContent.slice(0, 18000)}`,
      ]
        .filter(Boolean)
        .join('\n\n');
    } else {
      // Validate URL first (strict SSRF checks)
      let safeUrl: URL;
      try {
        safeUrl = await assertSafePublicUrl(rawTargetUrl);
        finalTargetUrl = safeUrl.toString();
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Invalid target URL.',
        });
        return;
      }

      let primarySignals: ExtractedSignals | null = null;
      const secondaryPages: Array<{ url: string; label: string; excerpt: string }> = [];

      try {
        const home = await safeFetchPage(finalTargetUrl, 9000, 650_000);
        finalTargetUrl = home.finalUrl;
        if (home.status >= 400) {
          fetchWarning = `Direct fetch returned HTTP ${home.status}. Supplemented with web research.`;
        } else {
          pagesFetched.push(home.finalUrl);
          primarySignals = extractHtmlSignals(home.html, home.finalUrl, home.setCookies);
          cmpDetected = primarySignals.cmpDetected;
          cookieHeaderCount = primarySignals.cookiesCount;

          // Fetch up to 3 high-value same-origin legal/contact pages (privacy, grievance, terms/contact)
          const homeHost = new URL(home.finalUrl).hostname.replace(/^www\./, '');
          const rankedLinks = primarySignals.policyLinks
            .filter((l) => {
              try {
                const h = new URL(l.url).hostname.replace(/^www\./, '');
                return h === homeHost || h.endsWith('.' + homeHost);
              } catch {
                return false;
              }
            })
            .sort((a, b) => {
              const score = (item: { text: string; url: string }) => {
                const s = `${item.text} ${item.url}`.toLowerCase();
                if (s.includes('privacy')) return 1;
                if (s.includes('cookie')) return 2;
                if (s.includes('grievance') || s.includes('dpo')) return 3;
                if (s.includes('contact')) return 4;
                if (s.includes('terms')) return 5;
                return 6;
              };
              return score(a) - score(b);
            })
            .slice(0, 3);

          const secondaryResults = await Promise.allSettled(
            rankedLinks.map(async (link) => {
              const page = await safeFetchPage(link.url, 6000, 400_000);
              if (page.status < 400 && page.html.length > 200) {
                const sig = extractHtmlSignals(page.html, page.finalUrl, page.setCookies);
                pagesFetched.push(page.finalUrl);
                cookieHeaderCount += sig.cookiesCount;
                for (const p of sig.pixels) if (!primarySignals!.pixels.includes(p)) primarySignals!.pixels.push(p);
                for (const p of sig.processors) if (!primarySignals!.processors.includes(p)) primarySignals!.processors.push(p);
                for (const c of sig.cmpDetected) if (!cmpDetected.includes(c)) cmpDetected.push(c);
                for (const f of sig.forms) if (primarySignals!.forms.length < 25) primarySignals!.forms.push(f);
                for (const e of sig.emails) if (!primarySignals!.emails.includes(e)) primarySignals!.emails.push(e);
                return {
                  url: page.finalUrl,
                  label: link.text,
                  excerpt: sig.textExcerpt.slice(0, 6500),
                };
              }
              return null;
            })
          );

          for (const r of secondaryResults) {
            if (r.status === 'fulfilled' && r.value) {
              secondaryPages.push(r.value);
            }
          }
        }
      } catch (err) {
        fetchWarning =
          err instanceof Error
            ? `Direct site fetch was blocked or timed out (${err.message}). Using public web grounding instead.`
            : 'Direct site fetch was unavailable. Using public web grounding instead.';
      }

      // Supplement with Gemini Google Search grounding + URL Context when site blocks fetch or has sparse HTML (SPAs)
      const needsWebGrounding =
        !primarySignals ||
        primarySignals.textExcerpt.length < 900 ||
        secondaryPages.length === 0;

      let groundedSummary = '';
      if (needsWebGrounding) {
        try {
          const domain = new URL(finalTargetUrl).hostname;
          const research = await ai.interactions.create({
            model: 'gemini-helium',
            input: `Inspect publicly indexed information about the website ${finalTargetUrl} (domain: ${domain}) for a DPDP Act 2023 compliance audit. Identify:
1. Main user-facing personal data collection channels (account signup, login, checkout, contact forms, newsletter, mobile app, chat/support widgets, KYC/onboarding if applicable).
2. Privacy Policy URL, key disclosures, retention periods, cross-border transfers, and stated Grievance Officer / DPO email or contact details.
3. Cookie banner / consent mechanisms and common third-party analytics, ads, payment, or support processors documented on the site.`,
            tools: [{ type: 'google_search' }, { type: 'url_context' }],
            generation_config: { thinking_level: 'low' },
            store: false,
          });
          groundedSummary = research.output_text || '';
          sources = extractGroundedSources(
            research as unknown as Parameters<typeof extractGroundedSources>[0]
          );
          scanMode = primarySignals ? 'live_html_plus_web' : 'web_grounded';
        } catch (webErr) {
          console.error('Web grounding step failed:', webErr);
          if (!primarySignals) {
            res.status(502).json({
              error: `Could not reach ${finalTargetUrl} directly, and public web lookup failed. You can switch to "Paste HTML / Policy" mode to audit it directly.`,
            });
            return;
          }
        }
      }

      const parts: string[] = [`TARGET URL: ${finalTargetUrl}`, `AUDIT TIMESTAMP: ${auditTimestamp}`];
      if (primarySignals) {
        parts.push(`HOMEPAGE TITLE: ${primarySignals.title || 'Unknown'}`);
        parts.push(`PAGES FETCHED: ${pagesFetched.join(', ')}`);
        parts.push(
          `SET-COOKIE HEADERS (${cookieHeaderCount} total): ${
            primarySignals.cookieNames.length ? primarySignals.cookieNames.join(', ') : 'None observed in HTTP response headers'
          }`
        );
        parts.push(
          `CONSENT MANAGEMENT PLATFORM DETECTED: ${cmpDetected.length ? cmpDetected.join(', ') : 'None detected in fetched HTML'}`
        );
        parts.push(
          `DETECTED THIRD-PARTY PIXELS: ${primarySignals.pixels.length ? primarySignals.pixels.join(', ') : 'None identified in static HTML'}`
        );
        parts.push(
          `DETECTED PROCESSORS/SDKS: ${primarySignals.processors.length ? primarySignals.processors.join(', ') : 'None identified in static HTML'}`
        );
        if (primarySignals.scriptDomains.length) {
          parts.push(`EXTERNAL SCRIPT/IFRAME DOMAINS: ${primarySignals.scriptDomains.join(', ')}`);
        }
        if (primarySignals.forms.length) {
          parts.push(`DETECTED FORMS & INPUT FIELDS:\n${JSON.stringify(primarySignals.forms, null, 2)}`);
        } else {
          parts.push('DETECTED FORMS & INPUT FIELDS: None in static HTML (site may render forms dynamically via JS).');
        }
        if (primarySignals.policyLinks.length) {
          parts.push(
            `LEGAL / PRIVACY / CONTACT LINKS DISCOVERED:\n${primarySignals.policyLinks
              .map((l) => `- ${l.text}: ${l.url}`)
              .join('\n')}`
          );
        }
        if (primarySignals.emails.length) {
          parts.push(`EMAILS EXTRACTED: ${primarySignals.emails.join(', ')}`);
        }
        parts.push(`HOMEPAGE TEXT EXCERPT:\n${primarySignals.textExcerpt}`);
      }
      for (const page of secondaryPages) {
        parts.push(`SECONDARY PAGE (${page.label} — ${page.url}):\n${page.excerpt}`);
      }
      if (groundedSummary) {
        parts.push(`PUBLIC WEB RESEARCH FINDINGS:\n${groundedSummary}`);
      }
      evidenceText = parts.join('\n\n');
    }

    const orgLines = [
      orgContext.organizationName ? `Organization Name: ${orgContext.organizationName}` : '',
      orgContext.sector ? `Industry / Sector: ${orgContext.sector}` : '',
      orgContext.dpoEmail ? `Designated DPO / Grievance Officer Email: ${orgContext.dpoEmail}` : '',
      orgContext.isSdf ? 'Entity Classification: Significant Data Fiduciary (SDF) — include DPIA & Independent Data Auditor obligations under Section 10.' : '',
      orgContext.processesChildrenData
        ? 'Children\'s Data Flag: Organization states it may process personal data of children (<18 years) — strictly assess Section 9 & Rule 10 verifiable parental consent.'
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    const prompt = `Analyze the target website URL: ${finalTargetUrl}

Perform the following steps:
1. Identify all data collection channels (forms, checkout, newsletter signups, chat widgets, cookies, trackers).
2. Map all input fields and personal data categories collected.
3. Assess compliance against the DPDP Act, 2023 and DPDP Rules, 2025 (Notice, Consent, Consent Manager interoperability Nov 2026, Purpose Limitation, Retention, Security, Breach Notification, Data Principal Rights, Grievance Redressal <=90-day SLA, Processor obligations, Cross-border transfers, and Children's data).
4. Draft compliant standalone Privacy Notice text, itemized Consent notices, and Grievance Redressal SOP copy.

${orgLines ? `OPTIONAL ORGANIZATION CONTEXT:\n${orgLines}\n` : ''}
COLLECTED EVIDENCE:
${evidenceText}

Ensure target_url is "${finalTargetUrl}" and audit_timestamp is "${auditTimestamp}". Return strictly valid JSON matching the schema.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: DPDP_SYSTEM_INSTRUCTIONS,
      input: prompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: DPDP_JSON_SCHEMA,
      },
      generation_config: {
        thinking_level: 'medium',
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'The compliance engine returned an empty response. Please retry.' });
      return;
    }

    let report: Record<string, unknown>;
    try {
      report = JSON.parse(rawText);
    } catch {
      res.status(502).json({ error: 'Failed to parse structured JSON audit report. Please retry.' });
      return;
    }

    // Ensure core required timestamps/URLs stay canonical
    report.target_url = typeof report.target_url === 'string' && report.target_url ? report.target_url : finalTargetUrl;
    report.audit_timestamp = auditTimestamp;

    res.json({
      report,
      meta: {
        scan_mode: scanMode,
        pages_fetched: pagesFetched,
        cmp_detected: cmpDetected,
        cookie_header_count: cookieHeaderCount,
        ...(fetchWarning ? { fetch_warning: fetchWarning } : {}),
        sources,
      },
    });
  } catch (err: unknown) {
    console.error('DPDP audit error:', err);
    const statusCode =
      typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
        ? err.status
        : 500;
    const message = err instanceof Error ? err.message : 'Unexpected server error during audit.';

    if (statusCode === 403 || statusCode === 400 && /api.?key/i.test(message)) {
      res.status(statusCode).json({
        error: 'Please verify your Gemini API key in Settings > Secrets.',
      });
      return;
    }
    if (statusCode === 429) {
      res.status(429).json({
        error: 'Rate limit or quota reached. Please wait a moment and try again.',
      });
      return;
    }

    res.status(500).json({
      error: message,
    });
  }
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VidhiDPDP server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
