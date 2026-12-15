import React from 'react';
import { Route, Routes, useSearchParams } from 'react-router';

import { rstest } from '@rstest/core';
import { screen, waitFor } from '@testing-library/react';
import { HttpResponse, delay, http } from 'msw';

import ActivityDetailsForm from 'src/components/ActivityLog/ActivityDetailsForm';
import { APP_PATHS } from 'src/constants';
import strings from 'src/strings';
import {
  buildOrganization,
  buildUser,
  mockError,
  mockGet,
  mockImage,
  mockPost,
  mockPut,
  renderWithProviders,
  server,
} from 'src/test-utils';
import { ActivityMediaFile } from 'src/types/Activity';

rstest.mock('src/components/NewMap', () => ({
  default: ({ drawerChildren }: { drawerChildren: React.ReactNode }) => <>{drawerChildren}</>,
}));

const ACTIVITY_ID = 11;
const PROJECT_ID = 7;
/** The organization the route's project belongs to, which is NOT what authorizes the edit. */
const ROUTE_PROJECT_ORG_ID = 1;
/** The organization that owns the observation. */
const OBSERVATION_ORG_ID = 42;
const OBSERVATION_ID = 99;
const PLANTING_SITE_ID = 55;

const ADMIN_ACTIVITY_URL = '/api/v1/accelerator/activities/admin/:activityId';
const OBSERVATION_RESULTS_URL = '/api/v1/tracking/observations/:observationId/results';
const SEARCH_URL = '/api/v1/search';

const EDIT_ROUTE = `/accelerator/activity-log/${PROJECT_ID}/${ACTIVITY_ID}/edit`;

/** Endpoints the form reaches for incidentally, none of which carry the authorization answer. */
const mockSupportingEndpoints = () => {
  mockGet('/api/v1/projects/:projectId', {
    project: { id: PROJECT_ID, name: 'Test Project', organizationId: ROUTE_PROJECT_ORG_ID },
  });
  mockGet('/api/v1/projects', { projects: [] });
  mockGet('/api/v1/accelerator/projects', { details: [] });
  mockGet('/api/v1/tracking/sites', { sites: [] });
  mockGet('/api/v1/tracking/mapbox/token', { token: 'test-token' });
  mockGet(OBSERVATION_RESULTS_URL, {
    observation: { observationId: OBSERVATION_ID, plantingSiteId: PLANTING_SITE_ID, pending: false, species: [] },
  });
};

const mockActivity = ({ withObservation }: { withObservation: boolean }, media: ActivityMediaFile[] = []) => {
  const payload = {
    activity: {
      createdBy: 1,
      createdTime: '2025-01-01T00:00:00Z',
      date: '2025-01-15',
      description: 'Quarterly monitoring visit',
      id: ACTIVITY_ID,
      isHighlight: false,
      media,
      modifiedBy: 1,
      modifiedTime: '2025-01-01T00:00:00Z',
      status: 'Verified',
      type: 'Monitoring',
      ...(withObservation
        ? { observation: { isAdHoc: false, observationId: OBSERVATION_ID, observationType: 'Monitoring' } }
        : {}),
    },
  };
  mockGet(ADMIN_ACTIVITY_URL, payload);
  return payload;
};

/**
 * Search visibility limits planting sites to organizations the user belongs to, so a non-member
 * gets an empty result set rather than another organization's ID.
 */
const mockObservationOrgSearch = (organizationId?: number) =>
  mockPost(SEARCH_URL, {
    results: organizationId === undefined ? [] : [{ plantingSite_organization_id: `${organizationId}` }],
  });

const ActivityLog = () => {
  const [params] = useSearchParams();
  return <div>Activity log for activity {params.get('activityId')}</div>;
};

const renderEditForm = (orgIds: number[]) =>
  renderWithProviders(
    <Routes>
      <Route
        path={APP_PATHS.ACCELERATOR_ACTIVITY_LOG_EDIT}
        element={<ActivityDetailsForm activityId={ACTIVITY_ID} projectId={PROJECT_ID} />}
      />
      <Route path={APP_PATHS.ACCELERATOR_ACTIVITY_LOG} element={<ActivityLog />} />
    </Routes>,
    {
      route: EDIT_ROUTE,
      currentUser: { user: buildUser({ globalRoles: ['TF Expert'] }) },
      organization: {
        selectedOrganization: buildOrganization({ id: orgIds[0], role: 'Contributor' }),
        organizations: orgIds.map((id) => buildOrganization({ id, role: 'Contributor' })),
      },
    }
  );

const saveButton = () => screen.queryByRole('button', { name: strings.SAVE });

const toastMessage = (store: ReturnType<typeof renderEditForm>['store']) =>
  store.getState().snackbar.snackbars.toast?.msg;

describe('ActivityDetailsForm', () => {
  it('does not fetch removed previews when activity details refetch during save', async () => {
    mockSupportingEndpoints();
    const media: ActivityMediaFile[] = [1, 2].map((fileId) => ({
      fileId,
      fileName: `photo-${fileId}.jpg`,
      isCoverPhoto: false,
      isHiddenOnMap: false,
      listPosition: fileId,
      type: 'Photo',
    }));
    const mediaUrl = `/api/v1/accelerator/activities/${ACTIVITY_ID}/media/:fileId`;
    const previewRequests = mockImage(mediaUrl);
    const { activity } = mockActivity({ withObservation: false }, media);
    const { user } = renderEditForm([ROUTE_PROJECT_ORG_ID]);
    const deleteButtons = () => screen.queryAllByRole('button', { name: strings.DELETE });
    await waitFor(() => expect(previewRequests).toHaveLength(2));
    await user.click(deleteButtons()[0]);
    await user.click(deleteButtons()[0]);

    const secondDeleteStarted = Promise.withResolvers<void>();
    const updatedDescription = 'Updated monitoring visit';
    mockPut(ADMIN_ACTIVITY_URL);
    server.use(
      http.get(ADMIN_ACTIVITY_URL, async () => {
        await secondDeleteStarted.promise;
        return HttpResponse.json({ status: 'ok', activity: { ...activity, description: updatedDescription } });
      }),
      http.delete(mediaUrl, async ({ params }) => {
        if (params.fileId === '2') {
          secondDeleteStarted.resolve();
          await delay('infinite');
        }
        return HttpResponse.json({ status: 'ok' });
      })
    );
    await user.click(screen.getByRole('button', { name: strings.SAVE }));

    expect(await screen.findByDisplayValue(updatedDescription)).toBeInTheDocument();
    expect(deleteButtons()).toHaveLength(0);
    expect(previewRequests).toHaveLength(2);
  });

  describe('editing an observation activity in the Accelerator Console', () => {
    beforeEach(() => {
      mockSupportingEndpoints();
    });

    it('does not render the form for a TF Expert outside the observation organization', async () => {
      mockActivity({ withObservation: true });
      mockObservationOrgSearch();

      // The route's project belongs to an org the user is in, so only the observation's own
      // organization can be what withholds the form.
      const { store } = renderEditForm([ROUTE_PROJECT_ORG_ID]);

      expect(await screen.findByText(`Activity log for activity ${ACTIVITY_ID}`)).toBeVisible();
      expect(toastMessage(store)).toBe(strings.EDIT_OBSERVATION_ACTIVITY_NOT_ALLOWED);
      expect(saveButton()).not.toBeInTheDocument();
    });

    it('renders the form for a TF Expert who is a member of the observation organization', async () => {
      mockActivity({ withObservation: true });
      mockObservationOrgSearch(OBSERVATION_ORG_ID);

      const { store } = renderEditForm([OBSERVATION_ORG_ID]);

      await waitFor(() => expect(saveButton()).toBeInTheDocument());
      expect(toastMessage(store)).toBeUndefined();
    });

    it('does not accept an organization the user is not a member of', async () => {
      mockActivity({ withObservation: true });
      // Belt and braces: even if search were to hand back a foreign organization, membership is
      // still checked against the user's own organizations.
      mockObservationOrgSearch(OBSERVATION_ORG_ID);

      const { store } = renderEditForm([ROUTE_PROJECT_ORG_ID]);

      expect(await screen.findByText(`Activity log for activity ${ACTIVITY_ID}`)).toBeVisible();
      expect(toastMessage(store)).toBe(strings.EDIT_OBSERVATION_ACTIVITY_NOT_ALLOWED);
      expect(saveButton()).not.toBeInTheDocument();
    });

    it('fails closed when the organization lookup is denied', async () => {
      mockActivity({ withObservation: true });
      mockError('post', SEARCH_URL, 403);

      // Membership in the observation's org can't be established, so the form must stay closed
      // rather than fall open on a missing answer.
      const { store } = renderEditForm([OBSERVATION_ORG_ID]);

      expect(await screen.findByText(`Activity log for activity ${ACTIVITY_ID}`)).toBeVisible();
      expect(toastMessage(store)).toBe(strings.EDIT_OBSERVATION_ACTIVITY_NOT_ALLOWED);
      expect(saveButton()).not.toBeInTheDocument();
    });

    it('fails closed while the owning organization is still unknown', async () => {
      mockActivity({ withObservation: true });
      // A lookup that hangs rather than failing never answers, so nothing ever authorizes the edit.
      const searchRequests: Request[] = [];
      server.use(
        http.post(SEARCH_URL, async ({ request }) => {
          searchRequests.push(request.clone());
          await delay('infinite');
          return HttpResponse.json({});
        })
      );

      renderEditForm([OBSERVATION_ORG_ID]);

      await waitFor(() => expect(searchRequests).toHaveLength(1));
      expect(saveButton()).not.toBeInTheDocument();
    });

    it('renders the form for an activity that is not tied to an observation', async () => {
      mockActivity({ withObservation: false });

      const { store } = renderEditForm([ROUTE_PROJECT_ORG_ID]);

      await waitFor(() => expect(saveButton()).toBeInTheDocument());
      expect(toastMessage(store)).toBeUndefined();
    });
  });
});
