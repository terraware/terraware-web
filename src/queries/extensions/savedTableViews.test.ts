import { describe, expect, it } from '@rstest/core';
import { waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import { api } from 'src/queries/generated/savedTableViews';
import { makeStore } from 'src/redux/store';
import { server } from 'src/test-utils/msw/server';

const url = '/api/v1/users/me/savedTableViews';
const viewId = 9;
const scope = { tableName: 'species', organizationId: 1 };
const unrelated = { ...scope, organizationId: 2 };
const { deleteSavedTableView, getSavedTableView, listSavedTableViews, updateSavedTableView } = api.endpoints;
const success = () => HttpResponse.json({ status: 'ok' });

describe('saved view cache invalidation', () => {
  it.each(['list', 'detail', 'unknown'] as const)('refreshes lists after deletion with %s scope', async (source) => {
    const store = makeStore();
    let name = 'Original';
    let deleted = false;
    const view = () => ({ id: viewId, ...scope, name, settings: {} });
    const requests = { list: 0, otherList: 0, detail: 0 };
    server.use(
      http.get(url, ({ request }) => {
        const isTarget = new URL(request.url).searchParams.get('organizationId') === '1';
        requests[isTarget ? 'list' : 'otherList']++;
        const views = isTarget && source === 'list' && !deleted ? [view()] : [];
        return HttpResponse.json({ status: 'ok', views });
      }),
      http.get(`${url}/${viewId}`, () => {
        requests.detail++;
        return source === 'unknown' || deleted
          ? HttpResponse.json({ status: 'error' }, { status: 404 })
          : HttpResponse.json({ status: 'ok', view: view() });
      }),
      http.patch(`${url}/${viewId}`, () => {
        name = 'Renamed';
        return success();
      }),
      http.delete(`${url}/${viewId}`, () => {
        deleted = true;
        return success();
      })
    );
    await Promise.all([
      store.dispatch(listSavedTableViews.initiate(scope)).unwrap(),
      store.dispatch(listSavedTableViews.initiate(unrelated)).unwrap(),
      store.dispatch(getSavedTableView.initiate(viewId)),
    ]);
    if (source === 'detail') {
      await store
        .dispatch(
          updateSavedTableView.initiate({ id: viewId, updateSavedTableViewRequestPayload: { name: 'Renamed' } })
        )
        .unwrap();
      await Promise.all(store.dispatch(api.util.getRunningQueriesThunk()));
      expect(getSavedTableView.select(viewId)(store.getState()).data?.view.name).toBe('Renamed');
    }

    await store.dispatch(deleteSavedTableView.initiate(viewId)).unwrap();
    await waitFor(() =>
      expect(requests).toEqual({
        list: 2,
        otherList: source === 'unknown' ? 2 : 1,
        detail: source === 'detail' ? 2 : 1,
      })
    );
    await Promise.all(store.dispatch(api.util.getRunningQueriesThunk()));
    expect(listSavedTableViews.select(scope)(store.getState()).data?.views).toEqual([]);
  });
});
