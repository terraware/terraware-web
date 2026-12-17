import React from 'react';
import { Route, Routes, useLocation } from 'react-router';

import { rs } from '@rstest/core';
import { act, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';

import { APP_PATHS } from 'src/constants';
import { useFeatureEnabled } from 'src/features';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { api as organizationFeaturesApi } from 'src/queries/generated/organizationFeatures';
import { api as projectsApi } from 'src/queries/generated/projects';
import NavBar from 'src/scenes/OrgRouter/NavBar';
import strings from 'src/strings';
import {
  buildAcceleratorReport,
  buildOrganization,
  buildReportIndicator,
  buildUser,
  captureRequests,
  mockGet,
  mockPost,
  renderWithProviders,
} from 'src/test-utils';
import { server } from 'src/test-utils/msw/server';
import { Project } from 'src/types/Project';
import downloadZipFile from 'src/utils/downloadZipFile';

import AcceleratorReportsRouter from '.';

rs.mock('src/features', () => ({ useFeatureEnabled: rs.fn() }));
const mixpanel = { track: rs.fn() };
rs.mock('react-mixpanel-browser', () => ({ useMixpanel: () => mixpanel }));
rs.mock('src/utils/downloadZipFile', () => ({ default: rs.fn().mockResolvedValue(undefined) }));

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

const Location = () => <output aria-label='Location'>{useLocation().pathname}</output>;

const renderReports = (route = '/reports', projects = [project], selectedOrganization = organization) => {
  mockGet('/api/v1/projects', { projects });
  return renderWithProviders(
    <>
      <Routes>
        <Route path='/reports/*' element={<AcceleratorReportsRouter />} />
        <Route path='/home' element={null} />
        <Route path='/projects/new' element={null} />
      </Routes>
      <Location />
    </>,
    {
      route,
      dataRouter: true,
      organization: { selectedOrganization },
      currentUser: { user: currentUser },
      participant: { allAcceleratorProjects: [project], currentAcceleratorProject: project },
    }
  );
};

const selectWhatToExport = async (user: ReturnType<typeof renderReports>['user']) => {
  await user.click(within(await screen.findByLabelText(strings.MORE_OPTIONS)).getByRole('button'));
  await user.click(await screen.findByRole('menuitem', { name: strings.SELECT_WHAT_TO_EXPORT }));
};

beforeEach(() => {
  mixpanel.track.mockClear();
  mockGet('/build-version.txt');
  mockGet(reportsPath, { reports: [] });
});

it('redirects non-partner organizations from a direct Reports link when the flag is off', async () => {
  rs.mocked(useFeatureEnabled).mockReturnValue(false);
  renderReports('/reports/indicators', [{ ...project, phase: 'Pre-Screen' }]);
  await waitFor(() => expect(screen.getByRole('status', { name: 'Location' })).toHaveTextContent('/home'));
  expect(screen.queryByRole('tab', { name: strings.INDICATORS })).not.toBeInTheDocument();
});

it('keeps Indicators unavailable even from a direct link when the flag is off', async () => {
  rs.mocked(useFeatureEnabled).mockReturnValue(false);

  renderReports('/reports/indicators');

  expect(await screen.findByRole('tab', { name: strings.TARGETS })).toBeVisible();
  expect(screen.queryByRole('tab', { name: strings.INDICATORS })).not.toBeInTheDocument();
  expect(mixpanel.track).not.toHaveBeenCalledWith(MIXPANEL_EVENTS.INDICATORS_TAB_VIEWED, expect.anything());
});

it('offers to create a project when opening Reports in an empty organization with the flag on', async () => {
  rs.mocked(useFeatureEnabled).mockReturnValue(true);
  const { user } = renderReports('/reports', []);

  expect(await screen.findByRole('heading', { name: strings.CREATE_A_PROJECT_TO_START_REPORTING })).toBeVisible();
  await user.click(screen.getByRole('button', { name: strings.ADD_PROJECT }));
  await waitFor(() =>
    expect(screen.getByRole('status', { name: 'Location' }).textContent).toBe(APP_PATHS.PROJECTS_NEW)
  );
});

const applicationProject: Project = { ...project, id: 8, phase: 'Application' };

const renderReportsNav = (projects: Project[], legacyReportsEnabled: boolean) => {
  mockGet('/api/v1/projects', { projects });
  mockGet(`/api/v1/organizations/${organization.id}/features`, { reports: { enabled: legacyReportsEnabled } });
  mockGet('/api/v1/planting-seasons', { seasons: [] });
  mockPost('/api/v1/search/count', { count: 0 });

  return renderWithProviders(
    <>
      <NavBar setShowNavBar={rs.fn()} />
      <Location />
    </>,
    { route: '/home', organization: { selectedOrganization: organization } }
  );
};

it.each([
  { orgType: 'partner-only', projects: [project] },
  { orgType: 'mixed', projects: [project, applicationProject] },
  { orgType: 'non-partner-only', projects: [applicationProject] },
  { orgType: 'project-free', projects: [] },
])('lets an admin in a $orgType organization open Reports before any reports exist', async ({ projects }) => {
  rs.mocked(useFeatureEnabled).mockImplementation((feature) => feature === 'Non-Partner Reports');
  const { store, user } = renderReportsNav(projects, false);
  await waitFor(() =>
    expect(projectsApi.endpoints.listProjects.select(organization.id)(store.getState()).isSuccess).toBe(true)
  );
  await user.click(await screen.findByRole('button', { name: strings.REPORTS }));
  await waitFor(() => expect(screen.getByRole('status', { name: 'Location' })).toHaveTextContent(/^\/reports$/));
});

it('lets a partner organization with reporting data open Reports when the flag is off', async () => {
  rs.mocked(useFeatureEnabled).mockReturnValue(false);
  const { user } = renderReportsNav([project], true);
  await user.click(await screen.findByRole('button', { name: strings.REPORTS }));
  await waitFor(() => expect(screen.getByRole('status', { name: 'Location' })).toHaveTextContent(/^\/reports$/));
});

it.each([
  { orgType: 'partner without reporting data', projects: [project], legacyReportsEnabled: false },
  { orgType: 'non-partner with reporting data', projects: [applicationProject], legacyReportsEnabled: true },
  { orgType: 'project-free', projects: [], legacyReportsEnabled: true },
])('hides Reports for a $orgType organization when the flag is off', async ({ projects, legacyReportsEnabled }) => {
  rs.mocked(useFeatureEnabled).mockReturnValue(false);
  const { store } = renderReportsNav(projects, legacyReportsEnabled);
  await waitFor(() => {
    const state = store.getState();
    expect(projectsApi.endpoints.listProjects.select(organization.id)(state).isSuccess).toBe(true);
    expect(organizationFeaturesApi.endpoints.listOrganizationFeatures.select(organization.id)(state).isSuccess).toBe(
      true
    );
    expect(screen.queryByRole('button', { name: strings.REPORTS })).not.toBeInTheDocument();
  });
});

it('lets a forester choose sections and indicators before exporting and cancel back to the report', async () => {
  const report = buildAcceleratorReport({
    projectId: project.id,
    projectIndicators: [
      buildReportIndicator({ name: 'Forest Cover' }),
      buildReportIndicator({ id: 2, name: 'Trees Planted' }),
    ],
  });
  mockGet(reportsPath, { reports: [report] });
  mockGet(`/api/v1/accelerator/reports/${report.id}`, { report });

  const { user, store } = renderReports(`/reports/${report.id}`);
  await screen.findByText('Forest Cover');
  await selectWhatToExport(user);

  const exportEventContext = {
    ...analytics,
    partner_status: 'partner',
  };
  expect(mixpanel.track).toHaveBeenCalledWith(
    MIXPANEL_EVENTS.REPORT_EXPORT_SELECTION_STARTED,
    expect.objectContaining(exportEventContext)
  );
  expect(screen.getByText(strings.ONLY_CHECKED_SECTIONS_AND_INDICATORS_ARE_INCLUDED)).toBeVisible();
  expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(5);
  const status = screen.getByRole('checkbox', { name: strings.STATUS, checked: true });
  const emptyComments = screen.getByRole('checkbox', { name: strings.ADDITIONAL_COMMENTS });
  expect(emptyComments).toBeDisabled();
  expect(emptyComments).not.toBeChecked();
  const progress = screen.getByRole('checkbox', { name: strings.PROGRESS });
  const health = screen.getByRole('checkbox', { name: strings.PROJECT_HEALTH });
  const forestCover = screen.getByRole('checkbox', { name: 'Forest Cover' });
  const treesPlanted = screen.getByRole('checkbox', { name: 'Trees Planted' });
  await user.click(progress);
  expect(forestCover).not.toBeChecked();
  expect(treesPlanted).not.toBeChecked();
  expect(health).toBeDisabled();
  expect(health).not.toBeChecked();

  await user.click(status);
  await user.click(screen.getByRole('button', { name: strings.SELECT_ALL }));
  expect(status).toBeChecked();
  expect(treesPlanted).toBeChecked();
  expect(emptyComments).not.toBeChecked();
  await user.click(screen.getByRole('button', { name: strings.CLEAR_ALL }));
  expect(status).not.toBeChecked();
  expect(screen.queryAllByRole('checkbox', { checked: true })).toHaveLength(0);
  expect(screen.getByRole('button', { name: strings.EXPORT_CSV })).toBeDisabled();
  expect(screen.getByRole('button', { name: strings.PRINT_REPORT })).toBeDisabled();
  await user.click(forestCover);
  expect(treesPlanted).not.toBeChecked();
  expect(health).toBeEnabled();
  await user.click(screen.getByRole('button', { name: strings.EXPORT_CSV }));
  await waitFor(() =>
    expect(downloadZipFile).toHaveBeenCalledWith(
      expect.objectContaining({
        files: [
          expect.objectContaining({ fileName: `${strings.REPORT}.csv` }),
          expect.objectContaining({ fileName: `${strings.INDICATORS}.csv` }),
        ],
      })
    )
  );

  expect(forestCover).toBeChecked();
  expect(treesPlanted).not.toBeChecked();
  expect(mixpanel.track).toHaveBeenCalledWith(
    MIXPANEL_EVENTS.REPORT_DOWNLOADED,
    expect.objectContaining({
      ...exportEventContext,
      export_type: 'selected',
      format: 'csv',
      indicators_selected_count: 1,
      indicators_total_count: 2,
      report_status: report.status,
      report_type: 'accelerator_report',
      sections_included: ['Progress'],
    })
  );
  await user.click(screen.getByRole('button', { name: strings.CANCEL }));
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  expect(screen.getByText('Forest Cover')).toBeVisible();
  await selectWhatToExport(user);
  expect(screen.getByRole('checkbox', { name: strings.STATUS })).toBeChecked();
  await user.click(screen.getByRole('button', { name: strings.CANCEL }));
  rs.mocked(downloadZipFile).mockRejectedValueOnce(new Error('CSV download failed'));
  await user.click(within(screen.getByLabelText(strings.MORE_OPTIONS)).getByRole('button'));
  await user.click(await screen.findByRole('menuitem', { name: strings.EXPORT_CSV }));
  await waitFor(() => expect(store.getState().snackbar.snackbars.toast?.msg).toBe(strings.GENERIC_ERROR));
  expect(mixpanel.track).not.toHaveBeenCalledWith(
    MIXPANEL_EVENTS.REPORT_DOWNLOADED,
    expect.objectContaining({ export_type: 'all', format: 'csv' })
  );
  await user.click(within(screen.getByLabelText(strings.MORE_OPTIONS)).getByRole('button'));
  await user.click(await screen.findByRole('menuitem', { name: strings.EXPORT_CSV }));
  await waitFor(() =>
    expect(mixpanel.track).toHaveBeenCalledWith(
      MIXPANEL_EVENTS.REPORT_DOWNLOADED,
      expect.objectContaining({
        ...exportEventContext,
        export_type: 'all',
        format: 'csv',
        indicators_selected_count: 2,
        indicators_total_count: 2,
        report_status: report.status,
        report_type: 'accelerator_report',
      })
    )
  );
});

class TestResizeObserver {
  observe = rs.fn();
  unobserve = rs.fn();
  disconnect = rs.fn();
}

it.each([
  ['Year by Year', true, false, false],
  ['End Date', true, true, true],
  ['Year by Year', false, true, false],
] as const)('prints a revised selection for %s (flag %s)', async (method, enabled, showLifetime, nonPartner) => {
  using resizeObserver = rs.stubGlobal('ResizeObserver', TestResizeObserver);
  void resizeObserver;
  rs.mocked(useFeatureEnabled).mockImplementation(
    (feature) =>
      (enabled && feature === 'Year-by-Year Report Target Settings') ||
      (nonPartner && feature === 'Non-Partner Reports')
  );
  const otherProject = { ...project, id: 8, name: 'Coastal site' };
  const projects = [nonPartner ? { ...project, phase: 'Application' as const } : project, otherProject];
  for (const item of projects) {
    const path = `/api/v1/accelerator/projects/${item.id}/reports`;
    mockGet(path, { reports: [] });
    mockGet(`${path}/configs`, { configs: [{ targetPlanningMethod: method }] });
    mockGet(`${path}/years`);
    for (const kind of ['project', 'common', 'autoCalculated']) {
      mockGet(`/api/v1/indicators/projects/${item.id}/${kind}`);
      mockGet(`${path}/${kind}IndicatorTargets`);
    }
  }

  const achievement = 'Restored the upper watershed';
  const report = buildAcceleratorReport({
    projectId: project.id,
    status: 'Approved',
    achievements: [achievement],
    projectIndicators: [
      buildReportIndicator({
        classId: 'Lifetime Cumulative',
        endOfProjectTarget: 200,
        name: 'Restoration',
        progressNotes: 'Terraformation assessment',
        projectsComments: 'Project repair update',
        status: 'On-Track',
      }),
      buildReportIndicator({ id: 2, name: 'Training', projectsComments: 'Project training update', status: 'At Risk' }),
    ],
  });
  mockGet(reportsPath, { reports: [report] });
  mockGet(`/api/v1/accelerator/reports/${report.id}`, { report });

  const createPreview = () => {
    const events = new EventTarget();
    const preview = document.implementation.createHTMLDocument();
    Object.defineProperty(preview, 'fonts', { value: { ready: Promise.resolve() } });
    return {
      addEventListener: events.addEventListener.bind(events),
      close: () => events.dispatchEvent(new Event('beforeunload')),
      document: preview,
      print: rs.fn(),
      requestAnimationFrame: window.requestAnimationFrame.bind(window),
    };
  };
  const first = createPreview();
  const revised = createPreview();
  const open = rs
    .spyOn(window, 'open')
    .mockReturnValueOnce(first as unknown as Window)
    .mockReturnValueOnce(revised as unknown as Window);

  try {
    const { user } = renderReports(`/reports/${report.id}`, projects);
    await screen.findByText(achievement);
    await selectWhatToExport(user);

    await user.click(screen.getByRole('button', { name: strings.PRINT_REPORT }));
    await waitFor(() => expect(first.print).toHaveBeenCalled());
    expect(first.document.body.textContent).toContain(achievement);
    expect(first.document.body.textContent).toContain(strings.APPROVED);
    expect(first.document.body.textContent).toContain('1 At Risk');
    expect(first.document.body.textContent).toContain('Restoration');
    expect(first.document.body.textContent).toContain(strings.PROJECTS_COMMENTS);
    expect(first.document.body.textContent).toContain('Project repair update');
    expect(first.document.body.textContent).toContain('Project training update');
    expect(first.document.body.textContent).not.toContain('Terraformation assessment');
    if (showLifetime) {
      expect(within(first.document.body).getByText(strings.LIFETIME)).toBeTruthy();
      expect(screen.getByText(strings.LIFETIME)).toBeVisible();
    } else {
      expect(within(first.document.body).queryByText(strings.LIFETIME)).toBeNull();
      expect(screen.queryByText(strings.LIFETIME)).not.toBeInTheDocument();
    }

    await user.click(screen.getByRole('checkbox', { name: strings.ACHIEVEMENTS }));
    await user.click(screen.getByRole('checkbox', { name: strings.STATUS }));
    await user.click(screen.getByRole('checkbox', { name: 'Training' }));
    await user.click(screen.getByRole('button', { name: strings.EXPORT_CSV }));
    expect(screen.getByRole('checkbox', { name: 'Training' })).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: strings.PRINT_REPORT }));
    await waitFor(() => expect(revised.print).toHaveBeenCalled());
    expect(revised.document.body.textContent).not.toContain(achievement);
    expect(revised.document.body.textContent).not.toContain(strings.APPROVED);
    expect(revised.document.body.textContent).toContain('0 At Risk');
    expect(revised.document.body.textContent).toContain('Project repair update');
    expect(revised.document.body.textContent).not.toContain('Project training update');

    await user.click(screen.getByRole('tab', { name: strings.TARGETS }));
    await user.click(screen.getByDisplayValue(project.name));
    await user.click(await screen.findByText(otherProject.name));
    expect(revised.document.title).toContain(project.name);
  } finally {
    open.mockRestore();
  }
});

it('does not export Health or Progress when the report has no indicators to choose', async () => {
  const report = buildAcceleratorReport({ projectId: project.id, achievements: ['Planted the upper watershed'] });
  mockGet(reportsPath, { reports: [report] });
  mockGet(`/api/v1/accelerator/reports/${report.id}`, { report });

  const { user } = renderReports(`/reports/${report.id}`);
  await selectWhatToExport(user);
  expect(screen.queryByRole('checkbox', { name: strings.PROGRESS })).not.toBeInTheDocument();
  expect(screen.queryByRole('checkbox', { name: strings.PROJECT_HEALTH })).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: strings.EXPORT_CSV }));
  await waitFor(() =>
    expect(downloadZipFile).toHaveBeenLastCalledWith(
      expect.objectContaining({
        files: [
          expect.objectContaining({ fileName: `${strings.REPORT}.csv` }),
          expect.objectContaining({ fileName: `${strings.ACHIEVEMENTS}.csv` }),
        ],
      })
    )
  );
  const files = rs.mocked(downloadZipFile).mock.calls.at(-1)![0].files;
  const reportCsv = files.find(({ fileName }) => fileName === `${strings.REPORT}.csv`)?.content as Blob;
  const csv = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsText(reportCsv);
  });
  expect(csv).not.toContain(strings.PROJECT_HEALTH);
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
      {
        reportingStartDate: '2026-01-01',
        reportingEndDate: '2027-01-01',
        logframeUrl: 'https://example.org/logframe',
        targetPlanningMethod: 'End Date',
      },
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
  await user.click(await screen.findByRole('tab', { name: strings.INDICATORS }));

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
    targetPlanningMethod: 'End Date',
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
  expect(mixpanel.track).not.toHaveBeenCalledWith(MIXPANEL_EVENTS.TARGET_PLANNING_METHOD_CHANGED, expect.anything());
});

it('creates report settings when the project has no configuration', async () => {
  mockGet(`${reportsPath}/configs`, { configs: [] });
  const requests = captureRequests('put', `${reportsPath}/configs`);
  const { user } = renderReports('/reports/indicators');
  expect(await screen.findByText(strings.THIS_PROJECT_HAS_NO_REPORTS)).toBeVisible();
  expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: strings.REPORTS_SETUP_CTA }));
  const dialog = within(screen.getByRole('dialog', { name: strings.EDIT_SETTINGS }));
  const config = { reportingStartDate: '2026-04-01', reportingEndDate: '2026-06-30', targetPlanningMethod: 'End Date' };
  for (const [label, date] of [
    [strings.START_DATE_REQUIRED, config.reportingStartDate],
    [strings.END_DATE_REQUIRED, config.reportingEndDate],
  ]) {
    await user.click(dialog.getByRole('textbox', { name: label }));
    await user.paste(date);
  }
  mockGet(`${reportsPath}/configs`, { configs: [config] });
  await user.click(dialog.getByRole('button', { name: strings.SAVE }));
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(await requests[0].json()).toEqual({ config });
  await waitFor(() =>
    expect(mixpanel.track).toHaveBeenCalledWith(
      MIXPANEL_EVENTS.TARGET_PLANNING_METHOD_CHANGED,
      expect.objectContaining({
        ...analytics,
        new_method: 'plan_to_end_date',
        previous_method: 'none',
        has_end_date: true,
        partner_status: 'partner',
      })
    )
  );
  expect(await screen.findByRole('tab', { name: strings.INDICATORS })).toBeVisible();
});

it('shows an unconfigured project without a setup action to a Terraformation Contact', async () => {
  mockGet(`${reportsPath}/configs`, { configs: [] });
  renderReports('/reports', [project], { ...organization, role: 'Terraformation Contact' });

  expect(await screen.findByText(strings.THIS_PROJECT_HAS_NO_REPORTS)).toBeVisible();
  expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: strings.REPORTS_SETUP_CTA })).not.toBeInTheDocument();
});

it('waits for report settings before restoring the scroll position on return from editing', async () => {
  using resizeObserver = rs.stubGlobal('ResizeObserver', TestResizeObserver);
  void resizeObserver;
  const report = buildAcceleratorReport({ projectId: project.id, highlights: 'Restored nursery beds' });
  const configRequested = Promise.withResolvers<void>();
  const releaseConfig = Promise.withResolvers<void>();
  mockGet(reportsPath, { reports: [report] });
  mockGet(`/api/v1/accelerator/reports/${report.id}`, { report });
  server.use(
    http.get(`${reportsPath}/configs`, async () => {
      configRequested.resolve();
      await releaseConfig.promise;
      return HttpResponse.json({ configs: [{ reportingStartDate: '2026-01-01', targetPlanningMethod: 'End Date' }] });
    })
  );

  const storageKey = `scrollRestoration:${report.id}`;
  sessionStorage.setItem(storageKey, JSON.stringify({ offset: 240 }));
  const scrollTo = rs.spyOn(window, 'scrollTo').mockReturnValue(undefined);
  try {
    renderReports(`/reports/${report.id}`);
    await act(async () => {
      await configRequested.promise;
      await new Promise(requestAnimationFrame);
    });
    expect(scrollTo).not.toHaveBeenCalled();

    releaseConfig.resolve();
    expect(await screen.findByText('Restored nursery beds')).toBeVisible();
    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith(0, 240));
  } finally {
    releaseConfig.resolve();
    scrollTo.mockRestore();
    sessionStorage.removeItem(storageKey);
  }
});

it('tracks one report view when opening Reports automatically selects the latest report', async () => {
  using resizeObserver = rs.stubGlobal('ResizeObserver', TestResizeObserver);
  void resizeObserver;
  const report = buildAcceleratorReport({ projectId: project.id, highlights: 'Restored nursery beds' });
  const detailRequested = Promise.withResolvers<void>();
  const releaseDetail = Promise.withResolvers<void>();
  mockGet(reportsPath, { reports: [report] });
  server.use(
    http.get(`/api/v1/accelerator/reports/${report.id}`, async () => {
      detailRequested.resolve();
      await releaseDetail.promise;
      return HttpResponse.json({ report });
    })
  );

  try {
    renderReports();
    await act(async () => {
      await detailRequested.promise;
    });
    expect(screen.getByRole('tab', { name: strings.REPORTS })).toBeVisible();
    releaseDetail.resolve();
    expect(await screen.findByText('Restored nursery beds')).toBeVisible();
    await waitFor(() =>
      expect(screen.getByRole('status', { name: 'Location' }).textContent).toBe(`/reports/${report.id}`)
    );
    expect(mixpanel.track).toHaveBeenCalledWith(
      MIXPANEL_EVENTS.REPORT_VIEWED,
      expect.objectContaining({ viewer_persona: 'forester' })
    );
    expect(mixpanel.track.mock.calls.filter(([event]) => event === MIXPANEL_EVENTS.REPORT_VIEWED)).toHaveLength(1);
  } finally {
    releaseDetail.resolve();
  }
});

it('shows date-only settings for an Application project and preserves its saved URL', async () => {
  const requests = captureRequests('post', `${reportsPath}/configs`);
  const { user } = renderReports('/reports/indicators', [{ ...project, phase: 'Application' }]);
  await user.click(await screen.findByRole('button', { name: strings.EDIT_SETTINGS }));
  const dialog = within(screen.getByRole('dialog'));
  expect(screen.queryByText(strings.LOG_FRAME_AND_ME_PLAN_URL)).not.toBeInTheDocument();
  const endDate = dialog.getByRole('textbox', { name: strings.END_DATE_REQUIRED });
  await user.click(endDate);
  await user.keyboard('{Control>}a{/Control}');
  await user.paste('2027-02-01');
  await user.click(dialog.getByRole('button', { name: strings.SAVE }));
  expect(dialog.getByText(strings.CHANGE_NON_PARTNER_REPORT_DATES_WARNING)).toBeVisible();
  await user.click(dialog.getByRole('button', { name: strings.CONTINUE }));
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(await requests[0].json()).toEqual({
    config: {
      reportingStartDate: '2026-01-01',
      reportingEndDate: '2027-02-01',
      logframeUrl: 'https://example.org/logframe',
      targetPlanningMethod: 'End Date',
    },
  });
  await waitFor(() =>
    expect(mixpanel.track).toHaveBeenCalledWith(
      MIXPANEL_EVENTS.REPORT_SETTINGS_UPDATED,
      expect.objectContaining({ ...analytics, changed_fields: ['end_date'] })
    )
  );
});

it('completes and reopens a non-partner report without locking its editor', async () => {
  using resizeObserver = rs.stubGlobal('ResizeObserver', TestResizeObserver);
  void resizeObserver;
  rs.mocked(useFeatureEnabled).mockImplementation(
    (feature) => feature === 'Non-Partner Reports' || feature === 'Year-by-Year Report Target Settings'
  );
  mockGet(`${reportsPath}/configs`, { configs: [{ targetPlanningMethod: 'Year by Year' }] });
  let report = buildAcceleratorReport({
    projectId: project.id,
    highlights: 'This quarter',
    status: 'Needs Update',
    projectIndicators: [
      buildReportIndicator({ classId: 'Lifetime Cumulative', endOfProjectTarget: 200, name: 'Restoration' }),
    ],
  });
  const reportPath = `/api/v1/accelerator/reports/${report.id}`;
  const route = `/reports/${report.id}`;
  server.use(
    http.get(reportsPath, () => HttpResponse.json({ reports: [report] })),
    http.get(reportPath, () => HttpResponse.json({ report })),
    http.post(`${reportPath}/markComplete`, () => {
      report = { ...report, status: 'Submitted' };
      return HttpResponse.json({ status: 'ok' });
    }),
    http.post(`${reportPath}/markIncomplete`, () => {
      report = { ...report, status: 'Not Submitted' };
      return HttpResponse.json({ status: 'ok' });
    })
  );
  const { user } = renderReports(route, [
    { ...project, id: project.id + 1 },
    { ...project, phase: 'Application' },
  ]);

  expect(await screen.findByText(strings.NOT_COMPLETE)).toBeVisible();
  expect(screen.queryByRole('button', { name: strings.SUBMIT_FOR_APPROVAL })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: strings.MARK_COMPLETE }));
  expect(await screen.findByText(strings.COMPLETE)).toBeVisible();
  expect(screen.queryByRole('button', { name: strings.MARK_COMPLETE })).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: strings.EDIT }));
  expect(await screen.findByDisplayValue('This quarter')).toBeVisible();
  expect(await screen.findByText('Restoration')).toBeVisible();
  expect(screen.queryByText(strings.LIFETIME)).not.toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole('status', { name: 'Location' }).textContent).toBe(`${route}/edit`));
  await user.click(screen.getByRole('button', { name: strings.CANCEL }));

  await screen.findByText(strings.COMPLETE);
  await user.click(within(screen.getByLabelText(strings.MORE_OPTIONS)).getByRole('button'));
  await user.click(screen.getByText(strings.MARK_NOT_COMPLETE));
  expect(await screen.findByText(strings.NOT_COMPLETE)).toBeVisible();
  expect(screen.getByRole('button', { name: strings.MARK_COMPLETE })).toBeEnabled();
});

it.each([
  { projectType: 'non-partner', nonPartner: true },
  { projectType: 'partner', nonPartner: false },
])('gates indicator overrides for a $projectType project', async ({ nonPartner }) => {
  using resizeObserver = rs.stubGlobal('ResizeObserver', TestResizeObserver);
  void resizeObserver;
  rs.mocked(useFeatureEnabled).mockImplementation((feature) => feature === 'Non-Partner Reports');
  const report = buildAcceleratorReport({
    projectId: project.id,
    autoCalculatedIndicators: [
      {
        category: 'Biodiversity',
        classId: 'Not Cumulative',
        indicator: 'Seeds Collected',
        isPublishable: true,
        level: 'Output',
        precision: 0,
        systemValue: 40,
        unit: 'Seeds',
      },
    ],
  });
  const reportPath = `/api/v1/accelerator/reports/${report.id}`;
  mockGet(reportsPath, { reports: [report] });
  mockGet(reportPath, { report });
  const requests = captureRequests('post', reportPath);
  const { user } = renderReports(`/reports/${report.id}/edit`, [
    nonPartner ? { ...project, phase: 'Application' } : project,
  ]);

  await user.click(await screen.findByRole('button', { name: 'Seeds Collected' }));
  const value = screen.getByRole('spinbutton');
  expect(value).toBeDisabled();
  if (!nonPartner) {
    expect(screen.queryByLabelText(strings.OVERWRITE_TERRAWARE_TRACKING_DATA)).not.toBeInTheDocument();
    return;
  }

  await user.click(within(screen.getByLabelText(strings.OVERWRITE_TERRAWARE_TRACKING_DATA)).getByRole('button'));
  expect(value).toBeEnabled();
  expect(screen.queryByText(strings.NOTES_TO_FUNDER)).not.toBeInTheDocument();
  await user.clear(value);
  await user.type(value, '25');
  await user.click(screen.getByRole('button', { name: strings.SAVE }));
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(await requests[0].json()).toEqual(
    expect.objectContaining({
      autoCalculatedIndicators: [{ indicator: 'Seeds Collected', overrideValue: 25 }],
    })
  );
});

it('lets a mixed organization switch from a partner project to a non-partner project', async () => {
  const otherProject = { ...project, id: 8, name: 'Woodland', phase: undefined };
  mockGet('/api/v1/accelerator/projects/8/reports/configs', { configs: [] });
  for (const kind of Object.keys(indicators)) {
    mockGet(`/api/v1/indicators/projects/8/${kind}`, { indicators: [] });
  }

  const { user } = renderReports('/reports/indicators', [project, otherProject]);
  expect(await screen.findByRole('link', { name: 'https://example.org/logframe' })).toBeVisible();
  await user.click(screen.getByDisplayValue(project.name));
  await user.click(await screen.findByText(otherProject.name));
  expect(await screen.findByRole('button', { name: strings.REPORTS_SETUP_CTA })).toBeVisible();
  expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  expect(screen.queryByText(strings.LOG_FRAME_AND_ME_PLAN_URL)).not.toBeInTheDocument();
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
    const newName = 'Viable seedlings distributed';
    if (kind === 'project') {
      const nameInput = dialog.getByDisplayValue(indicators[kind].name);
      expect(nameInput).toBeVisible();
      await user.clear(nameInput);
      await user.type(nameInput, newName);
    } else {
      expect(dialog.queryByDisplayValue(indicators[kind].name)).not.toBeInTheDocument();
    }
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
        expect.objectContaining({
          ...analytics,
          indicator_type: indicatorType,
          changed_fields: kind === 'project' ? ['name', 'active', 'ref_id'] : ['active', 'ref_id'],
        })
      )
    );
    if (kind === 'project') {
      expect(indicator.name).toBe(newName);
    }
  }
);
