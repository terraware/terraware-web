import { Point } from 'src/queries/generated/nurseryWithdrawals';
import {
  FieldValuesPayload,
  PrefixedSearch,
  SearchCountApiResponse,
  SearchRequestPayload,
  SearchSortOrderElement,
} from 'src/queries/generated/search';
import { NurseryWithdrawalPurpose } from 'src/types/Batch';
import { parseSearchTerm } from 'src/utils/search';

import { baseApi as api } from '../baseApi';
import { QueryTagTypes } from '../tags';

export type WithdrawalPhotoSearchEntry = {
  capturedLocalTime?: string;
  gpsCoordinates: Point;
  photoId: number;
  withdrawalId: number;
  withdrawnDate: string;
};

const parseSearchNurseryWithdrawalsArgs = (
  args: SearchNurseryWithdrawalsApiArgs,
  fields: string[]
): SearchRequestPayload => {
  const searchChildren: PrefixedSearch['search'][] = [];

  if (args.organizationId) {
    searchChildren.push({
      operation: 'field',
      field: 'facility_organization_id',
      values: [`${args.organizationId}`],
    });
  }

  if (args.withdrawalId) {
    searchChildren.push({
      operation: 'field',
      field: 'id',
      values: [`${args.withdrawalId}`],
    });
  }

  if (args.plantingSiteId) {
    searchChildren.push({
      operation: 'field',
      field: 'delivery.plantings.plantingSite.id',
      values: [`${args.plantingSiteId}`],
    });
  }

  if (args.searchTerm) {
    const { type, values } = parseSearchTerm(args.searchTerm);
    searchChildren.push({
      operation: 'or',
      children: [
        {
          operation: 'field',
          field: 'facility_name',
          type,
          values,
        },
        {
          operation: 'field',
          field: 'destinationName',
          type,
          values,
        },
        {
          operation: 'field',
          field: 'batchWithdrawals.batch_species_scientificName',
          type,
          values,
        },
      ],
    });
  }

  if (args.projectNames?.length) {
    searchChildren.push({
      operation: 'or',
      children: [
        {
          operation: 'field',
          field: 'batchWithdrawals.batch_project_name',
          type: 'Exact',
          values: args.projectNames,
        },
        {
          operation: 'field',
          field: 'batchWithdrawals.destinationBatchProjectName',
          type: 'Exact',
          values: args.projectNames,
        },
      ],
    });
  }

  if (args.withdrawnDate) {
    const minDate = args.withdrawnDate.minDate ?? '1900-01-01';
    const maxDate = args.withdrawnDate.maxDate ?? '9999-12-31';
    searchChildren.push({
      operation: 'field',
      field: 'withdrawnDate',
      type: 'Range',
      values: [minDate, maxDate],
    });
  }

  if (args.plantingDate) {
    const minDate = args.plantingDate.minDate ?? '1900-01-01';
    const maxDate = args.plantingDate.maxDate ?? '9999-12-31';
    searchChildren.push({
      operation: 'field',
      field: 'plantingDateRequest_date',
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
          ? [
              {
                operation: 'field' as const,
                field: 'purpose(raw)',
                type: 'Exact' as const,
                values: args.purposes,
              },
            ]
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

  if (args.nurseryName) {
    searchChildren.push({
      operation: 'field',
      field: 'facility_name',
      type: 'Exact',
      values: [args.nurseryName],
    });
  }

  if (args.destinationNames?.length) {
    searchChildren.push({
      operation: 'field',
      field: 'destinationName',
      type: 'Exact',
      values: args.destinationNames,
    });
  }

  if (args.plantingSeasonIds?.length) {
    searchChildren.push({
      operation: 'field',
      field: 'plantingSeason_id',
      type: 'Exact',
      values: args.plantingSeasonIds.map(String),
    });
  }

  if (args.stratumNames?.length) {
    searchChildren.push({
      operation: 'field',
      field: 'stratumNames',
      type: 'Exact',
      values: args.stratumNames,
    });
  }

  if (args.substratumNames?.length) {
    searchChildren.push({
      operation: 'field',
      field: 'substratumShortNames',
      type: 'Exact',
      values: args.substratumNames,
    });
  }

  if (args.speciesNames?.length) {
    searchChildren.push({
      operation: 'field',
      field: 'batchWithdrawals_batch_species_scientificName',
      type: 'Exact',
      values: args.speciesNames,
    });
  }

  if (args.totalWithdrawn) {
    const minValue = args.totalWithdrawn.minValue?.toString() ?? '0';
    const maxValue = args.totalWithdrawn.maxValue?.toString() ?? '999999999';
    searchChildren.push({
      operation: 'field',
      field: 'totalWithdrawn(raw)',
      type: 'Range',
      values: [minValue, maxValue],
    });
  }

  const sortOrder = args.sortOrder?.flatMap((orderOption) => {
    switch (orderOption.field) {
      case 'nurseryName':
        return [
          {
            ...orderOption,
            field: 'facility_name',
          },
        ];
      case 'stratumName':
        return [
          {
            ...orderOption,
            field: 'stratumNames',
          },
        ];
      case 'substratumShortName':
        return [
          {
            ...orderOption,
            field: 'substratumShortNames',
          },
        ];
      case 'projectNames':
        return [
          {
            ...orderOption,
            field: 'batchWithdrawals.batch_project_name',
          },
          {
            ...orderOption,
            field: 'batchWithdrawals.destinationBatchProjectName',
          },
        ];
      case 'speciesNames':
        return [
          {
            ...orderOption,
            field: 'batchWithdrawals.batch_species_scientificName',
          },
        ];
      case 'plantingSeasonName':
        return [
          {
            ...orderOption,
            field: 'plantingSeason_name',
          },
        ];
      case 'plantingDate':
        return [
          {
            ...orderOption,
            field: 'plantingDateRequest_date',
          },
        ];
      default:
        return [orderOption];
    }
  });

  return {
    prefix: 'nurseryWithdrawals',
    fields,
    search: {
      operation: 'and',
      children: searchChildren,
    },
    count: args.limit,
    cursor: args.offset?.toString(),
    sortOrder: [
      ...(sortOrder ?? []),
      { field: 'id', direction: 'Descending' },
      { field: 'batchWithdrawals.batch_species_scientificName' },
    ],
  };
};

const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    searchNurseryWithdrawalsFilterOptions: build.query<NurseryWithdrawalFilterOptions, number>({
      query: (organizationId) => ({
        url: '/api/v1/search/values',
        method: 'POST',
        body: {
          prefix: 'nurseryWithdrawals',
          fields: [
            'facility_name',
            'destinationName',
            'stratumNames',
            'substratumShortNames',
            'batchWithdrawals_batch_species_scientificName',
          ],
          search: {
            operation: 'field',
            field: 'facility_organization_id',
            values: [`${organizationId}`],
          },
          count: 0,
        },
      }),
      providesTags: [{ type: QueryTagTypes.NurseryWithdrawals }],
      transformResponse: (result: SearchNurseryWithdrawalFilterOptionsApiResponse) => ({
        nurseryNames: result.results.facility_name.values.filter((value) => value !== null),
        destinationNames: result.results.destinationName.values.filter(
          (value): value is string => typeof value === 'string' && value.trim() !== ''
        ),
        stratumNames: result.results.stratumNames.values.filter((value) => value !== null),
        substratumNames: result.results.substratumShortNames.values.filter((value) => value !== null),
        speciesNames: result.results.batchWithdrawals_batch_species_scientificName.values.filter(
          (value) => value !== null
        ),
      }),
    }),

    searchNurseryWithdrawals: build.query<SearchNurseryWithdrawalPayload[], SearchNurseryWithdrawalsApiArgs>({
      query: (args) => {
        return {
          url: '/api/v1/search',
          method: 'POST',
          body: parseSearchNurseryWithdrawalsArgs(args, [
            'id',
            'delivery_id',
            'withdrawnDate',
            'purpose(raw)',
            'customPurpose',
            'facility_name',
            'destinationName',
            'stratumNames',
            'substratumNames',
            'substratumShortNames',
            'totalWithdrawn(raw)',
            'hasReassignments',
            'batchWithdrawals.batch_project_name',
            'batchWithdrawals.batch_species_scientificName',
            'batchWithdrawals.activeGrowthQuantityWithdrawn(raw)',
            'batchWithdrawals.germinatingQuantityWithdrawn(raw)',
            'batchWithdrawals.hardeningOffQuantityWithdrawn(raw)',
            'batchWithdrawals.readyQuantityWithdrawn(raw)',
            'batchWithdrawals.destinationBatchProjectName',
            'plantingSeason_name',
            'plantingDateRequest_date',
            'undoesWithdrawalId',
            'undoneByWithdrawalId',
            'undoesWithdrawalDate',
          ]),
        };
      },
      providesTags: (results) => [
        ...(results?.map((result) => ({ type: QueryTagTypes.NurseryWithdrawals, id: result.withdrawalId })) ?? []),
        ...(results?.flatMap((result) =>
          result.deliveryId !== undefined ? [{ type: QueryTagTypes.Deliveries, id: result.deliveryId }] : []
        ) ?? []),
        { type: QueryTagTypes.NurseryWithdrawals, id: 'LIST' },
      ],
      transformResponse: (response: SearchNurseryWithdrawalApiResponse) =>
        response.results.map((result): SearchNurseryWithdrawalPayload => {
          const totalBySpecies: Record<string, number> = {};
          result.batchWithdrawals?.forEach((batchWithdrawal) => {
            const speciesName = batchWithdrawal.batch_species_scientificName;
            const totalWithdrawn =
              Number(batchWithdrawal['activeGrowthQuantityWithdrawn(raw)']) +
              Number(batchWithdrawal['germinatingQuantityWithdrawn(raw)']) +
              Number(batchWithdrawal['hardeningOffQuantityWithdrawn(raw)']) +
              Number(batchWithdrawal['readyQuantityWithdrawn(raw)']);

            totalBySpecies[speciesName] = (totalBySpecies[speciesName] ?? 0) + totalWithdrawn;
          });
          const species = Object.entries(totalBySpecies).map(([name, totalWithdrawn]) => ({ name, totalWithdrawn }));
          return {
            withdrawalId: Number(result.id),
            deliveryId: result.delivery_id ? Number(result.delivery_id) : undefined,
            withdrawnDate: result.withdrawnDate,
            purpose: result['purpose(raw)'] as NurseryWithdrawalPurpose,
            customPurpose: result.customPurpose,
            nurseryName: result.facility_name,
            destinationName: result.destinationName,
            stratumName: result.stratumNames,
            substratumName: result.substratumNames,
            substratumShortName: result.substratumShortNames,
            totalWithdrawn: Number(result['totalWithdrawn(raw)']),
            hasReassignments: result.hasReassignments === 'true',
            projectNames: Array.from(
              new Set(
                (result.batchWithdrawals ?? [])
                  .flatMap((batchWithdrawal) => [
                    batchWithdrawal.batch_project_name,
                    batchWithdrawal.destinationBatchProjectName,
                  ])
                  .filter((projectName): projectName is string => projectName !== undefined)
              )
            ).sort(),
            species,
            speciesNames: Array.from(new Set(species.map((s) => s.name))).sort(),
            plantingSeasonName: result.plantingSeason_name,
            plantingDate: result.plantingDateRequest_date,
            undoesWithdrawalDate: result.undoesWithdrawalDate,
            undoesWithdrawalId: result.undoesWithdrawalId ? Number(result.undoesWithdrawalId) : undefined,

            undoneByWithdrawalId: result.undoneByWithdrawalId ? Number(result.undoneByWithdrawalId) : undefined,
          };
        }),
    }),

    countNurseryWithdrawals: build.query<number, SearchNurseryWithdrawalsApiArgs>({
      query: (args) => {
        const payload = parseSearchNurseryWithdrawalsArgs(args, []);
        return {
          url: '/api/v1/search/count',
          method: 'POST',
          body: { ...payload, count: undefined, cursor: undefined },
        };
      },
      providesTags: [{ type: QueryTagTypes.NurseryWithdrawals, id: 'LIST' }],
      transformResponse: (response: SearchCountApiResponse) => response.count,
    }),

    searchNurseryWithdrawalPhotos: build.query<WithdrawalPhotoSearchEntry[], SearchNurseryWithdrawalPhotosApiArgs>({
      query: ({ plantingSiteId }) => ({
        url: '/api/v1/search',
        method: 'POST',
        body: {
          prefix: 'nurseryWithdrawalPhotos',
          fields: ['capturedLocalTime', 'fileId', 'gpsCoordinate', 'withdrawal.id', 'withdrawal.withdrawnDate'],
          search: {
            operation: 'field',
            field: 'withdrawal.delivery.plantings.plantingSite.id',
            values: [`${plantingSiteId}`],
          },
          count: 0,
        },
      }),
      providesTags: [{ type: QueryTagTypes.NurseryWithdrawals, id: 'LIST' }],
      transformResponse: (response: SearchNurseryWithdrawalPhotosApiResponse): WithdrawalPhotoSearchEntry[] =>
        response.results.flatMap((result): WithdrawalPhotoSearchEntry[] => {
          if (!result.gpsCoordinate || !result.withdrawal?.id || !result.withdrawal.withdrawnDate || !result.fileId) {
            return [];
          }

          let point: Point;
          try {
            point = JSON.parse(result.gpsCoordinate) as Point;
          } catch {
            return [];
          }
          if (point?.type !== 'Point' || !Array.isArray(point.coordinates) || point.coordinates.length < 2) {
            return [];
          }

          return [
            {
              capturedLocalTime: result.capturedLocalTime,
              gpsCoordinates: point,
              photoId: Number(result.fileId),
              withdrawalId: Number(result.withdrawal.id),
              withdrawnDate: result.withdrawal.withdrawnDate,
            },
          ];
        }),
    }),
  }),
});

type SearchNurseryWithdrawalFilterOptionsApiResponse = {
  results: Record<
    | 'facility_name'
    | 'destinationName'
    | 'stratumNames'
    | 'substratumShortNames'
    | 'batchWithdrawals_batch_species_scientificName',
    Pick<FieldValuesPayload, 'values'>
  >;
};

type NurseryWithdrawalFilterOptions = {
  nurseryNames: string[];
  destinationNames: string[];
  stratumNames: string[];
  substratumNames: string[];
  speciesNames: string[];
};

type SearchNurseryWithdrawalPhotosApiArgs = {
  plantingSiteId: number;
};

type NurseryWithdrawalPhotoApiResult = {
  capturedLocalTime?: string;
  fileId?: string;
  gpsCoordinate?: string;
  withdrawal?: {
    id?: string;
    withdrawnDate?: string;
  };
};

type SearchNurseryWithdrawalPhotosApiResponse = {
  results: NurseryWithdrawalPhotoApiResult[];
};

export type SearchNurseryWithdrawalsApiArgs = {
  organizationId?: number;
  withdrawalId?: number;
  plantingSiteId?: number;
  searchTerm?: string;
  withdrawnDate?: { minDate?: string; maxDate?: string };
  purposes?: NurseryWithdrawalPurpose[];
  customPurposes?: string[];
  projectNames?: string[];
  nurseryName?: string;
  destinationNames?: string[];
  plantingSeasonIds?: number[];
  plantingDate?: { minDate?: string; maxDate?: string };
  stratumNames?: string[];
  substratumNames?: string[];
  speciesNames?: string[];
  totalWithdrawn?: { minValue?: number; maxValue?: number };
  sortOrder?: SearchSortOrderElement[];
  limit?: number;
  offset?: number;
};

type NurseryWithdrawalBatchApiResult = {
  'activeGrowthQuantityWithdrawn(raw)': string;
  batch_project_name?: string;
  batch_species_scientificName: string;
  destinationBatchProjectName?: string;
  'germinatingQuantityWithdrawn(raw)': string;
  'hardeningOffQuantityWithdrawn(raw)': string;
  'readyQuantityWithdrawn(raw)': string;
};

type NurseryWithdrawalApiResult = {
  id: string;
  delivery_id?: string;
  withdrawnDate: string;
  'purpose(raw)': string;
  customPurpose?: string;
  facility_name: string;
  destinationName?: string;
  stratumNames?: string;
  substratumNames?: string;
  substratumShortNames?: string;
  'totalWithdrawn(raw)': string;
  hasReassignments: string;
  batchWithdrawals: NurseryWithdrawalBatchApiResult[];
  plantingSeason_name?: string;
  plantingDateRequest_date?: string;
  undoesWithdrawalId?: string;
  undoneByWithdrawalId?: string;
  undoesWithdrawalDate?: string;
};

type SearchNurseryWithdrawalApiResponse = {
  results: NurseryWithdrawalApiResult[];
};

export type SearchNurseryWithdrawalSpecies = {
  name: string;
  totalWithdrawn: number;
};

export type SearchNurseryWithdrawalPayload = {
  withdrawalId: number;
  deliveryId?: number;
  withdrawnDate: string;
  purpose: NurseryWithdrawalPurpose;
  customPurpose?: string;
  nurseryName: string;
  destinationName?: string;
  stratumName?: string;
  substratumName?: string;
  substratumShortName?: string;
  totalWithdrawn: number;
  species: SearchNurseryWithdrawalSpecies[];
  speciesNames?: string[];
  projectNames?: string[];
  plantingSeasonName?: string;
  plantingDate?: string;
  hasReassignments: boolean;
  undoesWithdrawalId?: number;
  undoneByWithdrawalId?: number;
  undoesWithdrawalDate?: string;
};

export const {
  useLazySearchNurseryWithdrawalsFilterOptionsQuery,
  useSearchNurseryWithdrawalsQuery,
  useLazySearchNurseryWithdrawalsQuery,
  useLazyCountNurseryWithdrawalsQuery,
  useSearchNurseryWithdrawalPhotosQuery,
} = injectedRtkApi;
