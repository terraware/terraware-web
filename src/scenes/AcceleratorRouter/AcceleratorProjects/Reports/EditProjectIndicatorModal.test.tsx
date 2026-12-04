import React from 'react';

import { rs } from '@rstest/core';
import { screen, waitFor } from '@testing-library/react';

import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { ExistingProjectIndicatorPayload } from 'src/queries/generated/indicators';
import strings from 'src/strings';
import { captureRequests, mockGet, renderWithProviders } from 'src/test-utils';

import EditProjectIndicatorModal from './EditProjectIndicatorModal';

const { track } = rs.hoisted(() => ({ track: rs.fn() }));
rs.mock('src/hooks/useTrackEvent', () => ({ useTrackEvent: () => track }));
beforeEach(() => track.mockClear());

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

const renderModal = (projectIndicator = seededIndicator, onClose = () => undefined) => {
  mockGet('/build-version.txt');
  mockGet(`/api/v1/projects/${PROJECT_ID}`, { project: { id: PROJECT_ID, organizationId: 14 } });
  return renderWithProviders(<EditProjectIndicatorModal projectIndicator={projectIndicator} onClose={onClose} />, {
    route: `/accelerator/projects/${PROJECT_ID}/reports`,
    path: '/accelerator/projects/:projectId/*',
  });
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
  const onClose = rs.fn();
  const { user } = renderModal(seededIndicator, onClose);
  expect(checkboxFor(strings.ACTIVE)).toBeChecked();

  await user.click(screen.getByLabelText(strings.ACTIVE_TOOLTIP));
  await user.click(screen.getByRole('button', { name: strings.SAVE }));

  await waitFor(() => expect(requests).toHaveLength(1));
  expect(await savedIndicator(requests[0])).toMatchObject({ active: true });
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(track).not.toHaveBeenCalledWith(MIXPANEL_EVENTS.INDICATOR_UPDATED, expect.anything());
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
  const { user } = renderModal();

  await user.click(screen.getByText(strings.ACTIVE));
  expect(checkboxFor(strings.ACTIVE)).not.toBeChecked();

  await user.click(screen.getByRole('button', { name: strings.SAVE }));
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(await savedIndicator(requests[0])).toMatchObject({ active: false });
  await waitFor(() =>
    expect(track).toHaveBeenCalledWith(
      MIXPANEL_EVENTS.INDICATOR_UPDATED,
      expect.objectContaining({
        indicator_type: 'project_specific',
        changed_fields: ['active'],
      })
    )
  );
});
