import React from 'react';

import { screen } from '@testing-library/react';

import { SpeciesTimeInStatePayload } from 'src/queries/generated/seedBankSummary';
import strings from 'src/strings';
import { renderWithProviders } from 'src/test-utils';

import SpeciesTimeInStatus from './SpeciesTimeInStatus';

const renderCard = (overrides: Partial<SpeciesTimeInStatePayload>) =>
  renderWithProviders(
    <SpeciesTimeInStatus
      timeInState={{
        awaitingCheckIn: { accessionCount: 0 },
        awaitingProcessing: { accessionCount: 0 },
        processing: { accessionCount: 0 },
        drying: { accessionCount: 0 },
        inStorage: { accessionCount: 0 },
        ...overrides,
      }}
    />
  );

describe('SpeciesTimeInStatus', () => {
  it('shows median days and an informative range, without turning sub-day values into zero days', async () => {
    const { user } = renderCard({
      awaitingCheckIn: { accessionCount: 8, medianDays: 21, typicalMinDays: 17, typicalMaxDays: 26 },
      awaitingProcessing: { accessionCount: 7, medianDays: 0, typicalMinDays: 0, typicalMaxDays: 2 },
      processing: { accessionCount: 5, medianDays: 1, typicalMinDays: 1, typicalMaxDays: 1 },
    });

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(strings.MEDIAN_TIME_IN_STATUS);
    expect(screen.getByText('21 days median')).toBeInTheDocument();
    expect(screen.getByText('· typical 17–26 days')).toBeInTheDocument();
    expect(screen.getByText(strings.LESS_THAN_ONE_DAY)).toBeInTheDocument();
    expect(screen.getByText('· typical <1–2 days')).toBeInTheDocument();
    expect(screen.getByText('1 day median')).toBeInTheDocument();
    expect(screen.queryByText(/typical 1–1 days/)).not.toBeInTheDocument();

    await user.hover(screen.getByLabelText(`${strings.PROCESSING}: 1 day median`));

    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent(strings.formatString(strings.BASED_ON_X_ACCESSIONS, 5).toString());
    expect(tooltip).not.toHaveTextContent(strings.SPECIES_TIME_IN_STATUS_RANGE_PENDING);
  });

  it.each([
    [0, strings.SPECIES_TIME_IN_STATUS_NO_ACCESSIONS],
    [1, strings.SPECIES_TIME_IN_STATUS_ONLY_ONE_ACCESSION],
    [2, strings.formatString(strings.SPECIES_TIME_IN_STATUS_ONLY_X_ACCESSIONS, 2).toString()],
  ])('explains what is missing when %i accessions moved past a status', async (accessionCount, shortfall) => {
    const { user } = renderCard({ awaitingCheckIn: { accessionCount, medianDays: null as unknown as undefined } });

    expect(screen.getAllByText(strings.NOT_ENOUGH_DATA)).toHaveLength(5);
    await user.hover(screen.getByLabelText(`${strings.AWAITING_CHECK_IN}: ${strings.NOT_ENOUGH_DATA}`));

    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      `${shortfall} ${strings.SPECIES_TIME_IN_STATUS_MIN_ACCESSIONS}`
    );
  });

  it('explains which accessions count for In Storage and why its typical range is not shown', async () => {
    const { user } = renderCard({
      inStorage: {
        accessionCount: 4,
        medianDays: 12,
        typicalMinDays: null as unknown as undefined,
        typicalMaxDays: null as unknown as undefined,
      },
    });

    await user.hover(screen.getByLabelText(`${strings.IN_STORAGE}: 12 days median`));

    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent(strings.formatString(strings.BASED_ON_X_ACCESSIONS, 4).toString());
    expect(tooltip).toHaveTextContent(strings.SPECIES_TIME_IN_STATUS_RANGE_PENDING);
    expect(tooltip).toHaveTextContent(strings.SPECIES_TIME_IN_STATUS_STORAGE_TOOLTIP);
  });
});
