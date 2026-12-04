import React from 'react';

import { rs } from '@rstest/core';
import { screen, waitFor } from '@testing-library/react';

import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { api as reportsApi } from 'src/queries/generated/acceleratorReports';
import { buildAcceleratorAdmin, captureRequests, mockGet, mockPut, renderWithProviders } from 'src/test-utils';

import ReportsSettings from './ReportsSettings';

const { track } = rs.hoisted(() => ({ track: rs.fn() }));
rs.mock('src/hooks/useTrackEvent', () => ({ useTrackEvent: () => track }));

const PROJECT_ID = 7;
const indicatorsPath = `/api/v1/indicators/projects/${PROJECT_ID}`;
const configsPath = `/api/v1/accelerator/projects/${PROJECT_ID}/reports/configs`;
const metadata = { category: 'Climate', level: 'Outcome', classId: 'Lifetime Cumulative', precision: 2 };

it('shows the common indicators seeded by the first reporting configuration', async () => {
  mockGet('/build-version.txt');
  mockGet(`/api/v1/projects/${PROJECT_ID}`, { project: { id: PROJECT_ID, organizationId: 14 } });
  mockGet('/api/v1/users/me');
  mockGet('/api/v1/users/me/preferences');
  mockGet(configsPath, { configs: [] });
  mockGet(`${indicatorsPath}/project`, { indicators: [] });
  mockGet(`${indicatorsPath}/autoCalculated`, { indicators: [] });
  // An unconfigured project has no settings rows yet, so this list starts empty.
  const commonRequests = captureRequests('get', `${indicatorsPath}/common`, { indicators: [] });
  mockPut(configsPath, {});

  const admin = buildAcceleratorAdmin();
  const { store } = renderWithProviders(<ReportsSettings />, {
    route: `/accelerator/projects/${PROJECT_ID}/reports`,
    path: '/accelerator/projects/:projectId/*',
    currentUser: { user: admin },
  });

  await waitFor(() => expect(commonRequests).toHaveLength(1));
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
  expect(track.mock.calls.filter(([event]) => event === MIXPANEL_EVENTS.INDICATORS_TAB_VIEWED)).toEqual([
    [
      MIXPANEL_EVENTS.INDICATORS_TAB_VIEWED,
      {
        location: 'console',
        project_id: PROJECT_ID,
        org_id: 14,
        user_id: admin.id,
        user_role: 'Accelerator Admin',
      },
    ],
  ]);
});
