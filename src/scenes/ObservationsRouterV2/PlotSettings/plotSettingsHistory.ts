import {
  type EventLogEntryPayload,
  type FieldUpdatedActionPayload,
  type PlantingSiteSubjectPayload,
  type StratumPlotSelectionSettingsSubjectPayload,
} from 'src/queries/generated/events';

type PlotSettingsEvent = Omit<EventLogEntryPayload, 'subject' | 'action'> & {
  subject: StratumPlotSelectionSettingsSubjectPayload;
  action: FieldUpdatedActionPayload;
};

type StratumHistoryEntry = Omit<PlotSettingsEvent, 'action'> & {
  previousPrecision?: string;
  precision?: string;
  confidence?: string;
  variability?: string;
  permanentPlots?: string;
  temporaryPlots?: string;
  expectedPrecision?: FieldUpdatedActionPayload;
};

type DefaultPrecisionEvent = Omit<PlotSettingsEvent, 'subject'> & {
  subject: PlantingSiteSubjectPayload;
};

type HistoryEntry =
  StratumHistoryEntry | (Omit<DefaultPrecisionEvent, 'action'> & { defaultPrecisionChange: FieldUpdatedActionPayload });

export const isStratumHistoryEntry = (entry: HistoryEntry): entry is StratumHistoryEntry =>
  !('defaultPrecisionChange' in entry);

export const groupPlotSettingsSaves = (history: HistoryEntry[]): HistoryEntry[][] => {
  const saves = new Map<string, HistoryEntry[]>();
  for (const entry of history) {
    const key = typeof entry.operationId === 'number' ? `operation:${entry.operationId}` : `event:${entry.eventId}`;
    const save = saves.get(key) ?? [];
    save.push(entry);
    saves.set(key, save);
  }
  return [...saves.values()];
};

const isMonitoringUpdate = (entry: EventLogEntryPayload): entry is PlotSettingsEvent =>
  entry.subject.type === 'StratumPlotSelectionSettings' &&
  entry.subject.observationType === 'Monitoring' &&
  entry.action.type === 'FieldUpdated';

const isDefaultPrecisionUpdate = (entry: EventLogEntryPayload): entry is DefaultPrecisionEvent =>
  entry.subject.type === 'PlantingSite' &&
  entry.action.type === 'FieldUpdated' &&
  entry.action.fieldKey === 'defaultPlotPrecisionLevel';

const confidenceByStudentsT = new Map([
  [1.036, '70%'],
  [1.282, '80%'],
  [1.645, '90%'],
  [1.96, '95%'],
  [2.576, '99%'],
]);

const plotSettingsHistory = (events: EventLogEntryPayload[] = [], locale = 'en'): HistoryEntry[] => {
  const numberFormat = new Intl.NumberFormat(locale);
  const confidenceByLocalizedStudentsT = new Map(
    Array.from(confidenceByStudentsT, ([studentsT, confidence]) => [numberFormat.format(studentsT), confidence])
  );
  const groups = new Map<number, (PlotSettingsEvent | DefaultPrecisionEvent)[]>();
  for (const event of events) {
    if (isMonitoringUpdate(event) || isDefaultPrecisionUpdate(event)) {
      const group = groups.get(event.eventId) ?? [];
      group.push(event);
      groups.set(event.eventId, group);
    }
  }

  const settingsByStratum = new Map<number, Map<string, string | undefined>>();
  for (const group of groups.values()) {
    const first = group[0];
    if (isDefaultPrecisionUpdate(first)) {
      continue;
    }
    const { stratumId } = first.subject;
    const settings = settingsByStratum.get(stratumId) ?? new Map<string, string | undefined>();
    for (const {
      action: { fieldKey, changedFrom },
    } of group) {
      if (!settings.has(fieldKey)) {
        settings.set(fieldKey, changedFrom?.[0]);
      }
    }
    settingsByStratum.set(stratumId, settings);
  }

  // Replay the event log in order so each row retains the settings its event did not change.
  return Array.from(groups.values(), ([first, ...rest]): HistoryEntry => {
    if (isDefaultPrecisionUpdate(first)) {
      const { action: defaultPrecisionChange, ...defaultEvent } = first;
      return { ...defaultEvent, defaultPrecisionChange };
    }
    const { action, ...event } = first;
    const { stratumId } = event.subject;
    const settings = settingsByStratum.get(stratumId)!;
    const actions = [action, ...rest.map((entry) => entry.action)];
    const getPrecision = () => settings.get('plotPrecisionLevel') ?? settings.get('mode');
    const previousPrecision = getPrecision();
    for (const { fieldKey, changedTo } of actions) {
      settings.set(fieldKey, changedTo?.[0]);
      if (fieldKey === 'studentsT') {
        const studentsT = changedTo?.[0];
        settings.set('confidenceLevel', studentsT ? confidenceByLocalizedStudentsT.get(studentsT) : undefined);
      } else if (fieldKey === 'variance') {
        settings.delete('variability');
      }
    }
    const counts = action.calculatedValues;
    return {
      ...event,
      previousPrecision,
      precision: getPrecision(),
      confidence: settings.get('confidenceLevel'),
      variability: settings.get('variability'),
      permanentPlots: counts?.find(({ fieldKey }) => fieldKey === 'numPermanentPlots')?.value[0],
      temporaryPlots: counts?.find(({ fieldKey }) => fieldKey === 'numTemporaryPlots')?.value[0],
      expectedPrecision: actions.find(({ fieldKey }) => fieldKey === 'expectedPrecision'),
    };
  }).reverse();
};

export default plotSettingsHistory;
