import type { RootState } from 'src/redux/store';

import { api } from '../generated/savedTableViews';
import { QueryTagTypes } from '../tags';

const listTagId = (tableName: string, organizationId?: number) => `${tableName}:${organizationId ?? 'global'}`;

const getViewListTagId = (state: RootState, id: number) => {
  const { getSavedTableView, listSavedTableViews } = api.endpoints;
  const args = api.util.selectCachedArgsForQuery(state, 'listSavedTableViews').find((arg) =>
    listSavedTableViews
      .select(arg)(state)
      .data?.views.some((view) => view.id === id)
  );
  const scope = args ?? getSavedTableView.select(id)(state).data?.view;
  return scope ? listTagId(scope.tableName, scope.organizationId) : 'LIST';
};

api.enhanceEndpoints({
  endpoints: {
    listSavedTableViews: {
      providesTags: (result, _error, { organizationId, tableName }) => [
        { type: QueryTagTypes.SavedTableViews, id: 'LIST' },
        { type: QueryTagTypes.SavedTableViews, id: listTagId(tableName, organizationId) },
        ...(result?.views.map((view) => ({ type: QueryTagTypes.SavedTableViews, id: view.id })) ?? []),
      ],
    },
    createSavedTableView: {
      invalidatesTags: (_result, _error, { organizationId, tableName }) => [
        { type: QueryTagTypes.SavedTableViews, id: listTagId(tableName, organizationId) },
      ],
    },
    updateSavedTableView: {
      invalidatesTags: (_result, _error, { id }) => [{ type: QueryTagTypes.SavedTableViews, id }],
    },
    getSavedTableView: {
      providesTags: (_result, _error, id) => [{ type: QueryTagTypes.SavedTableViews, id }],
    },
    deleteSavedTableView: {
      onQueryStarted: async (id, lifecycle) => {
        const listId = getViewListTagId(lifecycle.getState() as RootState, id);
        const result = await lifecycle.queryFulfilled.catch(() => undefined);
        if (result) {
          lifecycle.dispatch(api.util.invalidateTags([{ type: QueryTagTypes.SavedTableViews, id: listId }]));
        }
      },
    },
  },
});
