import { type JSX, useCallback, useMemo, useState } from 'react';
import { useParams } from 'react-router';

import { Box, Divider, Grid, Typography, useTheme } from '@mui/material';
import { Dropdown } from '@terraware/web-components';

import DialogBox from 'src/components/common/DialogBox/DialogBox';
import TextField from 'src/components/common/Textfield/Textfield';
import Button from 'src/components/common/button/Button';
import useBoolean from 'src/hooks/useBoolean';
import { useTrackModalAbandonment } from 'src/hooks/useTrackModalAbandonment';
import {
  ExistingCommonIndicatorPayload,
  useUpdateProjectCommonIndicatorMutation,
} from 'src/queries/generated/indicators';
import { useGetProjectQuery } from 'src/queries/generated/projects';
import strings, { ILocalizedStrings } from 'src/strings';
import useForm from 'src/utils/useForm';
import useSnackbar from 'src/utils/useSnackbar';

import IndicatorPublishableCheckbox from './IndicatorPublishableCheckbox';
import { IndicatorCheckbox, useIndicatorFieldTooltip } from './indicatorFieldTooltips';
import { useTrackIndicatorUpdate } from './reportAnalytics';

export const indicatorComponentOptions = () => {
  return [
    { label: strings.COMMUNITY, value: 'Community' },
    { label: strings.PROJECT_OBJECTIVES, value: 'Project Objectives' },
    { label: strings.CLIMATE, value: 'Climate' },
    { label: strings.BIODIVERSITY, value: 'Biodiversity' },
  ];
};

export interface EditCommonIndicatorModalProps {
  hidePartnerFields?: boolean;
  onClose: () => void;
  commonIndicator: ExistingCommonIndicatorPayload;
  participantProjectId?: number;
}

export const indicatorTypeOptions = () => {
  return [
    { label: strings.INDICATOR_TYPE_PROCESS, value: 'Process' },
    { label: strings.INDICATOR_TYPE_OUTPUT, value: 'Output' },
    { label: strings.INDICATOR_TYPE_OUTCOME, value: 'Outcome' },
    { label: strings.INDICATOR_TYPE_GOAL, value: 'Goal' },
  ];
};

export const classIdOptions = () => {
  return [
    { label: strings.NOT_CUMULATIVE, value: 'Not Cumulative' },
    { label: strings.LIFETIME_CUMULATIVE, value: 'Lifetime Cumulative' },
    { label: strings.YEARLY_CUMULATIVE, value: 'Yearly Cumulative' },
  ];
};

export const frequencyOptions = () => {
  return [
    { label: strings.ANNUAL, value: 'Annual' },
    { label: strings.BI_ANNUAL, value: 'Bi-Annual' },
    { label: strings.MRV_CYCLE, value: 'MRV Cycle' },
    { label: strings.QUARTERLY, value: 'Quarterly' },
  ];
};

/** The fields a common indicator shares with every project, paired with the label to name them by. */
const sharedFields: { key: keyof ExistingCommonIndicatorPayload; label: (strings: ILocalizedStrings) => string }[] = [
  { key: 'name', label: (s) => s.INDICATOR_NAME },
  { key: 'description', label: (s) => s.DEFINITION },
  { key: 'unit', label: (s) => s.UNIT },
  { key: 'classId', label: (s) => s.IS_CUMULATIVE },
  { key: 'precision', label: (s) => s.IS_DECIMAL },
  { key: 'category', label: (s) => s.CATEGORY },
  { key: 'level', label: (s) => s.INDICATOR_LEVEL },
  { key: 'frequency', label: (s) => s.FREQUENCY_OF_REPORTING },
  { key: 'tfOwner', label: (s) => s.TF_OWNER_REVIEWER },
];

export default function EditCommonIndicatorModal({
  onClose,
  commonIndicator,
  hidePartnerFields,
  participantProjectId,
}: EditCommonIndicatorModalProps): JSX.Element {
  const snackbar = useSnackbar();
  const theme = useTheme();
  const pathParams = useParams<{ projectId: string }>();
  const isParticipant = participantProjectId !== undefined;
  const projectId = participantProjectId ?? Number(pathParams.projectId);

  const { data: projectResponse } = useGetProjectQuery(projectId);
  const projectName = projectResponse?.project.name ?? '';

  const [record, , , onChangeCallback] = useForm<ExistingCommonIndicatorPayload>(commonIndicator);
  const [validate, setValidate] = useState(false);
  const [confirmDialogOpen, , openConfirmDialog, closeConfirmDialog] = useBoolean(false);
  const fieldTooltip = useIndicatorFieldTooltip();

  const [updateCommonIndicator, updateCommonIndicatorResponse] = useUpdateProjectCommonIndicatorMutation();
  const markSubmitted = useTrackModalAbandonment('indicator_common_edit', true);
  const trackUpdate = useTrackIndicatorUpdate(projectId, isParticipant, 'common');

  const changedSharedFields = useMemo(
    () => sharedFields.filter(({ key }) => (record[key] ?? '') !== (commonIndicator[key] ?? '')),
    [record, commonIndicator]
  );

  const submit = useCallback(async () => {
    const indicator = { ...record, refId: record.refId?.trim() ? record.refId : undefined };
    const result = await updateCommonIndicator({
      projectId,
      indicatorId: commonIndicator.id,
      updateCommonIndicatorRequestPayload: { indicator },
    });
    if ('error' in result) {
      snackbar.toastError();
    } else {
      markSubmitted();
      trackUpdate(commonIndicator, indicator);
      onClose();
      snackbar.toastSuccess(strings.COMMON_INDICATOR_SAVED);
    }
  }, [updateCommonIndicator, projectId, commonIndicator, record, snackbar, markSubmitted, trackUpdate, onClose]);

  const save = useCallback(() => {
    if (!record.name) {
      setValidate(true);
      return;
    }
    // Project-level edits only touch this project, so they need no warning.
    if (changedSharedFields.length === 0) {
      void submit();
      return;
    }
    openConfirmDialog();
  }, [record, changedSharedFields, submit, openConfirmDialog]);

  const confirmSave = useCallback(() => {
    closeConfirmDialog();
    void submit();
  }, [closeConfirmDialog, submit]);

  return (
    <DialogBox
      middleButtons={[
        <Button
          id='cancel'
          key='button-1'
          label={strings.CANCEL}
          onClick={onClose}
          priority='secondary'
          type='passive'
        />,
        <Button id='save' key='button-2' label={strings.SAVE} onClick={save} />,
      ]}
      onClose={onClose}
      open={true}
      size='x-large'
      title={strings.EDIT_INDICATOR}
      scrolled
    >
      {confirmDialogOpen && (
        <DialogBox
          middleButtons={[
            <Button
              id='confirm-close'
              key='button-1'
              label={strings.CANCEL}
              onClick={closeConfirmDialog}
              priority='secondary'
              type='passive'
            />,
            <Button
              disabled={updateCommonIndicatorResponse.isLoading}
              id='confirm-submit'
              key='button-2'
              label={strings.SAVE_FOR_ALL_PROJECTS}
              onClick={confirmSave}
            />,
          ]}
          onClose={closeConfirmDialog}
          open={true}
          scrolled
          size='large'
          title={strings.THIS_CHANGE_APPLIES_TO_ALL_PROJECTS}
        >
          <Box
            sx={{
              textAlign: 'left',
            }}
          >
            <Typography>
              {strings.formatString(
                changedSharedFields.length === 1
                  ? strings.COMMON_INDICATOR_SHARED_FIELDS_CHANGED
                  : strings.COMMON_INDICATOR_SHARED_FIELDS_CHANGED_PLURAL,
                commonIndicator.name
              )}
            </Typography>
            <ul>
              {changedSharedFields.map(({ key, label }) => (
                <li key={key}>
                  <Typography>{label(strings)}</Typography>
                </li>
              ))}
            </ul>
            <Typography>{strings.formatString(strings.SAVING_UPDATES_ALL_PROJECTS, projectName)}</Typography>
          </Box>
        </DialogBox>
      )}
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
              id='primaryDataSource'
              label={strings.PRIMARY_DATA_SOURCE}
              onChange={onChangeCallback('primaryDataSource')}
              tooltipTitle={fieldTooltip(strings.PRIMARY_DATA_SOURCE_TOOLTIP)}
              type='text'
              value={record.primaryDataSource}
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
        {!isParticipant && (
          <Typography
            color={theme.palette.TwClrTxtSecondary}
            sx={{
              fontSize: '14px',
              paddingBottom: theme.spacing(2),
            }}
          >
            {strings.SHARED_FIELDS_APPLY_TO_ALL_PROJECTS}
          </Typography>
        )}
        <Grid container spacing={2}>
          <Grid size={12}>
            <TextField
              display={isParticipant}
              errorText={validate && !record.name ? strings.REQUIRED_FIELD : ''}
              id='name'
              label={strings.INDICATOR_NAME}
              onChange={onChangeCallback('name')}
              required
              type='text'
              value={record.name}
            />
          </Grid>
          <Grid size={12}>
            <TextField
              display={isParticipant}
              id='description'
              label={strings.DEFINITION}
              onChange={onChangeCallback('description')}
              type='textarea'
              value={record.description}
            />
          </Grid>
          <Grid size={4}>
            <TextField
              display={isParticipant}
              id='unit'
              label={strings.UNIT}
              maxLength={25}
              onChange={onChangeCallback('unit')}
              type='text'
              value={record.unit}
            />
          </Grid>
          <Grid size={4}>
            <Dropdown
              disabled={isParticipant}
              fullWidth
              id='classId'
              label={strings.IS_CUMULATIVE}
              onChange={onChangeCallback('classId')}
              options={classIdOptions()}
              selectedValue={record.classId}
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
              disabled={isParticipant}
              id='isDecimal'
              label={strings.IS_DECIMAL}
              name='isDecimal'
              onChange={(value) => onChangeCallback('precision')(value ? 2 : 0)}
              tooltipTitle={fieldTooltip(strings.IS_DECIMAL_TOOLTIP)}
              value={record.precision === 2}
            />
          </Grid>
          <Grid size={12}>
            <Divider />
          </Grid>
          {!hidePartnerFields && (
            <>
              <Grid size={4}>
                <Dropdown
                  disabled={isParticipant}
                  fullWidth
                  id='category'
                  label={strings.CATEGORY}
                  onChange={onChangeCallback('category')}
                  options={indicatorComponentOptions()}
                  required
                  selectedValue={record.category}
                  tooltipTitle={fieldTooltip(strings.CATEGORY_TOOLTIP)}
                />
              </Grid>
              <Grid size={4}>
                <Dropdown
                  disabled={isParticipant}
                  fullWidth
                  id='level'
                  label={strings.INDICATOR_LEVEL}
                  onChange={onChangeCallback('level')}
                  options={indicatorTypeOptions()}
                  selectedValue={record.level}
                  tooltipTitle={fieldTooltip(strings.INDICATOR_LEVEL_TOOLTIP)}
                />
              </Grid>
              <Grid size={4}>
                <Dropdown
                  disabled={isParticipant}
                  fullWidth
                  id='frequency'
                  label={strings.FREQUENCY_OF_REPORTING}
                  onChange={onChangeCallback('frequency')}
                  options={frequencyOptions()}
                  selectedValue={record.frequency}
                  tooltipTitle={fieldTooltip(strings.FREQUENCY_OF_REPORTING_TOOLTIP)}
                />
              </Grid>
            </>
          )}
          {!isParticipant && (
            <Grid size={4}>
              <TextField
                id='tfOwner'
                label={strings.TF_OWNER_REVIEWER}
                onChange={onChangeCallback('tfOwner')}
                type='text'
                value={record.tfOwner}
              />
            </Grid>
          )}
        </Grid>
      </Box>
    </DialogBox>
  );
}
