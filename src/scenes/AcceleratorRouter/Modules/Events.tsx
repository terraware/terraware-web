import { type JSX } from 'react';

import { Box, Grid, Typography, useTheme } from '@mui/material';
import { Button, TableColumnType } from '@terraware/web-components';

import Card from 'src/components/common/Card';
import Table from 'src/components/common/table';
import { APP_PATHS } from 'src/constants';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useUser } from 'src/providers';
import EventsCellRenderer from 'src/scenes/AcceleratorRouter/Modules/EventsCellRenderer';
import strings from 'src/strings';
import { Module, ModuleEvent } from 'src/types/Module';

interface ModuleEventsProps {
  module?: Module;
  events?: ModuleEvent[];
}

const columns = (): TableColumnType[] => [
  {
    key: 'id',
    name: strings.ID,
    type: 'string',
  },
  {
    key: 'status',
    name: strings.STATUS,
    type: 'string',
  },
  {
    key: 'startTime',
    name: strings.START_TIME,
    type: 'string',
  },
  {
    key: 'endTime',
    name: strings.END_TIME,
    type: 'string',
  },
  {
    key: 'meetingUrl',
    name: strings.MEETING_URL,
    type: 'string',
  },
  {
    key: 'recordingUrl',
    name: strings.RECORDING_URL,
    type: 'string',
  },
  {
    key: 'slidesUrl',
    name: strings.SLIDES_URL,
    type: 'string',
  },
  {
    key: 'projects',
    name: strings.PROJECTS,
    type: 'string',
  },
];

export default function ModuleEvents({ events, module }: ModuleEventsProps): JSX.Element {
  const theme = useTheme();
  const navigate = useSyncNavigate();
  const { isAllowed } = useUser();
  const canEdit = isAllowed('UPDATE_PROJECT_MODULES');

  const liveSessions = events?.filter((ev) => ev.type === 'Live Session');
  const oneOnOneSessions = events?.filter((ev) => ev.type === 'One-on-One Session');
  const recordedSessions = events?.filter((ev) => ev.type === 'Recorded Session');
  const workshops = events?.filter((ev) => ev.type === 'Workshop');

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
          {strings.EVENTS}
        </Typography>
      </Box>
      <Grid container spacing={4}>
        {module && module.eventDescriptions['Live Session'] !== undefined && (
          <Grid size={12}>
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: 1,
              }}
            >
              <Typography
                color={theme.palette.TwClrTxt}
                sx={{
                  fontSize: '20px',
                  fontWeight: 600,
                }}
              >
                {strings.LIVE_SESSIONS}
              </Typography>
              {module && canEdit && (
                <Button
                  id='edit'
                  label={strings.EDIT}
                  onClick={() =>
                    navigate({
                      pathname: APP_PATHS.ACCELERATOR_MODULE_EVENTS_EDIT.replace(':moduleId', `${module.id}`),
                      search: '?type=live',
                    })
                  }
                  icon='iconEdit'
                  priority='secondary'
                  className='edit-button'
                  size='small'
                  type='productive'
                />
              )}
            </Box>
            <Box dangerouslySetInnerHTML={{ __html: module.eventDescriptions['Live Session'] }} />
            <Box
              sx={{
                marginTop: 2,
              }}
            >
              <Table
                rows={liveSessions || []}
                columns={columns}
                id={'module-liveSessions'}
                orderBy={'name'}
                Renderer={EventsCellRenderer}
              />
            </Box>
          </Grid>
        )}
        {module && module.eventDescriptions['One-on-One Session'] !== undefined && (
          <Grid size={12}>
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: 1,
              }}
            >
              <Typography
                color={theme.palette.TwClrTxt}
                sx={{
                  fontSize: '20px',
                  fontWeight: 600,
                }}
              >
                {strings.ONE_ON_ONE_SESSIONS}
              </Typography>
              {module && canEdit && (
                <Button
                  id='edit'
                  label={strings.EDIT}
                  onClick={() =>
                    navigate({
                      pathname: APP_PATHS.ACCELERATOR_MODULE_EVENTS_EDIT.replace(':moduleId', `${module.id}`),
                      search: '?type=one-on-one',
                    })
                  }
                  icon='iconEdit'
                  priority='secondary'
                  className='edit-button'
                  size='small'
                  type='productive'
                />
              )}
            </Box>
            <Box dangerouslySetInnerHTML={{ __html: module.eventDescriptions['One-on-One Session'] }} />
            <Box
              sx={{
                marginTop: 2,
              }}
            >
              <Table
                rows={oneOnOneSessions || []}
                columns={columns}
                id={'module-oneOnOneSessions'}
                orderBy={'name'}
                Renderer={EventsCellRenderer}
              />
            </Box>
          </Grid>
        )}
        {module && module.eventDescriptions['Recorded Session'] !== undefined && (
          <Grid size={12}>
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: 1,
              }}
            >
              <Typography
                color={theme.palette.TwClrTxt}
                sx={{
                  fontSize: '20px',
                  fontWeight: 600,
                }}
              >
                {strings.RECORDED_SESSIONS}
              </Typography>
              {module && canEdit && (
                <Button
                  id='edit'
                  label={strings.EDIT}
                  onClick={() =>
                    navigate({
                      pathname: APP_PATHS.ACCELERATOR_MODULE_EVENTS_EDIT.replace(':moduleId', `${module.id}`),
                      search: '?type=recorded',
                    })
                  }
                  icon='iconEdit'
                  priority='secondary'
                  className='edit-button'
                  size='small'
                  type='productive'
                />
              )}
            </Box>
            <Box dangerouslySetInnerHTML={{ __html: module.eventDescriptions['Recorded Session'] }} />
            <Box
              sx={{
                marginTop: 2,
              }}
            >
              <Table
                rows={recordedSessions || []}
                columns={columns}
                id={'module-recordedSessions'}
                orderBy={'name'}
                Renderer={EventsCellRenderer}
              />
            </Box>
          </Grid>
        )}
        {module && module.eventDescriptions.Workshop !== undefined && (
          <Grid size={12}>
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: 1,
              }}
            >
              <Typography
                color={theme.palette.TwClrTxt}
                sx={{
                  fontSize: '20px',
                  fontWeight: 600,
                }}
              >
                {strings.WORKSHOPS}
              </Typography>
              {module && canEdit && (
                <Button
                  id='edit'
                  label={strings.EDIT}
                  onClick={() =>
                    navigate({
                      pathname: APP_PATHS.ACCELERATOR_MODULE_EVENTS_EDIT.replace(':moduleId', `${module.id}`),
                      search: '?type=workshop',
                    })
                  }
                  icon='iconEdit'
                  priority='secondary'
                  className='edit-button'
                  size='small'
                  type='productive'
                />
              )}
            </Box>
            <Box dangerouslySetInnerHTML={{ __html: module.eventDescriptions.Workshop }} />
            <Box
              sx={{
                marginTop: 2,
              }}
            >
              <Table
                rows={workshops || []}
                columns={columns}
                id={'module-workshops'}
                orderBy={'name'}
                Renderer={EventsCellRenderer}
              />
            </Box>
          </Grid>
        )}
      </Grid>
    </Card>
  );
}
