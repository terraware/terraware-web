import React, { type JSX, MutableRefObject, useCallback, useEffect, useMemo, useState } from 'react';
import Map, {
  FullscreenControl,
  Layer,
  MapRef,
  Marker,
  MarkerEvent,
  NavigationControl,
  Source,
  ViewStateChangeEvent,
} from 'react-map-gl/mapbox';

import { Box, CircularProgress, Typography, useTheme } from '@mui/material';
import { Icon } from '@terraware/web-components';
import { Feature, FeatureCollection } from 'geojson';
import { FilterSpecification, MapMouseEvent, Point } from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';

import useDeviceInfo from 'src/utils/useDeviceInfo';

import { MapDrawerSize } from './MapDrawer';
import MapViewStyleControl from './MapViewStyleControl';
import {
  MapCursor,
  MapHighlightGroup,
  MapLabel,
  MapLayer,
  MapMarker,
  MapMarkerCluster,
  MapMarkerGroup,
  MapNameTag,
  MapProperties,
  MapViewStyle,
  stylesUrl,
} from './types';
import { useMaintainLayerOrder } from './useMaintainLayerOrder';
import { getBoundingBoxFromPoints, getLabelPlacement, isBoundsValid } from './utils';

// Labels are laid out before they are in the DOM, so their footprint is estimated from the text
// length at the sizes the two variants are rendered at.
const LABEL_METRICS = {
  feature: { charWidth: 7, height: 22, padding: 12 },
  name: { charWidth: 9, height: 40, padding: 32 },
};

type MapBoxProps = {
  additionalComponent?: React.ReactNode;
  clusterMaxZoom?: number;
  clusterRadius?: number;
  containerId?: string;
  controlBottomLeft?: React.ReactNode;
  controlTopRight?: React.ReactNode;
  controlTopLeft?: React.ReactNode;
  cursorInteract?: MapCursor;
  cursorMap?: MapCursor;
  disableDoubleClickZoom?: boolean;
  disableZoom?: boolean;
  drawerOpen?: boolean; // Used to trigger resize
  drawerSize?: MapDrawerSize; // Used to trigger resize
  fillContainerHeight?: boolean;
  hideFullScreenControl?: boolean;
  hideMapViewStyleControl?: boolean;
  hideZoomControl?: boolean;
  highlightGroups?: MapHighlightGroup[];
  initialViewState?: {
    latitude?: number;
    longitude?: number;
    zoom?: number;
  };
  layers?: MapLayer[];
  mapId: string;
  mapImageUrls?: string[];
  mapRef: MutableRefObject<MapRef | null>;
  mapViewStyle: MapViewStyle;
  markerGroups?: MapMarkerGroup[];
  nameTags?: MapNameTag[];
  onClickCanvas?: (event: MapMouseEvent) => void;
  onMapLoad?: () => void;
  onMapMove?: (view: ViewStateChangeEvent) => void;
  onMouseMove?: (event: MapMouseEvent) => void;
  onTokenExpired?: () => void;
  setMapViewStyle: (style: MapViewStyle) => void;
  token: string;
};

const MapBox = (props: MapBoxProps): JSX.Element | null => {
  const {
    additionalComponent,
    clusterMaxZoom,
    clusterRadius,
    containerId,
    controlBottomLeft,
    controlTopRight,
    controlTopLeft,
    cursorInteract,
    cursorMap,
    disableDoubleClickZoom,
    disableZoom,
    drawerOpen,
    drawerSize,
    fillContainerHeight,
    layers: featureGroups,
    hideFullScreenControl,
    hideMapViewStyleControl,
    hideZoomControl,
    highlightGroups,
    initialViewState,
    mapId,
    mapImageUrls,
    mapRef,
    mapViewStyle,
    markerGroups,
    nameTags,
    onClickCanvas,
    onMapLoad,
    onMapMove,
    onMouseMove,
    onTokenExpired,
    setMapViewStyle,
    token,
  } = props;
  const theme = useTheme();
  const { isDesktop } = useDeviceInfo();
  const [cursor, setCursor] = useState<MapCursor>('auto');
  const [hoverFeatureId, setHoverFeatureId] = useState<string>();
  const [focused, setFocused] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number | undefined>(undefined);

  const loadImages = useCallback(
    (map: MapRef) => {
      mapImageUrls?.forEach((url) => {
        if (!map.hasImage(url)) {
          map.loadImage(url, (_error, image) => {
            if (image) {
              map.addImage(url, image, { sdf: true });
            }
          });
        }
      });
    },
    [mapImageUrls]
  );

  const mapRefCallback = useCallback(
    (map: MapRef | null) => {
      if (map !== null) {
        mapRef.current = map;
        loadImages(map);
        onMapLoad?.();

        const mbMap = map.getMap();
        // Seed the zoom so labels and marker clusters, which are laid out in screen space, can be
        // placed on the first paint instead of only once the map settles.
        setZoom(mbMap.getZoom());

        // The map reaches idle on its opening view, which is usually the whole world: the camera
        // only moves to the data once that has loaded. Clearing the attribute whenever the camera
        // starts moving keeps it meaning "settled on what is on screen now" rather than "has been
        // idle at some point", which is what a screenshot needs to wait for.
        mbMap.on('movestart', () => {
          map.getContainer().removeAttribute('data-map-idle');
        });

        mbMap.on('idle', () => {
          map.getContainer().setAttribute('data-map-idle', 'true');
          setZoom(mbMap.getZoom());
        });

        mbMap.on('style.load', () => {
          loadImages(map);
        });
      }
    },
    [loadImages, mapRef, onMapLoad]
  );

  const onMove = useCallback(
    (view: ViewStateChangeEvent) => {
      // Track the zoom so markers recluster live as the user zooms. setZoom is a no-op when the
      // value is unchanged, so panning (which keeps zoom constant) does not trigger reclustering.
      setZoom(view.viewState.zoom);
      onMapMove?.(view);
    },
    [onMapMove]
  );

  const clusterMarkers = useCallback(
    (
      map: MapRef | null,
      markers: MapMarker[],
      onClusterClick?: MapMarkerGroup['onClusterClick']
    ): MapMarkerCluster[] => {
      if (!map) {
        return [];
      }

      const filteredMarkers = markers.filter(
        (marker) =>
          marker.latitude >= -90 && marker.latitude <= 90 && marker.longitude >= -180 && marker.longitude < 180
      );

      const visited = new Set<string>();
      const markerPixels: Record<string, Point> = {};
      filteredMarkers.forEach((marker) => {
        markerPixels[marker.id] = map.project({
          lat: marker.latitude,
          lon: marker.longitude,
        });
      });

      const clusters: MapMarker[][] = [];

      filteredMarkers.forEach((marker, idx) => {
        if (!visited.has(marker.id)) {
          const cluster = [marker];
          filteredMarkers.slice(idx + 1).forEach((otherMarker) => {
            if (!visited.has(otherMarker.id)) {
              const dx = markerPixels[marker.id].x - markerPixels[otherMarker.id].x;
              const dy = markerPixels[marker.id].y - markerPixels[otherMarker.id].y;
              const dist = Math.sqrt(dx * dx + dy * dy);

              if (dist <= (clusterRadius ?? 40)) {
                cluster.push(otherMarker);
                visited.add(otherMarker.id);
              }
            }
          });
          clusters.push(cluster);
        }
      });

      return clusters.map((clusteredMarkers: MapMarker[]): MapMarkerCluster => {
        const latSum = clusteredMarkers.reduce((sum, marker) => sum + marker.latitude, 0);
        const lngSum = clusteredMarkers.reduce((sum, marker) => sum + marker.longitude, 0);
        const latAvg = latSum / clusteredMarkers.length;
        const lngAvg = lngSum / clusteredMarkers.length;

        const selected = clusteredMarkers.some((marker) => marker.selected);
        return {
          latitude: latAvg,
          longitude: lngAvg,
          markers: clusteredMarkers,
          onClick: onClusterClick ? (anchor) => onClusterClick(clusteredMarkers, anchor) : undefined,
          selected,
          size: clusteredMarkers.length,
        };
      });
    },
    [clusterRadius]
  );

  // Find all layers with at least some clickable elements
  const interactiveLayerIds = useMemo(() => {
    return featureGroups?.map((group) => group.layerId);
  }, [featureGroups]);

  const geojson = useMemo((): FeatureCollection | undefined => {
    const features = featureGroups
      ?.filter((group) => group.visible)
      .flatMap((group) => {
        return group.features.map((feature): Feature => {
          const properties: MapProperties = {
            id: feature.featureId,
            clickable: feature.onClick !== undefined,
            dashedBorder: feature.dashedBorder ?? false,
            layerFeatureId: `${group.layerId}/${feature.featureId}`,
            layerId: group.layerId,
            priority: feature.priority ?? 0,
            selected: feature.selected ?? false,
          };

          return {
            type: 'Feature',
            geometry: feature.geometry,
            properties,
          };
        });
      });

    return features
      ? {
          type: 'FeatureCollection',
          features,
        }
      : undefined;
  }, [featureGroups]);

  const { borderLayers, fillLayers } = useMemo(() => {
    // line-dasharray takes no data expression, so dashed borders need their own filtered layer.
    const _borderLayers = featureGroups?.flatMap((group) => {
      const groupFilter: FilterSpecification = ['==', ['get', 'layerId'], group.layerId];

      return [
        <Layer
          key={`${group.layerId}-border`}
          id={`${group.layerId}-border`}
          source={'mapData'}
          type='line'
          paint={{
            'line-color': group.style.borderColor,
            'line-width': 2,
          }}
          filter={['all', groupFilter, ['!=', ['get', 'dashedBorder'], true]]}
        />,
        <Layer
          key={`${group.layerId}-border-dashed`}
          id={`${group.layerId}-border-dashed`}
          source={'mapData'}
          type='line'
          paint={{
            'line-color': group.style.borderColor,
            'line-dasharray': [2, 2],
            'line-width': 2,
          }}
          filter={['all', groupFilter, ['==', ['get', 'dashedBorder'], true]]}
        />,
      ];
    });

    const _fillLayers = featureGroups?.flatMap((group) => {
      const opacity = Math.min(0.4, group.style.opacity ?? 0.2);
      const nonClickableOpacity = opacity * 0.5;
      const selectedOpacity = opacity * 2;
      const hoverOpacity = opacity * 1.5;
      const hoverAndSelectedOpacity = opacity * 2.5;

      const groupFilter: FilterSpecification = ['==', ['get', 'layerId'], group.layerId];

      const clickableFilter: FilterSpecification = ['==', ['get', 'clickable'], true];
      const notClickableFilter: FilterSpecification = ['==', ['get', 'clickable'], false];

      const selectedFilter: FilterSpecification = ['==', ['get', 'selected'], true];
      const notSelectedFilter: FilterSpecification = ['==', ['get', 'selected'], false];

      const hoverFilter: FilterSpecification = ['==', ['get', 'layerFeatureId'], hoverFeatureId ?? null];
      const notHoverFilter: FilterSpecification = ['!=', ['get', 'layerFeatureId'], hoverFeatureId ?? null];

      return [
        /* Base fill. This layer is clickable */
        <Layer
          key={group.layerId}
          id={group.layerId}
          source={'mapData'}
          type={'fill'}
          paint={{ 'fill-opacity': 0 }}
          filter={['all', groupFilter]}
        />,
        /* Fill for base layer */
        <Layer
          key={`${group.layerId}-unselected`}
          id={`${group.layerId}-unselected`}
          source={'mapData'}
          type={'fill'}
          paint={
            group.style.fillPatternUrl
              ? {
                  'fill-pattern': group.style.fillPatternUrl,
                  'fill-opacity': opacity,
                }
              : {
                  'fill-color': group.style.fillColor,
                  'fill-opacity': opacity,
                }
          }
          filter={['all', groupFilter, clickableFilter, notSelectedFilter, notHoverFilter]}
        />,
        <Layer
          key={`${group.layerId}-unselected-non-clickable`}
          id={`${group.layerId}-unselected-non-clickable`}
          source={'mapData'}
          type={'fill'}
          paint={
            group.style.fillPatternUrl
              ? {
                  'fill-pattern': group.style.fillPatternUrl,
                  'fill-opacity': nonClickableOpacity,
                }
              : {
                  'fill-color': group.style.fillColor,
                  'fill-opacity': nonClickableOpacity,
                }
          }
          filter={['all', groupFilter, notClickableFilter, notSelectedFilter, notHoverFilter]}
        />,
        /* Fill for seleced layer */
        <Layer
          key={`${group.layerId}-selected`}
          id={`${group.layerId}-selected`}
          slot={'bottom'}
          source={'mapData'}
          type={'fill'}
          paint={
            group.style.fillPatternUrl
              ? {
                  'fill-pattern': group.style.fillPatternUrl,
                  'fill-opacity': selectedOpacity,
                }
              : {
                  'fill-color': group.style.fillColor,
                  'fill-opacity': selectedOpacity,
                }
          }
          filter={['all', groupFilter, selectedFilter, notHoverFilter]}
        />,
        /* Fill for hover layer */
        <Layer
          key={`${group.layerId}-hover`}
          id={`${group.layerId}-hover`}
          source={'mapData'}
          type={'fill'}
          paint={
            group.style.fillPatternUrl
              ? {
                  'fill-pattern': group.style.fillPatternUrl,
                  'fill-opacity': hoverOpacity,
                }
              : {
                  'fill-color': group.style.fillColor,
                  'fill-opacity': hoverOpacity,
                }
          }
          filter={['all', groupFilter, hoverFilter, notSelectedFilter]}
        />,
        /* Fill for hover and selected layer */
        <Layer
          key={`${group.layerId}-selected-hover`}
          id={`${group.layerId}-selected-hover`}
          source={'mapData'}
          type={'fill'}
          paint={
            group.style.fillPatternUrl
              ? {
                  'fill-pattern': group.style.fillPatternUrl,
                  'fill-opacity': hoverAndSelectedOpacity,
                }
              : {
                  'fill-color': group.style.fillColor,
                  'fill-opacity': hoverAndSelectedOpacity,
                }
          }
          filter={['all', groupFilter, hoverFilter, selectedFilter]}
        />,
      ];
    });

    return {
      borderLayers: _borderLayers ?? [],
      fillLayers: _fillLayers ?? [],
    };
  }, [featureGroups, hoverFeatureId]);

  const highlightLayers = useMemo(() => {
    return (
      highlightGroups?.flatMap((group) => {
        if (!group.visible) {
          return [];
        }
        return group.highlights
          .map((highlight, index) => {
            const highlightFeatureIds = highlight.featureIds.map(({ layerId, featureId }) => `${layerId}/${featureId}`);

            if (highlightFeatureIds.length) {
              return (
                <Layer
                  key={`highlight-${group.highlightId}-${index}`}
                  id={`highlight-${group.highlightId}-${index}`}
                  source={'mapData'}
                  type={'fill'}
                  paint={
                    highlight.style.fillPatternUrl
                      ? {
                          'fill-pattern': highlight.style.fillPatternUrl,
                          'fill-opacity': highlight.style.opacity ?? 0.5,
                        }
                      : {
                          'fill-color': highlight.style.fillColor,
                          'fill-opacity': highlight.style.opacity ?? 0.5,
                        }
                  }
                  filter={[
                    'all',
                    ['has', 'layerFeatureId'],
                    ['match', ['get', 'layerFeatureId'], highlightFeatureIds, true, false],
                  ]}
                />
              );
            }
          })
          .filter((layer): layer is JSX.Element => layer !== undefined);
      }) ?? []
    );
  }, [highlightGroups]);

  const onMarkerClick = useCallback(
    (marker: MapMarker) => (event: MarkerEvent<MouseEvent>) => {
      marker.onClick?.();
      event.originalEvent.stopPropagation();
    },
    []
  );

  const onMarkerClusterClick = useCallback(
    (cluster: MapMarkerCluster) => (event: MarkerEvent<MouseEvent>) => {
      event.originalEvent.stopPropagation();
      const map = mapRef.current;
      if (!map) {
        return;
      }

      // First click on a not-yet-selected cluster opens the paginated drawer.
      if (cluster.onClick && !cluster.selected) {
        cluster.onClick(event.target.getElement());
        return;
      }

      // Second click (cluster already selected) or a cluster with no drawer
      // handler: fit the map to just this cluster's markers so they spread apart.
      const bounds = getBoundingBoxFromPoints(
        cluster.markers.map((marker) => ({ lat: marker.latitude, lng: marker.longitude }))
      );
      if (isBoundsValid(bounds)) {
        map.fitBounds(
          [
            { lat: bounds.minLat, lng: bounds.minLng },
            { lat: bounds.maxLat, lng: bounds.maxLng },
          ],
          {
            maxZoom: clusterMaxZoom,
            padding: 50,
            duration: 500,
          }
        );
      }
    },
    [clusterMaxZoom, mapRef]
  );

  const markersComponents = useMemo(() => {
    /* eslint-disable react-hooks/refs */
    const map = mapRef.current;
    // `zoom` is read here so the clusters recompute whenever the map is zoomed: cluster membership
    // is derived from the on-screen pixel distance between markers, which only changes with zoom.
    if (!map || zoom === undefined) {
      return [];
    }

    return markerGroups?.flatMap((markerGroup) => {
      if (!markerGroup.visible) {
        return [];
      }

      const clusteredMarkers = clusterMarkers(map, markerGroup.markers, markerGroup.onClusterClick);

      return clusteredMarkers.map((cluster, i) => {
        if (cluster.size === 1) {
          const marker = cluster.markers[0];

          return (
            <Marker
              className='map-marker'
              key={`group-${markerGroup.markerGroupId}-marker-${i}`}
              longitude={cluster.longitude}
              latitude={cluster.latitude}
              anchor='center'
              onClick={onMarkerClick(marker)}
              style={{ backgroundColor: marker.selected ? markerGroup.style.iconColor : theme.palette.TwClrBg }}
            >
              <Icon
                fillColor={marker.selected ? theme.palette.TwClrBg : markerGroup.style.iconColor}
                name={markerGroup.style.iconName}
                size={'small'}
              />
            </Marker>
          );
        } else if (cluster.size > 1) {
          return (
            <Marker
              className='map-marker map-marker--cluster'
              key={`group-${markerGroup.markerGroupId}-marker-cluster-${i}`}
              longitude={cluster.longitude}
              latitude={cluster.latitude}
              anchor='center'
              onClick={onMarkerClusterClick(cluster)}
              style={{ backgroundColor: cluster.selected ? markerGroup.style.iconColor : theme.palette.TwClrBg }}
            >
              <p className='count'>{cluster.size}</p>
              <Icon
                fillColor={cluster.selected ? theme.palette.TwClrBg : markerGroup.style.iconColor}
                name={markerGroup.style.iconName}
                size={'small'}
              />
            </Marker>
          );
        }
      });
    });
    /* eslint-enable react-hooks/refs */
  }, [clusterMarkers, markerGroups, mapRef, onMarkerClick, onMarkerClusterClick, theme, zoom]);

  // One label per feature rather than one per polygon part: a feature whose boundary is split into
  // many pieces used to repeat its name on each of them, which made a site look like it had far
  // more strata than it does.
  const labels = useMemo((): MapLabel[] => {
    const featureLabels =
      featureGroups
        ?.filter((group) => group.visible)
        .flatMap((group) =>
          group.features.flatMap((feature): MapLabel[] => {
            if (!feature.label) {
              return [];
            }
            const placement = getLabelPlacement(feature.geometry.coordinates);
            if (!placement) {
              return [];
            }
            return [
              {
                area: placement.area,
                id: `${group.layerId}/${feature.featureId}`,
                label: feature.label,
                latitude: placement.lat,
                longitude: placement.lng,
                variant: 'feature',
              },
            ];
          })
        ) ?? [];

    const siteLabels =
      nameTags?.map((nameTag, index): MapLabel => ({
        area: Infinity,
        id: `name-tag-${index}`,
        label: nameTag.label,
        latitude: nameTag.latitude,
        longitude: nameTag.longitude,
        onClick: nameTag.onClick,
        variant: 'name',
      })) ?? [];

    // Site names win any contest for space, then the labels of the largest features.
    return [...siteLabels, ...featureLabels.sort((a, b) => b.area - a.area)];
  }, [featureGroups, nameTags]);

  const labelMarkers = useMemo(() => {
    /* eslint-disable react-hooks/refs */
    const map = mapRef.current;
    // `zoom` is read here so labels are laid out again whenever the map is zoomed: panning moves
    // every label by the same amount, so it cannot change which of them overlap.
    if (!map || zoom === undefined) {
      return [];
    }

    const placed: { bottom: number; left: number; right: number; top: number }[] = [];

    return labels.flatMap((mapLabel) => {
      const { charWidth, height, padding } = LABEL_METRICS[mapLabel.variant];
      const { x, y } = map.project({ lat: mapLabel.latitude, lon: mapLabel.longitude });
      const halfWidth = (mapLabel.label.length * charWidth + padding) / 2;
      const halfHeight = height / 2;
      const box = { bottom: y + halfHeight, left: x - halfWidth, right: x + halfWidth, top: y - halfHeight };

      const overlaps = placed.some(
        (other) => box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top
      );
      if (overlaps) {
        return [];
      }
      placed.push(box);

      const isName = mapLabel.variant === 'name';

      return [
        <Marker
          key={`map-label-${mapLabel.id}`}
          longitude={mapLabel.longitude}
          latitude={mapLabel.latitude}
          anchor='center'
          // Labels that do nothing let clicks through to the feature they sit on.
          style={{ cursor: mapLabel.onClick ? 'pointer' : 'auto', pointerEvents: mapLabel.onClick ? 'auto' : 'none' }}
          onClick={mapLabel.onClick}
        >
          <div
            style={{
              background: isName ? 'rgba(255, 255, 255, 0.6)' : 'rgba(255, 255, 255, 0.75)',
              padding: isName ? '8px 16px' : '2px 6px',
              borderRadius: isName ? '8px' : '4px',
            }}
          >
            <Typography
              sx={{
                color: theme.palette.TwClrBaseBlack,
                fontSize: isName ? '16px' : '12px',
                fontWeight: isName ? 400 : 600,
                lineHeight: isName ? '24px' : '16px',
                whiteSpace: 'nowrap',
              }}
            >
              {mapLabel.label}
            </Typography>
          </div>
        </Marker>,
      ];
    });
    /* eslint-enable react-hooks/refs */
  }, [labels, mapRef, theme, zoom]);

  const onMouseMoveCallback = useCallback(
    (event: MapMouseEvent) => {
      onMouseMove?.(event);
      if (event.features && event.features.length) {
        const properties = event.features
          .map((feature) => feature.properties)
          .filter(
            (featureProperties): featureProperties is MapProperties =>
              featureProperties &&
              featureProperties.id !== undefined &&
              featureProperties.priority !== undefined &&
              featureProperties.clickable
          );

        if (properties.length) {
          const topPriorityFeature = properties.reduce((top, current) => {
            return current.priority > top.priority ? current : top;
          }, properties[0]);

          setCursor(cursorInteract ?? 'pointer');
          setHoverFeatureId(topPriorityFeature.layerFeatureId);

          return;
        } else {
          setCursor('auto');
        }
      }
      setHoverFeatureId(undefined);
    },
    [cursorInteract, onMouseMove]
  );

  useEffect(() => {
    if (!mapRef.current) {
      return;
    }
    const observer = new ResizeObserver(() => {
      try {
        mapRef.current?.resize();
      } catch {
        // Mapbox's internal transform may briefly be undefined while the style is
        // being swapped (e.g. when changing planting sites). Calling resize() in
        // that window throws "Cannot set properties of undefined (setting 'width')".
        // The next render cycle will resize correctly, so swallow the error.
      }
    });
    observer.observe(mapRef.current.getContainer());

    return () => observer.disconnect();
  }, [mapRef]);

  useEffect(() => {
    if (!mapRef.current) {
      return;
    }

    try {
      mapRef.current.resize();
    } catch {
      // See note on the ResizeObserver effect above: Mapbox can throw if its
      // internal transform is mid-swap when resize() runs.
    }
  }, [drawerOpen, drawerSize, mapRef]);

  // Handle clicks outside the map to unfocus
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (mapRef.current && !mapRef.current.getContainer().contains(event.target as Node)) {
        setFocused(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [mapRef]);

  // Hovering interactive layers
  const onMouseEnter = useCallback(
    (event: MapMouseEvent) => {
      if (event.features?.length) {
        const clickable = event.features
          .map((feature) => feature.properties)
          .some(
            (featureProperties): featureProperties is MapProperties =>
              featureProperties &&
              featureProperties.id !== undefined &&
              featureProperties.priority !== undefined &&
              featureProperties.clickable
          );
        if (clickable) {
          setCursor(cursorInteract ?? 'pointer');
          return;
        }
      }
      setCursor('auto');
    },
    [cursorInteract]
  );
  const onMouseLeave = useCallback(() => setCursor('auto'), []);

  // Entering and exiting canvases
  const onMouseOver = useCallback(() => setCursor(cursorMap ?? 'auto'), [cursorMap]);
  const onMouseOut = useCallback(() => setCursor('auto'), []);

  // On layer click
  const onMapClick = useCallback(
    (event: MapMouseEvent) => {
      // Focus the map on any click
      setFocused(true);

      if (featureGroups && event.features?.length) {
        const properties = event.features
          .map((feature) => feature.properties)
          .filter(
            (featureProperties): featureProperties is MapProperties =>
              featureProperties &&
              featureProperties.id !== undefined &&
              featureProperties.priority !== undefined &&
              featureProperties.clickable
          );

        if (properties.length) {
          const topPriorityFeature = properties.reduce((top, current) => {
            return current.priority > top.priority ? current : top;
          }, properties[0]);

          const clickedItem = featureGroups
            .find((group) => group.layerId === topPriorityFeature.layerId)
            ?.features.find((feature) => feature.featureId === `${topPriorityFeature.id}`);
          if (clickedItem && clickedItem.onClick) {
            clickedItem.onClick(event);

            return;
          }
        }
        // If feature not clickable or not handled, fall through to canvas
      }

      if (onClickCanvas !== undefined) {
        onClickCanvas(event);
      }
    },
    [featureGroups, onClickCanvas]
  );

  const onMapError = useCallback(
    (event: any) => {
      if (event?.error?.status === 401) {
        // eslint-disable-next-line no-console
        console.error('Mapbox token expired');
        if (onTokenExpired) {
          onTokenExpired();
        }
      }
    },
    [onTokenExpired]
  );

  const orderedLayerIds = useMemo(() => {
    return [
      ...fillLayers.map((layer) => layer.props.id),
      ...highlightLayers.map((layer) => layer.props.id),
      ...borderLayers.map((layer) => layer.props.id),
    ] as string[];
  }, [borderLayers, fillLayers, highlightLayers]);

  useMaintainLayerOrder(mapRef, orderedLayerIds);

  if (!token) {
    return (
      <Box sx={{ display: 'flex', flexGrow: 1, height: '100%', margin: 'auto' }}>
        <CircularProgress sx={{ margin: 'auto' }} />
      </Box>
    );
  }

  return (
    <Map
      key={mapId}
      attributionControl={false}
      cursor={cursor}
      doubleClickZoom={!disableZoom && !disableDoubleClickZoom}
      interactiveLayerIds={interactiveLayerIds}
      initialViewState={initialViewState}
      mapboxAccessToken={token}
      mapStyle={stylesUrl[mapViewStyle]}
      ref={mapRefCallback}
      scrollZoom={!disableZoom && focused}
      style={{
        // Keeps the controls' and markers' z-indexes inside the map, under page menus that open over it.
        isolation: 'isolate',
        width: 'auto',
        height: isDesktop || fillContainerHeight ? 'auto' : '80vh',
        flexGrow: isDesktop || fillContainerHeight ? 1 : undefined,
      }}
      onClick={onMapClick}
      onError={onMapError}
      onMove={onMove}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onMouseOver={onMouseOver}
      onMouseOut={onMouseOut}
      onMouseMove={onMouseMoveCallback}
      onZoom={onMove}
    >
      {isDesktop && !hideFullScreenControl && <FullscreenControl position='top-left' containerId={containerId} />}
      {!hideZoomControl && (
        <NavigationControl
          showCompass={false}
          style={{
            marginRight: theme.spacing(2),
            marginBottom: theme.spacing(2),
          }}
          position='bottom-right'
        />
      )}
      {!hideMapViewStyleControl && (
        <MapViewStyleControl containerId={containerId} mapViewStyle={mapViewStyle} setMapViewStyle={setMapViewStyle} />
      )}
      {controlTopLeft && (
        <Box
          sx={{
            height: 'max-content',
            position: 'absolute',
            left: '136px',
            top: '10px',
            width: 'max-content',
            zIndex: 1000,
          }}
        >
          {controlTopLeft}
        </Box>
      )}
      {controlTopRight && (
        <Box
          sx={{
            height: 'max-content',
            position: 'absolute',
            right: theme.spacing(2),
            top: theme.spacing(2),
            width: 'max-content',
            zIndex: 1000,
          }}
        >
          {controlTopRight}
        </Box>
      )}
      {controlBottomLeft && (
        <Box
          style={{
            height: 'max-content',
            position: 'absolute',
            left: theme.spacing(2),
            bottom: theme.spacing(4),
            width: 'max-content',
            zIndex: 1000,
          }}
        >
          {controlBottomLeft}
        </Box>
      )}
      {geojson && (
        <Source id='mapData' type='geojson' data={geojson}>
          {fillLayers}
          {highlightLayers}
          {borderLayers}
        </Source>
      )}
      {markersComponents}
      {labelMarkers}
      {additionalComponent}
    </Map>
  );
};

export default MapBox;
