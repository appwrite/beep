import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { formatRoles } from '@/alerts/format';
import { Chip } from '@/components/chip';
import { Row, Section } from '@/components/section';
import { Segments } from '@/components/segments';
import { Sheet } from '@/components/sheet';
import {
  delayPresets,
  type EscalationStep,
  formatShortDelay,
  maxDelay,
  roles,
  type Unit,
  unitOf,
  units,
} from '@/escalations/model';
import type { Member } from '@/organizations/members';
import { radius, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

type Props = {
  /** The step's position, from 0. */
  index: number;
  /** How many steps the escalation has, this one included once added. */
  count: number;
  step: EscalationStep;
  /** A step being added: Cancel drops it, and it has nothing to move or remove yet. */
  adding: boolean;
  members: Member[];
  memberName: (userId: string) => string;
  onCancel: () => void;
  onDone: (step: EscalationStep) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
};

const unitLabels: Record<Unit, string> = { seconds: 'Sec', minutes: 'Min', hours: 'Hours', days: 'Days' };

/** Members beyond this many get a search field. */
const searchable = 8;

/**
 * One step of an escalation: how long it waits, from a few usual waits or a custom one, and whom it notifies, as
 * checklists of roles and members. Done needs someone to notify and a wait of 30 days at most.
 */
export function StepSheet({
  index,
  count,
  step,
  adding,
  members,
  memberName,
  onCancel,
  onDone,
  onMove,
  onRemove,
}: Props) {
  const palette = usePalette();
  const [draft, setDraft] = useState(step);
  const [custom, setCustom] = useState(!delayPresets.includes(step.delay));
  const [unit, setUnit] = useState<Unit>(unitOf(step.delay));
  const [amount, setAmount] = useState(String(step.delay / units[unitOf(step.delay)]));
  const [search, setSearch] = useState('');
  // Members picked when the sheet opened come first, and stay put while the person ticks others. The rest follow the
  // organization's members as they load.
  const known = members.map((member) => member.userId);
  const all = [...step.userIds, ...known].filter((userId, position, list) => list.indexOf(userId) === position);
  const order = [
    ...all.filter((userId) => step.userIds.includes(userId)),
    ...all.filter((userId) => !step.userIds.includes(userId)),
  ];

  const typed = Number(amount.trim().replace(',', '.'));
  const customDelay =
    amount.trim() === '' || !Number.isFinite(typed) || typed < 0 ? null : Math.round(typed * units[unit]);
  const delay = custom ? customDelay : draft.delay;
  const nobody = draft.roles.length === 0 && draft.userIds.length === 0;
  const problem =
    delay === null
      ? 'Enter how long it waits.'
      : delay > maxDelay
        ? 'A step can wait 30 days at most.'
        : nobody
          ? 'Pick a role or a member to notify.'
          : null;

  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value];

  const check = (on: boolean) =>
    on ? (
      <SymbolView name={{ ios: 'checkmark', android: 'check' }} size={20} tintColor={palette.foreground.accent} />
    ) : (
      <View style={styles.blank} />
    );

  const query = search.trim().toLowerCase();
  const shown = order.filter((userId) => {
    if (query === '') {
      return true;
    }
    const member = members.find((entry) => entry.userId === userId);
    return `${member?.name ?? userId} ${member?.email ?? ''}`.toLowerCase().includes(query);
  });

  return (
    <Sheet
      visible
      title={adding ? 'New step' : `Step ${index + 1}`}
      onCancel={onCancel}
      doneLabel={adding ? 'Add' : 'Done'}
      doneDisabled={problem !== null}
      onDone={() => delay !== null && onDone({ ...draft, delay })}>
      <Section
        title={index === 0 ? 'Wait after the alert fires' : `Wait after step ${index}`}
        // A line held for the problem, so it doesn't push the roles down under the finger that unticked the last one.
        footer={problem ?? ' '}>
        <View style={styles.waits}>
          <View style={styles.chips}>
            {delayPresets.map((seconds) => (
              <Chip
                key={seconds}
                label={formatShortDelay(seconds)}
                selected={!custom && draft.delay === seconds}
                onPress={() => {
                  setCustom(false);
                  setDraft({ ...draft, delay: seconds });
                }}
              />
            ))}
            <Chip
              label="Custom"
              selected={custom}
              onPress={() => {
                // Starts from the wait picked so far, in the unit it fills.
                const from = unitOf(draft.delay);
                setUnit(from);
                setAmount(String(draft.delay / units[from]));
                setCustom(true);
              }}
            />
          </View>
          {custom && (
            <View style={styles.custom}>
              <TextInput
                accessibilityLabel="Wait"
                value={amount}
                keyboardType="decimal-pad"
                selectTextOnFocus
                autoFocus={delayPresets.includes(step.delay)}
                onChangeText={setAmount}
                selectionColor={palette.foreground.accent}
                style={[
                  styles.amount,
                  {
                    color: palette.foreground.primary,
                    backgroundColor: palette.background.primary,
                    borderColor: palette.border.strong,
                  },
                ]}
              />
              <Segments
                options={(['minutes', 'hours', 'days'] as Unit[])
                  .concat(unit === 'seconds' ? ['seconds'] : [])
                  .map((entry) => ({ value: entry, label: unitLabels[entry] }))}
                value={unit}
                onChange={setUnit}
              />
            </View>
          )}
        </View>
      </Section>

      <Section title="Roles">
        {roles.map((role) => (
          <Row
            key={role}
            title={formatRoles([role])}
            selected={draft.roles.includes(role)}
            accessory={check(draft.roles.includes(role))}
            onPress={() => setDraft({ ...draft, roles: toggle(draft.roles, role) })}
          />
        ))}
      </Section>

      {order.length > 0 && (
        <View style={styles.members}>
          {order.length > searchable && (
            <TextInput
              accessibilityLabel="Search members"
              placeholder="Search members"
              value={search}
              onChangeText={setSearch}
              autoCapitalize="none"
              autoCorrect={false}
              clearButtonMode="while-editing"
              placeholderTextColor={palette.foreground.tertiary}
              selectionColor={palette.foreground.accent}
              style={[styles.search, { color: palette.foreground.primary, backgroundColor: palette.surface.raised }]}
            />
          )}
          <Section title="Members">
            {shown.length === 0 ? (
              <Row title="No members match" />
            ) : (
              shown.map((userId) => (
                <Row
                  key={userId}
                  title={memberName(userId)}
                  subtitle={members.find((member) => member.userId === userId)?.email}
                  selected={draft.userIds.includes(userId)}
                  accessory={check(draft.userIds.includes(userId))}
                  onPress={() => setDraft({ ...draft, userIds: toggle(draft.userIds, userId) })}
                />
              ))
            )}
          </Section>
        </View>
      )}

      {!adding && (
        <Section>
          {index > 0 && (
            <Row title="Move earlier" icon={{ ios: 'arrow.up', android: 'arrow_upward' }} onPress={() => onMove(-1)} />
          )}
          {index < count - 1 && (
            <Row title="Move later" icon={{ ios: 'arrow.down', android: 'arrow_downward' }} onPress={() => onMove(1)} />
          )}
          {count > 1 && <Row title="Remove step" destructive onPress={onRemove} />}
        </Section>
      )}
      {!adding && count === 1 && (
        <Text style={[styles.note, { color: palette.foreground.tertiary }]}>
          An escalation needs at least one step.
        </Text>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  waits: {
    padding: space.l,
    gap: space.m,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.s,
  },
  custom: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: space.s,
  },
  amount: {
    width: 72,
    minHeight: 40,
    borderRadius: radius.m,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.m,
    fontSize: 17,
    fontVariant: ['tabular-nums'],
  },
  blank: {
    width: 20,
  },
  members: {
    gap: space.m,
  },
  search: {
    minHeight: 40,
    borderRadius: radius.m,
    borderCurve: 'continuous',
    paddingHorizontal: space.m,
    fontSize: 17,
  },
  note: {
    fontSize: 13,
    textAlign: 'center',
  },
});
