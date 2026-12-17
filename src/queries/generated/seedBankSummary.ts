import { baseApi as api } from '../baseApi';

const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    getSeedBankSpeciesSummary: build.query<GetSeedBankSpeciesSummaryApiResponse, GetSeedBankSpeciesSummaryApiArg>({
      query: (queryArg) => ({ url: `/api/v1/seedbank/species/${queryArg}/summary` }),
    }),
    getSeedBankSummary: build.query<GetSeedBankSummaryApiResponse, GetSeedBankSummaryApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/seedbank/summary`,
        params: {
          organizationId: queryArg.organizationId,
          facilityId: queryArg.facilityId,
        },
      }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as api };
export type GetSeedBankSpeciesSummaryApiResponse =
  /** status 200 The requested operation succeeded. */ GetSeedBankSpeciesSummaryResponsePayload;
export type GetSeedBankSpeciesSummaryApiArg = number;
export type GetSeedBankSummaryApiResponse = /** status 200 OK */ SummaryResponsePayload;
export type GetSeedBankSummaryApiArg = {
  /** If set, return summary on all seedbanks for that organization. */
  organizationId?: number;
  /** If set, return summary on that specific seedbank. */
  facilityId?: number;
};
export type SuccessOrError = 'ok' | 'error';
export type SpeciesStateTimePayload = {
  /** Number of accessions with known time that moved past this state. */
  accessionCount: number;
  /** Median days in this state. Omitted when fewer than 3 accessions contribute. */
  medianDays?: number;
  /** 75th percentile of days in this state. Omitted when fewer than 5 accessions contribute. */
  typicalMaxDays?: number;
  /** 25th percentile of days in this state. Omitted when fewer than 5 accessions contribute. */
  typicalMinDays?: number;
};
export type SpeciesTimeInStatePayload = {
  awaitingCheckIn: SpeciesStateTimePayload;
  awaitingProcessing: SpeciesStateTimePayload;
  drying: SpeciesStateTimePayload;
  inStorage: SpeciesStateTimePayload;
  processing: SpeciesStateTimePayload;
};
export type SeedBankSpeciesSummaryPayload = {
  speciesId: number;
  timeInState: SpeciesTimeInStatePayload;
};
export type GetSeedBankSpeciesSummaryResponsePayload = {
  status: SuccessOrError;
  summary: SeedBankSpeciesSummaryPayload;
};
export type ErrorDetails = {
  message: string;
};
export type SimpleErrorResponsePayload = {
  error: ErrorDetails;
  status: SuccessOrError;
};
export type SeedCountSummaryPayload = {
  /** Total number of seeds remaining in accessions whose quantities are measured in seeds. */
  subtotalBySeedCount: number;
  /** Estimated total number of seeds remaining in accessions whose quantities are measured by weight. This estimate is based on the subset weight and count. Accessions measured by weight that don't have subset weights and counts are not included in this estimate. */
  subtotalByWeightEstimate: number;
  /** Total number of seeds remaining. The sum of subtotalBySeedCount and subtotalByWeightEstimate. */
  total: number;
  /** Number of accessions that are measured by weight and don't have subset weight and count data. The system cannot estimate how many seeds they have. */
  unknownQuantityAccessions: number;
};
export type SummaryResponsePayload = {
  /** Number of accessions in each state. */
  accessionsByState: {
    [key: string]: number;
  };
  activeAccessions: number;
  /** Summary of the number of seeds remaining across all active accessions. */
  seedsRemaining: SeedCountSummaryPayload;
  species: number;
  status: SuccessOrError;
};
export const {
  useGetSeedBankSpeciesSummaryQuery,
  useLazyGetSeedBankSpeciesSummaryQuery,
  useGetSeedBankSummaryQuery,
  useLazyGetSeedBankSummaryQuery,
} = injectedRtkApi;
