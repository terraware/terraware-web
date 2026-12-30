import { describe, expect, it } from '@rstest/core';
import { act, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import { api as featuresApi } from 'src/queries/generated/organizationFeatures';
import { api as modulesApi } from 'src/queries/generated/projectModules';
import { useListProjectIdsWithModulesQuery } from 'src/queries/search/modules';
import { useGetModuleProjectsQuery } from 'src/queries/search/projectModules';
import { renderWithProviders, server } from 'src/test-utils';

const projectId = 7;
const otherProjectId = 8;
const moduleId = 3;
const organizationId = 2;
const association = { projectId, moduleId };
const otherAssociation = { projectId: otherProjectId, moduleId };
const projectModulesUrl = `/api/v1/accelerator/projects/${projectId}/modules`;
const otherProjectModulesUrl = `/api/v1/accelerator/projects/${otherProjectId}/modules`;
const associationUrl = `${projectModulesUrl}/${moduleId}`;
const { deleteProjectModule, getProjectModule, listProjectModules, updateProjectModule } = modulesApi.endpoints;
const { listOrganizationFeatures } = featuresApi.endpoints;

const ModuleLists = () => {
  useGetModuleProjectsQuery({ moduleId });
  useListProjectIdsWithModulesQuery(organizationId);
  return null;
};

describe('project module cache invalidation', () => {
  it('refreshes affected module lists and availability on assign and removal without refetching the deleted detail', async () => {
    let assigned = false;
    const fetches = { detail: 0, list: 0, otherDetail: 0, otherList: 0, features: 0, global: 0, reverse: 0 };
    const module = {
      id: moduleId,
      startDate: '2027-01-01',
      endDate: '2027-06-30',
      title: 'Restoration',
      name: 'Module',
      eventDescriptions: {},
      isActive: true,
    };
    server.use(
      http.get(associationUrl, () => {
        fetches.detail++;
        return assigned
          ? HttpResponse.json({ status: 'ok', module })
          : HttpResponse.json({ status: 'error' }, { status: 404 });
      }),
      http.get(projectModulesUrl, () => {
        fetches.list++;
        return HttpResponse.json({ status: 'ok', modules: assigned ? [module] : [] });
      }),
      http.get(`${otherProjectModulesUrl}/${moduleId}`, () => {
        fetches.otherDetail++;
        return HttpResponse.json({ status: 'ok', module });
      }),
      http.get(otherProjectModulesUrl, () => {
        fetches.otherList++;
        return HttpResponse.json({ status: 'ok', modules: [module] });
      }),
      http.get(`/api/v1/organizations/${organizationId}/features`, () => {
        fetches.features++;
        const available = { enabled: assigned, projectIds: assigned ? [projectId] : [] };
        return HttpResponse.json({ status: 'ok', modules: available, deliverables: available });
      }),
      http.post('/api/v1/search', async ({ request }) => {
        const { prefix } = (await request.json()) as { prefix: string };
        if (prefix === 'modules') {
          fetches.reverse++;
        } else if (prefix === 'projects') {
          fetches.global++;
        }
        return HttpResponse.json({ status: 'ok', results: [] });
      }),
      http.put(associationUrl, () => {
        assigned = true;
        return HttpResponse.json({ status: 'ok' });
      }),
      http.delete(associationUrl, () => {
        assigned = false;
        return HttpResponse.json({ status: 'ok' });
      })
    );
    const { store } = renderWithProviders(<ModuleLists />);
    await waitFor(() => expect([fetches.global, fetches.reverse]).toEqual([1, 1]));
    const selectedFeatures = () => listOrganizationFeatures.select(organizationId)(store.getState()).data;
    const awaitRefetches = () => Promise.all(store.dispatch(modulesApi.util.getRunningQueriesThunk()));
    await act(async () => {
      await expect(store.dispatch(getProjectModule.initiate(association)).unwrap()).rejects.toMatchObject({
        status: 404,
      });
      await Promise.all([
        store.dispatch(listProjectModules.initiate(projectId)).unwrap(),
        store.dispatch(listProjectModules.initiate(otherProjectId)).unwrap(),
        store.dispatch(getProjectModule.initiate(otherAssociation)).unwrap(),
        store.dispatch(listOrganizationFeatures.initiate(organizationId)).unwrap(),
      ]);
      await awaitRefetches();
    });
    expect(listProjectModules.select(projectId)(store.getState()).data?.modules).toEqual([]);
    expect(selectedFeatures()?.modules).toEqual({ enabled: false, projectIds: [] });

    await act(async () => {
      await store
        .dispatch(
          updateProjectModule.initiate({
            ...association,
            updateProjectModuleRequestPayload: {
              title: module.title,
              startDate: module.startDate,
              endDate: module.endDate,
            },
          })
        )
        .unwrap();
      await awaitRefetches();
    });
    expect(getProjectModule.select(association)(store.getState()).data?.module).toEqual(module);
    expect(listProjectModules.select(projectId)(store.getState()).data?.modules).toEqual([module]);
    expect(selectedFeatures()?.modules).toEqual({ enabled: true, projectIds: [projectId] });

    await act(async () => {
      await store.dispatch(deleteProjectModule.initiate(association)).unwrap();
      await awaitRefetches();
    });
    expect(listProjectModules.select(projectId)(store.getState()).data?.modules).toEqual([]);
    expect(selectedFeatures()?.modules).toEqual({ enabled: false, projectIds: [] });
    expect(fetches).toEqual({ detail: 2, list: 3, otherDetail: 1, otherList: 1, features: 3, global: 3, reverse: 3 });
  });
});
