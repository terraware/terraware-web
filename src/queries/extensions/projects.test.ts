import { describe, expect, it } from '@rstest/core';
import { HttpResponse, http } from 'msw/http';

import { api as accessionsApi } from 'src/queries/generated/accessionsV2';
import { api as draftSitesApi } from 'src/queries/generated/draftPlantingSites';
import { api as batchesApi } from 'src/queries/generated/nurseryBatches';
import { api as sitesApi } from 'src/queries/generated/plantingSites';
import { api } from 'src/queries/generated/projects';
import { draftPlantingSitesSearchApi } from 'src/queries/search/draftPlantingSites';
import { makeStore } from 'src/redux/store';
import { server } from 'src/test-utils/msw/server';

describe('project deletion cache invalidation', () => {
  it('refreshes surviving assigned entities and lists without refetching the deleted project', async () => {
    const projectId = 7;
    const { getAccession } = accessionsApi.endpoints;
    const { getBatch } = batchesApi.endpoints;
    const { getPlantingSite, listPlantingSites } = sitesApi.endpoints;
    const { getDraftPlantingSite } = draftSitesApi.endpoints;
    const { deleteProject, getProject } = api.endpoints;
    const { countDraftPlantingSites } = draftPlantingSitesSearchApi.endpoints;
    const store = makeStore();
    let deleted = false;
    const assigned = () => ({ id: 1, projectId: deleted ? undefined : projectId });
    const fetches = { project: 0, otherAccession: 0, sites: 0, drafts: 0 };
    server.use(
      http.get('/api/v2/seedbank/accessions/1', () => HttpResponse.json({ status: 'ok', accession: assigned() })),
      http.get('/api/v2/seedbank/accessions/2', () => {
        fetches.otherAccession++;
        return HttpResponse.json({ status: 'ok', accession: { id: 2, projectId: projectId + 1 } });
      }),
      http.get('/api/v1/nursery/batches/1', () => HttpResponse.json({ status: 'ok', batch: assigned() })),
      http.get('/api/v1/tracking/sites/1', () => HttpResponse.json({ status: 'ok', site: assigned() })),
      http.get('/api/v1/tracking/draftSites/1', () => HttpResponse.json({ status: 'ok', site: assigned() })),
      http.get('/api/v1/tracking/sites', () => {
        fetches.sites++;
        return HttpResponse.json({ status: 'ok', sites: [] });
      }),
      http.post('/api/v1/search/count', () => {
        fetches.drafts++;
        return HttpResponse.json({ status: 'ok', count: 0 });
      }),
      http.get(`/api/v1/projects/${projectId}`, () => {
        fetches.project++;
        return deleted
          ? HttpResponse.json({ status: 'error' }, { status: 404 })
          : HttpResponse.json({ status: 'ok', project: { id: projectId } });
      }),
      http.delete(`/api/v1/projects/${projectId}`, () => {
        deleted = true;
        return HttpResponse.json({ status: 'ok' });
      })
    );

    const assignments = () => [
      getAccession.select(1)(store.getState()).data?.accession?.projectId,
      getBatch.select(1)(store.getState()).data?.batch?.projectId,
      getPlantingSite.select({ id: 1 })(store.getState()).data?.site?.projectId,
      getDraftPlantingSite.select(1)(store.getState()).data?.site?.projectId,
    ];
    await Promise.all([
      store.dispatch(getAccession.initiate(1)).unwrap(),
      store.dispatch(getAccession.initiate(2)).unwrap(),
      store.dispatch(getBatch.initiate(1)).unwrap(),
      store.dispatch(getPlantingSite.initiate({ id: 1 })).unwrap(),
      store.dispatch(getDraftPlantingSite.initiate(1)).unwrap(),
      store.dispatch(listPlantingSites.initiate({ organizationId: 1 })).unwrap(),
      store.dispatch(countDraftPlantingSites.initiate(1)).unwrap(),
      store.dispatch(getProject.initiate(projectId)).unwrap(),
    ]);
    expect(assignments()).toEqual([projectId, projectId, projectId, projectId]);

    await store.dispatch(deleteProject.initiate(projectId)).unwrap();
    await Promise.all(store.dispatch(api.util.getRunningQueriesThunk()));

    expect(assignments()).toEqual([undefined, undefined, undefined, undefined]);
    expect(fetches).toEqual({ project: 1, otherAccession: 1, sites: 2, drafts: 2 });
  });
});
