import { useCallback, useMemo, useRef, useState } from 'react';
import { type MapRef } from 'react-map-gl/mapbox';
import { generatePath } from 'react-router';

import { Box, Popover, Stack, Typography, useTheme } from '@mui/material';
import { skipToken } from '@reduxjs/toolkit/query';
import { IconTooltip } from '@terraware/web-components';

import MapComponent from 'src/components/NewMap';
import { type MapMarker, type MapMarkerGroup } from 'src/components/NewMap/types';
import { getBoundingBoxFromPoints } from 'src/components/NewMap/utils';
import Card from 'src/components/common/Card';
import FormattedNumber from 'src/components/common/FormattedNumber';
import Link from 'src/components/common/Link';
import { APP_PATHS } from 'src/constants';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { useLocalization } from 'src/providers';
import { type SeedBankDashboardCollectionSitesResponsePayload } from 'src/queries/generated/seedBankDashboard';
import { useSearchAccessionsQuery } from 'src/queries/search/accessions';
import useMapboxToken from 'src/utils/useMapboxToken';

const CLUSTER_MAX_ZOOM = 20;
const accessionPath = (accessionId: number) =>
  generatePath(APP_PATHS.ACCESSIONS2_ITEM, { accessionId: String(accessionId) });

type Props = { data: SeedBankDashboardCollectionSitesResponsePayload; organizationId: number };

const CollectionSites = ({ data, organizationId }: Props) => {
  const { strings } = useLocalization();
  const { palette } = useTheme();
  const navigate = useSyncNavigate();
  const trackEvent = useTrackEvent();
  const { mapId, token, refreshToken } = useMapboxToken();
  const mapRef = useRef<MapRef | null>(null);
  const [picker, setPicker] = useState<{ ids: number[]; anchor: HTMLElement }>();
  const { currentData: accessions, isFetching } = useSearchAccessionsQuery(
    picker
      ? {
          organizationId,
          fields: ['id', 'accessionNumber', 'speciesName'],
          searchCriteria: { id: { operation: 'field', field: 'id', type: 'Exact', values: picker.ids.map(String) } },
        }
      : skipToken
  );
  const accessionLabels = new Map(
    accessions?.map(({ id, accessionNumber, speciesName }) => [String(id), { accessionNumber, speciesName }])
  );
  const { accessionsWithCoordinates, points, totalAccessions } = data;
  const percent = totalAccessions ? Math.round((accessionsWithCoordinates / totalAccessions) * 100) : 0;
  const trackDrilldown = useCallback(
    () => trackEvent(MIXPANEL_EVENTS.SEEDS_DASHBOARD_DRILLDOWN_OPENED, { section: 'map', target: 'accession' }),
    [trackEvent]
  );
  const openAccession = useCallback(
    (id: number) => {
      trackDrilldown();
      navigate(accessionPath(id));
    },
    [navigate, trackDrilldown]
  );
  const onClusterClick = useCallback(
    (markers: MapMarker[], anchor: HTMLElement) => {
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
        openAccession(ids[0]);
      } else {
        setPicker({ ids, anchor });
      }
    },
    [openAccession]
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
          onClick: () => openAccession(accessionId),
        })),
      },
    ],
    [openAccession, onClusterClick, palette.TwClrBaseBlue600, points]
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
    <Stack sx={{ height: '100%' }}>
      <Stack direction='row' sx={{ alignItems: 'baseline', flexWrap: 'wrap', columnGap: 1, mb: 2 }}>
        <Stack direction='row' sx={{ alignItems: 'center' }}>
          <Typography component='h2' sx={{ fontSize: 20, fontWeight: 600 }}>
            {strings.COLLECTION_SITES}
          </Typography>
          <IconTooltip title={strings.COLLECTION_SITES_TOOLTIP} disableRightMargin />
        </Stack>
        <Typography variant='body2' sx={{ color: palette.TwClrTxtSecondary }}>
          {strings.formatString(
            strings.X_OF_Y_ACCESSIONS_HAVE_COORDINATES,
            <FormattedNumber value={accessionsWithCoordinates} />,
            <FormattedNumber value={totalAccessions} />,
            <>{strings.formatString(strings.PERCENTAGE_VALUE, <FormattedNumber value={percent} />)}</>
          )}
        </Typography>
      </Stack>
      <Card radius='8px' style={{ display: 'flex', flex: 1 }}>
        <Box sx={{ display: 'flex', flex: '1', minHeight: { xs: 280, lg: 300 }, minWidth: 0 }}>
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
      <Popover
        open={!!picker}
        anchorEl={picker?.anchor}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
        container={() => picker?.anchor.closest<HTMLElement>(':fullscreen') ?? document.body}
        onClose={() => setPicker(undefined)}
        slotProps={{
          paper: { role: 'dialog', 'aria-label': strings.SELECT_AN_ACCESSION, sx: { p: 2, maxHeight: 320 } },
        }}
      >
        <Typography sx={{ fontWeight: 600, mb: 1 }}>{strings.SELECT_AN_ACCESSION}</Typography>
        {isFetching && !accessions ? (
          <Typography role='status'>{strings.LOADING}</Typography>
        ) : (
          <Stack component='ul' spacing={1} sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {picker?.ids.map((id) => {
              const { accessionNumber, speciesName } = accessionLabels.get(String(id)) ?? {};
              return (
                <Box component='li' key={id}>
                  <Link
                    to={accessionPath(id)}
                    onClick={() => {
                      trackDrilldown();
                      setPicker(undefined);
                    }}
                  >
                    {strings.formatString(strings.ACCESSION_ID_LABEL, accessionNumber ?? id)}
                  </Link>
                  {speciesName && (
                    <Typography variant='body2' sx={{ color: 'text.secondary' }}>
                      {speciesName}
                    </Typography>
                  )}
                </Box>
              );
            })}
          </Stack>
        )}
      </Popover>
    </Stack>
  );
};

export default CollectionSites;
