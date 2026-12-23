import { api } from '../generated/users';
import { QueryTagTypes } from '../tags';

api.enhanceEndpoints({
  endpoints: {
    getMyself: {
      providesTags: (result) =>
        result?.user
          ? [
              { type: QueryTagTypes.Users, id: 'ME' },
              { type: QueryTagTypes.Users, id: result.user.id },
            ]
          : [{ type: QueryTagTypes.Users, id: 'ME' }],
    },
    updateMyself: {
      invalidatesTags: [{ type: QueryTagTypes.Users, id: 'ME' }],
    },
    getMySecurity: {
      providesTags: [{ type: QueryTagTypes.Users, id: 'SECURITY' }],
    },
    removeMyAuthenticator: {
      invalidatesTags: [{ type: QueryTagTypes.Users, id: 'SECURITY' }],
    },
    removeMyPasskey: {
      invalidatesTags: [{ type: QueryTagTypes.Users, id: 'SECURITY' }],
    },
    getUser: {
      providesTags: (result) => (result?.user ? [{ type: QueryTagTypes.Users, id: result.user.id }] : []),
    },
    searchUsers: {
      providesTags: (result) => (result?.user ? [{ type: QueryTagTypes.Users, id: result.user.id }] : []),
    },
  },
});
