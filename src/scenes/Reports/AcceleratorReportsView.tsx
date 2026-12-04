import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router';

import { Box, useTheme } from '@mui/material';
import { skipToken } from '@reduxjs/toolkit/query';
import { Button } from '@terraware/web-components';
import Tabs from '@terraware/web-components/components/Tabs';

import AcceleratorReportPrint from 'src/components/AcceleratorReports/AcceleratorReportPrint';
import AcceleratorReportTargetsTable from 'src/components/AcceleratorReports/AcceleratorReportTargetsTable';
import { ReportExportContext } from 'src/components/AcceleratorReports/ReportExportCheckbox';
import ReportExportMenu from 'src/components/AcceleratorReports/ReportExportMenu';
import { ReportExportSelection } from 'src/components/AcceleratorReports/reportExportSelection';
import useExportReportCsv from 'src/components/AcceleratorReports/useExportReportCsv';
import {
  getReportPartnerStatus,
  useReportExportAnalytics,
} from 'src/components/AcceleratorReports/useReportExportAnalytics';
import { useReportExportSelection } from 'src/components/AcceleratorReports/useReportExportSelection';
import { getProgressIndicators } from 'src/components/AcceleratorReports/utils';
import Page from 'src/components/Page';
import PageHeaderProjectFilter from 'src/components/PageHeader/PageHeaderProjectFilter';
import { APP_PATHS } from 'src/constants';
import useAcceleratorReportActions from 'src/hooks/useAcceleratorReportActions';
import useNavigateTo from 'src/hooks/useNavigateTo';
import useOneAcceleratorReport from 'src/hooks/useOneAcceleratorReport';
import useScrollRestoration from 'src/hooks/useScrollRestoration';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useLocalization, useOrganization } from 'src/providers';
import { useParticipantData } from 'src/providers/Participant/ParticipantContext';
import { useGetProjectQuery } from 'src/queries/generated/projects';
import ReportsSettings from 'src/scenes/AcceleratorRouter/AcceleratorProjects/Reports/ReportsSettings';

import AcceleratorReportTabV2 from './AcceleratorReportTabV2';
import ReportSubmitButton from './ReportSubmitButton';

type AcceleratorReportsViewProps = {
  showIndicators: boolean;
  tab?: string;
};

const AcceleratorReportsView = ({ showIndicators, tab }: AcceleratorReportsViewProps) => {
  const { strings } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const theme = useTheme();
  const navigate = useSyncNavigate();
  const pathParams = useParams<{ reportId?: string }>();
  const { goToAcceleratorReportEdit } = useNavigateTo();
  const { currentAcceleratorProject, allAcceleratorProjects, setCurrentAcceleratorProject } = useParticipantData();
  const indicatorProjectId = allAcceleratorProjects.find(
    (project) => project.id === currentAcceleratorProject?.id && project.organizationId === selectedOrganization?.id
  )?.id;
  const { exportAcceleratorReport } = useExportReportCsv();

  const selectedReportId = Number(pathParams.reportId) || undefined;
  const { report } = useOneAcceleratorReport(selectedReportId);
  const participantProject = allAcceleratorProjects.find((project) => project.id === report?.projectId);
  const { currentData: reportProjectData } = useGetProjectQuery(
    participantProject ? skipToken : (report?.projectId ?? skipToken)
  );
  const reportProject = participantProject ?? reportProjectData?.project;
  const indicators = useMemo(() => getProgressIndicators(report), [report]);
  const { trackExport, trackSelectionStarted } = useReportExportAnalytics(
    'forestry_view',
    report,
    indicators.length,
    reportProject?.organizationId ?? selectedOrganization?.id,
    getReportPartnerStatus(reportProject)
  );
  const { cancelSelection, clearAll, exportContext, selectAll, selection } = useReportExportSelection(
    report,
    indicators,
    selectedReportId
  );

  const [projectFilter, setProjectFilter] = useState<{ projectId?: number | string }>({});
  const nextPrintRequestId = useRef(0);
  const [printing, setPrinting] = useState<{
    requestId: number;
    reportId: number;
    selection?: ReportExportSelection;
  }>();
  const beginSelection = useCallback(() => {
    trackSelectionStarted();
    selectAll();
  }, [selectAll, trackSelectionStarted]);

  const startPrinting = useCallback(() => {
    if (selectedReportId !== undefined) {
      setPrinting({ requestId: ++nextPrintRequestId.current, reportId: selectedReportId, selection });
      trackExport('pdf', selection);
      cancelSelection();
    }
  }, [cancelSelection, selectedReportId, selection, trackExport]);
  const stopPrinting = useCallback(
    () => setPrinting((request) => (request?.requestId === printing?.requestId ? undefined : request)),
    [printing?.requestId]
  );

  const exportCsv = useCallback(() => {
    if (selectedReportId !== undefined) {
      void exportAcceleratorReport({
        projectName: currentAcceleratorProject?.name,
        reportId: selectedReportId,
        selection,
      });
      trackExport('csv', selection);
      cancelSelection();
    }
  }, [
    cancelSelection,
    currentAcceleratorProject?.name,
    exportAcceleratorReport,
    selectedReportId,
    selection,
    trackExport,
  ]);

  const exportActions = useMemo(
    () =>
      selection && (
        <Box display='flex' flexWrap='wrap' gap={1} justifyContent='flex-end'>
          <Button label={strings.CANCEL} onClick={cancelSelection} priority='secondary' size='medium' />
          <Button
            disabled={!selection.sections.size}
            label={strings.EXPORT_CSV}
            onClick={exportCsv}
            priority='secondary'
            size='medium'
          />
          <Button
            disabled={!selection.sections.size}
            label={strings.PRINT_REPORT}
            onClick={startPrinting}
            size='medium'
          />
        </Box>
      ),
    [selection, cancelSelection, exportCsv, startPrinting, strings]
  );

  const activeTab = tab ?? 'reports';

  const tabs = useMemo(() => {
    return [
      {
        id: 'reports',
        label: strings.REPORTS,
        children: (
          <AcceleratorReportTabV2
            active={activeTab === 'reports'}
            exportActions={exportActions}
            onSelectAll={selectAll}
            onClearAll={clearAll}
          />
        ),
      },
      {
        id: 'targets',
        label: strings.TARGETS,
        children: <AcceleratorReportTargetsTable />,
      },
      ...(showIndicators
        ? [
            {
              id: 'indicators',
              label: strings.INDICATORS,
              children:
                indicatorProjectId !== undefined ? (
                  <ReportsSettings key={indicatorProjectId} participantProjectId={indicatorProjectId} />
                ) : null,
            },
          ]
        : []),
    ];
  }, [activeTab, clearAll, exportActions, indicatorProjectId, selectAll, showIndicators, strings]);

  const onChangeTab = useCallback(
    (newTab: string) => {
      cancelSelection();
      navigate(newTab === 'reports' ? APP_PATHS.REPORTS : `${APP_PATHS.REPORTS}/${newTab}`);
    },
    [cancelSelection, navigate]
  );

  const { isLoading } = useAcceleratorReportActions(selectedReportId);

  const { remember } = useScrollRestoration(selectedReportId, report !== undefined);

  const goToEdit = useCallback(() => {
    if (selectedReportId !== undefined) {
      remember();
      goToAcceleratorReportEdit(selectedReportId);
    }
  }, [goToAcceleratorReportEdit, remember, selectedReportId]);

  // a report can only be edited before it has been accepted
  const reportStatus = report?.status;
  const canEdit = reportStatus === 'Not Submitted' || reportStatus === 'Needs Update';

  const rightComponent = useMemo(
    () =>
      !selection && activeTab === 'reports' && selectedReportId !== undefined ? (
        <Box display='flex' gap={theme.spacing(1)} justifyContent='flex-end'>
          <Button
            disabled={!canEdit || isLoading}
            icon='iconEdit'
            label={strings.EDIT}
            onClick={goToEdit}
            priority='secondary'
            size='medium'
          />

          <ReportSubmitButton reportId={selectedReportId} />

          <ReportExportMenu
            onExport={exportCsv}
            onPrint={startPrinting}
            onSelectWhatToExport={report ? beginSelection : undefined}
          />
        </Box>
      ) : undefined,
    [
      activeTab,
      beginSelection,
      canEdit,
      exportCsv,
      goToEdit,
      isLoading,
      report,
      selectedReportId,
      selection,
      startPrinting,
      strings.EDIT,
      theme,
    ]
  );

  const PageHeaderLeftComponent = useMemo(
    () => (
      <PageHeaderProjectFilter
        currentAcceleratorProject={currentAcceleratorProject}
        projectFilter={projectFilter}
        projects={allAcceleratorProjects}
        setCurrentAcceleratorProject={setCurrentAcceleratorProject}
        setProjectFilter={setProjectFilter}
      />
    ),
    [allAcceleratorProjects, currentAcceleratorProject, projectFilter, setCurrentAcceleratorProject, setProjectFilter]
  );

  return (
    <Page
      hierarchicalCrumbs={false}
      leftComponent={PageHeaderLeftComponent}
      rightComponent={rightComponent}
      stickyHeader
      title={strings.REPORTS}
    >
      {printing && (
        <AcceleratorReportPrint
          key={printing.requestId}
          onClose={stopPrinting}
          projectName={currentAcceleratorProject?.name}
          reportId={printing.reportId}
          selection={printing.selection}
        />
      )}

      <Box display='flex' flexDirection='column' flexGrow={1} width={'100%'}>
        <ReportExportContext.Provider value={exportContext}>
          <Tabs activeTab={activeTab} onChangeTab={onChangeTab} tabs={tabs} />
        </ReportExportContext.Provider>
      </Box>
    </Page>
  );
};

export default AcceleratorReportsView;
