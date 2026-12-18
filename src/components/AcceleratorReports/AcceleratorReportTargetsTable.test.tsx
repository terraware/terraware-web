import React from 'react';

import { rs } from '@rstest/core';
import { screen, waitFor, within } from '@testing-library/react';

import strings from 'src/strings';
import { buildOrganization, captureRequests, mockError, mockGet, renderWithProviders } from 'src/test-utils';

import AcceleratorReportTargetsTable from './AcceleratorReportTargetsTable';

const { featureEnabled } = rs.hoisted(() => ({ featureEnabled: rs.fn(() => true) }));
rs.mock('src/features', () => ({ useFeatureEnabled: featureEnabled }));
const projectPath = '/api/v1/accelerator/projects/1/reports';
const indicatorsPath = '/api/v1/indicators/projects/1';
const metadata = { active: true, category: 'Climate', level: 'Outcome', classId: 'Lifetime Cumulative', precision: 2 };

beforeEach(() => {
  featureEnabled.mockReturnValue(true);
  mockGet(`${projectPath}/years`, { years: { startYear: 2025, endYear: 2025 } });
  mockGet(`${indicatorsPath}/project`, { indicators: [{ ...metadata, id: 1, name: 'Project indicator' }] });
  mockGet(`${indicatorsPath}/common`, { indicators: [{ ...metadata, id: 2, name: 'Common indicator' }] });
  mockGet(`${indicatorsPath}/autoCalculated`, {
    indicators: [{ ...metadata, indicator: 'Trees Planted', name: 'Auto indicator' }],
  });
  for (const type of ['project', 'common', 'autoCalculated']) {
    mockGet(`${projectPath}/${type}IndicatorTargets`, {
      targets: [
        {
          indicatorId: type === 'autoCalculated' ? 'Trees Planted' : type === 'project' ? 1 : 2,
          baseline: 1.25,
          endOfProjectTarget: 20,
          yearlyTargets: [{ year: 2025, target: 10.5 }],
        },
      ],
    });
  }
  mockGet(`${projectPath}/configs`, { configs: [{ targetPlanningMethod: 'End Date' }] });
});

const renderTable = (editable = true) =>
  renderWithProviders(<AcceleratorReportTargetsTable />, {
    route: '/accelerator/projects/1/reports',
    path: '/accelerator/projects/:projectId/reports',
    organization: { selectedOrganization: buildOrganization({ role: editable ? 'Owner' : 'Contributor' }) },
  });

it('does not show End Date columns when the project has no planning method', async () => {
  mockGet(`${projectPath}/configs`, { configs: [] });
  renderTable();

  expect(await screen.findByRole('row', { name: /Project indicator/ })).toBeVisible();
  expect(screen.queryByRole('columnheader', { name: '2025' })).not.toBeInTheDocument();
  expect(screen.queryByRole('columnheader', { name: strings.END_OF_PROJECT_TARGET })).not.toBeInTheDocument();
});

it.each([
  [
    true,
    'Project indicator',
    1,
    'projectIndicatorTarget/baseline',
    { indicatorId: 1, baseline: 7.5, endOfProjectTarget: 20 },
  ],
  [true, 'Common indicator', 2, 'commonIndicatorTarget', { indicatorId: 2, target: 7.5, year: 2025 }],
  [
    true,
    'Auto indicator',
    -1,
    'autoCalculatedIndicatorTarget/baseline',
    { indicator: 'Trees Planted', baseline: 1.25, endOfProjectTarget: 7.5 },
  ],
  [
    false,
    'Project indicator',
    1,
    'projectIndicatorTarget/baseline',
    { indicatorId: 1, baseline: 7.5, endOfProjectTarget: 20 },
  ],
] as const)(
  'saves the original row and numeric value with V2=%s for %s',
  async (flag, name, index, endpoint, payload) => {
    featureEnabled.mockReturnValue(flag);
    const requests = captureRequests('post', `${projectPath}/${endpoint}`);
    const { user } = renderTable();
    await screen.findByRole('row', { name: /Project indicator/ });
    await screen.findByRole('row', { name: /Common indicator/ });
    await screen.findByRole('row', { name: /Auto indicator/ });
    await waitFor(() => expect(screen.getByRole('columnheader', { name: /2025/ })).toBeVisible());
    const cells = within(screen.getByRole('row', { name: new RegExp(name) })).getAllByRole('cell');
    expect(cells[0]).toHaveTextContent(name);
    await waitFor(() => expect(cells.at(-1)).toHaveTextContent('20'));
    await waitFor(() => expect(cells[1]).toHaveTextContent('1.25'));
    const cell = index === -1 ? cells.at(-1)! : cells[index];
    await user.dblClick(cell);
    const input = within(cell).getByRole('textbox');
    await user.clear(input);
    await user.type(input, '7.5{Enter}');
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(await requests[0].json()).toEqual(payload);
  }
);

it('shows only the baseline and three calendar years in Year by Year and saves next year’s target', async () => {
  mockGet(`${projectPath}/configs`, { configs: [{ targetPlanningMethod: 'Year by Year' }] });
  const requests = captureRequests('post', `${projectPath}/commonIndicatorTarget`);
  const { user } = renderTable();
  const currentYear = new Date().getUTCFullYear();
  const currentYearHeader = strings.formatString(strings.X_CURRENT, currentYear).toString();
  expect(await screen.findByRole('columnheader', { name: currentYearHeader })).toBeVisible();
  expect(screen.getAllByRole('columnheader')).toHaveLength(5);
  for (const name of [strings.INDICATOR_NAME, strings.BASELINE, String(currentYear - 1), String(currentYear + 1)]) {
    expect(screen.getByRole('columnheader', { name })).toBeVisible();
  }
  expect(screen.queryByRole('columnheader', { name: strings.END_OF_PROJECT_TARGET })).not.toBeInTheDocument();

  const row = await screen.findByRole('row', { name: /Common indicator/ });
  const nextYearCell = within(row).getAllByRole('cell')[4];
  await waitFor(() => expect(within(row).getByText('1.25')).toBeVisible());
  await user.dblClick(nextYearCell);
  await user.type(within(nextYearCell).getByRole('textbox'), '7.5{Enter}');
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(await requests[0].json()).toEqual({ indicatorId: 2, target: 7.5, year: currentYear + 1 });
});

it('does not allow editing without target-update permission', async () => {
  const { user } = renderTable(false);
  const row = await screen.findByRole('row', { name: /Project indicator/ });
  await user.dblClick(within(row).getAllByRole('cell')[1]);
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
});

it('discards the previous project’s rows and active editor when the selected project changes', async () => {
  const { rerender, user } = renderWithProviders(<AcceleratorReportTargetsTable reportingProjectId={1} />, {
    route: '/reports/targets',
    organization: { selectedOrganization: buildOrganization({ role: 'Owner' }) },
  });
  const row = await screen.findByRole('row', { name: /Project indicator/ });
  const cell = within(row).getAllByRole('cell')[1];
  await waitFor(() => expect(cell).toHaveTextContent('1.25'));
  await user.dblClick(cell);
  expect(within(cell).getByRole('textbox')).toBeVisible();

  mockGet('/api/v1/accelerator/projects/2/reports/years', { years: {} });
  mockGet('/api/v1/accelerator/projects/2/reports/configs', { configs: [] });
  for (const type of ['project', 'common', 'autoCalculated']) {
    mockGet(`/api/v1/indicators/projects/2/${type}`, { indicators: [] });
    mockGet(`/api/v1/accelerator/projects/2/reports/${type}IndicatorTargets`, { targets: [] });
  }
  rerender(<AcceleratorReportTargetsTable reportingProjectId={2} />);

  expect(screen.queryByRole('row', { name: /Project indicator/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
});

it('reports a failed V2 save without changing the displayed target', async () => {
  mockError('post', `${projectPath}/projectIndicatorTarget/baseline`);
  const { user, store } = renderTable();
  const row = await screen.findByRole('row', { name: /Project indicator/ });
  const cell = within(row).getAllByRole('cell')[1];
  await waitFor(() => expect(cell).toHaveTextContent('1.25'));
  await user.dblClick(cell);
  const input = within(cell).getByRole('textbox');
  await user.clear(input);
  await user.type(input, '7.5{Enter}');
  await waitFor(() => expect(store.getState().snackbar.snackbars.toast?.priority).toBe('critical'));
  expect(cell).toHaveTextContent('1.25');
});

describe('inactive indicators', () => {
  const withInactiveCommonIndicator = () =>
    mockGet(`${indicatorsPath}/common`, {
      indicators: [
        { ...metadata, id: 2, name: 'Common indicator' },
        { ...metadata, active: false, id: 3, name: 'Retired indicator' },
      ],
    });

  it('leaves them out of the targets until they are asked for', async () => {
    withInactiveCommonIndicator();
    const { user } = renderTable();

    expect(await screen.findByRole('row', { name: /Common indicator/ })).toBeVisible();
    expect(screen.queryByRole('row', { name: /Retired indicator/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: strings.SHOW_INACTIVE_INDICATORS }));

    expect(await screen.findByRole('row', { name: /Retired indicator/ })).toBeVisible();
  });

  it('says nothing about them when every indicator is in use', async () => {
    renderTable();

    expect(await screen.findByRole('row', { name: /Common indicator/ })).toBeVisible();
    expect(screen.queryByRole('checkbox', { name: strings.SHOW_INACTIVE_INDICATORS })).not.toBeInTheDocument();
  });

  // the table listed every indicator before this, and goes on doing so until it is opted into
  it('lists them, and offers nothing to hide them, without the reporting improvements', async () => {
    featureEnabled.mockReturnValue(false);
    withInactiveCommonIndicator();
    renderTable();

    expect(await screen.findByRole('row', { name: /Retired indicator/ })).toBeVisible();
    expect(screen.queryByRole('checkbox', { name: strings.SHOW_INACTIVE_INDICATORS })).not.toBeInTheDocument();
  });
});
