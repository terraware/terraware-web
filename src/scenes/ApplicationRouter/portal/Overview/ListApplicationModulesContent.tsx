import { type JSX, useCallback, useMemo } from 'react';
import { useParams } from 'react-router';

import { Box, Typography, useTheme } from '@mui/material';
import { skipToken } from '@reduxjs/toolkit/query';
import { Button } from '@terraware/web-components';
import { useDeviceInfo } from '@terraware/web-components/utils';

import CompleteIncompleteBadge from 'src/components/common/CompleteIncompleteBadge';
import useNavigateTo from 'src/hooks/useNavigateTo';
import usePathApplicationId from 'src/hooks/usePathApplicationId';
import { useGetApplicationModulesQuery, useGetApplicationQuery } from 'src/queries/generated/applications';
import strings from 'src/strings';
import { ApplicationModule } from 'src/types/Application';

export default function ListModulesContent(): JSX.Element {
  const pathApplicationId = usePathApplicationId();
  const { currentData: applicationData } = useGetApplicationQuery(pathApplicationId ?? skipToken);
  const selectedApplication = applicationData?.application;
  const { currentData: modulesData } = useGetApplicationModulesQuery(pathApplicationId ?? skipToken);
  const applicationSections = useMemo(() => modulesData?.modules ?? [], [modulesData]);
  const theme = useTheme();
  const { isMobile } = useDeviceInfo();
  const { goToApplicationPrescreen, goToApplicationSection } = useNavigateTo();

  const pathParams = useParams<{ applicationId: string }>();
  const applicationId = Number(pathParams.applicationId);

  const isPrescreen = useMemo(() => {
    if (!selectedApplication) {
      return true;
    } else {
      return selectedApplication.status === 'Not Submitted' || selectedApplication.status === 'Failed Pre-screen';
    }
  }, [selectedApplication]);

  const getSectionStatus = useCallback(
    (section: ApplicationModule) => {
      if (!selectedApplication) {
        return 'Incomplete';
      }

      if (section.phase === 'Application') {
        return section.status;
      } else {
        return isPrescreen ? 'Incomplete' : 'Complete';
      }
    },
    [selectedApplication, isPrescreen]
  );

  return (
    <Box
      sx={{
        paddingX: theme.spacing(2),
      }}
    >
      {applicationSections.map((section, index) => (
        <Box
          key={`section-${index}`}
          sx={{
            borderBottom: `1px solid ${theme.palette.TwClrBgTertiary}`,
            paddingY: theme.spacing(3),
            '&:last-child': { border: 'none' },
          }}
        >
          <Box
            sx={{
              marginBottom: theme.spacing(1),
              display: 'flex',
              justifyContent: 'space-between',
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <Typography
                sx={{
                  fontSize: '24px',
                  fontWeight: 600,
                  lineHeight: '32px',
                }}
              >
                {section.name}
              </Typography>
              <Box
                sx={{
                  paddingLeft: theme.spacing(2),
                  alignSelf: 'flex-start',
                }}
              >
                <CompleteIncompleteBadge status={getSectionStatus(section) ?? 'Incomplete'} />
              </Box>
            </Box>
            <Button
              onClick={() =>
                section.phase === 'Application'
                  ? goToApplicationSection(applicationId, section.moduleId)
                  : goToApplicationPrescreen(applicationId)
              }
              disabled={section.phase === 'Application' && isPrescreen}
              label={section.phase === 'Pre-Screen' && isPrescreen ? strings.GET_STARTED : strings.VIEW}
              priority={section.phase === 'Pre-Screen' && isPrescreen ? 'primary' : 'secondary'}
              style={isMobile ? { width: '100%' } : {}}
            />
          </Box>

          <Box dangerouslySetInnerHTML={{ __html: section.overview || '' }} />
        </Box>
      ))}
    </Box>
  );
}
