import React, { type JSX, useCallback, useState } from 'react';

import { Grid, Theme, ThemeProvider, createTheme } from '@mui/material';
import { Button, DialogBox } from '@terraware/web-components';
import { DateTime } from 'luxon';

import DatePicker from 'src/components/common/DatePicker';
import TextField from 'src/components/common/Textfield/Textfield';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { useTrackModalAbandonment } from 'src/hooks/useTrackModalAbandonment';
import { MIXPANEL_EVENTS, ReportEventContext } from 'src/mixpanelEvents';
import { useLocalization } from 'src/providers';
import {
  ExistingAcceleratorReportConfigPayload,
  useCreateAcceleratorReportConfigMutation,
  useListAcceleratorReportsQuery,
  useUpdateProjectAcceleratorReportConfigMutation,
} from 'src/queries/generated/acceleratorReports';
import { NewAcceleratorReportConfig } from 'src/types/AcceleratorReport';
import useForm from 'src/utils/useForm';
import useSnackbar from 'src/utils/useSnackbar';

import { getChangedFields } from './reportAnalytics';

const endDateTheme = (theme: Theme) =>
  createTheme(theme, {
    components: { MuiFormHelperText: { defaultProps: { component: 'div' } } },
  });

type EditSettingsProps = {
  analytics?: ReportEventContext;
  config?: ExistingAcceleratorReportConfigPayload;
  dateOnly?: boolean;
  onClose: () => void;
  projectId: number;
};

export default function EditSettings({
  analytics,
  config,
  dateOnly,
  onClose,
  projectId,
}: EditSettingsProps): JSX.Element {
  const { strings } = useLocalization();
  const snackbar = useSnackbar();
  const [createReportConfig, createResult] = useCreateAcceleratorReportConfigMutation();
  const [updateReportConfig, updateResult] = useUpdateProjectAcceleratorReportConfigMutation();
  const { currentData: reportsData } = useListAcceleratorReportsQuery(
    { projectId, includeFuture: true },
    { skip: !config }
  );
  const isSaving = createResult.isLoading || updateResult.isLoading;
  const markSubmitted = useTrackModalAbandonment('report_settings_edit', true);
  const trackEvent = useTrackEvent();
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
      markSubmitted();
      const changedFields = getChangedFields(
        config && {
          start_date: config.reportingStartDate,
          end_date: config.reportingEndDate,
          ...(dateOnly ? {} : { logframe_url: config.logframeUrl }),
        },
        {
          start_date: newConfig.reportingStartDate,
          end_date: newConfig.reportingEndDate,
          ...(dateOnly ? {} : { logframe_url: newConfig.logframeUrl }),
        }
      );
      if (analytics && changedFields.length) {
        trackEvent(MIXPANEL_EVENTS.REPORT_SETTINGS_UPDATED, { ...analytics, changed_fields: changedFields });
      }
      onClose();
    }
  }, [
    analytics,
    config,
    createReportConfig,
    dateOnly,
    markSubmitted,
    newConfig,
    onClose,
    projectId,
    snackbar,
    trackEvent,
    updateReportConfig,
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
  const startDate = reportingStartDate ? DateTime.fromISO(reportingStartDate, { zone: 'utc' }) : undefined;
  const lastSubmittedEndDate = reportsData?.reports.reduce(
    (latest, report) =>
      (report.status === 'Submitted' || report.status === 'Approved' || report.status === 'Needs Update') &&
      report.endDate > latest
        ? report.endDate
        : latest,
    ''
  );
  const minEndDate = startDate?.plus({ days: 1 }).toISODate() ?? undefined;
  const pickerMinEndDate =
    lastSubmittedEndDate && (!minEndDate || lastSubmittedEndDate > minEndDate) ? lastSubmittedEndDate : minEndDate;
  const maxEndDate = startDate?.plus({ years: 100 }).toISODate();
  const endDateBeforeOrEqualToStart =
    !!reportingStartDate && !!reportingEndDate && reportingEndDate <= reportingStartDate;
  const endDateTooLate = !!maxEndDate && !!reportingEndDate && reportingEndDate > maxEndDate;
  const endDateError =
    lastSubmittedEndDate && reportingEndDate && reportingEndDate < lastSubmittedEndDate
      ? strings.formatString(strings.END_DATE_CANT_BE_BEFORE_SUBMITTED, lastSubmittedEndDate).toString()
      : endDateBeforeOrEqualToStart
        ? strings.END_DATE_ERROR
        : endDateTooLate
          ? strings.REPORTING_END_DATE_TOO_LATE
          : undefined;

  return (
    <DialogBox
      onClose={isSaving ? undefined : confirmDateChange ? () => setConfirmDateChange(false) : onClose}
      open={true}
      size='medium'
      title={confirmDateChange ? strings.CHANGE_REPORT_DATES : strings.EDIT_SETTINGS}
      message={
        confirmDateChange
          ? dateOnly
            ? strings.CHANGE_NON_PARTNER_REPORT_DATES_WARNING
            : strings.CHANGE_REPORT_DATES_WARNING
          : undefined
      }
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
          disabled={isSaving || !reportingStartDate || !reportingEndDate || !!endDateError}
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
                minDate={pickerMinEndDate}
                maxDate={maxEndDate}
                errorText={endDateError ?? dateError}
              />
            </ThemeProvider>
          </Grid>
          {!dateOnly && (
            <Grid size={12}>
              <TextField
                id='logframe'
                label={strings.LOG_FRAME_AND_ME_PLAN_URL}
                type='text'
                onChange={onChangeCallback('logframeUrl')}
                value={newConfig.logframeUrl}
              />
            </Grid>
          )}
        </Grid>
      )}
    </DialogBox>
  );
}
