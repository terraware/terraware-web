import { describe, expect, it } from '@rstest/core';
import { HttpResponse, http } from 'msw/http';

import { api } from 'src/queries/generated/documentProducerDocuments';
import { makeStore } from 'src/redux/store';
import { server } from 'src/test-utils/msw/server';

const documentsUrl = '/api/v1/document-producer/documents';
const version = { documentId: 7, versionId: 3 };
const otherVersion = { ...version, versionId: 4 };
const wrongDocument = { ...version, documentId: 8 };
const versionUrl = ({ documentId, versionId }: typeof version) => `${documentsUrl}/${documentId}/versions/${versionId}`;
const { getDocumentHistory, getSavedDocumentVersion, updateSavedDocumentVersion } = api.endpoints;

describe('saved document version cache invalidation', () => {
  it.each([false, true])(
    'refreshes only the edited version and its history (initial error: %s)',
    async (initialError) => {
      let isSubmitted = false;
      const fetches = { edited: 0, otherVersion: 0, wrongDocument: 0, history: 0 };
      const savedVersion = {
        createdBy: 1,
        createdTime: '2026-12-20T00:00:00Z',
        name: 'December snapshot',
        maxVariableValueId: 1,
        variableManifestId: 1,
        versionId: version.versionId,
      };
      const notFound = () => HttpResponse.json({ status: 'error' }, { status: 404 });
      server.use(
        http.get(versionUrl(version), () => {
          fetches.edited++;
          return initialError && !isSubmitted
            ? notFound()
            : HttpResponse.json({ status: 'ok', version: { ...savedVersion, isSubmitted } });
        }),
        http.get(versionUrl(otherVersion), () => {
          fetches.otherVersion++;
          return HttpResponse.json({
            status: 'ok',
            version: { ...savedVersion, versionId: otherVersion.versionId, isSubmitted: false },
          });
        }),
        http.get(versionUrl(wrongDocument), () => {
          fetches.wrongDocument++;
          return notFound();
        }),
        http.get(`${documentsUrl}/${version.documentId}/history`, () => {
          fetches.history++;
          return HttpResponse.json({
            status: 'ok',
            history: [
              { ...savedVersion, isSubmitted, type: 'Saved' },
              { createdBy: 1, createdTime: '2026-12-01T00:00:00Z', type: 'Created' },
            ],
          });
        }),
        http.put(versionUrl(version), () => {
          isSubmitted = true;
          return HttpResponse.json({ status: 'ok' });
        })
      );
      const store = makeStore();
      const selectVersion = () => getSavedDocumentVersion.select(version)(store.getState());
      await Promise.all([
        store.dispatch(getSavedDocumentVersion.initiate(version)),
        store.dispatch(getSavedDocumentVersion.initiate(otherVersion)).unwrap(),
        store.dispatch(getSavedDocumentVersion.initiate(wrongDocument)),
        store.dispatch(getDocumentHistory.initiate(version.documentId)).unwrap(),
      ]);
      if (initialError) {
        expect(selectVersion().error).toMatchObject({ status: 404 });
      } else {
        expect(selectVersion().data?.version.isSubmitted).toBe(false);
      }

      await store
        .dispatch(
          updateSavedDocumentVersion.initiate({
            ...version,
            updateSavedDocumentVersionRequestPayload: { isSubmitted: true },
          })
        )
        .unwrap();
      await Promise.all(store.dispatch(api.util.getRunningQueriesThunk()));

      expect(selectVersion().data?.version.isSubmitted).toBe(true);
      expect(getDocumentHistory.select(version.documentId)(store.getState()).data?.history[0]).toMatchObject({
        type: 'Saved',
        isSubmitted: true,
      });
      expect(fetches).toEqual({ edited: 2, otherVersion: 1, wrongDocument: 1, history: 2 });
    }
  );
});
