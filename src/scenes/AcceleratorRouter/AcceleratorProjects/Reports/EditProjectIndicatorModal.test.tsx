import React from 'react';

import { rs } from '@rstest/core';
import { screen, waitFor } from '@testing-library/react';

import { ExistingProjectIndicatorPayload } from 'src/queries/generated/indicators';
import strings from 'src/strings';
import { captureRequests, mockGet, renderWithProviders } from 'src/test-utils';

import EditProjectIndicatorModal from './EditProjectIndicatorModal';

const { featureEnabled } = rs.hoisted(() => ({ featureEnabled: rs.fn(() => true) }));
rs.mock('src/features', () => ({ useFeatureEnabled: featureEnabled }));

const PROJECT_ID = 7;
const SAVE_PATH = `/api/v1/indicators/projects/${PROJECT_ID}/project/1`;

const seededIndicator: ExistingProjectIndicatorPayload = {
  active: true,
  category: 'Climate',
  classId: 'Lifetime Cumulative',
  id: 1,
  isPublishable: false,
  level: 'Outcome',
  name: 'Seeds Collected',
  precision: 2,
  projectId: PROJECT_ID,
};

const renderModal = (projectIndicator = seededIndicator, hidePartnerFields = false) => {
  mockGet('/build-version.txt');
  mockGet(`/api/v1/projects/${PROJECT_ID}`, { project: { id: PROJECT_ID, organizationId: 12 } });
  return renderWithProviders(
    <EditProjectIndicatorModal
      hidePartnerFields={hidePartnerFields}
      projectIndicator={projectIndicator}
      onClose={() => undefined}
    />,
    {
      route: `/accelerator/projects/${PROJECT_ID}/reports`,
      path: '/accelerator/projects/:projectId/*',
    }
  );
};

const savedIndicator = async (request: Request): Promise<ExistingProjectIndicatorPayload> => {
  const { indicator } = (await request.json()) as { indicator: ExistingProjectIndicatorPayload };
  return indicator;
};

/** Matches on a prefix so a checkbox that has swallowed its explanation is still found, and fails
 * on what it is set to rather than on not being found at all. */
const checkboxFor = (label: string): HTMLInputElement =>
  screen.getByRole<HTMLInputElement>('checkbox', { name: (name) => name.startsWith(label) });

// Reading the explanation beside a checkbox must not change what the checkbox is set to: the icon
// used to sit inside the checkbox's own <label>, so asking for help silently flipped the setting
// and the next save wrote it.
it.each([
  [strings.ACTIVE, strings.ACTIVE_TOOLTIP],
  [strings.IS_DECIMAL, strings.IS_DECIMAL_TOOLTIP],
  [strings.PUBLISH_TO_FUNDER_PORTAL, strings.PUBLISH_TO_FUNDER_PORTAL_TOOLTIP],
])('leaves %s alone when its info icon is clicked', async (label, tooltip) => {
  const { user } = renderModal();
  const checkbox = checkboxFor(label);
  const wasChecked = checkbox.checked;

  await user.click(screen.getByLabelText(tooltip));

  expect(checkbox.checked).toBe(wasChecked);
});

it('saves an active indicator as active after clicking the Active info icon', async () => {
  const requests = captureRequests('put', SAVE_PATH);
  const { user } = renderModal();
  expect(checkboxFor(strings.ACTIVE)).toBeChecked();

  await user.click(screen.getByLabelText(strings.ACTIVE_TOOLTIP));
  await user.click(screen.getByRole('button', { name: strings.SAVE }));

  await waitFor(() => expect(requests).toHaveLength(1));
  expect(await savedIndicator(requests[0])).toMatchObject({ active: true });
});

it('keeps decimals and funder publishing as they were after clicking their info icons', async () => {
  const requests = captureRequests('put', SAVE_PATH);
  const { user } = renderModal();

  await user.click(screen.getByLabelText(strings.IS_DECIMAL_TOOLTIP));
  await user.click(screen.getByLabelText(strings.PUBLISH_TO_FUNDER_PORTAL_TOOLTIP));
  await user.click(screen.getByRole('button', { name: strings.SAVE }));

  await waitFor(() => expect(requests).toHaveLength(1));
  expect(await savedIndicator(requests[0])).toMatchObject({ precision: 2, isPublishable: false });
});

it('still turns an indicator off when its label is clicked', async () => {
  const requests = captureRequests('put', SAVE_PATH);
  const { user } = renderModal({ ...seededIndicator, isPublishable: true, frequency: 'Quarterly' }, true);

  for (const label of [
    strings.CATEGORY,
    strings.INDICATOR_LEVEL,
    strings.FREQUENCY_OF_REPORTING,
    strings.PUBLISH_TO_FUNDER_PORTAL,
  ]) {
    expect(screen.queryByText(label, { exact: false })).not.toBeInTheDocument();
  }

  await user.click(screen.getByText(strings.ACTIVE));
  expect(checkboxFor(strings.ACTIVE)).not.toBeChecked();

  await user.click(screen.getByRole('button', { name: strings.SAVE }));
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(await savedIndicator(requests[0])).toMatchObject({
    active: false,
    category: 'Climate',
    frequency: 'Quarterly',
    isPublishable: true,
    level: 'Outcome',
  });
});
