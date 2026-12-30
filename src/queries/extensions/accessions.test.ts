import { describe, expect, it } from '@rstest/core';
import { waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import { api as accessionsV1Api } from 'src/queries/generated/accessionsV1';
import { api as accessionsV2Api } from 'src/queries/generated/accessionsV2';
import { api as facilitiesApi } from 'src/queries/generated/facilities';
import { api as seedBankSummaryApi } from 'src/queries/generated/seedBankSummary';
import { makeStore } from 'src/redux/store';
import { server } from 'src/test-utils/msw/server';

const id = 42;
const v1Url = `/api/v1/seedbank/accessions/${id}`;
const v2Url = `/api/v2/seedbank/accessions/${id}`;
const { getAccessionHistory, checkIn, listPhotos, getPhoto, uploadPhoto, deletePhoto } = accessionsV1Api.endpoints;
const { createWithdrawal, getAccession } = accessionsV2Api.endpoints;
const success = () => HttpResponse.json({ status: 'ok' });

describe('accession cache invalidation', () => {
  it('refreshes sub-location counts for accession writes and both facilities when an accession moves', async () => {
    const store = makeStore();
    const { createAccession, updateAccession } = accessionsV2Api.endpoints;
    const { deleteApiV1SeedbankAccessionsById: deleteAccession } = accessionsV1Api.endpoints;
    const { getSubLocation, listSubLocations } = facilitiesApi.endpoints;
    const counts = new Map([
      [1, 0],
      [2, 0],
      [3, 0],
    ]);
    const listFetches: number[] = [];
    const detailFetches: number[] = [];
    let facilityId = 1;
    const location = (locationFacilityId: number) => ({
      id: locationFacilityId,
      facilityId: locationFacilityId,
      name: 'Storage',
      activeAccessions: counts.get(locationFacilityId),
    });
    const accessionResult = () => HttpResponse.json({ status: 'ok', accession: { id, facilityId } });
    server.use(
      http.get('/api/v1/facilities/:facilityId/subLocations', ({ params }) => {
        const lookupId = Number(params.facilityId);
        listFetches.push(lookupId);
        return HttpResponse.json({ status: 'ok', subLocations: lookupId === 3 ? [] : [location(lookupId)] });
      }),
      http.get('/api/v1/facilities/:facilityId/subLocations/:subLocationId', ({ params }) => {
        const lookupId = Number(params.facilityId);
        detailFetches.push(lookupId);
        return HttpResponse.json({ status: 'ok', subLocation: location(lookupId) });
      }),
      http.get(v2Url, accessionResult),
      http.post('/api/v2/seedbank/accessions', accessionResult),
      http.post(`${v1Url}/checkIn`, () => {
        counts.set(1, 1);
        return accessionResult();
      }),
      http.put(v2Url, () => {
        facilityId = 2;
        counts.set(1, 0);
        counts.set(2, 1);
        return accessionResult();
      }),
      http.delete(v1Url, () => {
        counts.set(2, 0);
        return success();
      })
    );
    const locationArg = (seedBankId: number) => ({ facilityId: seedBankId, subLocationId: seedBankId });
    const finished = () => Promise.all(store.dispatch(facilitiesApi.util.getRunningQueriesThunk()));
    const detailCount = (seedBankId: number) =>
      getSubLocation.select(locationArg(seedBankId))(store.getState()).data?.subLocation.activeAccessions;
    const listCount = (seedBankId: number) =>
      listSubLocations.select(seedBankId)(store.getState()).data?.subLocations[0]?.activeAccessions;
    await Promise.all(
      [1, 2, 3].flatMap((seedBankId) => [
        store.dispatch(listSubLocations.initiate(seedBankId)).unwrap(),
        store.dispatch(getSubLocation.initiate(locationArg(seedBankId))).unwrap(),
      ])
    );
    await store.dispatch(getAccession.initiate(id)).unwrap();

    await store.dispatch(createAccession.initiate({ facilityId: 1 })).unwrap();
    await finished();
    expect(listFetches.filter((value) => value === 1)).toHaveLength(2);
    expect(detailFetches.filter((value) => value === 1)).toHaveLength(2);
    await store.dispatch(checkIn.initiate(id)).unwrap();
    await finished();
    expect([listCount(1), detailCount(1)]).toEqual([1, 1]);

    await store.dispatch(updateAccession.initiate({ id, updateAccessionRequestPayloadV2: { facilityId: 2 } })).unwrap();
    await waitFor(() => expect([listCount(1), detailCount(1), listCount(2), detailCount(2)]).toEqual([0, 0, 1, 1]));

    await store.dispatch(deleteAccession.initiate(id)).unwrap();
    await waitFor(() => expect([listCount(2), detailCount(2)]).toEqual([0, 0]));
    expect(listFetches.toSorted()).toEqual([1, 1, 1, 1, 2, 2, 2, 3]);
    expect(detailFetches.toSorted()).toEqual(listFetches.toSorted());
  });

  it('refreshes sub-location counts only after a bulk overwrite is observed to complete', async () => {
    const store = makeStore();
    const { getAccessionsListUploadStatus } = accessionsV2Api.endpoints;
    const { listSubLocations } = facilitiesApi.endpoints;
    let completed = false;
    let fetches = 0;
    server.use(
      http.get('/api/v1/facilities/1/subLocations', () => {
        fetches++;
        return HttpResponse.json({ status: 'ok', subLocations: [] });
      }),
      http.get('/api/v2/seedbank/accessions/uploads/7', () =>
        HttpResponse.json({
          status: 'ok',
          details: { id: 7, finished: completed, status: completed ? 'Completed' : 'Processing' },
        })
      )
    );
    await store.dispatch(listSubLocations.initiate(1)).unwrap();
    const upload = store.dispatch(getAccessionsListUploadStatus.initiate(7));
    await upload.unwrap();
    expect(fetches).toBe(1);
    completed = true;
    await upload.refetch().unwrap();
    await Promise.all(store.dispatch(accessionsV2Api.util.getRunningQueriesThunk()));
    expect(fetches).toBe(2);
    await upload.refetch().unwrap();
    expect(fetches).toBe(2);
  });

  it('refreshes history after check-in and a withdrawal even if the previous result was failed or empty', async () => {
    const historyUrl = `${v1Url}/history`;
    server.use(
      http.get(historyUrl, () => HttpResponse.json({ status: 'error' }, { status: 404 })),
      http.post(`${v1Url}/checkIn`, success),
      http.post(`${v2Url}/withdrawals`, success)
    );
    const store = makeStore();
    await expect(store.dispatch(getAccessionHistory.initiate(id)).unwrap()).rejects.toMatchObject({ status: 404 });

    server.use(http.get(historyUrl, () => HttpResponse.json({ status: 'ok', history: [] })));
    await store.dispatch(checkIn.initiate(id)).unwrap();
    await waitFor(() => expect(getAccessionHistory.select(id)(store.getState()).data?.history).toEqual([]));

    const withdrawal = { type: 'Withdrawal', date: '2026-12-29', description: 'Withdrew seeds' };
    server.use(http.get(historyUrl, () => HttpResponse.json({ status: 'ok', history: [withdrawal] })));
    await store
      .dispatch(
        createWithdrawal.initiate({
          accessionId: id,
          createWithdrawalRequestPayload: { withdrawnQuantity: { quantity: 1, units: 'Seeds' } },
        })
      )
      .unwrap();
    await waitFor(() => expect(getAccessionHistory.select(id)(store.getState()).data?.history).toEqual([withdrawal]));
  });

  it.each(['upload', 'delete'] as const)('refreshes only affected photo queries on %s', async (action) => {
    const photoFilename = 'photo.jpg';
    const otherFilename = 'other.jpg';
    const photosUrl = `${v1Url}/photos`;
    const photoUrl = `${photosUrl}/${photoFilename}`;
    const fetches = { list: 0, accession: 0, photo: 0, otherPhoto: 0, summary: 0, history: 0 };
    const reply =
      (key: keyof typeof fetches, payload: object = {}) =>
      () => {
        fetches[key]++;
        return HttpResponse.json({ status: 'ok', ...payload });
      };
    server.use(
      http.get(photosUrl, reply('list', { photos: [] })),
      http.get(v2Url, reply('accession')),
      http.get(photoUrl, reply('photo')),
      http.get(`${photosUrl}/${otherFilename}`, reply('otherPhoto')),
      http.get('/api/v1/seedbank/summary', reply('summary')),
      http.get(`${v1Url}/history`, reply('history', { history: [] })),
      http.post(photoUrl, success),
      http.delete(photoUrl, success)
    );
    const store = makeStore();
    await Promise.all([
      store.dispatch(listPhotos.initiate(id)).unwrap(),
      store.dispatch(getAccession.initiate(id)).unwrap(),
      store.dispatch(getPhoto.initiate({ id, photoFilename, maxWidth: 100 })).unwrap(),
      store.dispatch(getPhoto.initiate({ id, photoFilename: otherFilename })).unwrap(),
      store.dispatch(seedBankSummaryApi.endpoints.getSeedBankSummary.initiate({ facilityId: 1 })).unwrap(),
      store.dispatch(getAccessionHistory.initiate(id)).unwrap(),
    ]);

    if (action === 'upload') {
      await store.dispatch(uploadPhoto.initiate({ id, photoFilename, body: { file: new Blob(['photo']) } })).unwrap();
    } else {
      await store.dispatch(deletePhoto.initiate({ id, photoFilename })).unwrap();
    }

    await waitFor(() =>
      expect(fetches).toEqual({
        list: 2,
        accession: 2,
        photo: action === 'upload' ? 2 : 1,
        otherPhoto: 1,
        summary: 1,
        history: 1,
      })
    );
  });
});
