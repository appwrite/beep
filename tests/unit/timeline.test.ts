import { everything, found, matches, projects, sections, within } from '@/alerts/timeline';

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

  it('keeps any of the picked severities', () => {
    expect(matches(budget, { ...everything, severity: ['critical'] })).toBe(false);
    expect(matches(firing, { ...everything, severity: ['critical'] })).toBe(true);
    expect(matches(budget, { ...everything, severity: ['critical', 'warning'] })).toBe(true);
  });

  it('filters by type or by project, leaving budgets out of projects', () => {
    expect(matches(budget, { ...everything, kind: ['budget'] })).toBe(true);
    expect(matches(firing, { ...everything, kind: ['budget'] })).toBe(false);
    expect(matches(firing, { ...everything, project: ['project-1'] })).toBe(true);
    expect(matches(resolved, { ...everything, project: ['project-1'] })).toBe(false);
    expect(matches(budget, { ...everything, project: ['project-1', 'project-2'] })).toBe(false);
  });

  it('searches the name and the project', () => {
    expect(found(firing, 'store')).toBe(true);
    expect(found(resolved, 'store')).toBe(false);
    expect(found(resolved, '')).toBe(true);
  });
});

describe('within', () => {
  it('keeps what resolved inside the range', () => {
    const now = new Date('2026-11-05T12:00:00.000+00:00');
    expect(within(resolved, '24h', now)).toBe(true);
    expect(within(resolved, '24h', new Date('2026-11-07T12:00:00.000+00:00'))).toBe(false);
    expect(within(resolved, '7d', new Date('2026-11-07T12:00:00.000+00:00'))).toBe(true);
    expect(within(resolved, 'all', new Date('2027-11-07T12:00:00.000+00:00'))).toBe(true);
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
