import { api } from '../generated/splats';
import { QueryTagTypes } from '../tags';
import { observationSplatListTag } from './observationSplats';

export const withSplatObservationContext = <T extends object>(arg: T, observationId: number | undefined) => ({
  ...arg,
  observationId,
});

const splatListTag = { type: QueryTagTypes.Splats, id: 'LIST' };
const splatFileTag = (fileId: number) => ({ type: QueryTagTypes.Splats, id: fileId });

const splatMutationTags = (arg: object) => {
  const observationId = 'observationId' in arg ? arg.observationId : undefined;
  return typeof observationId === 'number'
    ? [
        splatListTag,
        observationSplatListTag(observationId),
        { type: QueryTagTypes.ObservationBirdnet, id: observationId },
      ]
    : [splatListTag];
};

api.enhanceEndpoints({
  endpoints: {
    generateSplat: {
      invalidatesTags: (_result, _error, arg) => splatMutationTags(arg),
    },
    deleteSplat: {
      invalidatesTags: (_result, _error, arg) => splatMutationTags(arg),
    },
    getSplatFile: {
      providesTags: (_result, _error, { fileId }) => [splatFileTag(fileId)],
    },
    setSplatAnnotations: {
      invalidatesTags: (_result, _error, { fileId }) => [splatFileTag(fileId)],
    },
    getSplatInfo: {
      providesTags: (_result, _error, { fileId }) => [splatFileTag(fileId)],
    },
    setSplatNeedsAttention: {
      invalidatesTags: (_result, _error, { fileId }) => [splatFileTag(fileId), splatListTag],
    },
  },
});
