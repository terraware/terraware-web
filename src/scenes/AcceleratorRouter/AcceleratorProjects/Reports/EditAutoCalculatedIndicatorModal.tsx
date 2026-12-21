import { type JSX, useCallback } from 'react';
import { useParams } from 'react-router';

import { Box, Divider, Grid, Typography, useTheme } from '@mui/material';

import { useAutoCalculatedIndicatorDefinition } from 'src/components/AcceleratorReports/autoCalculatedIndicatorDefinitions';
import {
  indicatorCategoryLabel,
  indicatorClassLabel,
  indicatorFrequencyLabel,
  indicatorLevelLabel,
} from 'src/components/AcceleratorReports/utils';
import DialogBox from 'src/components/common/DialogBox/DialogBox';
import TextField from 'src/components/common/Textfield/Textfield';
import Button from 'src/components/common/button/Button';
import { useTrackModalAbandonment } from 'src/hooks/useTrackModalAbandonment';
import { useLocalization } from 'src/providers';
import {
  ProjectAutoCalculatedIndicatorPayload,
  ProjectAutoCalculatedIndicatorSettingsPayload,
  useUpdateProjectAutoCalculatedIndicatorMutation,
} from 'src/queries/generated/indicators';
import { useGetProjectQuery } from 'src/queries/generated/projects';
import useForm from 'src/utils/useForm';
import useSnackbar from 'src/utils/useSnackbar';

import IndicatorPublishableCheckbox from './IndicatorPublishableCheckbox';
import { IndicatorCheckbox, useIndicatorFieldTooltip } from './indicatorFieldTooltips';
import { useTrackIndicatorUpdate } from './reportAnalytics';

export interface EditAutoCalculatedIndicatorModalProps {
  hidePartnerFields?: boolean;
  onClose: () => void;
  autoCalculatedIndicator: ProjectAutoCalculatedIndicatorPayload;
  participantProjectId?: number;
}

export default function EditAutoCalculatedIndicatorModal({
  onClose,
  autoCalculatedIndicator,
  hidePartnerFields,
  participantProjectId,
}: EditAutoCalculatedIndicatorModalProps): JSX.Element {
  const { strings } = useLocalization();
  const theme = useTheme();
  const snackbar = useSnackbar();
  const pathParams = useParams<{ projectId: string }>();
  const isParticipant = participantProjectId !== undefined;
  const projectId = participantProjectId ?? Number(pathParams.projectId);

  const { data: projectResponse } = useGetProjectQuery(projectId);
  const projectName = projectResponse?.project.name ?? '';
  const fieldTooltip = useIndicatorFieldTooltip();
  const autoCalculatedDefinition = useAutoCalculatedIndicatorDefinition();

  const [updateIndicator, updateIndicatorResponse] = useUpdateProjectAutoCalculatedIndicatorMutation();
  const markSubmitted = useTrackModalAbandonment('indicator_auto_calculated_edit', true);
  const trackUpdate = useTrackIndicatorUpdate(projectId, isParticipant, 'auto_calculated');
  const [record, , , onChangeCallback] = useForm<ProjectAutoCalculatedIndicatorSettingsPayload>({
    active: autoCalculatedIndicator.active,
    isPublishable: autoCalculatedIndicator.isPublishable,
    notes: autoCalculatedIndicator.notes,
    refId: autoCalculatedIndicator.refId,
  });

  const save = useCallback(async () => {
    const indicator = { ...record, refId: record.refId?.trim() ? record.refId : undefined };
    const result = await updateIndicator({
      projectId,
      indicatorId: autoCalculatedIndicator.indicator,
      updateProjectAutoCalculatedIndicatorRequestPayload: { indicator },
    });
    if ('error' in result) {
      snackbar.toastError();
    } else {
      markSubmitted();
      trackUpdate(autoCalculatedIndicator, indicator);
      onClose();
      snackbar.toastSuccess(strings.INDICATOR_SAVED);
    }
  }, [
    projectId,
    autoCalculatedIndicator,
    record,
    updateIndicator,
    snackbar,
    markSubmitted,
    trackUpdate,
    onClose,
    strings.INDICATOR_SAVED,
  ]);
  const onSave = useCallback(() => void save(), [save]);

  return (
    <DialogBox
      onClose={onClose}
      open={true}
      scrolled
      size='x-large'
      title={strings.EDIT_INDICATOR}
      middleButtons={[
        <Button
          id='cancel'
          key='button-1'
          label={strings.CANCEL}
          onClick={onClose}
          priority='secondary'
          type='passive'
        />,
        <Button
          disabled={updateIndicatorResponse.isLoading}
          id='save'
          key='button-2'
          label={strings.SAVE}
          onClick={onSave}
        />,
      ]}
    >
      <Box
        sx={{
          borderRadius: theme.spacing(1),
          marginBottom: theme.spacing(3),
          padding: theme.spacing(3),
          textAlign: 'left',
          backgroundColor: theme.palette.TwClrBgSecondary,
        }}
      >
        <Typography
          sx={{
            fontSize: '20px',
            fontWeight: 600,
          }}
        >
          {strings.PROJECT_LEVEL_FIELDS}
        </Typography>
        <Typography
          color={theme.palette.TwClrTxtSecondary}
          sx={{
            fontSize: '14px',
            paddingBottom: theme.spacing(2),
          }}
        >
          {strings.formatString(strings.PROJECT_LEVEL_FIELDS_DESCRIPTION, <b>{projectName}</b>)}
        </Typography>
        <Grid container spacing={2}>
          <Grid size={6}>
            <TextField
              id='refId'
              label={strings.REF_ID}
              onChange={onChangeCallback('refId')}
              tooltipTitle={fieldTooltip(strings.REF_ID_TOOLTIP)}
              type='text'
              value={record.refId}
            />
          </Grid>
          <Grid size={6}>
            <TextField
              display
              id='primaryDataSource'
              label={strings.PRIMARY_DATA_SOURCE}
              tooltipTitle={fieldTooltip(strings.PRIMARY_DATA_SOURCE_TOOLTIP)}
              type='text'
              value={autoCalculatedIndicator.primaryDataSource ?? strings.TW_DATA}
            />
          </Grid>
          <Grid size={6}>
            <IndicatorCheckbox
              id='active'
              label={strings.ACTIVE}
              name='active'
              onChange={onChangeCallback('active')}
              tooltipTitle={fieldTooltip(strings.ACTIVE_TOOLTIP)}
              value={record.active}
            />
          </Grid>
          {!hidePartnerFields && (
            <Grid size={6}>
              <IndicatorPublishableCheckbox
                onChange={onChangeCallback('isPublishable')}
                readOnly={isParticipant}
                value={record.isPublishable}
              />
            </Grid>
          )}
          <Grid size={12}>
            <TextField
              id='notes'
              label={strings.NOTES}
              onChange={onChangeCallback('notes')}
              type='textarea'
              value={record.notes}
            />
          </Grid>
        </Grid>
      </Box>

      <Box
        sx={{
          border: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
          borderRadius: theme.spacing(1),
          padding: theme.spacing(3),
          textAlign: 'left',
        }}
      >
        <Typography
          sx={{
            fontSize: '20px',
            fontWeight: 600,
          }}
        >
          {strings.SHARED_FIELDS_ACROSS_ALL_PROJECTS}
        </Typography>
        <Typography
          color={theme.palette.TwClrTxtSecondary}
          sx={{
            fontSize: '14px',
            paddingBottom: theme.spacing(2),
          }}
        >
          {strings.SHARED_FIELDS_CALCULATED_BY_TERRAWARE}
        </Typography>
        <Grid container spacing={2}>
          <Grid size={12}>
            <TextField
              display
              id='name'
              label={strings.INDICATOR_NAME}
              type='text'
              value={autoCalculatedIndicator.name}
            />
          </Grid>
          <Grid size={12}>
            <TextField
              display
              id='description'
              label={strings.DEFINITION}
              preserveNewlines
              type='textarea'
              value={autoCalculatedDefinition(autoCalculatedIndicator.indicator, autoCalculatedIndicator.description)}
            />
          </Grid>
          <Grid size={4}>
            <TextField display id='unit' label={strings.UNIT} type='text' value={autoCalculatedIndicator.unit} />
          </Grid>
          <Grid size={4}>
            <TextField
              display
              id='classId'
              label={strings.IS_CUMULATIVE}
              tooltipTitle={fieldTooltip(strings.IS_CUMULATIVE_TOOLTIP)}
              type='text'
              value={indicatorClassLabel(autoCalculatedIndicator.classId, strings)}
            />
          </Grid>
          <Grid
            size={4}
            sx={{
              alignContent: 'center',
            }}
          >
            <IndicatorCheckbox
              disabled
              id='isDecimal'
              label={strings.IS_DECIMAL}
              name='isDecimal'
              onChange={() => undefined}
              tooltipTitle={fieldTooltip(strings.IS_DECIMAL_TOOLTIP)}
              value={autoCalculatedIndicator.precision === 2}
            />
          </Grid>
          <Grid size={12}>
            <Divider />
          </Grid>
          {!hidePartnerFields && (
            <>
              <Grid size={4}>
                <TextField
                  display
                  id='category'
                  label={strings.CATEGORY}
                  tooltipTitle={fieldTooltip(strings.CATEGORY_TOOLTIP)}
                  type='text'
                  value={indicatorCategoryLabel(autoCalculatedIndicator.category, strings)}
                />
              </Grid>
              <Grid size={4}>
                <TextField
                  display
                  id='level'
                  label={strings.INDICATOR_LEVEL}
                  tooltipTitle={fieldTooltip(strings.INDICATOR_LEVEL_TOOLTIP)}
                  type='text'
                  value={indicatorLevelLabel(autoCalculatedIndicator.level, strings)}
                />
              </Grid>
              <Grid size={4}>
                <TextField
                  display
                  id='frequency'
                  label={strings.FREQUENCY_OF_REPORTING}
                  tooltipTitle={fieldTooltip(strings.FREQUENCY_OF_REPORTING_TOOLTIP)}
                  type='text'
                  value={indicatorFrequencyLabel(autoCalculatedIndicator.frequency, strings)}
                />
              </Grid>
            </>
          )}
          {!isParticipant && (
            <Grid size={4}>
              <TextField
                display
                id='tfOwner'
                label={strings.TF_OWNER_REVIEWER}
                type='text'
                value={autoCalculatedIndicator.tfOwner}
              />
            </Grid>
          )}
        </Grid>
      </Box>
    </DialogBox>
  );
}
