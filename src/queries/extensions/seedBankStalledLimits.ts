import { api as stalledLimitsApi } from '../generated/seedBankStalledLimits';
import { QueryTagTypes } from '../tags';

const stalledLimitsTag = (organizationId: number) => ({
  type: QueryTagTypes.SeedbankStalledLimits,
  id: organizationId,
});

stalledLimitsApi.enhanceEndpoints({
  endpoints: {
    getAccessionStalledLimits: {
      providesTags: (_result, _error, organizationId) => [stalledLimitsTag(organizationId)],
    },
    updateAccessionStalledLimits: {
      invalidatesTags: (_result, error, { organizationId }) => (error ? [] : [stalledLimitsTag(organizationId)]),
    },
  },
});
