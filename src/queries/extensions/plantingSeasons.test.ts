import { describe, expect, it } from '@rstest/core';
import { HttpResponse, http } from 'msw/http';

import { api } from 'src/queries/generated/plantingSeasons';
import { makeStore } from 'src/redux/store';
import { server } from 'src/test-utils/msw/server';

const plantingSeasonId = 42;
const scheduledPlantingDateId = 8;
const speciesId = 12;
const detail = { plantingSeasonId, scheduledPlantingDateId };
const unrelatedDetail = { plantingSeasonId, scheduledPlantingDateId: 9 };
const otherSeasonDetail = { plantingSeasonId: 43, scheduledPlantingDateId };
const seasonUrl = `/api/v1/planting-seasons/${plantingSeasonId}`;
const listUrl = `${seasonUrl}/scheduled-dates`;
const detailUrl = `${listUrl}/${scheduledPlantingDateId}`;
const success = () => HttpResponse.json({ status: 'ok' });
const {
  deleteScheduledPlantingDate,
  deleteSpeciesTarget,
  getScheduledPlantingDates,
  getSingleScheduledPlantingDate,
  updateScheduledPlantingDate,
  upsertAllocatedSpecies,
} = api.endpoints;

describe('scheduled planting date cache invalidation', () => {
  it('refreshes the updated detail and applicable allocations, but only the list after deleting the date', async () => {
    const date = '2027-01-04';
    let state: 'missing' | 'scheduled' | 'deleted' = 'missing';
    let allocatedQuantity = 3;
    const fetches = { detail: 0, list: 0, emptyDate: 0, otherSeason: 0 };
    const scheduledDate = () => ({
      date,
      scheduledPlantingDateId,
      species: [{ speciesId, allocatedQuantity, quantity: 5, substratumId: 1 }],
    });
    server.use(
      http.get(listUrl, () => {
        fetches.list++;
        return HttpResponse.json({ status: 'ok', scheduledDates: state === 'scheduled' ? [scheduledDate()] : [] });
      }),
      http.get(detailUrl, () => {
        fetches.detail++;
        return state === 'scheduled'
          ? HttpResponse.json({ status: 'ok', scheduledDate: scheduledDate() })
          : HttpResponse.json({ status: 'error' }, { status: 404 });
      }),
      http.get(`${listUrl}/${unrelatedDetail.scheduledPlantingDateId}`, () => {
        fetches.emptyDate++;
        return HttpResponse.json({
          status: 'ok',
          scheduledDate: {
            ...scheduledDate(),
            scheduledPlantingDateId: unrelatedDetail.scheduledPlantingDateId,
            species: [],
          },
        });
      }),
      http.get(
        `/api/v1/planting-seasons/${otherSeasonDetail.plantingSeasonId}/scheduled-dates/${scheduledPlantingDateId}`,
        () => {
          fetches.otherSeason++;
          return HttpResponse.json({ status: 'ok', scheduledDate: scheduledDate() });
        }
      ),
      http.put(detailUrl, () => {
        state = 'scheduled';
        return success();
      }),
      http.put(`${seasonUrl}/allocated-species`, () => {
        allocatedQuantity = 10;
        return success();
      }),
      http.delete(`${seasonUrl}/species-targets`, () => {
        allocatedQuantity = 0;
        return success();
      }),
      http.delete(detailUrl, () => {
        state = 'deleted';
        return success();
      })
    );
    const store = makeStore();
    const selectedDate = () => getSingleScheduledPlantingDate.select(detail)(store.getState()).data?.scheduledDate;
    const awaitRefetches = () => Promise.all(store.dispatch(api.util.getRunningQueriesThunk()));
    await expect(store.dispatch(getSingleScheduledPlantingDate.initiate(detail)).unwrap()).rejects.toMatchObject({
      status: 404,
    });
    await Promise.all([
      store.dispatch(getScheduledPlantingDates.initiate(plantingSeasonId)).unwrap(),
      store.dispatch(getSingleScheduledPlantingDate.initiate(unrelatedDetail)).unwrap(),
      store.dispatch(getSingleScheduledPlantingDate.initiate(otherSeasonDetail)).unwrap(),
    ]);

    await store
      .dispatch(
        updateScheduledPlantingDate.initiate({
          ...detail,
          scheduledPlantingDateRequestPayload: { date, species: [{ speciesId, quantity: 5, substratumId: 1 }] },
        })
      )
      .unwrap();
    await awaitRefetches();
    expect(selectedDate()).toEqual(scheduledDate());

    await store
      .dispatch(
        upsertAllocatedSpecies.initiate({
          plantingSeasonId,
          upsertPlantingSeasonAllocatedSpeciesRequestPayload: { speciesId, quantity: 10 },
        })
      )
      .unwrap();
    await awaitRefetches();
    expect(selectedDate()?.species[0].allocatedQuantity).toBe(10);

    await store.dispatch(deleteSpeciesTarget.initiate({ plantingSeasonId, speciesId, substratumId: 1 })).unwrap();
    await awaitRefetches();
    expect(selectedDate()?.species[0].allocatedQuantity).toBe(0);

    await store.dispatch(deleteScheduledPlantingDate.initiate(detail)).unwrap();
    await awaitRefetches();
    expect(getScheduledPlantingDates.select(plantingSeasonId)(store.getState()).data?.scheduledDates).toEqual([]);
    expect(fetches).toEqual({ list: 5, detail: 4, emptyDate: 1, otherSeason: 1 });
  });
});
