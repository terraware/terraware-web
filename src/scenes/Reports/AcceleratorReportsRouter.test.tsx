import React, { useCallback, useState } from 'react';

import { rs } from '@rstest/core';
import { screen, waitFor, within } from '@testing-library/react';

import { useFeatureEnabled } from 'src/features';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { ParticipantContext, useParticipantData } from 'src/providers/Participant/ParticipantContext';
import strings from 'src/strings';
import {
  buildAcceleratorReport,
  buildOrganization,
  buildReportIndicator,
  captureRequests,
  mockGet,
  renderWithProviders,
} from 'src/test-utils';
import { Project } from 'src/types/Project';
import downloadZipFile from 'src/utils/downloadZipFile';

import AcceleratorReportsRouter from '.';

rs.mock('src/features', () => ({ useFeatureEnabled: rs.fn() }));
rs.mock('src/utils/downloadZipFile', () => ({ default: rs.fn().mockResolvedValue(undefined) }));
const { track } = rs.hoisted(() => ({ track: rs.fn() }));
rs.mock('src/hooks/useTrackEvent', () => ({ useTrackEvent: () => track }));

const organization = buildOrganization({ role: 'Admin' });
const project: Project = {
  id: 7,
  organizationId: organization.id,
  name: 'Nursery',
  phase: 'Phase 3 - Implement and Monitor',
};
const reportsPath = `/api/v1/accelerator/projects/${project.id}/reports`;
const indicatorsPath = `/api/v1/indicators/projects/${project.id}`;

const renderReports = (route = '/reports') =>
  renderWithProviders(<AcceleratorReportsRouter />, {
    route,
    path: '/reports/*',
    organization: { selectedOrganization: organization },
    participant: { allAcceleratorProjects: [project], currentAcceleratorProject: project },
  });

const selectWhatToExport = async (user: ReturnType<typeof renderReports>['user']) => {
  await user.click(within(screen.getByLabelText(strings.MORE_OPTIONS)).getByRole('button'));
  await user.click(await screen.findByRole('menuitem', { name: strings.SELECT_WHAT_TO_EXPORT }));
};

beforeEach(() => {
  track.mockClear();
  mockGet('/build-version.txt');
  mockGet(reportsPath, { reports: [] });
});

it('keeps Indicators unavailable even from a direct link when the flag is off', () => {
  rs.mocked(useFeatureEnabled).mockReturnValue(false);

  renderReports('/reports/indicators');

  expect(screen.getByRole('tab', { name: strings.TARGETS })).toBeVisible();
  expect(screen.queryByRole('tab', { name: strings.INDICATORS })).not.toBeInTheDocument();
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
    location: 'forestry_view',
    partner_status: 'partner',
    project_id: project.id,
    org_id: organization.id,
    user_role: organization.role,
    user_id: 1,
  };
  expect(track).toHaveBeenCalledWith(MIXPANEL_EVENTS.REPORT_EXPORT_SELECTION_STARTED, exportEventContext);
  expect(screen.getByText(strings.ONLY_CHECKED_SECTIONS_AND_INDICATORS_ARE_INCLUDED)).toBeVisible();
  expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(4);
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

  await user.click(screen.getByRole('button', { name: strings.SELECT_ALL }));
  expect(treesPlanted).toBeChecked();
  expect(emptyComments).not.toBeChecked();
  await user.click(screen.getByRole('button', { name: strings.CLEAR_ALL }));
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

  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  expect(track).toHaveBeenCalledWith(MIXPANEL_EVENTS.REPORT_DOWNLOADED, {
    ...exportEventContext,
    export_type: 'selected',
    format: 'csv',
    indicators_selected_count: 1,
    indicators_total_count: 2,
    report_status: report.status,
    report_type: 'accelerator_report',
    sections_included: ['Progress'],
  });
  await selectWhatToExport(user);
  expect(screen.getByRole('checkbox', { name: 'Trees Planted' })).toBeChecked();
  await user.click(screen.getByRole('button', { name: strings.CANCEL }));
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  expect(screen.getByText('Forest Cover')).toBeVisible();
  rs.mocked(downloadZipFile).mockRejectedValueOnce(new Error('CSV download failed'));
  await user.click(within(screen.getByLabelText(strings.MORE_OPTIONS)).getByRole('button'));
  await user.click(await screen.findByRole('menuitem', { name: strings.EXPORT_CSV }));
  await waitFor(() => expect(store.getState().snackbar.snackbars.toast?.msg).toBe(strings.GENERIC_ERROR));
  expect(track).not.toHaveBeenCalledWith(
    MIXPANEL_EVENTS.REPORT_DOWNLOADED,
    expect.objectContaining({ export_type: 'all', format: 'csv' })
  );
  await user.click(within(screen.getByLabelText(strings.MORE_OPTIONS)).getByRole('button'));
  await user.click(await screen.findByRole('menuitem', { name: strings.EXPORT_CSV }));
  await waitFor(() =>
    expect(track).toHaveBeenCalledWith(MIXPANEL_EVENTS.REPORT_DOWNLOADED, {
      ...exportEventContext,
      export_type: 'all',
      format: 'csv',
      indicators_selected_count: 2,
      indicators_total_count: 2,
      report_status: report.status,
      report_type: 'accelerator_report',
    })
  );
});

it('opens another print dialog for a revised selection when the first preview is still open', async () => {
  rs.stubGlobal(
    'ResizeObserver',
    class {
      observe = rs.fn();
      unobserve = rs.fn();
      disconnect = rs.fn();
    }
  );
  const otherProject = { ...project, id: 8, name: 'Coastal site' };
  const projects = [project, otherProject];
  for (const item of projects) {
    const path = `/api/v1/accelerator/projects/${item.id}/reports`;
    mockGet(path, { reports: [] });
    mockGet(`${path}/years`);
    for (const kind of ['project', 'common', 'autoCalculated']) {
      mockGet(`/api/v1/indicators/projects/${item.id}/${kind}`);
      mockGet(`${path}/${kind}IndicatorTargets`);
    }
  }

  const SwitchableReports = () => {
    const participant = useParticipantData();
    const [currentAcceleratorProject, setProject] = useState(project);
    const setCurrentAcceleratorProject = useCallback(
      (id: string | number) => setProject(projects.find((item) => item.id === Number(id)) ?? project),
      []
    );
    return (
      <ParticipantContext.Provider
        value={{
          ...participant,
          allAcceleratorProjects: projects,
          currentAcceleratorProject,
          setCurrentAcceleratorProject,
        }}
      >
        <AcceleratorReportsRouter />
      </ParticipantContext.Provider>
    );
  };
  const achievement = 'Restored the upper watershed';
  const report = buildAcceleratorReport({
    projectId: project.id,
    achievements: [achievement],
    projectIndicators: [
      buildReportIndicator({ name: 'Restoration', status: 'On-Track' }),
      buildReportIndicator({ id: 2, name: 'Training', status: 'At Risk' }),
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
    const { user } = renderWithProviders(<SwitchableReports />, {
      route: `/reports/${report.id}`,
      path: '/reports/*',
      organization: { selectedOrganization: organization },
    });
    await screen.findByText(achievement);
    await selectWhatToExport(user);

    await user.click(screen.getByRole('button', { name: strings.PRINT_REPORT }));
    await waitFor(() => expect(first.print).toHaveBeenCalled());
    expect(first.document.body.textContent).toContain(achievement);
    expect(first.document.body.textContent).toContain('1 At Risk');

    await selectWhatToExport(user);
    await user.click(screen.getByRole('checkbox', { name: strings.ACHIEVEMENTS }));
    await user.click(screen.getByRole('checkbox', { name: 'Training' }));
    await user.click(screen.getByRole('button', { name: strings.PRINT_REPORT }));
    await waitFor(() => expect(revised.print).toHaveBeenCalled());
    expect(revised.document.body.textContent).not.toContain(achievement);
    expect(revised.document.body.textContent).toContain('0 At Risk');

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

it('shows read-only report settings and only creates project indicators', async () => {
  const requests = captureRequests('post', `${indicatorsPath}/project`, { indicatorId: 3 });
  const { user } = renderReports();
  await user.click(screen.getByRole('tab', { name: strings.INDICATORS }));

  expect(await screen.findByText(indicators.project.name)).toBeVisible();
  expect(screen.getByRole('heading', { name: strings.SETTINGS })).toBeVisible();
  expect(await screen.findByRole('link', { name: 'https://example.org/logframe' })).toBeVisible();
  expect(screen.getByRole('heading', { name: strings.INDICATORS })).toBeVisible();
  expect(screen.getByText(strings.PUBLISH_TO_FUNDER_PORTAL)).toBeVisible();
  expect(screen.queryByText(strings.TF_OWNER_REVIEWER)).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: strings.EDIT_SETTINGS })).not.toBeInTheDocument();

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
});

it.each([
  ['project', '1'],
  ['common', '2'],
  ['autoCalculated', 'Trees%20Planted'],
] as const)('edits %s indicators for the selected project without exposing staff controls', async (kind, id) => {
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
  if (kind === 'project') {
    expect(indicator.name).toBe(indicators.project.name);
  }
});
