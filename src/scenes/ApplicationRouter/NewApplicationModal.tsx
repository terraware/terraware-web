import { type JSX, useCallback, useEffect, useState } from 'react';

import { FormControlLabel, Grid, Radio, RadioGroup, useTheme } from '@mui/material';
import { skipToken } from '@reduxjs/toolkit/query';
import { BusySpinner, Dropdown, DropdownItem } from '@terraware/web-components';

import DialogBox from 'src/components/common/DialogBox/DialogBox';
import TextField from 'src/components/common/Textfield/Textfield';
import Button from 'src/components/common/button/Button';
import useCreateApplication from 'src/hooks/useCreateApplication';
import useNavigateTo from 'src/hooks/useNavigateTo';
import { useProjects } from 'src/hooks/useProjects';
import { useTrackModalAbandonment } from 'src/hooks/useTrackModalAbandonment';
import { useLocalization, useOrganization } from 'src/providers';
import { useListApplicationsQuery } from 'src/queries/generated/applications';
import strings from 'src/strings';
import useForm from 'src/utils/useForm';
import useSnackbar from 'src/utils/useSnackbar';

type NewApplication = {
  projectType: 'Existing' | 'New';
  projectId?: number;
  projectName?: string;
};

type NewApplicationModalProps = {
  open: boolean;
  onClose: () => void;
};

const NewApplicationModal = ({ open, onClose }: NewApplicationModalProps): JSX.Element => {
  const theme = useTheme();
  const { activeLocale } = useLocalization();
  const { availableProjects } = useProjects();
  const { selectedOrganization } = useOrganization();
  const { currentData: applicationsData } = useListApplicationsQuery(
    selectedOrganization ? { organizationId: selectedOrganization.id } : skipToken
  );
  const allApplications = applicationsData?.applications;
  const { toastError, toastSuccess } = useSnackbar();
  const { goToApplication } = useNavigateTo();
  const markSubmitted = useTrackModalAbandonment('application_create', open);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [projectNameError, setProjectNameError] = useState<string>('');
  const [projectSelectError, setProjectSelectError] = useState<string>('');
  const [projectOptions, setProjectOptions] = useState<DropdownItem[]>([]);

  const { createForProject, createWithNewProject } = useCreateApplication();

  const [newApplication, setNewApplication, onChange] = useForm<NewApplication>({
    projectType: 'New',
    projectId: undefined,
  });

  // Init the options and auto select the first project option if there is a project without an application
  useEffect(() => {
    if (!allApplications) {
      return;
    }

    const nextProjectOptions = (availableProjects || [])
      .filter((project) => !allApplications.some((application) => application.projectId === project.id))
      .map((project) => ({ label: project.name, value: project.id }));

    setProjectOptions(nextProjectOptions);

    if (!newApplication.projectId && newApplication.projectType === 'New' && nextProjectOptions.length) {
      setNewApplication({
        projectType: 'Existing',
        projectId: nextProjectOptions[0]?.value,
      });
    }
  }, [allApplications, availableProjects, newApplication, setNewApplication]);

  const validateProjectName = useCallback(
    (name: string) => {
      if (name.length === 0) {
        return activeLocale ? strings.REQUIRED_FIELD : 'project_name_empty';
      }
      if (!availableProjects) {
        return '';
      }
      if (availableProjects.every((project) => project.name !== name)) {
        return '';
      }
      return activeLocale ? strings.ERROR_PROJECT_NAME_CONFLICT : 'project_name_conflict';
    },
    [activeLocale, availableProjects]
  );

  const validateProjectSelect = useCallback(
    (id?: number) => {
      if (!id) {
        return activeLocale ? strings.REQUIRED_FIELD : 'project_id_empty';
      }
      if (availableProjects && availableProjects.every((project) => project.id !== id)) {
        return activeLocale ? strings.ERROR_PROJECT_SELECT : 'project_id_invalid';
      }
      return '';
    },
    [activeLocale, availableProjects]
  );

  const onCloseWrapper = useCallback(() => {
    if (!isLoading) {
      onClose();
    }
  }, [onClose, isLoading]);

  const onApplicationCreated = useCallback(
    (applicationId: number) => {
      if (activeLocale) {
        markSubmitted();
        toastSuccess(strings.SUCCESS);
      }
      goToApplication(applicationId);
    },
    [activeLocale, goToApplication, markSubmitted, toastSuccess]
  );

  const onCreated = useCallback(
    (applicationId: number) => {
      setIsLoading(false);
      onApplicationCreated(applicationId);
      onClose();
    },
    [onApplicationCreated, onClose]
  );

  const onCreateFailed = useCallback(() => {
    setIsLoading(false);
    toastError();
  }, [toastError]);

  const onSave = useCallback(() => {
    if (selectedOrganization?.id) {
      let error = '';
      if (newApplication.projectType === 'New') {
        if ((error = validateProjectName(newApplication.projectName ?? ''))) {
          setProjectNameError(error);
          return;
        }

        setIsLoading(true);
        void createWithNewProject(newApplication.projectName ?? '', selectedOrganization.id)
          .then(onCreated)
          .catch(onCreateFailed);
      } else {
        if ((error = validateProjectSelect(newApplication.projectId))) {
          setProjectSelectError(error);
          return;
        }

        setIsLoading(true);
        void createForProject(newApplication.projectId ?? -1)
          .then(onCreated)
          .catch(onCreateFailed);
      }
    }
  }, [
    createForProject,
    createWithNewProject,
    newApplication,
    onCreated,
    onCreateFailed,
    selectedOrganization,
    validateProjectName,
    validateProjectSelect,
    setProjectNameError,
    setProjectSelectError,
    setIsLoading,
  ]);

  return (
    <>
      {isLoading && <BusySpinner withSkrim={true} />}
      <DialogBox
        onClose={onCloseWrapper}
        open={open}
        title={strings.START_NEW_APPLICATION}
        size='medium'
        middleButtons={[
          <Button
            id='cancelNewApplication'
            label={strings.CANCEL}
            disabled={isLoading}
            priority='secondary'
            type='passive'
            onClick={onCloseWrapper}
            key='cancel-button'
          />,
          <Button
            id='saveNewApplication'
            label={strings.SAVE}
            disabled={isLoading}
            onClick={onSave}
            key='save-button'
          />,
        ]}
      >
        <Grid
          container
          spacing={3}
          sx={{
            textAlign: 'left',
            padding: 0,
          }}
        >
          <Grid size={12}>
            <RadioGroup
              name='radio-buttons-project-selection'
              onChange={(_event, value) => onChange('projectType', value)}
              value={newApplication.projectType}
            >
              <Grid
                size={12}
                sx={{
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'row',
                }}
              >
                <FormControlLabel
                  checked={newApplication.projectType === 'Existing'}
                  control={<Radio />}
                  disabled={!projectOptions?.length}
                  label={strings.SELECT_EXISTING_PROJECT}
                  value={'Existing'}
                />
                <FormControlLabel
                  checked={newApplication.projectType === 'New'}
                  control={<Radio />}
                  label={strings.CREATE_NEW_PROJECT}
                  value={'New'}
                />
              </Grid>
            </RadioGroup>
          </Grid>
          <Grid size={12}>
            {newApplication.projectType === 'New' && (
              <TextField
                required
                type='text'
                label={strings.PROJECT_NAME}
                id='select_project'
                onChange={(value) => {
                  setProjectNameError('');
                  onChange('projectName', value);
                }}
                errorText={projectNameError}
                sx={{ marginTop: theme.spacing(1) }}
                value={newApplication.projectName}
              />
            )}
            {newApplication.projectType === 'Existing' && (
              <Dropdown
                errorText={projectSelectError}
                fullWidth={true}
                label={strings.SELECT_PROJECT}
                onChange={(value) => {
                  setProjectSelectError('');
                  onChange('projectId', value);
                }}
                options={projectOptions}
                required
                selectedValue={newApplication.projectId}
              />
            )}
          </Grid>
        </Grid>
      </DialogBox>
    </>
  );
};

export default NewApplicationModal;
