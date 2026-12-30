import { describe, expect, it } from '@rstest/core';
import { HttpResponse, http } from 'msw/http';

import { api } from 'src/queries/generated/facilities';
import { api as organizationsApi } from 'src/queries/generated/organizations';
import { facilitiesSearchApi } from 'src/queries/search/facilities';
import { makeStore } from 'src/redux/store';
import { server } from 'src/test-utils/msw/server';

describe('facility cache invalidation', () => {
  it('refreshes the facility list, affected detail, and organization after each facility write', async () => {
    const facilityId = 7;
    const organizationId = 1;
    const url = '/api/v1/facilities';
    const facilityUrl = `${url}/${facilityId}`;
    const org = { organizationId, depth: 'Facility' } as const;
    const search = { organizationId, type: 'Seed Bank' } as const;
    const fetches = { facilities: 0, facility: 0, organization: 0, otherOrganization: 0, organizations: 0 };
    let facilities: { id: number; name: string; connectionState: string }[] = [];
    server.use(
      http.post('/api/v1/search', () =>
        HttpResponse.json({
          results: facilities.map(({ id, name }) => ({
            id,
            name,
            organization_id: String(organizationId),
            type: search.type,
          })),
        })
      ),
      http.get(url, () => {
        fetches.facilities++;
        return HttpResponse.json({ status: 'ok', facilities });
      }),
      http.get(facilityUrl, () => {
        fetches.facility++;
        return facilities.length
          ? HttpResponse.json({ status: 'ok', facility: facilities[0] })
          : HttpResponse.json({ status: 'error' }, { status: 404 });
      }),
      http.get('/api/v1/organizations/1', () => {
        fetches.organization++;
        return HttpResponse.json({ status: 'ok', organization: { id: organizationId, facilities } });
      }),
      http.get('/api/v1/organizations/2', () => {
        fetches.otherOrganization++;
        return HttpResponse.json({ status: 'ok', organization: { id: 2, facilities: [{ id: 8 }] } });
      }),
      http.get('/api/v1/organizations', () => {
        fetches.organizations++;
        return HttpResponse.json({ status: 'ok', organizations: [{ id: organizationId, facilities }, { id: 2 }] });
      }),
      http.post(url, () => {
        facilities = [{ id: facilityId, name: 'New', connectionState: 'Connected' }];
        return HttpResponse.json({ status: 'ok', id: facilityId });
      }),
      http.put(facilityUrl, () => {
        facilities[0].name = 'Renamed';
        return HttpResponse.json({ status: 'ok' });
      }),
      http.post(`${facilityUrl}/configured`, () => {
        facilities[0].connectionState = 'Configured';
        return HttpResponse.json({ status: 'ok' });
      })
    );
    const store = makeStore();
    const { getFacility, listAllFacilities, createFacility, updateFacility, postConfigured } = api.endpoints;
    const { getOrganization, listOrganizations } = organizationsApi.endpoints;
    const { searchFacilities } = facilitiesSearchApi.endpoints;
    const awaitRefetches = () => Promise.all(store.dispatch(api.util.getRunningQueriesThunk()));
    const facility = () => getFacility.select(facilityId)(store.getState()).data?.facility;
    const searchNames = () =>
      searchFacilities
        .select(search)(store.getState())
        .data?.map(({ name }) => name);
    await Promise.all([
      store.dispatch(listAllFacilities.initiate()).unwrap(),
      store.dispatch(getFacility.initiate(facilityId)),
      store.dispatch(getOrganization.initiate(org)).unwrap(),
      store.dispatch(getOrganization.initiate({ ...org, organizationId: 2 })).unwrap(),
      store.dispatch(listOrganizations.initiate('Facility')).unwrap(),
      store.dispatch(searchFacilities.initiate(search)).unwrap(),
    ]);
    expect(searchNames()).toEqual([]);

    await store.dispatch(createFacility.initiate({ organizationId, name: 'New', type: 'Seed Bank' })).unwrap();
    await awaitRefetches();
    expect(facility()?.name).toBe('New');
    expect(searchNames()).toEqual(['New']);

    await store
      .dispatch(updateFacility.initiate({ facilityId, updateFacilityRequestPayload: { name: 'Renamed' } }))
      .unwrap();
    await awaitRefetches();
    expect(facility()?.name).toBe('Renamed');
    expect(searchNames()).toEqual(['Renamed']);

    await store.dispatch(postConfigured.initiate(facilityId)).unwrap();
    await awaitRefetches();
    expect(facility()?.connectionState).toBe('Configured');
    expect(getOrganization.select(org)(store.getState()).data?.organization.facilities?.[0]?.connectionState).toBe(
      'Configured'
    );
    expect(listAllFacilities.select()(store.getState()).data?.facilities[0]?.connectionState).toBe('Configured');
    expect(fetches).toEqual({ facilities: 4, facility: 4, organization: 4, otherOrganization: 1, organizations: 4 });
  });
});
