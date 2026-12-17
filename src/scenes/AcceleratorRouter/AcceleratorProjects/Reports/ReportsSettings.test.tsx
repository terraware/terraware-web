import React from 'react';

import { rs } from '@rstest/core';
import { act, screen, waitFor } from '@testing-library/react';

import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { api as reportsApi } from 'src/queries/generated/acceleratorReports';
import strings from 'src/strings';
import { buildUser, captureRequests, mockGet, mockPut, renderWithProviders } from 'src/test-utils';
import { Project } from 'src/types/Project';

import { AcceleratorProjectContext } from '../AcceleratorProjectContext';
import ReportsSettings from './ReportsSettings';

const mixpanel = { track: rs.fn() };
rs.mock('react-mixpanel-browser', () => ({ useMixpanel: () => mixpanel }));

const PROJECT_ID = 7;
const indicatorsPath = `/api/v1/indicators/projects/${PROJECT_ID}`;
const configsPath = `/api/v1/accelerator/projects/${PROJECT_ID}/reports/configs`;
const metadata = { active: true, category: 'Climate', level: 'Outcome', classId: 'Lifetime Cumulative', precision: 2 };
const settingsForProject = (phase?: Project['phase']) => (
  <AcceleratorProjectContext.Provider
    value={{
      crumbs: [],
      project: { id: PROJECT_ID, name: 'Forest project', organizationId: 12, phase },
      projectId: PROJECT_ID,
      reload: rs.fn(),
    }}
  >
    <ReportsSettings />
  </AcceleratorProjectContext.Provider>
);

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

  const { store } = renderWithProviders(settingsForProject(), {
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
  await act(async () => {
    await store.dispatch(
      reportsApi.endpoints.createAcceleratorReportConfig.initiate({
        projectId: PROJECT_ID,
        createAcceleratorReportConfigRequestPayload: {
          config: {
            reportingStartDate: '2026-01-01',
            reportingEndDate: '2026-12-31',
            targetPlanningMethod: 'End Date',
          },
        },
      })
    );
  });

  expect(await screen.findByText('Seeds Collected')).toBeVisible();
  expect(screen.getByRole('columnheader', { name: new RegExp(strings.PUBLISH_TO_FUNDER_PORTAL) })).toBeVisible();
});

it.each([
  { phase: 'Application', hidden: true },
  { phase: 'Phase 1 - Feasibility Study', hidden: false },
] as const)(
  'sets partner-only columns for projects in $phase when non-partner reporting is enabled',
  async ({ phase, hidden }) => {
    mockGet('/build-version.txt');
    mockGet('/api/v1/users/me');
    mockGet('/api/v1/users/me/preferences', { preferences: { nonPartnerReports: true } });
    mockGet(`/api/v1/projects/${PROJECT_ID}`, { project: { id: PROJECT_ID, organizationId: 12, phase } });
    mockGet(configsPath, { configs: [] });
    mockGet(`${indicatorsPath}/common`, { indicators: [] });
    mockGet(`${indicatorsPath}/autoCalculated`, { indicators: [] });
    mockGet(`${indicatorsPath}/project`, {
      indicators: [{ ...metadata, id: 1, name: 'Forest cover', isPublishable: false, projectId: PROJECT_ID }],
    });

    renderWithProviders(settingsForProject(phase), {
      route: `/accelerator/projects/${PROJECT_ID}/reports`,
      path: '/accelerator/projects/:projectId/*',
    });

    expect(await screen.findByText('Forest cover')).toBeVisible();
    for (const label of [
      strings.CATEGORY,
      strings.INDICATOR_LEVEL,
      strings.FREQUENCY_OF_REPORTING,
      strings.PUBLISH_TO_FUNDER_PORTAL,
    ]) {
      const column = screen.queryByRole('columnheader', { name: new RegExp(label) });
      if (hidden) {
        expect(column).not.toBeInTheDocument();
      } else {
        expect(column).toBeVisible();
      }
    }
  }
);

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

describe('inactive indicators', () => {
  const renderIndicators = (common: Record<string, unknown>[], usabilityImprovements = true) => {
    mockGet('/build-version.txt');
    mockGet('/api/v1/users/me');
    mockGet('/api/v1/users/me/preferences', {
      preferences: { reportingUsabilityImprovements: usabilityImprovements },
    });
    mockGet(`/api/v1/projects/${PROJECT_ID}`, { project: { id: PROJECT_ID, organizationId: 12 } });
    mockGet(configsPath, { configs: [] });
    mockGet(`${indicatorsPath}/project`, { indicators: [] });
    mockGet(`${indicatorsPath}/autoCalculated`, { indicators: [] });
    mockGet(`${indicatorsPath}/common`, { indicators: common });

    return renderWithProviders(<ReportsSettings />, {
      route: `/accelerator/projects/${PROJECT_ID}/reports`,
      path: '/accelerator/projects/:projectId/*',
    });
  };

  // this table is where indicators are looked after, so the ones out of use are part of the picture
  it('shows them until they are hidden', async () => {
    const { user } = renderIndicators([
      { ...metadata, id: 1, name: 'Seeds Collected' },
      { ...metadata, active: false, id: 2, name: 'Retired indicator' },
    ]);

    expect(await screen.findByText('Retired indicator')).toBeVisible();

    await user.click(screen.getByRole('checkbox', { name: strings.SHOW_INACTIVE_INDICATORS }));

    await waitFor(() => expect(screen.queryByText('Retired indicator')).not.toBeInTheDocument());
    expect(screen.getByText('Seeds Collected')).toBeVisible();
  });

  it('says nothing about them when every indicator is in use', async () => {
    renderIndicators([{ ...metadata, id: 1, name: 'Seeds Collected' }]);

    expect(await screen.findByText('Seeds Collected')).toBeVisible();
    expect(screen.queryByRole('checkbox', { name: strings.SHOW_INACTIVE_INDICATORS })).not.toBeInTheDocument();
  });

  it('offers nothing to hide them until the reporting improvements are opted into', async () => {
    renderIndicators(
      [
        { ...metadata, id: 1, name: 'Seeds Collected' },
        { ...metadata, active: false, id: 2, name: 'Retired indicator' },
      ],
      false
    );

    expect(await screen.findByText('Retired indicator')).toBeVisible();
    expect(screen.queryByRole('checkbox', { name: strings.SHOW_INACTIVE_INDICATORS })).not.toBeInTheDocument();
  });
});

describe('asking for an auto-calculated indicator', () => {
  const PARTICIPANT_PROJECT_ID = 9;

  const renderForestryView = ({
    usabilityImprovements = true,
    participant = true,
    requestTypes = ['Bug Report', 'Feature Request', 'Contact Us'],
  } = {}) => {
    const path = `/api/v1/indicators/projects/${participant ? PARTICIPANT_PROJECT_ID : PROJECT_ID}`;

    mockGet('/build-version.txt');
    mockGet('/api/v1/users/me');
    mockGet('/api/v1/users/me/preferences', {
      preferences: { reportingUsabilityImprovements: usabilityImprovements },
    });
    mockGet(`/api/v1/projects/${participant ? PARTICIPANT_PROJECT_ID : PROJECT_ID}`, {
      project: { id: participant ? PARTICIPANT_PROJECT_ID : PROJECT_ID, organizationId: 12 },
    });
    mockGet(`/api/v1/accelerator/projects/${participant ? PARTICIPANT_PROJECT_ID : PROJECT_ID}/reports/configs`, {
      configs: [],
    });
    for (const kind of ['project', 'common', 'autoCalculated']) {
      mockGet(`${path}/${kind}`, { indicators: [] });
    }
    mockGet('/api/v1/support', { types: requestTypes });

    return renderWithProviders(
      participant ? <ReportsSettings participantProjectId={PARTICIPANT_PROJECT_ID} /> : <ReportsSettings />,
      {
        route: `/accelerator/projects/${participant ? PARTICIPANT_PROJECT_ID : PROJECT_ID}/reports`,
        path: '/accelerator/projects/:projectId/*',
      }
    );
  };

  const requestLink = () => screen.queryByRole('link', { name: strings.REQUEST_A_NEW_AUTO_CALCULATED_INDICATOR });

  it('offers the feature request form in a tab of its own', async () => {
    renderForestryView();

    const link = await screen.findByRole('link', { name: strings.REQUEST_A_NEW_AUTO_CALCULATED_INDICATOR });
    expect(link).toHaveAttribute('href', '/help-support/feature-request');
    expect(link).toHaveAttribute('target', '_blank');
  });

  // a deployment whose support desk has no feature request form has nowhere to send anyone
  it('says nothing about it where the form is not on offer', async () => {
    renderForestryView({ requestTypes: ['Contact Us'] });

    expect(await screen.findByText(strings.INDICATORS)).toBeVisible();
    expect(requestLink()).not.toBeInTheDocument();
  });

  it('says nothing about it until the reporting improvements are opted into', async () => {
    renderForestryView({ usabilityImprovements: false });

    expect(await screen.findByText(strings.INDICATORS)).toBeVisible();
    expect(requestLink()).not.toBeInTheDocument();
  });

  it('leaves it out of the accelerator console, which asks for indicators another way', async () => {
    renderForestryView({ participant: false });

    expect(await screen.findByRole('table')).toBeVisible();
    expect(requestLink()).not.toBeInTheDocument();
  });
});
