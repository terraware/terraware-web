import { useCallback } from 'react';

import { Grid, Typography, useTheme } from '@mui/material';
import { Button, Checkbox } from '@terraware/web-components';

import { useProjects } from 'src/hooks/useProjects';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useOrganization } from 'src/providers';
import strings from 'src/strings';
import { Project } from 'src/types/Project';
import { SeedFundReportsSettings } from 'src/types/SeedFundReport';

import { APP_PATHS } from '../../constants';

interface ReportSettingsEditFormFieldsProps {
  isEditing: boolean;
  onChange?: (key: string | number, value: boolean) => void;
  reportsSettings: SeedFundReportsSettings;
}

interface ReportsSettingsCheckboxConfig {
  index?: number;
  key: string;
  label: string;
  value: boolean | undefined;
}

const ReportSettingsEditFormFields = ({ isEditing, onChange, reportsSettings }: ReportSettingsEditFormFieldsProps) => {
  const theme = useTheme();
  const navigate = useSyncNavigate();
  const { selectedOrganization } = useOrganization();

  const { availableProjects: projects } = useProjects();

  const renderCheckbox = useCallback(
    ({ label, key, value, index }: ReportsSettingsCheckboxConfig) => {
      return (
        <Grid sx={{ marginTop: theme.spacing(1) }} key={index || 0} size={12}>
          <Checkbox
            label={label}
            onChange={(checked: boolean) => onChange && onChange(key, checked)}
            id={key}
            name={key}
            value={value}
            disabled={!isEditing}
            sx={{
              marginTop: 0,
              '& span[class*="-label"]': {
                fontWeight: 500,
              },
            }}
          />
        </Grid>
      );
    },
    [isEditing, onChange, theme]
  );

  const getProjectName = useCallback(
    (projectId: number) => (projects?.find((project: Project) => project.id === projectId) || {}).name || '',
    [projects]
  );

  return (
    <>
      <Grid sx={{ marginTop: theme.spacing(2) }} size={12}>
        <Grid
          container
          sx={{
            justifyContent: 'space-between',
          }}
        >
          <Grid size={7}>
            <Typography variant={'h5'} sx={{ fontWeight: 600 }}>
              {strings.SETTINGS}
            </Typography>
          </Grid>

          {!isEditing && (
            <Grid
              size={5}
              sx={{
                textAlign: 'right',
              }}
            >
              <Button
                icon={'iconEdit'}
                label={strings.EDIT}
                onClick={() => navigate(APP_PATHS.SEED_FUND_REPORTS_SETTINGS_EDIT)}
              />
            </Grid>
          )}
        </Grid>
      </Grid>

      <Grid sx={{ marginTop: theme.spacing(0), marginBottom: theme.spacing(2) }} size={12}>
        <Typography>{strings.REPORTS_SETTINGS_EDIT_SUBTITLE}</Typography>
      </Grid>

      {renderCheckbox({
        label: strings.formatString(
          strings.REPORTS_SETTINGS_GENERATE_FOR_ORG,
          selectedOrganization?.name || ''
        ) as string,
        key: 'organizationEnabled',
        value: reportsSettings?.organizationEnabled,
      })}

      <Grid sx={{ marginTop: theme.spacing(3) }} size={12}>
        <Typography
          sx={{
            color: theme.palette.TwClrTxtSecondary,
            fontSize: '14px',
            fontWeight: 400,
          }}
        >
          {strings.REPORTS_SETTINGS_GENERATE_FOR_PROJECT}
        </Typography>
      </Grid>

      {(reportsSettings?.projects || []).map((project, index) =>
        renderCheckbox({
          index,
          label: getProjectName(project.projectId),
          key: `${project.projectId}`,
          value: project.isEnabled,
        })
      )}
    </>
  );
};

export default ReportSettingsEditFormFields;
