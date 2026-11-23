import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert as Dialog, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppwriteException } from 'react-native-appwrite';

import { formatRoles } from '@/alerts/format';
import { monitorsQuery } from '@/alerts/queries';
import { track } from '@/analytics/tracker';
import { isForbidden } from '@/appwrite/client';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Row, Section } from '@/components/section';
import { Segments } from '@/components/segments';
import { TextField } from '@/components/text-field';
import { createEscalation, deleteEscalation, isInUse, updateEscalation } from '@/escalations/api';
import {
  type Escalation,
  escalationChanges,
  type EscalationInput,
  formatInUse,
  formatWhen,
  invalidity,
  maxRepeat,
  roles,
  type Unit,
  unitOf,
  units,
} from '@/escalations/model';
import { escalationsQuery, membersQuery } from '@/escalations/queries';
import { useCanManageEscalations, useMemberName } from '@/escalations/use-escalations';
import { useOrganization } from '@/organizations/context';
import { radius, space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';

type Params = { id: string; organizationId?: string };

/** A step as it's typed: the wait as a number in a unit, which becomes seconds on saving. */
type StepForm = { amount: string; unit: Unit; roles: string[]; userIds: string[] };

type Form = { name: string; steps: StepForm[]; repeat: number };

const unitLabels: Record<Unit, string> = { seconds: 'Sec', minutes: 'Min', hours: 'Hours', days: 'Days' };

function emptyForm(): Form {
  return { name: '', steps: [{ amount: '0', unit: 'minutes', roles: ['owner'], userIds: [] }], repeat: 0 };
}

function formOf(escalation: Escalation): Form {
  return {
    name: escalation.name,
    steps: escalation.steps.map((step) => {
      const unit = unitOf(step.delay);
      return { amount: String(step.delay / units[unit]), unit, roles: [...step.roles], userIds: [...step.userIds] };
    }),
    repeat: escalation.repeat,
  };
}

/** A typed amount, or NaN while it isn't a number yet, which the form reports. */
function parse(amount: string): number {
  const text = amount.trim().replace(',', '.');
  return text === '' ? Number.NaN : Number(text);
}

function inputOf(form: Form): EscalationInput {
  return {
    name: form.name.trim(),
    steps: form.steps.map((step) => ({
      delay: Math.round(parse(step.amount) * units[step.unit]),
      roles: step.roles,
      userIds: step.userIds,
    })),
    repeat: form.repeat,
  };
}

const toggled = (list: string[], value: string) =>
  list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value];

/**
 * Creates or edits one of the organization's escalations: its name, its steps in order, each with how long it waits and
 * whom it notifies, and how many times the steps repeat. Members whose role can't change escalations read it only.
 */
export default function EscalationEditor() {
  const palette = usePalette();
  const layout = useLayout();
  const client = useQueryClient();
  const params = useLocalSearchParams<Params>();
  const { organization } = useOrganization();
  const organizationId = params.organizationId || organization?.$id || '';
  const creating = params.id === 'new';
  const escalations = useQuery(escalationsQuery(organizationId));
  const monitors = useQuery(monitorsQuery(organizationId));
  const members = useQuery(membersQuery(organizationId));
  const canManage = useCanManageEscalations(organizationId);
  const memberName = useMemberName(organizationId);
  const escalation = creating ? undefined : escalations.data?.find((entry) => entry.$id === params.id);
  const [form, setForm] = useState<Form | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!creating && escalation === undefined) {
    return (
      <View style={[styles.center, { backgroundColor: palette.background.default }]}>
        <Text style={{ color: palette.foreground.tertiary, textAlign: 'center' }}>
          {escalations.isError
            ? escalations.error.message
            : escalations.isLoading
              ? 'Loading escalation…'
              : 'This escalation no longer exists.'}
        </Text>
      </View>
    );
  }

  const current = form ?? (escalation === undefined ? emptyForm() : formOf(escalation));
  const input = inputOf(current);
  const changes = escalation === undefined ? input : escalationChanges(escalation, input);
  const problem = invalidity(input);
  const changed = creating || Object.keys(changes).length > 0;
  const readOnly = !canManage;
  const using = (monitors.data ?? []).filter(
    (monitor) => escalation !== undefined && monitor.escalationId === escalation.$id,
  );
  // Members the steps name who aren't in the list, such as someone who left, stay pickable so they can be removed.
  const people = [
    ...(members.data ?? []).map((member) => member.userId),
    ...current.steps.flatMap((step) => step.userIds),
  ].filter((userId, index, all) => all.indexOf(userId) === index);

  function edit(change: (form: Form) => Form) {
    setForm(change(current));
  }

  function editStep(index: number, change: Partial<StepForm>) {
    edit((form) => ({
      ...form,
      steps: form.steps.map((step, position) => (position === index ? { ...step, ...change } : step)),
    }));
  }

  function refused(caught: unknown, verb: string) {
    if (isForbidden(caught)) {
      Dialog.alert(`You can’t ${verb} escalations`, `Ask an owner of ${organization?.name ?? 'the organization'}.`);
    } else if (caught instanceof AppwriteException && caught.type === 'escalation_member_not_found') {
      Dialog.alert('Someone isn’t a member anymore', `${caught.message} Remove them from the steps and save again.`);
    } else {
      Dialog.alert(`Couldn’t ${verb} the escalation`, caught instanceof Error ? caught.message : String(caught));
    }
  }

  async function save() {
    if (problem !== null || !changed) {
      return;
    }
    setSaving(true);
    try {
      const saved =
        escalation === undefined
          ? await createEscalation(organizationId, input)
          : await updateEscalation(organizationId, escalation.$id, changes);
      client.setQueryData(escalationsQuery(organizationId).queryKey, (list) =>
        list === undefined
          ? list
          : list.some((entry) => entry.$id === saved.$id)
            ? list.map((entry) => (entry.$id === saved.$id ? saved : entry))
            : [...list, saved],
      );
      void client.invalidateQueries({ queryKey: escalationsQuery(organizationId).queryKey });
      track(creating ? 'escalation_created' : 'escalation_updated', { path: '/escalations/:id' });
      router.back();
    } catch (caught) {
      refused(caught, creating ? 'create' : 'change');
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete(target: Escalation) {
    Dialog.alert(`Delete “${target.name}”?`, 'Alerts escalating now keep their steps until they resolve.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void remove(target) },
    ]);
  }

  async function remove(target: Escalation) {
    setDeleting(true);
    try {
      await deleteEscalation(organizationId, target.$id);
      client.setQueryData(escalationsQuery(organizationId).queryKey, (list) =>
        list?.filter((entry) => entry.$id !== target.$id),
      );
      track('escalation_deleted', { path: '/escalations/:id' });
      router.back();
    } catch (caught) {
      if (isInUse(caught)) {
        // It stays, so the list and the monitors that use it are read again to show who does.
        void client.invalidateQueries({ queryKey: escalationsQuery(organizationId).queryKey });
        const fresh = await monitors.refetch().catch(() => undefined);
        Dialog.alert(`“${target.name}” is still in use`, formatInUse(fresh?.data ?? monitors.data ?? [], target));
      } else {
        refused(caught, 'delete');
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: palette.background.default }}
      contentContainerStyle={[styles.content, layout.reading]}>
      <Stack.Screen options={{ title: creating ? 'New escalation' : (escalation?.name ?? 'Escalation') }} />
      <TextField
        label="Name"
        placeholder="On-call"
        value={current.name}
        editable={!readOnly}
        maxLength={128}
        onChangeText={(name) => edit((form) => ({ ...form, name }))}
      />

      {current.steps.map((step, index) => (
        <Section
          key={index}
          title={`Step ${index + 1}`}
          footer={Number.isNaN(parse(step.amount)) ? undefined : formatWhen(input.steps[index], index)}>
          <View style={styles.step}>
            <Text style={[styles.label, { color: palette.foreground.secondary }]}>
              {index === 0 ? 'Wait after the alert fires' : `Wait after step ${index}`}
            </Text>
            <View style={styles.wait}>
              <TextInput
                accessibilityLabel={`Step ${index + 1} wait`}
                value={step.amount}
                editable={!readOnly}
                keyboardType="decimal-pad"
                selectTextOnFocus
                onChangeText={(amount) => editStep(index, { amount })}
                placeholderTextColor={palette.foreground.tertiary}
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
                  .concat(step.unit === 'seconds' ? ['seconds'] : [])
                  .map((unit) => ({ value: unit, label: unitLabels[unit] }))}
                value={step.unit}
                onChange={(unit) => !readOnly && editStep(index, { unit })}
              />
            </View>
            <Text style={[styles.label, { color: palette.foreground.secondary }]}>Notify</Text>
            <View style={styles.chips}>
              {roles.map((role) => (
                <Chip
                  key={role}
                  label={formatRoles([role])}
                  selected={step.roles.includes(role)}
                  onPress={() => !readOnly && editStep(index, { roles: toggled(step.roles, role) })}
                />
              ))}
              {people.map((userId) => (
                <Chip
                  key={userId}
                  label={memberName(userId)}
                  selected={step.userIds.includes(userId)}
                  onPress={() => !readOnly && editStep(index, { userIds: toggled(step.userIds, userId) })}
                />
              ))}
            </View>
          </View>
          {!readOnly && current.steps.length > 1 && (
            <Row
              title="Remove step"
              destructive
              onPress={() =>
                edit((form) => ({ ...form, steps: form.steps.filter((_, position) => position !== index) }))
              }
            />
          )}
        </Section>
      ))}

      {!readOnly && (
        <Section>
          <Row
            title="Add step"
            icon={{ ios: 'plus', android: 'add' }}
            onPress={() =>
              edit((form) => ({
                ...form,
                steps: [...form.steps, { amount: '10', unit: 'minutes', roles: [], userIds: [] }],
              }))
            }
          />
        </Section>
      )}

      <Section footer="Each round starts a monitor’s cooldown after the last step, while nobody has acknowledged the alert.">
        <Row
          title="Repeat"
          value={
            current.repeat === 0 ? 'Don’t repeat' : `${current.repeat} more ${current.repeat === 1 ? 'time' : 'times'}`
          }
          accessory={
            readOnly ? undefined : (
              <View style={styles.stepper}>
                <Stepper
                  label="−"
                  accessibilityLabel="Fewer repeats"
                  disabled={current.repeat === 0}
                  onPress={() => edit((form) => ({ ...form, repeat: Math.max(0, form.repeat - 1) }))}
                />
                <Stepper
                  label="+"
                  accessibilityLabel="More repeats"
                  disabled={current.repeat === maxRepeat}
                  onPress={() => edit((form) => ({ ...form, repeat: Math.min(maxRepeat, form.repeat + 1) }))}
                />
              </View>
            )
          }
        />
      </Section>

      {escalation !== undefined && using.length > 0 && (
        <Section title="Used by" footer="These monitors notify this escalation’s steps instead of their roles.">
          {using.map((monitor) => (
            <Row
              key={monitor.$id}
              title={monitor.name}
              onPress={() =>
                router.push({ pathname: '/escalations/assign', params: { organizationId, monitorId: monitor.$id } })
              }
            />
          ))}
        </Section>
      )}

      {readOnly ? (
        <Text style={[styles.note, { color: palette.foreground.tertiary }]}>
          Your role can’t change escalations. Ask an owner of {organization?.name ?? 'the organization'}.
        </Text>
      ) : (
        <View style={styles.actions}>
          {problem !== null && changed && form !== null && (
            <Text style={[styles.note, { color: palette.foreground.tertiary }]}>{problem}</Text>
          )}
          <Button
            title={creating ? 'Create escalation' : 'Save changes'}
            loading={saving}
            disabled={problem !== null || !changed || deleting}
            onPress={save}
          />
          {escalation !== undefined && (
            <Button
              title="Delete escalation"
              variant="destructive"
              icon={{ ios: 'trash', android: 'delete' }}
              loading={deleting}
              disabled={saving}
              onPress={() => confirmDelete(escalation)}
            />
          )}
        </View>
      )}
    </ScrollView>
  );
}

function Stepper({
  label,
  accessibilityLabel,
  disabled,
  onPress,
}: {
  label: string;
  accessibilityLabel: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={space.xs}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [
        styles.stepperButton,
        { backgroundColor: pressed ? palette.overlay.pressed : palette.surface.raised, opacity: disabled ? 0.4 : 1 },
      ]}>
      <Text style={[styles.stepperLabel, { color: palette.foreground.primary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.l,
  },
  content: {
    padding: space.l,
    gap: space.xl,
    paddingBottom: space.xxl * 2,
  },
  step: {
    padding: space.l,
    gap: space.m,
  },
  label: {
    fontSize: 15,
    fontWeight: '500',
  },
  wait: {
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
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.s,
  },
  stepper: {
    flexDirection: 'row',
    gap: space.s,
  },
  stepperButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperLabel: {
    fontSize: 20,
    fontWeight: '500',
  },
  actions: {
    gap: space.m,
  },
  note: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    paddingHorizontal: space.l,
  },
});
