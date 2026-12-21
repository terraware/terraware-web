import { useCallback, useState } from 'react';

import { Grid } from '@mui/material';
import { useDeviceInfo } from '@terraware/web-components/utils';

import PageForm from 'src/components/common/PageForm';
import { APP_PATHS } from 'src/constants';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useOrganization } from 'src/providers';
import { useUpdateReportSettingsMutation } from 'src/queries/generated/seedFundReports';
import { SeedFundReportsSettings } from 'src/types/SeedFundReport';
import useSnackbar from 'src/utils/useSnackbar';

import Card from '../common/Card';
import ReportSettingsEditFormFields from './ReportSettingsEditFormFields';

interface ReportSettingsEditFormProps {
  reportsSettings: SeedFundReportsSettings;
  isEditing: boolean;
}

const ReportSettingsEditForm = ({ reportsSettings, isEditing }: ReportSettingsEditFormProps) => {
  const { isMobile } = useDeviceInfo();
  const { selectedOrganization } = useOrganization();
  const navigate = useSyncNavigate();
  const snackbar = useSnackbar();
  const [updateReportSettings] = useUpdateReportSettingsMutation();

  const [localReportsSettings, setLocalReportsSettings] = useState(reportsSettings);
  const [isBusy, setIsBusy] = useState<boolean>(false);

  const onSave = useCallback(async () => {
    if (selectedOrganization) {
      setIsBusy(true);
      try {
        await updateReportSettings({
          organizationId: selectedOrganization.id,
          ...localReportsSettings,
        });
        navigate(APP_PATHS.SEED_FUND_REPORTS_SETTINGS);
      } catch {
        snackbar.toastError();
      } finally {
        setIsBusy(false);
      }
    }
  }, [navigate, localReportsSettings, selectedOrganization, snackbar, updateReportSettings]);

  const onChange = useCallback(
    (key: string | number, value: boolean) => {
      if (key === 'organizationEnabled') {
        setLocalReportsSettings({
          ...localReportsSettings,
          organizationEnabled: value,
        });
        return;
      }

      // If the key is not for the org, then it is a project ID
      const currentProjectSetting = localReportsSettings?.projects.find((project) => project.projectId === Number(key));
      if (!currentProjectSetting) {
        return;
      }

      setLocalReportsSettings({
        ...localReportsSettings,
        projects: localReportsSettings?.projects.map((project) =>
          project.projectId !== Number(key)
            ? project
            : {
                ...currentProjectSetting,
                isEnabled: value,
              }
        ),
      });
    },
    [localReportsSettings]
  );

  return (
    <PageForm
      cancelID='cancelReportsSettings'
      saveID='saveReportsSettings'
      onCancel={() => navigate(APP_PATHS.SEED_FUND_REPORTS_SETTINGS)}
      onSave={() => void onSave()}
      busy={isBusy}
    >
      <Grid
        container
        sx={{
          justifyContent: 'center',
        }}
      >
        <Grid>
          <Card style={{ width: isMobile ? '100%' : '700px' }}>
            <ReportSettingsEditFormFields
              reportsSettings={localReportsSettings}
              onChange={onChange}
              isEditing={isEditing}
            />
          </Card>
        </Grid>
      </Grid>
    </PageForm>
  );
};

export default ReportSettingsEditForm;
