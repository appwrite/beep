import type { Monitor } from '@/alerts/model';
import {
  formatCertificate,
  formatInterval,
  formatProbeRules,
  formatTlsMode,
  probeLabel,
  probeTarget,
} from '@/alerts/probe';
import { Row, Section } from '@/components/section';

/** What a probe monitor checks, on its alert. What the check found is the alert's own reading above it. */
export function ProbeCheck({ monitor, firing }: { monitor: Monitor; firing: boolean }) {
  const port = monitor.port;
  // Without rules, the check passes on any 2xx status or any answer.
  const rules = formatProbeRules(monitor.rules);
  return (
    <Section
      title={`${probeLabel(monitor.type)} check`}
      footer={firing ? 'Resolves when a check passes again.' : undefined}>
      <Row title="Target" subtitle={probeTarget(monitor) || monitor.name} />
      {rules !== '' && <Row title="Fires when" subtitle={rules} />}
      {rules === '' && monitor.type === 'http' && <Row title="Expected status" value="Any 2xx" />}
      {rules === '' && monitor.type === 'dns' && <Row title="Expected answer" value="Any" />}
      {monitor.type === 'dns' && <Row title="Resolver" value={monitor.resolver || 'Default'} />}
      {monitor.type === 'smtp' && <Row title="TLS" value={formatTlsMode(port, monitor.tlsMode ?? '')} />}
      {!!monitor.interval && (
        <Row
          title="Checked every"
          value={`${formatInterval(monitor.interval)}${monitor.timeout ? `, ${monitor.timeout} s timeout` : ''}`}
        />
      )}
      {!!monitor.certificateExpiresAt && (
        <Row title="Certificate" value={formatCertificate(monitor.certificateExpiresAt)} />
      )}
    </Section>
  );
}
