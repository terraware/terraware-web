import { type JSX, useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router';

import { Box, Grid, Typography, useTheme } from '@mui/material';
import { BusySpinner, Button } from '@terraware/web-components';
import { getDateDisplayValue } from '@terraware/web-components/utils';

import Page from 'src/components/Page';
import DatePicker from 'src/components/common/DatePicker';
import { useSaveSubLocations } from 'src/components/common/SubLocations/useSaveSubLocations';
import UnsavedChangesBadge from 'src/components/common/UnsavedChangesBadge';
import { APP_PATHS } from 'src/constants';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useOrganization } from 'src/providers/hooks';
import { useCreateFacilityMutation, useUpdateFacilityMutation } from 'src/queries/generated/facilities';
import NurserySubLocations from 'src/scenes/NurseriesRouter/NurserySubLocations';
import strings from 'src/strings';
import { Facility, PartialSubLocation } from 'src/types/Facility';
import { TimeZoneDescription } from 'src/types/TimeZones';
import {
  facilityBuildCompletedDateValid,
  facilityBuildStartedDateValid,
  facilityOperationStartedDateValid,
} from 'src/utils/facility';
import { getAllNurseries } from 'src/utils/organization';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import useForm from 'src/utils/useForm';
import useSnackbar from 'src/utils/useSnackbar';
import { useLocationTimeZone } from 'src/utils/useTimeZoneUtils';

import LocationTimeZoneSelector from '../../components/LocationTimeZoneSelector';
import TextField from '../../components/common/Textfield/Textfield';
import { NavigateToFacilityObject } from '../SeedBanksRouter/SeedBankView';

const getComparableFacility = (facility?: Facility | null): string =>
  JSON.stringify({
    buildCompletedDate: facility?.buildCompletedDate ?? null,
    buildStartedDate: facility?.buildStartedDate ?? null,
    capacity: facility?.capacity ?? '',
    description: facility?.description ?? '',
    name: facility?.name ?? '',
    operationStartedDate: facility?.operationStartedDate ?? null,
    timeZone: facility?.timeZone ?? null,
  });

const normalizeSubLocations = (locations?: PartialSubLocation[]): string =>
  JSON.stringify((locations ?? []).map(({ id, name }) => ({ id, name })).sort((a, b) => (a.id ?? 0) - (b.id ?? 0)));

export default function NurseryView(): JSX.Element {
  const { selectedOrganization, isFetchingOrganizations } = useOrganization();
  const [nameError, setNameError] = useState('');
  const [descriptionError, setDescriptionError] = useState('');
  const [validateDates, setValidateDates] = useState(false);
  const [editedSubLocations, setEditedSubLocations] = useState<PartialSubLocation[]>();
  const [baselineSubLocations, setBaselineSubLocations] = useState<PartialSubLocation[]>();
  const [saving, setSaving] = useState(false);
  const snackbar = useSnackbar();
  const [createFacility] = useCreateFacilityMutation();
  const [updateFacility] = useUpdateFacilityMutation();
  const saveSubLocations = useSaveSubLocations();
  const theme = useTheme();
  const [navigateToNursery, setNavigateToNursery] = useState<NavigateToFacilityObject>({
    navigate: false,
    id: undefined,
  });

  const [record, setRecord, , onChangeCallback] = useForm<Facility>({
    name: '',
    id: -1,
    type: 'Nursery',
    organizationId: selectedOrganization?.id || -1,
    connectionState: 'Not Connected',
  });
  const [latitude, setLatitude] = useState<string>('');
  const [longitude, setLongitude] = useState<string>('');
  const { nurseryId } = useParams<{ nurseryId: string }>();
  const waitingForOrganizations = !!nurseryId && isFetchingOrganizations;
  const [selectedNursery, setSelectedNursery] = useState<Facility | null>();
  const navigate = useSyncNavigate();
  const { isMobile } = useDeviceInfo();
  const gridSize = () => {
    if (isMobile) {
      return 12;
    }
    return 4;
  };
  const timeZoneId = useLocationTimeZone().get(record)?.id;

  useEffect(() => {
    if (nurseryId) {
      const seedBanks = selectedOrganization ? getAllNurseries(selectedOrganization) : [];
      setSelectedNursery(seedBanks?.find((sb) => sb?.id === parseInt(nurseryId, 10)));
    }
  }, [nurseryId, selectedOrganization]);

  const goToNursery = useCallback(
    (id?: number) => {
      const nurseriesLocation = {
        pathname: APP_PATHS.NURSERIES + (id ? `/${id}` : ''),
      };
      navigate(nurseriesLocation);
    },
    [navigate]
  );

  useEffect(() => {
    if (navigateToNursery.navigate) {
      goToNursery(navigateToNursery.id);
    }
  }, [selectedOrganization, goToNursery, navigateToNursery.id, navigateToNursery.navigate]);

  useEffect(() => {
    setRecord({
      name: selectedNursery?.name || '',
      description: selectedNursery?.description,
      id: selectedNursery?.id ?? -1,
      organizationId: selectedOrganization?.id || -1,
      type: 'Nursery',
      connectionState: 'Not Connected',
      timeZone: selectedNursery?.timeZone,
      buildStartedDate: selectedNursery?.buildStartedDate,
      buildCompletedDate: selectedNursery?.buildCompletedDate,
      operationStartedDate: selectedNursery?.operationStartedDate,
      capacity: selectedNursery?.capacity,
      location: selectedNursery?.location,
    });
    const coordinates = selectedNursery?.location?.coordinates;
    setLongitude(coordinates?.[0] !== undefined ? String(coordinates[0]) : '');
    setLatitude(coordinates?.[1] !== undefined ? String(coordinates[1]) : '');
  }, [selectedNursery, setRecord, selectedOrganization]);

  const onLoadSubLocations = useCallback((locations: PartialSubLocation[]) => setBaselineSubLocations(locations), []);

  const isDirty = useMemo(() => {
    const facilityDirty = getComparableFacility(record) !== getComparableFacility(selectedNursery);
    const coordinates = selectedNursery?.location?.coordinates;
    const locationDirty = latitude !== String(coordinates?.[1] ?? '') || longitude !== String(coordinates?.[0] ?? '');
    const subLocationsDirty =
      editedSubLocations !== undefined &&
      normalizeSubLocations(editedSubLocations) !== normalizeSubLocations(baselineSubLocations);
    return facilityDirty || locationDirty || subLocationsDirty;
  }, [record, selectedNursery, latitude, longitude, editedSubLocations, baselineSubLocations]);

  const saveNursery = async () => {
    if (!selectedOrganization || saving) {
      return;
    }
    if (
      !record.name ||
      !record.description ||
      !facilityBuildStartedDateValid(record.buildStartedDate, record.buildCompletedDate, record.operationStartedDate) ||
      !facilityBuildCompletedDateValid(
        record.buildStartedDate,
        record.buildCompletedDate,
        record.operationStartedDate
      ) ||
      !facilityOperationStartedDateValid(
        record.buildStartedDate,
        record.buildCompletedDate,
        record.operationStartedDate
      )
    ) {
      setNameError(!record.name ? strings.REQUIRED_FIELD : '');
      setDescriptionError(!record.description ? strings.REQUIRED_FIELD : '');
      setValidateDates(true);
      return;
    }
    const parsedLatitude = parseFloat(latitude);
    const parsedLongitude = parseFloat(longitude);
    const location: Facility['location'] =
      latitude !== '' && longitude !== '' && !Number.isNaN(parsedLatitude) && !Number.isNaN(parsedLongitude)
        ? { type: 'Point', coordinates: [parsedLongitude, parsedLatitude] }
        : undefined;

    const facilityPayload = {
      buildCompletedDate: record.buildCompletedDate,
      buildStartedDate: record.buildStartedDate,
      capacity: record.capacity,
      description: record.description,
      location,
      name: record.name,
      operationStartedDate: record.operationStartedDate,
      timeZone: record.timeZone,
    };

    setSaving(true);
    try {
      let id = selectedNursery?.id;
      if (selectedNursery) {
        await updateFacility({
          facilityId: selectedNursery.id,
          updateFacilityRequestPayload: facilityPayload,
        }).unwrap();
        if (editedSubLocations) {
          await saveSubLocations(selectedNursery.id, editedSubLocations);
        }
      } else {
        const response = await createFacility({
          ...facilityPayload,
          organizationId: selectedOrganization.id,
          subLocationNames: editedSubLocations?.map((l) => l.name as string),
          type: record.type,
        }).unwrap();
        id = response.id;
      }

      snackbar.toastSuccess(selectedNursery ? strings.CHANGES_SAVED : strings.NURSERY_ADDED);
      setNavigateToNursery({ navigate: true, id });
    } catch {
      snackbar.toastError();
    } finally {
      setSaving(false);
    }
  };

  const onChangeTimeZone = (newTimeZone: TimeZoneDescription | undefined) => {
    setRecord((previousRecord: Facility): Facility => {
      return {
        ...previousRecord,
        timeZone: newTimeZone ? newTimeZone.id : undefined,
      };
    });
  };

  const onUpdateDate = (field: string, value?: Date | null) => {
    setRecord((previousRecord: Facility): Facility => {
      return {
        ...previousRecord,
        [field]: value ? getDateDisplayValue(value, timeZoneId) : value,
      };
    });
  };

  const onUpdateCapacity = (value: number) => {
    setRecord((previousRecord: Facility): Facility => {
      return {
        ...previousRecord,
        capacity: value,
      };
    });
  };

  const title = (
    <Box
      sx={{
        alignItems: 'center',
        display: 'flex',
        flexWrap: 'wrap',
        gap: theme.spacing(1.5),
        paddingLeft: theme.spacing(3),
      }}
    >
      <Typography
        sx={{
          fontSize: '24px',
          fontWeight: 600,
        }}
      >
        {selectedNursery ? selectedNursery.name : strings.ADD_NURSERY}
      </Typography>
      {isDirty && <UnsavedChangesBadge />}
    </Box>
  );

  const rightComponent = (
    <Box
      sx={{
        alignItems: 'center',
        display: 'flex',
        gap: theme.spacing(1),
        justifyContent: 'flex-end',
      }}
    >
      <Button
        disabled={saving}
        id='cancelCreateNursery'
        label={strings.CANCEL}
        onClick={() => goToNursery(selectedNursery?.id)}
        priority='secondary'
        size='medium'
        type='passive'
      />
      <Button
        disabled={!isDirty || saving || waitingForOrganizations}
        id='saveCreateNursery'
        label={strings.SAVE}
        onClick={() => void saveNursery()}
        size='medium'
      />
    </Box>
  );

  return (
    <Page rightComponent={rightComponent} stickyHeader stickyHeaderElevated={isDirty} title={title}>
      {(saving || waitingForOrganizations) && <BusySpinner withSkrim={true} />}
      <Box
        sx={{
          backgroundColor: theme.palette.TwClrBg,
          borderRadius: '32px',
          padding: theme.spacing(3),
          width: '100%',
        }}
      >
        <Grid container spacing={3}>
          <Grid size={gridSize()}>
            <TextField
              id='name'
              label={strings.NAME_REQUIRED}
              type='text'
              onChange={onChangeCallback('name')}
              value={record.name}
              errorText={record.name ? '' : nameError}
            />
          </Grid>
          <Grid size={gridSize()}>
            <TextField
              id='description'
              label={strings.DESCRIPTION_REQUIRED}
              type='textarea'
              onChange={onChangeCallback('description')}
              value={record.description}
              errorText={record.description ? '' : descriptionError}
            />
          </Grid>
          <Grid size={gridSize()}>
            <LocationTimeZoneSelector
              location={record}
              onChangeTimeZone={onChangeTimeZone}
              tooltip={strings.TOOLTIP_TIME_ZONE_NURSERY}
            />
          </Grid>
          <Grid size={gridSize()}>
            <DatePicker
              aria-label='date-picker'
              defaultTimeZone={timeZoneId}
              errorText={
                validateDates &&
                !facilityBuildStartedDateValid(
                  record.buildStartedDate,
                  record.buildCompletedDate,
                  record.operationStartedDate
                )
                  ? strings.FACILITY_BUILD_START_DATE_INVALID
                  : ''
              }
              id={'buildStartedDate'}
              label={strings.FACILITY_BUILD_START_DATE}
              maxDate={record.buildCompletedDate}
              onChange={(value?: Date | null) => onUpdateDate('buildStartedDate', value)}
              value={record.buildStartedDate ?? ''}
            />
          </Grid>
          <Grid size={gridSize()}>
            <DatePicker
              aria-label='date-picker'
              defaultTimeZone={timeZoneId}
              errorText={
                validateDates &&
                !facilityBuildCompletedDateValid(
                  record.buildStartedDate,
                  record.buildCompletedDate,
                  record.operationStartedDate
                )
                  ? strings.FACILITY_BUILD_COMPLETION_DATE_INVALID
                  : ''
              }
              id={'buildCompletedDate'}
              label={strings.FACILITY_BUILD_COMPLETION_DATE}
              maxDate={record.operationStartedDate}
              minDate={record.buildStartedDate}
              onChange={(value?: Date | null) => onUpdateDate('buildCompletedDate', value)}
              value={record.buildCompletedDate ?? ''}
            />
          </Grid>
          <Grid size={gridSize()}>
            <DatePicker
              aria-label='date-picker'
              defaultTimeZone={timeZoneId}
              errorText={
                validateDates &&
                !facilityOperationStartedDateValid(
                  record.buildStartedDate,
                  record.buildCompletedDate,
                  record.operationStartedDate
                )
                  ? strings.FACILITY_OPERATION_START_DATE_INVALID
                  : ''
              }
              id={'operationStartedDate'}
              label={strings.FACILITY_OPERATION_START_DATE}
              minDate={record.buildCompletedDate}
              onChange={(value?: Date | null) => onUpdateDate('operationStartedDate', value)}
              value={record.operationStartedDate ?? ''}
            />
          </Grid>
          <Grid size={gridSize()}>
            <TextField
              id={'capacity'}
              label={strings.NURSERY_CAPACITY}
              value={record.capacity ?? ''}
              onChange={(value) => onUpdateCapacity(value as number)}
              type='number'
              min={0}
              aria-label='date-picker'
            />
          </Grid>
          <Grid size={gridSize()}>
            <TextField
              id={'latitude'}
              label={strings.LATITUDE}
              value={latitude}
              onChange={(value) => setLatitude(value as string)}
              type='number'
            />
          </Grid>
          <Grid size={gridSize()}>
            <TextField
              id={'longitude'}
              label={strings.LONGITUDE}
              value={longitude}
              onChange={(value) => setLongitude(value as string)}
              type='number'
            />
          </Grid>
        </Grid>
        <NurserySubLocations
          nurseryId={selectedNursery?.id}
          onLoad={onLoadSubLocations}
          onEdit={(subLocations: PartialSubLocation[]) => setEditedSubLocations(subLocations)}
        />
      </Box>
    </Page>
  );
}
