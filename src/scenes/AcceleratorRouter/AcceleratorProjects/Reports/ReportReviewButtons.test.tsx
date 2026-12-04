import React from 'react';

import { act, screen, waitFor, within } from '@testing-library/react';

import useOneAcceleratorReport from 'src/hooks/useOneAcceleratorReport';
import { api as acceleratorProjectsApi } from 'src/queries/generated/acceleratorProjects';
import { useGetProjectQuery } from 'src/queries/generated/projects';
import strings from 'src/strings';
import {
  buildAcceleratorAdmin,
  buildAcceleratorReport,
  buildUser,
  captureRequests,
  dialogTitled,
  mockError,
  mockGet,
  mockPut,
  renderWithProviders,
} from 'src/test-utils';

import ReportReviewButtons from './ReportReviewButtons';

const REPORT_ID = 3;
const REPORT_URL = `/api/v1/accelerator/reports/${REPORT_ID}`;
const PROJECT_ID = 1;
const PROJECT_URL = `/api/v1/projects/${PROJECT_ID}`;
const project = { id: PROJECT_ID, name: 'Project', organizationId: 1 };

const LoadedStatus = () => (
  <output aria-label='Loaded status'>{useOneAcceleratorReport(REPORT_ID).report?.status}</output>
);

const LoadedPhase = () => (
  <output aria-label='Loaded phase'>{useGetProjectQuery(PROJECT_ID).data?.project.phase}</output>
);

const renderButtons = (user = buildAcceleratorAdmin()) =>
  renderWithProviders(
    <>
      <LoadedStatus />
      <ReportReviewButtons reportId={REPORT_ID} />
    </>,
    { currentUser: { user } }
  );

const approveButton = () => screen.getByRole('button', { name: strings.APPROVE });
const requestUpdateButton = () => screen.getByRole('button', { name: strings.REQUEST_UPDATE_ACTION });

describe('ReportReviewButtons', () => {
  beforeEach(() => {
    mockGet(PROJECT_URL, { project: { ...project, phase: 'Phase 3 - Implement and Monitor' } });
    mockGet(REPORT_URL, {
      report: buildAcceleratorReport({ highlights: 'Great quarter', id: REPORT_ID, status: 'Submitted' }),
    });
  });

  it('approves the report after the user confirms', async () => {
    const requests = captureRequests('post', `${REPORT_URL}/review`);
    const { user } = renderButtons();

    await waitFor(() => expect(approveButton()).toBeEnabled());
    await user.click(approveButton());
    const dialog = dialogTitled(strings.YOU_ARE_ABOUT_TO_APPROVE_THIS_REPORT);
    await user.click(within(dialog).getByRole('button', { name: strings.APPROVE }));

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(await requests[0].json()).toMatchObject({ review: { highlights: 'Great quarter', status: 'Approved' } });
    await waitFor(() =>
      expect(screen.queryByText(strings.YOU_ARE_ABOUT_TO_APPROVE_THIS_REPORT)).not.toBeInTheDocument()
    );
  });

  it('requires feedback before requesting an update', async () => {
    const requests = captureRequests('post', `${REPORT_URL}/review`);
    const { user } = renderButtons();

    await waitFor(() => expect(requestUpdateButton()).toBeEnabled());
    await user.click(requestUpdateButton());
    const dialog = dialogTitled(strings.REQUEST_UPDATE_REASON);
    await user.click(within(dialog).getByRole('button', { name: strings.REQUEST_UPDATE }));

    expect(within(dialog).getByText(strings.REQUIRED_FIELD)).toBeVisible();
    expect(requests).toHaveLength(0);

    await user.type(within(dialog).getByRole('textbox'), 'Please add photos');
    await user.click(within(dialog).getByRole('button', { name: strings.REQUEST_UPDATE }));

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(await requests[0].json()).toMatchObject({
      review: { feedback: 'Please add photos', status: 'Needs Update' },
    });
    await waitFor(() => expect(screen.queryByText(strings.REQUEST_UPDATE_REASON)).not.toBeInTheDocument());
  });

  it('is hidden from users who cannot update submission status', () => {
    renderButtons(buildUser());

    expect(screen.queryByRole('button', { name: strings.APPROVE })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: strings.REQUEST_UPDATE_ACTION })).not.toBeInTheDocument();
  });

  it('hides review actions until the project is promoted out of Application', async () => {
    mockGet(PROJECT_URL, { project: { ...project, phase: 'Application' } });
    const { store } = renderWithProviders(
      <>
        <LoadedStatus />
        <LoadedPhase />
        <ReportReviewButtons reportId={REPORT_ID} />
      </>,
      { currentUser: { user: buildAcceleratorAdmin() } }
    );

    await waitFor(() => expect(screen.getByRole('status', { name: 'Loaded phase' })).toHaveTextContent('Application'));
    await waitFor(() => expect(screen.getByRole('status', { name: 'Loaded status' })).toHaveTextContent('Submitted'));
    expect(screen.queryByRole('button', { name: strings.APPROVE })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: strings.REQUEST_UPDATE_ACTION })).not.toBeInTheDocument();

    const phase = 'Phase 0 - Due Diligence';
    mockPut(`/api/v1/accelerator/projects/${PROJECT_ID}`);
    mockGet(PROJECT_URL, { project: { ...project, phase } });
    await act(async () => {
      await store
        .dispatch(
          acceleratorProjectsApi.endpoints.updateProjectAcceleratorDetails.initiate({
            projectId: PROJECT_ID,
            updateProjectAcceleratorDetailsRequestPayload: { phase, landUseModelTypes: [] },
          })
        )
        .unwrap();
    });

    await waitFor(() => expect(approveButton()).toBeEnabled());
    expect(requestUpdateButton()).toBeEnabled();
  });

  it.each([
    { status: 'Not Submitted', approve: false, requestUpdate: false },
    { status: 'Submitted', approve: true, requestUpdate: true },
    { status: 'Needs Update', approve: true, requestUpdate: false },
    { status: 'Approved', approve: false, requestUpdate: true },
  ] as const)('enables review actions for a $status report', async ({ approve, requestUpdate, status }) => {
    mockGet(REPORT_URL, { report: buildAcceleratorReport({ id: REPORT_ID, status }) });
    renderButtons();

    await waitFor(() => expect(screen.getByRole('status', { name: 'Loaded status' })).toHaveTextContent(status));
    await waitFor(() => {
      expect(approveButton()).toHaveProperty('disabled', !approve);
      expect(requestUpdateButton()).toHaveProperty('disabled', !requestUpdate);
    });
  });

  it('keeps the dialog open and shows an error when approving fails', async () => {
    mockError('post', `${REPORT_URL}/review`);
    const { store, user } = renderButtons();

    await waitFor(() => expect(approveButton()).toBeEnabled());
    await user.click(approveButton());
    const dialog = dialogTitled(strings.YOU_ARE_ABOUT_TO_APPROVE_THIS_REPORT);
    await user.click(within(dialog).getByRole('button', { name: strings.APPROVE }));

    await waitFor(() => expect(store.getState().snackbar.snackbars.toast).toMatchObject({ priority: 'critical' }));
    expect(screen.getByText(strings.YOU_ARE_ABOUT_TO_APPROVE_THIS_REPORT)).toBeVisible();
  });
});
