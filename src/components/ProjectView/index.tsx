import { type JSX, useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router';

import { Box, Grid, Typography, useTheme } from '@mui/material';
import { skipToken } from '@reduxjs/toolkit/query';
import { DropdownItem } from '@terraware/web-components';

import CannotDeleteApplicationProject from 'src/components/ProjectView/CannotDeleteApplicationProject';
import DeleteConfirmationDialog from 'src/components/ProjectView/DeleteConfirmationDialog';
import ProjectEditModal from 'src/components/ProjectView/ProjectEditModal';
import BackToLink from 'src/components/common/BackToLink';
import Card from 'src/components/common/Card';
import OptionsMenu from 'src/components/common/OptionsMenu';
import TextField from 'src/components/common/Textfield/Textfield';
import Button from 'src/components/common/button/Button';
import { APP_PATHS } from 'src/constants';
import { useBotanicalCountries } from 'src/hooks/useBotanicalCountries';
import { useProjects } from 'src/hooks/useProjects';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useLocalization, useOrganization, useUser } from 'src/providers';
import { useListApplicationsQuery } from 'src/queries/generated/applications';
import { useDeleteProjectMutation, useGetProjectQuery } from 'src/queries/generated/projects';
import { getCountryByCode } from 'src/utils/country';
import { isAdmin } from 'src/utils/organization';
import useSnackbar from 'src/utils/useSnackbar';
import useStateLocation, { getLocation } from 'src/utils/useStateLocation';

export default function ProjectView(): JSX.Element {
  const theme = useTheme();

  const snackbar = useSnackbar();
  const navigate = useSyncNavigate();
  const location = useStateLocation();
  const { strings, countries } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const { user } = useUser();
  const isFunder = user?.userType === 'Funder';

  const { availableProjects } = useProjects();
  const showProjectLocation = (availableProjects?.length ?? 0) > 1;
  const { getBotanicalCountryName } = useBotanicalCountries(!showProjectLocation);
  const pathParams = useParams<{ projectId: string }>();
  const projectId = Number(pathParams.projectId);

  const { data, refetch } = useGetProjectQuery(projectId, { skip: !projectId || isNaN(projectId) });
  const project = data?.project;

  const [deleteProject, { isError: isDeleteError, isSuccess: isDeleteSuccess }] = useDeleteProjectMutation();

  const [isDeleteConfirmationOpen, setIsDeleteConfirmationOpen] = useState<boolean>(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);

  const { currentData: projectApplicationsData } = useListApplicationsQuery(
    projectId && !isNaN(projectId) && !isFunder ? { projectId } : skipToken
  );
  const projectHasApplication = projectApplicationsData ? projectApplicationsData.applications.length > 0 : undefined;

  const onOptionItemClick = useCallback((optionItem: DropdownItem) => {
    switch (optionItem.value) {
      case 'delete': {
        setIsDeleteConfirmationOpen(true);
      }
    }
  }, []);

  const onDeleteConfirmationDialogClose = useCallback(() => setIsDeleteConfirmationOpen(false), []);
  const onDeleteConfirmationDialogSubmit = useCallback(() => {
    void deleteProject(projectId);
  }, [deleteProject, projectId]);

  const reloadProject = useCallback(() => {
    void refetch();
  }, [refetch]);

  const goToProjects = useCallback(() => navigate(getLocation(APP_PATHS.PROJECTS, location)), [navigate, location]);

  useEffect(() => {
    if (isDeleteError) {
      snackbar.toastError();
    } else if (isDeleteSuccess && selectedOrganization) {
      goToProjects();
    }
  }, [selectedOrganization, isDeleteError, isDeleteSuccess, snackbar, goToProjects]);

  const rightComponents = useMemo(
    () =>
      isAdmin(selectedOrganization) && (
        <Grid>
          <Button
            label={strings.EDIT_PROJECT}
            icon='iconEdit'
            onClick={() => setIsEditModalOpen(true)}
            size='medium'
            id='editProject'
          />
          <OptionsMenu
            onOptionItemClick={onOptionItemClick}
            optionItems={[{ label: strings.DELETE, value: 'delete', type: 'destructive' }]}
          />
        </Grid>
      ),
    [onOptionItemClick, selectedOrganization, strings]
  );

  return (
    <Box component='main' sx={{ display: 'flex', flexDirection: 'column', paddingRight: theme.spacing(4) }}>
      {isAdmin(selectedOrganization) && (
        <ProjectEditModal
          open={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          project={project}
          reload={reloadProject}
        />
      )}
      <Card flushMobile style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, borderRadius: '24px' }}>
        <Grid
          container
          sx={{
            padding: theme.spacing(0, 0, 2, 0),
          }}
        >
          <Grid size={12}>
            <BackToLink
              id='back'
              to={APP_PATHS.PROJECTS}
              name={strings.PROJECTS}
              style={{ marginBottom: theme.spacing(3) }}
            />
          </Grid>
          <Grid
            size={12}
            sx={{
              paddingLeft: theme.spacing(3),
              display: 'flex',
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Grid>
              <Typography
                sx={{
                  fontSize: '24px',
                  fontWeight: 600,
                  margin: 0,
                  wordBreak: 'break-all',
                }}
              >
                {project?.name || ''}
              </Typography>
            </Grid>
            {rightComponents}
          </Grid>
        </Grid>
        <Grid
          container
          sx={{
            backgroundColor: theme.palette.TwClrBg,
            borderRadius: theme.spacing(1),
            padding: theme.spacing(3, 4),
            margin: 0,
          }}
        >
          <Grid size={4}>
            <TextField label={strings.NAME} id='name' type='text' value={project?.name} display={true} />
          </Grid>
          <Grid size={8}>
            <TextField
              label={strings.DESCRIPTION}
              id='description'
              type='text'
              value={project?.description}
              display={true}
            />
          </Grid>
          {showProjectLocation && (
            <>
              <Grid
                size={4}
                sx={{
                  paddingTop: theme.spacing(3),
                }}
              >
                <TextField
                  label={strings.COUNTRY}
                  id='country'
                  type='text'
                  value={project?.countryCode ? getCountryByCode(countries ?? [], project.countryCode)?.name : ''}
                  display={true}
                />
              </Grid>
              <Grid
                size={4}
                sx={{
                  paddingTop: theme.spacing(3),
                }}
              >
                <TextField
                  label={strings.BOTANICAL_COUNTRY}
                  id='botanicalCountry'
                  type='text'
                  value={getBotanicalCountryName(project?.botanicalCountryCode) ?? ''}
                  display={true}
                />
              </Grid>
            </>
          )}
        </Grid>
      </Card>
      {projectHasApplication ? (
        <CannotDeleteApplicationProject open={isDeleteConfirmationOpen} onClose={onDeleteConfirmationDialogClose} />
      ) : (
        <DeleteConfirmationDialog
          open={isDeleteConfirmationOpen}
          onClose={onDeleteConfirmationDialogClose}
          onSubmit={onDeleteConfirmationDialogSubmit}
        />
      )}
    </Box>
  );
}
