import { readPrefs, snoozeOf, withoutSnooze, withSnooze } from '@/settings/prefs';
import { toggle } from '@/settings/use-prefs';

describe('readPrefs', () => {
  const defaults = { mutedOrganizationIds: [], mutedProjectIds: [], resolved: true, snoozes: {} };

  it.each([
    ['no beep key', {}],
    ['null', { beep: null }],
    ['a string', { beep: 'muted' }],
  ])('uses the defaults for %s', (_, prefs) => {
    expect(readPrefs(prefs)).toEqual(defaults);
  });

  it('keeps only strings in the muted lists', () => {
    const prefs = { beep: { mutedOrganizationIds: ['a', 1, null], mutedProjectIds: 'b' } };
    expect(readPrefs(prefs)).toEqual({ ...defaults, mutedOrganizationIds: ['a'] });
  });

  it('turns resolved pushes off only for an explicit false', () => {
    expect(readPrefs({ beep: { resolved: false } }).resolved).toBe(false);
    expect(readPrefs({ beep: { resolved: 0 } }).resolved).toBe(true);
  });
});

describe('snoozes', () => {
  const now = new Date('2026-11-15T12:00:00.000Z');
  const later = '2026-11-15T13:00:00.000Z';
  const latest = '2026-11-15T16:00:00.000Z';
  const earlier = '2026-11-15T11:00:00.000Z';
  const prefs = (snoozes: Record<string, string>) => ({ ...readPrefs({}), snoozes });

  it('keeps only entries the server honours', () => {
    const beep = {
      snoozes: {
        acme: later,
        all: 'soon',
        other: '+1 day',
        trailing: `${later} +10 years`,
        local: '2026-11-15T13:00:00',
        bad: 42,
        '': later,
      },
    };
    expect(readPrefs({ beep }).snoozes).toEqual({ acme: later });
    expect(readPrefs({ beep: { snoozes: [later] } }).snoozes).toEqual({});
  });

  it('finds the later of the organization’s snooze and the one for every organization', () => {
    expect(snoozeOf(prefs({ acme: later }), 'acme', now)).toEqual({ until: new Date(later), everywhere: false });
    expect(snoozeOf(prefs({ acme: later, '*': latest }), 'acme', now)).toEqual({
      until: new Date(latest),
      everywhere: true,
    });
    expect(snoozeOf(prefs({ '*': later }), 'other', now)?.everywhere).toBe(true);
  });

  it('ignores ended snoozes and other organizations', () => {
    expect(snoozeOf(prefs({ acme: earlier }), 'acme', now)).toBeNull();
    expect(snoozeOf(prefs({ other: later }), 'acme', now)).toBeNull();
    expect(snoozeOf(prefs({}), 'acme', now)).toBeNull();
  });

  it('drops ended snoozes when snoozing', () => {
    const next = withSnooze(prefs({ old: earlier, other: later }), 'acme', new Date(latest), now);
    expect(next.snoozes).toEqual({ other: later, acme: latest });
  });

  it('resumes the organization, ending a snooze of every organization too', () => {
    const next = withoutSnooze(prefs({ acme: later, '*': later, other: later }), 'acme', now);
    expect(next.snoozes).toEqual({ other: later });
  });
});

describe('toggle', () => {
  it('adds an ID once', () => {
    expect(toggle(['a'], 'a', true)).toEqual(['a']);
    expect(toggle(['a'], 'b', true)).toEqual(['a', 'b']);
  });

  it('removes an ID', () => {
    expect(toggle(['a', 'b'], 'a', false)).toEqual(['b']);
  });
});
