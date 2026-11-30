import React, { useCallback, useMemo, useState } from 'react';
import { useParams } from 'react-router';

import { Box, useTheme } from '@mui/material';
import { Button } from '@terraware/web-components';
import Tabs from '@terraware/web-components/components/Tabs';

import AcceleratorReportPrint from 'src/components/AcceleratorReports/AcceleratorReportPrint';
import AcceleratorReportTargetsTable from 'src/components/AcceleratorReports/AcceleratorReportTargetsTable';
import ReportExportMenu from 'src/components/AcceleratorReports/ReportExportMenu';
import useExportReportCsv from 'src/components/AcceleratorReports/useExportReportCsv';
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

  const [projectFilter, setProjectFilter] = useState<{ projectId?: number | string }>({});
  const [printing, setPrinting] = useState(false);

  const startPrinting = useCallback(() => setPrinting(true), []);
  const stopPrinting = useCallback(() => setPrinting(false), []);

  const activeTab = tab ?? 'reports';

  const tabs = useMemo(() => {
    return [
      {
        id: 'reports',
        label: strings.REPORTS,
        children: <AcceleratorReportTabV2 active={activeTab === 'reports'} />,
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
  }, [activeTab, indicatorProjectId, showIndicators, strings]);

  const onChangeTab = useCallback(
    (newTab: string) => navigate(newTab === 'reports' ? APP_PATHS.REPORTS : `${APP_PATHS.REPORTS}/${newTab}`),
    [navigate]
  );

  const selectedReportId = Number(pathParams.reportId) || undefined;

  const { report } = useOneAcceleratorReport(selectedReportId);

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
      activeTab === 'reports' && selectedReportId !== undefined ? (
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
            onExport={() =>
              void exportAcceleratorReport({
                projectName: currentAcceleratorProject?.name,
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
      currentAcceleratorProject?.name,
      exportAcceleratorReport,
      goToEdit,
      isLoading,
      selectedReportId,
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
      {printing && selectedReportId !== undefined && (
        <AcceleratorReportPrint
          onClose={stopPrinting}
          projectName={currentAcceleratorProject?.name}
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
