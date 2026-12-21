import { type JSX, useEffect, useMemo, useState } from 'react';

import { Box, Grid, Typography, useTheme } from '@mui/material';
import { Checkbox, Dropdown } from '@terraware/web-components';

import RegionSelector from 'src/components/RegionSelector';
import TimeZoneSelector from 'src/components/TimeZoneSelector';
import Button from 'src/components/common/button/Button';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { useTrackModalAbandonment } from 'src/hooks/useTrackModalAbandonment';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { useLocalization } from 'src/providers/hooks';
import { CreateOrganizationRequestPayload, useCreateOrganizationMutation } from 'src/queries/generated/organizations';
import strings from 'src/strings';
import {
  ManagedLocationType,
  ManagedLocationTypes,
  Organization,
  OrganizationType,
  OrganizationTypes,
  managedLocationTypeLabel,
  organizationTypeLabel,
} from 'src/types/Organization';
import { TimeZoneDescription } from 'src/types/TimeZones';
import useForm from 'src/utils/useForm';
import useSnackbar from 'src/utils/useSnackbar';

import ScrollableDialogBox from './common/ScrollableDialogBox';
import TextField from './common/Textfield/Textfield';

type LocationTypesSelected = Record<ManagedLocationType, boolean>;

export type AddNewOrganizationModalProps = {
  isApplication?: boolean;
  open: boolean;
  onCancel: () => void;
  onSuccess: (organization: Organization) => void;
};

export default function AddNewOrganizationModal(props: AddNewOrganizationModalProps): JSX.Element {
  const { activeLocale } = useLocalization();
  const { isApplication, onCancel, onSuccess, open } = props;
  const theme = useTheme();
  const snackbar = useSnackbar();
  const trackEvent = useTrackEvent();
  const markSubmitted = useTrackModalAbandonment('organization_create', open);
  const [createOrganization] = useCreateOrganizationMutation();
  const [nameError, setNameError] = useState('');
  const [timeZoneError, setTimeZoneError] = useState('');
  const [countryError, setCountryError] = useState('');
  const [stateError, setStateError] = useState('');
  const [organizationTypeError, setOrganizationTypeError] = useState('');
  const [organizationTypeDetailsError, setOrganizationTypeDetailsError] = useState('');
  const [locationTypes, setLocationTypes] = useState<LocationTypesSelected>({} as LocationTypesSelected);
  const [hasStates, setHasStates] = useState<boolean>(false);
  const [newOrganization, setNewOrganization, onChange, onChangeCallback] = useForm<CreateOrganizationRequestPayload>({
    name: '',
  });

  const managedLocationTypeOptions = useMemo(() => {
    if (!activeLocale) {
      return [];
    }

    return ManagedLocationTypes.map((managedLocationType: ManagedLocationType) => ({
      label: managedLocationTypeLabel(managedLocationType) ?? '',
      value: managedLocationType,
    }));
  }, [activeLocale]);

  const organizationTypeOptions = useMemo(() => {
    if (!activeLocale) {
      return [];
    }

    return OrganizationTypes.map((organizationType: OrganizationType) => ({
      label: organizationTypeLabel(organizationType) ?? '',
      value: organizationType,
    }));
  }, [activeLocale]);

  useEffect(() => {
    setNewOrganization({ name: '' });
    setLocationTypes(
      ManagedLocationTypes.reduce(
        (acc: LocationTypesSelected, location: ManagedLocationType) => ({ ...acc, [location]: false }),
        {} as LocationTypesSelected
      )
    );
  }, [open, setNewOrganization]);

  const onTimeZoneChange = (value: TimeZoneDescription) => {
    if (value?.id) {
      onChange('timeZone', value.id);
      setTimeZoneError('');
    }
  };

  const saveOrganization = async () => {
    let hasErrors = false;
    const fieldsWithErrors: string[] = [];

    if (newOrganization.name === '') {
      setNameError(strings.REQUIRED_FIELD);
      fieldsWithErrors.push('name');
      hasErrors = true;
    }

    if (!newOrganization.timeZone) {
      setTimeZoneError(strings.REQUIRED_FIELD);
      fieldsWithErrors.push('timeZone');
      hasErrors = true;
    }

    if (!newOrganization.countryCode) {
      setCountryError(strings.REQUIRED_FIELD);
      fieldsWithErrors.push('countryCode');
      hasErrors = true;
    }

    if (hasStates && !newOrganization.countrySubdivisionCode) {
      setStateError(strings.REQUIRED_FIELD);
      fieldsWithErrors.push('countrySubdivisionCode');
      hasErrors = true;
    }

    if (!newOrganization.organizationType) {
      setOrganizationTypeError(strings.REQUIRED_FIELD);
      fieldsWithErrors.push('organizationType');
      hasErrors = true;
    } else if (newOrganization.organizationType === 'Other' && !newOrganization.organizationTypeDetails?.trim()) {
      setOrganizationTypeDetailsError(strings.REQUIRED_FIELD);
      fieldsWithErrors.push('organizationTypeDetails');
      hasErrors = true;
    }

    if (hasErrors) {
      trackEvent(MIXPANEL_EVENTS.FORM_VALIDATION_FAILED, {
        form_name: 'organization_create',
        error_count: fieldsWithErrors.length,
        fields_with_errors: fieldsWithErrors,
      });
      return;
    }

    const selectedLocationTypes = ManagedLocationTypes.filter(
      (locationType: ManagedLocationType) => locationTypes[locationType]
    );
    const response = await createOrganization({
      name: newOrganization.name,
      description: newOrganization.description,
      countryCode: newOrganization.countryCode,
      countrySubdivisionCode: newOrganization.countrySubdivisionCode,
      managedLocationTypes: selectedLocationTypes,
      organizationType: newOrganization.organizationType,
      organizationTypeDetails: newOrganization.organizationTypeDetails,
      timeZone: newOrganization.timeZone,
      website: newOrganization.website,
    });
    const organization = 'data' in response ? response.data.organization : undefined;
    if (organization) {
      trackEvent(MIXPANEL_EVENTS.ORGANIZATION_CREATED, {
        organization_type: newOrganization.organizationType,
        has_country_code: !!newOrganization.countryCode,
        num_managed_locations: selectedLocationTypes.length,
      });
      markSubmitted();
      onSuccess(organization);
    } else {
      trackEvent(MIXPANEL_EVENTS.SAVE_FAILED, { entity_type: 'organization' });
      snackbar.toastError(strings.GENERIC_ERROR, strings.ORGANIZATION_CREATE_FAILED);
    }
    onCancel();
  };

  const onCancelWrapper = () => {
    setNameError('');
    onCancel();
  };

  const onChangeOrganizationType = (value: any) => {
    onChange('organizationTypeDetails', undefined);
    onChange('organizationType', value);
    setOrganizationTypeError('');
    setOrganizationTypeDetailsError('');
  };

  return (
    <ScrollableDialogBox
      onClose={onCancelWrapper}
      open={open}
      title={strings.ADD_ORGANIZATION}
      size='medium'
      middleButtons={[
        <Button
          id='cancelCreateOrg'
          label={strings.CANCEL}
          priority='secondary'
          type='passive'
          onClick={onCancelWrapper}
          key='button-1'
        />,
        <Button id='saveCreateOrg' label={strings.SAVE} onClick={() => void saveOrganization()} key='button-2' />,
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
          <TextField
            label={strings.ORGANIZATION_NAME_REQUIRED}
            type='text'
            id='name'
            onChange={(value) => {
              onChange('name', value);
              setNameError('');
            }}
            errorText={nameError}
            value={newOrganization.name}
          />
        </Grid>
        {isApplication !== true && (
          <Grid size={12}>
            <TextField
              label={strings.DESCRIPTION}
              type='text'
              id='description'
              onChange={onChangeCallback('description')}
              value={newOrganization.description}
            />
          </Grid>
        )}
        <RegionSelector
          selectedCountryCode={newOrganization.countryCode}
          selectedCountrySubdivisionCode={newOrganization.countrySubdivisionCode}
          onChangeCountryCode={(countryCode: string, hasSubdivisions: boolean) => {
            setNewOrganization((previousNewOrganization) => {
              return { ...previousNewOrganization, countryCode, countrySubdivisionCode: undefined };
            });
            setCountryError('');
            setHasStates(hasSubdivisions);
          }}
          onChangeCountrySubdivisionCode={(countrySubdivisionCode: string) => {
            onChange('countrySubdivisionCode', countrySubdivisionCode);
            setStateError('');
          }}
          countryError={countryError}
          countrySubdivisionError={stateError}
          paddingBottom={theme.spacing(4)}
        />
        <Grid
          size={12}
          sx={{
            marginTop: theme.spacing(-3),
          }}
        >
          <TimeZoneSelector
            label={strings.TIME_ZONE_REQUIRED}
            onTimeZoneSelected={onTimeZoneChange}
            selectedTimeZone={newOrganization.timeZone}
            countryCode={newOrganization.countryCode}
            tooltip={strings.TOOLTIP_TIME_ZONE_ORGANIZATION}
            errorText={timeZoneError}
          />
        </Grid>
        {isApplication !== true && (
          <Grid size={12}>
            <TextField
              type='text'
              label={strings.CREATE_ORGANIZATION_QUESTION_LOCATION_TYPES}
              id='create-org-question-location-types'
              display={true}
            />
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              {managedLocationTypeOptions.map((option) => (
                <Checkbox
                  key={option.value}
                  disabled={false}
                  id={`location-type-${option.value}`}
                  name={option.label}
                  label={option.label}
                  value={locationTypes[option.value] === true}
                  onChange={(value) => setLocationTypes((prev) => ({ ...prev, [option.value]: value }))}
                />
              ))}
            </Box>
          </Grid>
        )}
        <Grid size={12}>
          <Dropdown
            required
            label={strings.CREATE_ORGANIZATION_QUESTION_ORGANIZATION_TYPE}
            onChange={onChangeOrganizationType}
            selectedValue={newOrganization.organizationType}
            options={organizationTypeOptions}
            fullWidth={true}
            errorText={organizationTypeError}
          />
          {newOrganization.organizationType === 'Other' && (
            <TextField
              required
              type='text'
              label={strings.DESCRIBE_ORGANIZATION_TYPE_DETAILS}
              id='create-org-question-website'
              display={false}
              maxLength={100}
              onChange={(value) => {
                onChange('organizationTypeDetails', value);
                setOrganizationTypeDetailsError('');
              }}
              errorText={organizationTypeDetailsError}
              sx={{ marginTop: theme.spacing(1) }}
              value={newOrganization.organizationTypeDetails}
            />
          )}
        </Grid>
        {isApplication !== true && (
          <Grid size={12}>
            <TextField
              type='text'
              label={strings.ORGANIZATION_WEBSITE}
              id='create-org-question-website'
              display={false}
              onChange={onChangeCallback('website')}
              value={newOrganization.website}
            />
          </Grid>
        )}
      </Grid>
      <Grid size={12}>
        <Typography
          sx={{
            fontSize: '14px',
            fontWeight: 400,
            lineHeight: '20px',
            marginTop: '16px',
          }}
        >
          {strings.ADD_NEW_ORGANIZATION_FOOTNOTE}
        </Typography>
      </Grid>
    </ScrollableDialogBox>
  );
}
