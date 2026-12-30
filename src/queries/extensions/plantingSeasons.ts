import {
  GetPlantingSeasonNotificationsApiArg,
  GetSingleScheduledPlantingDateApiArg,
  api,
} from '../generated/plantingSeasons';
import { QueryTagTypes } from '../tags';

const scheduledDateTag = ({ plantingSeasonId, scheduledPlantingDateId }: GetSingleScheduledPlantingDateApiArg) => ({
  type: QueryTagTypes.PlantingSeasonDates,
  id: `date:${plantingSeasonId}:${scheduledPlantingDateId}`,
});

const scheduledDateAllocationTag = (plantingSeasonId: number, speciesId: number) => ({
  type: QueryTagTypes.PlantingSeasonDates,
  id: `allocation:${plantingSeasonId}:${speciesId}`,
});

const notificationTag = (
  page: GetPlantingSeasonNotificationsApiArg['notificationPage'],
  plantingSeasonId?: number
) => ({
  type: QueryTagTypes.PlantingSeasonNotifications,
  id: plantingSeasonId === undefined ? `organizations:${page}` : `season:${plantingSeasonId}:${page}`,
});

api.enhanceEndpoints({
  endpoints: {
    getPlantingSeasonNotifications: {
      providesTags: (_result, _error, { notificationPage, plantingSeasonId }) => [
        notificationTag(notificationPage, plantingSeasonId),
      ],
    },
    dismissPlantingSeasonNotifications: {
      // The dismissal payload has no organization ID and organization queries can be empty.
      invalidatesTags: (result, _error, { notificationPage, plantingSeasonId }) =>
        result ? [notificationTag(notificationPage, plantingSeasonId), notificationTag(notificationPage)] : [],
    },
    listPlantingSeasons: {
      providesTags: (results) => [
        ...(results ? results.seasons.map((season) => ({ type: QueryTagTypes.PlantingSeasons, id: season.id })) : []),
        { type: QueryTagTypes.PlantingSeasons, id: 'LIST' },
      ],
    },
    getPlantingSeason: {
      providesTags: (_result, _error, plantingSeasonId) => [
        { type: QueryTagTypes.PlantingSeasons, id: plantingSeasonId },
      ],
    },
    createPlantingSeason: {
      invalidatesTags: (result) => [
        ...(result ? [{ type: QueryTagTypes.PlantingSeasons, id: result.id }] : []),
        { type: QueryTagTypes.PlantingSeasons, id: 'LIST' },
      ],
    },
    updatePlantingSeason: {
      invalidatesTags: (_result, _error, arg) => [
        { type: QueryTagTypes.PlantingSeasons, id: arg.id },
        { type: QueryTagTypes.PlantingSeasons, id: 'LIST' },
      ],
    },
    deletePlantingSeason: {
      invalidatesTags: [{ type: QueryTagTypes.PlantingSeasons, id: 'LIST' }],
    },
    closePlantingSeason: {
      invalidatesTags: (_result, _error, plantingSeasonId) => [
        { type: QueryTagTypes.PlantingSeasons, id: plantingSeasonId },
        { type: QueryTagTypes.PlantingSeasons, id: 'LIST' },
        { type: QueryTagTypes.PlantingSeasonDates, id: plantingSeasonId },
      ],
    },
    getSpeciesTargets: {
      providesTags: (_result, _error, plantingSeasonId) => [
        { type: QueryTagTypes.PlantingSeasons, id: plantingSeasonId },
      ],
    },
    upsertSpeciesTarget: {
      invalidatesTags: (_result, _error, arg) => [
        { type: QueryTagTypes.PlantingSeasons, id: arg.plantingSeasonId },
        { type: QueryTagTypes.InventoryPlanning, id: 'LIST' },
      ],
    },
    deleteSpeciesTarget: {
      invalidatesTags: (_result, _error, arg) => [
        { type: QueryTagTypes.PlantingSeasons, id: arg.plantingSeasonId },
        { type: QueryTagTypes.PlantingSeasonDates, id: arg.plantingSeasonId },
        scheduledDateAllocationTag(arg.plantingSeasonId, arg.speciesId),
        { type: QueryTagTypes.InventoryPlanning, id: 'LIST' },
      ],
    },
    upsertAllocatedSpecies: {
      invalidatesTags: (_result, _error, arg) => [
        { type: QueryTagTypes.PlantingSeasons, id: arg.plantingSeasonId },
        { type: QueryTagTypes.PlantingSeasonDates, id: arg.plantingSeasonId },
        scheduledDateAllocationTag(
          arg.plantingSeasonId,
          arg.upsertPlantingSeasonAllocatedSpeciesRequestPayload.speciesId
        ),
        { type: QueryTagTypes.InventoryPlanning, id: 'LIST' },
      ],
    },
    getScheduledPlantingDates: {
      providesTags: (_result, _error, plantingSeasonId) => [
        { type: QueryTagTypes.PlantingSeasonDates, id: plantingSeasonId },
      ],
    },
    getSingleScheduledPlantingDate: {
      providesTags: (result, _error, arg) => [
        scheduledDateTag(arg),
        ...(result?.scheduledDate.species ?? []).map(({ speciesId }) =>
          scheduledDateAllocationTag(arg.plantingSeasonId, speciesId)
        ),
      ],
    },
    createScheduledPlantingDate: {
      invalidatesTags: (_result, _error, arg) => [
        { type: QueryTagTypes.PlantingSeasonDates, id: arg.plantingSeasonId },
        { type: QueryTagTypes.PlantingDateRequests, id: 'LIST' },
      ],
    },
    updateScheduledPlantingDate: {
      invalidatesTags: (_result, _error, arg) => [
        { type: QueryTagTypes.PlantingSeasonDates, id: arg.plantingSeasonId },
        scheduledDateTag(arg),
        { type: QueryTagTypes.PlantingDateRequests, id: 'LIST' },
      ],
    },
    fulfillPlantingDateRequest: {
      invalidatesTags: (_result, _error, arg) => [
        { type: QueryTagTypes.PlantingSeasonDates, id: arg.plantingSeasonId },
        { type: QueryTagTypes.PlantingDateRequests, id: 'LIST' },
      ],
    },
    deleteScheduledPlantingDate: {
      invalidatesTags: (_result, _error, arg) => [
        { type: QueryTagTypes.PlantingSeasonDates, id: arg.plantingSeasonId },
        { type: QueryTagTypes.PlantingDateRequests, id: 'LIST' },
      ],
    },
  },
});
