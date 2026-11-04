import { readPrefs } from '@/settings/prefs';
import { toggle } from '@/settings/use-prefs';

describe('readPrefs', () => {
  const defaults = { mutedOrganizationIds: [], mutedProjectIds: [], resolved: true };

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

describe('toggle', () => {
  it('adds an ID once', () => {
    expect(toggle(['a'], 'a', true)).toEqual(['a']);
    expect(toggle(['a'], 'b', true)).toEqual(['a', 'b']);
  });

  it('removes an ID', () => {
    expect(toggle(['a', 'b'], 'a', false)).toEqual(['b']);
  });
});
