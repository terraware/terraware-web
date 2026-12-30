import { api } from '../generated/draftPlantingSites';
import { QueryTagTypes, projectAssignmentTags } from '../tags';

api.enhanceEndpoints({
  endpoints: {
    createDraftPlantingSite: {
      invalidatesTags: (result) => [
        ...(result ? [{ type: QueryTagTypes.DraftPlantingSites, id: result.id }] : []),
        { type: QueryTagTypes.DraftPlantingSites, id: 'LIST' },
      ],
    },
    deleteDraftPlantingSite: {
      invalidatesTags: [{ type: QueryTagTypes.DraftPlantingSites, id: 'LIST' }],
    },
    getDraftPlantingSite: {
      providesTags: (result, _error, plantingSiteId) => [
        { type: QueryTagTypes.DraftPlantingSites, id: plantingSiteId },
        ...projectAssignmentTags(result?.site?.projectId),
      ],
    },
    updateDraftPlantingSite: {
      invalidatesTags: (_result, _error, plantingSiteId) => [
        { type: QueryTagTypes.DraftPlantingSites, id: plantingSiteId.id },
        { type: QueryTagTypes.DraftPlantingSites, id: 'LIST' },
      ],
    },
  },
});
