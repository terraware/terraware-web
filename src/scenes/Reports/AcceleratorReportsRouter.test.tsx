import React from 'react';

import { rs } from '@rstest/core';
import { screen, waitFor, within } from '@testing-library/react';

import { useFeatureEnabled } from 'src/features';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import strings from 'src/strings';
import { buildOrganization, buildUser, captureRequests, mockGet, renderWithProviders } from 'src/test-utils';
import { Project } from 'src/types/Project';

import AcceleratorReportsRouter from '.';

rs.mock('src/features', () => ({ useFeatureEnabled: rs.fn() }));
const mixpanel = { track: rs.fn() };
rs.mock('react-mixpanel-browser', () => ({ useMixpanel: () => mixpanel }));

const organization = buildOrganization({ role: 'Admin' });
const currentUser = buildUser({ id: 11 });
const project: Project = {
  id: 7,
  organizationId: organization.id,
  name: 'Nursery',
  phase: 'Phase 3 - Implement and Monitor',
};
const reportsPath = `/api/v1/accelerator/projects/${project.id}/reports`;
const indicatorsPath = `/api/v1/indicators/projects/${project.id}`;
const analytics = {
  location: 'forestry_view',
  project_id: project.id,
  org_id: organization.id,
  user_id: currentUser.id,
  user_role: 'Admin',
};

const renderReports = (route = '/reports') =>
  renderWithProviders(<AcceleratorReportsRouter />, {
    route,
    path: '/reports/*',
    organization: { selectedOrganization: organization },
    currentUser: { user: currentUser },
    participant: { allAcceleratorProjects: [project], currentAcceleratorProject: project },
  });

beforeEach(() => {
  mixpanel.track.mockClear();
  mockGet('/build-version.txt');
  mockGet(reportsPath, { reports: [] });
});

it('keeps Indicators unavailable even from a direct link when the flag is off', () => {
  rs.mocked(useFeatureEnabled).mockReturnValue(false);

  renderReports('/reports/indicators');

  expect(screen.getByRole('tab', { name: strings.TARGETS })).toBeVisible();
  expect(screen.queryByRole('tab', { name: strings.INDICATORS })).not.toBeInTheDocument();
  expect(mixpanel.track).not.toHaveBeenCalledWith(MIXPANEL_EVENTS.INDICATORS_TAB_VIEWED, expect.anything());
});

const indicators = {
  project: { id: 1, name: 'Seedlings Distributed' },
  common: { id: 2, name: 'Forest Cover' },
  autoCalculated: { indicator: 'Trees Planted', name: 'Trees Planted' },
};

beforeEach(() => {
  rs.mocked(useFeatureEnabled).mockImplementation((feature) => feature === 'Non-Partner Reports');
  mockGet(`/api/v1/projects/${project.id}`, { project });
  mockGet(`${reportsPath}/configs`, {
    configs: [
      { reportingStartDate: '2026-01-01', reportingEndDate: '2027-01-01', logframeUrl: 'https://example.org/logframe' },
    ],
  });
  Object.entries(indicators).forEach(([kind, indicator]) => {
    mockGet(`${indicatorsPath}/${kind}`, {
      indicators: [
        {
          ...indicator,
          active: true,
          category: 'Climate',
          classId: 'Not Cumulative',
          isPublishable: true,
          level: 'Output',
          precision: 0,
          refId: '1.1',
          tfOwner: 'Internal Reviewer',
        },
      ],
    });
  });
});

it('shows report settings and only creates project indicators', async () => {
  const requests = captureRequests('post', `${indicatorsPath}/project`, { indicatorId: 3 });
  const { user } = renderReports();
  expect(mixpanel.track).not.toHaveBeenCalledWith(MIXPANEL_EVENTS.INDICATORS_TAB_VIEWED, expect.anything());
  await user.click(screen.getByRole('tab', { name: strings.INDICATORS }));

  expect(await screen.findByText(indicators.project.name)).toBeVisible();
  expect(mixpanel.track).toHaveBeenCalledWith(
    MIXPANEL_EVENTS.INDICATORS_TAB_VIEWED,
    expect.objectContaining(analytics)
  );
  expect(screen.getByText(strings.START_DATE)).toBeVisible();
  expect(await screen.findByRole('link', { name: 'https://example.org/logframe' })).toBeVisible();
  expect(screen.getByRole('heading', { name: strings.INDICATORS })).toBeVisible();
  expect(screen.getByText(strings.PUBLISH_TO_FUNDER_PORTAL)).toBeVisible();
  expect(screen.queryByText(strings.TF_OWNER_REVIEWER)).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: strings.ADD_INDICATOR }));
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.queryByRole('radio')).not.toBeInTheDocument();
  expect(dialog.getByRole('checkbox', { name: new RegExp(strings.SET_BY_TERRAFORMATION) })).toBeDisabled();
  expect(dialog.queryByText(strings.TF_OWNER_REVIEWER)).not.toBeInTheDocument();
  await user.type(document.querySelector('#name input') as HTMLInputElement, 'Forest growth');
  await user.type(document.querySelector('#refId input') as HTMLInputElement, '   ');
  await user.click(dialog.getByRole('button', { name: strings.ADD_INDICATOR }));
  await waitFor(() => expect(requests).toHaveLength(1));
  const { indicator } = (await requests[0].json()) as { indicator: Record<string, unknown> };
  expect(indicator).toMatchObject({ name: 'Forest growth', isPublishable: false });
  expect(indicator).not.toHaveProperty('refId');
  await waitFor(() =>
    expect(mixpanel.track).toHaveBeenCalledWith(MIXPANEL_EVENTS.INDICATOR_CREATED, expect.objectContaining(analytics))
  );
  expect(mixpanel.track.mock.calls.filter(([event]) => event === MIXPANEL_EVENTS.INDICATORS_TAB_VIEWED)).toHaveLength(
    1
  );
});

it('updates the selected project settings without leaving the Indicators tab', async () => {
  const requests = captureRequests('post', `${reportsPath}/configs`);
  const { user } = renderReports('/reports/indicators');
  await user.click(await screen.findByRole('button', { name: strings.EDIT_SETTINGS }));
  const dialog = within(screen.getByRole('dialog', { name: strings.EDIT_SETTINGS }));
  await user.click(dialog.getByRole('textbox', { name: strings.END_DATE_REQUIRED }));
  await user.keyboard('{Control>}a{/Control}');
  await user.paste('2025-12-31');
  await user.tab();
  const error = dialog.getByText(strings.END_DATE_ERROR);
  expect(error).toBeVisible();
  expect(error.closest('p div')).toBeNull();
  expect(dialog.getByRole('button', { name: strings.SAVE })).toBeDisabled();
  expect(screen.queryByRole('dialog', { name: strings.CHANGE_REPORT_DATES })).not.toBeInTheDocument();
  expect(requests).toHaveLength(0);

  const config = {
    reportingStartDate: '2026-02-01',
    reportingEndDate: '2026-02-03',
    logframeUrl: 'https://example.org/new-logframe',
  };
  for (const [label, date] of [
    [strings.START_DATE_REQUIRED, config.reportingStartDate],
    [strings.END_DATE_REQUIRED, config.reportingEndDate],
  ]) {
    await user.click(dialog.getByRole('textbox', { name: (name) => name.startsWith(label) }));
    await user.keyboard('{Control>}a{/Control}');
    await user.paste(date);
  }
  await user.click(dialog.getByRole('button', { name: /Choose date, selected date is Feb 3/ }));
  const endDateCalendar = within(screen.getByRole('grid'));
  expect(endDateCalendar.getByRole('gridcell', { name: '1' })).toBeDisabled();
  expect(endDateCalendar.getByRole('gridcell', { name: '2' })).toBeEnabled();
  await user.keyboard('{Escape}');
  const url = dialog.getByDisplayValue('https://example.org/logframe');
  expect(dialog.queryByText(strings.END_DATE_ERROR)).not.toBeInTheDocument();
  await user.clear(url);
  await user.type(url, config.logframeUrl);
  mockGet(`${reportsPath}/configs`, { configs: [config] });
  await user.click(dialog.getByRole('button', { name: strings.SAVE }));
  const confirmation = within(screen.getByRole('dialog', { name: strings.CHANGE_REPORT_DATES }));
  expect(confirmation.getByText(strings.CHANGE_REPORT_DATES_WARNING)).toBeVisible();
  expect(requests).toHaveLength(0);
  await user.click(confirmation.getByRole('button', { name: strings.CANCEL }));
  expect(dialog.getByDisplayValue(config.logframeUrl)).toBeVisible();
  await user.click(dialog.getByRole('button', { name: strings.SAVE }));
  await user.click(confirmation.getByRole('button', { name: strings.CONTINUE }));

  await waitFor(() => expect(requests).toHaveLength(1));
  expect(await requests[0].json()).toEqual({ config });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(mixpanel.track).toHaveBeenCalledWith(
    MIXPANEL_EVENTS.REPORT_SETTINGS_UPDATED,
    expect.objectContaining({ ...analytics, changed_fields: ['start_date', 'end_date', 'logframe_url'] })
  );
  expect(await screen.findByRole('link', { name: config.logframeUrl })).toBeVisible();
});

it('creates report settings when the project has no configuration', async () => {
  mockGet(`${reportsPath}/configs`, { configs: [] });
  const requests = captureRequests('put', `${reportsPath}/configs`);
  const { user } = renderReports('/reports/indicators');
  await user.click(await screen.findByRole('button', { name: strings.EDIT_SETTINGS }));
  const dialog = within(screen.getByRole('dialog', { name: strings.EDIT_SETTINGS }));
  const config = { reportingStartDate: '2026-04-01', reportingEndDate: '2026-06-30' };
  for (const [label, date] of [
    [strings.START_DATE_REQUIRED, config.reportingStartDate],
    [strings.END_DATE_REQUIRED, config.reportingEndDate],
  ]) {
    await user.click(dialog.getByRole('textbox', { name: label }));
    await user.paste(date);
  }
  await user.click(dialog.getByRole('button', { name: strings.SAVE }));
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(await requests[0].json()).toEqual({ config });
});

it.each([
  ['project', '1', 'project_specific'],
  ['common', '2', 'common'],
  ['autoCalculated', 'Trees%20Planted', 'auto_calculated'],
] as const)(
  'edits %s indicators for the selected project without exposing staff controls',
  async (kind, id, indicatorType) => {
    const requests = captureRequests('put', `${indicatorsPath}/${kind}/${id}`);
    const { user } = renderReports('/reports/indicators');
    await user.click(await screen.findByText(indicators[kind].name));

    const dialog = within(screen.getByRole('dialog'));
    const publishable = dialog.getByRole('checkbox', { name: new RegExp(strings.SET_BY_TERRAFORMATION) });
    expect(publishable).toBeDisabled();
    expect(publishable).toBeChecked();
    expect(dialog.queryByText(strings.TF_OWNER_REVIEWER)).not.toBeInTheDocument();
    if (kind === 'project') {
      expect(dialog.getByText(indicators[kind].name)).toBeVisible();
    }
    expect(dialog.queryByDisplayValue(indicators[kind].name)).not.toBeInTheDocument();
    await user.clear(dialog.getByDisplayValue('1.1'));
    await user.click(dialog.getByRole('checkbox', { name: strings.ACTIVE }));
    await user.click(dialog.getByRole('button', { name: strings.SAVE }));

    await waitFor(() => expect(requests).toHaveLength(1));
    const { indicator } = (await requests[0].json()) as { indicator: Record<string, unknown> };
    expect(indicator).toMatchObject({ active: false, isPublishable: true });
    expect(indicator).not.toHaveProperty('refId');
    await waitFor(() =>
      expect(mixpanel.track).toHaveBeenCalledWith(
        MIXPANEL_EVENTS.INDICATOR_UPDATED,
        expect.objectContaining({ ...analytics, indicator_type: indicatorType, changed_fields: ['active', 'ref_id'] })
      )
    );
    if (kind === 'project') {
      expect(indicator.name).toBe(indicators.project.name);
    }
  }
);
