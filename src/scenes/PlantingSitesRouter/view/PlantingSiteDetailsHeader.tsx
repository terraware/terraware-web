import { type JSX, useCallback } from 'react';
import { generatePath } from 'react-router';

import { Box, Typography, useTheme } from '@mui/material';
import { Button, DropdownItem } from '@terraware/web-components';

import BackToLink from 'src/components/common/BackToLink';
import OptionsMenu from 'src/components/common/OptionsMenu';
import { APP_PATHS } from 'src/constants';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useOrganization } from 'src/providers';
import strings from 'src/strings';
import { MinimalPlantingSite } from 'src/types/Tracking';
import { isAdmin } from 'src/utils/organization';

export type PlantingSiteDetailsHeaderProps = {
  canViewPlotSettings: boolean;
  onDelete: () => void;
  plantingSite: MinimalPlantingSite;
};

export default function PlantingSiteDetailsHeader({
  canViewPlotSettings,
  onDelete,
  plantingSite,
}: PlantingSiteDetailsHeaderProps): JSX.Element {
  const theme = useTheme();
  const navigate = useSyncNavigate();
  const { selectedOrganization } = useOrganization();
  const canDelete = isAdmin(selectedOrganization);
  const openPlotSettings = useCallback(() => {
    navigate(generatePath(APP_PATHS.PLOT_SETTINGS, { plantingSiteId: String(plantingSite.id) }));
  }, [navigate, plantingSite.id]);

  return (
    <Box
      sx={{
        padding: theme.spacing(0, 3),
      }}
    >
      <Box
        sx={{
          marginBottom: theme.spacing(1.5),
        }}
      >
        <BackToLink id='back' to={APP_PATHS.PLANTING_SITES} name={strings.PLANTING_SITES} />
      </Box>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: theme.spacing(1.5),
          minHeight: '50px',
        }}
      >
        <Typography
          sx={{
            fontSize: '24px',
            fontWeight: 600,
            lineHeight: '32px',
          }}
        >
          {plantingSite.name}
        </Typography>
        {(canViewPlotSettings || canDelete) && (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              marginLeft: 'auto',
            }}
          >
            {canViewPlotSettings && (
              <Button label={strings.ASSIGNED_PLOT_SETTINGS} onClick={openPlotSettings} priority='secondary' />
            )}
            {canDelete && (
              <OptionsMenu
                size='small'
                onOptionItemClick={(item: DropdownItem) => {
                  if (item.value === 'delete-planting-site') {
                    onDelete();
                  }
                }}
                optionItems={[{ label: strings.DELETE, value: 'delete-planting-site', type: 'destructive' }]}
              />
            )}
          </Box>
        )}
      </Box>
    </Box>
  );
}
