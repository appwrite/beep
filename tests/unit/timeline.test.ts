import { everything, matches, projects, sections } from '@/alerts/timeline';

import { alert } from '../support/alert';

const firing = alert({ $id: 'firing', critical: true, resourceId: 'project-1', projectName: 'Storefront' });
const resolved = alert({
  $id: 'resolved',
  status: 'resolved',
  resolvedAt: '2026-11-04T14:00:00.000+00:00',
  resourceId: 'project-2',
  projectName: 'Checkout',
});
const budget = alert({ $id: 'budget', type: 'budget', resourceType: 'organization', resourceId: 'organization-1' });

describe('matches', () => {
  it('lets everything through by default', () => {
    expect([firing, resolved, budget].every((entry) => matches(entry, everything))).toBe(true);
  });

  it('filters by firing and severity', () => {
    expect(matches(resolved, { ...everything, firing: true })).toBe(false);
    expect(matches(budget, { ...everything, severity: 'critical' })).toBe(false);
    expect(matches(firing, { ...everything, firing: true, severity: 'critical' })).toBe(true);
    const error = alert({ $id: 'error', severity: 'error' });
    expect(matches(error, { ...everything, severity: 'error' })).toBe(true);
    expect(matches(error, { ...everything, severity: 'critical' })).toBe(false);
  });

  it('reads alerts from servers without severities by their critical flag', () => {
    // `firing` carries only `critical`, as servers from before severities send it; anything else is a warning.
    expect(matches(firing, { ...everything, severity: 'critical' })).toBe(true);
    expect(matches(budget, { ...everything, severity: 'warning' })).toBe(true);
  });

  it('filters by budget or by project', () => {
    expect(matches(budget, { ...everything, scope: 'budget' })).toBe(true);
    expect(matches(firing, { ...everything, scope: 'budget' })).toBe(false);
    expect(matches(firing, { ...everything, scope: 'project-1' })).toBe(true);
    expect(matches(resolved, { ...everything, scope: 'project-1' })).toBe(false);
  });
});

describe('projects', () => {
  it('lists each project once by name, without budget alerts', () => {
    expect(projects([firing, firing, resolved, budget])).toEqual([
      { id: 'project-2', name: 'Checkout' },
      { id: 'project-1', name: 'Storefront' },
    ]);
  });
});

describe('sections', () => {
  it('puts firing alerts first, then acknowledged ones, then resolved alerts by day', () => {
    const acknowledged = alert({ $id: 'acknowledged', acknowledgedAt: '2026-11-04T13:30:00.000+00:00' });
    const handled = { ...resolved, acknowledgedAt: '2026-11-04T13:30:00.000+00:00' };
    const result = sections([handled, acknowledged, firing]);
    expect(result.map((section) => section.title.replace(/^(?!Firing|Acknowledged).*/, 'day'))).toEqual([
      'Firing',
      'Acknowledged',
      'day',
    ]);
    expect(result[0].data).toEqual([firing]);
    expect(result[1].data).toEqual([acknowledged]);
    expect(result[2].data).toEqual([handled]);
  });

  it('leaves out the firing section when nothing fires', () => {
    expect(sections([resolved]).map((section) => section.data)).toEqual([[resolved]]);
  });

  it('is empty with no alerts', () => {
    expect(sections([])).toEqual([]);
  });
});
