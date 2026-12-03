import React, { type JSX, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapRef } from 'react-map-gl/mapbox';

import { Box, useTheme } from '@mui/material';

import MapComponent from 'src/components/NewMap';
import { MapLegendGroup } from 'src/components/NewMap/MapLegend';
import {
  MapLayer,
  MapLayerFeature,
  MapLayerFeatureId,
  MapNameTag,
  MapPoint,
  MapViewState,
} from 'src/components/NewMap/types';
import useMapFeatureStyles from 'src/components/NewMap/useMapFeatureStyles';
import useMapUtils from 'src/components/NewMap/useMapUtils';
import usePlantingSiteMapLegend from 'src/components/NewMap/usePlantingSiteMapLegend';
import {
  getBoundingBoxFromMultiPolygons,
  getBoundingBoxFromPoints,
  getBoundsZoomLevel,
} from 'src/components/NewMap/utils';
import usePlantingSite from 'src/hooks/usePlantingSite';
import { PlantingSiteHistoryPayload } from 'src/queries/generated/plantingSites';
import useMapboxToken from 'src/utils/useMapboxToken';

import PlantingSiteMapDrawer from './PlantingSiteMapDrawer';

type PlantingSiteMapV2Props = {
  plantingSiteId: number;
  snapshot?: PlantingSiteHistoryPayload;
};

const PlantingSiteMapV2 = ({ plantingSiteId, snapshot }: PlantingSiteMapV2Props): JSX.Element => {
  const theme = useTheme();
  const { mapId, refreshToken, token } = useMapboxToken();
  const mapRef = useRef<MapRef | null>(null);
  const { fitBounds } = useMapUtils(mapRef);

  const { plantingSite } = usePlantingSite(plantingSiteId);
  const mapSite = snapshot ?? plantingSite;
  const exclusion = snapshot?.exclusion?.coordinates.length ? snapshot.exclusion : undefined;
  const { selectedLayer, plantingSiteLegendGroup } = usePlantingSiteMapLegend(
    snapshot && !snapshot.strata.length ? 'sites' : 'strata',
    undefined,
    !!exclusion
  );
  const { sitesLayerStyle, strataLayerStyle, substrataLayerStyle, exclusionsLayerStyle } = useMapFeatureStyles();

  const [selectedFeature, setSelectedFeature] = useState<MapLayerFeatureId>();
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);

  const selectFeature = useCallback(
    (layerId: string, featureId: string) => () => {
      setSelectedFeature({ layerId, featureId });
      setDrawerOpen(true);
    },
    []
  );

  const isSelected = useCallback(
    (layerId: string, featureId: string) =>
      selectedFeature?.layerId === layerId && selectedFeature?.featureId === featureId,
    [selectedFeature]
  );

  const layers = useMemo((): MapLayer[] => {
    if (!mapSite?.boundary) {
      return [];
    }

    const strata = mapSite.strata ?? [];

    const siteFeatures: MapLayerFeature[] = [
      {
        featureId: `${mapSite.id}`,
        geometry: { type: 'MultiPolygon', coordinates: mapSite.boundary.coordinates },
        onClick: snapshot ? undefined : selectFeature('sites', `${mapSite.id}`),
        selected: isSelected('sites', `${mapSite.id}`),
      },
    ];

    const stratumFeatures: MapLayerFeature[] = strata.map((stratum) => ({
      featureId: `${stratum.id}`,
      label: stratum.name,
      geometry: { type: 'MultiPolygon', coordinates: stratum.boundary.coordinates },
      onClick: snapshot ? undefined : selectFeature('strata', `${stratum.id}`),
      selected: isSelected('strata', `${stratum.id}`),
    }));

    const substratumFeatures = strata.flatMap((stratum) =>
      stratum.substrata.map((substratum): MapLayerFeature => ({
        featureId: `${substratum.id}`,
        label: substratum.name,
        geometry: { type: 'MultiPolygon', coordinates: substratum.boundary.coordinates },
        onClick: snapshot ? undefined : selectFeature('substrata', `${substratum.id}`),
        selected: isSelected('substrata', `${substratum.id}`),
      }))
    );

    const mapLayers: MapLayer[] = [
      { features: siteFeatures, layerId: 'sites', style: sitesLayerStyle, visible: selectedLayer === 'sites' },
      { features: stratumFeatures, layerId: 'strata', style: strataLayerStyle, visible: selectedLayer === 'strata' },
      {
        features: substratumFeatures,
        layerId: 'substrata',
        style: substrataLayerStyle,
        visible: selectedLayer === 'substrata',
      },
    ];
    if (exclusion) {
      mapLayers.push({
        features: [{ featureId: 'exclusions', geometry: exclusion }],
        layerId: 'exclusions',
        style: exclusionsLayerStyle,
        visible: selectedLayer === 'exclusions',
      });
    }
    return mapLayers;
  }, [
    exclusion,
    exclusionsLayerStyle,
    isSelected,
    mapSite,
    selectedLayer,
    selectFeature,
    sitesLayerStyle,
    snapshot,
    strataLayerStyle,
    substrataLayerStyle,
  ]);

  const legends = useMemo((): MapLegendGroup[] => [plantingSiteLegendGroup], [plantingSiteLegendGroup]);

  const drawerContent = useMemo(() => {
    if (!snapshot && selectedFeature) {
      return <PlantingSiteMapDrawer plantingSiteId={plantingSiteId} layerFeatureId={selectedFeature} />;
    }
    return undefined;
  }, [plantingSiteId, selectedFeature, snapshot]);

  const setDrawerOpenCallback = useCallback((open: boolean) => {
    if (open) {
      setDrawerOpen(true);
    } else {
      setDrawerOpen(false);
      setSelectedFeature(undefined);
    }
  }, []);

  const fitToSite = useCallback(() => {
    if (mapSite?.boundary) {
      const boundaries = [mapSite.boundary];
      if (snapshot) {
        for (const stratum of snapshot.strata) {
          boundaries.push(stratum.boundary, ...stratum.substrata.map((substratum) => substratum.boundary));
        }
        if (exclusion) {
          boundaries.push(exclusion);
        }
      }
      fitBounds(getBoundingBoxFromMultiPolygons(boundaries));
    }
  }, [exclusion, fitBounds, mapSite, snapshot]);

  useEffect(() => {
    fitToSite();
  }, [fitToSite]);

  const nameTags = useMemo((): MapNameTag[] | undefined => {
    if (snapshot || !plantingSite || plantingSite.boundary === undefined) {
      return undefined;
    } else {
      const points = plantingSite.boundary.coordinates
        .flat()
        .flat()
        .map(([lng, lat]): MapPoint => ({
          lat,
          lng,
        }));

      const bbox = getBoundingBoxFromPoints(points);
      const latitude = (bbox.maxLat + bbox.minLat) / 2;
      const longitude = (bbox.maxLng + bbox.minLng) / 2;

      return [
        {
          label: plantingSite.name,
          longitude,
          latitude,
          onClick: () => {
            fitBounds(bbox);
          },
        },
      ];
    }
  }, [fitBounds, plantingSite, snapshot]);

  const initialViewState = useMemo((): MapViewState | undefined => {
    if (!mapSite || mapSite.boundary === undefined) {
      return undefined;
    } else {
      const points = mapSite.boundary.coordinates
        .flat()
        .flat()
        .map(([lng, lat]): MapPoint => ({
          lat,
          lng,
        }));

      const bbox = getBoundingBoxFromPoints(points);
      const latitude = (bbox.maxLat + bbox.minLat) / 2;
      const longitude = (bbox.maxLng + bbox.minLng) / 2;
      const zoom = getBoundsZoomLevel(bbox, 400, 400);
      return {
        latitude,
        longitude,
        zoom,
      };
    }
  }, [mapSite]);

  if (!token || !mapSite?.boundary) {
    return <Box />;
  }

  return (
    <MapComponent
      containerStyle={{ marginTop: theme.spacing(3) }}
      drawerChildren={drawerContent}
      drawerOpen={drawerOpen}
      drawerSize={'small'}
      legends={legends}
      initialViewState={initialViewState}
      mapId={mapId}
      mapLayers={layers}
      mapRef={mapRef}
      nameTags={nameTags}
      onMapLoad={fitToSite}
      onTokenExpired={refreshToken}
      setDrawerOpen={setDrawerOpenCallback}
      token={token}
    />
  );
};

export default PlantingSiteMapV2;
