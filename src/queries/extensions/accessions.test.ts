import { describe, expect, it } from '@rstest/core';
import { waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import { api as accessionsV1Api } from 'src/queries/generated/accessionsV1';
import { api as accessionsV2Api } from 'src/queries/generated/accessionsV2';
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
