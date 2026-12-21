import { type JSX, useCallback, useState } from 'react';
import { useParams } from 'react-router';

import { Box, Divider, FormControlLabel, Grid, Radio, RadioGroup, Typography, useTheme } from '@mui/material';
import { BusySpinner, Dropdown } from '@terraware/web-components';

import DialogBox from 'src/components/common/DialogBox/DialogBox';
import TextField from 'src/components/common/Textfield/Textfield';
import Button from 'src/components/common/button/Button';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { useTrackModalAbandonment } from 'src/hooks/useTrackModalAbandonment';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { useLocalization } from 'src/providers';
import {
  NewIndicatorPayload,
  useCreateCommonDefinitionMutation,
  useCreateProjectSpecificIndicatorMutation,
} from 'src/queries/generated/indicators';
import { useGetProjectQuery } from 'src/queries/generated/projects';
import useForm from 'src/utils/useForm';
import useSnackbar from 'src/utils/useSnackbar';

import {
  classIdOptions,
  frequencyOptions,
  indicatorComponentOptions,
  indicatorTypeOptions,
} from './EditCommonIndicatorModal';
import IndicatorPublishableCheckbox from './IndicatorPublishableCheckbox';
import { IndicatorCheckbox, useIndicatorFieldTooltip } from './indicatorFieldTooltips';
import { useReportEventContext } from './reportAnalytics';

export interface AddIndicatorModalProps {
  hidePartnerFields?: boolean;
  onClose: () => void;
  participantProjectId?: number;
}

export default function AddIndicatorModal({
  hidePartnerFields,
  onClose,
  participantProjectId,
}: AddIndicatorModalProps): JSX.Element {
  const { strings } = useLocalization();
  const theme = useTheme();
  const snackbar = useSnackbar();
  const pathParams = useParams<{ projectId: string }>();
  const isParticipant = participantProjectId !== undefined;
  const projectId = participantProjectId ?? Number(pathParams.projectId);
  const [validate, setValidate] = useState(false);
  const [commonSelected, setCommonSelected] = useState(false);
  const fieldTooltip = useIndicatorFieldTooltip();
  const isCommon = !isParticipant && commonSelected;

  const { data: projectResponse } = useGetProjectQuery(projectId, { skip: isParticipant });
  const projectName = projectResponse?.project.name ?? '';

  const [createCommonDefinition, createCommonResponse] = useCreateCommonDefinitionMutation();
  const [createProjectIndicator, createProjectResponse] = useCreateProjectSpecificIndicatorMutation();
  const isSaving = createCommonResponse.isLoading || createProjectResponse.isLoading;
  const markSubmitted = useTrackModalAbandonment('indicator_add', true);
  const trackEvent = useTrackEvent();
  const analytics = useReportEventContext(projectId, isParticipant);

  const [newIndicator, , , onChangeCallback] = useForm<NewIndicatorPayload>({
    active: true,
    category: 'Biodiversity',
    classId: 'Not Cumulative',
    isPublishable: false,
    level: 'Goal',
    name: '',
    precision: 0,
  });

  const save = useCallback(async () => {
    if (!newIndicator.name) {
      setValidate(true);
      return;
    }

    // A common indicator defines only the shared fields; each project gets its own settings row.
    const { category, classId, description, frequency, level, name, precision, tfOwner, unit } = newIndicator;
    const result = isCommon
      ? await createCommonDefinition({
          indicator: { category, classId, description, frequency, level, name, precision, tfOwner, unit },
        })
      : await createProjectIndicator({
          projectId,
          createProjectIndicatorRequestPayload: {
            indicator: { ...newIndicator, refId: newIndicator.refId?.trim() ? newIndicator.refId : undefined },
          },
        });
    if ('error' in result) {
      snackbar.toastError();
    } else {
      markSubmitted();
      if (!isCommon) {
        trackEvent(MIXPANEL_EVENTS.INDICATOR_CREATED, analytics);
      }
      onClose();
      snackbar.toastSuccess(strings.INDICATOR_SAVED);
    }
  }, [
    newIndicator,
    isCommon,
    createCommonDefinition,
    createProjectIndicator,
    projectId,
    snackbar,
    markSubmitted,
    trackEvent,
    analytics,
    onClose,
    strings.INDICATOR_SAVED,
  ]);
  const onSave = useCallback(() => void save(), [save]);

  return (
    <>
      {isSaving && <BusySpinner withSkrim={true} />}
      <DialogBox
        middleButtons={[
          <Button
            disabled={isSaving}
            id='cancel'
            key='button-1'
            label={strings.CANCEL}
            onClick={onClose}
            priority='secondary'
            type='passive'
          />,
          <Button disabled={isSaving} id='save' key='button-2' label={strings.ADD_INDICATOR} onClick={onSave} />,
        ]}
        onClose={isSaving ? undefined : onClose}
        open={true}
        scrolled
        size='x-large'
        title={strings.ADD_INDICATOR}
      >
        <Box
          sx={{
            textAlign: 'left',
          }}
        >
          <Typography
            color={theme.palette.TwClrTxtSecondary}
            id='indicatorKindLabel'
            sx={{
              fontSize: '14px',
              display: isParticipant ? 'none' : undefined,
            }}
          >
            {`${strings.INDICATOR_TYPE} *`}
          </Typography>
          <RadioGroup
            aria-labelledby='indicatorKindLabel'
            name='indicatorKind'
            onChange={(_event, value) => setCommonSelected(value === 'common')}
            value={isCommon ? 'common' : 'project'}
            sx={isParticipant ? { display: 'none' } : undefined}
          >
            <Grid
              container
              spacing={2}
              sx={{
                paddingBottom: theme.spacing(2),
                paddingTop: theme.spacing(1),
              }}
            >
              <Grid size={6}>
                <FormControlLabel
                  control={<Radio id='projectSpecific' />}
                  label={
                    <>
                      <Typography>{strings.PROJECT_SPECIFIC}</Typography>
                      <Typography
                        color={theme.palette.TwClrTxtSecondary}
                        sx={{
                          fontSize: '14px',
                        }}
                      >
                        {strings.formatString(strings.ONLY_FOR_X, projectName)}
                      </Typography>
                    </>
                  }
                  value='project'
                />
              </Grid>
              <Grid size={6}>
                <FormControlLabel
                  control={<Radio id='common' />}
                  label={
                    <>
                      <Typography>{strings.COMMON}</Typography>
                      <Typography
                        color={theme.palette.TwClrTxtSecondary}
                        sx={{
                          fontSize: '14px',
                        }}
                      >
                        {strings.ADDED_TO_ALL_PROJECTS}
                      </Typography>
                    </>
                  }
                  value='common'
                />
              </Grid>
            </Grid>
          </RadioGroup>

          <Box
            sx={{
              border: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
              borderRadius: theme.spacing(1),
              padding: theme.spacing(3),
            }}
          >
            {isCommon && (
              <Typography
                sx={{
                  fontSize: '20px',
                  fontWeight: 600,
                  paddingBottom: theme.spacing(2),
                }}
              >
                {strings.SHARED_FIELDS_ACROSS_ALL_PROJECTS}
              </Typography>
            )}
            <Grid container spacing={2}>
              <Grid size={isCommon ? 12 : 8}>
                <TextField
                  errorText={validate && !newIndicator.name ? strings.REQUIRED_FIELD : ''}
                  id='name'
                  label={strings.INDICATOR_NAME}
                  onChange={onChangeCallback('name')}
                  required
                  type='text'
                  value={newIndicator.name}
                />
              </Grid>
              {!isCommon && (
                <Grid size={4}>
                  <TextField
                    id='refId'
                    label={strings.REF_ID}
                    onChange={onChangeCallback('refId')}
                    tooltipTitle={fieldTooltip(strings.REF_ID_TOOLTIP)}
                    type='text'
                    value={newIndicator.refId}
                  />
                </Grid>
              )}
              <Grid size={12}>
                <TextField
                  id='description'
                  label={strings.DEFINITION}
                  onChange={onChangeCallback('description')}
                  type='textarea'
                  value={newIndicator.description}
                />
              </Grid>
              <Grid size={4}>
                <TextField
                  id='unit'
                  label={strings.UNIT}
                  maxLength={25}
                  onChange={onChangeCallback('unit')}
                  type='text'
                  value={newIndicator.unit}
                />
              </Grid>
              <Grid size={4}>
                <Dropdown
                  fullWidth
                  id='classId'
                  label={strings.IS_CUMULATIVE}
                  onChange={onChangeCallback('classId')}
                  options={classIdOptions()}
                  required
                  selectedValue={newIndicator.classId}
                  tooltipTitle={fieldTooltip(strings.IS_CUMULATIVE_TOOLTIP)}
                />
              </Grid>
              <Grid
                size={4}
                sx={{
                  alignContent: 'center',
                }}
              >
                <IndicatorCheckbox
                  id='isDecimal'
                  label={strings.IS_DECIMAL}
                  name='isDecimal'
                  onChange={(value) => onChangeCallback('precision')(value ? 2 : 0)}
                  tooltipTitle={fieldTooltip(strings.IS_DECIMAL_TOOLTIP)}
                  value={newIndicator.precision === 2}
                />
              </Grid>
              {!isCommon && (
                <>
                  <Grid size={4}>
                    <IndicatorCheckbox
                      id='active'
                      label={strings.ACTIVE}
                      name='active'
                      onChange={onChangeCallback('active')}
                      tooltipTitle={fieldTooltip(strings.ACTIVE_TOOLTIP)}
                      value={newIndicator.active}
                    />
                  </Grid>
                  {!hidePartnerFields && (
                    <Grid size={8}>
                      <IndicatorPublishableCheckbox
                        onChange={onChangeCallback('isPublishable')}
                        readOnly={isParticipant}
                        value={newIndicator.isPublishable}
                      />
                    </Grid>
                  )}
                </>
              )}
              <Grid size={12}>
                <Divider />
              </Grid>
              {!hidePartnerFields && (
                <>
                  <Grid size={4}>
                    <Dropdown
                      fullWidth
                      id='category'
                      label={strings.CATEGORY}
                      onChange={onChangeCallback('category')}
                      options={indicatorComponentOptions()}
                      required
                      selectedValue={newIndicator.category}
                      tooltipTitle={fieldTooltip(strings.CATEGORY_TOOLTIP)}
                    />
                  </Grid>
                  <Grid size={4}>
                    <Dropdown
                      fullWidth
                      id='level'
                      label={strings.INDICATOR_LEVEL}
                      onChange={onChangeCallback('level')}
                      options={indicatorTypeOptions()}
                      required
                      selectedValue={newIndicator.level}
                      tooltipTitle={fieldTooltip(strings.INDICATOR_LEVEL_TOOLTIP)}
                    />
                  </Grid>
                  <Grid size={4}>
                    <Dropdown
                      fullWidth
                      id='frequency'
                      label={strings.FREQUENCY_OF_REPORTING}
                      onChange={onChangeCallback('frequency')}
                      options={frequencyOptions()}
                      selectedValue={newIndicator.frequency}
                      tooltipTitle={fieldTooltip(strings.FREQUENCY_OF_REPORTING_TOOLTIP)}
                    />
                  </Grid>
                </>
              )}
              {!isCommon && (
                <Grid size={4}>
                  <TextField
                    id='primaryDataSource'
                    label={strings.PRIMARY_DATA_SOURCE}
                    onChange={onChangeCallback('primaryDataSource')}
                    tooltipTitle={fieldTooltip(strings.PRIMARY_DATA_SOURCE_TOOLTIP)}
                    type='text'
                    value={newIndicator.primaryDataSource}
                  />
                </Grid>
              )}
              {!isParticipant && (
                <Grid size={4}>
                  <TextField
                    id='tfOwner'
                    label={strings.TF_OWNER_REVIEWER}
                    onChange={onChangeCallback('tfOwner')}
                    type='text'
                    value={newIndicator.tfOwner}
                  />
                </Grid>
              )}
              {!isCommon && (
                <Grid size={12}>
                  <TextField
                    id='notes'
                    label={strings.NOTES}
                    onChange={onChangeCallback('notes')}
                    type='textarea'
                    value={newIndicator.notes}
                  />
                </Grid>
              )}
            </Grid>
          </Box>

          {isCommon && (
            <Typography
              color={theme.palette.TwClrTxtSecondary}
              sx={{
                fontSize: '14px',
                paddingTop: theme.spacing(2),
              }}
            >
              {strings.COMMON_INDICATOR_PROJECT_DEFAULTS_MESSAGE}
            </Typography>
          )}
        </Box>
      </DialogBox>
    </>
  );
}
