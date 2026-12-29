import { Box, Typography, useTheme } from '@mui/material';

import Page from 'src/components/Page';
import Card from 'src/components/common/Card';
import { useLocalization } from 'src/providers';
import { FunderProjectDetails } from 'src/types/FunderProject';

type MultiProjectViewProps = {
  projects: FunderProjectDetails[];
  selectProject: (projectId: number | undefined) => void;
};

const DEAL_NAME_COUNTRY_CODE_REGEX = /^[A-Z]{3}_/;

const MultiProjectView = ({ projects, selectProject }: MultiProjectViewProps) => {
  const { strings, activeLocale } = useLocalization();
  const theme = useTheme();

  return (
    <Page title={strings.ALL_PROJECTS} titleStyle={{ lineHeight: '40px' }} contentStyle={{ display: 'block' }}>
      <Box
        component='main'
        sx={{
          display: 'flex',
          flexDirection: 'column',
          padding: theme.spacing(2),
          gap: theme.spacing(3),
        }}
      >
        {projects
          .map((p) => {
            return {
              ...p,
              strippedDealName: p.dealName?.replace(DEAL_NAME_COUNTRY_CODE_REGEX, ''),
            };
          })
          .sort((a, b) => a.strippedDealName?.localeCompare(b.strippedDealName || '', activeLocale || undefined) || 0)
          .map((project, index: number) => (
            <Box key={index} onClick={() => selectProject(project.projectId)}>
              <Card
                style={{
                  borderRadius: theme.spacing(1),
                  border: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
                  cursor: 'pointer',
                }}
              >
                <Typography
                  color={theme.palette.TwClrTxt}
                  sx={{ fontSize: '20px', fontWeight: 600, lineHeight: '28px' }}
                >
                  {project.dealName?.replace(DEAL_NAME_COUNTRY_CODE_REGEX, '')}
                </Typography>
              </Card>
            </Box>
          ))}
      </Box>
    </Page>
  );
};

export default MultiProjectView;
