import { IconName } from '@terraware/web-components';
import { MultiPolygon } from 'geojson';
import { MapMouseEvent } from 'mapbox-gl';

export type MapBounds = { minLat: number; minLng: number; maxLat: number; maxLng: number };

export type MapPoint = { lat: number; lng: number };

export type MapViewState = { latitude: number; longitude: number; zoom: number };

// A point to anchor a label at, plus the area of the polygon part it was derived from.
export type MapLabelPlacement = MapPoint & { area: number };

/**
 * Properties class for GeoJson, with a few reserved object defined.
 */
export type MapProperties = {
  id: string;
  clickable: boolean;
  layerFeatureId: string; // combining layer + feautre ID
  layerId: string; // determines which style to apply
  priority: number;
  [name: string]: any;
};

export type MapLayerFeatureId = {
  layerId: string;
  featureId: string;
};

export type MapCursor = 'auto' | 'crosshair' | 'default' | 'pointer' | 'grab';

export type MapIconComponentStyle = {
  iconColor: string;
  iconName: IconName;
  type: 'icon';
};

export type MapFillComponentStyle = {
  borderColor?: string;
  fillColor?: string;
  fillPatternUrl?: string;
  opacity?: number;
  type: 'fill';
};

// Each layer item will become a feature, with a property of id.
export type MapLayerFeature = {
  dashedBorder?: boolean;
  featureId: string;
  geometry: MultiPolygon;
  label?: string;
  onClick?: (event: MapMouseEvent) => void;
  priority?: number; // Items with higher priority will be clicked first
  selected?: boolean;
};

// Each layer will become a set of features that have the same type.
export type MapLayer = {
  disabled?: boolean;
  features: MapLayerFeature[];
  layerId: string;
  style: MapFillComponentStyle;
  visible: boolean;
};

type MapHighlight = {
  featureIds: MapLayerFeatureId[];
  style: MapFillComponentStyle;
};

// Additional shading/annotations for map entities
export type MapHighlightGroup = {
  highlightId: string;
  highlights: MapHighlight[];
  visible: boolean;
};

export type MapMarker = {
  id: string; // Must be unique
  latitude: number;
  longitude: number;
  onClick?: () => void;
  selected?: boolean;
  properties?: { [k: string]: any };
};

export type MapMarkerCluster = {
  latitude: number;
  longitude: number;
  markers: MapMarker[];
  onClick?: (anchor: HTMLElement) => void;
  selected?: boolean;
  size: number;
};

export type MapMarkerGroup = {
  disabled?: boolean;
  markers: MapMarker[];
  markerGroupId: string;
  onClusterClick?: (markers: MapMarker[], anchor: HTMLElement) => void;
  style: MapIconComponentStyle;
  visible: boolean;
};

export type MapNameTag = {
  label: string;
  longitude: number;
  latitude: number;
  onClick?: () => void;
};

// A single label placed on the map. 'name' tags are the prominent site names; 'feature' labels
// name an individual stratum, substratum or monitoring plot.
export type MapLabel = {
  area: number;
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  onClick?: () => void;
  variant: 'feature' | 'name';
};

export type MapViewStyle = 'Outdoors' | 'Satellite' | 'Light' | 'Dark' | 'Streets';
export const MapViewStyles: MapViewStyle[] = ['Outdoors', 'Satellite', 'Light', 'Dark', 'Streets'];

export const stylesUrl: Record<MapViewStyle, string> = {
  Outdoors: 'mapbox://styles/mapbox/outdoors-v12?optimize=true',
  Satellite: 'mapbox://styles/mapbox/satellite-streets-v12?optimize=true',
  Streets: 'mapbox://styles/mapbox/streets-v12?optimize=true',
  Light: 'mapbox://styles/mapbox/light-v11?optimize=true',
  Dark: 'mapbox://styles/mapbox/dark-v11?optimize=true',
};
