import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit';
import { describe, expect, it } from '@rstest/core';
import { HttpResponse, http } from 'msw/http';

import { api as draftPlantingSitesApi } from 'src/queries/generated/draftPlantingSites';
import { api as observationsApi } from 'src/queries/generated/observations';
import { api as plantingSitesApi } from 'src/queries/generated/plantingSites';
import { api as projectsApi } from 'src/queries/generated/projects';
import { api as siteThumbnailApi } from 'src/queries/generated/siteThumbnail';
import { draftPlantingSitesSearchApi } from 'src/queries/search/draftPlantingSites';
import { plantingSitesSearchApi } from 'src/queries/search/plantingSites';
import { type AppStore, type RootState, makeStore } from 'src/redux/store';
import { server } from 'src/test-utils/msw/server';

const ORGANIZATION_ID = 1;

/**
 * Counts the searches each prefix runs, so a search that reads the cache instead of the network is
 * distinguishable from one that goes out again.
 */
const trackSearches = () => {
  const prefixes: string[] = [];

  server.use(
    http.post('/api/v1/search', async ({ request }) => {
      const body = (await request.json()) as { prefix: string };
      prefixes.push(body.prefix);
      return HttpResponse.json({ results: [] });
    }),
    http.post('/api/v1/search/count', async ({ request }) => {
      const body = (await request.json()) as { prefix: string };
      prefixes.push(body.prefix);
      return HttpResponse.json({ count: 0 });
    }),
    http.post('/api/v1/tracking/sites', () => HttpResponse.json({ id: 42, status: 'ok' })),
    http.delete('/api/v1/tracking/draftSites/:id', () => HttpResponse.json({ status: 'ok' }))
  );

  return (prefix: string) => prefixes.filter((searched) => searched === prefix).length;
};

/** Subscription bookkeeping is not observable from the outside, so yield and let it settle. */
const yieldToStore = () => new Promise((resolve) => setTimeout(resolve, 0));

type QuerySubscription = PromiseLike<unknown> & { unsubscribe: () => void };

/**
 * Runs a query the way the planting sites list does, then drops its subscription the way navigating
 * away from the list does.
 */
const searchAndLeave = async (
  store: AppStore,
  thunk: ThunkAction<QuerySubscription, RootState, unknown, UnknownAction>
) => {
  const subscription = store.dispatch(thunk);
  await subscription;
  subscription.unsubscribe();
  await yieldToStore();
};

describe('planting sites list cache invalidation', () => {
  it.each(['schedule', 'reschedule', 'abandon'] as const)(
    'fetches fresh site details after an observation is changed via %s',
    async (mutation) => {
      let fetches = 0;
      server.use(
        http.get('/api/v1/tracking/sites/42', () => {
          fetches++;
          return HttpResponse.json({ status: 'ok', site: { id: 42 } });
        }),
        http.post('/api/v1/tracking/observations', () => HttpResponse.json({ status: 'ok', id: 7 })),
        http.put('/api/v1/tracking/observations/7', () => HttpResponse.json({ status: 'ok' })),
        http.post('/api/v1/tracking/observations/7/abandon', () => HttpResponse.json({ status: 'ok' }))
      );
      const store = makeStore();
      await searchAndLeave(store, plantingSitesApi.endpoints.getPlantingSite.initiate({ id: 42 }));
      expect(fetches).toBe(1);
      const dates = { startDate: '2026-11-16', endDate: '2026-11-30' };
      if (mutation === 'schedule') {
        await store.dispatch(
          observationsApi.endpoints.scheduleObservation.initiate({
            ...dates,
            observationType: 'Baseline Survey',
            plantingSiteId: 42,
            requestedSubstratumIds: [1],
          })
        );
      } else if (mutation === 'reschedule') {
        await store.dispatch(
          observationsApi.endpoints.rescheduleObservation.initiate({
            observationId: 7,
            rescheduleObservationRequestPayload: dates,
          })
        );
      } else {
        await store.dispatch(observationsApi.endpoints.abandonObservation.initiate(7));
      }
      await searchAndLeave(store, plantingSitesApi.endpoints.getPlantingSite.initiate({ id: 42 }));
      expect(fetches).toBe(2);
    }
  );

  it('searches again for the sites and their count after a site is created', async () => {
    const searchesFor = trackSearches();
    const store = makeStore();

    await searchAndLeave(
      store,
      plantingSitesSearchApi.endpoints.searchPlantingSites.initiate({ organizationId: ORGANIZATION_ID })
    );
    await searchAndLeave(store, plantingSitesSearchApi.endpoints.countPlantingSites.initiate(ORGANIZATION_ID));
    expect(searchesFor('plantingSites')).toBe(2);

    await store.dispatch(
      plantingSitesApi.endpoints.createPlantingSite.initiate({ name: 'New Site', organizationId: ORGANIZATION_ID })
    );

    // the list prefers whatever is cached, so the stale results must be gone rather than merely stale
    await searchAndLeave(
      store,
      plantingSitesSearchApi.endpoints.searchPlantingSites.initiate({ organizationId: ORGANIZATION_ID })
    );
    await searchAndLeave(store, plantingSitesSearchApi.endpoints.countPlantingSites.initiate(ORGANIZATION_ID));
    expect(searchesFor('plantingSites')).toBe(4);
  });

  it.each([
    { plantingSiteIds: [42, 43], expectedDetailRequests: [2, 2, 1], expectedSearches: 4 },
    { plantingSiteIds: [], expectedDetailRequests: [1, 1, 1], expectedSearches: 2 },
  ])('refreshes only assigned site details and related searches for $plantingSiteIds', async (testCase) => {
    const siteIds = [42, 43, 44];
    const detailRequests: number[] = [];
    const searchesFor = trackSearches();
    server.use(
      http.get('/api/v1/tracking/sites/:id', ({ params }) => {
        const id = Number(params.id);
        detailRequests.push(id);
        return HttpResponse.json({ site: { id }, status: 'ok' });
      }),
      http.post('/api/v1/projects/7/assign', () => HttpResponse.json({ status: 'ok' }))
    );
    const store = makeStore();
    const readSitesAndLeave = async () => {
      for (const id of siteIds) {
        await searchAndLeave(store, plantingSitesApi.endpoints.getPlantingSite.initiate({ id }));
      }
      await searchAndLeave(
        store,
        plantingSitesSearchApi.endpoints.searchPlantingSites.initiate({ organizationId: ORGANIZATION_ID })
      );
      await searchAndLeave(store, plantingSitesSearchApi.endpoints.countPlantingSites.initiate(ORGANIZATION_ID));
    };

    await readSitesAndLeave();
    await store
      .dispatch(
        projectsApi.endpoints.assignProject.initiate({
          id: 7,
          assignProjectRequestPayload: { plantingSiteIds: testCase.plantingSiteIds },
        })
      )
      .unwrap();
    await readSitesAndLeave();

    expect(siteIds.map((id) => detailRequests.filter((requested) => requested === id).length)).toEqual(
      testCase.expectedDetailRequests
    );
    expect(searchesFor('plantingSites')).toBe(testCase.expectedSearches);
  });

  it('searches again for the drafts and their count after a draft is deleted', async () => {
    const searchesFor = trackSearches();
    const store = makeStore();

    await searchAndLeave(
      store,
      draftPlantingSitesSearchApi.endpoints.searchDraftPlantingSites.initiate({ organizationId: ORGANIZATION_ID })
    );
    await searchAndLeave(
      store,
      draftPlantingSitesSearchApi.endpoints.countDraftPlantingSites.initiate(ORGANIZATION_ID)
    );
    expect(searchesFor('draftPlantingSites')).toBe(2);

    await store.dispatch(draftPlantingSitesApi.endpoints.deleteDraftPlantingSite.initiate(7));

    await searchAndLeave(
      store,
      draftPlantingSitesSearchApi.endpoints.searchDraftPlantingSites.initiate({ organizationId: ORGANIZATION_ID })
    );
    await searchAndLeave(
      store,
      draftPlantingSitesSearchApi.endpoints.countDraftPlantingSites.initiate(ORGANIZATION_ID)
    );
    expect(searchesFor('draftPlantingSites')).toBe(4);
  });
});

describe('planting site thumbnail cache invalidation', () => {
  it('refreshes every size for a changed map, including previously failed thumbnails, but not other sites', async () => {
    const thumbnails = [
      { id: 42, width: 140, height: 120 },
      { id: 42, width: 280, height: 240 },
      { id: 43, width: 140, height: 120 },
    ];
    let mapUpdated = false;
    const requests: string[] = [];
    server.use(
      http.get('/api/v1/tracking/sites/:id/thumbnail', ({ params, request }) => {
        const { searchParams } = new URL(request.url);
        const thumbnail = `${String(params.id)}:${searchParams.get('width')}x${searchParams.get('height')}`;
        requests.push(thumbnail);
        if (!mapUpdated && thumbnail === '42:280x240') {
          return HttpResponse.text('Thumbnail not available', { status: 500 });
        }
        return HttpResponse.text('<svg />');
      }),
      http.put('/api/v1/tracking/sites/42/map', () => {
        mapUpdated = true;
        return HttpResponse.json({ status: 'ok' });
      })
    );
    const store = makeStore();
    const { getPlantingSiteThumbnail } = siteThumbnailApi.endpoints;
    const results = await Promise.all(
      thumbnails.map((thumbnail) => store.dispatch(getPlantingSiteThumbnail.initiate(thumbnail)))
    );
    expect(results.map(({ isError }) => isError)).toEqual([false, true, false]);

    await store
      .dispatch(
        plantingSitesApi.endpoints.updatePlantingSiteMap.initiate({
          id: 42,
          updatePlantingSiteMapRequestPayload: { strata: [] },
        })
      )
      .unwrap();
    await Promise.all(store.dispatch(siteThumbnailApi.util.getRunningQueriesThunk()));

    expect(requests.sort()).toEqual(['42:140x120', '42:140x120', '42:280x240', '42:280x240', '43:140x120']);
    expect(getPlantingSiteThumbnail.select(thumbnails[1])(store.getState()).isSuccess).toBe(true);
  });
});
