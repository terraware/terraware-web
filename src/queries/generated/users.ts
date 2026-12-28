import { baseApi as api } from '../baseApi';

const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    searchUsers: build.query<SearchUsersApiResponse, SearchUsersApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/users`,
        params: {
          email: queryArg,
        },
      }),
    }),
    deleteMyself: build.mutation<DeleteMyselfApiResponse, DeleteMyselfApiArg>({
      query: () => ({ url: `/api/v1/users/me`, method: 'DELETE' }),
    }),
    getMyself: build.query<GetMyselfApiResponse, GetMyselfApiArg>({
      query: () => ({ url: `/api/v1/users/me` }),
    }),
    updateMyself: build.mutation<UpdateMyselfApiResponse, UpdateMyselfApiArg>({
      query: (queryArg) => ({ url: `/api/v1/users/me`, method: 'PUT', body: queryArg }),
    }),
    getMySecurity: build.query<GetMySecurityApiResponse, GetMySecurityApiArg>({
      query: () => ({ url: `/api/v1/users/me/security` }),
    }),
    removeMyAuthenticator: build.mutation<RemoveMyAuthenticatorApiResponse, RemoveMyAuthenticatorApiArg>({
      query: (queryArg) => ({ url: `/api/v1/users/me/security/authenticators/${queryArg}`, method: 'DELETE' }),
    }),
    removeMyPasskey: build.mutation<RemoveMyPasskeyApiResponse, RemoveMyPasskeyApiArg>({
      query: (queryArg) => ({ url: `/api/v1/users/me/security/passkeys/${queryArg}`, method: 'DELETE' }),
    }),
    getUser: build.query<GetUserApiResponse, GetUserApiArg>({
      query: (queryArg) => ({ url: `/api/v1/users/${queryArg}` }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as api };
export type SearchUsersApiResponse = /** status 200 The requested operation succeeded. */ GetUserResponsePayload;
export type SearchUsersApiArg = /** The email to use when searching for a user */ string;
export type DeleteMyselfApiResponse = /** status 200 OK */ SimpleSuccessResponsePayload;
export type DeleteMyselfApiArg = void;
export type GetMyselfApiResponse = /** status 200 OK */ GetUserResponsePayload;
export type GetMyselfApiArg = void;
export type UpdateMyselfApiResponse = /** status 200 OK */ SimpleSuccessResponsePayload;
export type UpdateMyselfApiArg = UpdateUserRequestPayload;
export type GetMySecurityApiResponse =
  /** status 200 The requested operation succeeded. */ GetUserSecurityResponsePayload;
export type GetMySecurityApiArg = void;
export type RemoveMyAuthenticatorApiResponse =
  /** status 200 The requested operation succeeded. */ SimpleSuccessResponsePayload;
export type RemoveMyAuthenticatorApiArg = string;
export type RemoveMyPasskeyApiResponse =
  /** status 200 The requested operation succeeded. */ SimpleSuccessResponsePayload;
export type RemoveMyPasskeyApiArg = string;
export type GetUserApiResponse = /** status 200 The requested operation succeeded. */ GetUserResponsePayload;
export type GetUserApiArg = number;
export type SuccessOrError = 'ok' | 'error';
export type UserProfilePayload = {
  /** If true, the user has consented to the use of analytics cookies. If false, the user has declined. If null, the user has not made a consent selection yet. */
  cookiesConsented?: boolean;
  /** If the user has selected whether or not to consent to analytics cookies, the date and time of the selection. */
  cookiesConsentedTime?: string;
  /** Two-letter code of the user's country. */
  countryCode?: string;
  email: string;
  firstName?: string;
  globalRoles: ('Super-Admin' | 'Accelerator Admin' | 'TF Expert' | 'Read Only')[];
  /** User's unique ID. This should not be shown to the user, but is a required input to some API endpoints. */
  id: number;
  lastName?: string;
  /** IETF locale code containing user's preferred language. */
  locale?: string;
  /** Time zone name in IANA tz database format */
  timeZone?: string;
  /** Type of User. Could be Individual, Funder or DeviceManager */
  userType: 'Individual' | 'Device Manager' | 'System' | 'Funder';
};
export type GetUserResponsePayload = {
  status: SuccessOrError;
  user: UserProfilePayload;
};
export type ErrorDetails = {
  message: string;
};
export type SimpleErrorResponsePayload = {
  error: ErrorDetails;
  status: SuccessOrError;
};
export type SimpleSuccessResponsePayload = {
  status: SuccessOrError;
};
export type UpdateUserRequestPayload = {
  /** Two-letter code of the user's country. */
  countryCode?: string;
  firstName: string;
  lastName: string;
  /** IETF locale code containing user's preferred language. */
  locale?: string;
  /** Time zone name in IANA tz database format */
  timeZone?: string;
};
export type AuthenticatorPayload = {
  /** Keycloak credential ID to use when removing this authenticator. */
  id: string;
  /** Name supplied by the user during setup, if any. */
  label?: string;
};
export type GetUserSecurityResponsePayload = {
  /** Enrolled time-based one-time password (TOTP) authenticators. */
  authenticators: AuthenticatorPayload[];
  canChangePassword: boolean;
  /** Includes users who sign in through a social provider without a password. */
  canManageTwoFactor: boolean;
  hasRecoveryCodes: boolean;
  /** Passkeys registered for passwordless sign-in. */
  passkeys: AuthenticatorPayload[];
  /** True if security changes require a fresh sign-in. */
  reauthenticationRequired: boolean;
  status: SuccessOrError;
};
export const {
  useSearchUsersQuery,
  useLazySearchUsersQuery,
  useDeleteMyselfMutation,
  useGetMyselfQuery,
  useLazyGetMyselfQuery,
  useUpdateMyselfMutation,
  useGetMySecurityQuery,
  useLazyGetMySecurityQuery,
  useRemoveMyAuthenticatorMutation,
  useRemoveMyPasskeyMutation,
  useGetUserQuery,
  useLazyGetUserQuery,
} = injectedRtkApi;
