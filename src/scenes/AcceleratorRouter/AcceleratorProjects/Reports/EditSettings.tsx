import React, { type JSX, useCallback, useState } from 'react';

import { Grid, Theme, ThemeProvider, createTheme } from '@mui/material';
import { Button, DialogBox } from '@terraware/web-components';
import { DateTime } from 'luxon';

import DatePicker from 'src/components/common/DatePicker';
import TextField from 'src/components/common/Textfield/Textfield';
import { useTrackModalAbandonment } from 'src/hooks/useTrackModalAbandonment';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { useLocalization } from 'src/providers';
import {
  ExistingAcceleratorReportConfigPayload,
  useCreateAcceleratorReportConfigMutation,
  useUpdateProjectAcceleratorReportConfigMutation,
} from 'src/queries/generated/acceleratorReports';
import { NewAcceleratorReportConfig } from 'src/types/AcceleratorReport';
import useForm from 'src/utils/useForm';
import useSnackbar from 'src/utils/useSnackbar';

import { useReportIndicatorsAnalytics } from './useReportIndicatorsAnalytics';

const endDateTheme = (theme: Theme) =>
  createTheme(theme, {
    components: { MuiFormHelperText: { defaultProps: { component: 'div' } } },
  });

type EditSettingsProps = {
  config?: ExistingAcceleratorReportConfigPayload;
  onClose: () => void;
  projectId: number;
  isParticipant?: boolean;
};

export default function EditSettings({
  config,
  onClose,
  projectId,
  isParticipant = false,
}: EditSettingsProps): JSX.Element {
  const { strings } = useLocalization();
  const snackbar = useSnackbar();
  const [createReportConfig, createResult] = useCreateAcceleratorReportConfigMutation();
  const [updateReportConfig, updateResult] = useUpdateProjectAcceleratorReportConfigMutation();
  const isSaving = createResult.isLoading || updateResult.isLoading;
  const markSubmitted = useTrackModalAbandonment('report_settings_edit', true);
  const { context, trackEvent } = useReportIndicatorsAnalytics(projectId, isParticipant);
  const [confirmDateChange, setConfirmDateChange] = useState(false);
  const [dateError, setDateError] = useState<string>();
  const [newConfig, , onChange, onChangeCallback] = useForm<NewAcceleratorReportConfig>({
    reportingStartDate: config?.reportingStartDate ?? '',
    reportingEndDate: config?.reportingEndDate ?? '',
    logframeUrl: config?.logframeUrl,
  });

  const saveReportConfig = useCallback(async () => {
    const result = config
      ? await updateReportConfig({
          projectId,
          updateProjectAcceleratorReportConfigRequestPayload: { config: newConfig },
        })
      : await createReportConfig({
          projectId,
          createAcceleratorReportConfigRequestPayload: { config: newConfig },
        });
    setConfirmDateChange(false);
    if ('error' in result) {
      const error = result.error;
      if ('status' in error && error.status === 400) {
        const message = (error.data as { error?: { message?: string } } | undefined)?.error?.message;
        if (message) {
          setDateError(message);
          return;
        }
      }
      snackbar.toastError();
    } else {
      const changedFields = [
        (config?.reportingStartDate ?? '') !== newConfig.reportingStartDate && 'start_date',
        (config?.reportingEndDate ?? '') !== newConfig.reportingEndDate && 'end_date',
        (config?.logframeUrl ?? '') !== (newConfig.logframeUrl ?? '') && 'logframe_url',
      ].filter((field) => typeof field === 'string');
      if (changedFields.length > 0) {
        trackEvent(MIXPANEL_EVENTS.REPORT_SETTINGS_UPDATED, { ...context, changed_fields: changedFields });
      }
      markSubmitted();
      onClose();
    }
  }, [
    config,
    createReportConfig,
    markSubmitted,
    newConfig,
    onClose,
    projectId,
    snackbar,
    updateReportConfig,
    context,
    trackEvent,
  ]);

  const onSave = useCallback(() => {
    if (
      config &&
      (config.reportingStartDate !== newConfig.reportingStartDate ||
        config.reportingEndDate !== newConfig.reportingEndDate)
    ) {
      setConfirmDateChange(true);
    } else {
      void saveReportConfig();
    }
  }, [config, newConfig, saveReportConfig]);

  const onDateChangeCallback = useCallback(
    (id: string) => (value?: DateTime) => {
      onChange(id, value?.toFormat('yyyy-MM-dd'));
      setDateError(undefined);
    },
    [onChange]
  );

  const { reportingStartDate, reportingEndDate } = newConfig;
  const minEndDate = reportingStartDate
    ? DateTime.fromISO(reportingStartDate, { zone: 'utc' }).plus({ days: 1 }).toISODate()
    : undefined;
  const endDateBeforeOrEqualToStart =
    !!reportingStartDate && !!reportingEndDate && reportingEndDate <= reportingStartDate;

  return (
    <DialogBox
      onClose={isSaving ? undefined : confirmDateChange ? () => setConfirmDateChange(false) : onClose}
      open={true}
      size='medium'
      title={confirmDateChange ? strings.CHANGE_REPORT_DATES : strings.EDIT_SETTINGS}
      message={confirmDateChange ? strings.CHANGE_REPORT_DATES_WARNING : undefined}
      leftButton={<span />}
      rightButtons={[
        <Button
          disabled={isSaving}
          id='cancelReportConfig'
          key='cancel'
          label={strings.CANCEL}
          onClick={confirmDateChange ? () => setConfirmDateChange(false) : onClose}
          priority='secondary'
          type='passive'
        />,
        <Button
          disabled={isSaving || !reportingStartDate || !reportingEndDate || endDateBeforeOrEqualToStart}
          id='saveReportConfig'
          key='save'
          label={confirmDateChange ? strings.CONTINUE : strings.SAVE}
          onClick={confirmDateChange ? () => void saveReportConfig() : onSave}
        />,
      ]}
    >
      {!confirmDateChange && (
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <DatePicker
              id='reportingStartDate'
              label={strings.START_DATE_REQUIRED}
              aria-label={strings.START_DATE_REQUIRED}
              onDateChange={onDateChangeCallback('reportingStartDate')}
              value={newConfig.reportingStartDate}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <ThemeProvider theme={endDateTheme}>
              <DatePicker
                id='reportingEndDate'
                label={strings.END_DATE_REQUIRED}
                aria-label={strings.END_DATE_REQUIRED}
                onDateChange={onDateChangeCallback('reportingEndDate')}
                value={newConfig.reportingEndDate}
                minDate={minEndDate}
                errorText={endDateBeforeOrEqualToStart ? strings.END_DATE_ERROR : dateError}
              />
            </ThemeProvider>
          </Grid>
          <Grid size={12}>
            <TextField
              id='logframe'
              label={strings.LOG_FRAME_AND_ME_PLAN_URL}
              type='text'
              onChange={onChangeCallback('logframeUrl')}
              value={newConfig.logframeUrl}
            />
          </Grid>
        </Grid>
      )}
    </DialogBox>
  );
}
