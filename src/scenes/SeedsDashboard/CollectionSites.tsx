import { useCallback, useMemo, useRef, useState } from 'react';
import { type MapRef } from 'react-map-gl/mapbox';
import { generatePath } from 'react-router';

import { Box, Stack, Typography, useTheme } from '@mui/material';
import { IconTooltip } from '@terraware/web-components';

import MapComponent from 'src/components/NewMap';
import { type MapMarker, type MapMarkerGroup } from 'src/components/NewMap/types';
import { getBoundingBoxFromPoints } from 'src/components/NewMap/utils';
import Card from 'src/components/common/Card';
import DialogBox from 'src/components/common/DialogBox/DialogBox';
import FormattedNumber from 'src/components/common/FormattedNumber';
import Link from 'src/components/common/Link';
import { APP_PATHS } from 'src/constants';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useLocalization } from 'src/providers';
import { type SeedBankDashboardCollectionSitesResponsePayload } from 'src/queries/generated/seedBankDashboard';
import useMapboxToken from 'src/utils/useMapboxToken';

const CLUSTER_MAX_ZOOM = 20;
const accessionPath = (accessionId: number) =>
  generatePath(APP_PATHS.ACCESSIONS2_ITEM, { accessionId: String(accessionId) });

const CollectionSites = ({ data }: { data: SeedBankDashboardCollectionSitesResponsePayload }) => {
  const { strings } = useLocalization();
  const { palette } = useTheme();
  const navigate = useSyncNavigate();
  const { mapId, token, refreshToken } = useMapboxToken();
  const mapRef = useRef<MapRef | null>(null);
  const [selectedAccessions, setSelectedAccessions] = useState<number[]>([]);
  const { accessionsWithCoordinates, points, totalAccessions } = data;
  const percent = totalAccessions ? Math.round((accessionsWithCoordinates / totalAccessions) * 100) : 0;
  const onClusterClick = useCallback(
    (markers: MapMarker[]) => {
      const clusterBounds = getBoundingBoxFromPoints(
        markers.map(({ latitude, longitude }) => ({ lat: latitude, lng: longitude }))
      );
      const map = mapRef.current;
      const coincident = clusterBounds.minLat === clusterBounds.maxLat && clusterBounds.minLng === clusterBounds.maxLng;
      if (map && !coincident && map.getZoom() < Math.min(CLUSTER_MAX_ZOOM, map.getMaxZoom())) {
        map.fitBounds(
          [
            [clusterBounds.minLng, clusterBounds.minLat],
            [clusterBounds.maxLng, clusterBounds.maxLat],
          ],
          { maxZoom: CLUSTER_MAX_ZOOM, padding: 50, duration: 500 }
        );
        return;
      }

      const ids = [...new Set(markers.map((marker) => marker.properties?.accessionId as number))];
      if (ids.length === 1) {
        navigate(accessionPath(ids[0]));
      } else {
        setSelectedAccessions(ids);
      }
    },
    [navigate]
  );
  const markerGroups = useMemo<MapMarkerGroup[]>(
    () => [
      {
        markerGroupId: 'collection-sites',
        visible: true,
        style: { type: 'icon', iconName: 'iconLocations', iconColor: palette.TwClrBaseBlue600 as string },
        onClusterClick,
        markers: points.map(({ accessionId, latitude, longitude }, index) => ({
          id: `${accessionId}-${index}`,
          latitude,
          longitude,
          properties: { accessionId },
          onClick: () => navigate(accessionPath(accessionId)),
        })),
      },
    ],
    [navigate, onClusterClick, palette.TwClrBaseBlue600, points]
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
              clusterMaxZoom={CLUSTER_MAX_ZOOM}
              token={token}
            />
          )}
        </Box>
      </Card>
      {selectedAccessions.length > 0 && (
        <DialogBox title={strings.SELECT_AN_ACCESSION} size='medium' open onClose={() => setSelectedAccessions([])}>
          <Stack spacing={2} alignItems='start'>
            {selectedAccessions.map((accessionId) => (
              <Link key={accessionId} to={accessionPath(accessionId)}>
                {strings.formatString(strings.ACCESSION_ID_LABEL, accessionId)}
              </Link>
            ))}
          </Stack>
        </DialogBox>
      )}
    </Stack>
  );
};

export default CollectionSites;
