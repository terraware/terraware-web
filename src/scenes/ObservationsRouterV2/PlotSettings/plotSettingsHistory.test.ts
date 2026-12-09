import { type EventLogEntryPayload, type FieldUpdatedActionPayload } from 'src/queries/generated/events';

import plotSettingsHistory from './plotSettingsHistory';
import { formatExpectedPrecision, roundEventPercent } from './plotSettingsPercent';

const action = (fieldKey: string, to: string, from?: string): FieldUpdatedActionPayload => ({
  type: 'FieldUpdated',
  fieldKey,
  fieldName: 'Localized field name',
  changedFrom: from ? [from] : undefined,
  changedTo: [to],
});

const event = (eventId: number, update: FieldUpdatedActionPayload, stratumId = 1): EventLogEntryPayload => ({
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
    source: 'UserEdit',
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
        event(4, action('plotPrecisionLevel', 'High', 'Medium')),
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
    expect(history.map(({ precision, previousPrecision }) => [precision, previousPrecision])).toEqual([
      ['High', 'Medium'],
      ['High', undefined],
      ['Medium', 'Medium'],
      ['Medium', 'Medium'],
    ]);
  });

  it('rounds localized values with non-breaking spaces', () => {
    expect(roundEventPercent('1\u00a0234,4\u202f%', 'fr')).toBe('1\u202f234\u00a0%');
  });

  it('preserves precision changes that would round to the same display value', () => {
    expect(formatExpectedPrecision(action('expectedPrecision', '16.4%', '16.1%'), 'en')).toBe('±16.1% → ±16.4%');
    expect(formatExpectedPrecision(action('expectedPrecision', '16.4%'), 'en')).toBe('– → ±16%');
  });
});
