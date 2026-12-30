import { describe, expect, it } from '@rstest/core';
import { act, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import { api as accessionsApi } from 'src/queries/generated/accessionsV2';
import { api as batchesApi } from 'src/queries/generated/nurseryBatches';
import {
  useGetNurserySummaryQuery,
  useGetOrganizationNurserySummaryQuery,
  useGetSpeciesSummaryQuery,
} from 'src/queries/generated/nurserySummaries';
import { useListBatchesForNurseryQuery } from 'src/queries/search/batches';
import { useListInventoryPlanningSpeciesAvailableQuery } from 'src/queries/search/inventoryPlanning';
import { buildBatch, renderWithProviders, server } from 'src/test-utils';

const organizationId = 1;
const facilityId = 100;
const speciesId = 25;
const uploadsUrl = '/api/v1/nursery/batches/uploads';
const { deleteBatch, uploadSeedlingBatchesList, getSeedlingBatchesListUploadStatus } = batchesApi.endpoints;

const InventorySubscriptions = () => {
  useListBatchesForNurseryQuery({ organizationId, nurseryId: facilityId });
  useListInventoryPlanningSpeciesAvailableQuery(organizationId);
  useGetNurserySummaryQuery(facilityId);
  useGetSpeciesSummaryQuery(speciesId);
  useGetSpeciesSummaryQuery(speciesId + 1);
  useGetOrganizationNurserySummaryQuery(organizationId);
  return null;
};

const initialFetches = { batches: 1, planning: 1, facility: 1, species: 1, otherSpecies: 1, organization: 1 };
const refreshedFetches = { batches: 2, planning: 2, facility: 2, species: 2, otherSpecies: 2, organization: 2 };

const watchInventory = async () => {
  const fetches = { batches: 0, planning: 0, facility: 0, species: 0, otherSpecies: 0, organization: 0 };
  const summary = (name: keyof typeof fetches) => () => {
    fetches[name]++;
    return HttpResponse.json({ status: 'ok', summary: {} });
  };
  server.use(
    http.post('/api/v1/search', async ({ request }) => {
      const { prefix } = (await request.json()) as { prefix: string };
      if (prefix === 'batches') {
        fetches.batches++;
      } else if (prefix === 'species') {
        fetches.planning++;
      }
      return HttpResponse.json({ results: [] });
    }),
    http.get(`/api/v1/nursery/facilities/${facilityId}/summary`, summary('facility')),
    http.get(`/api/v1/nursery/species/${speciesId}/summary`, summary('species')),
    http.get(`/api/v1/nursery/species/${speciesId + 1}/summary`, summary('otherSpecies')),
    http.get('/api/v1/nursery/summary', summary('organization'))
  );
  const { store } = renderWithProviders(<InventorySubscriptions />);
  await waitFor(() => expect(fetches).toEqual(initialFetches));
  const settleQueries = () => Promise.all(store.dispatch(batchesApi.util.getRunningQueriesThunk()));
  await act(async () => {
    await settleQueries();
  });
  return { fetches, store, settleQueries };
};

describe('nursery inventory cache invalidation', () => {
  it('refreshes inventory lists and summaries when a batch is deleted', async () => {
    server.use(http.delete('/api/v1/nursery/batches/7', () => HttpResponse.json({ status: 'ok' })));
    const { fetches, store, settleQueries } = await watchInventory();

    await act(async () => {
      await store.dispatch(deleteBatch.initiate(7)).unwrap();
      await settleQueries();
    });

    expect(fetches).toEqual(refreshedFetches);
  });

  it('refreshes planning and summaries for a transfer without refetching other species', async () => {
    server.use(
      http.post('/api/v2/seedbank/accessions/42/transfers/nursery', () =>
        HttpResponse.json({ status: 'ok', batch: buildBatch({ facilityId, speciesId }) })
      )
    );
    const { fetches, store, settleQueries } = await watchInventory();

    await act(async () => {
      await store
        .dispatch(
          accessionsApi.endpoints.createNurseryTransferWithdrawal.initiate({
            accessionId: 42,
            createNurseryTransferRequestPayload: {
              activeGrowthQuantity: 0,
              date: '2026-12-29',
              destinationFacilityId: facilityId,
              germinatingQuantity: 0,
              readyQuantity: 1,
            },
          })
        )
        .unwrap();
      await settleQueries();
    });

    expect(fetches).toEqual({ ...refreshedFetches, otherSpecies: 1 });
  });

  it('refreshes inventory when the upload is first observed as Completed, not on receipt or failure', async () => {
    const uploadId = 70;
    const invalidUploadId = 71;
    const statusResponse = (id: number, status: string, finished: boolean) =>
      HttpResponse.json({ status: 'ok', details: { id, status, finished } });
    server.use(
      http.post(uploadsUrl, () => HttpResponse.json({ status: 'ok', id: uploadId })),
      http.get(`${uploadsUrl}/${uploadId}`, () => statusResponse(uploadId, 'Processing', false)),
      http.get(`${uploadsUrl}/${invalidUploadId}`, () => statusResponse(invalidUploadId, 'Invalid', true))
    );
    const { fetches, store, settleQueries } = await watchInventory();
    const poll = async (id: number) => {
      await act(async () => {
        await store.dispatch(getSeedlingBatchesListUploadStatus.initiate(id, { forceRefetch: true })).unwrap();
        await settleQueries();
      });
    };

    await act(async () => {
      await store.dispatch(uploadSeedlingBatchesList.initiate({ facilityId, body: { file: new Blob() } })).unwrap();
      await settleQueries();
    });
    expect(fetches).toEqual(initialFetches);

    await poll(uploadId);
    await poll(invalidUploadId);
    expect(fetches).toEqual(initialFetches);

    server.use(http.get(`${uploadsUrl}/${uploadId}`, () => statusResponse(uploadId, 'Completed', true)));
    await poll(uploadId);
    expect(fetches).toEqual(refreshedFetches);
    await poll(uploadId);
    expect(fetches).toEqual(refreshedFetches);
  });
});
