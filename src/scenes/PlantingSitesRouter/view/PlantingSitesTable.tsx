import React, { type JSX, useCallback, useMemo, useState } from 'react';

import { Box, Grid, useTheme } from '@mui/material';
import { PillList, PillListItem, TableColumnType, Textfield } from '@terraware/web-components';

import Card from 'src/components/common/Card';
import FilterMultiSelectContainer from 'src/components/common/FilterMultiSelectContainer';
import Table from 'src/components/common/table';
import TableSettingsButton from 'src/components/common/table/TableSettingsButton';
import { SortOrder } from 'src/components/common/table/sort';
import { useProjects } from 'src/hooks/useProjects';
import { SearchSortOrderElement } from 'src/queries/generated/search';
import { PlantingSiteSummary } from 'src/queries/search/plantingSites';
import strings from 'src/strings';
import { PlantingSitesFilters } from 'src/types/PlantingSite';
import { Project } from 'src/types/Project';

import PlantingSitesCellRenderer from './PlantingSitesCellRenderer';

interface PlantingSitesTableProps {
  isDraft?: boolean;
  results: PlantingSiteSummary[];
  temporalSearchValue: string;
  setTemporalSearchValue: React.Dispatch<React.SetStateAction<string>>;
  setSearchSortOrder: (sortOrder: SearchSortOrderElement) => void;
  filters: PlantingSitesFilters;
  setFilters: (filters: PlantingSitesFilters) => void;
}

type PillListItemWithEmptyValue = Omit<PillListItem<string>, 'id'> & {
  id: keyof PlantingSitesFilters;
  emptyValue: number[];
};

const columns = (isDraft?: boolean): TableColumnType[] => [
  {
    key: 'name',
    name: strings.NAME,
    type: 'string',
  },
  {
    key: 'description',
    name: strings.DESCRIPTION,
    type: 'string',
  },
  {
    key: 'projectName',
    name: strings.PROJECT,
    type: 'string',
  },
  { key: 'numStrata', name: strings.STRATA, type: 'number' },
  { key: 'numSubstrata', name: strings.SUBSTRATA, type: 'number' },
  ...(isDraft ? [{ key: 'createdByName', name: strings.CREATOR, type: 'string' } as TableColumnType] : []),
  { key: 'timeZoneId', name: strings.TIME_ZONE, type: 'string' },
];

export default function PlantingSitesTable(props: PlantingSitesTableProps): JSX.Element {
  const { isDraft, results, setTemporalSearchValue, temporalSearchValue, setSearchSortOrder, filters, setFilters } =
    props;

  const theme = useTheme();

  const { availableProjects: projects } = useProjects();

  const [isPresorted, setIsPresorted] = useState<boolean>(true);

  const tableColumns = useCallback(() => columns(isDraft), [isDraft]);

  const onSortChange = useCallback(
    (order: SortOrder, orderBy: string) => {
      const isClientSorted = orderBy === 'timeZoneId' || orderBy === 'createdByName';
      if (!isClientSorted) {
        setSearchSortOrder({
          field: orderBy === 'projectName' ? 'project_name' : orderBy,
          direction: order === 'asc' ? 'Ascending' : 'Descending',
        });
      }
      setIsPresorted(!isClientSorted);
    },
    [setSearchSortOrder]
  );

  const filterPillData = useMemo<PillListItemWithEmptyValue[]>(() => {
    const data: PillListItemWithEmptyValue[] = [];
    if (filters.projectIds?.length) {
      data.push({
        id: 'projectIds',
        label: strings.PROJECT,
        value: filters.projectIds?.map((id) => (projects || []).find((p) => p.id === id)?.name).join(', ') ?? '',
        emptyValue: [],
      });
    }
    return data;
  }, [projects, filters.projectIds]);

  const onRemovePillList = useCallback(
    (filterId: keyof PlantingSitesFilters) => {
      const filter = filterPillData?.find((filterPillDatum) => filterPillDatum.id === filterId);
      setFilters({ ...filters, [filterId]: filter?.emptyValue || undefined });
    },
    [filterPillData, filters, setFilters]
  );

  return (
    <Card flushMobile radius={theme.spacing(1)}>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing(1),
        }}
      >
        <Box
          sx={{
            width: '300px',
          }}
        >
          <Textfield
            placeholder={strings.SEARCH}
            iconLeft='search'
            label=''
            id='search'
            type='text'
            onChange={(value) => setTemporalSearchValue(value as string)}
            value={temporalSearchValue}
            iconRight='cancel'
            onClickRightIcon={() => setTemporalSearchValue('')}
          />
        </Box>

        <FilterMultiSelectContainer<PlantingSitesFilters>
          filters={filters}
          setFilters={setFilters}
          label={strings.PROJECTS}
          filterKey='projectIds'
          options={projects?.map((project: Project) => project.id) ?? []}
          renderOption={(id: string | number) => projects?.find((project) => project.id === id)?.name ?? ''}
        />

        <TableSettingsButton />
      </Box>

      <Grid
        sx={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          marginTop: theme.spacing(2),
        }}
      >
        <PillList data={filterPillData} onRemove={onRemovePillList} />
      </Grid>

      <Grid
        size={12}
        sx={{
          marginTop: 2,
        }}
      >
        <div>
          <Grid container spacing={4}>
            <Grid size={12}>
              <Table
                id='planting-sites-table'
                columns={tableColumns}
                rows={results}
                orderBy='name'
                Renderer={PlantingSitesCellRenderer}
                sortHandler={onSortChange}
                isPresorted={isPresorted}
              />
            </Grid>
          </Grid>
        </div>
      </Grid>
    </Card>
  );
}
