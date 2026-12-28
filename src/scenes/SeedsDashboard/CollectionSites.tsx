import { useCallback, useMemo, useRef } from 'react';
import { type MapRef } from 'react-map-gl/mapbox';
import { generatePath } from 'react-router';

import { Box, Stack, Typography, useTheme } from '@mui/material';
import { IconTooltip } from '@terraware/web-components';

import MapComponent from 'src/components/NewMap';
import { type MapMarkerGroup } from 'src/components/NewMap/types';
import { getBoundingBoxFromPoints } from 'src/components/NewMap/utils';
import Card from 'src/components/common/Card';
import FormattedNumber from 'src/components/common/FormattedNumber';
import { APP_PATHS } from 'src/constants';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useLocalization } from 'src/providers';
import { type SeedBankDashboardCollectionSitesResponsePayload } from 'src/queries/generated/seedBankDashboard';
import useMapboxToken from 'src/utils/useMapboxToken';

const CollectionSites = ({ data }: { data: SeedBankDashboardCollectionSitesResponsePayload }) => {
  const { strings } = useLocalization();
  const { palette } = useTheme();
  const navigate = useSyncNavigate();
  const { mapId, token, refreshToken } = useMapboxToken();
  const mapRef = useRef<MapRef | null>(null);
  const { accessionsWithCoordinates, points, totalAccessions } = data;
  const percent = totalAccessions ? Math.round((accessionsWithCoordinates / totalAccessions) * 100) : 0;
  const markerGroups = useMemo<MapMarkerGroup[]>(
    () => [
      {
        markerGroupId: 'collection-sites',
        visible: true,
        style: { type: 'icon', iconName: 'iconLocations', iconColor: palette.TwClrBaseBlue600 as string },
        markers: points.map(({ accessionId, latitude, longitude }, index) => ({
          id: `${accessionId}-${index}`,
          latitude,
          longitude,
          onClick: () => navigate(generatePath(APP_PATHS.ACCESSIONS2_ITEM, { accessionId: String(accessionId) })),
        })),
      },
    ],
    [navigate, palette.TwClrBaseBlue600, points]
  );
  const bounds = useMemo(
    () =>
      getBoundingBoxFromPoints(
        points.map(({ latitude, longitude }) => ({
          lat: latitude,
          lng: longitude,
        }))
      ),
    [points]
  );
  const fitMap = useCallback(() => {
    mapRef.current?.fitBounds(
      [
        [bounds.minLng, bounds.minLat],
        [bounds.maxLng, bounds.maxLat],
      ],
      { padding: 40, maxZoom: 10, duration: 0 }
    );
  }, [bounds]);

  return (
    <Stack height='100%'>
      <Stack direction='row' alignItems='baseline' flexWrap='wrap' columnGap={1} mb={2}>
        <Stack direction='row' alignItems='center'>
          <Typography component='h2' fontSize={20} fontWeight={600}>
            {strings.COLLECTION_SITES}
          </Typography>
          <IconTooltip title={strings.COLLECTION_SITES_TOOLTIP} disableRightMargin />
        </Stack>
        <Typography variant='body2' color={palette.TwClrTxtSecondary}>
          {strings.formatString(
            strings.X_OF_Y_ACCESSIONS_HAVE_COORDINATES,
            <FormattedNumber value={accessionsWithCoordinates} />,
            <FormattedNumber value={totalAccessions} />,
            <>{strings.formatString(strings.PERCENTAGE_VALUE, <FormattedNumber value={percent} />)}</>
          )}
        </Typography>
      </Stack>
      <Card radius='8px' style={{ display: 'flex', flex: 1 }}>
        <Box display='flex' flex='1' minHeight={{ xs: 280, lg: 300 }} minWidth={0}>
          {token && (
            <MapComponent
              containerStyle={{ height: 'auto', maxHeight: 'none', width: '100%' }}
              fillContainerHeight
              mapContainerId='seed-collection-sites-map'
              mapId={mapId}
              mapMarkers={markerGroups}
              mapRef={mapRef}
              onMapLoad={fitMap}
              onTokenExpired={refreshToken}
              clusterMaxZoom={20}
              token={token}
            />
          )}
        </Box>
      </Card>
    </Stack>
  );
};

export default CollectionSites;
