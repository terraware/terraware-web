import { type JSX, useCallback, useMemo } from 'react';

import { Box, Grid, useTheme } from '@mui/material';
import { PillListItem, Textfield } from '@terraware/web-components';
import { PillList } from '@terraware/web-components';

import ProjectEntityFilter, {
  EntitySpecificFilterConfig,
} from 'src/components/ProjectNewView/flow/ProjectEntityFilter';
import { ProjectEntityFilters } from 'src/components/ProjectNewView/flow/useProjectEntitySelection';
import { useProjects } from 'src/hooks/useProjects';
import strings from 'src/strings';

interface ProjectEntitySearchProps {
  searchValue: string;
  onSearch: (value: string) => void;
  entitySpecificFilterConfigs: EntitySpecificFilterConfig[];
  filters: ProjectEntityFilters;
  setFilters: (value: ProjectEntityFilters) => void;
}

export type PillListItemWithEmptyValue = PillListItem<string> & { emptyValue: unknown };

export default function ProjectEntitySearch(props: ProjectEntitySearchProps): JSX.Element | null {
  const { searchValue, onSearch, entitySpecificFilterConfigs, filters, setFilters } = props;

  const theme = useTheme();

  const { availableProjects: projects } = useProjects();

  const projectEntityFilterConfig: EntitySpecificFilterConfig | undefined = useMemo(
    () =>
      projects?.length
        ? {
            label: strings.PROJECT,
            initialSelection: filters.projectIds || [],
            filterKey: 'projectIds',
            options: projects?.map((project) => project.id) || [],
            renderOption: (projectId: string | number | null) =>
              (projects || []).find((project) => project.id === projectId)?.name || '',
            pillModifier: (_filters: ProjectEntityFilters): PillListItemWithEmptyValue[] => {
              const projectIds = _filters.projectIds || [];
              if (projectIds.length === 0) {
                return [];
              }

              return [
                {
                  id: 'projectIds',
                  label: strings.PROJECT,
                  value:
                    projectIds[0] === null
                      ? strings.NO_PROJECT
                      : projectIds
                          .map((projectId) => (projects || []).find((project) => project.id === projectId))
                          .map((project) => project?.name)
                          .join(','),
                  emptyValue: [],
                },
              ];
            },
          }
        : undefined,
    [filters.projectIds, projects]
  );

  const filterPillData = useMemo<PillListItemWithEmptyValue[]>(
    () => [
      ...(projectEntityFilterConfig ? projectEntityFilterConfig.pillModifier(filters) : []),
      ...entitySpecificFilterConfigs.map((config) => config.pillModifier(filters)).flat(),
    ],
    [entitySpecificFilterConfigs, filters, projectEntityFilterConfig]
  );

  const onRemovePillList = useCallback(
    (filterId: string) => {
      const filter = filterPillData?.find((filterPillDatum) => filterPillDatum.id === filterId);
      setFilters({ [filterId]: filter?.emptyValue || null });
    },
    [filterPillData, setFilters]
  );

  return (
    <Grid container>
      <Grid size={12}>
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
              onChange={(value) => onSearch(value as string)}
              value={searchValue}
              iconRight='cancel'
              onClickRightIcon={() => onSearch('')}
            />
          </Box>
          {entitySpecificFilterConfigs.map((filterConfig, index) => (
            <ProjectEntityFilter filterConfig={filterConfig} setFilters={setFilters} key={index} />
          ))}
          {projectEntityFilterConfig && (
            <ProjectEntityFilter filterConfig={projectEntityFilterConfig} setFilters={setFilters} />
          )}
        </Box>
      </Grid>
      <Grid
        size={12}
        sx={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          marginTop: theme.spacing(2),
        }}
      >
        <PillList data={filterPillData} onRemove={onRemovePillList} />
      </Grid>
    </Grid>
  );
}
