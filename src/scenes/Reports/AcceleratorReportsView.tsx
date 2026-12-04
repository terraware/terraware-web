import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useParams } from 'react-router';

import { Box, useTheme } from '@mui/material';
import { skipToken } from '@reduxjs/toolkit/query';
import { Button } from '@terraware/web-components';
import Tabs from '@terraware/web-components/components/Tabs';

import AcceleratorReportPrint from 'src/components/AcceleratorReports/AcceleratorReportPrint';
import AcceleratorReportTargetsTable from 'src/components/AcceleratorReports/AcceleratorReportTargetsTable';
import ReportExportMenu from 'src/components/AcceleratorReports/ReportExportMenu';
import useExportReportCsv from 'src/components/AcceleratorReports/useExportReportCsv';
import Page from 'src/components/Page';
import ProjectsDropdown from 'src/components/ProjectsDropdown';
import { APP_PATHS } from 'src/constants';
import useAcceleratorReportActions from 'src/hooks/useAcceleratorReportActions';
import useNavigateTo from 'src/hooks/useNavigateTo';
import useScrollRestoration from 'src/hooks/useScrollRestoration';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useLocalization } from 'src/providers';
import {
  useGetOneAcceleratorReportQuery,
  useMarkCompleteMutation,
  useMarkIncompleteMutation,
} from 'src/queries/generated/acceleratorReports';
import ReportsSettings from 'src/scenes/AcceleratorRouter/AcceleratorProjects/Reports/ReportsSettings';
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
  const theme = useTheme();
  const navigate = useSyncNavigate();
  const snackbar = useSnackbar();
  const pathParams = useParams<{ reportId?: string }>();
  const { goToAcceleratorReportEdit } = useNavigateTo();
  const { exportAcceleratorReport } = useExportReportCsv();

  const [printing, setPrinting] = useState(false);

  const startPrinting = useCallback(() => setPrinting(true), []);
  const stopPrinting = useCallback(() => setPrinting(false), []);

  const activeTab = tab ?? 'reports';
  const selectedReportId = Number(pathParams.reportId) || undefined;
  const { currentData, isError, isFetching } = useGetOneAcceleratorReportQuery(
    selectedReportId === undefined ? skipToken : { reportId: selectedReportId, includeIndicators: true }
  );
  const requestedReport = currentData?.report;
  const linkedProject = projects.find((project) => project.id === requestedReport?.projectId);
  const selectedProject = linkedProject ?? projects.find((project) => project.id === projectId) ?? projects[0];
  const report = linkedProject ? requestedReport : undefined;
  const isPartner = isReportingPartner(selectedProject?.phase);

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
            nonPartner={!isPartner}
            projectId={selectedReportId === undefined || linkedProject || isError ? selectedProject?.id : undefined}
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
  }, [
    activeTab,
    isError,
    isPartner,
    linkedProject,
    report,
    selectedProject,
    selectedReportId,
    showIndicators,
    strings,
  ]);

  const onChangeTab = useCallback(
    (newTab: string) => navigate(newTab === 'reports' ? APP_PATHS.REPORTS : `${APP_PATHS.REPORTS}/${newTab}`),
    [navigate]
  );

  const { isLoading } = useAcceleratorReportActions(selectedReportId);

  const { remember } = useScrollRestoration(selectedReportId, report !== undefined);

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
      activeTab === 'reports' && report && selectedReportId !== undefined ? (
        <Box display='flex' gap={theme.spacing(1)} justifyContent='flex-end'>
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
            onExport={() =>
              void exportAcceleratorReport({
                projectName: selectedProject?.name,
                nonPartner: !isPartner,
                reportId: selectedReportId,
              })
            }
            onPrint={startPrinting}
          />
        </Box>
      ) : undefined,
    [
      activeTab,
      canEdit,
      canMarkComplete,
      canMarkIncomplete,
      changeCompletion,
      completionPending,
      exportAcceleratorReport,
      goToEdit,
      isLoading,
      isPartner,
      report,
      selectedProject?.name,
      selectedReportId,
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
        projects.length > 1 ? (
          <ProjectsDropdown
            availableProjects={projects}
            record={{ projectId: selectedProject?.id }}
            setRecord={setProjectFilter}
          />
        ) : selectedProject ? (
          <span>{selectedProject.name}</span>
        ) : undefined
      }
      rightComponent={rightComponent}
      stickyHeader
      title={strings.REPORTS}
    >
      {printing && selectedReportId !== undefined && (
        <AcceleratorReportPrint
          nonPartner={!isPartner}
          onClose={stopPrinting}
          projectName={selectedProject?.name}
          reportId={selectedReportId}
        />
      )}

      <Box display='flex' flexDirection='column' flexGrow={1} width={'100%'}>
        <Tabs activeTab={activeTab} onChangeTab={onChangeTab} tabs={tabs} />
      </Box>
    </Page>
  );
};

export default AcceleratorReportsView;
