import React from 'react';

import { rs } from '@rstest/core';
import { screen, waitFor } from '@testing-library/react';

import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { api as reportsApi } from 'src/queries/generated/acceleratorReports';
import strings from 'src/strings';
import { buildUser, captureRequests, mockGet, mockPut, renderWithProviders } from 'src/test-utils';

import ReportsSettings from './ReportsSettings';

const mixpanel = { track: rs.fn() };
rs.mock('react-mixpanel-browser', () => ({ useMixpanel: () => mixpanel }));

const PROJECT_ID = 7;
const indicatorsPath = `/api/v1/indicators/projects/${PROJECT_ID}`;
const configsPath = `/api/v1/accelerator/projects/${PROJECT_ID}/reports/configs`;
const metadata = { category: 'Climate', level: 'Outcome', classId: 'Lifetime Cumulative', precision: 2 };

it('shows the common indicators seeded by the first reporting configuration', async () => {
  mockGet('/build-version.txt');
  mockGet('/api/v1/users/me');
  mockGet('/api/v1/users/me/preferences');
  mockGet(`/api/v1/projects/${PROJECT_ID}`, { project: { id: PROJECT_ID, organizationId: 12 } });
  mockGet(configsPath, { configs: [] });
  mockGet(`${indicatorsPath}/project`, { indicators: [] });
  mockGet(`${indicatorsPath}/autoCalculated`, { indicators: [] });
  // An unconfigured project has no settings rows yet, so this list starts empty.
  const commonRequests = captureRequests('get', `${indicatorsPath}/common`, { indicators: [] });
  mockPut(configsPath, {});

  const { store } = renderWithProviders(<ReportsSettings />, {
    currentUser: { user: buildUser({ id: 11, globalRoles: ['Read Only', 'Accelerator Admin'] }) },
    route: `/accelerator/projects/${PROJECT_ID}/reports`,
    path: '/accelerator/projects/:projectId/*',
  });

  await waitFor(() => expect(commonRequests).toHaveLength(1));
  await waitFor(() =>
    expect(mixpanel.track).toHaveBeenCalledWith(
      MIXPANEL_EVENTS.INDICATORS_TAB_VIEWED,
      expect.objectContaining({
        location: 'console',
        project_id: PROJECT_ID,
        org_id: 12,
        user_id: 11,
        user_role: 'Accelerator Admin',
      })
    )
  );
  expect(screen.queryByText('Seeds Collected')).toBeNull();

  // Saving the first configuration is what creates the project's settings rows.
  mockGet(`${indicatorsPath}/common`, {
    indicators: [{ ...metadata, id: 1, name: 'Seeds Collected', active: true, isPublishable: false }],
  });
  await store.dispatch(
    reportsApi.endpoints.createAcceleratorReportConfig.initiate({
      projectId: PROJECT_ID,
      createAcceleratorReportConfigRequestPayload: {
        config: { reportingStartDate: '2026-01-01', reportingEndDate: '2026-12-31' },
      },
    })
  );

  expect(await screen.findByText('Seeds Collected')).toBeVisible();
});

it('shows the clearer definition of an auto-calculated indicator once it is opted into', async () => {
  const serverDescription = 'Seeds collected, as the server words it.';

  mockGet('/build-version.txt');
  mockGet('/api/v1/users/me');
  mockGet('/api/v1/users/me/preferences', { preferences: { reportingUsabilityImprovements: true } });
  mockGet(`/api/v1/projects/${PROJECT_ID}`, { project: { id: PROJECT_ID, organizationId: 12 } });
  mockGet(configsPath, { configs: [] });
  mockGet(`${indicatorsPath}/project`, { indicators: [] });
  mockGet(`${indicatorsPath}/common`, { indicators: [] });
  mockGet(`${indicatorsPath}/autoCalculated`, {
    indicators: [
      {
        ...metadata,
        active: true,
        description: serverDescription,
        indicator: 'Seeds Collected',
        isPublishable: false,
        name: 'Seeds Collected',
      },
    ],
  });

  renderWithProviders(<ReportsSettings />, {
    route: `/accelerator/projects/${PROJECT_ID}/reports`,
    path: '/accelerator/projects/:projectId/*',
  });

  expect(await screen.findByText(strings.SEEDS_COLLECTED_DEFINITION)).toBeVisible();
  expect(screen.queryByText(serverDescription)).not.toBeInTheDocument();
});

it('shows the saved target planning method in report settings', async () => {
  mockGet('/build-version.txt');
  mockGet('/api/v1/users/me');
  mockGet('/api/v1/users/me/preferences', { preferences: { yearByYearReportTargetSettings: true } });
  mockGet(`/api/v1/projects/${PROJECT_ID}`, { project: { id: PROJECT_ID, organizationId: 12 } });
  mockGet(configsPath, {
    configs: [
      {
        configId: 1,
        projectId: PROJECT_ID,
        reportingStartDate: '2026-01-01',
        reportingEndDate: null,
        targetPlanningMethod: 'Year by Year',
      },
    ],
  });
  mockGet(`${indicatorsPath}/project`, { indicators: [] });
  mockGet(`${indicatorsPath}/common`, { indicators: [] });
  mockGet(`${indicatorsPath}/autoCalculated`, { indicators: [] });

  renderWithProviders(<ReportsSettings />, {
    route: `/accelerator/projects/${PROJECT_ID}/reports`,
    path: '/accelerator/projects/:projectId/*',
  });

  expect(await screen.findByText(strings.TARGET_PLANNING_METHOD)).toBeVisible();
  expect(screen.getByText(strings.PLAN_YEAR_BY_YEAR)).toBeVisible();
});
