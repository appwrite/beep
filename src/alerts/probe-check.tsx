import type { Monitor } from '@/alerts/model';
import {
  formatCertificate,
  formatInterval,
  formatProbeRules,
  formatStatusCodes,
  formatTlsMode,
  probeLabel,
  probeTarget,
} from '@/alerts/probe';
import { Row, Section } from '@/components/section';

/** What a probe monitor checks, on its alert. What the check found is the alert's own reading above it. */
export function ProbeCheck({ monitor, firing }: { monitor: Monitor; firing: boolean }) {
  const port = monitor.port ?? 0;
  // Newer servers describe the check as rules; older ones send the expected status and answer instead.
  const rules = formatProbeRules(monitor.rules ?? []);
  return (
    <Section
      title={`${probeLabel(monitor.type)} check`}
      footer={firing ? 'Resolves when a check passes again.' : undefined}>
      <Row title="Target" subtitle={probeTarget(monitor) || monitor.name} />
      {rules !== '' && <Row title="Fires when" subtitle={rules} />}
      {rules === '' && monitor.type === 'http' && (
        <Row title="Expected status" value={formatStatusCodes(monitor.statusCodes)} />
      )}
      {rules === '' && monitor.type === 'dns' && <Row title="Expected answer" value={monitor.answer || 'Any'} />}
      {monitor.type === 'dns' && <Row title="Resolver" value={monitor.resolver || 'Default'} />}
      {monitor.type === 'smtp' && <Row title="TLS" value={formatTlsMode(port, monitor.tlsMode ?? '')} />}
      {!!monitor.interval && (
        <Row
          title="Checked every"
          value={`${formatInterval(monitor.interval)}${monitor.timeout ? `, ${monitor.timeout} s timeout` : ''}`}
        />
      )}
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
