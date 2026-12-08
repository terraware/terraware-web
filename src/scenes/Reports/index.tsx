import React, { useState } from 'react';
import { Navigate, Route, Routes } from 'react-router';

import EmptyStatePage from 'src/components/emptyStatePages/EmptyStatePage';
import { APP_PATHS } from 'src/constants';
import { useOrganization, useUser } from 'src/providers';

import AcceleratorReportEditV2 from './AcceleratorReportEditV2';
import AcceleratorReportsView from './AcceleratorReportsView';
import { useReportingProjects } from './useReportingProjects';

const AcceleratorReportsRouter = () => {
  const { isAllowed } = useUser();
  const { selectedOrganization } = useOrganization();
  const isAllowedReadReports = isAllowed('READ_REPORTS', { organization: selectedOrganization });
  const { canReportAsNonPartner: showIndicators, projects } = useReportingProjects();
  const [projectId, setProjectId] = useState<number>();

  if (!isAllowedReadReports || (!showIndicators && projects?.length === 0)) {
    return (
      <Routes>
        <Route path='*' element={<Navigate to={APP_PATHS.HOME} />} />
      </Routes>
    );
  }

  if (!projects) {
    return null;
  }

  if (projects.length === 0) {
    return <EmptyStatePage pageName='Reports' />;
  }

  const viewProps = { showIndicators, projects, projectId, setProjectId };

  return (
    <Routes>
      <Route
        path='/indicators'
        element={
          showIndicators ? (
            <AcceleratorReportsView {...viewProps} tab='indicators' />
          ) : (
            <Navigate replace to={APP_PATHS.REPORTS} />
          )
        }
      />
      <Route path={'/targets'} element={<AcceleratorReportsView {...viewProps} tab='targets' />} />
      <Route path={'/:reportId/edit'} element={<AcceleratorReportEditV2 projects={projects} />} />
      <Route path={'/:reportId'} element={<AcceleratorReportsView {...viewProps} tab='reports' />} />
      <Route path='/*' element={<AcceleratorReportsView {...viewProps} tab='reports' />} />
    </Routes>
  );
};

export default AcceleratorReportsRouter;
