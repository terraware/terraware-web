import { type JSX, useMemo } from 'react';

import { Box, Typography, useTheme } from '@mui/material';
import { BusySpinner } from '@terraware/web-components';

import Page from 'src/components/Page';
import Card from 'src/components/common/Card';
import useOrganizationPlantingSites from 'src/hooks/useOrganizationPlantingSites';
import { useLocalization } from 'src/providers';

import PlantingPlanBox from './PlantingPlanBox';

const PlantingPlansView = (): JSX.Element => {
  const { strings } = useLocalization();
  const theme = useTheme();

  const { isLoading, plantingSites } = useOrganizationPlantingSites({ full: true });

  const sitesWithMap = useMemo(
    () => plantingSites.filter((plantingSite) => plantingSite.boundary !== undefined),
    [plantingSites]
  );

  return (
    <Page
      title={strings.PLANTING_PLANS}
      titleStyle={{ paddingLeft: theme.spacing(1) }}
      description={strings.MANAGE_PLANTING_PLANS_DESCRIPTION}
      descriptionStyle={{ paddingLeft: theme.spacing(1) }}
    >
      {isLoading ? (
        <BusySpinner withSkrim={true} />
      ) : sitesWithMap.length === 0 ? (
        <Card style={{ width: '100%' }} radius={theme.spacing(1)}>
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: theme.spacing(6),
            }}
          >
            <Typography
              color={theme.palette.TwClrTxtSecondary}
              sx={{
                fontSize: '16px',
              }}
            >
              {strings.THERE_ARE_NO_PLANTING_PLANS}
            </Typography>
          </Box>
        </Card>
      ) : (
        <Box sx={{ width: '100%' }}>
          {sitesWithMap.map((plantingSite) => (
            <PlantingPlanBox key={plantingSite.id} plantingSite={plantingSite} />
          ))}
        </Box>
      )}
    </Page>
  );
};

export default PlantingPlansView;
