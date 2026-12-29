import { api } from '../generated/seedBankStalledLimits';
import { QueryTagTypes } from '../tags';

const stalledLimitsTag = (organizationId: number) => ({
  type: QueryTagTypes.SeedbankStalledLimits,
  id: organizationId,
});

api.enhanceEndpoints({
  endpoints: {
    getAccessionStalledLimits: {
      providesTags: (_result, _error, organizationId) => [stalledLimitsTag(organizationId)],
    },
    updateAccessionStalledLimits: {
      invalidatesTags: (_result, error, { organizationId }) => (error ? [] : [stalledLimitsTag(organizationId)]),
    },
  },
});
