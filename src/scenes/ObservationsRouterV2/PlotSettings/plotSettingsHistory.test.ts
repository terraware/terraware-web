import {
  type EventLogEntryPayload,
  type FieldUpdatedActionPayload,
  type StratumPlotSelectionSettingsSubjectPayload,
} from 'src/queries/generated/events';

import plotSettingsHistory, { groupPlotSettingsSaves } from './plotSettingsHistory';
import { formatExpectedPrecision, roundEventPercent } from './plotSettingsPercent';

const action = (fieldKey: string, to: string, from?: string): FieldUpdatedActionPayload => ({
  type: 'FieldUpdated',
  fieldKey,
  fieldName: 'Localized field name',
  changedFrom: from ? [from] : undefined,
  changedTo: [to],
});

const event = (
  eventId: number,
  update: FieldUpdatedActionPayload,
  stratumId = 1,
  source: StratumPlotSelectionSettingsSubjectPayload['source'] = 'UserEdit'
): EventLogEntryPayload => ({
  eventId,
  timestamp: '2026-10-22T12:00:00Z',
  userId: 1,
  userName: 'Clara',
  subject: {
    type: 'StratumPlotSelectionSettings',
    fullText: 'Plot selection settings',
    shortText: 'Plot settings',
    plantingSiteId: 1,
    stratumId,
    stratumName: 'Pond Conversion',
    observationType: 'Monitoring',
    source,
  },
  action: update,
});

describe('plot settings history', () => {
  it('groups actions by event and carries settings forward only for the same stratum', () => {
    const expectedPrecision = action('expectedPrecision', '16.4%', '16.1%');
    const history = plotSettingsHistory(
      [
        event(1, action('studentsT', '1,7')),
        event(2, action('studentsT', '1,645', '1,7')),
        event(2, expectedPrecision),
        event(3, action('plotPrecisionLevel', 'High'), 2),
        event(4, action('plotPrecisionLevel', 'High')),
      ],
      'fr'
    );

    expect(
      history.map(({ eventId, confidence, expectedPrecision: precisionChange }) => ({
        eventId,
        confidence,
        precisionChange,
      }))
    ).toEqual([
      { eventId: 4, confidence: '90%', precisionChange: undefined },
      { eventId: 3, confidence: undefined, precisionChange: undefined },
      { eventId: 2, confidence: '90%', precisionChange: expectedPrecision },
      { eventId: 1, confidence: undefined, precisionChange: undefined },
    ]);
  });

  it('rounds localized values with non-breaking spaces', () => {
    expect(roundEventPercent('1\u00a0234,4\u202f%', 'fr')).toBe('1\u202f234\u00a0%');
  });

  it('groups nearby edits from one author without chaining separate saves or absorbing recommendations', () => {
    const update = action('plotPrecisionLevel', 'High');
    const edits = [
      { ...event(1, update, 1), timestamp: '2026-10-22T12:00:00.000Z' },
      { ...event(2, update, 2), timestamp: '2026-10-22T12:00:00.900Z' },
      { ...event(3, update, 3), timestamp: '2026-10-22T12:00:01.200Z' },
      { ...event(4, update, 3), timestamp: '2026-10-22T12:00:01.300Z' },
      { ...event(5, update, 4), timestamp: '2026-10-22T12:00:01.400Z', userId: 2 },
    ];
    const history = plotSettingsHistory([
      ...edits,
      { ...event(7, update, 6), timestamp: '2026-10-22T12:00:01.400Z', userId: 2 },
      {
        ...event(6, update, 5, 'AcceptedRecommendation'),
        timestamp: '2026-10-22T12:00:01.500Z',
        userId: 2,
      },
    ]);

    expect(groupPlotSettingsSaves(history).map((save) => save.map(({ eventId }) => eventId))).toEqual([
      [6],
      [7, 5],
      [4],
      [3, 2],
      [1],
    ]);
  });

  it('preserves precision changes that would round to the same display value', () => {
    expect(formatExpectedPrecision(action('expectedPrecision', '16.4%', '16.1%'), 'en')).toBe('±16.1% → ±16.4%');
    expect(formatExpectedPrecision(action('expectedPrecision', '16.4%'), 'en')).toBe('– → ±16%');
  });
});
