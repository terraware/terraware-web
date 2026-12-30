import { api } from '../generated/organizationFeatures';
import { QueryTagTypes } from '../tags';

api.enhanceEndpoints({
  endpoints: {
    listOrganizationFeatures: {
      providesTags: (_result, _error, id) => [{ type: QueryTagTypes.OrganizationFeatures, id }],
    },
  },
});
