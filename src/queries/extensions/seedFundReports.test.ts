import { describe, expect, it } from '@rstest/core';
import { HttpResponse, http } from 'msw/http';

import { api as projectsApi } from 'src/queries/generated/projects';
import { api as reportsApi } from 'src/queries/generated/seedFundReports';
import { makeStore } from 'src/redux/store';
import { server } from 'src/test-utils/msw/server';

describe('Seed Fund report cache invalidation', () => {
  it('updates draft report names after rename and only refreshes report lists after deletion', async () => {
    const projectId = 4;
    const organizationId = 7;
    const projectUrl = `/api/v1/projects/${projectId}`;
    const reportsUrl = '/api/v1/reports';
    const draft = { id: 1, projectId, status: 'In Progress', projectName: 'Original' };
    const submitted = { id: 2, projectId, status: 'Submitted', projectName: 'Original' };
    const unrelated = { id: 3, projectId: 5, status: 'In Progress', projectName: 'Other project' };
    const organizationReport = { id: 4, status: 'New' };
    const fetches = { list: 0, emptyList: 0, draft: 0, submitted: 0, unrelated: 0, organization: 0 };
    let deleted = false;
    server.use(
      http.get(reportsUrl, ({ request }) => {
        if (new URL(request.url).searchParams.get('organizationId') !== String(organizationId)) {
          fetches.emptyList++;
          return HttpResponse.json({ status: 'ok', reports: [] });
        }
        fetches.list++;
        return HttpResponse.json({ status: 'ok', reports: deleted ? [submitted] : [draft, submitted] });
      }),
      http.get(`${reportsUrl}/${draft.id}`, () => {
        fetches.draft++;
        return deleted
          ? HttpResponse.json({ status: 'error' }, { status: 404 })
          : HttpResponse.json({ status: 'ok', report: draft });
      }),
      http.get(`${reportsUrl}/${submitted.id}`, () => {
        fetches.submitted++;
        return HttpResponse.json({ status: 'ok', report: submitted });
      }),
      http.get(`${reportsUrl}/${unrelated.id}`, () => {
        fetches.unrelated++;
        return HttpResponse.json({ status: 'ok', report: unrelated });
      }),
      http.get(`${reportsUrl}/${organizationReport.id}`, () => {
        fetches.organization++;
        return HttpResponse.json({ status: 'ok', report: organizationReport });
      }),
      http.put(projectUrl, () => {
        draft.projectName = 'Renamed';
        return HttpResponse.json({ status: 'ok' });
      }),
      http.delete(projectUrl, () => {
        deleted = true;
        return HttpResponse.json({ status: 'ok' });
      })
    );
    const store = makeStore();
    const { getReport, listReports } = reportsApi.endpoints;
    const { deleteProject, updateProject } = projectsApi.endpoints;
    const awaitRefetches = () => Promise.all(store.dispatch(reportsApi.util.getRunningQueriesThunk()));
    const reportList = () => listReports.select(organizationId)(store.getState()).data?.reports;
    await Promise.all([
      ...[draft, submitted, unrelated, organizationReport].map(({ id }) =>
        store.dispatch(getReport.initiate(id)).unwrap()
      ),
      store.dispatch(listReports.initiate(organizationId)).unwrap(),
      store.dispatch(listReports.initiate(organizationId + 1)).unwrap(),
    ]);

    await store
      .dispatch(updateProject.initiate({ id: projectId, updateProjectRequestPayload: { name: 'Renamed' } }))
      .unwrap();
    await awaitRefetches();
    expect(getReport.select(draft.id)(store.getState()).data?.report.projectName).toBe('Renamed');
    expect(reportList()?.map(({ projectName }) => projectName)).toEqual(['Renamed', 'Original']);

    await store.dispatch(deleteProject.initiate(projectId)).unwrap();
    await awaitRefetches();
    expect(reportList()?.map(({ id }) => id)).toEqual([submitted.id]);
    expect(fetches).toEqual({ list: 3, emptyList: 3, draft: 2, submitted: 1, unrelated: 1, organization: 1 });
  });
});
