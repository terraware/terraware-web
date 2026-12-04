import React from 'react';
import { Link, Route, Routes, useLocation } from 'react-router';

import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import { APP_PATHS } from 'src/constants';
import strings from 'src/strings';
import {
  buildAcceleratorAdmin,
  buildAcceleratorReport,
  buildReportIndicator,
  captureRequests,
  mockError,
  mockGet,
  renderWithProviders,
} from 'src/test-utils';
import { server } from 'src/test-utils/msw/server';

import ReportEditV2 from './ReportEditV2';

const PROJECT_ID = 2;
const REPORT_ID = 3;
const REPORT_URL = `/api/v1/accelerator/reports/${REPORT_ID}`;
const EDIT_PATH = `${APP_PATHS.ACCELERATOR_PROJECT_REPORTS}/:reportId/edit`;

const Location = () => {
  const location = useLocation();
  return <output aria-label='Location'>{`${location.pathname}${location.search}`}</output>;
};

const renderEdit = ({ warnOnUnsavedChanges = false } = {}) => {
  // the report sections ask whether the reporting usability improvements are opted into
  mockGet('/api/v1/users/me');
  mockGet('/api/v1/users/me/preferences', {
    preferences: { reportingUsabilityImprovements: warnOnUnsavedChanges },
  });

  return renderWithProviders(
    <>
      <Routes>
        <Route path={EDIT_PATH} element={<ReportEditV2 />} />
        <Route path='*' element={null} />
      </Routes>
      <Link to='/home'>Home</Link>
      <Location />
    </>,
    {
      currentUser: { user: buildAcceleratorAdmin() },
      // the page warns before a navigation leaves unsaved edits behind, which needs a data router
      dataRouter: true,
      route: EDIT_PATH.replace(':projectId', `${PROJECT_ID}`).replace(':reportId', `${REPORT_ID}`),
    }
  );
};

const textfield = (container: HTMLElement, label: string) =>
  within(within(container).getByText(label).parentElement!).getByRole('textbox');

// the only prompt a browser allows for a tab close or a reload is its own, asked for by cancelling
const closeTab = () => {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event;
};

const openInternalComments = async (user: ReturnType<typeof renderEdit>['user']) => {
  const heading = await screen.findByText(strings.INTERNAL_COMMENTS);
  await user.click(within(heading.parentElement!).getByRole('button'));

  const dialog = screen.getByRole('dialog');
  // the status dropdown is a text box of its own, and neither field is tied to its label
  const comment = within(dialog)
    .getAllByRole('textbox')
    .find((field) => field.tagName === 'TEXTAREA')!;

  return { comment, dialog };
};

describe('ReportEditV2', () => {
  it('saves the report review and indicator entries, then returns to the project reports', async () => {
    mockGet(REPORT_URL, {
      report: buildAcceleratorReport({
        id: REPORT_ID,
        highlights: 'Old highlights',
        projectId: PROJECT_ID,
        projectIndicators: [buildReportIndicator({ id: 11, name: 'Hectares under restoration' })],
        status: 'Submitted',
      }),
    });
    const reviews = captureRequests('post', `${REPORT_URL}/review`);
    const indicatorReviews = captureRequests('post', `${REPORT_URL}/indicators/review`);

    const { store, user } = renderEdit();

    const highlights = await screen.findByDisplayValue('Old highlights');
    await user.clear(highlights);
    await user.type(highlights, 'New highlights');

    const row = screen.getByText('Hectares under restoration').closest<HTMLElement>('[data-scroll-anchor]')!;
    await user.click(within(row).getByRole('button'));
    await user.type(textfield(row, strings.NOTES_TO_FUNDER), 'Ahead of schedule');

    await user.click(screen.getByRole('button', { name: strings.SAVE }));

    await waitFor(() => expect(reviews).toHaveLength(1));
    await waitFor(() => expect(indicatorReviews).toHaveLength(1));
    expect(await reviews[0].json()).toMatchObject({
      review: { highlights: 'New highlights', status: 'Submitted' },
    });
    expect(await indicatorReviews[0].json()).toMatchObject({
      projectIndicators: [{ id: 11, progressNotes: 'Ahead of schedule' }],
    });
    await waitFor(() =>
      expect(screen.getByRole('status', { name: 'Location' })).toHaveTextContent(
        `/accelerator/projects/${PROJECT_ID}?tab=reports&reportId=${REPORT_ID}`
      )
    );
    expect(store.getState().snackbar.snackbars.toast).toMatchObject({
      priority: 'success',
      msg: strings.CHANGES_SAVED,
    });
  });

  it('warns before a navigation leaves unsaved changes behind', async () => {
    mockGet(REPORT_URL, {
      report: buildAcceleratorReport({
        highlights: 'Old highlights',
        id: REPORT_ID,
        projectId: PROJECT_ID,
        status: 'Submitted',
      }),
    });

    const { user } = renderEdit({ warnOnUnsavedChanges: true });

    await user.type(await screen.findByDisplayValue('Old highlights'), ' and more');
    await user.click(screen.getByRole('link', { name: 'Home' }));

    expect(await screen.findByText(strings.UNSAVED_CHANGES_WARNING)).toBeVisible();
    expect(screen.getByRole('status', { name: 'Location' })).toHaveTextContent(
      `/accelerator/projects/${PROJECT_ID}/reports/${REPORT_ID}/edit`
    );

    await user.click(screen.getByRole('button', { name: strings.LEAVE_WITHOUT_SAVING }));

    await waitFor(() => expect(screen.getByRole('status', { name: 'Location' })).toHaveTextContent('/home'));
  });

  it('returns to the project reports without warning when the edits are cancelled', async () => {
    mockGet(REPORT_URL, {
      report: buildAcceleratorReport({
        highlights: 'Old highlights',
        id: REPORT_ID,
        projectId: PROJECT_ID,
        status: 'Submitted',
      }),
    });

    const { user } = renderEdit({ warnOnUnsavedChanges: true });

    await user.type(await screen.findByDisplayValue('Old highlights'), ' and more');
    await user.click(screen.getByRole('button', { name: strings.CANCEL }));

    await waitFor(() =>
      expect(screen.getByRole('status', { name: 'Location' })).toHaveTextContent(
        `/accelerator/projects/${PROJECT_ID}?tab=reports&reportId=${REPORT_ID}`
      )
    );
    expect(screen.queryByText(strings.UNSAVED_CHANGES_WARNING)).not.toBeInTheDocument();
  });

  it('warns about an internal comment the report has not been given yet', async () => {
    mockGet(REPORT_URL, {
      report: buildAcceleratorReport({
        highlights: 'Old highlights',
        id: REPORT_ID,
        projectId: PROJECT_ID,
        status: 'Submitted',
      }),
    });

    const { user } = renderEdit({ warnOnUnsavedChanges: true });

    await screen.findByDisplayValue('Old highlights');
    expect(closeTab().defaultPrevented).toBe(false);

    const { comment } = await openInternalComments(user);
    await user.type(comment, 'Needs another look');

    expect(closeTab().defaultPrevented).toBe(true);
  });

  it('keeps an internal comment draft when the dialog is dismissed rather than cancelled', async () => {
    mockGet(REPORT_URL, {
      report: buildAcceleratorReport({
        highlights: 'Old highlights',
        id: REPORT_ID,
        projectId: PROJECT_ID,
        status: 'Submitted',
      }),
    });

    const { user } = renderEdit({ warnOnUnsavedChanges: true });

    await screen.findByDisplayValue('Old highlights');
    const { comment } = await openInternalComments(user);
    await user.type(comment, 'Needs another look');

    await user.click(document.querySelector('.dialog-box--opened')!);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(closeTab().defaultPrevented).toBe(true);
    expect((await openInternalComments(user)).comment).toHaveValue('Needs another look');
  });

  it('puts the internal comment dialog away while the leave warning is up, then brings it back', async () => {
    mockGet(REPORT_URL, {
      report: buildAcceleratorReport({
        highlights: 'Old highlights',
        id: REPORT_ID,
        projectId: PROJECT_ID,
        status: 'Submitted',
      }),
    });

    const { user } = renderEdit({ warnOnUnsavedChanges: true });

    await screen.findByDisplayValue('Old highlights');
    const { comment } = await openInternalComments(user);
    await user.type(comment, 'Needs another look');

    await user.click(screen.getByRole('link', { name: 'Home' }));

    // only the warning is on screen, since each dialog traps focus for itself
    const warning = await screen.findByRole('dialog');
    expect(within(warning).getByText(strings.UNSAVED_CHANGES_WARNING)).toBeVisible();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);

    await user.click(within(warning).getByRole('button', { name: strings.STAY_ON_PAGE }));

    const reopened = await screen.findByRole('dialog');
    expect(within(reopened).getByDisplayValue('Needs another look')).toBeVisible();
  });

  it('still warns about a dismissed comment draft when the report itself is saved', async () => {
    mockGet(REPORT_URL, {
      report: buildAcceleratorReport({
        highlights: 'Old highlights',
        id: REPORT_ID,
        projectId: PROJECT_ID,
        status: 'Submitted',
      }),
    });
    const reviews = captureRequests('post', `${REPORT_URL}/review`);
    captureRequests('post', `${REPORT_URL}/indicators/review`);

    const { user } = renderEdit({ warnOnUnsavedChanges: true });

    await screen.findByDisplayValue('Old highlights');
    const { comment } = await openInternalComments(user);
    await user.type(comment, 'Needs another look');
    await user.click(document.querySelector('.dialog-box--opened')!);

    await user.type(screen.getByDisplayValue('Old highlights'), ' and more');
    await user.click(screen.getByRole('button', { name: strings.SAVE }));

    await waitFor(() => expect(reviews).toHaveLength(1));

    const warning = await screen.findByRole('dialog');
    expect(within(warning).getByText(strings.UNSAVED_CHANGES_WARNING)).toBeVisible();
    expect(screen.getByRole('status', { name: 'Location' })).toHaveTextContent(
      `/accelerator/projects/${PROJECT_ID}/reports/${REPORT_ID}/edit`
    );

    await user.click(within(warning).getByRole('button', { name: strings.LEAVE_WITHOUT_SAVING }));

    await waitFor(() =>
      expect(screen.getByRole('status', { name: 'Location' })).toHaveTextContent(
        `/accelerator/projects/${PROJECT_ID}?tab=reports&reportId=${REPORT_ID}`
      )
    );
  });

  it('holds the comment save back until the report the request carries is up to date', async () => {
    const report = (text: string) =>
      buildAcceleratorReport({ highlights: text, id: REPORT_ID, projectId: PROJECT_ID, status: 'Submitted' });

    let refetched: (() => void) | undefined;
    let reads = 0;
    server.use(
      http.get(REPORT_URL, async () => {
        reads += 1;
        if (reads > 1) {
          // hold the report the save asked for, so the dialog still has the one it was given
          await new Promise<void>((resolve) => (refetched = resolve));
        }
        return HttpResponse.json({ status: 'ok', report: report(reads > 1 ? 'New highlights' : 'Old highlights') });
      })
    );
    const reviews = captureRequests('post', `${REPORT_URL}/review`);
    captureRequests('post', `${REPORT_URL}/indicators/review`);
    // the dialog saves through the project-scoped endpoint, with the whole report in the payload
    const commentSaves = captureRequests(
      'post',
      `/api/v1/accelerator/projects/${PROJECT_ID}/reports/${REPORT_ID}/review`
    );

    const { user } = renderEdit({ warnOnUnsavedChanges: true });

    const highlights = await screen.findByDisplayValue('Old highlights');
    const { comment } = await openInternalComments(user);
    await user.type(comment, 'Needs another look');
    await user.click(document.querySelector('.dialog-box--opened')!);

    await user.clear(highlights);
    await user.type(highlights, 'New highlights');
    await user.click(screen.getByRole('button', { name: strings.SAVE }));

    await waitFor(() => expect(reviews).toHaveLength(1));
    await user.click(await screen.findByRole('button', { name: strings.STAY_ON_PAGE }));

    const { dialog } = await openInternalComments(user);
    expect(within(dialog).getByRole('button', { name: strings.SAVE })).toBeDisabled();

    refetched?.();

    await waitFor(() => expect(within(dialog).getByRole('button', { name: strings.SAVE })).toBeEnabled());
    await user.click(within(dialog).getByRole('button', { name: strings.SAVE }));

    await waitFor(() => expect(commentSaves).toHaveLength(1));
    expect(await commentSaves[0].json()).toMatchObject({
      review: { highlights: 'New highlights', internalComment: 'Needs another look' },
    });
  });

  it('stops warning once the internal comment dialog is cancelled', async () => {
    mockGet(REPORT_URL, {
      report: buildAcceleratorReport({
        highlights: 'Old highlights',
        id: REPORT_ID,
        projectId: PROJECT_ID,
        status: 'Submitted',
      }),
    });

    const { user } = renderEdit({ warnOnUnsavedChanges: true });

    await screen.findByDisplayValue('Old highlights');
    const { comment, dialog } = await openInternalComments(user);
    await user.type(comment, 'Needs another look');
    await user.click(within(dialog).getByRole('button', { name: strings.CANCEL }));

    expect(closeTab().defaultPrevented).toBe(false);

    await user.click(screen.getByRole('link', { name: 'Home' }));

    await waitFor(() => expect(screen.getByRole('status', { name: 'Location' })).toHaveTextContent('/home'));
    expect(screen.queryByText(strings.UNSAVED_CHANGES_WARNING)).not.toBeInTheDocument();
  });

  it('stays in the editor and shows an error when saving the indicator entries fails', async () => {
    mockGet(REPORT_URL, {
      report: buildAcceleratorReport({
        highlights: 'Old highlights',
        id: REPORT_ID,
        projectId: PROJECT_ID,
        status: 'Submitted',
      }),
    });
    const reviews = captureRequests('post', `${REPORT_URL}/review`);
    mockError('post', `${REPORT_URL}/indicators/review`);

    const { store, user } = renderEdit();

    await screen.findByDisplayValue('Old highlights');
    await user.click(screen.getByRole('button', { name: strings.SAVE }));

    await waitFor(() => expect(store.getState().snackbar.snackbars.toast).toMatchObject({ priority: 'critical' }));
    expect(reviews).toHaveLength(1);
    expect(screen.getByRole('status', { name: 'Location' })).toHaveTextContent(
      `/accelerator/projects/${PROJECT_ID}/reports/${REPORT_ID}/edit`
    );
  });
});
