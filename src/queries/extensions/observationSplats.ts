import { api } from '../generated/observationSplats';
import { QueryTagTypes } from '../tags';

const observationSplatListTag = (observationId: number) => ({
  type: QueryTagTypes.Splats,
  id: `observation:${observationId}`,
});

const observationSplatMutationTags = (observationId: number) => [
  observationSplatListTag(observationId),
  { type: QueryTagTypes.Splats, id: 'LIST' },
  { type: QueryTagTypes.ObservationBirdnet, id: observationId },
];

api.enhanceEndpoints({
  endpoints: {
    listObservationSplats: {
      providesTags: (_results, _error, { observationId }) => [observationSplatListTag(observationId)],
    },
    setObservationSplatAnnotations: {
      invalidatesTags: (_results, _error, payload) => [{ type: QueryTagTypes.Splats, id: payload.fileId }],
    },
    setObservationSplatNeedsAttention: {
      invalidatesTags: [{ type: QueryTagTypes.Splats, id: 'LIST' }],
    },
    generateObservationSplatFile: {
      invalidatesTags: (_results, _error, { observationId }) => observationSplatMutationTags(observationId),
    },
    getObservationSplatFile: {
      providesTags: (_results, _error, payload) => [{ type: QueryTagTypes.Splats, id: payload.fileId }],
    },
    listSplatDetails: {
      providesTags: (_results, _error, payload) => [{ type: QueryTagTypes.Splats, id: payload.fileId }],
    },
    deleteObservationSplat: {
      invalidatesTags: (_results, _error, { observationId }) => observationSplatMutationTags(observationId),
    },
  },
});
