import { type JSX, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router';

import { Box, Grid, Typography, useTheme } from '@mui/material';
import { skipToken } from '@reduxjs/toolkit/query';
import { getDateDisplayValue } from '@terraware/web-components/utils';

import PageSnackbar from 'src/components/PageSnackbar';
import BackToLink from 'src/components/common/BackToLink';
import TextField from 'src/components/common/Textfield/Textfield';
import Button from 'src/components/common/button/Button';
import { APP_PATHS } from 'src/constants';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useOrganization } from 'src/providers/hooks';
import { useListOrganizationUsersQuery } from 'src/queries/generated/organizationUsers';
import strings from 'src/strings';
import { roleName } from 'src/types/Organization';
import { isAdmin } from 'src/utils/organization';
import useDeviceInfo from 'src/utils/useDeviceInfo';

import PersonModal from './PersonModal';

export default function PersonDetailsView(): JSX.Element {
  const { selectedOrganization } = useOrganization();
  const theme = useTheme();
  const navigate = useSyncNavigate();
  const { personId } = useParams<{ personId: string }>();
  const [editPersonModalOpened, setEditPersonModalOpened] = useState(false);
  const { isMobile } = useDeviceInfo();

  const { currentData: organizationUsersData } = useListOrganizationUsersQuery(selectedOrganization?.id ?? skipToken);
  const person = useMemo(
    () => organizationUsersData?.users.find((user) => user.id.toString() === personId),
    [organizationUsersData, personId]
  );

  useEffect(() => {
    if (organizationUsersData && !person) {
      navigate(APP_PATHS.PEOPLE);
    }
  }, [organizationUsersData, person, navigate]);

  const getDateAdded = () => {
    if (person?.addedTime) {
      return getDateDisplayValue(person.addedTime);
    }
  };

  const gridSize = (defaultSize?: number) => {
    if (isMobile) {
      return 12;
    }
    return defaultSize || 4;
  };

  return (
    <Box
      component='main'
      sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', paddingRight: theme.spacing(4) }}
    >
      <Grid
        container
        sx={{
          backgroundColor: theme.palette.TwClrBg,
          borderRadius: theme.spacing(1),
          padding: theme.spacing(3, 4),
          margin: 0,
        }}
      >
        {isAdmin(selectedOrganization) && (
          <PersonModal open={editPersonModalOpened} onClose={() => setEditPersonModalOpened(false)} person={person} />
        )}
        <Grid
          container
          size={12}
          sx={{
            padding: theme.spacing(0, 0, 2, 0),
          }}
        >
          <Grid size={12}>
            <BackToLink
              id='back'
              to={APP_PATHS.PEOPLE}
              name={strings.PEOPLE}
              style={{ marginBottom: theme.spacing(3) }}
            />
          </Grid>
          <Grid
            size={12}
            sx={{
              padding: theme.spacing(0, 3),
              display: 'flex',
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Grid size={9}>
              <Typography
                sx={{
                  fontSize: '24px',
                  fontWeight: 600,
                  margin: 0,
                  wordBreak: 'break-all',
                }}
              >
                {person?.email}
              </Typography>
            </Grid>
            <Grid size={3}>
              {isAdmin(selectedOrganization) &&
                (isMobile ? (
                  <Button
                    icon='iconEdit'
                    priority='primary'
                    size='medium'
                    onClick={() => setEditPersonModalOpened(true)}
                    style={{ float: 'right' }}
                  />
                ) : (
                  <Button
                    label={strings.EDIT_PERSON}
                    icon='iconEdit'
                    priority='primary'
                    size='medium'
                    onClick={() => setEditPersonModalOpened(true)}
                    style={{ float: 'right' }}
                  />
                ))}
            </Grid>
          </Grid>
          <Grid size={12}>
            <PageSnackbar />
          </Grid>
        </Grid>
        <Grid
          container
          sx={{
            backgroundColor: theme.palette.TwClrBg,
            borderRadius: '32px',
            padding: theme.spacing(3),
          }}
          size={12}
        >
          <Grid
            size={gridSize()}
            sx={{
              paddingBottom: theme.spacing(2),
            }}
          >
            <TextField label={strings.EMAIL} id='email' type='text' value={person?.email} display={true} />
          </Grid>
          <Grid
            size={gridSize()}
            sx={{
              paddingBottom: theme.spacing(2),
            }}
          >
            <TextField label={strings.FIRST_NAME} id='firstName' type='text' value={person?.firstName} display={true} />
          </Grid>
          <Grid
            size={gridSize()}
            sx={{
              paddingBottom: theme.spacing(2),
            }}
          >
            <TextField label={strings.LAST_NAME} id='lastName' type='text' value={person?.lastName} display={true} />
          </Grid>
          <Grid
            size={gridSize()}
            sx={{
              paddingBottom: isMobile ? theme.spacing(2) : 0,
            }}
          >
            <TextField
              label={strings.ROLE}
              id='role'
              type='text'
              value={person ? roleName(person.role) : ''}
              display={true}
            />
          </Grid>
          <Grid size={gridSize()}>
            <TextField label={strings.DATE_ADDED} id='addedTime' type='text' value={getDateAdded()} display={true} />
          </Grid>
        </Grid>
      </Grid>
    </Box>
  );
}
