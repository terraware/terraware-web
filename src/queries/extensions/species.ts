import type { RootState } from 'src/redux/store';

import { api } from '../generated/species';
import { QueryTagTypes } from '../tags';

const findSpeciesIdForProblem = (state: RootState, problemId: number) => {
  const { getSpecies, listSpecies } = api.endpoints;
  const hasProblem = (species?: { problems?: { id: number }[] }) =>
    species?.problems?.some(({ id }) => id === problemId);
  const detailArgs = api.util
    .selectCachedArgsForQuery(state, 'getSpecies')
    .find((args) => hasProblem(getSpecies.select(args)(state).data?.species));
  if (detailArgs) {
    return detailArgs.speciesId;
  }
  for (const args of api.util.selectCachedArgsForQuery(state, 'listSpecies')) {
    const species = listSpecies.select(args)(state).data?.species.find(hasProblem);
    if (species) {
      return species.id;
    }
  }
};

const speciesProblemWriteTags = (speciesId?: number) => [
  { type: QueryTagTypes.Species, id: 'LIST' },
  ...(speciesId === undefined ? [] : [{ type: QueryTagTypes.Species, id: speciesId }]),
];

api.enhanceEndpoints({
  endpoints: {
    listSpecies: {
      // Species data is long-lived and referenced across the whole app; keep it cached for the
      // session (the SpeciesProvider used to hold it indefinitely). Tag invalidation still refreshes
      // it on create/update/delete.
      keepUnusedDataFor: Infinity,
      providesTags: (result) => [
        ...(result ? result.species.map((species) => ({ type: QueryTagTypes.Species, id: species.id })) : []),
        { type: QueryTagTypes.Species, id: 'LIST' },
      ],
    },
    getSpecies: {
      keepUnusedDataFor: Infinity,
      providesTags: (_result, _error, arg) => [{ type: QueryTagTypes.Species, id: arg.speciesId }],
    },
    createSpecies: {
      invalidatesTags: [{ type: QueryTagTypes.Species, id: 'LIST' }],
    },
    updateSpecies: {
      invalidatesTags: (_result, _error, arg) => [
        { type: QueryTagTypes.Species, id: arg.speciesId },
        { type: QueryTagTypes.Species, id: 'LIST' },
      ],
    },
    assignSpeciesToProjects: {
      invalidatesTags: (_result, _error, arg) => [
        ...arg.species.map((species) => ({ type: QueryTagTypes.Species, id: species.speciesId })),
        { type: QueryTagTypes.Species, id: 'LIST' },
      ],
    },
    unassignSpeciesFromProjects: {
      invalidatesTags: (_result, _error, arg) => [
        ...arg.species.map((species) => ({ type: QueryTagTypes.Species, id: species.speciesId })),
        { type: QueryTagTypes.Species, id: 'LIST' },
      ],
    },
    overrideProjectSpeciesData: {
      invalidatesTags: (_result, _error, arg) => [
        ...arg.overrides.map((override) => ({ type: QueryTagTypes.Species, id: override.speciesId })),
        { type: QueryTagTypes.Species, id: 'LIST' },
      ],
    },
    acceptPendingNativities: {
      invalidatesTags: [QueryTagTypes.Species],
    },
    deleteSpecies: {
      invalidatesTags: [{ type: QueryTagTypes.Species, id: 'LIST' }],
    },
    getSpeciesListUploadTemplate: {
      query: () => ({ url: '/api/v1/species/uploads/template', responseHandler: 'text' }),
      keepUnusedDataFor: Infinity,
    },
    resolveSpeciesListUpload: {
      invalidatesTags: (_result, _error, { uploadId }) => [
        { type: QueryTagTypes.Species, id: 'LIST' },
        { type: QueryTagTypes.UploadStatus, id: uploadId },
      ],
    },
    getSpeciesListUploadStatus: {
      providesTags: (_result, _error, id) => [{ type: QueryTagTypes.UploadStatus, id }],
    },
    acceptProblemSuggestion: {
      // Accepting a suggestion rewrites the species' scientific name.
      invalidatesTags: (result) => (result ? speciesProblemWriteTags(result.species.id) : []),
    },
    getSpeciesProblem: {
      providesTags: (_result, _error, id) => [{ type: QueryTagTypes.SpeciesProblems, id }],
    },
    deleteProblem: {
      onQueryStarted: async (id, lifecycle) => {
        const speciesId = findSpeciesIdForProblem(lifecycle.getState() as RootState, id);
        const result = await lifecycle.queryFulfilled.catch(() => undefined);
        if (result) {
          lifecycle.dispatch(api.util.invalidateTags(speciesProblemWriteTags(speciesId)));
        }
      },
    },
  },
});
