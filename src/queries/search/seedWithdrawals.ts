import { SearchCountApiResponse, SearchRequestPayload, SearchSortOrderElement } from 'src/queries/generated/search';
import { SeedWithdrawalPurpose } from 'src/types/Accession';
import { SearchNodePayload } from 'src/types/Search';
import { UnitType } from 'src/units';
import { parseSearchTerm } from 'src/utils/search';

import { baseApi as api } from '../baseApi';
import { QueryTagTypes } from '../tags';

const SEED_WITHDRAWAL_FIELDS = [
  'id',
  'accession_id',
  'accession_accessionNumber',
  'accession_species_scientificName',
  'accession_facility_id',
  'accession_facility_name',
  'accession_project_name',
  'batch_id',
  'batch_batchNumber',
  'batch_facility_name',
  'date',
  'destination',
  'estimatedCount(raw)',
  'estimatedWeightQuantity(raw)',
  'estimatedWeightUnits(raw)',
  'customPurpose',
  'notes',
  'purpose(raw)',
  'quantity(raw)',
  'units(raw)',
  'viabilityTest_id',
  'withdrawnBy_firstName',
  'withdrawnBy_lastName',
];

const parseSearchSeedWithdrawalsArgs = (args: SearchSeedWithdrawalsApiArgs, fields: string[]): SearchRequestPayload => {
  const searchChildren: SearchNodePayload[] = [];

  if (args.organizationId) {
    searchChildren.push({
      operation: 'field',
      field: 'accession_facility_organization_id',
      values: [`${args.organizationId}`],
    });
  }

  if (args.searchTerm) {
    const { type, values } = parseSearchTerm(args.searchTerm);
    searchChildren.push({
      operation: 'or',
      children: [
        { operation: 'field', field: 'accession_accessionNumber', type, values },
        { operation: 'field', field: 'accession_species_scientificName', type, values },
        { operation: 'field', field: 'accession_facility_name', type, values },
        { operation: 'field', field: 'destination', type, values },
        { operation: 'field', field: 'batch_facility_name', type, values },
        { operation: 'field', field: 'withdrawnBy_firstName', type, values },
        { operation: 'field', field: 'withdrawnBy_lastName', type, values },
      ],
    });
  }

  if (args.withdrawalIds?.length) {
    searchChildren.push({
      operation: 'field',
      field: 'id',
      type: 'Exact',
      values: args.withdrawalIds.map(String),
    });
  }

  if (args.accessionNumber) {
    const { type, values } = parseSearchTerm(args.accessionNumber);
    searchChildren.push({
      operation: 'field',
      field: 'accession_accessionNumber',
      type,
      values,
    });
  }

  if (args.date) {
    const minDate = args.date.minDate ?? '1900-01-01';
    const maxDate = args.date.maxDate ?? '9999-12-31';
    searchChildren.push({
      operation: 'field',
      field: 'date',
      type: 'Range',
      values: [minDate, maxDate],
    });
  }

  if (args.purposes?.length || args.customPurposes?.length) {
    // The purpose filter offers the saved custom purposes alongside the base purposes, so a
    // selection can span both. Filtering on Other still returns every custom purpose.
    searchChildren.push({
      operation: 'or',
      children: [
        ...(args.purposes?.length
          ? [{ operation: 'field' as const, field: 'purpose(raw)', type: 'Exact' as const, values: args.purposes }]
          : []),
        ...(args.customPurposes?.length
          ? [
              {
                operation: 'field' as const,
                field: 'customPurpose',
                type: 'Exact' as const,
                values: args.customPurposes,
              },
            ]
          : []),
      ],
    });
  }

  if (args.speciesNames?.length) {
    searchChildren.push({
      operation: 'field',
      field: 'accession_species_scientificName',
      type: 'Exact',
      values: args.speciesNames,
    });
  }

  if (args.seedBankName) {
    searchChildren.push({
      operation: 'field',
      field: 'accession_facility_name',
      type: 'Exact',
      values: [args.seedBankName],
    });
  }

  if (args.destinations?.length) {
    searchChildren.push({
      operation: 'or',
      children: [
        { operation: 'field', field: 'destination', type: 'Exact', values: args.destinations },
        { operation: 'field', field: 'batch_facility_name', type: 'Exact', values: args.destinations },
      ],
    });
  }

  if (args.projectNames?.length) {
    searchChildren.push({
      operation: 'field',
      field: 'accession_project_name',
      type: 'Exact',
      values: args.projectNames,
    });
  }

  if (args.withdrawnByName) {
    const { type, values } = parseSearchTerm(args.withdrawnByName);
    searchChildren.push({
      operation: 'or',
      children: [
        { operation: 'field', field: 'withdrawnBy_firstName', type, values },
        { operation: 'field', field: 'withdrawnBy_lastName', type, values },
      ],
    });
  }

  if (args.notes) {
    const { type, values } = parseSearchTerm(args.notes);
    searchChildren.push({ operation: 'field', field: 'notes', type, values });
  }

  const sortOrder = args.sortOrder?.flatMap((orderOption) => {
    switch (orderOption.field) {
      case 'accessionNumber':
        return [{ ...orderOption, field: 'accession_accessionNumber' }];
      case 'destination':
        return [
          { ...orderOption, field: 'destination' },
          { ...orderOption, field: 'batch_facility_name' },
        ];
      case 'speciesName':
        return [{ ...orderOption, field: 'accession_species_scientificName' }];
      case 'seedBankName':
        return [{ ...orderOption, field: 'accession_facility_name' }];
      case 'projectName':
        return [{ ...orderOption, field: 'accession_project_name' }];
      case 'withdrawnByName':
        return [{ ...orderOption, field: 'withdrawnBy_lastName' }];
      default:
        return [orderOption];
    }
  });

  return {
    prefix: 'withdrawals',
    fields,
    search: {
      operation: 'and',
      children: searchChildren,
    },
    count: args.limit,
    cursor: args.cursor ?? args.offset?.toString(),
    sortOrder: sortOrder ?? [{ field: 'date', direction: 'Descending' }],
  };
};

const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    searchSeedWithdrawalsFilterOptions: build.query<SeedWithdrawalFilterOptions, number>({
      query: (organizationId) => ({
        url: '/api/v1/search/values',
        method: 'POST',
        body: {
          prefix: 'withdrawals',
          fields: ['accession_species_scientificName', 'accession_facility_name', 'destination', 'batch_facility_name'],
          search: {
            operation: 'field',
            field: 'accession_facility_organization_id',
            values: [`${organizationId}`],
          },
          count: 0,
        },
      }),
      providesTags: [
        { type: QueryTagTypes.AccessionWithdrawals, id: 'LIST' },
        { type: QueryTagTypes.Accessions, id: 'LIST' },
        { type: QueryTagTypes.Species, id: 'LIST' },
        { type: QueryTagTypes.Projects, id: 'LIST' },
      ],
      transformResponse: (result: SearchSeedWithdrawalFilterOptionsApiResponse) => ({
        speciesNames: result.results.accession_species_scientificName.values.filter(isNonEmpty),
        seedBankNames: result.results.accession_facility_name.values.filter(isNonEmpty),
        destinations: Array.from(
          new Set([
            ...result.results.destination.values.filter(isNonEmpty),
            ...result.results.batch_facility_name.values.filter(isNonEmpty),
          ])
        ).sort(),
      }),
    }),

    searchSeedWithdrawals: build.query<SeedWithdrawalSearchResults, SearchSeedWithdrawalsApiArgs>({
      query: (args) => ({
        url: '/api/v1/search',
        method: 'POST',
        body: parseSearchSeedWithdrawalsArgs(args, SEED_WITHDRAWAL_FIELDS),
      }),
      providesTags: [
        { type: QueryTagTypes.AccessionWithdrawals, id: 'LIST' },
        { type: QueryTagTypes.Accessions, id: 'LIST' },
        { type: QueryTagTypes.Species, id: 'LIST' },
        { type: QueryTagTypes.Projects, id: 'LIST' },
      ],
      transformResponse: (response: SearchSeedWithdrawalApiResponse) => ({
        cursor: response.cursor,
        results: response.results.map((result): SearchSeedWithdrawalPayload => ({
          id: Number(result.id),
          accessionId: Number(result.accession_id),
          accessionNumber: result.accession_accessionNumber,
          batchId: result.batch_id ? Number(result.batch_id) : undefined,
          batchNumber: result.batch_batchNumber,
          date: result.date,
          estimatedCount:
            result['estimatedCount(raw)'] !== undefined ? Number(result['estimatedCount(raw)']) : undefined,
          estimatedWeightQuantity:
            result['estimatedWeightQuantity(raw)'] !== undefined
              ? Number(result['estimatedWeightQuantity(raw)'])
              : undefined,
          estimatedWeightUnits: result['estimatedWeightUnits(raw)'] as UnitType | undefined,
          destination: result.batch_facility_name || result.destination,
          notes: result.notes,
          projectName: result.accession_project_name,
          purpose: result['purpose(raw)'] as SeedWithdrawalPurpose,
          customPurpose: result.customPurpose,
          quantity: result['quantity(raw)'] !== undefined ? Number(result['quantity(raw)']) : undefined,
          seedBankId: result.accession_facility_id ? Number(result.accession_facility_id) : undefined,
          seedBankName: result.accession_facility_name,
          speciesName: result.accession_species_scientificName,
          units: result['units(raw)'] as UnitType | undefined,
          viabilityTestId: result.viabilityTest_id ? Number(result.viabilityTest_id) : undefined,
          // Older withdrawals predate user tracking; their free-text staffResponsible is not
          // exposed by the search API, so they have no name to show.
          withdrawnByName: [result.withdrawnBy_firstName, result.withdrawnBy_lastName].filter(Boolean).join(' '),
        })),
      }),
    }),

    countSeedWithdrawals: build.query<number, SearchSeedWithdrawalsApiArgs>({
      query: (args) => {
        const payload = parseSearchSeedWithdrawalsArgs(args, []);
        return {
          url: '/api/v1/search/count',
          method: 'POST',
          body: { ...payload, count: undefined, cursor: undefined },
        };
      },
      providesTags: [{ type: QueryTagTypes.AccessionWithdrawals, id: 'LIST' }],
      transformResponse: (response: SearchCountApiResponse) => response.count,
    }),
  }),
});

const isNonEmpty = (value: string | null): value is string => typeof value === 'string' && value.trim() !== '';

type SearchSeedWithdrawalFilterOptionsApiResponse = {
  results: {
    accession_species_scientificName: { values: (string | null)[] };
    accession_facility_name: { values: (string | null)[] };
    destination: { values: (string | null)[] };
    batch_facility_name: { values: (string | null)[] };
  };
};

export type SeedWithdrawalFilterOptions = {
  speciesNames: string[];
  seedBankNames: string[];
  destinations: string[];
};

type SeedWithdrawalApiResult = {
  id: string;
  accession_id: string;
  accession_facility_id?: string;
  batch_id?: string;
  batch_batchNumber?: string;
  batch_facility_name?: string;
  'estimatedCount(raw)'?: string;
  'estimatedWeightQuantity(raw)'?: string;
  'estimatedWeightUnits(raw)'?: string;
  viabilityTest_id?: string;
  withdrawnBy_firstName?: string;
  withdrawnBy_lastName?: string;
  accession_accessionNumber: string;
  accession_species_scientificName?: string;
  accession_facility_name?: string;
  accession_project_name?: string;
  date: string;
  destination?: string;
  notes?: string;
  'purpose(raw)'?: string;
  customPurpose?: string;
  'quantity(raw)'?: string;
  'units(raw)'?: string;
};

type SearchSeedWithdrawalApiResponse = {
  /** Returned when the search service capped the response and more rows remain. */
  cursor?: string;
  results: SeedWithdrawalApiResult[];
};

export type SeedWithdrawalSearchResults = {
  cursor?: string;
  results: SearchSeedWithdrawalPayload[];
};

export type SearchSeedWithdrawalsApiArgs = {
  organizationId?: number;
  withdrawalIds?: number[];
  searchTerm?: string;
  accessionNumber?: string;
  date?: { minDate?: string; maxDate?: string };
  purposes?: SeedWithdrawalPurpose[];
  customPurposes?: string[];
  speciesNames?: string[];
  seedBankName?: string;
  destinations?: string[];
  projectNames?: string[];
  notes?: string;
  withdrawnByName?: string;
  sortOrder?: SearchSortOrderElement[];
  limit?: number;
  offset?: number;
  /** A cursor from a previous response, to continue that search where it left off. */
  cursor?: string;
};

export type SearchSeedWithdrawalPayload = {
  id: number;
  accessionId: number;
  accessionNumber: string;
  batchId?: number;
  batchNumber?: string;
  date: string;
  estimatedCount?: number;
  estimatedWeightQuantity?: number;
  estimatedWeightUnits?: UnitType;
  destination?: string;
  notes?: string;
  projectName?: string;
  purpose?: SeedWithdrawalPurpose;
  customPurpose?: string;
  quantity?: number;
  seedBankId?: number;
  seedBankName?: string;
  speciesName?: string;
  units?: UnitType;
  viabilityTestId?: number;
  withdrawnByName?: string;
};

export const {
  useLazyCountSeedWithdrawalsQuery,
  useLazySearchSeedWithdrawalsFilterOptionsQuery,
  useLazySearchSeedWithdrawalsQuery,
} = injectedRtkApi;
