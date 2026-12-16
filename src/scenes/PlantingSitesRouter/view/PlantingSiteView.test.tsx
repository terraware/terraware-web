import React from 'react';
import { Route, Routes, useLocation } from 'react-router';

import { rstest } from '@rstest/core';
import { act, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import { MapLayer } from 'src/components/NewMap/types';
import ToastSnackbar from 'src/components/ToastSnackbar';
import { APP_PATHS } from 'src/constants';
import { PlantingSiteHistoryPayload, PlantingSitePayload } from 'src/queries/generated/plantingSites';
import PlantingSiteView from 'src/scenes/PlantingSitesRouter/view/PlantingSiteView';
import strings from 'src/strings';
import {
  buildOrganization,
  buildPlantingSite,
  buildStratum,
  buildUser,
  captureRequests,
  dialogTitled,
  mockError,
  mockGet,
  mockPost,
  renderWithProviders,
  server,
} from 'src/test-utils';

rstest.mock('src/scenes/PlantsDashboardRouter/components/SimplePlantingSiteMap', () => ({
  __esModule: true,
  default: ({ plantingSiteId }: { plantingSiteId: number }) => <div>{`simple map of site ${plantingSiteId}`}</div>,
}));

rstest.mock('src/components/NewMap', () => ({
  __esModule: true,
  default: ({ mapLayers }: { mapLayers: MapLayer[] }) => (
    <div>
      {mapLayers
        .filter((layer) => layer.visible)
        .flatMap((layer) => layer.features.map(({ label }) => label))
        .filter(Boolean)
        .join(', ')}
    </div>
  ),
}));

const PLANTING_SITE_ID = 1;
const SITE_URL = `/api/v1/tracking/sites/${PLANTING_SITE_ID}`;
const HISTORY_URL = `${SITE_URL}/history`;
const SITE_NAME = 'Kokee Site';

const detailedMap = 'Stratum A';
const simpleMap = `simple map of site ${PLANTING_SITE_ID}`;

/** One planting allocated to the site, in the shape the plantings search answers with. */
const PLANTING_RESULT = {
  id: '1',
  createdTime: '2026-01-05T00:00:00Z',
  delivery_id: '1',
  delivery_withdrawal_id: '1',
  'numPlants(raw)': '10',
  plantingSite_id: `${PLANTING_SITE_ID}`,
  substratum_id: '1',
  type: 'Delivery',
  species: { id: '7', conservationCategory: 'LC', scientificName: 'Acacia koa', rare: 'false' },
};

const LocationProbe = () => {
  const location = useLocation();
  return <div data-testid='location'>{`${location.pathname}${location.search}`}</div>;
};

const mockSite = (overrides: Partial<PlantingSitePayload> = {}) => {
  mockGet(SITE_URL, { site: buildPlantingSite({ id: PLANTING_SITE_ID, name: SITE_NAME, ...overrides }) });
};

const mockHistoryMap = (historyId: number, overrides: Partial<PlantingSiteHistoryPayload> = {}) => {
  mockGet(`${HISTORY_URL}/${historyId}`, {
    site: {
      id: historyId,
      plantingSiteId: PLANTING_SITE_ID,
      createdTime: '2026-01-05T00:00:00Z',
      areaHa: 10,
      boundary: buildPlantingSite().boundary,
      strata: [],
      ...overrides,
    },
  });
};

/**
 * The routing is set up here rather than through the harness's `path` option so that the location
 * probe sits outside the route and survives the view navigating away from itself.
 */
const renderView = (role: 'Owner' | 'Contributor' = 'Owner') =>
  renderWithProviders(
    <>
      <Routes>
        <Route path={APP_PATHS.PLANTING_SITES_VIEW} element={<PlantingSiteView />} />
        <Route path={APP_PATHS.PLOT_SETTINGS} element={null} />
        <Route path={APP_PATHS.PLANTING_SITES_EDIT} element={null} />
        <Route path={APP_PATHS.PLANTING_SITES} element={null} />
      </Routes>
      <ToastSnackbar />
      <LocationProbe />
    </>,
    {
      organization: { selectedOrganization: buildOrganization({ role }) },
      route: `/planting-sites/${PLANTING_SITE_ID}`,
    }
  );

/**
 * Whether the site's name is on screen. It is shown twice — as the page heading, and as the Name
 * field of the details card — and neither is a heading element, so there is nothing more specific
 * to query by.
 */
const siteNameShown = (): boolean => screen.queryAllByText(SITE_NAME).length > 0;

const findSiteName = () => screen.findAllByText(SITE_NAME);

/**
 * The header's options menu button. It carries no label of its own — the tooltip puts the only
 * accessible name on a wrapper around it — so it has to be reached through that wrapper.
 */
const optionsMenuButton = (): HTMLElement => within(screen.getByLabelText(strings.MORE_OPTIONS)).getByRole('button');

/** Opens the delete modal from the header's options menu, and returns it. */
const openDeleteModal = async (user: ReturnType<typeof renderView>['user']): Promise<HTMLElement> => {
  await user.click(optionsMenuButton());
  await user.click(await screen.findByRole('menuitem', { name: strings.DELETE }));
  // `DialogBox` sets no dialog role, so the modal has to be found by its title.
  return dialogTitled(strings.DELETE_PLANTING_SITE);
};

beforeEach(() => {
  mockGet('/build-version.txt');
  mockGet('/api/v1/users/me', { user: buildUser() });
  mockGet('/api/v1/users/me/preferences', { preferences: {} });
  mockGet('/api/v1/projects', { projects: [] });
  mockGet(HISTORY_URL, { events: [] });
  mockGet('/api/v1/tracking/mapbox/token', { token: 'mapbox-token' });
  // The delete modal checks whether anything has been planted at the site before allowing it.
  mockPost('/api/v1/search', { results: [] });
});

describe('PlantingSiteView', () => {
  it('waits for the site before showing anything about it', async () => {
    mockSite();

    renderView();

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(siteNameShown()).toBe(false);
    expect(screen.queryByText(strings.DETAILS)).not.toBeInTheDocument();

    await findSiteName();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('names the site and offers a way back to the list', async () => {
    mockSite();

    renderView();

    await findSiteName();
    expect(screen.getByRole('link', { name: strings.PLANTING_SITES })).toHaveAttribute('href', '/planting-sites');
  });

  it('replaces the current Site Boundary with the selected older version until returning to current', async () => {
    mockSite();
    const historicalName = 'Original north stratum';
    const date = '2026-01-05T00:00:00Z';
    mockGet(HISTORY_URL, {
      events: [
        { historyId: 22, editedByName: 'Current editor', date: '2026-02-05T00:00:00Z', type: 'Edited' },
        { historyId: 11, editedByName: 'Original editor', date, type: 'Created' },
      ],
    });
    mockHistoryMap(11, {
      createdTime: date,
      strata: [{ ...buildStratum({ name: historicalName }), substrata: [] }],
    });
    mockHistoryMap(22, {
      createdTime: '2026-02-05T00:00:00Z',
      areaHa: undefined,
      strata: [{ ...buildStratum({ name: 'Current north stratum' }), substrata: [] }],
    });
    const { user } = renderView();

    expect(await screen.findByText(strings.MAP_HISTORY)).toBeInTheDocument();
    expect(await screen.findByRole('columnheader', { name: new RegExp(strings.VIEW, 'i') })).toBeInTheDocument();
    expect(await screen.findByRole('columnheader', { name: new RegExp(strings.DOWNLOAD, 'i') })).toBeInTheDocument();
    expect(await screen.findByText(detailedMap)).toBeInTheDocument();
    const currentRow = await screen.findByRole('row', { name: /Current editor/ });
    await user.click(within(currentRow).getByRole('button', { name: strings.VIEW }));
    expect(await screen.findByText('Current north stratum')).toBeInTheDocument();
    expect(within(currentRow).getByRole('button', { name: strings.DOWNLOAD })).toBeInTheDocument();

    const originalRow = await screen.findByRole('row', { name: /Original editor/ });
    expect(await within(originalRow).findByRole('button', { name: strings.DOWNLOAD })).toBeInTheDocument();
    await user.click(within(originalRow).getByRole('button', { name: strings.VIEW }));

    expect(await screen.findByText(historicalName)).toBeInTheDocument();
    expect(
      screen.getByText(strings.formatString(strings.SITE_BOUNDARY_DATE, 'Jan 5, 2026') as string)
    ).toBeInTheDocument();
    expect(screen.queryByText(detailedMap)).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: strings.EDIT_SITE_BOUNDARY })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: strings.BACK_TO_CURRENT }));
    expect(await screen.findByText(detailedMap)).toBeInTheDocument();
    expect(screen.getByText(strings.SITE_BOUNDARY)).toBeInTheDocument();
    expect(screen.queryByText(historicalName)).not.toBeInTheDocument();
  });

  it('requests the selected map format and explains when the selected version is incomplete', async () => {
    mockSite();
    mockGet(HISTORY_URL, {
      events: [{ historyId: 11, date: '2026-01-05T00:00:00Z', type: 'Created' }],
    });
    const snapshotRequests = captureRequests('get', `${HISTORY_URL}/11`, { status: 'error' }, 404);
    const requests: Request[] = [];
    const response = Promise.withResolvers<void>();
    server.use(
      http.get(`${HISTORY_URL}/11/download`, async ({ request }) => {
        requests.push(request);
        await response.promise;
        return HttpResponse.json({ status: 'error' }, { status: 409 });
      })
    );
    const { user } = renderView();

    const versionRow = await screen.findByRole('row', { name: new RegExp(strings.CREATED, 'i') });
    const downloadButton = await within(versionRow).findByRole('button', { name: strings.DOWNLOAD });
    await user.click(downloadButton);
    expect(screen.getByRole('menuitem', { name: 'GeoJSON' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Shapefile' })).toBeInTheDocument();
    expect(requests).toHaveLength(0);
    act(() => {
      screen.getByRole('menuitem', { name: 'KML' }).focus();
    });
    await user.keyboard('{Enter}');

    try {
      await waitFor(() => expect(downloadButton).toHaveFocus());
      await user.keyboard('{Enter}');
      expect(screen.getByRole('menuitem', { name: 'KML' })).toHaveAttribute('aria-disabled', 'true');
      await user.keyboard('{Escape}');
    } finally {
      response.resolve();
    }
    expect(await screen.findByText(strings.MAP_VERSION_INCOMPLETE)).toBeInTheDocument();
    expect(requests.map((request) => new URL(request.url).search)).toEqual(['?format=Kml']);
    expect(snapshotRequests).toHaveLength(0);
  });

  it('saves the GeoJSON ZIP but does not save it again if a repeat download fails', async () => {
    mockSite();
    mockGet(HISTORY_URL, {
      events: [{ historyId: 11, date: '2026-01-05T00:00:00Z', type: 'Created' }],
    });
    server.use(
      http.get(`${HISTORY_URL}/11/download`, ({ request }) => {
        if (new URL(request.url).searchParams.get('format') !== 'GeoJson') {
          return new HttpResponse(null, { status: 400 });
        }
        return HttpResponse.arrayBuffer(Uint8Array.of(0x50, 0x4b, 0x80, 0xff).buffer, {
          headers: { 'Content-Type': 'application/zip' },
        });
      })
    );
    const save = rstest.fn();
    const click = rstest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      save(this.download);
    });
    try {
      const { user } = renderView();
      const versionRow = await screen.findByRole('row', { name: new RegExp(strings.CREATED, 'i') });
      const downloadButton = await within(versionRow).findByRole('button', { name: strings.DOWNLOAD });
      await user.click(downloadButton);
      await user.click(screen.getByRole('menuitem', { name: 'GeoJSON' }));

      await waitFor(() => expect(save).toHaveBeenCalledWith('planting-site-1-version-11.zip'));

      mockError('get', `${HISTORY_URL}/11/download`, 409);
      await user.click(downloadButton);
      await user.click(screen.getByRole('menuitem', { name: 'GeoJSON' }));

      expect(await screen.findByText(strings.MAP_VERSION_INCOMPLETE)).toBeInTheDocument();
      expect(save).toHaveBeenCalledTimes(1);
    } finally {
      click.mockRestore();
    }
  });

  it('lets a contributor open assigned plot settings', async () => {
    mockSite();
    mockGet('/api/v1/users/me/preferences', { preferences: { plotSelectionParams: true } });
    const { user } = renderView('Contributor');

    await user.click(await screen.findByRole('button', { name: strings.ASSIGNED_PLOT_SETTINGS }));

    await waitFor(() =>
      expect(screen.getByTestId('location').textContent).toBe(`/observations/plot-settings/${PLANTING_SITE_ID}`)
    );
  });

  describe('site boundary', () => {
    it('shows the detailed map of a site that has strata', async () => {
      mockSite();

      renderView();

      expect(await screen.findByText(strings.SITE_BOUNDARY)).toBeInTheDocument();
      expect(await screen.findByText(detailedMap)).toBeInTheDocument();
      expect(screen.queryByText(simpleMap)).not.toBeInTheDocument();
    });

    it('shows the simple map of a site drawn without strata', async () => {
      mockSite({ strata: undefined });

      const requests = captureRequests(
        'get',
        `/api/v1/tracking/sites/${PLANTING_SITE_ID}/download`,
        { status: 'error' },
        409
      );
      const { user } = renderView('Contributor');

      expect(await screen.findByText(simpleMap)).toBeInTheDocument();
      expect(screen.queryByText(detailedMap)).not.toBeInTheDocument();
      expect(screen.queryByText(strings.MAP_HISTORY)).not.toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: strings.DOWNLOAD_CURRENT_MAP }));
      await user.click(screen.getByRole('menuitem', { name: 'Shapefile' }));

      expect(await screen.findByText(strings.MAP_VERSION_INCOMPLETE)).toBeInTheDocument();
      expect(requests.map((request) => new URL(request.url).search)).toEqual(['?format=Shapefile']);
    });

    it('shows no boundary section for a site that has no boundary', async () => {
      mockSite({ boundary: undefined });

      renderView();

      await findSiteName();
      expect(screen.queryByText(strings.SITE_BOUNDARY)).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: strings.DOWNLOAD_CURRENT_MAP })).not.toBeInTheDocument();
      expect(screen.queryByText(detailedMap)).not.toBeInTheDocument();
      expect(screen.queryByText(simpleMap)).not.toBeInTheDocument();
    });

    it.each([
      ['an empty boundary', { boundary: { type: 'MultiPolygon', coordinates: [] } }],
      ['no recorded area', { areaHa: undefined }],
    ] satisfies [string, Partial<PlantingSitePayload>][])(
      'hides the current map download for a site with %s',
      async (_name, overrides) => {
        mockSite(overrides);

        renderView();

        expect(await screen.findByText(strings.SITE_BOUNDARY)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: strings.DOWNLOAD_CURRENT_MAP })).not.toBeInTheDocument();
      }
    );

    it('takes an admin to the boundary editor', async () => {
      mockSite();

      const { user } = renderView();

      await user.click(await screen.findByRole('button', { name: strings.EDIT_SITE_BOUNDARY }));

      await waitFor(() =>
        expect(screen.getByTestId('location').textContent).toBe(`/planting-sites/${PLANTING_SITE_ID}/edit`)
      );
    });

    it('offers no boundary editing to a contributor', async () => {
      mockSite();

      renderView('Contributor');

      expect(await screen.findByText(strings.SITE_BOUNDARY)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: strings.EDIT_SITE_BOUNDARY })).not.toBeInTheDocument();
    });

    it('offers no boundary editing for a site that has no strata to edit', async () => {
      mockSite({ strata: undefined });

      renderView();

      expect(await screen.findByText(strings.SITE_BOUNDARY)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: strings.EDIT_SITE_BOUNDARY })).not.toBeInTheDocument();
    });
  });

  describe('deleting the site', () => {
    it('is not offered to a contributor', async () => {
      mockSite();

      renderView('Contributor');

      await findSiteName();
      expect(screen.queryByLabelText(strings.MORE_OPTIONS)).not.toBeInTheDocument();
    });

    it('asks an admin to confirm, naming the site', async () => {
      mockSite();

      const { user } = renderView();
      await findSiteName();
      const modal = await openDeleteModal(user);

      expect(
        within(modal).getByText(strings.formatString(strings.DELETE_PLANTING_SITE_MESSAGE, SITE_NAME) as string)
      ).toBeInTheDocument();
      expect(within(modal).getByText(strings.ARE_YOU_SURE)).toBeInTheDocument();
    });

    it('deletes nothing when the confirmation is cancelled', async () => {
      mockSite();
      const requests = captureRequests('delete', SITE_URL);

      const { user } = renderView();
      await findSiteName();
      const modal = await openDeleteModal(user);
      await user.click(within(modal).getByRole('button', { name: strings.CANCEL }));

      await waitFor(() => expect(screen.queryByText(strings.DELETE_PLANTING_SITE)).not.toBeInTheDocument());
      expect(requests).toHaveLength(0);
    });

    it('deletes the site and returns to the list', async () => {
      mockSite();
      const requests = captureRequests('delete', SITE_URL);

      const { store, user } = renderView();
      await findSiteName();
      const modal = await openDeleteModal(user);
      await user.click(within(modal).getByRole('button', { name: strings.DELETE }));

      await waitFor(() => expect(requests).toHaveLength(1));
      await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/planting-sites'));
      expect(store.getState().snackbar.snackbars.toast).toMatchObject({
        priority: 'success',
        msg: strings.PLANTING_SITE_DELETED,
      });
    });

    it('stays on the site and reports the failure when the delete fails', async () => {
      mockSite();
      mockError('delete', SITE_URL);

      const { store, user } = renderView();
      await findSiteName();
      const modal = await openDeleteModal(user);
      await user.click(within(modal).getByRole('button', { name: strings.DELETE }));

      await waitFor(() => expect(store.getState().snackbar.snackbars.toast).toMatchObject({ priority: 'critical' }));

      // Navigating away would suggest the site had been deleted when it is still there.
      expect(screen.getByTestId('location').textContent).toBe(`/planting-sites/${PLANTING_SITE_ID}`);
      expect(siteNameShown()).toBe(true);
    });

    it('refuses to delete a site that has plantings allocated to it', async () => {
      mockSite();
      mockPost('/api/v1/search', { results: [PLANTING_RESULT] });

      const { user } = renderView();
      await findSiteName();
      const modal = await openDeleteModal(user);

      expect(
        await within(modal).findByText(
          strings.formatString(strings.DELETE_PLANTING_SITE_IN_USE_MESSAGE, SITE_NAME) as string
        )
      ).toBeInTheDocument();
      // Disabled rather than merely warned about: deleting the site would orphan the deliveries
      // recorded against it.
      await waitFor(() => expect(within(modal).getByRole('button', { name: strings.DELETE })).toBeDisabled());
    });
  });
});
