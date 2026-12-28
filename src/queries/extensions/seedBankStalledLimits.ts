import { api as dashboardApi } from '../generated/seedBankDashboard';
import { api as stalledLimitsApi } from '../generated/seedBankStalledLimits';
import { QueryTagTypes } from '../tags';

const stalledLimitsTag = (organizationId: number) => ({
  type: QueryTagTypes.SeedbankStalledLimits,
  id: organizationId,
});

dashboardApi.enhanceEndpoints({
  endpoints: {
    getSeedBankDashboardActivity: {
      providesTags: [QueryTagTypes.SeedbankSummary],
    },
    getSeedBankDashboardCollectionSites: {
      providesTags: [QueryTagTypes.SeedbankSummary],
    },
    getSeedBankSpeciesInventory: {
      providesTags: [QueryTagTypes.SeedbankSummary],
    },
    getSeedBankDashboardStalledPreview: {
      providesTags: [QueryTagTypes.SeedbankSummary],
    },
    getSeedBankDashboardSummary: {
      providesTags: (_result, _error, { organizationId }) => [
        QueryTagTypes.SeedbankSummary,
        stalledLimitsTag(organizationId),
      ],
    },
    getSeedBankDashboardViability: {
      providesTags: [QueryTagTypes.SeedbankSummary],
    },
  },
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
