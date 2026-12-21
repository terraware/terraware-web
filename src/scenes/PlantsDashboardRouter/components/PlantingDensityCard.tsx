import { type JSX } from 'react';

import { Box, Typography, useTheme } from '@mui/material';
import { Icon, Tooltip } from '@terraware/web-components';
import { useDeviceInfo } from '@terraware/web-components/utils';

import Card from 'src/components/common/Card';
import strings from 'src/strings';

import PlantingDensityPerStratumCard from './PlantingDensityPerStratumCard';
import PlantingSiteDensityCard from './PlantingSiteDensityCard';

type PlantingDensityCardProps = {
  hasObservations: boolean;
  plantingSiteId: number;
};

export default function PlantingDensityCard({
  hasObservations,
  plantingSiteId,
}: PlantingDensityCardProps): JSX.Element {
  const theme = useTheme();
  const { isDesktop } = useDeviceInfo();

  const separatorStyles = {
    width: '1px',
    height: 'auto',
    backgroundColor: theme.palette.TwClrBrdrTertiary,
    marginRight: '24px',
    marginLeft: '24px',
  };

  return (
    <Card
      radius='8px'
      style={{ display: 'flex', 'justify-content': 'space-between', flexDirection: isDesktop ? 'row' : 'column' }}
    >
      {hasObservations && (
        <>
          <Box
            sx={{
              flexBasis: '100%',
              marginTop: isDesktop ? 0 : 4,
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
                  fontSize: '20px',
                  fontWeight: 600,
                  marginRight: 1,
                }}
              >
                {strings.SITE_PLANT_DENSITY}
              </Typography>
              <Tooltip title={strings.PLANT_DENSITY_DASHBOARD_TOOLTIP}>
                <Box
                  sx={{
                    display: 'flex',
                  }}
                >
                  <Icon fillColor={theme.palette.TwClrIcnInfo} name='info' size='small' />
                </Box>
              </Tooltip>
            </Box>
            <Box
              sx={{
                paddingTop: 2,
              }}
            >
              <PlantingSiteDensityCard plantingSiteId={plantingSiteId} />
            </Box>
          </Box>
          <div style={separatorStyles} />
        </>
      )}
      <Box
        sx={{
          flexBasis: '100%',
          marginTop: isDesktop ? 0 : 4,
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
              fontSize: '20px',
              fontWeight: 600,
              marginRight: 1,
            }}
          >
            {strings.PLANT_DENSITY_PER_STRATUM}
          </Typography>
          <Tooltip title={strings.PLANT_DENSITY_DASHBOARD_TOOLTIP}>
            <Box
              sx={{
                display: 'flex',
              }}
            >
              <Icon fillColor={theme.palette.TwClrIcnInfo} name='info' size='small' />
            </Box>
          </Tooltip>
        </Box>
        <Box
          sx={{
            paddingTop: 1,
          }}
        >
          <PlantingDensityPerStratumCard plantingSiteId={plantingSiteId} />
        </Box>
      </Box>
    </Card>
  );
}
