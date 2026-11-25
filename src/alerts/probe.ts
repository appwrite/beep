import type { SymbolViewProps } from 'expo-symbols';

import type { Monitor } from '@/alerts/model';

/**
 * Probe monitors check a target on their own interval: an HTTP URL, a DNS name, a TCP port or a mail server. They
 * compare no metric, so their alerts carry what the failing check found (`result`) and its latency as the reading.
 * Labels and wording follow the console's `apps/console/src/lib/alerts/probes.ts`.
 */
export type ProbeType = 'http' | 'dns' | 'tcp' | 'smtp';

/** What a check found: only `ok` passes. */
export type ProbeResult =
  | 'ok'
  | 'status_mismatch'
  | 'tls_expiring'
  | 'dns_failed'
  | 'answer_mismatch'
  | 'connect_refused'
  | 'connect_timeout'
  | 'connect_failed'
  | 'tls_failed'
  | 'timeout'
  | 'smtp_rejected'
  | 'target_denied'
  | 'rule_matched';

const probes: Record<ProbeType, { label: string; icon: SymbolViewProps['name'] }> = {
  http: { label: 'HTTP', icon: { ios: 'globe', android: 'language' } },
  dns: { label: 'DNS', icon: { ios: 'signpost.right', android: 'dns' } },
  tcp: { label: 'TCP', icon: { ios: 'cable.connector', android: 'settings_ethernet' } },
  smtp: { label: 'SMTP', icon: { ios: 'envelope', android: 'mail' } },
};

export function isProbe(subject: { type: string }): boolean {
  return subject.type in probes;
}

/** `HTTP`, `DNS`, `TCP`, `SMTP`; the type itself for one this build doesn't know. */
export function probeLabel(type: string): string {
  return probes[type as ProbeType]?.label ?? type.toUpperCase();
}

export function probeIcon(type: string): SymbolViewProps['name'] {
  return probes[type as ProbeType]?.icon ?? { ios: 'waveform.path.ecg', android: 'monitor_heart' };
}

const results: Record<ProbeResult, string> = {
  ok: 'Responding',
  dns_failed: 'Name did not resolve',
  connect_refused: 'Connection refused',
  connect_timeout: 'Connection timed out',
  connect_failed: 'Connection failed',
  tls_failed: 'TLS handshake failed',
  tls_expiring: 'TLS certificate expiring',
  status_mismatch: 'Unexpected status code',
  answer_mismatch: 'Unexpected answer',
  smtp_rejected: 'Server refused the session',
  target_denied: 'Target is in a denied network',
  timeout: 'Timed out',
  rule_matched: 'Failing rule matched',
};

/** `Connection refused`; a result this build doesn't know reads as a failed check. */
export function resultLabel(result: string | null | undefined): string {
  return results[result as ProbeResult] ?? 'Check failed';
}

type Target = Partial<Pick<Monitor, 'url' | 'method' | 'domain' | 'record' | 'host' | 'port'>> & { type: string };

/** `GET https://example.com/health`, `A example.com`, `mail.example.com:587`; empty while it's unknown. */
export function probeTarget(monitor: Target): string {
  switch (monitor.type) {
    case 'http':
      return monitor.url ? `${monitor.method || 'GET'} ${monitor.url}` : '';
    case 'dns':
      return monitor.domain ? `${monitor.record || 'A'} ${monitor.domain}` : '';
    case 'tcp':
    case 'smtp':
      return monitor.host ? `${monitor.host}:${monitor.port ?? 0}` : '';
    default:
      return '';
  }
}

/**
 * The target where a row has one line for it: `api.example.com/health`, `POST api.example.com/hooks`,
 * `MX example.com`, `redis:6379`. No scheme, and the method only when it isn't GET.
 */
export function probeShortTarget(monitor: Target): string {
  if (monitor.type !== 'http' || !monitor.url) {
    return probeTarget(monitor);
  }
  const url = monitor.url.replace(/^https?:\/\//, '');
  const method = monitor.method || 'GET';
  return method === 'GET' ? url : `${method} ${url}`;
}

/** `182 ms`, `1.25 s` */
export function formatLatency(milliseconds: number): string {
  return milliseconds < 1000 ? `${Math.round(milliseconds)} ms` : `${parseFloat((milliseconds / 1000).toFixed(2))} s`;
}

/**
 * `HTTP 503`, `Reply 554`: the code an HTTP or SMTP target answered with, which the server keeps only on the monitor.
 * A DNS response code says no more than the result does, so it's left out.
 */
export function formatCode(type: string, code: number | null | undefined): string {
  if (code === null || code === undefined) {
    return '';
  }
  if (type === 'http') {
    return `HTTP ${code}`;
  }
  return type === 'smtp' ? `Reply ${code}` : '';
}

/** `30 seconds`, `1 minute`, `15 minutes`, `1 hour`: how often the monitor checks. */
export function formatInterval(seconds: number): string {
  const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'}`;
  if (seconds < 60) {
    return plural(seconds, 'second');
  }
  if (seconds % 3600 === 0) {
    return plural(seconds / 3600, 'hour');
  }
  return plural(Math.round(seconds / 60), 'minute');
}

/** `Any 2xx` when the monitor accepts any success, else the codes it accepts. */
export function formatStatusCodes(codes: number[] | undefined): string {
  return codes === undefined || codes.length === 0 ? 'Any 2xx' : codes.join(', ');
}

const tlsModes: Record<string, string> = {
  none: 'None',
  starttls: 'STARTTLS',
  implicit: 'Implicit TLS',
};

/** The TLS an SMTP monitor uses; an empty or `auto` mode follows the port, as the server does. */
export function formatTlsMode(port: number, mode: string): string {
  const resolved = mode && mode !== 'auto' ? mode : port === 465 ? 'implicit' : port === 587 ? 'starttls' : 'none';
  return tlsModes[resolved] ?? resolved;
}

type Rule = { method?: string; attribute?: string; values?: unknown[] };

const variables: Record<string, string> = {
  statusCode: 'Status',
  code: 'Reply',
  latency: 'Latency',
  certificateDays: 'Certificate days left',
  certificateLifetime: 'Certificate lifetime left',
  answer: 'Answer',
  answers: 'Answers',
};

const operators: Record<string, string> = {
  equal: 'is',
  notEqual: 'is not',
  greaterThan: '>',
  greaterThanEqual: '≥',
  lessThan: '<',
  lessThanEqual: '≤',
};

function formatOperand(attribute: string, value: unknown): string {
  if (typeof value !== 'number') {
    return String(value);
  }
  return attribute === 'latency'
    ? formatLatency(value)
    : attribute === 'certificateLifetime'
      ? `${value}%`
      : `${value}`;
}

function describeRule(rule: Rule, nested: boolean): string {
  const values = rule.values ?? [];
  if (rule.method === 'and' || rule.method === 'or') {
    const parts = values.map((value) => describeRule(value as Rule, true));
    const joined = parts.join(rule.method === 'and' ? ' and ' : ' or ');
    return nested && parts.length > 1 ? `(${joined})` : joined;
  }
  const attribute = rule.attribute ?? '';
  const name = variables[attribute] ?? attribute;
  const operands = values.map((value) => formatOperand(attribute, value));
  if (rule.method === 'between' || rule.method === 'notBetween') {
    return `${name} ${rule.method === 'between' ? 'within' : 'outside'} ${operands[0]}–${operands[1]}`;
  }
  return `${name} ${operators[rule.method ?? ''] ?? rule.method} ${operands.join(', ')}`;
}

/**
 * When a probe monitor fires, from the Query `rules` newer servers describe its check with: `Status outside 200–299
 * or (Certificate days left < 14 and Certificate lifetime left < 25%)`. Empty when it has none, as on older servers.
 */
export function formatProbeRules(rules: string[]): string {
  return rules
    .map((text) => {
      try {
        return describeRule(JSON.parse(text) as Rule, rules.length > 1);
      } catch {
        return text;
      }
    })
    .join(' and ');
}

/** `Expires in 9 days`, `Expires today`, `Expired 2 days ago` */
export function formatCertificate(expiresAt: string, now: Date = new Date()): string {
  const days = Math.floor((new Date(expiresAt).getTime() - now.getTime()) / 86_400_000);
  if (days < 0) {
    return `Expired ${-days} ${-days === 1 ? 'day' : 'days'} ago`;
  }
  if (days === 0) {
    return 'Expires today';
  }
  return `Expires in ${days} ${days === 1 ? 'day' : 'days'}`;
}

/** `Responding · 182 ms`, `Unexpected status code · HTTP 503` */
export function formatProbeReading(monitor: Monitor): string {
  let found: string[];
  if (!monitor.enabled) {
    found = ['Paused'];
  } else if (!monitor.result) {
    found = ['Waiting for the first check'];
  } else if (monitor.result === 'ok') {
    found = [resultLabel('ok'), monitor.latency == null ? '' : formatLatency(monitor.latency)];
  } else {
    found = [resultLabel(monitor.result), formatCode(monitor.type, monitor.code)];
  }
  return found.filter(Boolean).join(' · ');
}
