import React from 'react';
import { Navigate, Route, Routes } from 'react-router';

import { APP_PATHS } from 'src/constants';
import { useFeatureEnabled } from 'src/features';
import { useOrganization, useUser } from 'src/providers';

import AcceleratorReportEditV2 from './AcceleratorReportEditV2';
import AcceleratorReportsView from './AcceleratorReportsView';

const AcceleratorReportsRouter = () => {
  const { isAllowed } = useUser();
  const { selectedOrganization } = useOrganization();
  const isAllowedReadReports = isAllowed('READ_REPORTS', { organization: selectedOrganization });
  const nonPartnerReportsEnabled = useFeatureEnabled('Non-Partner Reports');
  const role = selectedOrganization?.role;
  const showIndicators = nonPartnerReportsEnabled && (role === 'Owner' || role === 'Admin');

  if (!isAllowedReadReports) {
    return (
      <Routes>
        <Route path='*' element={<Navigate to={APP_PATHS.HOME} />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route
        path='/indicators'
        element={
          showIndicators ? (
            <AcceleratorReportsView showIndicators tab='indicators' />
          ) : (
            <Navigate replace to={APP_PATHS.REPORTS} />
          )
        }
      />
      <Route path={'/targets'} element={<AcceleratorReportsView showIndicators={showIndicators} tab='targets' />} />
      <Route path={'/:reportId/edit'} element={<AcceleratorReportEditV2 />} />
      <Route path={'/:reportId'} element={<AcceleratorReportsView showIndicators={showIndicators} tab='reports' />} />
      <Route path='/*' element={<AcceleratorReportsView showIndicators={showIndicators} tab='reports' />} />
    </Routes>
  );
};

export default AcceleratorReportsRouter;
