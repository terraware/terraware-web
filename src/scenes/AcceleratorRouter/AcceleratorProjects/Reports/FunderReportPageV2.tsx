import { type JSX, useMemo } from 'react';

import { Box, Typography, useTheme } from '@mui/material';
import { Message } from '@terraware/web-components';

import FunderReportContentV2 from 'src/components/AcceleratorReports/FunderReportContentV2';
import { REPORT_TITLE_STYLE } from 'src/components/AcceleratorReports/ReportDropdown';
import { ReportExportContext } from 'src/components/AcceleratorReports/ReportExportCheckbox';
import ReportExportMenu from 'src/components/AcceleratorReports/ReportExportMenu';
import {
  ReportExportActions,
  ReportExportBanner,
} from 'src/components/AcceleratorReports/ReportExportSelectionControls';
import ReportPrint from 'src/components/AcceleratorReports/ReportPrint';
import { ReportExportSelection } from 'src/components/AcceleratorReports/reportExportSelection';
import { useReportExport } from 'src/components/AcceleratorReports/useReportExport';
import { getReportPartnerStatus } from 'src/components/AcceleratorReports/useReportExportAnalytics';
import { ProgressIndicator, getReportName } from 'src/components/AcceleratorReports/utils';
import { Crumb } from 'src/components/BreadCrumbs';
import Page from 'src/components/Page';
import { APP_PATHS } from 'src/constants';
import { useLocalization } from 'src/providers';
import { AcceleratorReportPayload } from 'src/queries/generated/acceleratorReports';
import { PublishedReportPayload } from 'src/queries/generated/publishedReports';

import { useAcceleratorProjectData } from '../AcceleratorProjectContext';

type FunderReportPageV2Props = {
  /** shown on the top of the page */
  banner: string;
  indicators: ProgressIndicator[];
  /** shown under the report name, e.g. when the report was last published */
  note?: string;
  /** omitted where the page has nothing to export; printing is offered on every one of them */
  onExport?: (selection?: ReportExportSelection) => Promise<boolean>;
  projectId: number;
  report?: AcceleratorReportPayload | PublishedReportPayload;
  reportId: number;
  title: string;
};

const FunderReportPageV2 = ({
  banner,
  indicators,
  note,
  onExport,
  projectId,
  report,
  reportId,
  title,
}: FunderReportPageV2Props): JSX.Element => {
  const theme = useTheme();
  const { strings } = useLocalization();
  const { crumbs, acceleratorProject, project } = useAcceleratorProjectData();

  const reportProject = project?.id === report?.projectId ? project : undefined;
  const reportAcceleratorProject = acceleratorProject?.projectId === report?.projectId ? acceleratorProject : undefined;
  const exporting = useReportExport(
    'console',
    report,
    indicators,
    reportId,
    reportProject?.organizationId,
    onExport,
    getReportPartnerStatus(reportProject ?? reportAcceleratorProject)
  );
  const { printing, selection } = exporting;

  const reportName = report ? getReportName(report) : '';
  const projectName = acceleratorProject?.dealName || project?.name;

  const pageCrumbs = useMemo<Crumb[]>(
    () => [
      ...crumbs,
      {
        name: projectName || '',
        to: APP_PATHS.ACCELERATOR_PROJECT_VIEW.replace(':projectId', `${projectId}`),
      },
      {
        name: strings.REPORTS,
        to: APP_PATHS.ACCELERATOR_PROJECT_REPORTS.replace(':projectId', `${projectId}`),
      },
      // the report this view was opened from, so there is a way back to it
      ...(reportName
        ? [
            {
              name: reportName,
              to: APP_PATHS.ACCELERATOR_PROJECT_REPORTS_VIEW.replace(':projectId', `${projectId}`).replace(
                ':reportId',
                `${reportId}`
              ),
            },
          ]
        : []),
    ],
    [crumbs, projectId, projectName, reportId, reportName, strings]
  );

  return (
    <Page
      crumbs={pageCrumbs}
      hierarchicalCrumbs={false}
      rightComponent={
        selection ? (
          <ReportExportActions
            disabled={!selection.sections.size}
            onCancel={exporting.cancelSelection}
            onCsv={onExport ? exporting.exportCsv : undefined}
            onPrint={exporting.startPrinting}
          />
        ) : (
          <ReportExportMenu
            disabled={!report}
            onExport={onExport ? exporting.exportCsv : undefined}
            onPrint={exporting.startPrinting}
            onSelectWhatToExport={exporting.beginSelection}
          />
        )
      }
      title={title}
      titleStyle={{ paddingTop: '16px' }}
    >
      {printing && (
        <ReportPrint
          key={printing.id}
          funderReportView
          indicators={printing.indicators}
          onClose={exporting.stopPrinting}
          projectName={projectName}
          report={printing.report}
          selection={printing.selection}
        />
      )}

      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          flexGrow: 1,
          width: '100%',
        }}
      >
        <Box
          sx={{
            marginTop: theme.spacing(3),
            width: '100%',
          }}
        >
          <Message body={banner} priority='info' type='page' />
        </Box>

        {report && (
          <ReportExportContext.Provider value={exporting.exportContext}>
            <FunderReportContentV2
              header={
                <>
                  <Typography sx={REPORT_TITLE_STYLE}>{reportName}</Typography>

                  {note && (
                    <Typography
                      color={theme.palette.TwClrTxt}
                      sx={{
                        fontSize: '14px',
                        lineHeight: '20px',
                      }}
                    >
                      {note}
                    </Typography>
                  )}
                  {selection && (
                    <Box
                      sx={{
                        marginTop: 3,
                      }}
                    >
                      <ReportExportBanner onSelectAll={exporting.selectAll} onClearAll={exporting.clearAll} />
                    </Box>
                  )}
                </>
              }
              indicators={indicators}
              projectId={projectId}
              report={report}
            />
          </ReportExportContext.Provider>
        )}
      </Box>
    </Page>
  );
};

export default FunderReportPageV2;
