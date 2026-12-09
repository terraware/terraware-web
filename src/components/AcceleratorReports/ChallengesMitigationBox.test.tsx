import React from 'react';

import { rs } from '@rstest/core';
import { screen, within } from '@testing-library/react';

import ChallengesMitigationBox from 'src/components/AcceleratorReports/ChallengesMitigationBox';
import strings from 'src/strings';
import { buildAcceleratorReport, renderWithProviders } from 'src/test-utils';
import { ChallengeMitigation } from 'src/types/AcceleratorReport';

const { featureEnabled } = rs.hoisted(() => ({ featureEnabled: rs.fn<(name: string) => boolean>(() => true) }));
rs.mock('src/features', () => ({ useFeatureEnabled: featureEnabled }));

const RAINS = 'Heavy rains delayed planting';
const DRAINAGE = 'Reschedule to the dry season';

const renderBox = ({ challenges = [] as ChallengeMitigation[], editing = true, isConsoleView = false } = {}) =>
  renderWithProviders(
    <ChallengesMitigationBox
      canEdit
      editing={editing}
      isConsoleView={isConsoleView}
      projectId={7}
      report={buildAcceleratorReport({ challenges })}
    />
  );

const rowsOf = (table: HTMLElement) => within(table).getAllByRole('row').slice(1);

beforeEach(() => {
  featureEnabled.mockImplementation(() => true);
});

describe('challenges as a table', () => {
  it('keeps a row waiting to be filled in, under the ones that are', () => {
    renderBox({ challenges: [{ challenge: RAINS, mitigationPlan: DRAINAGE }] });

    const rows = rowsOf(screen.getByRole('table'));
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByDisplayValue(RAINS)).toBeVisible();
    expect(within(rows[1]).getByPlaceholderText(strings.DESCRIBE_A_CHALLENGE)).toHaveValue('');
  });

  it('leaves another empty row behind once the last one is written in', async () => {
    const { user } = renderBox();

    expect(rowsOf(screen.getByRole('table'))).toHaveLength(1);

    await user.type(screen.getByPlaceholderText(strings.DESCRIBE_A_CHALLENGE), RAINS);

    const rows = rowsOf(screen.getByRole('table'));
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByDisplayValue(RAINS)).toBeVisible();
    expect(within(rows[1]).getByPlaceholderText(strings.DESCRIBE_A_CHALLENGE)).toHaveValue('');
  });

  it('offers to take away every row but the one waiting to be filled in', () => {
    renderBox({ challenges: [{ challenge: RAINS, mitigationPlan: DRAINAGE }] });

    const rows = rowsOf(screen.getByRole('table'));
    expect(within(rows[0]).getByRole('button')).toBeVisible();
    expect(within(rows[1]).queryByRole('button')).not.toBeInTheDocument();
  });

  it('takes a row away when asked', async () => {
    const { user } = renderBox({ challenges: [{ challenge: RAINS, mitigationPlan: DRAINAGE }] });

    await user.click(within(rowsOf(screen.getByRole('table'))[0]).getByRole('button'));

    expect(screen.queryByDisplayValue(RAINS)).not.toBeInTheDocument();
    expect(rowsOf(screen.getByRole('table'))).toHaveLength(1);
  });

  // emptying a row must not pull the row below it into the field being typed in
  it('leaves an emptied row where it was, with the rows under it unmoved', async () => {
    const { user } = renderBox({
      challenges: [
        { challenge: RAINS, mitigationPlan: DRAINAGE },
        { challenge: 'Cattle got in', mitigationPlan: 'Mend the fence' },
      ],
    });

    const rows = rowsOf(screen.getByRole('table'));
    await user.clear(within(rows[0]).getByDisplayValue(RAINS));
    await user.clear(within(rows[0]).getByDisplayValue(DRAINAGE));

    const afterwards = rowsOf(screen.getByRole('table'));
    expect(afterwards).toHaveLength(3);
    expect(within(afterwards[0]).getByPlaceholderText(strings.DESCRIBE_A_CHALLENGE)).toHaveValue('');
    expect(within(afterwards[1]).getByDisplayValue('Cattle got in')).toBeVisible();
  });

  it('shows only the rows that were filled in while the report is read', async () => {
    renderBox({ challenges: [{ challenge: RAINS, mitigationPlan: DRAINAGE }], editing: false });

    // a cell being read renders its Markdown once that has been parsed
    expect(await screen.findByText(RAINS)).toBeVisible();
    expect(rowsOf(screen.getByRole('table'))).toHaveLength(1);
    expect(screen.queryByPlaceholderText(strings.DESCRIBE_A_CHALLENGE)).not.toBeInTheDocument();
  });

  it('asks for both halves of a row that only says one of them', async () => {
    // the box saves for itself when the page it sits on is not already being edited
    const { user } = renderBox({ editing: false, isConsoleView: true });
    await user.click(screen.getByText(strings.EDIT));

    await user.type(screen.getByPlaceholderText(strings.DESCRIBE_A_CHALLENGE), RAINS);
    await user.click(screen.getByRole('button', { name: strings.SAVE }));

    expect(await screen.findByText(strings.CHALLENGE_AND_MITIGATION_REQUIRED)).toBeVisible();
  });

  it('is the list it was until the reporting usability improvements are opted into', () => {
    featureEnabled.mockImplementation(() => false);
    renderBox({ challenges: [{ challenge: RAINS, mitigationPlan: DRAINAGE }] });

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: strings.EDITABLE_TABLE_ADD_ROW })).toBeVisible();
  });
});
