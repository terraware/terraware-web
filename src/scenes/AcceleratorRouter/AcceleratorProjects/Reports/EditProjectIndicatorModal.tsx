import { type JSX, useCallback, useState } from 'react';
import { useParams } from 'react-router';

import { Box, Divider, Grid, useTheme } from '@mui/material';
import { Dropdown } from '@terraware/web-components';

import DialogBox from 'src/components/common/DialogBox/DialogBox';
import TextField from 'src/components/common/Textfield/Textfield';
import Button from 'src/components/common/button/Button';
import { useTrackModalAbandonment } from 'src/hooks/useTrackModalAbandonment';
import { useLocalization } from 'src/providers';
import {
  ExistingProjectIndicatorPayload,
  useUpdateProjectSpecificIndicatorMutation,
} from 'src/queries/generated/indicators';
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
import { useTrackIndicatorUpdate } from './reportAnalytics';

export interface EditProjectIndicatorModalProps {
  hidePartnerFields?: boolean;
  onClose: () => void;
  projectIndicator: ExistingProjectIndicatorPayload;
  participantProjectId?: number;
}

export default function EditProjectIndicatorModal(props: EditProjectIndicatorModalProps): JSX.Element {
  const { hidePartnerFields, onClose, participantProjectId, projectIndicator } = props;
  const { strings } = useLocalization();
  const theme = useTheme();

  const snackbar = useSnackbar();
  const pathParams = useParams<{ projectId: string }>();
  const isParticipant = participantProjectId !== undefined;
  const projectId = participantProjectId ?? Number(pathParams.projectId);
  const [validate, setValidate] = useState(false);
  const fieldTooltip = useIndicatorFieldTooltip();

  const [updateProjectIndicator] = useUpdateProjectSpecificIndicatorMutation();
  const markSubmitted = useTrackModalAbandonment('indicator_project_specific_edit', true);
  const trackUpdate = useTrackIndicatorUpdate(projectId, isParticipant, 'project_specific');
  const [record, , , onChangeCallback] = useForm<ExistingProjectIndicatorPayload>(projectIndicator);

  const save = useCallback(async () => {
    if (!record.name) {
      setValidate(true);
      return;
    }

    const indicator = { ...record, refId: record.refId?.trim() ? record.refId : undefined };
    const result = await updateProjectIndicator({
      projectId,
      indicatorId: projectIndicator.id,
      updateProjectIndicatorRequestPayload: { indicator },
    });
    if ('error' in result) {
      snackbar.toastError();
    } else {
      markSubmitted();
      trackUpdate(projectIndicator, indicator);
      onClose();
      snackbar.toastSuccess(strings.PROJECT_INDICATOR_SAVED);
    }
  }, [
    projectId,
    projectIndicator,
    record,
    updateProjectIndicator,
    snackbar,
    markSubmitted,
    trackUpdate,
    onClose,
    strings.PROJECT_INDICATOR_SAVED,
  ]);
  const onSave = useCallback(() => void save(), [save]);

  return (
    <DialogBox
      onClose={onClose}
      open={true}
      title={strings.EDIT_INDICATOR}
      size='x-large'
      middleButtons={[
        <Button
          id='cancel'
          label={strings.CANCEL}
          type='passive'
          onClick={onClose}
          priority='secondary'
          key='button-1'
        />,
        <Button id='save' onClick={onSave} label={strings.SAVE} key='button-2' />,
      ]}
      scrolled
    >
      <Box
        sx={{
          border: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
          borderRadius: theme.spacing(1),
          padding: theme.spacing(3),
          textAlign: 'left',
        }}
      >
        <Grid container spacing={2}>
          <Grid size={8}>
            <TextField
              errorText={validate && !record.name ? strings.REQUIRED_FIELD : ''}
              id='name'
              label={strings.INDICATOR_NAME}
              onChange={onChangeCallback('name')}
              required
              type='text'
              value={record.name}
            />
          </Grid>
          <Grid size={4}>
            <TextField
              id='refId'
              label={strings.REF_ID}
              onChange={onChangeCallback('refId')}
              tooltipTitle={fieldTooltip(strings.REF_ID_TOOLTIP)}
              type='text'
              value={record.refId}
            />
          </Grid>
          <Grid size={12}>
            <TextField
              id='description'
              label={strings.DEFINITION}
              onChange={onChangeCallback('description')}
              type='textarea'
              value={record.description}
            />
          </Grid>
          <Grid size={4}>
            <TextField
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
              fullWidth
              id='classId'
              label={strings.IS_CUMULATIVE}
              onChange={onChangeCallback('classId')}
              options={classIdOptions()}
              required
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
              id='isDecimal'
              label={strings.IS_DECIMAL}
              name='isDecimal'
              onChange={(value) => onChangeCallback('precision')(value ? 2 : 0)}
              tooltipTitle={fieldTooltip(strings.IS_DECIMAL_TOOLTIP)}
              value={record.precision === 2}
            />
          </Grid>
          <Grid size={4}>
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
            <Grid size={8}>
              <IndicatorPublishableCheckbox
                onChange={onChangeCallback('isPublishable')}
                readOnly={isParticipant}
                value={record.isPublishable}
              />
            </Grid>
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
                  selectedValue={record.category}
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
                  selectedValue={record.level}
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
                  selectedValue={record.frequency}
                  tooltipTitle={fieldTooltip(strings.FREQUENCY_OF_REPORTING_TOOLTIP)}
                />
              </Grid>
            </>
          )}
          <Grid size={4}>
            <TextField
              id='primaryDataSource'
              label={strings.PRIMARY_DATA_SOURCE}
              onChange={onChangeCallback('primaryDataSource')}
              tooltipTitle={fieldTooltip(strings.PRIMARY_DATA_SOURCE_TOOLTIP)}
              type='text'
              value={record.primaryDataSource}
            />
          </Grid>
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
    </DialogBox>
  );
}
