import React, { useEffect } from 'react';
import { useLocation } from 'react-router';

import { act, screen, waitFor, within } from '@testing-library/react';
import { UserEvent } from '@testing-library/user-event';
import { HttpResponse, http } from 'msw/http';

import { APP_PATHS } from 'src/constants';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { baseApi } from 'src/queries/baseApi';
import ReassignPlotModalProvider, { useReassignPlotModal } from 'src/scenes/ObservationsRouterV2/Reassign';
import strings from 'src/strings';
import {
  captureRequests,
  dialogTitled,
  mockError,
  mockPost,
  renderWithProviders,
  selectDropdownOption,
  server,
} from 'src/test-utils';

const OBSERVATION_ID = 100;
const PLOT_ID = 10;
const REPLACEMENT_PLOT_ID = 11;
const REPLACE_URL = `/api/v1/tracking/observations/${OBSERVATION_ID}/plots/${PLOT_ID}/replace`;
const PREVIEW_URL = `${REPLACE_URL}/preview`;
const JUSTIFICATION = 'Plot is flooded';

const REPLACE_RESPONSE = {
  addedMonitoringPlotIds: [REPLACEMENT_PLOT_ID],
  removedMonitoringPlotIds: [PLOT_ID],
  reassignedObservationIds: [201],
  deletedObservationIds: [202],
  observationDeleted: false,
  observationCompleted: false,
};

const OpenOnMount = () => {
  const { openReassignPlotModal } = useReassignPlotModal();
  useEffect(() => openReassignPlotModal(OBSERVATION_ID, PLOT_ID, true), [openReassignPlotModal]);
  return null;
};

const LocationDisplay = () => <div data-testid='location'>{useLocation().pathname}</div>;

const OTHER_OBSERVATION_PATH = '/observations/200';

/** Lets a test reopen the modal or move to another page while the modal provider stays mounted. */
const TestControls = () => {
  const { openReassignPlotModal } = useReassignPlotModal();
  const navigate = useSyncNavigate();
  return (
    <>
      <button onClick={() => openReassignPlotModal(OBSERVATION_ID, PLOT_ID, true)}>Reopen modal</button>
      <button onClick={() => navigate(OTHER_OBSERVATION_PATH)}>Go to other observation</button>
    </>
  );
};

const renderModal = () => {
  mockPost('/api/v1/search', {
    results: [
      { id: `${PLOT_ID}`, plotNumber: '5' },
      { id: `${REPLACEMENT_PLOT_ID}`, plotNumber: '6' },
    ],
  });

  return renderWithProviders(
    <ReassignPlotModalProvider>
      <OpenOnMount />
      <LocationDisplay />
      <TestControls />
    </ReassignPlotModalProvider>
  );
};

/** Textfield gives a textarea no id, so its label points at nothing and `getByLabelText` cannot reach it. */
const reasonInput = (): HTMLTextAreaElement => {
  const textarea = document
    .querySelector('label[for="reason"]')
    ?.closest('.textfield')
    ?.querySelector<HTMLTextAreaElement>('textarea');
  if (!textarea) {
    throw new Error('No Reason textarea');
  }
  return textarea;
};

const fillInAndSend = async (user: UserEvent, durationLabel: string) => {
  // Wait for the plot lookup to settle so it doesn't update the form mid-interaction.
  await screen.findByText('5');
  await user.type(reasonInput(), JUSTIFICATION);
  await selectDropdownOption(user, 'duration', durationLabel);
  await user.click(screen.getByRole('button', { name: strings.SEND_REQUEST }));
};

describe('ReplaceObservationPlotModal', () => {
  it('lists the affected upcoming observations and replaces the plot only once they are confirmed', async () => {
    const previews = captureRequests('post', PREVIEW_URL, {
      affectedObservations: [
        { observationId: 201, observationType: 'Monitoring', startDate: '2027-03-01', outcome: 'PlotsReassigned' },
        {
          observationId: 202,
          observationType: 'Biomass Measurements',
          startDate: '2027-06-15',
          outcome: 'ObservationDeleted',
        },
      ],
      mayDeleteObservation: false,
    });
    const replaces = captureRequests('post', REPLACE_URL, REPLACE_RESPONSE);

    const { user, store } = renderModal();
    await fillInAndSend(user, strings.LONG_TERM_PERMANENT);

    expect(await screen.findByText(strings.REPLACE_PLOT_AFFECTED_OBSERVATIONS_TITLE)).toBeInTheDocument();
    const dialog = dialogTitled(strings.REPLACE_PLOT_AFFECTED_OBSERVATIONS_TITLE);
    expect(
      within(dialog).getByText(
        strings.formatString(
          strings.REPLACE_PLOT_UPCOMING_OBSERVATION_PLOTS_REASSIGNED,
          strings.PLANT_MONITORING,
          '2027-03-01'
        ) as string
      )
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        strings.formatString(
          strings.REPLACE_PLOT_UPCOMING_OBSERVATION_DELETED,
          strings.BIOMASS_MONITORING,
          '2027-06-15'
        ) as string
      )
    ).toBeInTheDocument();

    expect(previews).toHaveLength(1);
    expect(await previews[0].json()).toEqual({ duration: 'LongTerm' });
    expect(replaces).toHaveLength(0);

    await user.click(within(dialog).getByRole('button', { name: strings.CONFIRM }));

    await waitFor(() => expect(replaces).toHaveLength(1));
    expect(await replaces[0].json()).toEqual({ justification: JUSTIFICATION, duration: 'LongTerm' });

    await waitFor(() => expect(store.getState().snackbar.snackbars.page).not.toBeNull());
    expect(store.getState().snackbar.snackbars.page?.msg).toEqual(
      expect.arrayContaining([
        strings.formatString(strings.REASSIGNMENT_REQUEST_UPCOMING_OBSERVATIONS_REASSIGNED, 1),
        strings.formatString(strings.REASSIGNMENT_REQUEST_UPCOMING_OBSERVATIONS_DELETED, 1),
      ])
    );
  });

  it('returns to the request form without replacing the plot when the user goes back', async () => {
    mockPost(PREVIEW_URL, {
      affectedObservations: [
        { observationId: 201, observationType: 'Baseline Survey', startDate: '2027-03-01', outcome: 'PlotsReassigned' },
      ],
      mayDeleteObservation: false,
    });
    const replaces = captureRequests('post', REPLACE_URL, REPLACE_RESPONSE);

    const { user } = renderModal();
    await fillInAndSend(user, strings.LONG_TERM_PERMANENT);

    await screen.findByText(strings.REPLACE_PLOT_AFFECTED_OBSERVATIONS_TITLE);
    await user.click(
      within(dialogTitled(strings.REPLACE_PLOT_AFFECTED_OBSERVATIONS_TITLE)).getByRole('button', {
        name: strings.BACK,
      })
    );

    expect(await screen.findByText(strings.REQUEST_REASSIGNMENT)).toBeInTheDocument();
    expect(screen.queryByText(strings.REPLACE_PLOT_AFFECTED_OBSERVATIONS_TITLE)).not.toBeInTheDocument();
    expect(reasonInput()).toHaveValue(JUSTIFICATION);
    expect(replaces).toHaveLength(0);
  });

  it('replaces the plot without asking for confirmation when no other observations are affected', async () => {
    mockPost(PREVIEW_URL, { affectedObservations: [], mayDeleteObservation: false });
    const replaces = captureRequests('post', REPLACE_URL, {
      ...REPLACE_RESPONSE,
      reassignedObservationIds: [],
      deletedObservationIds: [],
    });

    const { user } = renderModal();
    await fillInAndSend(user, strings.LONG_TERM_PERMANENT);

    await waitFor(() => expect(replaces).toHaveLength(1));
    expect(await replaces[0].json()).toEqual({ justification: JUSTIFICATION, duration: 'LongTerm' });
    expect(screen.queryByText(strings.REPLACE_PLOT_AFFECTED_OBSERVATIONS_TITLE)).not.toBeInTheDocument();
  });

  it('warns that replacing the only plot may delete the observation, and leaves its page if it is deleted', async () => {
    const previews = captureRequests('post', PREVIEW_URL, { affectedObservations: [], mayDeleteObservation: true });
    const replaces = captureRequests('post', REPLACE_URL, {
      addedMonitoringPlotIds: [],
      removedMonitoringPlotIds: [PLOT_ID],
      reassignedObservationIds: [],
      deletedObservationIds: [],
      observationDeleted: true,
      observationCompleted: false,
    });

    const { user, store } = renderModal();
    await fillInAndSend(user, strings.TEMPORARY);

    await screen.findByText(strings.REPLACE_PLOT_CONFIRM_TITLE);
    const dialog = dialogTitled(strings.REPLACE_PLOT_CONFIRM_TITLE);
    expect(within(dialog).getByText(strings.REPLACE_PLOT_ONLY_PLOT_WARNING)).toBeInTheDocument();
    expect(await previews[0].json()).toEqual({ duration: 'Temporary' });
    expect(replaces).toHaveLength(0);

    await user.click(within(dialog).getByRole('button', { name: strings.CONFIRM }));

    await waitFor(() => expect(replaces).toHaveLength(1));
    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe(APP_PATHS.OBSERVATIONS));
    expect(store.getState().snackbar.snackbars.page?.msg).toEqual(
      expect.arrayContaining([strings.REASSIGNMENT_REQUEST_OBSERVATION_DELETED])
    );

    // The replacement result shouldn't be handled again, sending the user back to the list, when they go to
    // another page.
    await user.click(screen.getByRole('button', { name: 'Go to other observation' }));
    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe(OTHER_OBSERVATION_PATH));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByTestId('location')).toHaveTextContent(OTHER_OBSERVATION_PATH);
  });

  it("leaves the deleted observation's page even if the replaced plots can't be looked up", async () => {
    mockPost(PREVIEW_URL, { affectedObservations: [], mayDeleteObservation: true });
    mockPost(REPLACE_URL, {
      addedMonitoringPlotIds: [],
      removedMonitoringPlotIds: [PLOT_ID],
      reassignedObservationIds: [],
      deletedObservationIds: [],
      observationDeleted: true,
    });

    const { user, store } = renderModal();
    await fillInAndSend(user, strings.TEMPORARY);
    mockError('post', '/api/v1/search');

    await screen.findByText(strings.REPLACE_PLOT_CONFIRM_TITLE);
    await user.click(
      within(dialogTitled(strings.REPLACE_PLOT_CONFIRM_TITLE)).getByRole('button', { name: strings.CONFIRM })
    );

    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe(APP_PATHS.OBSERVATIONS));
    expect(store.getState().snackbar.snackbars.page?.msg).toEqual(
      expect.arrayContaining([strings.REASSIGNMENT_REQUEST_OBSERVATION_DELETED])
    );
  });

  it('ignores a preview that finishes after the modal is closed', async () => {
    let finishPreview: () => void = () => undefined;
    const previewFinished = new Promise<void>((resolve) => {
      finishPreview = resolve;
    });
    let previewCount = 0;
    server.use(
      http.post(PREVIEW_URL, async () => {
        previewCount++;
        await previewFinished;
        return HttpResponse.json({ status: 'ok', affectedObservations: [], mayDeleteObservation: true });
      })
    );

    const { user, store } = renderModal();
    await fillInAndSend(user, strings.TEMPORARY);
    await waitFor(() => expect(previewCount).toBe(1));

    await user.click(screen.getByRole('button', { name: strings.CANCEL }));
    await waitFor(() => expect(screen.queryByText(strings.REQUEST_REASSIGNMENT)).not.toBeInTheDocument());

    const [preview] = store.dispatch(baseApi.util.getRunningMutationsThunk());
    await act(async () => {
      finishPreview();
      await preview.unwrap();
    });

    await user.click(screen.getByRole('button', { name: 'Reopen modal' }));

    expect(await screen.findByText(strings.REQUEST_REASSIGNMENT)).toBeInTheDocument();
    expect(screen.queryByText(strings.REPLACE_PLOT_CONFIRM_TITLE)).not.toBeInTheDocument();
  });
});
