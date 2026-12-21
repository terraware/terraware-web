import { useCallback, useEffect, useMemo } from 'react';
import { Navigate, useParams } from 'react-router';

import { Box, useTheme } from '@mui/material';
import { skipToken } from '@reduxjs/toolkit/query';
import { Button } from '@terraware/web-components';
import Tabs from '@terraware/web-components/components/Tabs';

import AcceleratorReportTargetsTable from 'src/components/AcceleratorReports/AcceleratorReportTargetsTable';
import { ReportExportContext } from 'src/components/AcceleratorReports/ReportExportCheckbox';
import ReportExportMenu from 'src/components/AcceleratorReports/ReportExportMenu';
import { ReportExportActions } from 'src/components/AcceleratorReports/ReportExportSelectionControls';
import ReportPrint from 'src/components/AcceleratorReports/ReportPrint';
import { ReportExportSelection } from 'src/components/AcceleratorReports/reportExportSelection';
import useExportReportCsv from 'src/components/AcceleratorReports/useExportReportCsv';
import { useReportExport } from 'src/components/AcceleratorReports/useReportExport';
import { getProgressIndicators } from 'src/components/AcceleratorReports/utils';
import Page from 'src/components/Page';
import { PageHeaderProjectSelector } from 'src/components/PageHeader/PageHeaderProjectFilter';
import { APP_PATHS } from 'src/constants';
import useAcceleratorReportActions from 'src/hooks/useAcceleratorReportActions';
import useNavigateTo from 'src/hooks/useNavigateTo';
import useScrollRestoration from 'src/hooks/useScrollRestoration';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useLocalization, useOrganization, useUser } from 'src/providers';
import {
  api as acceleratorReportsApi,
  useGetOneAcceleratorReportQuery,
  useMarkCompleteMutation,
  useMarkIncompleteMutation,
} from 'src/queries/generated/acceleratorReports';
import ReportsSettings from 'src/scenes/AcceleratorRouter/AcceleratorProjects/Reports/ReportsSettings';
import ReportsSetupEmptyState from 'src/scenes/AcceleratorRouter/AcceleratorProjects/Reports/ReportsSetupEmptyState';
import useReportConfigStatus from 'src/scenes/AcceleratorRouter/AcceleratorProjects/Reports/useReportConfigStatus';
import { Project } from 'src/types/Project';
import useSnackbar from 'src/utils/useSnackbar';

import AcceleratorReportTabV2 from './AcceleratorReportTabV2';
import ReportSubmitButton from './ReportSubmitButton';
import { canEditReport, isReportingPartner } from './useReportingProjects';

type AcceleratorReportsViewProps = {
  showIndicators: boolean;
  projects: Project[];
  projectId?: number;
  setProjectId: (id: number) => void;
  tab?: string;
};

const AcceleratorReportsView = ({
  projectId,
  projects,
  setProjectId,
  showIndicators,
  tab,
}: AcceleratorReportsViewProps) => {
  const { strings } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const { isAllowed } = useUser();
  const theme = useTheme();
  const navigate = useSyncNavigate();
  const snackbar = useSnackbar();
  const pathParams = useParams<{ reportId?: string }>();
  const { goToAcceleratorReportEdit } = useNavigateTo();
  const { exportAcceleratorReport } = useExportReportCsv();

  const activeTab = tab ?? 'reports';
  const selectedReportId = Number(pathParams.reportId) || undefined;
  const { currentData, isError, isFetching } = useGetOneAcceleratorReportQuery(
    selectedReportId === undefined ? skipToken : { reportId: selectedReportId, includeIndicators: true }
  );
  const requestedReport = currentData?.report;
  const linkedProject = projects.find((project) => project.id === requestedReport?.projectId);
  const selectedProject = linkedProject ?? projects.find((project) => project.id === projectId) ?? projects[0];
  const { currentData: reportList } = acceleratorReportsApi.endpoints.listAcceleratorReports.useQueryState(
    selectedProject ? { projectId: selectedProject.id } : skipToken
  );
  const reportListedForProject = reportList?.reports.some(({ id }) => id === selectedReportId);
  const resolvingReport = selectedReportId !== undefined && !requestedReport && !reportListedForProject && !isError;
  const { loadingConfig, needsSetup } = useReportConfigStatus(resolvingReport ? undefined : selectedProject?.id);
  const showReportTabs = !resolvingReport && !loadingConfig && !needsSetup;
  const canEditSettings =
    isAllowed('UPDATE_REPORTS_SETTINGS') ||
    selectedOrganization?.role === 'Admin' ||
    selectedOrganization?.role === 'Owner';
  const report = linkedProject ? requestedReport : undefined;
  const isPartner = isReportingPartner(selectedProject?.phase);
  const indicators = useMemo(() => getProgressIndicators(report), [report]);
  const onCsv = useCallback(
    async (csvSelection?: ReportExportSelection) => {
      if (report) {
        return exportAcceleratorReport({
          nonPartner: !isPartner,
          projectName: linkedProject?.name,
          reportId: report.id,
          selection: csvSelection,
        });
      }
      return false;
    },
    [exportAcceleratorReport, isPartner, linkedProject?.name, report]
  );
  const {
    beginSelection,
    cancelSelection,
    clearAll,
    exportContext,
    exportCsv,
    printing,
    selectAll,
    selection,
    startPrinting,
    stopPrinting,
  } = useReportExport(
    'forestry_view',
    report,
    indicators,
    selectedReportId,
    linkedProject?.organizationId,
    onCsv,
    linkedProject ? (isPartner ? 'partner' : 'non_partner') : undefined,
    { includeStatus: true }
  );

  const exportActions = useMemo(
    () =>
      selection && (
        <ReportExportActions
          disabled={!selection.sections.size}
          onCancel={cancelSelection}
          onCsv={exportCsv}
          onPrint={startPrinting}
        />
      ),
    [cancelSelection, exportCsv, selection, startPrinting]
  );

  useEffect(() => {
    if (linkedProject) {
      setProjectId(linkedProject.id);
    }
  }, [linkedProject, setProjectId]);

  const setProjectFilter = useCallback(
    (update: (previous: { projectId?: number | string }) => { projectId?: number | string }) => {
      const nextId = Number(update({ projectId: selectedProject?.id }).projectId);
      if (nextId && nextId !== selectedProject?.id) {
        setProjectId(nextId);
        if (selectedReportId !== undefined) {
          navigate(APP_PATHS.REPORTS);
        }
      }
    },
    [navigate, selectedProject?.id, selectedReportId, setProjectId]
  );

  const tabs = useMemo(() => {
    return [
      {
        id: 'reports',
        label: strings.REPORTS,
        children: (
          <AcceleratorReportTabV2
            active={activeTab === 'reports'}
            exportActions={exportActions}
            nonPartner={!isPartner}
            onSelectAll={selectAll}
            onClearAll={clearAll}
            projectId={selectedProject?.id}
            report={report}
          />
        ),
      },
      {
        id: 'targets',
        label: strings.TARGETS,
        children: <AcceleratorReportTargetsTable reportingProjectId={selectedProject?.id} />,
      },
      ...(showIndicators
        ? [
            {
              id: 'indicators',
              label: strings.INDICATORS,
              children:
                selectedProject !== undefined ? (
                  <ReportsSettings
                    key={selectedProject.id}
                    participantProjectId={selectedProject.id}
                    dateOnly={!isPartner}
                  />
                ) : null,
            },
          ]
        : []),
    ];
  }, [activeTab, clearAll, exportActions, isPartner, report, selectAll, selectedProject, showIndicators, strings]);

  const onChangeTab = useCallback(
    (newTab: string) => {
      cancelSelection();
      navigate(newTab === 'reports' ? APP_PATHS.REPORTS : `${APP_PATHS.REPORTS}/${newTab}`);
    },
    [cancelSelection, navigate]
  );

  const { isLoading } = useAcceleratorReportActions(selectedReportId);

  const { remember } = useScrollRestoration(selectedReportId, showReportTabs && report !== undefined);

  const goToEdit = useCallback(() => {
    if (selectedReportId !== undefined) {
      remember();
      goToAcceleratorReportEdit(selectedReportId);
    }
  }, [goToAcceleratorReportEdit, remember, selectedReportId]);

  const reportStatus = report?.status;
  const canEdit = canEditReport(reportStatus, !isPartner);
  const canMarkComplete = !isPartner && (reportStatus === 'Not Submitted' || reportStatus === 'Needs Update');
  const canMarkIncomplete = !isPartner && reportStatus === 'Submitted';
  const [markComplete, { isLoading: isMarkingComplete }] = useMarkCompleteMutation();
  const [markIncomplete, { isLoading: isMarkingIncomplete }] = useMarkIncompleteMutation();
  const completionPending = isFetching || isMarkingComplete || isMarkingIncomplete;

  const changeCompletion = useCallback(() => {
    if (selectedReportId === undefined || completionPending || (!canMarkComplete && !canMarkIncomplete)) {
      return;
    }
    const mutate = canMarkComplete ? markComplete : markIncomplete;
    void mutate(selectedReportId)
      .unwrap()
      .catch(() => snackbar.toastError());
  }, [canMarkComplete, canMarkIncomplete, completionPending, markComplete, markIncomplete, selectedReportId, snackbar]);

  const rightComponent = useMemo(
    () =>
      !selection && activeTab === 'reports' && report && selectedReportId !== undefined ? (
        <Box
          sx={{
            display: 'flex',
            gap: theme.spacing(1),
            justifyContent: 'flex-end',
          }}
        >
          <Button
            disabled={!canEdit || isLoading}
            icon='iconEdit'
            label={strings.EDIT}
            onClick={goToEdit}
            priority='secondary'
            size='medium'
          />

          {isPartner && <ReportSubmitButton reportId={selectedReportId} />}
          {canMarkComplete && (
            <Button
              disabled={completionPending}
              label={strings.MARK_COMPLETE}
              onClick={changeCompletion}
              size='medium'
            />
          )}

          <ReportExportMenu
            onMarkIncomplete={canMarkIncomplete ? changeCompletion : undefined}
            markIncompleteDisabled={completionPending}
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
      canMarkComplete,
      canMarkIncomplete,
      changeCompletion,
      completionPending,
      exportCsv,
      goToEdit,
      isLoading,
      isPartner,
      report,
      selectedReportId,
      selection,
      startPrinting,
      strings.EDIT,
      strings.MARK_COMPLETE,
      theme,
    ]
  );

  if (requestedReport && !linkedProject) {
    return <Navigate replace to={APP_PATHS.REPORTS} />;
  }

  return (
    <Page
      hierarchicalCrumbs={false}
      leftComponent={
        <PageHeaderProjectSelector
          projectFilter={{ projectId: selectedProject?.id }}
          projects={projects}
          setProjectFilter={setProjectFilter}
          showSingleProjectDropdown
        />
      }
      rightComponent={showReportTabs ? rightComponent : undefined}
      stickyHeader
      title={strings.REPORTS}
      titleContainerStyle={{ minHeight: '56px' }}
    >
      {printing && (
        <ReportPrint
          key={printing.id}
          indicators={printing.indicators}
          nonPartner={!isReportingPartner(projects.find((project) => project.id === printing.report.projectId)?.phase)}
          onClose={stopPrinting}
          projectName={projects.find((project) => project.id === printing.report.projectId)?.name}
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
        {needsSetup && selectedProject && (
          <ReportsSetupEmptyState
            key={selectedProject.id}
            canEditSettings={canEditSettings}
            dateOnly={!isPartner}
            isParticipant
            projectId={selectedProject.id}
          />
        )}
        {showReportTabs && (
          <ReportExportContext.Provider value={exportContext}>
            <Tabs activeTab={activeTab} onChangeTab={onChangeTab} tabs={tabs} />
          </ReportExportContext.Provider>
        )}
      </Box>
    </Page>
  );
};

export default AcceleratorReportsView;
