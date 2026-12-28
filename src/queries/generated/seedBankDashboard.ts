import { baseApi as api } from '../baseApi';

const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    getSeedBankDashboardActivity: build.query<
      GetSeedBankDashboardActivityApiResponse,
      GetSeedBankDashboardActivityApiArg
    >({
      query: (queryArg) => ({
        url: `/api/v1/seedbank/dashboard/activity`,
        params: {
          organizationId: queryArg.organizationId,
          facilityId: queryArg.facilityId,
          projectId: queryArg.projectId,
          noProject: queryArg.noProject,
        },
      }),
    }),
    getSeedBankDashboardCollectionSites: build.query<
      GetSeedBankDashboardCollectionSitesApiResponse,
      GetSeedBankDashboardCollectionSitesApiArg
    >({
      query: (queryArg) => ({
        url: `/api/v1/seedbank/dashboard/collectionSites`,
        params: {
          organizationId: queryArg.organizationId,
          facilityId: queryArg.facilityId,
          projectId: queryArg.projectId,
          noProject: queryArg.noProject,
        },
      }),
    }),
    getSeedBankSpeciesInventory: build.query<GetSeedBankSpeciesInventoryApiResponse, GetSeedBankSpeciesInventoryApiArg>(
      {
        query: (queryArg) => ({
          url: `/api/v1/seedbank/dashboard/speciesInventory`,
          params: {
            organizationId: queryArg.organizationId,
            facilityId: queryArg.facilityId,
            projectId: queryArg.projectId,
            noProject: queryArg.noProject,
            order: queryArg.order,
            limit: queryArg.limit,
          },
        }),
      }
    ),
    getSeedBankStalledPreview: build.query<GetSeedBankStalledPreviewApiResponse, GetSeedBankStalledPreviewApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/seedbank/dashboard/stalledPreview`,
        params: {
          organizationId: queryArg.organizationId,
          facilityId: queryArg.facilityId,
          projectId: queryArg.projectId,
          noProject: queryArg.noProject,
        },
      }),
    }),
    getSeedBankDashboardSummary: build.query<GetSeedBankDashboardSummaryApiResponse, GetSeedBankDashboardSummaryApiArg>(
      {
        query: (queryArg) => ({
          url: `/api/v1/seedbank/dashboard/summary`,
          params: {
            organizationId: queryArg.organizationId,
            facilityId: queryArg.facilityId,
            projectId: queryArg.projectId,
            noProject: queryArg.noProject,
          },
        }),
      }
    ),
    getSeedBankDashboardViability: build.query<
      GetSeedBankDashboardViabilityApiResponse,
      GetSeedBankDashboardViabilityApiArg
    >({
      query: (queryArg) => ({
        url: `/api/v1/seedbank/dashboard/viability`,
        params: {
          organizationId: queryArg.organizationId,
          facilityId: queryArg.facilityId,
          projectId: queryArg.projectId,
          noProject: queryArg.noProject,
        },
      }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as api };
export type GetSeedBankDashboardActivityApiResponse = /** status 200 OK */ SeedBankDashboardActivityResponsePayload;
export type GetSeedBankDashboardActivityApiArg = {
  organizationId: number;
  facilityId?: number;
  projectId?: number;
  /** Only include accessions with no project. Omit projectId when true. */
  noProject?: boolean;
};
export type GetSeedBankDashboardCollectionSitesApiResponse =
  /** status 200 OK */ SeedBankDashboardCollectionSitesResponsePayload;
export type GetSeedBankDashboardCollectionSitesApiArg = {
  organizationId: number;
  facilityId?: number;
  projectId?: number;
  /** Only include accessions with no project. Omit projectId when true. */
  noProject?: boolean;
};
export type GetSeedBankSpeciesInventoryApiResponse = /** status 200 OK */ SeedBankSpeciesInventoryResponsePayload;
export type GetSeedBankSpeciesInventoryApiArg = {
  organizationId: number;
  facilityId?: number;
  projectId?: number;
  /** Only include accessions with no project. Omit projectId when true. */
  noProject?: boolean;
  order?: 'most' | 'fewest';
  limit?: number;
};
export type GetSeedBankStalledPreviewApiResponse = /** status 200 OK */ SeedBankStalledPreviewResponsePayload;
export type GetSeedBankStalledPreviewApiArg = {
  organizationId: number;
  facilityId?: number;
  projectId?: number;
  /** Only include accessions with no project. Omit projectId when true. */
  noProject?: boolean;
};
export type GetSeedBankDashboardSummaryApiResponse = /** status 200 OK */ SeedBankDashboardSummaryResponsePayload;
export type GetSeedBankDashboardSummaryApiArg = {
  organizationId: number;
  facilityId?: number;
  projectId?: number;
  /** Only include accessions with no project. Omit projectId when true. */
  noProject?: boolean;
};
export type GetSeedBankDashboardViabilityApiResponse = /** status 200 OK */ SeedBankDashboardViabilityResponsePayload;
export type GetSeedBankDashboardViabilityApiArg = {
  organizationId: number;
  facilityId?: number;
  projectId?: number;
  /** Only include accessions with no project. Omit projectId when true. */
  noProject?: boolean;
};
export type SeedBankWithdrawalPurposeCountsSchema = {
  Nursery: number;
  Other: number;
  'Out-planting': number;
  'Viability Testing': number;
};
export type SeedBankDashboardActivityMonthPayload = {
  accessionsCollected: number;
  month: string;
  /** Counts for Nursery, Out-planting, Viability Testing, and Other. */
  seedsWithdrawnByPurpose: SeedBankWithdrawalPurposeCountsSchema;
};
export type SuccessOrError = 'ok' | 'error';
export type SeedBankDashboardActivityResponsePayload = {
  months: SeedBankDashboardActivityMonthPayload[];
  status: SuccessOrError;
};
export type SeedBankCollectionPointPayload = {
  accessionId: number;
  latitude: number;
  longitude: number;
};
export type SeedBankDashboardCollectionSitesResponsePayload = {
  accessionsWithCoordinates: number;
  hasData: boolean;
  points: SeedBankCollectionPointPayload[];
  status: SuccessOrError;
  totalAccessions: number;
};
export type SpeciesInventoryEntryPayload = {
  activeAccessions: number;
  commonName?: string;
  scientificName: string;
  seedsRemaining: number;
  seedsRemainingByAge: {
    [key: string]: number;
  };
  speciesId: number;
};
export type SeedBankSpeciesInventoryResponsePayload = {
  species: SpeciesInventoryEntryPayload[];
  status: SuccessOrError;
  /** Number of species in scope before applying the limit. */
  totalSpecies: number;
};
export type SeedBankStalledPreviewResponsePayload = {
  /** Counts by stage and days in stage. Omits days 0–1; 366 means 366 or more. */
  countsByStageAndDays: {
    [key: string]: {
      [key: string]: number;
    };
  };
  status: SuccessOrError;
};
export type SeedBankNeedsAttentionPayload = {
  aging: number;
  missingSpecies: number;
  stalled: number;
  uncounted: number;
};
export type SeedBankDashboardSummaryResponsePayload = {
  accessionsByState: {
    [key: string]: number;
  };
  activeAccessions: number;
  hasUncountedAccessions: boolean;
  needsAttention: SeedBankNeedsAttentionPayload;
  seedsRemaining: number;
  seedsSentToNursery: number;
  species: number;
  status: SuccessOrError;
};
export type SpeciesViabilityPayload = {
  averageRecentViability: number;
  commonName?: string;
  scientificName: string;
  speciesId: number;
  testedAccessions: number;
};
export type SeedBankDashboardViabilityResponsePayload = {
  averageRecentViability?: number;
  hasData: boolean;
  highestSpecies: SpeciesViabilityPayload[];
  lowestSpecies: SpeciesViabilityPayload[];
  status: SuccessOrError;
  testedAccessions: number;
};
export const {
  useGetSeedBankDashboardActivityQuery,
  useLazyGetSeedBankDashboardActivityQuery,
  useGetSeedBankDashboardCollectionSitesQuery,
  useLazyGetSeedBankDashboardCollectionSitesQuery,
  useGetSeedBankSpeciesInventoryQuery,
  useLazyGetSeedBankSpeciesInventoryQuery,
  useGetSeedBankStalledPreviewQuery,
  useLazyGetSeedBankStalledPreviewQuery,
  useGetSeedBankDashboardSummaryQuery,
  useLazyGetSeedBankDashboardSummaryQuery,
  useGetSeedBankDashboardViabilityQuery,
  useLazyGetSeedBankDashboardViabilityQuery,
} = injectedRtkApi;
