import { api } from '../generated/observationSplats';
import { QueryTagTypes } from '../tags';

export const observationSplatListTag = (observationId: number) => ({
  type: QueryTagTypes.Splats,
  id: `observation:${observationId}`,
});

api.enhanceEndpoints({
  endpoints: {
    listObservationSplats: {
      providesTags: (_results, _error, { observationId }) => [observationSplatListTag(observationId)],
    },
  },
});
