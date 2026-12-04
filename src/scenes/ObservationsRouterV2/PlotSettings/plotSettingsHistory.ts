import {
  type EventLogEntryPayload,
  type FieldUpdatedActionPayload,
  type StratumPlotSelectionSettingsSubjectPayload,
} from 'src/queries/generated/events';

type PlotSettingsEvent = Omit<EventLogEntryPayload, 'subject' | 'action'> & {
  subject: StratumPlotSelectionSettingsSubjectPayload;
  action: FieldUpdatedActionPayload;
};

type HistoryEntry = Omit<PlotSettingsEvent, 'action'> & {
  previousPrecision?: string;
  precision?: string;
  confidence?: string;
  variability?: string;
  permanentPlots?: string;
  temporaryPlots?: string;
  expectedPrecision?: FieldUpdatedActionPayload;
};

const SAVE_WINDOW_MS = 1_000;

export const groupPlotSettingsSaves = (history: HistoryEntry[]): HistoryEntry[][] => {
  const saves: HistoryEntry[][] = [];
  for (const entry of history) {
    const save = saves.at(-1);
    const latest = save?.[0];
    if (
      save &&
      latest?.subject.source === 'UserEdit' &&
      entry.subject.source === 'UserEdit' &&
      entry.userId === latest.userId &&
      Date.parse(latest.timestamp) - Date.parse(entry.timestamp) <= SAVE_WINDOW_MS &&
      !save.some(({ subject }) => subject.stratumId === entry.subject.stratumId)
    ) {
      save.push(entry);
    } else {
      saves.push([entry]);
    }
  }
  return saves;
};

const isMonitoringUpdate = (entry: EventLogEntryPayload): entry is PlotSettingsEvent =>
  entry.subject.type === 'StratumPlotSelectionSettings' &&
  entry.subject.observationType === 'Monitoring' &&
  entry.action.type === 'FieldUpdated';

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
  const groups = new Map<number, PlotSettingsEvent[]>();
  for (const event of events) {
    if (isMonitoringUpdate(event)) {
      const group = groups.get(event.eventId) ?? [];
      group.push(event);
      groups.set(event.eventId, group);
    }
  }

  const settingsByStratum = new Map<number, Map<string, string | undefined>>();

  // Replay the event log in order so each row retains the settings its event did not change.
  return Array.from(groups.values(), ([{ action, ...event }, ...rest]): HistoryEntry => {
    const { stratumId } = event.subject;
    const settings = settingsByStratum.get(stratumId) ?? new Map<string, string | undefined>();
    const actions = [action, ...rest.map((entry) => entry.action)];
    for (const { fieldKey, changedFrom } of actions) {
      if (!settings.has(fieldKey)) {
        settings.set(fieldKey, changedFrom?.[0]);
      }
    }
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
    settingsByStratum.set(stratumId, settings);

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
