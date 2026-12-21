import { type JSX, useEffect, useMemo } from 'react';

import { Box, Grid, Typography, useTheme } from '@mui/material';
import { TableColumnType } from '@terraware/web-components';

import Card from 'src/components/common/Card';
import Table from 'src/components/common/table';
import { useLazyGetModuleProjectsQuery } from 'src/queries/search/projectModules';
import strings from 'src/strings';
import { Module } from 'src/types/Module';

import ModuleProjectRenderer from './ModuleProjectRenderer';

interface ModuleDetailsProps {
  moduleId: string;
  module?: Module;
}

const columns = (): TableColumnType[] => [
  {
    key: 'projectName',
    name: strings.PROJECT,
    type: 'string',
  },
  {
    key: 'startDate',
    name: strings.START_DATE,
    type: 'string',
  },
  {
    key: 'endDate',
    name: strings.END_DATE,
    type: 'string',
  },
];

export default function ModuleDetails({ moduleId, module }: ModuleDetailsProps): JSX.Element {
  const theme = useTheme();
  const [requestListModuleProjects, moduleProjectsListResponse] = useLazyGetModuleProjectsQuery();

  useEffect(() => {
    if (module?.id) {
      void requestListModuleProjects({ moduleId, locale: 'en' }, true);
    }
  }, [module?.id, moduleId, requestListModuleProjects]);

  const tableRows = useMemo(() => {
    if (moduleProjectsListResponse.isSuccess) {
      return moduleProjectsListResponse.data;
    }
    return [];
  }, [moduleProjectsListResponse]);

  return (
    <Card flushMobile style={{ display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
      <Box
        sx={{
          marginBottom: theme.spacing(3),
          paddingBottom: theme.spacing(3),
          display: 'flex',
          alignItems: 'center',
          borderBottom: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
        }}
      >
        <Typography
          color={theme.palette.TwClrTxt}
          sx={{
            fontSize: '20px',
            fontWeight: 600,
            flexGrow: 1,
          }}
        >
          {strings.DETAILS}
        </Typography>
      </Box>
      <Grid container>
        <Grid
          sx={{
            marginBottom: theme.spacing(3),
            paddingBottom: theme.spacing(3),
            borderBottom: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
          }}
        >
          <Typography
            color={theme.palette.TwClrTxt}
            sx={{
              fontSize: '20px',
              fontWeight: 600,
            }}
          >
            {strings.OVERVIEW}
          </Typography>
          <Box dangerouslySetInnerHTML={{ __html: module?.overview || '' }} />
        </Grid>
        <Grid size={12}>
          <Typography
            color={theme.palette.TwClrTxt}
            sx={{
              fontSize: '20px',
              fontWeight: 600,
              paddingBottom: 1,
            }}
          >
            {strings.PROJECTS}
          </Typography>
          <Typography
            color={theme.palette.TwClrTxt}
            sx={{
              fontSize: '14px',
              fontWeight: 400,
            }}
          >
            {strings.MODULE_PROJECTS_DESCRIPTION}
          </Typography>
          <Box
            sx={{
              paddingTop: 4,
            }}
          >
            <Table
              rows={tableRows}
              columns={columns}
              id={'module-projects'}
              orderBy={'projectName'}
              Renderer={ModuleProjectRenderer}
            />
          </Box>
        </Grid>
      </Grid>
    </Card>
  );
}
