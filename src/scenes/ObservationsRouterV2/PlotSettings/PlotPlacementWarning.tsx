import React from 'react';

import { Box, SxProps, Theme } from '@mui/material';
import { Message } from '@terraware/web-components';

import { useLocalization } from 'src/providers';
import { PlaceablePlotCountsPreviewPayload } from 'src/queries/generated/plotSettings';

type Props = {
  strata: { name: string; counts?: PlaceablePlotCountsPreviewPayload }[];
  sx?: SxProps<Theme>;
};

const PlotPlacementWarning = ({ strata, sx }: Props) => {
  const { activeLocale, strings } = useLocalization();
  const locale = activeLocale ?? undefined;
  const warnings = strata.flatMap(({ name, counts }) => {
    if (
      typeof counts?.numPlaceablePermanentPlots !== 'number' ||
      typeof counts.numPlaceableTemporaryPlots !== 'number'
    ) {
      return [];
    }
    const requested = counts.numPermanentPlots + counts.numTemporaryPlots;
    const placeable = counts.numPlaceablePermanentPlots + counts.numPlaceableTemporaryPlots;
    return placeable < requested
      ? [
          <div key={name}>
            {placeable === 0
              ? strings.formatString(strings.X_COLON_Y, name, strings.NO_ROOM_FOR_MONITORING_PLOTS_LABEL)
              : strings.formatString(
                  strings.X_CAN_ONLY_FIT_Y_OF_Z_PLOTS,
                  name,
                  placeable.toLocaleString(locale),
                  requested.toLocaleString(locale)
                )}
          </div>,
        ]
      : [];
  });

  return warnings.length > 0 ? (
    <Box sx={sx}>
      <Message body={warnings} priority='warning' type='page' />
    </Box>
  ) : null;
};

export default PlotPlacementWarning;
