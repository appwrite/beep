import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, Alert as Dialog, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppwriteException } from 'react-native-appwrite';

import { monitorsQuery } from '@/alerts/queries';
import { track } from '@/analytics/tracker';
import { isForbidden } from '@/appwrite/client';
import { HeaderButton } from '@/components/header-button';
import { Row, Section } from '@/components/section';
import { Sheet } from '@/components/sheet';
import { TextField } from '@/components/text-field';
import { createEscalation, deleteEscalation, isInUse, updateEscalation } from '@/escalations/api';
import {
  type Escalation,
  escalationChanges,
  type EscalationInput,
  type EscalationStep,
  formatAudience,
  formatInUse,
  formatRepeat,
  formatWhen,
  invalidity,
  maxRepeat,
} from '@/escalations/model';
import { escalationsQuery, membersQuery } from '@/escalations/queries';
import { StepSheet } from '@/escalations/step-sheet';
import { useCanManageEscalations, useMemberName } from '@/escalations/use-escalations';
import { useOrganization } from '@/organizations/context';
import { space } from '@/theme/tokens';
import { useLayout } from '@/theme/use-layout';
import { usePalette } from '@/theme/use-palette';

type Params = { id: string; organizationId?: string };

/** The step sheet open: an existing step by position, or one being added at the end. */
type Editing = { index: number; adding: boolean } | null;

const blank: EscalationInput = { name: '', steps: [{ delay: 0, roles: ['owner'], userIds: [] }], repeat: 0 };

/** A step added after the others waits 10 minutes and notifies nobody until the person picks someone. */
const next: EscalationStep = { delay: 600, roles: [], userIds: [] };

/**
 * Creates or edits one of the organization's escalations as a timeline: each step one row saying whom it notifies and
 * when, opened in a sheet to change it. Members whose role can't change escalations read the same timeline.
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
  const [form, setForm] = useState<EscalationInput | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const [repeating, setRepeating] = useState(false);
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

  const current = form ?? (escalation === undefined ? blank : escalation);
  const input: EscalationInput = { name: current.name.trim(), steps: current.steps, repeat: current.repeat };
  const changes = escalation === undefined ? input : escalationChanges(escalation, input);
  const problem = invalidity(input);
  const changed = creating || Object.keys(changes).length > 0;
  const canSave = canManage && problem === null && changed && !saving && !deleting;
  const using = (monitors.data ?? []).filter(
    (monitor) => escalation !== undefined && monitor.escalationId === escalation.$id,
  );
  const steps = current.steps;

  function edit(change: (form: EscalationInput) => EscalationInput) {
    setForm(change(current));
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
    if (!canSave) {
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

  function applyStep(step: EscalationStep) {
    if (editing === null) {
      return;
    }
    edit((form) => ({
      ...form,
      steps: editing.adding
        ? [...form.steps, step]
        : form.steps.map((entry, position) => (position === editing.index ? step : entry)),
    }));
    setEditing(null);
  }

  function moveStep(by: -1 | 1) {
    if (editing === null) {
      return;
    }
    const from = editing.index;
    const to = from + by;
    edit((form) => {
      const reordered = [...form.steps];
      [reordered[from], reordered[to]] = [reordered[to], reordered[from]];
      return { ...form, steps: reordered };
    });
    setEditing(null);
  }

  function removeStep() {
    if (editing === null) {
      return;
    }
    const at = editing.index;
    edit((form) => ({ ...form, steps: form.steps.filter((_, position) => position !== at) }));
    setEditing(null);
  }

  const saveLabel = creating ? 'Create' : 'Save';
  const title = creating ? 'New escalation' : (escalation?.name ?? 'Escalation');
  // iOS saves from the native toolbar; Android from a check in its header.
  const header =
    Platform.OS === 'ios' ? (
      <>
        <Stack.Screen options={{ title }} />
        {canManage && (
          <Stack.Toolbar placement="right">
            <Stack.Toolbar.Button variant="done" disabled={!canSave} onPress={() => void save()}>
              {saveLabel}
            </Stack.Toolbar.Button>
          </Stack.Toolbar>
        )}
      </>
    ) : (
      <Stack.Screen
        options={{
          title,
          headerRight: () =>
            !canManage ? null : saving ? (
              <ActivityIndicator />
            ) : (
              <HeaderButton
                icon={{ android: 'check' }}
                label={saveLabel}
                disabled={!canSave}
                onPress={() => void save()}
              />
            ),
        }}
      />
    );

  const check = (on: boolean) =>
    on ? (
      <SymbolView name={{ ios: 'checkmark', android: 'check' }} size={20} tintColor={palette.foreground.accent} />
    ) : (
      <View />
    );

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: palette.background.default }}
      contentContainerStyle={[styles.content, layout.reading]}>
      {header}

      <TextField
        label="Name"
        placeholder="On-call"
        value={current.name}
        editable={canManage}
        maxLength={128}
        onChangeText={(name) => edit((form) => ({ ...form, name }))}
      />

      <Section
        title="Steps"
        footer="Each step is notified in turn while nobody has acknowledged the alert, its wait counted from the step before.">
        {steps.map((step, index) => (
          <Row
            key={index}
            title={formatAudience(step, memberName)}
            subtitle={`Step ${index + 1} · ${formatWhen(step, index)}`}
            onPress={canManage ? () => setEditing({ index, adding: false }) : undefined}
          />
        ))}
        {canManage && (
          <Row
            title="Add step"
            icon={{ ios: 'plus', android: 'add' }}
            onPress={() => setEditing({ index: steps.length, adding: true })}
          />
        )}
      </Section>

      <Section footer="Each round starts a monitor’s cooldown after the last step.">
        <Row
          title="Repeat"
          value={formatRepeat(current.repeat)}
          onPress={canManage ? () => setRepeating(true) : undefined}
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

      {!canManage ? (
        <Text style={[styles.note, { color: palette.foreground.tertiary }]}>
          Your role can’t change escalations. Ask an owner of {organization?.name ?? 'the organization'}.
        </Text>
      ) : (
        form !== null &&
        problem !== null && <Text style={[styles.note, { color: palette.foreground.tertiary }]}>{problem}</Text>
      )}

      {canManage && escalation !== undefined && (
        <Section>
          <Row
            title="Delete escalation"
            destructive
            accessory={deleting ? <ActivityIndicator /> : undefined}
            onPress={() => (deleting || saving ? undefined : confirmDelete(escalation))}
          />
        </Section>
      )}

      {editing !== null && (
        <StepSheet
          index={editing.index}
          count={editing.adding ? steps.length + 1 : steps.length}
          step={editing.adding ? next : steps[editing.index]}
          adding={editing.adding}
          members={members.data ?? []}
          memberName={memberName}
          onCancel={() => setEditing(null)}
          onDone={applyStep}
          onMove={moveStep}
          onRemove={removeStep}
        />
      )}

      {repeating && (
        <Sheet visible title="Repeat" onCancel={() => setRepeating(false)}>
          <Section footer="While nobody acknowledges the alert, the steps run again from the first.">
            {Array.from({ length: maxRepeat + 1 }, (_, repeat) => (
              <Row
                key={repeat}
                title={formatRepeat(repeat)}
                selected={repeat === current.repeat}
                accessory={check(repeat === current.repeat)}
                onPress={() => {
                  edit((form) => ({ ...form, repeat }));
                  setRepeating(false);
                }}
              />
            ))}
          </Section>
        </Sheet>
      )}
    </ScrollView>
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
    gap: space.xxl,
    paddingBottom: space.xxl * 2,
  },
  note: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    paddingHorizontal: space.l,
  },
});
