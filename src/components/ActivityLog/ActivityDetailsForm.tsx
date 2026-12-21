import { type JSX, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapRef } from 'react-map-gl/mapbox';

import { Box, Grid, Typography, useTheme } from '@mui/material';
import { Button, Checkbox, Dropdown, DropdownItem, Icon, Textfield } from '@terraware/web-components';
import { useDeviceInfo } from '@terraware/web-components/utils';
import { getTodaysDateFormatted } from '@terraware/web-components/utils/date';
import { DateTime } from 'luxon';

import Page from 'src/components/Page';
import Card from 'src/components/common/Card';
import DatePicker from 'src/components/common/DatePicker';
import PageForm from 'src/components/common/PageForm';
import UnsavedChangesBadge from 'src/components/common/UnsavedChangesBadge';
import { APP_PATHS } from 'src/constants';
import useAcceleratorConsole from 'src/hooks/useAcceleratorConsole';
import { useAcceleratorProjects } from 'src/hooks/useAcceleratorProjects';
import useNavigateTo from 'src/hooks/useNavigateTo';
import { useProjects } from 'src/hooks/useProjects';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useLocalization, useOrganization, useUser } from 'src/providers/hooks';
import {
  useAdminCreateActivityMutation,
  useAdminUpdateActivityMutation,
  useCreateActivityMutation,
  useDeleteActivityMutation,
  useLazyAdminGetActivityQuery,
  useLazyGetActivityQuery,
  useUpdateActivityMutation,
} from 'src/queries/generated/activities';
import { useGetObservationResultsQuery } from 'src/queries/generated/observations';
import {
  ACTIVITY_STATUSES,
  ACTIVITY_TYPES,
  Activity,
  ActivityPayload,
  ActivityStatus,
  ActivityType,
  AdminActivityPayload,
  AdminCreateActivityRequestPayload,
  CreateActivityRequestPayload,
  UpdateActivityRequestPayload,
  activityStatusTagLabel,
  activityTypeLabel,
} from 'src/types/Activity';
import { isObservationActivity } from 'src/utils/activityUtils';
import { getObservationSpeciesLivePlantsCount } from 'src/utils/observation';
import useForm from 'src/utils/useForm';
import useQuery from 'src/utils/useQuery';
import useSnackbar from 'src/utils/useSnackbar';
import useStateLocation, { getLocation } from 'src/utils/useStateLocation';
import { useUserTimeZone } from 'src/utils/useTimeZoneUtils';

import useMapDrawer from '../NewMap/useMapDrawer';
import useMapUtils from '../NewMap/useMapUtils';
import ActivityMediaForm, {
  ActivityMediaItem,
  ExistingActivityMediaItem,
  NewActivityMediaItem,
} from './ActivityMediaForm';
import ActivityStatField from './ActivityStatField';
import ActivityStatusBadges from './ActivityStatusBadges';
import DeleteActivityModal from './DeleteActivityModal';
import MapSplitView from './MapSplitView';
import ObservationStatsPanel from './ObservationStatsPanel';
import { TypedActivity } from './types';
import useCanUpdateActivityObservation from './useCanUpdateActivityObservation';
import useSyncActivityMedia from './useSyncActivityMedia';

const MAX_FILE_SIZE_GB = 5;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_GB * 1024 * 1024 * 1024;

interface ActivityDetailsFormProps {
  activityId?: number;
  projectId: number;
}

type SavableActivity = (CreateActivityRequestPayload | UpdateActivityRequestPayload) & Activity;

type FormRecord = Partial<SavableActivity> | undefined;

const getComparableActivity = (activity: FormRecord): string =>
  JSON.stringify({
    date: activity?.date ?? '',
    description: activity?.description ?? '',
    isHighlight: !!activity?.isHighlight,
    status: activity?.status ?? null,
    type: activity?.type ?? null,
  });

const getComparableMedia = (media: ExistingActivityMediaItem['data']): string =>
  JSON.stringify({
    caption: media.caption ?? '',
    isCoverPhoto: !!media.isCoverPhoto,
    isHiddenOnMap: !!media.isHiddenOnMap,
    listPosition: media.listPosition,
  });

export default function ActivityDetailsForm({ activityId, projectId }: ActivityDetailsFormProps): JSX.Element {
  const { strings } = useLocalization();
  const { isAllowed } = useUser();

  const userTimeZone = useUserTimeZone();
  const snackbar = useSnackbar();
  const { isMobile } = useDeviceInfo();
  const { selectedOrganization } = useOrganization();
  const theme = useTheme();
  const { acceleratorProjects } = useAcceleratorProjects();
  const { selectedProject } = useProjects({ projectId });
  const { isAcceleratorRoute } = useAcceleratorConsole();
  const navigate = useSyncNavigate();
  const { goToAcceleratorActivityLog, goToActivityLog, goToAcceleratorProject } = useNavigateTo();
  const location = useStateLocation();
  const query = useQuery();

  const [source, setSource] = useState<string | null>();
  const [record, setRecord, onChange, onChangeCallback] = useForm<FormRecord>(undefined);
  const [baselineRecord, setBaselineRecord] = useState<FormRecord>();
  const [mediaItems, setMediaItems] = useState<ActivityMediaItem[]>([]);
  const [validateFields, setValidateFields] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const savingRef = useRef(false);
  const [deleteActivityModalOpen, setDeleteActivityModalOpen] = useState<boolean>(false);

  const [fetchAdminActivity, { currentData: adminGetData, isError: adminGetError }] = useLazyAdminGetActivityQuery();
  const [fetchActivity, { currentData: getData, isError: getError }] = useLazyGetActivityQuery();

  useEffect(() => {
    if (!activityId) {
      return;
    }
    if (isAcceleratorRoute) {
      void fetchAdminActivity(activityId, true);
    } else {
      void fetchActivity(activityId, true);
    }
  }, [activityId, fetchActivity, fetchAdminActivity, isAcceleratorRoute]);

  const activity = useMemo<TypedActivity | undefined>(() => {
    if (adminGetData?.activity) {
      return { type: 'admin', payload: adminGetData.activity };
    }
    if (getData?.activity) {
      return { type: 'base', payload: getData.activity };
    }
    return undefined;
  }, [adminGetData, getData]);

  const isObsActivity = useMemo(() => isObservationActivity(activity?.payload ?? {}), [activity]);

  const { data: observationResultsData } = useGetObservationResultsQuery(
    { observationId: activity?.payload.observation?.observationId as number },
    { skip: !activity?.payload.observation?.observationId }
  );

  const { canUpdate: canUpdateObservation, isResolved: isObservationOrgResolved } = useCanUpdateActivityObservation(
    activity?.payload.observation?.observationId
  );

  const obsSpecies = useMemo(
    () =>
      observationResultsData?.observation.species?.length
        ? observationResultsData.observation.species
        : observationResultsData?.observation.adHocPlot?.species,
    [observationResultsData]
  );

  const observationLivePlants = useMemo(() => getObservationSpeciesLivePlantsCount(obsSpecies), [obsSpecies]);

  const observationPlantDensity =
    observationResultsData?.observation.plantingDensity ??
    observationResultsData?.observation.adHocPlot?.plantingDensity;

  const observationSurvivalRate =
    observationResultsData?.observation.survivalRate ?? observationResultsData?.observation.adHocPlot?.survivalRate;

  const observationSurvivalRatePending =
    observationResultsData?.observation.survivalRate !== undefined
      ? observationResultsData.observation.pending
      : observationResultsData?.observation.adHocPlot?.pending;

  const { obsPlotNumberToIdMap, obsPlotOptions } = useMemo(() => {
    const plotNumberToIdMap: Record<number, number> = {};
    const plotOptions: { plotId: number; plotNumber: number }[] = [];
    const obs = observationResultsData?.observation;
    if (obs) {
      obs.strata?.forEach((stratum) =>
        stratum.substrata?.forEach((substratum) =>
          substratum.monitoringPlots?.forEach((plot) => {
            plotNumberToIdMap[plot.monitoringPlotNumber] = plot.monitoringPlotId;
            plotOptions.push({ plotId: plot.monitoringPlotId, plotNumber: plot.monitoringPlotNumber });
          })
        )
      );
      if (obs.adHocPlot) {
        plotNumberToIdMap[obs.adHocPlot.monitoringPlotNumber] = obs.adHocPlot.monitoringPlotId;
        plotOptions.push({ plotId: obs.adHocPlot.monitoringPlotId, plotNumber: obs.adHocPlot.monitoringPlotNumber });
      }
    }
    return { obsPlotNumberToIdMap: plotNumberToIdMap, obsPlotOptions: plotOptions };
  }, [observationResultsData]);

  const obsMonthYear = useMemo(() => {
    if (!isObsActivity || !activity?.payload.date) {
      return undefined;
    }
    const dt = DateTime.fromISO(activity.payload.date);
    return dt.isValid ? dt.toFormat('LLLL yyyy') : undefined;
  }, [activity, isObsActivity]);

  const obsIsAdHoc = activity?.payload.observation?.isAdHoc ?? false;
  const obsPlotNumber = activity?.payload.observation?.monitoringPlotNumber;

  const obsTitle = useMemo(() => {
    if (!isObsActivity) {
      return undefined;
    }
    if (obsIsAdHoc) {
      return obsPlotNumber !== undefined
        ? `${strings.AD_HOC} ${strings.OBSERVATION}: ${strings.PLOT} ${obsPlotNumber}`
        : undefined;
    }
    return obsMonthYear ? `${strings.OBSERVATION}: ${obsMonthYear}` : undefined;
  }, [isObsActivity, obsIsAdHoc, obsMonthYear, obsPlotNumber, strings]);

  const syncActivityMedia = useSyncActivityMedia();

  const [adminCreateActivity] = useAdminCreateActivityMutation();
  const [createActivity] = useCreateActivityMutation();
  const [adminUpdateActivity] = useAdminUpdateActivityMutation();
  const [updateActivity] = useUpdateActivityMutation();
  const [deleteActivity] = useDeleteActivityMutation();

  const [focusedFileId, setFocusedFileId] = useState<number>();
  const mapRef = useRef<MapRef | null>(null);
  const mapDrawerRef = useRef<HTMLDivElement | null>(null);
  const { getCurrentViewState, jumpTo } = useMapUtils(mapRef);
  const { scrollToElementById } = useMapDrawer(mapDrawerRef);

  const organization = useMemo(
    () => (isAcceleratorRoute ? undefined : selectedOrganization),
    [isAcceleratorRoute, selectedOrganization]
  );

  const isAllowedDeleteActivitiesNonPublished = useMemo(
    () => isAllowed('DELETE_ACTIVITIES_NON_PUBLISHED', { organization }),
    [isAllowed, organization]
  );

  const isAllowedDeleteActivitiesPublished = useMemo(() => {
    return isAllowed('DELETE_ACTIVITIES_PUBLISHED', { organization });
  }, [isAllowed, organization]);

  useEffect(() => {
    const _source = query.get('source');
    if (_source) {
      setSource(_source);
      query.delete('source');
      navigate(getLocation(location.pathname, location, query.toString()), { replace: true });
    }
  }, [query, location, navigate]);

  const isEditing = useMemo(() => activityId !== undefined, [activityId]);

  const isObservationEditBlocked = useMemo(
    () => isEditing && isObsActivity && !canUpdateObservation,
    [canUpdateObservation, isEditing, isObsActivity]
  );

  const selectedAcceleratorProject = useMemo(() => {
    return acceleratorProjects.find((p) => p.projectId === projectId);
  }, [projectId, acceleratorProjects]);

  const projectName = useMemo(
    () => (isAcceleratorRoute ? selectedAcceleratorProject?.dealName : selectedProject?.name) || '',
    [isAcceleratorRoute, selectedAcceleratorProject?.dealName, selectedProject?.name]
  );

  const secondaryHeader = useMemo(
    () => (isEditing ? strings.EDIT_ACTIVITY : strings.ADD_ACTIVITY),
    [isEditing, strings]
  );

  const primaryHeader = useMemo(
    () =>
      projectName
        ? strings.formatString(
            isEditing ? strings.EDITING_ACTIVITY_FOR_PROJECT : strings.ADD_ACTIVITY_FOR_PROJECT,
            projectName
          )
        : secondaryHeader,
    [projectName, strings, isEditing, secondaryHeader]
  );

  const navToActivityLog = useCallback(
    (afterDelete = false) => {
      const editingActivityId = isEditing && !afterDelete ? activityId : undefined;

      if (
        isAcceleratorRoute &&
        source === APP_PATHS.ACCELERATOR_PROJECT_VIEW.replace(':projectId', projectId.toString())
      ) {
        goToAcceleratorProject(projectId, editingActivityId, 'activityLog');
      } else if (isAcceleratorRoute) {
        goToAcceleratorActivityLog(editingActivityId);
      } else {
        goToActivityLog(editingActivityId);
      }
    },
    [
      activityId,
      goToAcceleratorActivityLog,
      goToActivityLog,
      goToAcceleratorProject,
      isAcceleratorRoute,
      isEditing,
      projectId,
      source,
    ]
  );

  const validateForm = useCallback((): boolean => {
    if (!record?.date || (!isObsActivity && !record?.description) || !record?.type) {
      return false;
    }

    const newMediaFiles = mediaItems.filter((item): item is NewActivityMediaItem => item.type === 'new');

    if (isObsActivity && newMediaFiles.some((item) => item.data.monitoringPlotId === undefined)) {
      return false;
    }

    for (const mediaItem of newMediaFiles) {
      const file = mediaItem.data.file;

      if (file.size > MAX_FILE_SIZE_BYTES) {
        snackbar.toastError(strings.formatString(strings.FILE_TOO_LARGE, file.name, `${MAX_FILE_SIZE_GB}`));
        return false;
      }
    }

    return true;
  }, [isObsActivity, record, mediaItems, snackbar, strings]);

  const syncMediaFiles = useCallback(
    async (newActivityId: number) => {
      // Only sync if there are any media operations to perform
      const hasMediaOperations = mediaItems.some(
        (item) => item.type === 'new' || (item.type === 'existing' && (item.isDeleted || item.isModified))
      );

      if (!hasMediaOperations) {
        // No media operations needed
        setBusy(false);
        navToActivityLog();
        return;
      }

      const response = await syncActivityMedia({
        activityId: newActivityId,
        mediaItems,
        observationId: activity?.payload.observation?.observationId,
        plotNumberToIdMap: obsPlotNumberToIdMap,
      });

      if (!response.allSuccessful) {
        setBusy(false);
        snackbar.toastError(strings.GENERIC_ERROR);
        navToActivityLog();
        return;
      }
      setBusy(false);
      navToActivityLog();
    },
    [
      activity?.payload.observation?.observationId,
      mediaItems,
      navToActivityLog,
      obsPlotNumberToIdMap,
      setBusy,
      snackbar,
      strings.GENERIC_ERROR,
      syncActivityMedia,
    ]
  );

  const scrollToFirstError = useCallback(() => {
    if (!isObsActivity) {
      if (!record?.type) {
        scrollToElementById('activity-type-field');
        return;
      }
      if (!record?.date) {
        scrollToElementById('date');
        return;
      }
      if (!record?.description) {
        scrollToElementById('description');
        return;
      }
    }

    const firstInvalidIndex = mediaItems.findIndex(
      (item) =>
        item.type === 'new' &&
        ((isObsActivity && item.data.monitoringPlotId === undefined) || item.data.file.size > MAX_FILE_SIZE_BYTES)
    );
    if (firstInvalidIndex !== -1) {
      scrollToElementById(`activity-media-item-new-${firstInvalidIndex}`);
    }
  }, [isObsActivity, mediaItems, record, scrollToElementById]);

  const saveActivity = useCallback(async () => {
    if (isObservationEditBlocked) {
      snackbar.toastError(strings.EDIT_OBSERVATION_ACTIVITY_NOT_ALLOWED);
      return;
    }

    if (!validateForm()) {
      setValidateFields(true);
      scrollToFirstError();
      return;
    }

    savingRef.current = true;
    setBusy(true);

    try {
      if (isEditing && isAcceleratorRoute && activity) {
        // admin update activity
        await adminUpdateActivity({
          id: activity.payload.id,
          adminUpdateActivityRequestPayload: {
            date: isObsActivity ? activity.payload.date : (record?.date as string),
            description: record?.description as string,
            isHighlight: !!record?.isHighlight,
            status: record?.status as AdminActivityPayload['status'],
            type: isObsActivity ? activity.payload.type : (record?.type as AdminActivityPayload['type']),
          },
        }).unwrap();
        await syncMediaFiles(activity.payload.id);
      } else if (isEditing && !isAcceleratorRoute && activity) {
        // update activity
        await updateActivity({
          activityId: activity.payload.id,
          updateActivityRequestPayload: {
            date: isObsActivity ? activity.payload.date : (record?.date as string),
            description: record?.description as string,
            status: (activity.payload as ActivityPayload).status,
            type: isObsActivity ? activity.payload.type : (record?.type as ActivityPayload['type']),
          },
        }).unwrap();
        await syncMediaFiles(activity.payload.id);
      } else if (!isEditing && isAcceleratorRoute) {
        // admin create activity
        const result = await adminCreateActivity({
          date: record?.date as string,
          description: record?.description as string,
          isHighlight: !!record?.isHighlight,
          projectId,
          status: record?.status as AdminCreateActivityRequestPayload['status'],
          type: record?.type as AdminCreateActivityRequestPayload['type'],
        }).unwrap();
        await syncMediaFiles(result.activity.id);
      } else {
        // create activity
        const result = await createActivity({
          date: record?.date as string,
          description: record?.description as string,
          projectId,
          type: record?.type as CreateActivityRequestPayload['type'],
        }).unwrap();
        await syncMediaFiles(result.activity.id);
      }
    } catch {
      setBusy(false);
      snackbar.toastError(strings.GENERIC_ERROR);
      setValidateFields(false);
    } finally {
      savingRef.current = false;
    }
  }, [
    activity,
    adminCreateActivity,
    adminUpdateActivity,
    createActivity,
    isAcceleratorRoute,
    isEditing,
    isObsActivity,
    isObservationEditBlocked,
    projectId,
    record,
    scrollToFirstError,
    snackbar,
    strings.EDIT_OBSERVATION_ACTIVITY_NOT_ALLOWED,
    strings.GENERIC_ERROR,
    syncMediaFiles,
    updateActivity,
    validateForm,
  ]);

  // initialize record, if creating new
  useEffect(() => {
    if (record || isEditing) {
      return;
    }

    const newActivity: Partial<FormRecord> = {
      date: getTodaysDateFormatted(),
      description: '',
      isHighlight: false,
      projectId,
    };

    setRecord({ ...newActivity });
    setBaselineRecord({ ...newActivity });
  }, [isEditing, projectId, record, selectedOrganization, setRecord]);

  // show error if get activity fails
  useEffect(() => {
    if (adminGetError || getError) {
      snackbar.toastError(strings.GENERIC_ERROR);
    }
  }, [adminGetError, getError, snackbar, strings.GENERIC_ERROR]);

  useEffect(() => {
    if (isObservationEditBlocked && isObservationOrgResolved) {
      snackbar.toastError(strings.EDIT_OBSERVATION_ACTIVITY_NOT_ALLOWED);
      navToActivityLog();
    }
  }, [isObservationEditBlocked, isObservationOrgResolved, navToActivityLog, snackbar, strings]);

  // reset record with fetched activity data when editing
  useEffect(() => {
    if (isEditing && activity) {
      const activityRecord: Partial<FormRecord> = {
        date: activity.payload.date,
        description: activity.payload.description,
        id: activity.payload.id,
        isHighlight: activity.payload.isHighlight,
        projectId,
        status: activity.type === 'admin' ? activity.payload.status : undefined,
        type: activity.payload.type,
      };
      setRecord({ ...activityRecord });
      setBaselineRecord({ ...activityRecord });
    }
  }, [isEditing, activity, setRecord, projectId]);

  // populate existing media files when editing
  useEffect(() => {
    if (isEditing && activity && activity.payload.media && !savingRef.current) {
      const existingMediaItems: ActivityMediaItem[] = activity.payload.media
        .map((mediaItem) => ({
          data: mediaItem,
          isDeleted: false,
          isModified: false,
          type: 'existing' as const,
        }))
        .sort((a, b) => a.data.listPosition - b.data.listPosition);
      setMediaItems(existingMediaItems);
    }
  }, [isEditing, activity]);

  const activityTypeOptions = useMemo(() => {
    return ACTIVITY_TYPES.map((activityType: ActivityType) => ({
      label: activityTypeLabel(activityType, strings),
      value: activityType,
    }));
  }, [strings]);

  const onChangeActivityType = useCallback(
    (value: string | number | null): void => {
      onChange('type', value as SavableActivity['type']);
    },
    [onChange]
  );

  const onChangeDate = useCallback(
    (value?: DateTime<boolean>): void => {
      onChange('date', value?.toFormat('yyyy-MM-dd'));
    },
    [onChange]
  );

  const onChangeIsHighlight = useCallback(
    (value: boolean): void => {
      onChange('isHighlight', value);
    },
    [onChange]
  );

  const onChangeStatus = useCallback(
    (value: any): void => {
      onChange('status', value as ActivityStatus);
    },
    [onChange]
  );

  const activityStatusOptions = useMemo(
    (): DropdownItem[] =>
      ACTIVITY_STATUSES.map((status) => ({
        label: activityStatusTagLabel(status, strings),
        value: status,
      })),
    [strings]
  );

  const activityMarkerHighlighted = useCallback(
    (_: number, fileId: number) => {
      return fileId === focusedFileId;
    },
    [focusedFileId]
  );

  const onActivityMarkerClick = useCallback(
    (_: number, fileId: number) => {
      if (focusedFileId === fileId) {
        setFocusedFileId(undefined);
      } else {
        setFocusedFileId(fileId);
        scrollToElementById(`activity-media-item-${fileId}`);
      }
    },
    [focusedFileId, scrollToElementById]
  );

  const onFileClicked = useCallback(
    (fileId: number) => () => {
      if (activity) {
        const media = activity.payload.media.find((mediaFile) => mediaFile.fileId === fileId);
        const viewState = getCurrentViewState();
        if (media && !media.isHiddenOnMap && media.geolocation && viewState) {
          jumpTo({
            latitude: media.geolocation.coordinates[1],
            longitude: media.geolocation.coordinates[0],
            zoom: viewState.zoom,
          });
        }
      }
    },
    [activity, jumpTo, getCurrentViewState]
  );

  const handleDeleteActivity = useCallback(() => {
    setDeleteActivityModalOpen(true);
  }, []);

  const handleCloseDeleteActivityModal = useCallback(() => {
    setDeleteActivityModalOpen(false);
  }, []);

  const dispatchDeleteActivityRequest = useCallback(async () => {
    if (!activityId) {
      return;
    }

    setDeleteActivityModalOpen(false);
    setBusy(true);

    try {
      await deleteActivity(activityId).unwrap();
      setBusy(false);
      snackbar.toastSuccess(strings.ACTIVITY_DELETED);
      navToActivityLog(true);
    } catch {
      setBusy(false);
      snackbar.toastError(strings.GENERIC_ERROR);
    }
  }, [activityId, deleteActivity, navToActivityLog, snackbar, strings]);

  const activityWithMedia = useMemo(() => {
    if (activity) {
      const media = mediaItems
        .filter((file): file is ExistingActivityMediaItem => file.type === 'existing' && !file.isDeleted)
        .map((file) => file.data);

      return { ...activity, media };
    }
  }, [activity, mediaItems]);

  const isDirty = useMemo(() => {
    const fieldsChanged = getComparableActivity(record) !== getComparableActivity(baselineRecord);
    const originalMedia = new Map(activity?.payload.media.map((media) => [media.fileId, media]) ?? []);
    const mediaChanged = mediaItems.some((item) => {
      if (item.type === 'new' || item.isDeleted) {
        return true;
      }
      const original = originalMedia.get(item.data.fileId);
      return !original || getComparableMedia(item.data) !== getComparableMedia(original);
    });
    return fieldsChanged || mediaChanged;
  }, [record, baselineRecord, activity, mediaItems]);

  const header = (
    <Box
      sx={{
        alignItems: isMobile ? 'flex-start' : 'center',
        display: 'flex',
        flexWrap: 'wrap',
        gap: theme.spacing(1.5),
        justifyContent: 'space-between',
        marginTop: '2px',
        paddingLeft: theme.spacing(2),
      }}
    >
      <Box
        sx={{
          alignItems: 'center',
          display: 'flex',
          flexWrap: 'wrap',
          gap: theme.spacing(1.5),
        }}
      >
        <Typography
          variant='h1'
          sx={{
            fontSize: '24px',
            fontWeight: 600,
            lineHeight: '32px',
          }}
        >
          {primaryHeader}
        </Typography>
        {isDirty && <UnsavedChangesBadge />}
      </Box>
      <Box
        sx={{
          alignItems: 'center',
          display: 'flex',
          gap: theme.spacing(1),
          justifyContent: 'flex-end',
        }}
      >
        <Button
          disabled={busy}
          id='cancelSaveActivity'
          label={strings.CANCEL}
          onClick={() => navToActivityLog()}
          priority='secondary'
          size='medium'
          type='passive'
        />
        <Button
          disabled={!isDirty || busy}
          id='saveActivity'
          label={strings.SAVE}
          onClick={() => void saveActivity()}
          size='medium'
        />
      </Box>
    </Box>
  );

  if (isObservationEditBlocked || !record) {
    return <></>;
  }

  return (
    <Page
      title={header}
      leftComponentGridSize={0}
      rightComponentGridSize={0}
      stickyHeader
      stickyHeaderElevated={isDirty}
      contentStyle={{ display: 'contents' }}
    >
      <PageForm
        busy={busy}
        hideEdit
        cancelID='cancelSaveActivity'
        onCancel={navToActivityLog}
        onSave={() => void saveActivity()}
        saveButtonText={strings.SAVE}
        saveID='saveActivity'
        style={{ paddingBottom: '4px' }}
      >
        <DeleteActivityModal
          open={deleteActivityModalOpen}
          onClose={handleCloseDeleteActivityModal}
          onSubmit={() => void dispatchDeleteActivityRequest()}
        />
        <Box>
          <Card
            style={{
              borderRadius: theme.spacing(1),
              padding: theme.spacing(3),
              width: '100%',
            }}
          >
            <MapSplitView
              activities={isEditing && activityWithMedia ? [activityWithMedia] : []}
              activityMarkerHighlighted={activityMarkerHighlighted}
              drawerRef={mapDrawerRef}
              heightOffsetPx={264}
              mapRef={mapRef}
              projectId={projectId}
              onActivityMarkerClick={onActivityMarkerClick}
            >
              <Grid
                container
                spacing={2}
                sx={{
                  textAlign: 'left',
                }}
              >
                <Grid sx={{ textAlign: { xs: 'left', md: 'right' } }} size={12}>
                  {isEditing && activity && !isObsActivity && isAllowedDeleteActivitiesNonPublished && (
                    <Button
                      label={strings.DELETE_ACTIVITY}
                      onClick={handleDeleteActivity}
                      priority='secondary'
                      type='destructive'
                      disabled={
                        activity.type === 'admin' &&
                        !!activity.payload.publishedTime &&
                        !isAllowedDeleteActivitiesPublished
                      }
                    />
                  )}
                </Grid>

                <Grid size={12}>
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: isMobile ? 'start' : 'center',
                      flexDirection: isMobile ? 'column' : 'row',
                    }}
                  >
                    <Typography
                      variant='h2'
                      sx={{
                        fontSize: '20px',
                        fontWeight: 'bold',
                      }}
                    >
                      {secondaryHeader}
                    </Typography>
                    {isAcceleratorRoute && isEditing && activity && (
                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          paddingTop: isMobile ? theme.spacing(3) : 0,
                        }}
                      >
                        <Box
                          sx={{
                            paddingLeft: isMobile ? 0 : theme.spacing(3),
                            paddingRight: theme.spacing(3),
                          }}
                        >
                          <ActivityStatusBadges activity={activity} />
                        </Box>
                        {activity.payload.isHighlight && (
                          <Icon name='star' size='medium' fillColor={theme.palette.TwClrBaseYellow200} />
                        )}
                      </Box>
                    )}
                  </Box>
                </Grid>

                {isObsActivity && obsMonthYear && (
                  <Grid size={12}>
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 1,
                      }}
                    >
                      <Icon name='info' fillColor={theme.palette.TwClrTxtSecondary} size='medium' />
                      <Typography
                        color={theme.palette.TwClrTxtSecondary}
                        sx={{
                          fontSize: '14px',
                        }}
                      >
                        {strings.formatString(strings.OBSERVATION_ACTIVITY_AUTO_CREATED_INFO, obsMonthYear)}
                      </Typography>
                    </Box>
                  </Grid>
                )}

                {isObsActivity && obsTitle && (
                  <Grid size={12}>
                    <Typography
                      sx={{
                        fontSize: '16px',
                        fontWeight: 500,
                      }}
                    >
                      {obsTitle}
                    </Typography>
                  </Grid>
                )}

                <Grid
                  size={{
                    lg: 6,
                    xs: 12,
                  }}
                >
                  {isObsActivity ? (
                    <ActivityStatField
                      title={strings.ACTIVITY_TYPE}
                      contents={record.type ? activityTypeLabel(record.type, strings) : ''}
                      isEditing
                    />
                  ) : (
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1,
                      }}
                    >
                      <Box
                        id='activity-type-field'
                        sx={{
                          flex: 1,
                        }}
                      >
                        <Dropdown
                          errorText={validateFields && !record?.type && !isObsActivity ? strings.REQUIRED_FIELD : ''}
                          fullWidth
                          label={strings.ACTIVITY_TYPE}
                          onChange={onChangeActivityType}
                          options={activityTypeOptions}
                          required
                          selectedValue={record.type}
                        />
                      </Box>
                    </Box>
                  )}
                </Grid>

                <Grid
                  size={{
                    lg: 5,
                    xs: 12,
                  }}
                >
                  {isObsActivity ? (
                    <ActivityStatField title={strings.DATE} contents={record.date ?? ''} isEditing />
                  ) : (
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1,
                      }}
                    >
                      <Box
                        sx={{
                          flex: 1,
                        }}
                      >
                        <DatePicker
                          aria-label={strings.DATE}
                          defaultTimeZone={userTimeZone?.id}
                          errorText={validateFields && !record?.date ? strings.REQUIRED_FIELD : ''}
                          id='date'
                          label={strings.DATE_REQUIRED}
                          onDateChange={onChangeDate}
                          sx={{ '& .MuiInputBase-input': { paddingRight: 0 } }}
                          value={record.date}
                        />
                      </Box>
                    </Box>
                  )}
                </Grid>

                {isObsActivity && (
                  <ObservationStatsPanel
                    isEditing
                    livePlants={observationLivePlants}
                    plantDensity={observationPlantDensity}
                    survivalRate={observationSurvivalRate}
                    survivalRatePending={observationSurvivalRatePending}
                  />
                )}

                <Grid size={12}>
                  <Textfield
                    errorText={validateFields && !record?.description && !isObsActivity ? strings.REQUIRED_FIELD : ''}
                    id='description'
                    label={strings.DESCRIPTION}
                    onChange={onChangeCallback('description')}
                    required={!isObsActivity}
                    sx={{ '& .textfield-value': { minHeight: '80px' } }}
                    type='textarea'
                    value={record?.description}
                  />
                </Grid>

                {isAcceleratorRoute && (
                  <Grid
                    sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}
                    size={{
                      xs: 12,
                      sm: 6,
                    }}
                  >
                    <Dropdown
                      required
                      label={strings.STATUS}
                      onChange={onChangeStatus}
                      selectedValue={record?.status}
                      options={activityStatusOptions}
                      fullWidth
                    />
                  </Grid>
                )}

                {isAcceleratorRoute && (
                  <Grid
                    sx={{
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'center',
                      marginTop: isMobile ? 0 : '8px',
                    }}
                    size={{
                      xs: 12,
                      sm: 6,
                    }}
                  >
                    <Checkbox
                      id='isHighlight'
                      label={strings.MAKE_HIGHLIGHT}
                      name='isHighlight'
                      onChange={onChangeIsHighlight}
                      value={record?.isHighlight}
                    />
                  </Grid>
                )}

                <ActivityMediaForm
                  activityId={activityId}
                  focusedFileId={focusedFileId}
                  isAdHoc={obsIsAdHoc}
                  mediaItems={mediaItems}
                  obsConfirmContext={
                    isObsActivity && obsMonthYear && projectName ? { monthYear: obsMonthYear, projectName } : undefined
                  }
                  observationId={activity?.payload.observation?.observationId}
                  plotOptions={obsPlotOptions}
                  onClickMediaItem={onFileClicked}
                  onChangeMediaItems={setMediaItems}
                  validateFields={validateFields}
                />
              </Grid>
            </MapSplitView>
          </Card>
        </Box>
      </PageForm>
    </Page>
  );
}
