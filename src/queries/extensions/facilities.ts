import { api } from '../generated/facilities';
import { QueryTagTypes, subLocationAccessionCountsTag } from '../tags';

const facilityListTag = { type: QueryTagTypes.Facilities, id: 'LIST' };
const facilityTag = (id: number) => ({ type: QueryTagTypes.Facilities, id });
const subLocationTag = ({ facilityId, subLocationId }: { facilityId: number; subLocationId: number }) => ({
  type: QueryTagTypes.SubLocations,
  id: `facility:${facilityId}:location:${subLocationId}`,
});

api.enhanceEndpoints({
  endpoints: {
    listAllFacilities: {
      providesTags: [facilityListTag],
    },
    getFacility: {
      providesTags: (_result, _error, id) => [facilityTag(id)],
    },
    createFacility: {
      invalidatesTags: (result, _error, { organizationId }) =>
        result
          ? [facilityListTag, facilityTag(result.id), { type: QueryTagTypes.Organizations, id: organizationId }]
          : [],
    },
    updateFacility: {
      invalidatesTags: (_result, error, { facilityId }) => (error ? [] : [facilityListTag, facilityTag(facilityId)]),
    },
    postConfigured: {
      invalidatesTags: (_result, error, facilityId) => (error ? [] : [facilityListTag, facilityTag(facilityId)]),
    },
    listSubLocations: {
      providesTags: (_result, _error, facilityId) => [
        { type: QueryTagTypes.SubLocations, id: facilityId },
        subLocationAccessionCountsTag(facilityId),
      ],
    },
    getSubLocation: {
      providesTags: (_result, _error, arg) => [subLocationTag(arg), subLocationAccessionCountsTag(arg.facilityId)],
    },
    createSubLocation: {
      invalidatesTags: (result, _error, { facilityId }) => [
        { type: QueryTagTypes.SubLocations, id: facilityId },
        ...(result ? [subLocationTag({ facilityId, subLocationId: result.subLocation.id })] : []),
      ],
    },
    updateSubLocation: {
      invalidatesTags: (_result, _error, arg) => [
        { type: QueryTagTypes.SubLocations, id: arg.facilityId },
        subLocationTag(arg),
      ],
    },
    deleteSubLocation: {
      invalidatesTags: (_result, _error, arg) => [{ type: QueryTagTypes.SubLocations, id: arg.facilityId }],
    },
  },
});
