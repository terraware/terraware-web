import { type JSX, useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router';

import { Box, useTheme } from '@mui/material';
import { Button } from '@terraware/web-components';

import Page from 'src/components/Page';
import ConcurrentEditorWarningDialog from 'src/components/SeedFundReports/ConcurrentEditorWarningDialog';
import ReportFormAnnual from 'src/components/SeedFundReports/ReportFormAnnual';
import useReportFiles from 'src/components/SeedFundReports/useReportFiles';
import { APP_PATHS } from 'src/constants';
import useSeedFundReport from 'src/hooks/useSeedFundReport';
import useSeedFundReportActions from 'src/hooks/useSeedFundReportActions';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import strings from 'src/strings';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import useSnackbar from 'src/utils/useSnackbar';

import ReportForm from './ReportForm';

export default function ReportView(): JSX.Element {
  const { reportId } = useParams<{ reportId: string }>();
  const theme = useTheme();
  const { isMobile } = useDeviceInfo();

  const navigate = useSyncNavigate();

  const snackbar = useSnackbar();

  const [showAnnual, setShowAnnual] = useState(false);
  const [confirmEditDialogOpen, setConfirmEditDialogOpen] = useState(false);

  const reportIdInt = reportId ? parseInt(reportId, 10) : -1;

  const { report, isError } = useSeedFundReport(reportIdInt);
  const { forceLockReport } = useSeedFundReportActions();

  const initialReportFiles = useReportFiles(report);

  const reportName = `Report (${report?.year}-Q${report?.quarter}) ` + (report?.projectName ?? '');

  const reportIdValid = useCallback(() => reportIdInt && reportIdInt !== -1, [reportIdInt]);

  useEffect(() => {
    if (isError) {
      snackbar.toastError(strings.GENERIC_ERROR, strings.REPORT_COULD_NOT_OPEN);
    }
  }, [isError, snackbar]);

  const confirmEdit = async () => {
    // lock the report
    if (reportIdValid()) {
      try {
        await forceLockReport(reportIdInt);

        // then navigate to editing
        if (reportId) {
          navigate({ pathname: APP_PATHS.SEED_FUND_REPORTS_EDIT.replace(':reportId', reportId) });
        }
      } catch {
        snackbar.toastError(strings.GENERIC_ERROR, strings.REPORT_COULD_NOT_EDIT);
      }
    }
  };

  const startEdit = () => {
    if (report?.lockedByUserId) {
      setConfirmEditDialogOpen(true);
    } else {
      void confirmEdit();
    }
  };

  const goToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  const switchPages = (page: 'quarterly' | 'annual') => {
    setShowAnnual(page === 'annual');
    goToTop();
  };

  return (
    <Page
      crumbs={[{ name: strings.REPORTS, to: APP_PATHS.SEED_FUND_REPORTS }]}
      title={reportName}
      contentStyle={{ display: 'contents' }}
      rightComponent={
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: isMobile ? 0 : theme.spacing(1),
            flexDirection: isMobile ? 'column' : 'row',
            marginTop: isMobile ? theme.spacing(1) : theme.spacing(0),
          }}
        >
          {report?.isAnnual &&
            (showAnnual ? (
              <Button
                label={strings.REPORT_VIEW_QUARTERLY}
                type='productive'
                priority='secondary'
                onClick={() => switchPages('quarterly')}
              />
            ) : (
              <Button
                label={strings.REPORT_VIEW_ANNUAL}
                type='productive'
                priority='secondary'
                onClick={() => switchPages('annual')}
              />
            ))}
          {report?.status !== 'Submitted' && <Button label={strings.REPORT_EDIT} icon='iconEdit' onClick={startEdit} />}
        </Box>
      }
    >
      <ConcurrentEditorWarningDialog
        open={confirmEditDialogOpen}
        lockedBy={report?.lockedByName ?? ''}
        onClose={() => setConfirmEditDialogOpen(false)}
        onConfirm={() => void confirmEdit()}
      />
      {report &&
        (showAnnual ? (
          <ReportFormAnnual editable={false} report={report} initialReportFiles={initialReportFiles ?? []} />
        ) : (
          <ReportForm
            editable={false}
            draftReport={report}
            reportSeedBanks={report.seedBanks}
            reportNurseries={report.nurseries}
            reportPlantingSites={report.plantingSites}
          />
        ))}
      <Box
        sx={{
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          justifyContent: 'flex-end',
          padding: theme.spacing(3),
        }}
      >
        {report?.isAnnual &&
          (showAnnual ? (
            <Button
              label={strings.REPORT_VIEW_QUARTERLY}
              type='productive'
              priority='secondary'
              onClick={() => switchPages('quarterly')}
            />
          ) : (
            <Button
              label={strings.REPORT_VIEW_ANNUAL}
              type='productive'
              priority='secondary'
              onClick={() => switchPages('annual')}
            />
          ))}
      </Box>
    </Page>
  );
}
