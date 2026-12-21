import { type JSX, useCallback, useMemo, useState } from 'react';
import { useParams } from 'react-router';

import { Box, Typography, useTheme } from '@mui/material';
import { Button } from '@terraware/web-components';

import AcceleratorReportStatusBadge from 'src/components/AcceleratorReports/AcceleratorReportStatusBadge';
import { REPORT_TITLE_STYLE } from 'src/components/AcceleratorReports/ReportDropdown';
import ReportEditFields from 'src/components/AcceleratorReports/ReportEditFields';
import {
  getReportName,
  reportReviewDiffers,
  toIndicatorEntriesPayload,
  toReportReviewPayload,
} from 'src/components/AcceleratorReports/utils';
import Page from 'src/components/Page';
import Card from 'src/components/common/Card';
import UnsavedChangesDialog from 'src/components/common/UnsavedChangesDialog';
import { APP_PATHS } from 'src/constants';
import { useFeatureEnabled } from 'src/features';
import useAcceleratorReportActions from 'src/hooks/useAcceleratorReportActions';
import useOneAcceleratorReport from 'src/hooks/useOneAcceleratorReport';
import { SCROLL_ANCHOR } from 'src/hooks/useScrollRestoration';
import useScrollRestoration from 'src/hooks/useScrollRestoration';
import useUnsavedChangesWarning from 'src/hooks/useUnsavedChangesWarning';
import { useLocalization } from 'src/providers';
import { AcceleratorReportPayload } from 'src/queries/generated/acceleratorReports';
import useSnackbar from 'src/utils/useSnackbar';

import { useAcceleratorProjectData } from '../AcceleratorProjectContext';
import ReportInternalComment from './ReportInternalComment';
import useExitReportsEdit from './useExitReportsEdit';

const ReportEditV2 = (): JSX.Element => {
  const theme = useTheme();
  const { strings } = useLocalization();
  const { crumbs, acceleratorProject, project } = useAcceleratorProjectData();
  const pathParams = useParams<{ projectId: string; reportId: string }>();

  const projectId = Number(pathParams.projectId);
  const reportId = Number(pathParams.reportId);

  const { isFetching, report } = useOneAcceleratorReport(reportId);

  const snackbar = useSnackbar();
  const { isLoading: saving, reviewIndicators, reviewReport } = useAcceleratorReportActions(reportId);

  const { remember } = useScrollRestoration(reportId, report !== undefined);
  const exitReportsEdit = useExitReportsEdit(projectId);

  const [edits, setEdits] = useState<Partial<AcceleratorReportPayload>>({});
  const [validate, setValidate] = useState(false);
  const [internalCommentEdited, setInternalCommentEdited] = useState(false);

  const record = useMemo(() => (report ? { ...report, ...edits } : undefined), [edits, report]);

  const warnOnUnsavedChanges = useFeatureEnabled('Reporting Usability Improvements');
  const { allowNavigation, blocker } = useUnsavedChangesWarning(
    warnOnUnsavedChanges && (internalCommentEdited || reportReviewDiffers(report, record))
  );

  const goToReport = useCallback(() => {
    if (!internalCommentEdited) {
      allowNavigation();
    }
    remember();
    exitReportsEdit('reports', reportId);
  }, [allowNavigation, exitReportsEdit, internalCommentEdited, remember, reportId]);

  const onChangeCallback = useCallback(
    (id: string) => (value: unknown) => setEdits((previous) => ({ ...previous, [id]: value })),
    []
  );

  const onSave = useCallback(async () => {
    if (!record) {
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

    try {
      await Promise.all([
        reviewReport({ review: toReportReviewPayload(record) })?.unwrap(),
        reviewIndicators(toIndicatorEntriesPayload(record))?.unwrap(),
      ]);

      snackbar.toastSuccess(strings.CHANGES_SAVED);
      goToReport();
    } catch {
      snackbar.toastError();
    }
  }, [goToReport, record, reviewIndicators, reviewReport, snackbar, strings.CHANGES_SAVED]);

  const pageCrumbs = useMemo(
    () => [
      ...crumbs,
      {
        name: acceleratorProject?.dealName || project?.name || '',
        to: APP_PATHS.ACCELERATOR_PROJECT_VIEW.replace(':projectId', `${projectId}`),
      },
      {
        name: strings.REPORTS,
        to: APP_PATHS.ACCELERATOR_PROJECT_REPORTS.replace(':projectId', `${projectId}`),
      },
    ],
    [acceleratorProject?.dealName, crumbs, project?.name, projectId, strings]
  );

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
          disabled={saving}
          id='cancelEditAcceleratorReport'
          label={strings.CANCEL}
          onClick={goToReport}
          priority='secondary'
          size='medium'
          type='passive'
        />

        <Button
          disabled={saving}
          id='saveEditAcceleratorReport'
          label={strings.SAVE}
          onClick={() => void onSave()}
          size='medium'
        />
      </Box>
    ),
    [goToReport, onSave, saving, strings, theme]
  );

  return (
    <Page
      crumbs={pageCrumbs}
      disabledCrumbs
      hierarchicalCrumbs={false}
      rightComponent={rightComponent}
      stickyHeader
      title={strings.REPORTS}
      titleStyle={{ paddingTop: '16px' }}
    >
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

            {report && <AcceleratorReportStatusBadge status={report.status} />}
          </Box>

          {report && (
            <ReportInternalComment
              busy={isFetching}
              hidden={blocker.state === 'blocked'}
              onEditedChange={setInternalCommentEdited}
              projectId={projectId}
              report={report}
            />
          )}

          {record && (
            <ReportEditFields onChangeCallback={onChangeCallback} record={record} isConsoleView validate={validate} />
          )}
        </Card>
      </Box>

      {blocker.state === 'blocked' && <UnsavedChangesDialog onLeave={blocker.proceed} onStay={blocker.reset} />}
    </Page>
  );
};

export default ReportEditV2;
