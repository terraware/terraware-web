import { describe, expect, it } from '@rstest/core';
import { waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import { api as observationsApi } from 'src/queries/generated/observations';
import { api as plantingSitesApi } from 'src/queries/generated/plantingSites';
import { api as plotSettingsApi } from 'src/queries/generated/plotSettings';
import { type AppStore, makeStore } from 'src/redux/store';
import { server } from 'src/test-utils/msw/server';

const siteId = 42;
const observationId = 7;
const siteUrl = `/api/v1/tracking/sites/${siteId}`;
const settingsUrl = `${siteUrl}/plotSettings`;
const resultsUrl = '/api/v1/tracking/observations';
const { endpoints } = plotSettingsApi;
const recommendation = { id: siteId, resolvePlotCountRecommendationRequestPayload: { stratumId: 1, observationId } };
const previewArg = { id: siteId, updatePlotSettingsRequestPayload: { defaultPlotPrecisionLevel: 'Medium' as const } };

describe('plot settings cache invalidation', () => {
  it.each([
    {
      name: 'a map edit',
      mutate: (store: AppStore) =>
        store
          .dispatch(
            plantingSitesApi.endpoints.updatePlantingSiteMap.initiate({
              id: siteId,
              updatePlantingSiteMapRequestPayload: { strata: [] },
            })
          )
          .unwrap(),
      refetchesResults: false,
    },
    {
      name: 'a settings edit',
      mutate: (store: AppStore) =>
        store
          .dispatch(
            endpoints.updatePlotSettings.initiate({
              id: siteId,
              updatePlotSettingsRequestPayload: { defaultPlotPrecisionLevel: 'High' },
            })
          )
          .unwrap(),
      refetchesResults: false,
    },
    {
      name: 'accepting a recommendation',
      mutate: (store: AppStore) =>
        store.dispatch(endpoints.acceptPlotCountRecommendation.initiate(recommendation)).unwrap(),
      refetchesResults: true,
    },
    {
      name: 'dismissing a recommendation',
      mutate: (store: AppStore) =>
        store.dispatch(endpoints.dismissPlotCountRecommendation.initiate(recommendation)).unwrap(),
      refetchesResults: true,
    },
  ])('refreshes affected queries after $name', async ({ mutate, refetchesResults }) => {
    const fetches = { site: 0, settings: 0, preview: 0, result: 0, results: 0 };
    const observation = { observationId, plantingSiteId: siteId };
    const reply = (query: keyof typeof fetches, payload: object) => () => {
      fetches[query]++;
      return HttpResponse.json({ status: 'ok', ...payload });
    };
    const success = () => HttpResponse.json({ status: 'ok' });
    server.use(
      http.get(siteUrl, reply('site', { site: { id: siteId } })),
      http.get(settingsUrl, reply('settings', { defaultPlotPrecisionLevel: 'Medium', strata: [] })),
      http.post(`${settingsUrl}/preview`, reply('preview', { strata: [] })),
      http.get(`${resultsUrl}/${observationId}/results`, reply('result', { observation })),
      http.get(`${resultsUrl}/results`, reply('results', { observations: [observation] })),
      http.put(`${siteUrl}/map`, success),
      http.put(settingsUrl, success),
      http.post(`${settingsUrl}/recommendations/:action`, success)
    );
    const store = makeStore();
    const firstPreview = store.dispatch(endpoints.previewPlotSettings.initiate(previewArg));
    await firstPreview.unwrap();
    firstPreview.unsubscribe();
    await Promise.all([
      store.dispatch(endpoints.previewPlotSettings.initiate(previewArg)).unwrap(),
      store.dispatch(plantingSitesApi.endpoints.getPlantingSite.initiate({ id: siteId })).unwrap(),
      store.dispatch(endpoints.getPlotSettings.initiate(siteId)).unwrap(),
      store.dispatch(observationsApi.endpoints.getObservationResults.initiate({ observationId })).unwrap(),
      store.dispatch(observationsApi.endpoints.listObservationResults.initiate({ plantingSiteId: siteId })).unwrap(),
    ]);
    expect(fetches).toEqual({ site: 1, settings: 1, preview: 1, result: 1, results: 1 });

    await mutate(store);

    await waitFor(() => expect(fetches).toMatchObject({ site: 2, settings: 2, preview: 2 }));
    if (refetchesResults) {
      await waitFor(() => expect(fetches).toMatchObject({ result: 2, results: 2 }));
    }
  });
});
