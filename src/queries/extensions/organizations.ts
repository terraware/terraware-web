import { api } from '../generated/organizations';
import { QueryTagTypes } from '../tags';

api.enhanceEndpoints({
  endpoints: {
    listOrganizations: {
      providesTags: (result) => [
        { type: QueryTagTypes.Organizations, id: 'LIST' },
        ...(result?.organizations ?? []).map((organization) => ({
          type: QueryTagTypes.Organizations,
          id: organization.id,
        })),
        ...(result?.organizations ?? []).flatMap((organization) =>
          (organization.facilities ?? []).map(({ id }) => ({ type: QueryTagTypes.Facilities, id }))
        ),
      ],
    },
    getOrganization: {
      providesTags: (result, _error, arg) => [
        { type: QueryTagTypes.Organizations, id: arg.organizationId },
        ...(result?.organization?.facilities ?? []).map(({ id }) => ({ type: QueryTagTypes.Facilities, id })),
      ],
    },
    createOrganization: {
      invalidatesTags: [{ type: QueryTagTypes.Organizations, id: 'LIST' }],
    },
    updateOrganization: {
      invalidatesTags: (_result, _error, arg) => [
        { type: QueryTagTypes.Organizations, id: arg.organizationId },
        { type: QueryTagTypes.AcceleratorOrganizations, id: 'LIST' },
      ],
    },
    updateOrganizationLocation: {
      invalidatesTags: (_result, _error, arg) => [
        { type: QueryTagTypes.Organizations, id: arg.organizationId },
        { type: QueryTagTypes.AcceleratorOrganizations, id: 'LIST' },
      ],
    },
    deleteOrganization: {
      invalidatesTags: [{ type: QueryTagTypes.Organizations, id: 'LIST' }],
    },
    listOrganizationRoles: {
      providesTags: (_result, _error, arg) => [{ type: QueryTagTypes.OrganizationRoles, id: arg }],
    },
  },
});
