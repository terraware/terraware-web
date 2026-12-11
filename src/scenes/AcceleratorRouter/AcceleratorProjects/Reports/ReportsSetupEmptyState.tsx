import React from 'react';

import Card from 'src/components/common/Card';
import EmptyStateContent from 'src/components/emptyStatePages/EmptyStateContent';
import useBoolean from 'src/hooks/useBoolean';
import { useLocalization } from 'src/providers';

import EditSettings from './EditSettings';
import { useReportEventContext } from './reportAnalytics';

type ReportsSetupEmptyStateProps = {
  canEditSettings: boolean;
  dateOnly: boolean;
  isParticipant?: boolean;
  projectId: number;
};

const ReportsSetupEmptyState = ({
  canEditSettings,
  dateOnly,
  isParticipant = false,
  projectId,
}: ReportsSetupEmptyStateProps) => {
  const { strings } = useLocalization();
  const [settingsOpen, , openSettings, closeSettings] = useBoolean(false);
  const analytics = useReportEventContext(projectId, isParticipant);

  return (
    <Card>
      <EmptyStateContent
        title={strings.THIS_PROJECT_HAS_NO_REPORTS}
        subtitle={canEditSettings ? strings.REPORTS_PRE_SETUP_SUBTITLE_2 : []}
        buttonText={strings.REPORTS_SETUP_CTA}
        onClickButton={canEditSettings ? openSettings : undefined}
      />
      {canEditSettings && settingsOpen && (
        <EditSettings
          analytics={analytics}
          dateOnly={dateOnly}
          onClose={closeSettings}
          partnerStatus={isParticipant ? (dateOnly ? 'non_partner' : 'partner') : undefined}
          projectId={projectId}
        />
      )}
    </Card>
  );
};

export default ReportsSetupEmptyState;
