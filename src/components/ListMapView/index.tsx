import React, { type JSX, useCallback, useEffect, useMemo, useState } from 'react';

import { Box, Typography, useTheme } from '@mui/material';

import { MAP_VIEW_STYLE_CONTROL_Z_INDEX } from 'src/components/NewMap/MapViewStyleControl';
import Card from 'src/components/common/Card';
import ListMapSelector, { View } from 'src/components/common/ListMapSelector';
import { useLocalization } from 'src/providers/hooks';
import { Stratum } from 'src/types/Tracking';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';

/**
 * Props include an optional search component for the top left.
 * List and map components are optional, absence of either will
 * disable corresponding selector.
 */
export type ListMapViewProps = {
  data?: Stratum[];
  search: React.ReactNode;
  list: React.ReactNode;
  map: React.ReactNode;
  initialView: View;
  onView?: (view: View) => void;
  style?: Record<string, string | number>;
};

export default function ListMapView({
  search,
  list,
  map,
  onView,
  style,
  initialView,
  data,
}: ListMapViewProps): JSX.Element {
  const { strings } = useLocalization();
  const [view, setView] = useState<View>(initialView);
  const theme = useTheme();
  const numberFormatter = useNumberFormatter();
  const { isMobile } = useDeviceInfo();

  const updateView = useCallback(
    (nextView: View) => {
      setView(nextView);
      if (onView) {
        onView(nextView);
      }
    },
    [onView]
  );

  const siteAreaHa = useMemo(() => {
    return data ? data.reduce((total, currentValue) => total + currentValue.areaHa, 0) : 0;
  }, [data]);

  const plantingCompleteArea = useMemo(() => {
    let total = 0;
    if (data) {
      data.forEach((stratum) => {
        stratum.substrata.forEach((substratum) => {
          if (substratum.plantingCompleted) {
            total += substratum.areaHa;
          }
        });
      });
    }
    return total;
  }, [data]);

  const plantingSiteAreaHaDisplayValue = useMemo(
    () => strings.formatString(strings.X_HA, numberFormatter.format(siteAreaHa, { decimals: 1 })),
    [numberFormatter, siteAreaHa, strings]
  );

  const plantingCompleteAreaDisplayValue = useMemo(
    () => strings.formatString(strings.X_HA, numberFormatter.format(plantingCompleteArea, { decimals: 1 })),
    [numberFormatter, plantingCompleteArea, strings]
  );

  useEffect(() => {
    updateView(initialView);
  }, [initialView, updateView]);

  return (
    <Card
      style={{
        ...style,
      }}
      flushMobile
    >
      <Box
        sx={{
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          justifyContent: 'space-between',
          alignItems: isMobile ? 'start' : 'center',
        }}
      >
        <Box
          sx={{
            display: 'flex',
            flexDirection: isMobile ? 'column' : 'row',
            justifyContent: 'start',
            alignItems: 'center',
          }}
        >
          <Box sx={{ position: 'relative', zIndex: MAP_VIEW_STYLE_CONTROL_Z_INDEX + 1 }}>{search}</Box>
          {data && siteAreaHa > 0 && view === 'map' && (
            <Box
              sx={{
                marginLeft: theme.spacing(2),
                marginTop: isMobile ? theme.spacing(1) : '0px',
                display: 'flex',
                flexDirection: 'row',
                justifyContent: 'start',
                alignItems: 'stretch',
              }}
            >
              <Box
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  marginRight: theme.spacing(3),
                }}
              >
                <Typography
                  sx={{
                    fontSize: '16px',
                    fontWeight: '600',
                  }}
                >
                  {strings.PLANTING_SITE_AREA}
                </Typography>
                <Typography
                  sx={{
                    fontSize: '24px',
                    fontWeight: '600',
                  }}
                >
                  {plantingSiteAreaHaDisplayValue}
                </Typography>
              </Box>
              <Box
                sx={{
                  width: '1px',
                  backgroundColor: theme.palette.TwClrBrdrTertiary,
                  marginRight: theme.spacing(3),
                }}
              />
              <Box
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                }}
              >
                <Typography
                  sx={{
                    fontSize: '16px',
                    fontWeight: '600',
                  }}
                >
                  {strings.PLANTING_COMPLETE_AREA}
                </Typography>
                <Typography
                  sx={{
                    fontSize: '24px',
                    fontWeight: '600',
                  }}
                >
                  {plantingCompleteAreaDisplayValue}
                </Typography>
              </Box>
            </Box>
          )}
        </Box>
        <ListMapSelector defaultView={initialView} view={view} onView={updateView} />
      </Box>
      <Box
        sx={[
          {
            marginTop: theme.spacing(2),
          },
          view === 'map' && { display: 'flex', flexDirection: 'column', flexGrow: 1 },
        ]}
      >
        <Box
          sx={{
            flexGrow: 1,
            flexDirection: 'column',
            display: view === 'list' ? 'flex' : 'none',
          }}
        >
          {list}
        </Box>
        <Box
          sx={{
            flexGrow: 1,
            flexDirection: 'column',
            display: view === 'map' ? 'flex' : 'none',
          }}
        >
          {map}
        </Box>
      </Box>
    </Card>
  );
}
