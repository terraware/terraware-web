import { type JSX, useCallback, useEffect, useMemo, useState } from 'react';

import { Grid } from '@mui/material';
import TextField from '@terraware/web-components/components/Textfield/Textfield';
import { useDeviceInfo } from '@terraware/web-components/utils';

import LocationTimeZoneSelector from 'src/components/LocationTimeZoneSelector';
import ProjectsDropdown from 'src/components/ProjectsDropdown';
import { useProjects } from 'src/hooks/useProjects';
import { useOrganization } from 'src/providers';
import { UpdatePlantingSiteRequestPayload } from 'src/queries/generated/plantingSites';
import { useLazySearchDraftPlantingSitesQuery } from 'src/queries/search/draftPlantingSites';
import { useLazySearchPlantingSiteNamesQuery } from 'src/queries/search/plantingSites';
import strings from 'src/strings';
import { TimeZoneDescription } from 'src/types/TimeZones';

export type DetailsInputFormProps = {
  onChange: (id: string, value: unknown) => void;
  onLoadingChange?: (isLoading: boolean) => void;
  onValidate?: (hasErrors: boolean) => void;
  plantingSiteId?: number;
  record: UpdatePlantingSiteRequestPayload;
  setRecord: (setFn: (previousValue: UpdatePlantingSiteRequestPayload) => UpdatePlantingSiteRequestPayload) => void;
};

export default function DetailsInputForm({
  onChange,
  onLoadingChange,
  onValidate,
  plantingSiteId,
  record,
  setRecord,
}: DetailsInputFormProps): JSX.Element {
  const { isMobile } = useDeviceInfo();
  const [validateInput, setValidateInput] = useState<boolean>(false);
  const [nameError, setNameError] = useState('');
  const { availableProjects } = useProjects(record);
  const { selectedOrganization } = useOrganization();
  const [searchPlantingSiteNames, { currentData: plantingSites, isFetching: isFetchingPlantingSites }] =
    useLazySearchPlantingSiteNamesQuery();
  const [searchDraftPlantingSites, { currentData: draftSites, isFetching: isFetchingDraftSites }] =
    useLazySearchDraftPlantingSitesQuery();

  const usedNames = useMemo(() => {
    const otherPlantingSites = (plantingSites || []).filter((site) => site.id !== plantingSiteId);
    return new Set([...otherPlantingSites, ...(draftSites || [])].map((site) => site.name));
  }, [draftSites, plantingSiteId, plantingSites]);

  const isLoading = isFetchingPlantingSites || isFetchingDraftSites || !plantingSites || !draftSites;

  useEffect(() => {
    onLoadingChange?.(isLoading);
  }, [isLoading, onLoadingChange]);

  const checkErrors = useCallback(() => {
    if (!record.name) {
      setNameError(strings.REQUIRED_FIELD);
      return true;
    }
    if (usedNames?.has(record.name) === true) {
      setNameError(strings.SITE_WITH_NAME_EXISTS);
      return true;
    }
    setNameError('');
    return false;
  }, [record.name, usedNames]);

  useEffect(() => {
    if (selectedOrganization) {
      void searchPlantingSiteNames(selectedOrganization.id, true);
      void searchDraftPlantingSites({ organizationId: selectedOrganization.id }, true);
    }
  }, [searchDraftPlantingSites, searchPlantingSiteNames, selectedOrganization]);

  useEffect(() => {
    if (!onValidate) {
      return;
    }

    setValidateInput(true);
    onValidate(checkErrors());
  }, [checkErrors, onValidate]);

  useEffect(() => {
    if (validateInput) {
      checkErrors();
    }
  }, [checkErrors, validateInput]);

  const onChangeTimeZone = (newTimeZone: TimeZoneDescription | undefined) => {
    onChange('timeZone', newTimeZone ? newTimeZone.id : undefined);
  };

  const gridSize = () => {
    if (isMobile) {
      return 12;
    }
    return 4;
  };

  return (
    <Grid
      container
      spacing={3}
      sx={{
        display: 'flex',
        flexGrow: 0,
      }}
    >
      <Grid size={gridSize()}>
        <TextField
          id='name'
          label={strings.NAME_REQUIRED}
          type='text'
          onChange={(value) => onChange('name', value)}
          value={record.name}
          errorText={nameError}
          autoFocus={true}
        />
      </Grid>
      <Grid size={gridSize()}>
        <TextField
          id='description'
          label={strings.DESCRIPTION}
          type='textarea'
          onChange={(value) => onChange('description', value)}
          value={record.description}
        />
      </Grid>
      <Grid size={gridSize()}>
        <LocationTimeZoneSelector
          location={record}
          onChangeTimeZone={onChangeTimeZone}
          tooltip={strings.TOOLTIP_TIME_ZONE_PLANTING_SITE}
        />
      </Grid>
      <Grid size={gridSize()}>
        <ProjectsDropdown availableProjects={availableProjects} record={record} setRecord={setRecord} allowUnselect />
      </Grid>
    </Grid>
  );
}
