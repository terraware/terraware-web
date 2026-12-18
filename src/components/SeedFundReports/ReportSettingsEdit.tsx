import React from 'react';

import Page from 'src/components/Page';
import useSeedFundReportSettings from 'src/hooks/useSeedFundReportSettings';
import { useOrganization } from 'src/providers';
import strings from 'src/strings';

import ReportSettingsEditForm from './ReportSettingsEditForm';

const ReportSettingsEdit = () => {
  const { selectedOrganization } = useOrganization();

  const { settings: reportsSettings } = useSeedFundReportSettings(selectedOrganization?.id);

  return (
    <Page title={strings.REPORTS} titleComponent='h4' contentStyle={{ display: 'contents' }}>
      {reportsSettings && <ReportSettingsEditForm reportsSettings={reportsSettings} isEditing />}
    </Page>
  );
};

export default ReportSettingsEdit;
