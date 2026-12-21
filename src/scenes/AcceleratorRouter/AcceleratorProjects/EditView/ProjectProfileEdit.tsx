import { useCallback, useEffect, useMemo, useState } from 'react';

import { Box, Grid, Typography, useTheme } from '@mui/material';
import { RequestStatusFlags } from '@reduxjs/toolkit/dist/query/core/apiState';
import { skipToken } from '@reduxjs/toolkit/query';
import { Button, Dropdown, DropdownItem, IconTooltip } from '@terraware/web-components';

import PhotoSelectorWithPreview, { FileWithUrl } from 'src/components/Photo/PhotoSelectorWithPreview';
import CountrySelect from 'src/components/ProjectField/CountrySelect';
import LandUseMultiSelect from 'src/components/ProjectField/LandUseMultiSelect';
import MinMaxCarbonTextfield from 'src/components/ProjectField/MinMaxCarbonTextfield';
import ProjectFieldMultiSelect from 'src/components/ProjectField/MultiSelect';
import SdgMultiSelect from 'src/components/ProjectField/SdgMultiSelect';
import ProjectFieldSelect from 'src/components/ProjectField/Select';
import ProjectFieldTextAreaEdit from 'src/components/ProjectField/TextAreaEdit';
import ProjectFieldTextfield from 'src/components/ProjectField/Textfield';
import VariableSelect from 'src/components/ProjectField/VariableSelect';
import Card from 'src/components/common/Card';
import Link from 'src/components/common/Link';
import PageForm from 'src/components/common/PageForm';
import Icon from 'src/components/common/icon/Icon';
import useNavigateTo from 'src/hooks/useNavigateTo';
import useSpecificVariablesWithValues from 'src/hooks/variables/useSpecificVariablesWithValues';
import useUploadImageValues from 'src/hooks/variables/useUploadImageValues';
import { useLocalization, useUser } from 'src/providers';
import { useUpdateProjectAcceleratorDetailsMutation } from 'src/queries/generated/acceleratorProjects';
import { useListGlobalRolesQuery } from 'src/queries/generated/globalRoles';
import { useListOrganizationUsersQuery } from 'src/queries/generated/organizationUsers';
import {
  InternalUserPayload,
  useGetInternalUsersQuery,
  useUpdateInternalUserMutation,
} from 'src/queries/generated/projectInternalUsers';
import { AcceleratorProject, LAND_USE_MODEL_TYPES } from 'src/types/AcceleratorProject';
import { PhaseType } from 'src/types/Phase';
import { ProjectInternalUserRole, getProjectInternalUserRoleString, projectInternalUserRoles } from 'src/types/Project';
import { SelectVariable, VariableWithValues } from 'src/types/documentProducer/Variable';
import { getImagePath } from 'src/utils/images';
import useForm from 'src/utils/useForm';
import useSnackbar from 'src/utils/useSnackbar';

import { useAcceleratorProjectData } from '../AcceleratorProjectContext';
import AddInternalUserRoleModal from './AddInternalUserRoleModal';

type InternalUserItem = Omit<InternalUserPayload, 'userId'> & {
  userId?: number;
};

const countryStableId = '1';
const HighlightPhotoStableId = '551';
const ProjectZoneFigureStableId = '525';
const standardStableId = '350';
const methodologyNumberStableId = '351';
const carbonCertificationsStableId = '552';
const variableStableIds = [
  countryStableId,
  HighlightPhotoStableId,
  ProjectZoneFigureStableId,
  standardStableId,
  methodologyNumberStableId,
  carbonCertificationsStableId,
];

const EXTERNAL_LINK_KEYS = [
  'googleFolderUrl',
  'verraLink',
  'clickUpLink',
  'hubSpotUrl',
  'riskTrackerLink',
  'slackLink',
  'gisReportsLink',
] as const;

const ProjectProfileEdit = () => {
  const theme = useTheme();
  const snackbar = useSnackbar();
  const { acceleratorProject, projectId, organization, reload } = useAcceleratorProjectData();
  const { goToAcceleratorProject } = useNavigateTo();
  const { isAllowed } = useUser();
  const [validateFields, setValidateFields] = useState<boolean>(false);

  const [updateAcceleratorProject, updateAcceleratorProjectResponse] = useUpdateProjectAcceleratorDetailsMutation();
  const [acceleratorProjectRecord, setAcceleratorProjectRecord, onChangeAcceleratorProject] =
    useForm(acceleratorProject);

  const [requestsInProgress, setRequestsInProgress] = useState(false);
  const [initiatedRequests, setInitiatedRequests] = useState({
    acceleratorProject: false,
    updateInternalUsers: false,
    uploadImages: false,
  });

  const { data: internalUsersData, isSuccess: isInternalUsersRequestSuccess } = useGetInternalUsersQuery(projectId, {
    skip: !projectId || projectId === -1,
  });
  const initialInternalUsers = useMemo(() => internalUsersData?.users ?? [], [internalUsersData]);
  const [updateInternalUsers, updateInternalUsersResponse] = useUpdateInternalUserMutation();

  const { data: globalRolesUsersData } = useListGlobalRolesQuery();
  const [internalUsers, setInternalUsers] = useState<InternalUserItem[]>([]);
  const { uploadImageValues, status: uploadImagesStatus, reset: resetUploadImages } = useUploadImageValues();

  const { variablesWithValues: variableValues } = useSpecificVariablesWithValues(variableStableIds, projectId);
  const stableToVariable = useMemo<Record<string, VariableWithValues> | undefined>(
    () =>
      variableValues.length > 0
        ? variableValues.reduce<Record<string, VariableWithValues>>((map, variableWithValues) => {
            map[variableWithValues.stableId] = variableWithValues;
            return map;
          }, {})
        : undefined,
    [variableValues]
  );
  const countryOptionNames = useMemo(
    () => (stableToVariable?.[countryStableId] as SelectVariable | undefined)?.options.map(({ name }) => name),
    [stableToVariable]
  );
  const { activeLocale, strings } = useLocalization();
  const [globalUsersOptions, setGlobalUsersOptions] = useState<DropdownItem[]>();
  const [mainPhoto, setMainPhoto] = useState<FileWithUrl>();
  const [mapPhoto, setMapPhoto] = useState<FileWithUrl>();
  const [customUserRoles, setCustomUserRoles] = useState<string[]>([]);

  const isAllowedEdit = isAllowed('UPDATE_ACCELERATOR_PROJECT');

  const redirectToProjectView = useCallback(() => {
    reload();
    snackbar.toastSuccess(strings.CHANGES_SAVED, strings.SAVED);
    goToAcceleratorProject(projectId);
  }, [reload, snackbar, goToAcceleratorProject, projectId, strings]);

  const addInternalUserRole = useCallback(
    (internalUserRole: string) => {
      const trimmedRole = internalUserRole.trim();
      if (trimmedRole.length && !customUserRoles.includes(trimmedRole)) {
        setCustomUserRoles((prev) => [...prev, trimmedRole]);
      }
    },
    [customUserRoles, setCustomUserRoles]
  );

  const internalUserRoleOptions = useMemo(
    () =>
      [
        ...projectInternalUserRoles.map((role) => ({
          label: getProjectInternalUserRoleString(role, strings),
          value: role,
        })),
        ...customUserRoles.map((role) => ({
          label: role,
          value: role,
        })),
      ].sort((a, b) => a.label.localeCompare(b.label, activeLocale || undefined)),
    [activeLocale, customUserRoles, strings]
  );

  useEffect(() => {
    if (!requestsInProgress) {
      return;
    }

    const isComplete = (status: string | undefined, wasInitiated: boolean) =>
      !wasInitiated || status === 'success' || status === 'error';
    const isCompleteRtk = (_response: RequestStatusFlags, wasInitiated: boolean) =>
      !wasInitiated || _response.isSuccess || _response.isError;

    if (
      isComplete(uploadImagesStatus, initiatedRequests.uploadImages) &&
      isCompleteRtk(updateAcceleratorProjectResponse, initiatedRequests.acceleratorProject) &&
      isCompleteRtk(updateInternalUsersResponse, initiatedRequests.updateInternalUsers)
    ) {
      setRequestsInProgress(false);

      if (
        uploadImagesStatus === 'error' ||
        updateAcceleratorProjectResponse.isError ||
        updateInternalUsersResponse.isError
      ) {
        snackbar.toastError();
        resetUploadImages();
      } else {
        redirectToProjectView();
      }
    }
  }, [
    updateAcceleratorProjectResponse,
    uploadImagesStatus,
    resetUploadImages,
    requestsInProgress,
    initiatedRequests,
    redirectToProjectView,
    snackbar,
    updateInternalUsersResponse,
  ]);

  useEffect(() => {
    if (updateInternalUsersResponse.isSuccess) {
      // redirect to project view occurs when image uploads are finished
    } else if (updateInternalUsersResponse.isError) {
      snackbar.toastError();
    }
  }, [updateInternalUsersResponse, snackbar]);

  useEffect(() => {
    if (uploadImagesStatus === 'success') {
      redirectToProjectView();
    } else if (uploadImagesStatus === 'error') {
      snackbar.toastError();
      resetUploadImages();
    }
  }, [uploadImagesStatus, redirectToProjectView, resetUploadImages, snackbar]);

  useEffect(() => {
    if (globalRolesUsersData) {
      const userOptions = globalRolesUsersData.users
        .filter((user) => !!user.firstName)
        .map((user) => ({
          label: `${user.firstName} ${user.lastName}`,
          value: user.id,
        }));
      setGlobalUsersOptions(userOptions);
    }
  }, [globalRolesUsersData]);

  useEffect(() => {
    if (isInternalUsersRequestSuccess) {
      setInternalUsers(initialInternalUsers);

      const preExistingCustomInternalUserRoles = initialInternalUsers
        .filter((user) => user.roleName)
        .map((user) => user.roleName);

      const uniqueCustomRoles = Array.from(new Set(preExistingCustomInternalUserRoles as string[]));
      setCustomUserRoles(uniqueCustomRoles);
    }
  }, [initialInternalUsers, isInternalUsersRequestSuccess]);

  const onChangeCountry = useCallback(
    (countryCode?: string, region?: string) => {
      onChangeAcceleratorProject('countryCode', countryCode);
      onChangeAcceleratorProject('region', region);
    },
    [onChangeAcceleratorProject]
  );

  const saveInternalUsers = useCallback(() => {
    if (initialInternalUsers) {
      void updateInternalUsers({
        id: projectId,
        updateProjectInternalUserRequestPayload: {
          internalUsers: (internalUsers || [])
            .filter((user) => !!user.userId && (user.role || user.roleName))
            .map((user) => ({
              role: user.role,
              roleName: user.roleName,
              userId: user.userId as number,
            })),
        },
      });
    }
  }, [initialInternalUsers, updateInternalUsers, projectId, internalUsers]);

  const validateSave = useCallback(() => {
    setValidateFields(false);
    if (!stableToVariable || !isInternalUsersRequestSuccess) {
      snackbar.toastError(strings.CANNOT_SAVE_UNTIL_PAGE_IS_FULLY_LOADED);
      return false;
    }

    if (!internalUsers.filter((user) => !!user.userId).every((user) => user.role || user.roleName)) {
      snackbar.toastError(strings.SELECT_A_CONTACT_TYPE_FOR_ALL_INTERNAL_LEADS);
      return false;
    }

    if (
      (acceleratorProjectRecord?.phase || '') !== '' &&
      ((acceleratorProjectRecord?.fileNaming || '') === '' ||
        (acceleratorProjectRecord?.dropboxFolderPath || '') === '' ||
        (acceleratorProjectRecord?.googleFolderUrl || '') === '')
    ) {
      setValidateFields(true);
      snackbar.toastError(strings.PHASE_PROJECT_REQUIRED_FIELDS_ERROR);
      return false;
    }

    return true;
  }, [stableToVariable, isInternalUsersRequestSuccess, internalUsers, acceleratorProjectRecord, strings, snackbar]);

  const finishSave = useCallback(() => {
    setRequestsInProgress(true);

    const newInitiatedRequests = {
      acceleratorProject: false,
      updateInternalUsers: false,
      uploadImages: false,
    };

    const updatedRecord = { ...acceleratorProjectRecord } as AcceleratorProject;

    EXTERNAL_LINK_KEYS.forEach((key) => {
      const value = updatedRecord[key];
      if (value && !/^https?:\/\//.test(`${value}`)) {
        updatedRecord[key] = `https://${value}`;
      }
    });

    const typesToRemove = Object.keys(acceleratorProjectRecord?.landUseModelHectares || {}).filter(
      (type) => !(updatedRecord.landUseModelTypes as string[]).includes(type)
    );
    const updatedModelHectares = { ...(acceleratorProjectRecord?.landUseModelHectares || {}) };
    typesToRemove.forEach((type) => {
      delete updatedModelHectares[type];
    });
    updatedRecord.landUseModelHectares = updatedModelHectares;

    if (acceleratorProjectRecord) {
      void updateAcceleratorProject({
        projectId,
        updateProjectAcceleratorDetailsRequestPayload: updatedRecord,
      });
      newInitiatedRequests.acceleratorProject = true;
    }

    saveInternalUsers();
    newInitiatedRequests.updateInternalUsers = true;

    if ((mainPhoto || mapPhoto) && stableToVariable) {
      const imageValues = [];
      if (mainPhoto) {
        imageValues.push({
          variableId: stableToVariable[HighlightPhotoStableId].id,
          file: mainPhoto.file,
          caption: '',
          citation: '',
          projectId,
        });
      }
      if (mapPhoto) {
        imageValues.push({
          variableId: stableToVariable[ProjectZoneFigureStableId].id,
          file: mapPhoto.file,
          caption: '',
          citation: '',
          projectId,
        });
      }
      void uploadImageValues(imageValues);
      newInitiatedRequests.uploadImages = true;
    }

    // No requests were initiated
    if (!Object.values(newInitiatedRequests).some(Boolean)) {
      setRequestsInProgress(false);
      redirectToProjectView();
    }

    setInitiatedRequests(newInitiatedRequests);
  }, [
    mainPhoto,
    mapPhoto,
    acceleratorProjectRecord,
    projectId,
    redirectToProjectView,
    saveInternalUsers,
    stableToVariable,
    uploadImageValues,
    updateAcceleratorProject,
  ]);

  const handleSave = useCallback(() => {
    if (!validateSave()) {
      return;
    }

    finishSave();
  }, [validateSave, finishSave]);

  const handleOnCancel = useCallback(() => goToAcceleratorProject(projectId), [goToAcceleratorProject, projectId]);

  useEffect(() => {
    if (acceleratorProject) {
      setAcceleratorProjectRecord(acceleratorProject);
    }
  }, [acceleratorProject, setAcceleratorProjectRecord]);

  useEffect(() => {
    if (!isAllowedEdit) {
      goToAcceleratorProject(projectId);
    }
  }, [goToAcceleratorProject, isAllowedEdit, projectId]);

  const onChangeLandUseHectares = useCallback(
    (type: string, hectares: string) => {
      const updated = { ...acceleratorProjectRecord?.landUseModelHectares, [type]: Number(hectares) };
      if (hectares === '') {
        delete updated[type];
      }
      onChangeAcceleratorProject('landUseModelHectares', updated);
    },
    [onChangeAcceleratorProject, acceleratorProjectRecord]
  );

  const onChangeSdgList = useCallback(
    (id: string, newList: string[]) => {
      onChangeAcceleratorProject(
        id,
        newList.map((item) => Number(item))
      );
    },
    [onChangeAcceleratorProject]
  );

  const onClickAddRow = useCallback(() => {
    setInternalUsers((prev) => [...(prev || []), { userId: undefined, role: undefined }]);
  }, [setInternalUsers]);

  const getOnChangeInternalUser = useCallback(
    (index: number) => (value: string) => {
      const nextUser = globalUsersOptions?.find((globalUser) => globalUser.value?.toString() === value?.toString());
      if (nextUser) {
        setInternalUsers((prevUsers) => {
          const internalUsersUpdate = prevUsers?.map((user) => ({ ...user }));
          if (internalUsersUpdate?.[index]) {
            internalUsersUpdate[index] = {
              ...internalUsersUpdate[index],
              userId: nextUser.value,
            };
            return internalUsersUpdate;
          }
          return prevUsers;
        });
      }
    },
    [globalUsersOptions, setInternalUsers]
  );

  const getOnChangeInternalUserRole = useCallback(
    (index: number) => (nextRole: string) => {
      const internalUsersUpdate = internalUsers?.map((user) => ({ ...user }));
      if (internalUsersUpdate?.[index]) {
        const isStandardRole = projectInternalUserRoles.includes(nextRole as ProjectInternalUserRole);
        internalUsersUpdate[index] = {
          ...internalUsersUpdate[index],
          ...(isStandardRole
            ? { role: nextRole as ProjectInternalUserRole, roleName: undefined }
            : { role: undefined, roleName: nextRole }),
        };
        setInternalUsers(internalUsersUpdate);
      }
    },
    [internalUsers]
  );

  const getOnRemoveInternalUser = useCallback(
    (index: number) => () => {
      setInternalUsers((prev) => prev?.filter((_, i) => i !== index));

      // add new row if there was only one row before the function was called
      if (internalUsers.length === 1) {
        onClickAddRow();
      }
    },
    [internalUsers.length, onClickAddRow]
  );

  // add row, if API returns no internal users
  useEffect(() => {
    if (isInternalUsersRequestSuccess && initialInternalUsers?.length === 0) {
      onClickAddRow();
    }
  }, [initialInternalUsers, isInternalUsersRequestSuccess, onClickAddRow]);

  const [addInternalUserRoleModalOpen, setAddInternalUserRoleModalOpen] = useState(false);

  const onClickAddOtherContact = useCallback(() => {
    setAddInternalUserRoleModalOpen(true);
  }, [setAddInternalUserRoleModalOpen]);

  const onCloseAddInternalUserRoleModal = useCallback(() => {
    setAddInternalUserRoleModalOpen(false);
  }, [setAddInternalUserRoleModalOpen]);

  const { currentData: organizationUsersData } = useListOrganizationUsersQuery(organization?.id ?? skipToken);
  const ownerId = useMemo(
    () => organizationUsersData?.users.find((orgUsr) => orgUsr.role === 'Owner')?.id,
    [organizationUsersData]
  );

  const getInternalUserOptions = useCallback(
    (userId?: number) => {
      const availableInternalUserIds = internalUsers?.map((user) => user.userId).filter((id) => id !== userId);
      return (
        globalUsersOptions?.filter((opt) => opt.value !== ownerId && !availableInternalUserIds.includes(opt.value)) ||
        []
      );
    },
    [globalUsersOptions, internalUsers, ownerId]
  );

  const showDeleteInternalUserButton = useMemo(
    () =>
      !(
        internalUsers.length === 1 &&
        internalUsers[0]?.userId === undefined &&
        internalUsers[0]?.role === undefined &&
        internalUsers[0]?.roleName === undefined
      ),
    [internalUsers]
  );

  const hasInvalidUsers = useMemo(
    () =>
      !!globalUsersOptions &&
      internalUsers.some(
        (user) => user.userId !== undefined && !globalUsersOptions.some((opt) => opt.value === user.userId)
      ),
    [globalUsersOptions, internalUsers]
  );

  const sortedSelectedModelTypes = useMemo(() => {
    return LAND_USE_MODEL_TYPES.filter((type) => acceleratorProjectRecord?.landUseModelTypes?.includes(type));
  }, [acceleratorProjectRecord?.landUseModelTypes]);

  const phaseOptions: {
    label: string;
    value: PhaseType | undefined;
  }[] = useMemo(
    () => [
      { label: '--', value: undefined },
      { label: strings.PROJECT_PHASE_DUE_DILIGENCE, value: 'Phase 0 - Due Diligence' },
      { label: strings.PROJECT_PHASE_FEASIBILITY_STUDY, value: 'Phase 1 - Feasibility Study' },
      { label: strings.PROJECT_PHASE_PLAN_AND_SCALE, value: 'Phase 2 - Plan and Scale' },
      { label: strings.PROJECT_PHASE_IMPLEMENT_AND_MONITOR, value: 'Phase 3 - Implement and Monitor' },
    ],
    [strings]
  );

  const setPhase = useCallback(
    (_: string, value: string) => {
      onChangeAcceleratorProject('phase', value === 'undefined' ? undefined : (value as PhaseType));
    },
    [onChangeAcceleratorProject]
  );

  return (
    <Grid
      container
      sx={{
        paddingRight: theme.spacing(3),
      }}
    >
      {addInternalUserRoleModalOpen && (
        <AddInternalUserRoleModal
          addInternalUserRole={addInternalUserRole}
          customUserRoles={customUserRoles}
          onClose={onCloseAddInternalUserRoleModal}
        />
      )}
      <PageForm
        busy={
          uploadImagesStatus === 'pending' ||
          updateAcceleratorProjectResponse.isLoading ||
          updateInternalUsersResponse.isLoading
        }
        cancelID='cancelNewAcceleratorProject'
        onCancel={handleOnCancel}
        onSave={handleSave}
        saveDisabled={hasInvalidUsers}
        saveID='createNewAcceleratorProject'
      >
        <Box
          sx={{
            margin: theme.spacing(2, 3),
          }}
        >
          <Typography
            sx={{
              fontSize: '24px',
              lineHeight: '32px',
              fontWeight: 600,
            }}
          >
            {acceleratorProject?.dealName}
          </Typography>
        </Box>
        <Card
          style={{
            display: 'flex',
            flexDirection: 'column',
            flexGrow: 1,
            marginBottom: theme.spacing(3),
            marginRight: theme.spacing(3),
            padding: `${theme.spacing(2)} ${theme.spacing(1)}`,
          }}
        >
          <Grid container>
            <Grid size={6}>
              <ProjectFieldTextfield
                height='auto'
                id={'dealName'}
                md={12}
                label={strings.DEAL_NAME}
                onChange={onChangeAcceleratorProject}
                value={acceleratorProjectRecord?.dealName}
              />
            </Grid>
            <Grid
              size={{
                md: 6,
              }}
              sx={{
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <Box
                sx={{
                  width: '100%',
                }}
              >
                <CountrySelect
                  allowedCountryNames={countryOptionNames}
                  id={'countryCode'}
                  md={12}
                  label={strings.COUNTRY}
                  onChange={onChangeCountry}
                  region={acceleratorProjectRecord?.region}
                  value={acceleratorProjectRecord?.countryCode}
                />
              </Box>
            </Grid>
            <Grid size={6}>
              <ProjectFieldTextfield
                height='auto'
                id={'fileNaming'}
                md={12}
                label={strings.FILE_NAMING}
                onChange={onChangeAcceleratorProject}
                value={acceleratorProjectRecord?.fileNaming}
                required={!!acceleratorProjectRecord?.phase}
                validate={!!acceleratorProjectRecord?.phase && validateFields}
              />
            </Grid>
            <Grid
              size={{
                md: 6,
              }}
              sx={{
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <Box
                sx={{
                  width: '100%',
                }}
              >
                <ProjectFieldSelect
                  id={'phase'}
                  md={12}
                  label={strings.PHASE}
                  onChange={setPhase}
                  options={phaseOptions}
                  value={acceleratorProjectRecord?.phase}
                />
              </Box>
            </Grid>

            {isInternalUsersRequestSuccess && (
              <Grid
                size={{
                  md: 12,
                }}
              >
                <Box
                  sx={{
                    border: '1px solid gray',
                    borderRadius: '8px',
                    marginX: theme.spacing(2),
                    padding: theme.spacing(2),
                  }}
                >
                  <Box
                    sx={{
                      borderBottom: '1px solid gray',
                      marginBottom: '16px',
                      paddingBottom: '8px',
                    }}
                  >
                    <Typography
                      sx={{
                        fontSize: '16px',
                        fontWeight: 600,
                        lineHeight: '24px',
                      }}
                    >
                      {strings.INTERNAL_LEADS} <IconTooltip title={strings.INTERNAL_LEADS_TOOLTIP} />
                    </Typography>
                  </Box>

                  <Grid
                    container
                    sx={{
                      marginBottom: '4px',
                    }}
                  >
                    <Grid
                      size={{
                        md: 6,
                      }}
                    >
                      <Typography
                        color={theme.palette.TwClrTxtSecondary}
                        sx={{
                          fontSize: '14px',
                          fontWeight: 400,
                          lineHeight: '20px',
                        }}
                      >
                        {strings.PERSON}
                      </Typography>
                    </Grid>
                    <Grid
                      size={{
                        md: 6,
                      }}
                    >
                      <Typography
                        color={theme.palette.TwClrTxtSecondary}
                        sx={{
                          fontSize: '14px',
                          fontWeight: 400,
                          lineHeight: '20px',
                        }}
                      >
                        {strings.CONTACT_TYPE}
                      </Typography>
                    </Grid>
                  </Grid>

                  {internalUsers.map((user, index) => {
                    const isInvalidUser =
                      !!globalUsersOptions &&
                      user.userId !== undefined &&
                      !globalUsersOptions.some((opt) => opt.value === user.userId);
                    return (
                      <Grid
                        container
                        key={`internal-user-${index}`}
                        sx={{
                          marginBottom: '8px',
                        }}
                      >
                        <Grid
                          size={{
                            md: 6,
                          }}
                          sx={{
                            paddingRight: '8px',
                          }}
                        >
                          <Dropdown
                            autocomplete
                            fullWidth
                            hideClearIcon
                            id={`internal-user-id-${index}`}
                            label=''
                            onChange={getOnChangeInternalUser(index)}
                            options={getInternalUserOptions(user.userId)}
                            placeholder={strings.SELECT}
                            selectedValue={user?.userId}
                          />
                          {isInvalidUser && (
                            <Typography
                              color='error'
                              sx={{
                                fontSize: '12px',
                                marginTop: '4px',
                              }}
                            >
                              {strings.INVALID_USER_SELECT_DELETE}
                            </Typography>
                          )}
                        </Grid>

                        <Grid
                          size={{
                            md: showDeleteInternalUserButton ? 5 : 6,
                          }}
                        >
                          <Dropdown
                            autocomplete
                            fullWidth
                            hideClearIcon
                            id={`internal-user-role-${index}`}
                            label=''
                            onChange={getOnChangeInternalUserRole(index)}
                            options={internalUserRoleOptions}
                            placeholder={strings.SELECT}
                            selectedValue={internalUsers?.[index]?.role || internalUsers?.[index]?.roleName}
                          />
                        </Grid>

                        {showDeleteInternalUserButton && (
                          <Grid
                            size={1}
                            sx={{
                              display: 'flex',
                              flexDirection: 'column',
                            }}
                          >
                            <Link onClick={getOnRemoveInternalUser(index)} style={{ height: '100%' }}>
                              <Box
                                sx={{
                                  paddingTop: '8px',
                                }}
                              >
                                <Icon name='iconSubtract' size='medium' />
                              </Box>
                            </Link>
                          </Grid>
                        )}
                      </Grid>
                    );
                  })}

                  <Grid container>
                    <Grid
                      size={{
                        md: 6,
                      }}
                    >
                      <Button
                        icon='iconAdd'
                        label={strings.EDITABLE_TABLE_ADD_ROW}
                        onClick={onClickAddRow}
                        priority='ghost'
                        size='medium'
                        style={{ paddingLeft: 0 }}
                        type='productive'
                      />
                    </Grid>

                    <Grid
                      size={{
                        md: 6,
                      }}
                      sx={{
                        textAlign: 'right',
                      }}
                    >
                      <Button
                        icon='plus'
                        label={strings.OTHER_CONTACT}
                        onClick={onClickAddOtherContact}
                        priority='secondary'
                        size='medium'
                        type='productive'
                      />
                    </Grid>
                  </Grid>
                </Box>
              </Grid>
            )}

            <ProjectFieldTextAreaEdit
              id={'dealDescription'}
              label={strings.PROJECT_OVERVIEW}
              onChange={onChangeAcceleratorProject}
              value={acceleratorProjectRecord?.dealDescription}
            />
            <Grid
              size={{
                md: 12,
              }}
            >
              <LandUseMultiSelect
                id={'landUseModelTypes'}
                md={6}
                label={strings.LAND_USE_MODEL_TYPE}
                onChange={onChangeAcceleratorProject}
                value={sortedSelectedModelTypes}
              />
            </Grid>
            {sortedSelectedModelTypes?.map((landUseModelType) => (
              <ProjectFieldTextfield
                id={landUseModelType}
                key={landUseModelType}
                md={4}
                label={strings.formatString(strings.X_HECTARES_HA, landUseModelType) as string}
                onChange={onChangeLandUseHectares}
                type={'number'}
                value={acceleratorProjectRecord?.landUseModelHectares?.[landUseModelType]}
              />
            ))}

            <Box
              sx={{
                marginX: theme.spacing(2),
                width: '100%',
              }}
            >
              <Grid
                size={12}
                sx={{
                  marginTop: theme.spacing(2),
                }}
              >
                <Typography
                  sx={{
                    fontSize: '20px',
                    fontWeight: 600,
                    lineHeight: '28px',
                  }}
                >
                  {strings.LAND_DATA}
                </Typography>
              </Grid>
            </Box>

            <ProjectFieldTextfield
              id={'confirmedReforestableLand'}
              md={4}
              label={strings.ELIGIBLE_AREA_HA}
              onChange={onChangeAcceleratorProject}
              type={'number'}
              value={acceleratorProjectRecord?.confirmedReforestableLand}
              tooltip={strings.ELIGIBLE_AREA_DESCRIPTION}
            />
            <ProjectFieldTextfield
              id={'projectArea'}
              md={4}
              label={strings.PROJECT_AREA_HA}
              onChange={onChangeAcceleratorProject}
              type={'number'}
              value={acceleratorProjectRecord?.projectArea}
              tooltip={strings.PROJECT_AREA_DESCRIPTION}
            />
            <ProjectFieldTextfield
              id={'numNativeSpecies'}
              md={4}
              label={strings.NUMBER_OF_NATIVE_SPECIES}
              onChange={onChangeAcceleratorProject}
              type={'number'}
              value={acceleratorProjectRecord?.numNativeSpecies}
            />
            <ProjectFieldTextfield
              id={'minProjectArea'}
              md={4}
              label={strings.MIN_PROJECT_AREA_HA}
              onChange={onChangeAcceleratorProject}
              type={'number'}
              value={acceleratorProjectRecord?.minProjectArea}
              tooltip={strings.MIN_PROJECT_AREA_DESCRIPTION}
            />
            <ProjectFieldTextfield
              id={'totalExpansionPotential'}
              md={4}
              label={strings.EXPANSION_POTENTIAL_HA}
              onChange={onChangeAcceleratorProject}
              type={'number'}
              value={acceleratorProjectRecord?.totalExpansionPotential}
              tooltip={strings.EXPANSION_POTENTIAL_DESCRIPTION}
            />

            <Box
              sx={{
                marginX: theme.spacing(2),
                width: '100%',
              }}
            >
              <Grid
                size={12}
                sx={{
                  marginTop: theme.spacing(2),
                }}
              >
                <Typography
                  sx={{
                    fontSize: '20px',
                    fontWeight: 600,
                    lineHeight: '28px',
                  }}
                >
                  {strings.CARBON}
                </Typography>
              </Grid>
            </Box>
            <MinMaxCarbonTextfield
              md={4}
              label={strings.MIN_MAX_CARBON_ACCUMULATION_UNITS}
              onChange={onChangeAcceleratorProject}
              valueMax={acceleratorProjectRecord?.maxCarbonAccumulation}
              valueMin={acceleratorProjectRecord?.minCarbonAccumulation}
            />
            <ProjectFieldTextfield
              id={'totalVCU'}
              md={4}
              label={strings.TOTAL_VCU_T_40YRS}
              onChange={onChangeAcceleratorProject}
              type={'number'}
              value={acceleratorProjectRecord?.totalVCU}
            />
            <ProjectFieldTextfield
              id={'perHectareBudget'}
              md={4}
              label={strings.PER_HECTARE_ESTIMATED_BUDGET}
              onChange={onChangeAcceleratorProject}
              type={'number'}
              value={acceleratorProjectRecord?.perHectareBudget}
            />
            <ProjectFieldTextfield
              id={'accumulationRate'}
              md={4}
              label={strings.ACCUMULATION_RATE_UNITS}
              onChange={onChangeAcceleratorProject}
              type={'number'}
              value={acceleratorProjectRecord?.accumulationRate}
            />
            <VariableSelect
              id={'standard'}
              md={4}
              label={strings.STANDARD}
              onChange={onChangeAcceleratorProject}
              value={acceleratorProjectRecord?.standard}
              options={(stableToVariable?.[standardStableId] as SelectVariable)?.options}
            />
            <VariableSelect
              id={'methodologyNumber'}
              md={4}
              label={strings.METHODOLOGY_NUMBER}
              onChange={onChangeAcceleratorProject}
              value={acceleratorProjectRecord?.methodologyNumber}
              options={(stableToVariable?.[methodologyNumberStableId] as SelectVariable)?.options}
            />
            {stableToVariable && (
              <ProjectFieldMultiSelect
                id={'carbonCertifications'}
                md={4}
                label={strings.CARBON_CERTIFICATIONS}
                onChange={onChangeAcceleratorProject}
                values={acceleratorProjectRecord?.carbonCertifications}
                options={(stableToVariable[carbonCertificationsStableId] as SelectVariable).options.reduce(
                  (map, option) => {
                    map.set(option.name, option.name);
                    return map;
                  },
                  new Map<string, string>()
                )}
              />
            )}

            <Box
              sx={{
                marginX: theme.spacing(2),
                width: '100%',
              }}
            >
              <Grid
                size={12}
                sx={{
                  marginTop: theme.spacing(2),
                }}
              >
                <Typography
                  sx={{
                    fontSize: '20px',
                    fontWeight: 600,
                    lineHeight: '28px',
                  }}
                >
                  {strings.PROJECT_LINKS}
                </Typography>
              </Grid>
            </Box>

            <ProjectFieldTextfield
              id={'googleFolderUrl'}
              md={4}
              label={strings.GDRIVE_LINK}
              onChange={onChangeAcceleratorProject}
              value={acceleratorProjectRecord?.googleFolderUrl}
              required={!!acceleratorProjectRecord?.phase}
              validate={!!acceleratorProjectRecord?.phase && validateFields}
            />
            <ProjectFieldTextfield
              id={'verraLink'}
              md={4}
              label={strings.VERRA_LINK}
              onChange={onChangeAcceleratorProject}
              value={acceleratorProjectRecord?.verraLink}
            />
            <ProjectFieldTextfield
              id={'clickUpLink'}
              md={4}
              label={strings.CLICK_UP_LINK}
              onChange={onChangeAcceleratorProject}
              value={acceleratorProjectRecord?.clickUpLink}
            />
            <ProjectFieldTextfield
              id={'hubSpotUrl'}
              md={4}
              label={strings.HUBSPOT_LINK}
              onChange={onChangeAcceleratorProject}
              value={acceleratorProjectRecord?.hubSpotUrl}
            />
            <ProjectFieldTextfield
              id={'riskTrackerLink'}
              md={4}
              label={strings.RISK_TRACKER_LINK}
              onChange={onChangeAcceleratorProject}
              value={acceleratorProjectRecord?.riskTrackerLink}
            />
            <ProjectFieldTextfield
              id={'slackLink'}
              md={4}
              label={strings.SLACK_LINK}
              onChange={onChangeAcceleratorProject}
              value={acceleratorProjectRecord?.slackLink}
            />
            <ProjectFieldTextfield
              id={'gisReportsLink'}
              md={4}
              label={strings.GIS_REPORT_LINK}
              onChange={onChangeAcceleratorProject}
              value={acceleratorProjectRecord?.gisReportsLink}
            />
            <ProjectFieldTextfield
              id={'dropboxFolderPath'}
              md={4}
              label={strings.DROPBOX_PATH}
              onChange={onChangeAcceleratorProject}
              value={acceleratorProjectRecord?.dropboxFolderPath}
              required={!!acceleratorProjectRecord?.phase}
              validate={!!acceleratorProjectRecord?.phase && validateFields}
            />

            <Grid container size={12}>
              <SdgMultiSelect
                id={'sdgList'}
                md={6}
                label={strings.UN_SDG}
                onChange={onChangeSdgList}
                value={acceleratorProjectRecord?.sdgList}
              />
            </Grid>
          </Grid>

          <Grid container>
            <Grid
              size={{
                md: 12,
              }}
            >
              <PhotoSelectorWithPreview
                title={strings.MAIN_PHOTO}
                onPhotoChanged={setMainPhoto}
                uploadText={strings.UPLOAD_PHOTO}
                uploadDescription={strings.UPLOAD_PHOTO_DESCR_LANDSCAPE_3_2}
                chooseFileText={strings.CHOOSE_FILE}
                replaceFileText={strings.REPLACE_FILE}
                previewUrl={
                  (acceleratorProject?.projectHighlightPhotoValueId &&
                    getImagePath(projectId, acceleratorProject.projectHighlightPhotoValueId)) ||
                  undefined
                }
                previewPlacement={'right'}
                previewWidth={375}
                previewAspectRatio={2 / 3}
              />
            </Grid>
          </Grid>
          <Grid container>
            <Grid
              size={{
                md: 12,
              }}
            >
              <PhotoSelectorWithPreview
                title={strings.MAP_PHOTO}
                onPhotoChanged={setMapPhoto}
                uploadText={strings.UPLOAD_PHOTO}
                uploadDescription={strings.UPLOAD_PHOTO_DESCR_LANDSCAPE_3_2}
                chooseFileText={strings.CHOOSE_FILE}
                replaceFileText={strings.REPLACE_FILE}
                previewUrl={
                  (acceleratorProject?.projectZoneFigureValueId &&
                    getImagePath(projectId, acceleratorProject.projectZoneFigureValueId)) ||
                  undefined
                }
                previewPlacement={'right'}
                previewWidth={375}
                previewAspectRatio={2 / 3}
              />
            </Grid>
          </Grid>
        </Card>
      </PageForm>
    </Grid>
  );
};
export default ProjectProfileEdit;
