import { type JSX, useCallback, useEffect, useMemo } from 'react';
import { generatePath } from 'react-router';

import { Box, Typography, useTheme } from '@mui/material';
import { DropdownItem } from '@terraware/web-components';

import OptionsMenu from 'src/components/common/OptionsMenu';
import { APP_PATHS } from 'src/constants';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useLocalization } from 'src/providers';
import { useLazyGetAllT0SiteDataSetQuery } from 'src/queries/generated/t0';

import usePlotSettingsAccess from '../PlotSettings/usePlotSettingsAccess';

const NotificationDot = (): JSX.Element => {
  const theme = useTheme();

  return (
    <Box
      sx={{
        background: theme.palette.TwClrIcnDanger,
        borderRadius: '4px',
        height: '8px',
        minWidth: '8px',
      }}
    />
  );
};

export type ObservationsSettingsMenuProps = {
  plantingSiteId: number;
};

const ObservationsSettingsMenu = ({ plantingSiteId }: ObservationsSettingsMenuProps): JSX.Element => {
  const { strings } = useLocalization();
  const theme = useTheme();
  const navigate = useSyncNavigate();
  const { canView: canViewPlotSettings } = usePlotSettingsAccess(plantingSiteId);

  const [getT0SiteDataSet, getT0SiteDataSetResponse] = useLazyGetAllT0SiteDataSetQuery();
  const needsSettings = getT0SiteDataSetResponse.data?.allSet === false;

  useEffect(() => {
    void getT0SiteDataSet(plantingSiteId, true);
  }, [getT0SiteDataSet, plantingSiteId]);

  const optionItems = useMemo(
    (): DropdownItem[] => [
      { label: strings.SURVIVAL_RATE_SETTINGS, value: 'survivalRateSettings' },
      ...(canViewPlotSettings ? [{ label: strings.ASSIGNED_PLOT_SETTINGS, value: 'plotSettings' }] : []),
    ],
    [canViewPlotSettings, strings]
  );

  const onOptionItemClick = useCallback(
    (item: DropdownItem) => {
      const path = item.value === 'plotSettings' ? APP_PATHS.PLOT_SETTINGS : APP_PATHS.SURVIVAL_RATE_SETTINGS_V2;
      navigate(generatePath(path, { plantingSiteId: String(plantingSiteId) }));
    },
    [navigate, plantingSiteId]
  );

  const itemRenderer = useCallback(
    (item: DropdownItem) => (
      <Box sx={{ alignItems: 'center', display: 'flex', gap: theme.spacing(1) }}>
        <Typography
          sx={{
            fontSize: '16px',
          }}
        >
          {item.label}
        </Typography>
        {item.value === 'survivalRateSettings' && needsSettings && <NotificationDot />}
      </Box>
    ),
    [needsSettings, theme]
  );

  return (
    <Box sx={{ display: 'inline-flex', position: 'relative' }}>
      <OptionsMenu
        itemRenderer={itemRenderer}
        onOptionItemClick={onOptionItemClick}
        optionItems={optionItems}
        size='medium'
        sx={{ display: 'flex', marginLeft: 0, '& .button': { margin: 0 } }}
      />
      {needsSettings && (
        <Box sx={{ position: 'absolute', right: '4px', top: '4px' }}>
          <NotificationDot />
        </Box>
      )}
    </Box>
  );
};

export default ObservationsSettingsMenu;
