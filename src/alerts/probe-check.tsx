import { formatAgo } from '@/alerts/format';
import type { Monitor } from '@/alerts/model';
import {
  formatCertificate,
  formatCode,
  formatInterval,
  formatLatency,
  formatStatusCodes,
  formatTlsMode,
  probeLabel,
  probeTarget,
  resultLabel,
} from '@/alerts/probe';
import { Row, Section } from '@/components/section';

/**
 * What a probe monitor checks and what its last check found, on its alert. The last check is the monitor's now,
 * which for a resolved alert is the one that passed.
 */
export function ProbeCheck({ monitor, firing }: { monitor: Monitor; firing: boolean }) {
  const port = monitor.port ?? 0;
  const found = monitor.result
    ? [
        resultLabel(monitor.result),
        formatCode(monitor.type, monitor.code),
        monitor.latency == null ? '' : formatLatency(monitor.latency),
      ]
        .filter(Boolean)
        .join(' · ')
    : 'Waiting for the first check';

  return (
    <Section
      title={`${probeLabel(monitor.type)} check`}
      footer={firing ? 'Resolves when a check passes again.' : undefined}>
      <Row title="Target" subtitle={probeTarget(monitor) || monitor.name} />
      {monitor.type === 'http' && <Row title="Expected status" value={formatStatusCodes(monitor.statusCodes)} />}
      {monitor.type === 'dns' && <Row title="Expected answer" value={monitor.answer || 'Any'} />}
      {monitor.type === 'dns' && <Row title="Resolver" value={monitor.resolver || 'Default'} />}
      {monitor.type === 'smtp' && <Row title="TLS" value={formatTlsMode(port, monitor.tlsMode ?? '')} />}
      {!!monitor.interval && (
        <Row
          title="Checked every"
          value={`${formatInterval(monitor.interval)}${monitor.timeout ? `, ${monitor.timeout} s timeout` : ''}`}
        />
      )}
      <Row
        title={monitor.evaluatedAt === null ? 'Last check' : `Last check ${formatAgo(monitor.evaluatedAt)}`}
        subtitle={found}
      />
      {!!monitor.certificateExpiresAt && (
        <Row
          title="Certificate"
          subtitle={monitor.certificateDays ? `Fails ${monitor.certificateDays} days before it expires` : undefined}
          value={formatCertificate(monitor.certificateExpiresAt)}
        />
      )}
    </Section>
  );
}
