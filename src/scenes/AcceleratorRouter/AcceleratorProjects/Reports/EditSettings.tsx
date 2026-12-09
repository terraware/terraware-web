import React, { type JSX, useCallback, useState } from 'react';

import {
  FormControlLabel,
  Grid,
  Radio,
  RadioGroup,
  Theme,
  ThemeProvider,
  Typography,
  createTheme,
} from '@mui/material';
import { Button, DialogBox } from '@terraware/web-components';
import { DateTime } from 'luxon';

import DatePicker from 'src/components/common/DatePicker';
import TextField from 'src/components/common/Textfield/Textfield';
import { useFeatureEnabled } from 'src/features';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { useTrackModalAbandonment } from 'src/hooks/useTrackModalAbandonment';
import {
  MIXPANEL_EVENTS,
  ReportEventContext,
  ReportExportEventContext,
  TargetPlanningMethodAnalytics,
} from 'src/mixpanelEvents';
import { useLocalization } from 'src/providers';
import {
  ExistingAcceleratorReportConfigPayload,
  ReportTargetPlanningMethod,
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
  partnerStatus?: ReportExportEventContext['partner_status'];
  projectId: number;
};

const analyticsPlanningMethod: Record<ReportTargetPlanningMethod, TargetPlanningMethodAnalytics> = {
  'End Date': 'plan_to_end_date',
  'Year by Year': 'plan_year_by_year',
};

export default function EditSettings({
  analytics,
  config,
  dateOnly,
  onClose,
  partnerStatus,
  projectId,
}: EditSettingsProps): JSX.Element {
  const { strings } = useLocalization();
  const targetPlanningEnabled = useFeatureEnabled('Year-by-Year Report Target Settings');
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
  const [invalidEndDate, setInvalidEndDate] = useState(false);
  const [newConfig, , onChange, onChangeCallback] = useForm<NewAcceleratorReportConfig>({
    reportingStartDate: config?.reportingStartDate ?? '',
    reportingEndDate: config?.reportingEndDate ?? '',
    logframeUrl: config?.logframeUrl,
    targetPlanningMethod: config?.targetPlanningMethod ?? 'End Date',
  });
  const { reportingStartDate, reportingEndDate, targetPlanningMethod, logframeUrl } = newConfig;
  const endDateRequired = !targetPlanningEnabled || targetPlanningMethod !== 'Year by Year';
  const endDateLabel = endDateRequired ? strings.END_DATE_REQUIRED : strings.END_DATE;

  const saveReportConfig = useCallback(async () => {
    const payload = {
      logframeUrl,
      reportingStartDate,
      reportingEndDate: targetPlanningEnabled ? reportingEndDate || null : reportingEndDate,
      ...(targetPlanningEnabled ? { targetPlanningMethod } : {}),
    };
    const result = config
      ? await updateReportConfig({
          projectId,
          updateProjectAcceleratorReportConfigRequestPayload: { config: payload },
        })
      : await createReportConfig({
          projectId,
          createAcceleratorReportConfigRequestPayload: { config: payload },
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
          ...(targetPlanningEnabled ? { target_planning_method: config.targetPlanningMethod ?? 'End Date' } : {}),
        },
        {
          start_date: reportingStartDate,
          end_date: reportingEndDate,
          ...(dateOnly ? {} : { logframe_url: logframeUrl }),
          ...(targetPlanningEnabled ? { target_planning_method: targetPlanningMethod } : {}),
        }
      );
      if (analytics && changedFields.length) {
        trackEvent(MIXPANEL_EVENTS.REPORT_SETTINGS_UPDATED, { ...analytics, changed_fields: changedFields });
      }
      const previousMethod = config ? (config.targetPlanningMethod ?? 'End Date') : undefined;
      const savedMethod = payload.targetPlanningMethod ?? 'End Date';
      if (analytics && previousMethod !== savedMethod) {
        trackEvent(MIXPANEL_EVENTS.TARGET_PLANNING_METHOD_CHANGED, {
          ...analytics,
          new_method: analyticsPlanningMethod[savedMethod],
          previous_method: previousMethod ? analyticsPlanningMethod[previousMethod] : 'none',
          has_end_date: Boolean(payload.reportingEndDate),
          partner_status: partnerStatus,
        });
      }
      onClose();
    }
  }, [
    analytics,
    config,
    createReportConfig,
    dateOnly,
    logframeUrl,
    markSubmitted,
    onClose,
    partnerStatus,
    projectId,
    reportingEndDate,
    reportingStartDate,
    snackbar,
    targetPlanningEnabled,
    targetPlanningMethod,
    trackEvent,
    updateReportConfig,
  ]);

  const onSave = useCallback(() => {
    if (
      config &&
      (config.reportingStartDate !== reportingStartDate ||
        (targetPlanningEnabled
          ? (config.reportingEndDate || '') !== (reportingEndDate || '')
          : config.reportingEndDate !== reportingEndDate))
    ) {
      setConfirmDateChange(true);
    } else {
      void saveReportConfig();
    }
  }, [config, reportingStartDate, reportingEndDate, targetPlanningEnabled, saveReportConfig]);

  const onDateChangeCallback = useCallback(
    (id: string) => (value?: DateTime) => {
      onChange(id, value?.toFormat('yyyy-MM-dd'));
      setDateError(undefined);
    },
    [onChange]
  );

  const onEndDatePaste = useCallback(
    (event: React.ClipboardEvent) => {
      const text = event.clipboardData.getData('text');
      const input = event.target;
      const isSectionPaste =
        input instanceof HTMLInputElement &&
        (input.selectionStart !== 0 || input.selectionEnd !== input.value.length) &&
        /^\d+$/.test(text);
      if (text && !isSectionPaste && !DateTime.fromFormat(text.trim(), 'yyyy-MM-dd').isValid) {
        event.preventDefault();
        event.stopPropagation();
        snackbar.toastError(strings.INVALID_DATE);
      }
    },
    [snackbar, strings]
  );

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
    targetPlanningEnabled && invalidEndDate
      ? strings.INVALID_DATE
      : lastSubmittedEndDate && reportingEndDate && reportingEndDate < lastSubmittedEndDate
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
          disabled={isSaving || !reportingStartDate || (endDateRequired && !reportingEndDate) || !!endDateError}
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
          <Grid size={{ xs: 12, sm: 6 }} onPasteCapture={targetPlanningEnabled ? onEndDatePaste : undefined}>
            <ThemeProvider theme={endDateTheme}>
              <DatePicker
                id='reportingEndDate'
                label={endDateLabel}
                aria-label={endDateLabel}
                onDateChange={onDateChangeCallback('reportingEndDate')}
                onError={targetPlanningEnabled ? (reason) => setInvalidEndDate(reason === 'invalidDate') : undefined}
                value={newConfig.reportingEndDate}
                minDate={pickerMinEndDate}
                maxDate={maxEndDate}
                errorText={endDateError ?? dateError}
              />
            </ThemeProvider>
          </Grid>
          {targetPlanningEnabled && (
            <Grid size={12} textAlign='left'>
              <Typography color='TwClrTxtSecondary' fontSize='14px' id='targetPlanningMethodLabel'>
                {`${strings.TARGET_PLANNING_METHOD} *`}
              </Typography>
              <RadioGroup
                aria-labelledby='targetPlanningMethodLabel'
                aria-required
                name='targetPlanningMethod'
                onChange={(_event, value) => onChange('targetPlanningMethod', value)}
                sx={{ gap: 1, marginTop: 1 }}
                value={targetPlanningMethod}
              >
                {[
                  {
                    id: 'planToEndDate',
                    value: 'End Date',
                    label: strings.PLAN_TO_AN_END_DATE,
                    description: strings.PLAN_TO_AN_END_DATE_DESCRIPTION,
                  },
                  {
                    id: 'planYearByYear',
                    value: 'Year by Year',
                    label: strings.PLAN_YEAR_BY_YEAR,
                    description: strings.PLAN_YEAR_BY_YEAR_DESCRIPTION,
                  },
                ].map(({ id, value, label, description }) => (
                  <FormControlLabel
                    control={
                      <Radio
                        size='small'
                        slotProps={{
                          input: { 'aria-labelledby': `${id}Label`, 'aria-describedby': `${id}Description` },
                        }}
                        sx={{
                          padding: 0,
                          marginTop: '2px',
                          marginRight: 1,
                          '&.Mui-checked': { color: 'TwClrIcnBrand' },
                        }}
                      />
                    }
                    disableTypography
                    key={value}
                    label={
                      <span>
                        <Typography component='span' display='block' fontWeight={600} id={`${id}Label`}>
                          {label}
                        </Typography>
                        <Typography
                          color='TwClrTxtSecondary'
                          component='span'
                          display='block'
                          fontSize='14px'
                          id={`${id}Description`}
                        >
                          {description}
                        </Typography>
                      </span>
                    }
                    sx={{ alignItems: 'flex-start', margin: 0 }}
                    value={value}
                  />
                ))}
              </RadioGroup>
            </Grid>
          )}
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
