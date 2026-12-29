import { describe, expect, it } from '@rstest/core';
import { HttpResponse, http } from 'msw/http';

import { api as accessionsApi } from 'src/queries/generated/accessionsV2';
import { api as batchesApi } from 'src/queries/generated/nurseryBatches';
import { api as speciesApi } from 'src/queries/generated/species';
import { QueryTagTypes } from 'src/queries/tags';
import { makeStore } from 'src/redux/store';
import { server } from 'src/test-utils/msw/server';

const accessions = {
  url: '/api/v2/seedbank/accessions/uploads',
  query: accessionsApi.endpoints.getAccessionsListUploadStatus,
  resolve: accessionsApi.endpoints.resolveAccessionsListUpload,
  cancel: accessionsApi.endpoints.deleteAccessionsListUpload,
};
const species = {
  url: '/api/v1/species/uploads',
  query: speciesApi.endpoints.getSpeciesListUploadStatus,
  resolve: speciesApi.endpoints.resolveSpeciesListUpload,
  cancel: speciesApi.endpoints.deleteSpeciesListUpload,
};
const nurseryUrl = '/api/v1/nursery/batches/uploads';
const payload = (id: number, status: string) =>
  HttpResponse.json({ status: 'ok', details: { id, status, finished: false } });
const success = () => HttpResponse.json({ status: 'ok' });

describe('import status cache invalidation', () => {
  it.each([
    { name: 'accessions', ...accessions },
    { name: 'species', ...species },
  ])(
    'refreshes only the resolved $name upload and does not refetch cancelled status',
    async ({ url, query, resolve, cancel }) => {
      const id = 2;
      const otherId = 3;
      let resolved = false;
      let cancelled = false;
      const requests = { target: 0, other: 0 };
      server.use(
        http.get(`${url}/${id}`, () => {
          requests.target++;
          return payload(id, resolved ? 'Processing' : 'Awaiting User Action');
        }),
        http.get(`${url}/${otherId}`, () => {
          requests.other++;
          return cancelled
            ? HttpResponse.json({ status: 'error' }, { status: 404 })
            : payload(otherId, 'Awaiting User Action');
        }),
        http.post(`${url}/${id}/resolve`, () => {
          resolved = true;
          return success();
        }),
        http.delete(`${url}/${otherId}`, () => {
          cancelled = true;
          return success();
        })
      );
      const store = makeStore();
      await Promise.all([
        store.dispatch(query.initiate(id)).unwrap(),
        store.dispatch(query.initiate(otherId)).unwrap(),
      ]);

      await store
        .dispatch(resolve.initiate({ uploadId: id, resolveUploadRequestPayload: { overwriteExisting: true } }))
        .unwrap();
      await Promise.all(store.dispatch(accessionsApi.util.getRunningQueriesThunk()));
      expect(query.select(id)(store.getState()).data?.details.status).toBe('Processing');

      await store.dispatch(cancel.initiate(otherId)).unwrap();
      await Promise.all(store.dispatch(accessionsApi.util.getRunningQueriesThunk()));
      expect(requests).toEqual({ target: 2, other: 1 });
    }
  );

  it('can invalidate a single nursery upload even when its previous query failed', async () => {
    const { getSeedlingBatchesListUploadStatus } = batchesApi.endpoints;
    const store = makeStore();
    const requests: number[] = [];
    let ready = false;
    server.use(
      http.get(`${nurseryUrl}/:id`, ({ params }) => {
        const id = Number(params.id);
        requests.push(id);
        return id === 2 && !ready ? HttpResponse.json({ status: 'error' }, { status: 404 }) : payload(id, 'Processing');
      })
    );
    await store.dispatch(getSeedlingBatchesListUploadStatus.initiate(3)).unwrap();
    await expect(store.dispatch(getSeedlingBatchesListUploadStatus.initiate(2)).unwrap()).rejects.toMatchObject({
      status: 404,
    });
    ready = true;
    store.dispatch(batchesApi.util.invalidateTags([{ type: QueryTagTypes.UploadStatus, id: 2 }]));
    await Promise.all(store.dispatch(batchesApi.util.getRunningQueriesThunk()));
    expect(getSeedlingBatchesListUploadStatus.select(2)(store.getState()).data?.details.status).toBe('Processing');
    expect(requests).toEqual([3, 2, 2]);
  });
});
