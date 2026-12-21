import { type JSX, useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useParams } from 'react-router';

import { Box, Typography, useTheme } from '@mui/material';
import { Button } from '@terraware/web-components';

import AcceleratorReportStatusBadge from 'src/components/AcceleratorReports/AcceleratorReportStatusBadge';
import { REPORT_TITLE_STYLE } from 'src/components/AcceleratorReports/ReportDropdown';
import ReportEditFields from 'src/components/AcceleratorReports/ReportEditFields';
import {
  getReportName,
  reportValuesDiffer,
  toUpdateReportValuesPayload,
} from 'src/components/AcceleratorReports/utils';
import Page from 'src/components/Page';
import Card from 'src/components/common/Card';
import UnsavedChangesDialog from 'src/components/common/UnsavedChangesDialog';
import { APP_PATHS } from 'src/constants';
import { useFeatureEnabled } from 'src/features';
import useAcceleratorReportActions from 'src/hooks/useAcceleratorReportActions';
import useNavigateTo from 'src/hooks/useNavigateTo';
import useOneAcceleratorReport from 'src/hooks/useOneAcceleratorReport';
import { SCROLL_ANCHOR } from 'src/hooks/useScrollRestoration';
import useScrollRestoration from 'src/hooks/useScrollRestoration';
import useUnsavedChangesWarning from 'src/hooks/useUnsavedChangesWarning';
import { useLocalization } from 'src/providers';
import { AcceleratorReportPayload } from 'src/queries/generated/acceleratorReports';
import { Project } from 'src/types/Project';
import useSnackbar from 'src/utils/useSnackbar';

import { canEditReport, isReportingPartner } from './useReportingProjects';

const AcceleratorReportEditV2 = ({ projects }: { projects?: Project[] }): JSX.Element => {
  const theme = useTheme();
  const { strings } = useLocalization();
  const pathParams = useParams<{ reportId: string }>();
  const reportId = Number(pathParams.reportId);

  const { report: requestedReport } = useOneAcceleratorReport(reportId);
  const project = projects?.find(({ id }) => id === requestedReport?.projectId);
  const ineligible = requestedReport && projects && !project;
  const report = ineligible ? undefined : requestedReport;
  const nonPartner = !!project && !isReportingPartner(project.phase);
  const nonPartnerReportsEnabled = useFeatureEnabled('Non-Partner Reports');
  const editable = canEditReport(report?.status, nonPartner);

  const { goToAcceleratorReport } = useNavigateTo();
  const snackbar = useSnackbar();
  const { isLoading, updateReportValues, updateReportValuesResponse } = useAcceleratorReportActions(reportId);

  const { remember } = useScrollRestoration(reportId, report !== undefined);

  const [edits, setEdits] = useState<Partial<AcceleratorReportPayload>>({});
  const [validate, setValidate] = useState(false);

  const record = useMemo(() => (report ? { ...report, ...edits } : undefined), [edits, report]);

  const warnOnUnsavedChanges = useFeatureEnabled('Reporting Usability Improvements');
  const { allowNavigation, blocker } = useUnsavedChangesWarning(
    warnOnUnsavedChanges && reportValuesDiffer(report, record)
  );

  const goToReport = useCallback(() => {
    allowNavigation();
    remember();
    goToAcceleratorReport(reportId);
  }, [allowNavigation, goToAcceleratorReport, remember, reportId]);

  useEffect(() => {
    if (report && !editable) {
      goToReport();
    }
  }, [editable, goToReport, report]);

  const onChangeCallback = useCallback(
    (id: string) => (value: unknown) => setEdits((previous) => ({ ...previous, [id]: value })),
    []
  );

  const onSave = useCallback(() => {
    if (!editable || !record) {
      return;
    }

    setValidate(false);

    const missingPair = record.challenges.some(
      (challenge) =>
        (challenge.challenge && !challenge.mitigationPlan) || (challenge.mitigationPlan && !challenge.challenge)
    );

    if (missingPair) {
      setValidate(true);
      return;
    }

    void updateReportValues(toUpdateReportValuesPayload(record));
  }, [editable, record, updateReportValues]);

  useEffect(() => {
    if (updateReportValuesResponse.isError) {
      snackbar.toastError();
      updateReportValuesResponse.reset();
    } else if (updateReportValuesResponse.isSuccess) {
      snackbar.toastSuccess(strings.CHANGES_SAVED);
      goToReport();
      updateReportValuesResponse.reset();
    }
  }, [goToReport, snackbar, strings.CHANGES_SAVED, updateReportValuesResponse]);

  const rightComponent = useMemo(
    () => (
      <Box
        sx={{
          display: 'flex',
          gap: theme.spacing(1),
          justifyContent: 'flex-end',
        }}
      >
        <Button
          disabled={isLoading}
          id='cancelEditAcceleratorReport'
          label={strings.CANCEL}
          onClick={goToReport}
          priority='secondary'
          size='medium'
          type='passive'
        />

        <Button
          disabled={!editable || isLoading}
          id='saveEditAcceleratorReport'
          label={strings.SAVE}
          onClick={onSave}
          size='medium'
        />
      </Box>
    ),
    [editable, goToReport, isLoading, onSave, strings, theme]
  );

  return ineligible ? (
    <Navigate replace to={APP_PATHS.REPORTS} />
  ) : (
    <Page hierarchicalCrumbs={false} rightComponent={rightComponent} stickyHeader title={strings.REPORTS}>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          flexGrow: 1,
          width: '100%',
        }}
      >
        <Card style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, marginTop: theme.spacing(3) }}>
          <Box
            {...{ [SCROLL_ANCHOR]: 'reportTitle' }}
            sx={{
              alignItems: 'center',
              display: 'flex',
              justifyContent: 'space-between',
              marginBottom: theme.spacing(3),
            }}
          >
            <Typography sx={REPORT_TITLE_STYLE}>{report ? getReportName(report) : ''}</Typography>

            {report && <AcceleratorReportStatusBadge status={report.status} nonPartner={nonPartner} />}
          </Box>

          {editable && record && (
            <ReportEditFields
              allowAutoCalculatedOverrides={nonPartnerReportsEnabled && nonPartner}
              onChangeCallback={onChangeCallback}
              record={record}
              validate={validate}
            />
          )}
        </Card>
      </Box>

      {blocker.state === 'blocked' && <UnsavedChangesDialog onLeave={blocker.proceed} onStay={blocker.reset} />}
    </Page>
  );
};

export default AcceleratorReportEditV2;
