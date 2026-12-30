import { api } from '../generated/siteThumbnail';
import { QueryTagTypes } from '../tags';

api.enhanceEndpoints({
  endpoints: {
    getPlantingSiteThumbnail: {
      providesTags: (_result, _error, { id }) => [{ type: QueryTagTypes.PlantingSites, id }],
      query: (queryArg) => ({
        url: `/api/v1/tracking/sites/${queryArg.id}/thumbnail`,
        params: {
          width: queryArg.width,
          height: queryArg.height,
        },
        responseHandler: 'text',
      }),
    },
  },
});
