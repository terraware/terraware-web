import { baseApi as api } from '../baseApi';

const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    listObservations: build.query<ListObservationsApiResponse, ListObservationsApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations`,
        params: {
          organizationId: queryArg.organizationId,
          plantingSiteId: queryArg.plantingSiteId,
          isAdHoc: queryArg.isAdHoc,
          observationType: queryArg.observationType,
        },
      }),
    }),
    scheduleObservation: build.mutation<ScheduleObservationApiResponse, ScheduleObservationApiArg>({
      query: (queryArg) => ({ url: `/api/v1/tracking/observations`, method: 'POST', body: queryArg }),
    }),
    completeAdHocObservation: build.mutation<CompleteAdHocObservationApiResponse, CompleteAdHocObservationApiArg>({
      query: (queryArg) => ({ url: `/api/v1/tracking/observations/adHoc`, method: 'POST', body: queryArg }),
    }),
    listObservationResults: build.query<ListObservationResultsApiResponse, ListObservationResultsApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/results`,
        params: {
          organizationId: queryArg.organizationId,
          plantingSiteId: queryArg.plantingSiteId,
          depth: queryArg.depth,
          state: queryArg.state,
          limit: queryArg.limit,
          isAdHoc: queryArg.isAdHoc,
        },
      }),
    }),
    getObservationStats: build.query<GetObservationStatsApiResponse, GetObservationStatsApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/results/stats`,
        params: {
          plantingSiteId: queryArg.plantingSiteId,
          projectId: queryArg.projectId,
        },
      }),
    }),
    getObservation: build.query<GetObservationApiResponse, GetObservationApiArg>({
      query: (queryArg) => ({ url: `/api/v1/tracking/observations/${queryArg}` }),
    }),
    rescheduleObservation: build.mutation<RescheduleObservationApiResponse, RescheduleObservationApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/${queryArg.observationId}`,
        method: 'PUT',
        body: queryArg.rescheduleObservationRequestPayload,
      }),
    }),
    abandonObservation: build.mutation<AbandonObservationApiResponse, AbandonObservationApiArg>({
      query: (queryArg) => ({ url: `/api/v1/tracking/observations/${queryArg}/abandon`, method: 'POST' }),
    }),
    getObservationBirdnetResults: build.query<
      GetObservationBirdnetResultsApiResponse,
      GetObservationBirdnetResultsApiArg
    >({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/${queryArg.observationId}/birdnet`,
        params: {
          monitoringPlotId: queryArg.monitoringPlotId,
          fileId: queryArg.fileId,
        },
      }),
    }),
    mergeOtherSpecies: build.mutation<MergeOtherSpeciesApiResponse, MergeOtherSpeciesApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/${queryArg.observationId}/mergeOtherSpecies`,
        method: 'POST',
        body: queryArg.mergeOtherSpeciesRequestPayload,
      }),
    }),
    listAssignedPlots: build.query<ListAssignedPlotsApiResponse, ListAssignedPlotsApiArg>({
      query: (queryArg) => ({ url: `/api/v1/tracking/observations/${queryArg}/plots` }),
    }),
    getOneAssignedPlot: build.query<GetOneAssignedPlotApiResponse, GetOneAssignedPlotApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/${queryArg.observationId}/plots/${queryArg.plotId}`,
      }),
    }),
    updateCompletedObservationPlot: build.mutation<
      UpdateCompletedObservationPlotApiResponse,
      UpdateCompletedObservationPlotApiArg
    >({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/${queryArg.observationId}/plots/${queryArg.plotId}`,
        method: 'PATCH',
        body: queryArg.updateObservationRequestPayload,
      }),
    }),
    completePlotObservation: build.mutation<CompletePlotObservationApiResponse, CompletePlotObservationApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/${queryArg.observationId}/plots/${queryArg.plotId}`,
        method: 'POST',
        body: queryArg.completePlotObservationRequestPayload,
      }),
    }),
    updatePlotObservation: build.mutation<UpdatePlotObservationApiResponse, UpdatePlotObservationApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/${queryArg.observationId}/plots/${queryArg.plotId}`,
        method: 'PUT',
        body: queryArg.updatePlotObservationRequestPayload,
      }),
    }),
    claimMonitoringPlot: build.mutation<ClaimMonitoringPlotApiResponse, ClaimMonitoringPlotApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/${queryArg.observationId}/plots/${queryArg.plotId}/claim`,
        method: 'POST',
      }),
    }),
    getObservationMediaFile: build.query<GetObservationMediaFileApiResponse, GetObservationMediaFileApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/${queryArg.observationId}/plots/${queryArg.plotId}/media/${queryArg.fileId}`,
      }),
    }),
    getObservationMediaStream: build.query<GetObservationMediaStreamApiResponse, GetObservationMediaStreamApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/${queryArg.observationId}/plots/${queryArg.plotId}/media/${queryArg.fileId}/stream`,
      }),
    }),
    uploadOtherPlotMedia: build.mutation<UploadOtherPlotMediaApiResponse, UploadOtherPlotMediaApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/${queryArg.observationId}/plots/${queryArg.plotId}/otherMedia`,
        method: 'POST',
        body: queryArg.body,
        params: {
          caption: queryArg.caption,
          fileBatchId: queryArg.fileBatchId,
          isOriginal: queryArg.isOriginal,
          position: queryArg.position,
          type: queryArg['type'],
        },
      }),
    }),
    uploadPlotPhoto: build.mutation<UploadPlotPhotoApiResponse, UploadPlotPhotoApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/${queryArg.observationId}/plots/${queryArg.plotId}/photos`,
        method: 'POST',
        body: queryArg.body,
      }),
    }),
    deletePlotPhoto: build.mutation<DeletePlotPhotoApiResponse, DeletePlotPhotoApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/${queryArg.observationId}/plots/${queryArg.plotId}/photos/${queryArg.fileId}`,
        method: 'DELETE',
      }),
    }),
    getPlotPhoto: build.query<GetPlotPhotoApiResponse, GetPlotPhotoApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/${queryArg.observationId}/plots/${queryArg.plotId}/photos/${queryArg.fileId}`,
        params: {
          maxWidth: queryArg.maxWidth,
          maxHeight: queryArg.maxHeight,
        },
      }),
    }),
    updatePlotPhoto: build.mutation<UpdatePlotPhotoApiResponse, UpdatePlotPhotoApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/${queryArg.observationId}/plots/${queryArg.plotId}/photos/${queryArg.fileId}`,
        method: 'PUT',
        body: queryArg.updatePlotPhotoRequestPayload,
      }),
    }),
    releaseMonitoringPlot: build.mutation<ReleaseMonitoringPlotApiResponse, ReleaseMonitoringPlotApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/${queryArg.observationId}/plots/${queryArg.plotId}/release`,
        method: 'POST',
      }),
    }),
    replaceObservationPlot: build.mutation<ReplaceObservationPlotApiResponse, ReplaceObservationPlotApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/${queryArg.observationId}/plots/${queryArg.plotId}/replace`,
        method: 'POST',
        body: queryArg.replaceObservationPlotRequestPayload,
      }),
    }),
    previewReplaceObservationPlot: build.mutation<
      PreviewReplaceObservationPlotApiResponse,
      PreviewReplaceObservationPlotApiArg
    >({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/${queryArg.observationId}/plots/${queryArg.plotId}/replace/preview`,
        method: 'POST',
        body: queryArg.previewReplaceObservationPlotRequestPayload,
      }),
    }),
    getObservationResults: build.query<GetObservationResultsApiResponse, GetObservationResultsApiArg>({
      query: (queryArg) => ({
        url: `/api/v1/tracking/observations/${queryArg.observationId}/results`,
        params: {
          depth: queryArg.depth,
        },
      }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as api };
export type ListObservationsApiResponse = /** status 200 OK */ ListObservationsResponsePayload;
export type ListObservationsApiArg = {
  /** Limit results to observations of planting sites in a specific organization. Ignored if plantingSiteId is specified. */
  organizationId?: number;
  /** Limit results to observations of a specific planting site. Required if organizationId is not specified. */
  plantingSiteId?: number;
  /** If true, return ad-hoc observations instead of scheduled ones. */
  isAdHoc?: boolean;
  observationType?: ('Monitoring' | 'Biomass Measurements' | 'Baseline Survey')[];
};
export type ScheduleObservationApiResponse = /** status 200 OK */ ScheduleObservationResponsePayload;
export type ScheduleObservationApiArg = ScheduleObservationRequestPayload;
export type CompleteAdHocObservationApiResponse = /** status 200 OK */ CompleteAdHocObservationResponsePayload;
export type CompleteAdHocObservationApiArg = CompleteAdHocObservationRequestPayload;
export type ListObservationResultsApiResponse = /** status 200 OK */ ListObservationResultsResponsePayload;
export type ListObservationResultsApiArg = {
  organizationId?: number;
  plantingSiteId?: number;
  depth?: 'Site' | 'Stratum' | 'Substratum' | 'Plot' | 'Plant';
  state?: ('Upcoming' | 'InProgress' | 'Completed' | 'Overdue' | 'Abandoned')[];
  /** Maximum number of results to return. Results are always returned in order of completion time, newest first, so setting this to 1 will return the results of the most recently completed observation. */
  limit?: number;
  /** If true, return results of ad-hoc observations instead of scheduled ones. */
  isAdHoc?: boolean;
};
export type GetObservationStatsApiResponse = /** status 200 OK */ GetObservationStatsResponsePayload;
export type GetObservationStatsApiArg = {
  /** Limit results to a single planting site. */
  plantingSiteId?: number;
  /** Limit results to the planting sites of a project. Ignored if plantingSiteId is specified. */
  projectId?: number;
};
export type GetObservationApiResponse = /** status 200 OK */ GetObservationResponsePayload;
export type GetObservationApiArg = number;
export type RescheduleObservationApiResponse = /** status 200 OK */ SimpleSuccessResponsePayload;
export type RescheduleObservationApiArg = {
  observationId: number;
  rescheduleObservationRequestPayload: RescheduleObservationRequestPayload;
};
export type AbandonObservationApiResponse =
  /** status 200 The requested operation succeeded. */ SimpleSuccessResponsePayload;
export type AbandonObservationApiArg = number;
export type GetObservationBirdnetResultsApiResponse =
  /** status 200 The requested operation succeeded. */ ListObservationBirdnetResultsResponsePayload;
export type GetObservationBirdnetResultsApiArg = {
  observationId: number;
  /** If present, only list results for this monitoring plot. */
  monitoringPlotId?: number;
  /** If present, only return information about the result for this video file. */
  fileId?: number;
};
export type MergeOtherSpeciesApiResponse = /** status 200 OK */ SimpleSuccessResponsePayload;
export type MergeOtherSpeciesApiArg = {
  observationId: number;
  mergeOtherSpeciesRequestPayload: MergeOtherSpeciesRequestPayload;
};
export type ListAssignedPlotsApiResponse = /** status 200 OK */ Blob;
export type ListAssignedPlotsApiArg = number;
export type GetOneAssignedPlotApiResponse = /** status 200 OK */ GetOneAssignedPlotResponsePayload;
export type GetOneAssignedPlotApiArg = {
  observationId: number;
  plotId: number;
};
export type UpdateCompletedObservationPlotApiResponse =
  /** status 200 The requested operation succeeded. */ SimpleSuccessResponsePayload;
export type UpdateCompletedObservationPlotApiArg = {
  observationId: number;
  plotId: number;
  updateObservationRequestPayload: UpdateObservationRequestPayload;
};
export type CompletePlotObservationApiResponse =
  /** status 200 The requested operation succeeded. */ SimpleSuccessResponsePayload;
export type CompletePlotObservationApiArg = {
  observationId: number;
  plotId: number;
  completePlotObservationRequestPayload: CompletePlotObservationRequestPayload;
};
export type UpdatePlotObservationApiResponse = /** status 200 OK */ SimpleSuccessResponsePayload;
export type UpdatePlotObservationApiArg = {
  observationId: number;
  plotId: number;
  updatePlotObservationRequestPayload: UpdatePlotObservationRequestPayload;
};
export type ClaimMonitoringPlotApiResponse =
  /** status 200 The requested operation succeeded. */ SimpleSuccessResponsePayload;
export type ClaimMonitoringPlotApiArg = {
  observationId: number;
  plotId: number;
};
export type GetObservationMediaFileApiResponse = /** status 200 The requested operation succeeded. */ Blob;
export type GetObservationMediaFileApiArg = {
  observationId: number;
  plotId: number;
  fileId: number;
};
export type GetObservationMediaStreamApiResponse =
  /** status 200 The requested operation succeeded. */ GetMuxStreamResponsePayload;
export type GetObservationMediaStreamApiArg = {
  observationId: number;
  plotId: number;
  fileId: number;
};
export type UploadOtherPlotMediaApiResponse =
  /** status 200 The requested operation succeeded. */ UploadPlotMediaResponsePayload;
export type UploadOtherPlotMediaApiArg = {
  observationId: number;
  plotId: number;
  caption?: string;
  fileBatchId?: number;
  isOriginal?: boolean;
  position?: 'SouthwestCorner' | 'SoutheastCorner' | 'NortheastCorner' | 'NorthwestCorner';
  type?: 'Plot' | 'Quadrat' | 'Soil' | 'Explanation';
  body: {
    file: Blob;
    payload: UploadPlotMediaRequestPayload;
  };
};
export type UploadPlotPhotoApiResponse =
  /** status 200 The requested operation succeeded. */ UploadPlotMediaResponsePayload;
export type UploadPlotPhotoApiArg = {
  observationId: number;
  plotId: number;
  body: {
    file: Blob;
    payload: UploadPlotPhotoRequestPayload;
  };
};
export type DeletePlotPhotoApiResponse =
  /** status 200 The requested operation succeeded. */ SimpleSuccessResponsePayload;
export type DeletePlotPhotoApiArg = {
  observationId: number;
  plotId: number;
  fileId: number;
};
export type GetPlotPhotoApiResponse = /** status 200 The photo was successfully retrieved. */ Blob;
export type GetPlotPhotoApiArg = {
  observationId: number;
  plotId: number;
  fileId: number;
  /** Maximum desired width in pixels. If neither this nor maxHeight is specified, the full-sized original image will be returned. If this is specified, an image no wider than this will be returned. The image may be narrower than this value if needed to preserve the aspect ratio of the original. */
  maxWidth?: number;
  /** Maximum desired height in pixels. If neither this nor maxWidth is specified, the full-sized original image will be returned. If this is specified, an image no taller than this will be returned. The image may be shorter than this value if needed to preserve the aspect ratio of the original. */
  maxHeight?: number;
};
export type UpdatePlotPhotoApiResponse =
  /** status 200 The requested operation succeeded. */ SimpleSuccessResponsePayload;
export type UpdatePlotPhotoApiArg = {
  observationId: number;
  plotId: number;
  fileId: number;
  updatePlotPhotoRequestPayload: UpdatePlotPhotoRequestPayload;
};
export type ReleaseMonitoringPlotApiResponse =
  /** status 200 The requested operation succeeded. */ SimpleSuccessResponsePayload;
export type ReleaseMonitoringPlotApiArg = {
  observationId: number;
  plotId: number;
};
export type ReplaceObservationPlotApiResponse =
  /** status 200 The requested operation succeeded. */ ReplaceObservationPlotResponsePayload;
export type ReplaceObservationPlotApiArg = {
  observationId: number;
  plotId: number;
  replaceObservationPlotRequestPayload: ReplaceObservationPlotRequestPayload;
};
export type PreviewReplaceObservationPlotApiResponse =
  /** status 200 The requested operation succeeded. */ PreviewReplaceObservationPlotResponsePayload;
export type PreviewReplaceObservationPlotApiArg = {
  observationId: number;
  plotId: number;
  previewReplaceObservationPlotRequestPayload: PreviewReplaceObservationPlotRequestPayload;
};
export type GetObservationResultsApiResponse = /** status 200 OK */ GetObservationResultsResponsePayload;
export type GetObservationResultsApiArg = {
  observationId: number;
  depth?: 'Site' | 'Stratum' | 'Substratum' | 'Plot' | 'Plant';
};
export type ObservationPayload = {
  /** Date this observation is scheduled to end. */
  endDate: string;
  id: number;
  isAdHoc: boolean;
  /** Total number of monitoring plots that haven't been completed yet. Includes both claimed and unclaimed plots. */
  numIncompletePlots: number;
  /** Total number of monitoring plots in observation, regardless of status. */
  numPlots: number;
  /** Total number of monitoring plots that haven't been claimed yet. */
  numUnclaimedPlots: number;
  /** If this observation has already started, the version of the planting site that was used to place its monitoring plots. */
  plantingSiteHistoryId?: number;
  plantingSiteId: number;
  plantingSiteName: string;
  /** If specific substrata were requested for this observation, their IDs. */
  requestedSubstratumIds?: number[];
  /** Use requestedSubstratumIds instead. */
  requestedSubzoneIds?: number[];
  /** Date this observation started. */
  startDate: string;
  state: 'Upcoming' | 'InProgress' | 'Completed' | 'Overdue' | 'Abandoned';
  type: 'Monitoring' | 'Biomass Measurements' | 'Baseline Survey';
};
export type SuccessOrError = 'ok' | 'error';
export type ListObservationsResponsePayload = {
  observations: ObservationPayload[];
  status: SuccessOrError;
  /** Total number of monitoring plots that haven't been completed yet across all current observations. */
  totalIncompletePlots: number;
  /** Total number of monitoring plots that haven't been claimed yet across all current observations. */
  totalUnclaimedPlots: number;
};
export type ScheduleObservationResponsePayload = {
  id: number;
  status: SuccessOrError;
};
export type ScheduleObservationRequestPayload = {
  /** The end date for this observation, should be limited to 2 months from the start date. */
  endDate: string;
  /** Which type of observation to schedule. */
  observationType?: 'Monitoring' | 'Biomass Measurements' | 'Baseline Survey';
  /** Which planting site this observation needs to be scheduled for. */
  plantingSiteId: number;
  /** The IDs of the substrata this observation should cover. */
  requestedSubstratumIds?: number[];
  /** Use requestedSubstratumIds instead */
  requestedSubzoneIds?: number[];
  /** The start date for this observation, can be up to a year from the date this schedule request occurs on. */
  startDate: string;
};
export type CompleteAdHocObservationResponsePayload = {
  observationId: number;
  plotId: number;
  status: SuccessOrError;
};
export type NewBiomassQuadratSpeciesPayload = {
  abundanceCount?: number;
  /** Use abundanceCount instead. */
  abundancePercent?: number;
  speciesId?: number;
  speciesName?: string;
};
export type NewBiomassQuadratPayload = {
  description?: string;
  position: 'SouthwestCorner' | 'SoutheastCorner' | 'NortheastCorner' | 'NorthwestCorner';
  species: NewBiomassQuadratSpeciesPayload[];
};
export type BiomassSpeciesPayload = {
  isInvasive: boolean;
  isThreatened: boolean;
  scientificName?: string;
  speciesId?: number;
};
export type CrsProperties = {
  /** Name of the coordinate reference system. This must be in the form EPSG:nnnn where nnnn is the numeric identifier of a coordinate system in the EPSG dataset. The default is Longitude/Latitude EPSG:4326, which is the coordinate system for GeoJSON. */
  name: string;
};
export type Crs = {
  properties: CrsProperties;
  type: 'name';
};
export type GeometryBase = {
  crs?: Crs;
  type: 'Point' | 'LineString' | 'Polygon' | 'MultiPoint' | 'MultiLineString' | 'MultiPolygon' | 'GeometryCollection';
};
export type Point = {
  type: 'Point';
} & GeometryBase & {
    /** A single position consisting of X, Y, and optional Z values in the coordinate system specified by the crs field. */
    coordinates: number[];
    type: 'Point';
  };
export type NewTreePayloadBase = {
  gpsCoordinates?: Point;
  growthForm: string;
  speciesId?: number;
  speciesName?: string;
};
export type NewShrubPayload = {
  growthForm: 'shrub';
} & NewTreePayloadBase & {
    description?: string;
    isDead: boolean;
    /** Measured in centimeters. */
    shrubDiameter: number;
  };
export type NewStemPayload = {
  /** Measured in meters. */
  boleHeight?: number;
  description?: string;
  /** Measured in centimeters. */
  diameterAtBreastHeight: number;
  /** Measured in meters. */
  height?: number;
  isDead: boolean;
  /** Measured in meters. */
  pointOfMeasurement: number;
  /** Measured in centimeters. */
  treeCrownDiameter?: number;
};
export type NewTreeWithStemsPayload = {
  growthForm: 'tree';
} & NewTreePayloadBase & {
    stems: NewStemPayload[];
    /** Defaults to PreExisting for baseline surveys and Planted for other observations. */
    treeOrigin?: 'Planted' | 'PreExisting' | 'NaturallyRegenerated' | 'Unknown';
  };
export type NewBiomassMeasurementPayload = {
  description?: string;
  forestType: 'Terrestrial' | 'Mangrove';
  herbaceousCoverPercent: number;
  /** Only valid for Mangrove forests. A null value indicates that there was no water. */
  ph?: number;
  quadrats: NewBiomassQuadratPayload[];
  /** Measured in ppt. Only valid for Mangrove forests. A null value indicates that there was no water. */
  salinity?: number;
  smallTreeCountHigh: number;
  smallTreeCountLow: number;
  soilAssessment: string;
  soilType?:
    | 'Clay'
    | 'SandyClay'
    | 'SandyClayLoam'
    | 'ClayLoam'
    | 'SiltyClay'
    | 'SiltyClayLoam'
    | 'SandyLoam'
    | 'LoamySand'
    | 'Sand'
    | 'Loam'
    | 'SiltLoam'
    | 'Silt'
    | 'Unknown';
  /** List of herbaceous and tree species. Includes all recorded quadrat and additional herbaceous species and recorded tree species. Species not assigned to a quadrat or recorded trees will be saved as an additional herbaceous species. */
  species: BiomassSpeciesPayload[];
  /** Low or high tide. Only valid for Mangrove forests. A null value indicates that there was no water. */
  tide?: 'Low' | 'High';
  /** Time when tide is observed. Only valid for Mangrove forests. A null value indicates that there was no water. */
  tideTime?: string;
  trees: (NewShrubPayload | NewTreeWithStemsPayload)[];
  /** Measured in centimeters. Only valid for Mangrove forests. A null value indicates that there was no water. */
  waterDepth?: number;
};
export type RecordedPlantPayload = {
  certainty: 'Known' | 'Other' | 'Unknown';
  /** GPS coordinates where plant was observed. */
  gpsCoordinates: Point;
  id?: number;
  /** Required if certainty is Known. Ignored if certainty is Other or Unknown. */
  speciesId?: number;
  /** If certainty is Other, the optional user-supplied name of the species. Ignored if certainty is Known or Unknown. */
  speciesName?: string;
  status: 'Live' | 'Dead' | 'Existing';
};
export type CompleteAdHocObservationRequestPayload = {
  /** Biomass Measurements. Required for biomass measurement observations */
  biomassMeasurements?: NewBiomassMeasurementPayload;
  conditions: (
    | 'AnimalDamage'
    | 'FastGrowth'
    | 'FavorableWeather'
    | 'Fungus'
    | 'Pests'
    | 'SeedProduction'
    | 'UnfavorableWeather'
    | 'NaturalRegenerationWoody'
    | 'Logging'
    | 'Fire'
    | 'Mining'
    | 'Grazing'
    | 'Infrastructure'
    | 'ElectricalLines'
    | 'SoilErosion'
    | 'DifficultAccessibility'
    | 'Contamination'
    | 'SteepSlope'
    | 'WaterBodies'
  )[];
  /** Use longitude first in coordinate system. Defaults to false. */
  lngFirst?: boolean;
  notes?: string;
  /** Observation type for this observation. */
  observationType: 'Monitoring' | 'Biomass Measurements' | 'Baseline Survey';
  /** Date and time the observation was performed in the field. */
  observedTime: string;
  /** Which planting site this observation needs to be scheduled for. */
  plantingSiteId: number;
  /** Recorded plants. Required for monitoring observations. */
  plants?: RecordedPlantPayload[];
  /** GPS coordinates for the South West corner of the ad-hoc plot. */
  swCorner: Point;
};
export type ExistingBiomassQuadratSpeciesPayload = {
  abundanceCount: number;
  /** Use abundanceCount instead. */
  abundancePercent: number;
  isInvasive: boolean;
  isThreatened: boolean;
  speciesId?: number;
  speciesName?: string;
};
export type ExistingBiomassQuadratPayload = {
  description?: string;
  position: 'SouthwestCorner' | 'SoutheastCorner' | 'NortheastCorner' | 'NorthwestCorner';
  species: ExistingBiomassQuadratSpeciesPayload[];
};
export type BiomassTreeSpeciesResultsPayload = {
  speciesId?: number;
  /** Scientific name of the species. Only set for species that were recorded by name rather than by species ID. */
  speciesName?: string;
  /** Number of dead recorded trees and shrubs of this species. A multi-stem tree counts as one dead tree only if all of its stems are dead. */
  totalDead: number;
  /** Number of live recorded trees and shrubs of this species. A multi-stem tree counts as one tree if any of its stems is live. */
  totalLive: number;
};
export type ExistingTreePayload = {
  /** Measured in meters. */
  boleHeight?: number;
  description?: string;
  /** Measured in centimeters. */
  diameterAtBreastHeight?: number;
  gpsCoordinates?: Point;
  /** Measured in meters. */
  height?: number;
  id: number;
  isDead: boolean;
  isInvasive: boolean;
  isThreatened: boolean;
  /** Measured in meters. */
  pointOfMeasurement?: number;
  /** Measured in centimeters. */
  shrubDiameter?: number;
  speciesId?: number;
  speciesName?: string;
  stemNumber: number;
  /** Measured in centimeters. */
  treeCrownDiameter?: number;
  treeGrowthForm: 'Tree' | 'Shrub' | 'Stem';
  treeNumber: number;
  /** Null for shrubs and for trees recorded before tree origin was tracked. */
  treeOrigin?: 'Planted' | 'PreExisting' | 'NaturallyRegenerated' | 'Unknown';
  /** Use stemNumber instead. */
  trunkNumber: number;
};
export type ExistingBiomassMeasurementPayload = {
  additionalSpecies: BiomassSpeciesPayload[];
  description?: string;
  forestType: 'Terrestrial' | 'Mangrove';
  herbaceousCoverPercent: number;
  /** Only valid for Mangrove forests. A null value indicates that there was no water. */
  ph?: number;
  quadrats: ExistingBiomassQuadratPayload[];
  /** Measured in ppt. Only valid for Mangrove forests. A null value indicates that there was no water. */
  salinity?: number;
  smallTreeCountHigh: number;
  smallTreeCountLow: number;
  soilAssessment: string;
  soilType?:
    | 'Clay'
    | 'SandyClay'
    | 'SandyClayLoam'
    | 'ClayLoam'
    | 'SiltyClay'
    | 'SiltyClayLoam'
    | 'SandyLoam'
    | 'LoamySand'
    | 'Sand'
    | 'Loam'
    | 'SiltLoam'
    | 'Silt'
    | 'Unknown';
  /** Low or high tide. Only valid for Mangrove forests. A null value indicates that there was no water. */
  tide?: 'Low' | 'High';
  /** Time when tide is observed. Only valid for Mangrove forests. A null value indicates that there was no water. */
  tideTime?: string;
  /** Number of dead recorded trees and shrubs across all species. A multi-stem tree counts as one dead tree only if all of its stems are dead. */
  totalDead: number;
  /** Number of live recorded trees and shrubs across all species. A multi-stem tree counts as one tree if any of its stems is live. */
  totalLive: number;
  /** Live and dead plant counts per recorded species. */
  treeSpecies: BiomassTreeSpeciesResultsPayload[];
  treeSpeciesCount: number;
  trees: ExistingTreePayload[];
  /** Measured in centimeters. Only valid for Mangrove forests. A null value indicates that there was no water. */
  waterDepth?: number;
};
export type BiomassStatsPayload = {
  /** Maximum diameter at breast height in centimeters of a live tree. */
  maxTreeDbhCm?: number;
  /** Maximum height in meters of a live tree. */
  maxTreeHeightM?: number;
  /** Herbaceous cover percentage. For strata, the mean of the observed plots' values, skipping plots without a value. */
  meanHerbaceousCoverPercent?: number;
  /** Mean diameter at breast height in centimeters of live trees. For strata, the mean of the observed plots' means. */
  meanTreeDbhCm?: number;
  /** Mean height in meters of live trees. For strata, the mean of the observed plots' means. */
  meanTreeHeightM?: number;
  /** Minimum diameter at breast height in centimeters of a live tree. */
  minTreeDbhCm?: number;
  /** Minimum height in meters of a live tree. */
  minTreeHeightM?: number;
  /** Number of live trees with a stem DBH of at least 70 cm. Multi-stem trees count once. */
  numLargeTrees?: number;
  /** Number of plots the values were computed from. Always 1 for a completed plot. */
  numPlotsObserved?: number;
  /** Number of distinct biomass species among the live shrubs. */
  numShrubSpecies?: number;
  /** Number of live shrubs. */
  numShrubs?: number;
  /** Number of distinct biomass species among the live trees. */
  numTreeSpecies?: number;
  /** Number of live trees. Multi-stem trees count once. */
  numTrees?: number;
  /** Live shrubs per hectare. For strata, the mean of the observed plots' values. */
  shrubsPerHectare?: number;
  /** Live trees per hectare. Multi-stem trees count once. For strata, the mean of the observed plots' values. */
  treesPerHectare?: number;
};
export type Polygon = {
  type: 'Polygon';
} & GeometryBase & {
    coordinates: number[][][];
    type: 'Polygon';
  };
export type ObservationMonitoringPlotCoordinatesPayload = {
  gpsCoordinates: Point;
  position: 'SouthwestCorner' | 'SoutheastCorner' | 'NortheastCorner' | 'NorthwestCorner';
};
export type ObservationMonitoringPlotMediaPayload = {
  caption?: string;
  fileId: number;
  gpsCoordinates?: Point;
  /** If true, this file was uploaded as part of the original observation. If false, it was uploaded later. */
  isOriginal: boolean;
  mediaKind: 'Photo' | 'Video';
  position?: 'SouthwestCorner' | 'SoutheastCorner' | 'NortheastCorner' | 'NorthwestCorner';
  type: 'Plot' | 'Quadrat' | 'Soil' | 'Explanation';
};
export type ObservationSpeciesResultsPayload = {
  certainty: 'Known' | 'Other' | 'Unknown';
  /** Number of live plants observed in permanent plots in this observation, not including existing plants. 0 if this is a plot-level result for a temporary monitoring plot. */
  permanentLive: number;
  /** If certainty is Known, the ID of the species. Null if certainty is Other or Unknown. */
  speciesId?: number;
  /** If certainty is Other, the user-supplied name of the species. Null if certainty is Known or Unknown. */
  speciesName?: string;
  /** Percentage of plants in permanent monitoring plots that have survived since the t0 point. If there are no permanent monitoring plots (or if this is a plot-level result for a temporary monitoring plot) this will be null. */
  survivalRate?: number;
  /** Number of dead plants observed in this observation. */
  totalDead: number;
  /** Number of existing plants observed in this observation. */
  totalExisting: number;
  /** Number of live plants observed in this observation, not including existing plants. */
  totalLive: number;
  /** Total number of live and existing plants of this species. */
  totalPlants: number;
};
export type ObservationMonitoringPlotResultsPayload = {
  biomassMeasurements?: ExistingBiomassMeasurementPayload;
  /** Biomass statistics for this plot. Null for plant monitoring observations. */
  biomassStats?: BiomassStatsPayload;
  boundary: Polygon;
  claimedByName?: string;
  claimedByUserId?: number;
  completedTime?: string;
  conditions: (
    | 'AnimalDamage'
    | 'FastGrowth'
    | 'FavorableWeather'
    | 'Fungus'
    | 'Pests'
    | 'SeedProduction'
    | 'UnfavorableWeather'
    | 'NaturalRegenerationWoody'
    | 'Logging'
    | 'Fire'
    | 'Mining'
    | 'Grazing'
    | 'Infrastructure'
    | 'ElectricalLines'
    | 'SoilErosion'
    | 'DifficultAccessibility'
    | 'Contamination'
    | 'SteepSlope'
    | 'WaterBodies'
  )[];
  /** Observed coordinates, if any, up to one per position. */
  coordinates: ObservationMonitoringPlotCoordinatesPayload[];
  /** ID of the stratum the monitoring plot is currently located in, if any. This may differ from the stratum it was in at the time of the observation. */
  currentStratumId?: number;
  /** ID of the substratum the monitoring plot is currently located in, if any. This may differ from the substratum it was in at the time of the observation. */
  currentSubstratumId?: number;
  elevationMeters?: number;
  isAdHoc: boolean;
  /** True if this was a permanent monitoring plot in this observation. Clients should not assume that the set of permanent monitoring plots is the same in all observations; the number of permanent monitoring plots can be adjusted over time based on observation results. */
  isPermanent: boolean;
  media: ObservationMonitoringPlotMediaPayload[];
  monitoringPlotId: number;
  /** Full name of this monitoring plot, including stratum and substratum prefixes. */
  monitoringPlotName: string;
  /** Organization-unique number of this monitoring plot. */
  monitoringPlotNumber: number;
  notes?: string;
  /** IDs of any newer monitoring plots that overlap with this one. */
  overlappedByPlotIds: number[];
  /** IDs of any older monitoring plots this one overlaps with. */
  overlapsWithPlotIds: number[];
  /** True if the numbers in these results are stale and will be updated shortly. The values shown are the most recently calculated ones. */
  pending: boolean;
  photos: ObservationMonitoringPlotMediaPayload[];
  /** Number of live plants per hectare. */
  plantingDensity?: number;
  plants?: RecordedPlantPayload[];
  /** Length of each edge of the monitoring plot in meters. */
  sizeMeters: number;
  species: ObservationSpeciesResultsPayload[];
  status: 'Unclaimed' | 'Claimed' | 'Completed' | 'Not Observed';
  /** ID of the stratum the monitoring plot was in at the time of the observation, if any. Null if the plot wasn't in a stratum or if the stratum has since been deleted. */
  stratumId?: number;
  /** Name of the stratum the monitoring plot was in at the time of the observation, if any. */
  stratumName?: string;
  /** ID of the substratum the monitoring plot was in at the time of the observation, if any. Null if the plot wasn't in a substratum or if the substratum has since been deleted. */
  substratumId?: number;
  /** Name of the substratum the monitoring plot was in at the time of the observation, if any. */
  substratumName?: string;
  /** If this is a permanent monitoring plot in this observation, percentage of plants that have survived since t0 data. */
  survivalRate?: number;
  /** Total number of plants recorded. Includes all plants, regardless of live/dead status or species. */
  totalPlants?: number;
  /** Total number of species observed, not counting dead plants. Includes plants with Known and Other certainties. In the case of Other, each distinct user-supplied species name is counted as a separate species for purposes of this total. */
  totalSpecies?: number;
  /** Information about plants of unknown species, if any were observed. */
  unknownSpecies?: ObservationSpeciesResultsPayload;
};
export type ObservationSubstratumResultsPayload = {
  /** Area of this substratum in hectares. */
  areaHa: number;
  completedTime?: string;
  /** Estimated number of plants in substratum based on estimated planting density and substratum area. Only present if the substratum has completed planting. */
  estimatedPlants?: number;
  /** Percentage of plants of all species that were dead in this substratum's permanent monitoring plots. */
  monitoringPlots: ObservationMonitoringPlotResultsPayload[];
  name: string;
  /** True if the numbers in these results are stale and will be updated shortly. The values shown are the most recently calculated ones. */
  pending: boolean;
  /** Estimated planting density for the substratum based on the observed planting densities of monitoring plots. */
  plantingDensity?: number;
  plantingDensityStdDev?: number;
  species: ObservationSpeciesResultsPayload[];
  /** ID of the substratum. Absent if the substratum was deleted after the observation. */
  substratumId?: number;
  survivalRate?: number;
  survivalRateStdDev?: number;
  /** Total number of plants recorded. Includes all plants, regardless of live/dead status or species. */
  totalPlants?: number;
  /** Total number of species observed, not counting dead plants. Includes plants with Known and Other certainties. In the case of Other, each distinct user-supplied species name is counted as a separate species for purposes of this total. */
  totalSpecies?: number;
};
export type ObservationPlotCountRangePayload = {
  best: number;
  high: number;
  low: number;
};
export type PlausibleVariabilityRangePayload = {
  high: number;
  low: number;
};
export type ObservationPlotCountRecommendationPayload = {
  recommendedPlotCount: number;
  resolution?: 'Accepted' | 'Dismissed' | 'Settings Changed';
  type: 'Increase' | 'Decrease';
};
export type ObservationStratumVariabilityPayload = {
  /** Configured permanent plus temporary plot count at completion. */
  configuredPlotCountAtCompletion?: number;
  /** Low, best, and high estimates of the required deployable plot count. */
  estimatedPlotCountRange?: ObservationPlotCountRangePayload;
  /** True if fewer than five plots were measured. */
  hasSmallSample: boolean;
  /** Unrounded variability percentage. Absent if fewer than two plots were measured or the mean live plant density was zero. */
  measuredVariability?: number;
  observationId: number;
  /** 90% plausible range of the true variability, as percentages. */
  plausibleVariabilityRange?: PlausibleVariabilityRangePayload;
  /** Increase or decrease recommended at completion, if any. */
  recommendation?: ObservationPlotCountRecommendationPayload;
  /** Number of completed assigned plots measured, including plots with zero live plants. */
  sampledPlotCount: number;
};
export type ObservationStratumResultsPayload = {
  /** Area of this stratum in hectares. */
  areaHa: number;
  /** Biomass statistics for this stratum. Null for plant monitoring and ad hoc observations. */
  biomassStats?: BiomassStatsPayload;
  completedTime?: string;
  /** Estimated number of plants in stratum based on estimated planting density and stratum area. Only present if all the substrata in the stratum have been marked as having completed planting. */
  estimatedPlants?: number;
  name: string;
  /** Planting density for the stratum based only on the plots observed in this observation, without carrying forward last-observed data for substrata that weren't observed. In contrast to plantingDensity, which uses each substratum's most recent observation. */
  observedDensity?: number;
  /** True if the numbers in these results are stale and will be updated shortly. The values shown are the most recently calculated ones. */
  pending: boolean;
  /** Estimated planting density for the stratum based on the observed planting densities of monitoring plots. */
  plantingDensity?: number;
  plantingDensityStdDev?: number;
  species: ObservationSpeciesResultsPayload[];
  /** ID of the stratum. Absent if the stratum was deleted after the observation. */
  stratumId?: number;
  /** Percentage of plants of all species in this stratum's permanent monitoring plots that have survived since the t0 point. */
  substrata: ObservationSubstratumResultsPayload[];
  survivalRate?: number;
  survivalRateStdDev?: number;
  /** Total number of plants recorded. Includes all plants, regardless of live/dead status or species. */
  totalPlants?: number;
  /** Total number of species observed, not counting dead plants. Includes plants with Known and Other certainties. In the case of Other, each distinct user-supplied species name is counted as a separate species for purposes of this total. */
  totalSpecies?: number;
  /** Variability and plot count estimates recorded when this observation completed. */
  variability?: ObservationStratumVariabilityPayload;
};
export type ObservationResultsPayload = {
  adHocPlot?: ObservationMonitoringPlotResultsPayload;
  areaHa?: number;
  /** Use the plot-level biomassMeasurements field instead. */
  biomassMeasurements?: ExistingBiomassMeasurementPayload;
  completedTime?: string;
  /** Estimated total number of live plants at the site, based on the estimated planting density and site size. Only present if all the substrata in the site have been marked as having completed planting. */
  estimatedPlants?: number;
  /** Percentage of plants of all species that were dead in this site's permanent monitoring plots. */
  isAdHoc: boolean;
  observationId: number;
  /** Planting density for the site based only on the plots observed in this observation, without carrying forward last-observed data for substrata that weren't observed. In contrast to plantingDensity, which uses each substratum's most recent observation. */
  observedDensity?: number;
  /** True if the numbers in these results are stale and will be updated shortly. The values shown are the most recently calculated ones. */
  pending: boolean;
  /** Estimated planting density for the site, based on the observed planting densities of monitoring plots. */
  plantingDensity?: number;
  plantingDensityStdDev?: number;
  plantingSiteHistoryId?: number;
  plantingSiteId: number;
  species: ObservationSpeciesResultsPayload[];
  startDate: string;
  state: 'Upcoming' | 'InProgress' | 'Completed' | 'Overdue' | 'Abandoned';
  strata: ObservationStratumResultsPayload[];
  survivalRate?: number;
  survivalRateStdDev?: number;
  totalPlants?: number;
  totalSpecies?: number;
  type: 'Monitoring' | 'Biomass Measurements' | 'Baseline Survey';
};
export type ListObservationResultsResponsePayload = {
  observations: ObservationResultsPayload[];
  status: SuccessOrError;
};
export type ObservationSubstratumStatsPayload = {
  completedTime?: string;
  /** Which observation these statistics came from. This can differ between substrata. */
  observationId?: number;
  /** Estimated planting density for the substratum based on the observed planting densities of monitoring plots. */
  plantingDensity?: number;
  substratumId: number;
  /** Percentage of plants of all species in this substratum's permanent monitoring plots that have survived since the t0 point. */
  survivalRate?: number;
  /** Total number of plants recorded, regardless of live/dead status or species. */
  totalPlants?: number;
  /** Total number of species observed, not counting dead plants. Each distinct user-supplied name for a species of Other certainty counts separately. */
  totalSpecies?: number;
};
export type ObservationStratumStatsPayload = {
  completedTime?: string;
  /** Which observation these statistics came from. This can differ between strata. */
  observationId?: number;
  /** Estimated planting density for the stratum based on the observed planting densities of monitoring plots. */
  plantingDensity?: number;
  stratumId: number;
  substrata: ObservationSubstratumStatsPayload[];
  /** Percentage of plants of all species in this stratum's permanent monitoring plots that have survived since the t0 point. */
  survivalRate?: number;
  /** Total number of plants recorded, regardless of live/dead status or species. */
  totalPlants?: number;
  /** Total number of species observed, not counting dead plants. Each distinct user-supplied name for a species of Other certainty counts separately. */
  totalSpecies?: number;
};
export type ObservationSiteStatsPayload = {
  completedTime?: string;
  /** Which observation these site-level statistics came from. */
  observationId?: number;
  /** Estimated planting density for the site based on the observed planting densities of monitoring plots. */
  plantingDensity?: number;
  plantingSiteId: number;
  strata: ObservationStratumStatsPayload[];
  /** Percentage of plants of all species in the site's permanent monitoring plots that have survived since the t0 point. */
  survivalRate?: number;
  /** Total number of plants recorded, regardless of live/dead status or species. */
  totalPlants?: number;
  /** Total number of species observed, not counting dead plants. Each distinct user-supplied name for a species of Other certainty counts separately. */
  totalSpecies?: number;
};
export type GetObservationStatsResponsePayload = {
  stats: ObservationSiteStatsPayload[];
  status: SuccessOrError;
};
export type GetObservationResponsePayload = {
  observation: ObservationPayload;
  status: SuccessOrError;
};
export type SimpleSuccessResponsePayload = {
  status: SuccessOrError;
};
export type RescheduleObservationRequestPayload = {
  /** The end date for this observation, should be limited to 2 months from the start date . */
  endDate: string;
  /** The start date for this observation, can be up to a year from the date this schedule request occurs on. */
  startDate: string;
};
export type ErrorDetails = {
  message: string;
};
export type SimpleErrorResponsePayload = {
  error: ErrorDetails;
  status: SuccessOrError;
};
export type ObservationBirdnetResultPayload = {
  fileId: number;
  monitoringPlotId: number;
  resultsStorageUrl?: string;
  status: 'Preparing' | 'Ready' | 'Errored';
};
export type ListObservationBirdnetResultsResponsePayload = {
  results: ObservationBirdnetResultPayload[];
  status: SuccessOrError;
};
export type MergeOtherSpeciesRequestPayload = {
  /** Name of the species of certainty Other whose recorded plants should be updated to refer to the known species. */
  otherSpeciesName: string;
  /** ID of the existing species that the Other species' recorded plants should be merged into. */
  speciesId: number;
};
export type GeometryCollection = {
  type: 'GeometryCollection';
} & GeometryBase & {
    geometries: Geometry[];
    type: 'GeometryCollection';
  };
export type LineString = {
  type: 'LineString';
} & GeometryBase & {
    coordinates: number[][];
    type: 'LineString';
  };
export type MultiLineString = {
  type: 'MultiLineString';
} & GeometryBase & {
    coordinates: number[][][];
    type: 'MultiLineString';
  };
export type MultiPoint = {
  type: 'MultiPoint';
} & GeometryBase & {
    coordinates: number[][];
    type: 'MultiPoint';
  };
export type MultiPolygon = {
  type: 'MultiPolygon';
} & GeometryBase & {
    coordinates: number[][][][];
    type: 'MultiPolygon';
  };
export type Geometry = GeometryCollection | LineString | MultiLineString | MultiPoint | MultiPolygon | Point | Polygon;
export type AssignedPlotPayload = {
  boundary: Geometry;
  claimedByName?: string;
  claimedByUserId?: number;
  completedByName?: string;
  completedByUserId?: number;
  completedTime?: string;
  elevationMeters?: number;
  /** True if this is the first observation to include the monitoring plot. */
  isFirstObservation: boolean;
  isPermanent: boolean;
  observationId: number;
  /** Use substratumId instead */
  plantingSubzoneId?: number;
  /** Use substratumName instead */
  plantingSubzoneName?: string;
  /** Use stratumName instead */
  plantingZoneName?: string;
  plotId: number;
  plotName: string;
  plotNumber: number;
  /** Length of each edge of the monitoring plot in meters. */
  sizeMeters: number;
  stratumName?: string;
  substratumId?: number;
  substratumName?: string;
};
export type GetOneAssignedPlotResponsePayload = {
  plot: AssignedPlotPayload;
  status: SuccessOrError;
};
export type ObservationUpdateOperationPayloadBase = {
  type: string;
};
export type BiomassSpeciesUpdateOperationPayload = {
  type: 'BiomassSpecies';
} & ObservationUpdateOperationPayloadBase & {
    isInvasive?: boolean;
    isThreatened?: boolean;
    /** Name of species to update. Either this or speciesId must be present. */
    scientificName?: string;
    /** ID of species to update. Either this or scientificName must be present. */
    speciesId?: number;
  };
export type BiomassUpdateOperationPayload = {
  type: 'Biomass';
} & ObservationUpdateOperationPayloadBase & {
    description?: string | null;
    forestType?: 'Terrestrial' | 'Mangrove';
    herbaceousCoverPercent?: number;
    ph?: number | null;
    salinity?: number | null;
    smallTreeCountHigh?: number;
    smallTreeCountLow?: number;
    soilAssessment?: string;
    soilType?:
      | (
          | 'Clay'
          | 'SandyClay'
          | 'SandyClayLoam'
          | 'ClayLoam'
          | 'SiltyClay'
          | 'SiltyClayLoam'
          | 'SandyLoam'
          | 'LoamySand'
          | 'Sand'
          | 'Loam'
          | 'SiltLoam'
          | 'Silt'
          | 'Unknown'
        )
      | null;
    tide?: ('Low' | 'High') | null;
    tideTime?: string | null;
    waterDepth?: number | null;
  };
export type CreateBiomassSpeciesOperationPayload = {
  type: 'CreateBiomassSpecies';
} & ObservationUpdateOperationPayloadBase & {
    /** Whether the species is invasive. */
    isInvasive: boolean;
    /** Whether the species is threatened. */
    isThreatened: boolean;
    /** Scientific name of species to add. Exactly one of this or speciesId must be specified. */
    scientificName?: string;
    /** ID of species to add. Exactly one of this or scientificName must be specified. */
    speciesId?: number;
  };
export type CreateQuadratSpeciesOperationPayload = {
  type: 'CreateQuadratSpecies';
} & ObservationUpdateOperationPayloadBase & {
    /** Abundance count, from 0 through 25. */
    abundance: number;
    position: 'SouthwestCorner' | 'SoutheastCorner' | 'NortheastCorner' | 'NorthwestCorner';
    /** Name of species to add. Exactly one of this or speciesId must be specified. */
    scientificName?: string;
    /** ID of species to add. Exactly one of this or scientificName must be specified. */
    speciesId?: number;
  };
export type CreateRecordedTreeOperationPayload = {
  type: 'CreateRecordedTree';
} & ObservationUpdateOperationPayloadBase & {
    /** Measured in meters. Not allowed for Shrubs. */
    boleHeight?: number;
    /** Additional notes about the recorded tree. */
    description?: string;
    /** Measured in centimeters. Required for Tree growth forms; not allowed for Shrubs. */
    diameterAtBreastHeight?: number;
    /** Measured in meters. Required for Tree growth forms; not allowed for Shrubs. */
    height?: number;
    /** Whether the recorded tree is dead. */
    isDead: boolean;
    /** Measured in meters. Required for Tree growth forms; not allowed for Shrubs. */
    pointOfMeasurement?: number;
    /** Exactly one of speciesId and scientificName must be specified. */
    scientificName?: string;
    /** Measured in centimeters. Required for Shrubs; not allowed for Trees. */
    shrubDiameter?: number;
    /** Exactly one of speciesId and scientificName must be specified. */
    speciesId?: number;
    /** Measured in centimeters. Only valid for Tree growth forms. */
    treeCrownDiameter?: number;
    /** Only Tree and Shrub growth forms are allowed. */
    treeGrowthForm: 'Tree' | 'Shrub';
    /** Not allowed for Shrubs. Defaults based on observation type if absent. */
    treeOrigin?: 'Planted' | 'PreExisting' | 'NaturallyRegenerated' | 'Unknown';
  };
export type DeleteBiomassSpeciesOperationPayload = {
  type: 'DeleteBiomassSpecies';
} & ObservationUpdateOperationPayloadBase & {
    /** Name of species to delete. Exactly one of this or speciesId must be specified. */
    scientificName?: string;
    /** ID of species to delete. Exactly one of this or scientificName must be specified. */
    speciesId?: number;
  };
export type DeleteQuadratSpeciesOperationPayload = {
  type: 'DeleteQuadratSpecies';
} & ObservationUpdateOperationPayloadBase & {
    position: 'SouthwestCorner' | 'SoutheastCorner' | 'NortheastCorner' | 'NorthwestCorner';
    /** Name of species to delete. Exactly one of this or speciesId must be specified. */
    scientificName?: string;
    /** ID of species to delete. Exactly one of this or scientificName must be specified. */
    speciesId?: number;
  };
export type DeleteRecordedTreeOperationPayload = {
  type: 'DeleteRecordedTree';
} & ObservationUpdateOperationPayloadBase & {
    /** ID of the recorded-tree record to delete. */
    recordedTreeId: number;
  };
export type MonitoringSpeciesUpdateOperationPayload = {
  type: 'MonitoringSpecies';
} & ObservationUpdateOperationPayloadBase & {
    certainty: 'Known' | 'Other' | 'Unknown';
    /** Required if certainty is Known. Ignored if certainty is Other or Unknown. */
    speciesId?: number;
    /** Required if certainty is Other. Ignored if certainty is Known or Unknown. */
    speciesName?: string;
    totalDead?: number;
    totalExisting?: number;
    totalLive?: number;
  };
export type ObservationPlotUpdateOperationPayload = {
  type: 'ObservationPlot';
} & ObservationUpdateOperationPayloadBase & {
    conditions?: (
      | 'AnimalDamage'
      | 'FastGrowth'
      | 'FavorableWeather'
      | 'Fungus'
      | 'Pests'
      | 'SeedProduction'
      | 'UnfavorableWeather'
      | 'NaturalRegenerationWoody'
      | 'Logging'
      | 'Fire'
      | 'Mining'
      | 'Grazing'
      | 'Infrastructure'
      | 'ElectricalLines'
      | 'SoilErosion'
      | 'DifficultAccessibility'
      | 'Contamination'
      | 'SteepSlope'
      | 'WaterBodies'
    )[];
    notes?: string | null;
  };
export type QuadratSpeciesUpdateOperationPayload = {
  type: 'QuadratSpecies';
} & ObservationUpdateOperationPayloadBase & {
    abundance?: number;
    position: 'SouthwestCorner' | 'SoutheastCorner' | 'NortheastCorner' | 'NorthwestCorner';
    /** Name of species to update. Either this or speciesId must be present. */
    scientificName?: string;
    /** ID of species to update. Either this or scientificName must be present. */
    speciesId?: number;
  };
export type QuadratUpdateOperationPayload = {
  type: 'Quadrat';
} & ObservationUpdateOperationPayloadBase & {
    description?: string | null;
    position: 'SouthwestCorner' | 'SoutheastCorner' | 'NortheastCorner' | 'NorthwestCorner';
  };
export type RecordedTreeUpdateOperationPayload = {
  type: 'RecordedTree';
} & ObservationUpdateOperationPayloadBase & {
    boleHeight?: number | null;
    description?: string | null;
    /** Only valid for Tree and Stem growth forms. */
    diameterAtBreastHeight?: number;
    /** Only valid for Tree and Stem growth forms. */
    height?: number;
    isDead?: boolean;
    /** Only valid for Tree and Stem growth forms. */
    pointOfMeasurement?: number;
    /** ID of tree to update. */
    recordedTreeId: number;
    /** Optional. If set, changes the species of every stem of this tree. At most one of speciesId and scientificName may be specified. */
    scientificName?: string;
    /** Only valid for Shrub growth form. */
    shrubDiameter?: number;
    /** Optional. If set, changes the species of every stem of this tree. At most one of speciesId and scientificName may be specified. */
    speciesId?: number;
    /** Only valid for Tree and Stem growth forms. */
    treeCrownDiameter?: number;
    /** Optional. If set, changes the origin of every stem of this tree. Not allowed for shrubs. */
    treeOrigin?: 'Planted' | 'PreExisting' | 'NaturallyRegenerated' | 'Unknown';
  };
export type UpdateObservationRequestPayload = {
  /** List of changes to make to different parts of the observation. Changes are all-or-nothing; if any of them fails, none of them is applied. */
  updates: (
    | BiomassSpeciesUpdateOperationPayload
    | BiomassUpdateOperationPayload
    | CreateBiomassSpeciesOperationPayload
    | CreateQuadratSpeciesOperationPayload
    | CreateRecordedTreeOperationPayload
    | DeleteBiomassSpeciesOperationPayload
    | DeleteQuadratSpeciesOperationPayload
    | DeleteRecordedTreeOperationPayload
    | MonitoringSpeciesUpdateOperationPayload
    | ObservationPlotUpdateOperationPayload
    | QuadratSpeciesUpdateOperationPayload
    | QuadratUpdateOperationPayload
    | RecordedTreeUpdateOperationPayload
  )[];
};
export type CompletePlotObservationRequestPayload = {
  /** Biomass measurements. Required for biomass observations; omitted for monitoring observations. */
  biomassMeasurements?: NewBiomassMeasurementPayload;
  conditions: (
    | 'AnimalDamage'
    | 'FastGrowth'
    | 'FavorableWeather'
    | 'Fungus'
    | 'Pests'
    | 'SeedProduction'
    | 'UnfavorableWeather'
    | 'NaturalRegenerationWoody'
    | 'Logging'
    | 'Fire'
    | 'Mining'
    | 'Grazing'
    | 'Infrastructure'
    | 'ElectricalLines'
    | 'SoilErosion'
    | 'DifficultAccessibility'
    | 'Contamination'
    | 'SteepSlope'
    | 'WaterBodies'
  )[];
  /** Use longitude first in coordinate system. Defaults to false. */
  lngFirst?: boolean;
  notes?: string;
  /** Date and time the observation was performed in the field. */
  observedTime: string;
  /** Recorded plants. Required for monitoring observations; omitted or empty for biomass observations. */
  plants?: RecordedPlantPayload[];
};
export type UpdatePlotObservationRequestPayload = {
  /** Observed coordinates, if any, up to one per position. */
  coordinates: ObservationMonitoringPlotCoordinatesPayload[];
};
export type GetMuxStreamResponsePayload = {
  playbackId: string;
  playbackToken: string;
  status: SuccessOrError;
};
export type UploadPlotMediaResponsePayload = {
  fileId: number;
  status: SuccessOrError;
};
export type UploadPlotMediaRequestPayload = {
  caption?: string;
  fileBatchId?: number;
  /** If false, this file is not considered part of the original observation. */
  isOriginal?: boolean;
  position?: 'SouthwestCorner' | 'SoutheastCorner' | 'NortheastCorner' | 'NorthwestCorner';
  /** Type of subject the uploaded file depicts. */
  type?: 'Plot' | 'Quadrat' | 'Soil' | 'Explanation';
};
export type UploadPlotPhotoRequestPayload = {
  caption?: string;
  gpsCoordinates: Point;
  /** Use longitude first in coordinate system. Defaults to false. */
  lngFirst?: boolean;
  position?: 'SouthwestCorner' | 'SoutheastCorner' | 'NortheastCorner' | 'NorthwestCorner';
  /** Type of observation plot photo. */
  type?: 'Plot' | 'Quadrat' | 'Soil' | 'Explanation';
};
export type UpdatePlotPhotoRequestPayload = {
  caption?: string;
};
export type ReplaceObservationPlotResponsePayload = {
  /** IDs of monitoring plots that were added to the observation. Empty if no plots were added. */
  addedMonitoringPlotIds: number[];
  /** IDs of other upcoming observations that included the plot and were deleted because it was replaced long-term and they couldn't be given new plots. */
  deletedObservationIds: number[];
  /** True if the observation was completed because the plot was its last incomplete plot and no replacement plot could be found. */
  observationCompleted: boolean;
  /** True if the observation was deleted because the plot was its only plot and no replacement plot could be found. */
  observationDeleted: boolean;
  /** IDs of other upcoming observations that included the plot and were given new plots because it was replaced long-term. */
  reassignedObservationIds: number[];
  /** IDs of monitoring plots that were removed from the observation. Will usually include the requested plot ID, but may be empty if the replacement request couldn't be satisfied. */
  removedMonitoringPlotIds: number[];
  status: SuccessOrError;
};
export type ReplaceObservationPlotRequestPayload = {
  duration: 'Temporary' | 'LongTerm';
  justification: string;
};
export type AffectedUpcomingObservationPayload = {
  observationId: number;
  observationType: 'Monitoring' | 'Biomass Measurements' | 'Baseline Survey';
  /** What would happen to the observation if the plot were replaced. */
  outcome: 'PlotsReassigned' | 'ObservationDeleted';
  startDate: string;
};
export type PreviewReplaceObservationPlotResponsePayload = {
  /** Upcoming observations, other than the one whose plot would be replaced, that would be affected by the replacement. Empty if no other observations would be affected. */
  affectedObservations: AffectedUpcomingObservationPayload[];
  /** True if the observation will be deleted if no replacement plot can be found. This is the case if the plot is the only plot in an observation that has started. Upcoming observations are not deleted; they are given new plots when they start. */
  mayDeleteObservation: boolean;
  status: SuccessOrError;
};
export type PreviewReplaceObservationPlotRequestPayload = {
  duration: 'Temporary' | 'LongTerm';
};
export type GetObservationResultsResponsePayload = {
  observation: ObservationResultsPayload;
  status: SuccessOrError;
};
export const {
  useListObservationsQuery,
  useLazyListObservationsQuery,
  useScheduleObservationMutation,
  useCompleteAdHocObservationMutation,
  useListObservationResultsQuery,
  useLazyListObservationResultsQuery,
  useGetObservationStatsQuery,
  useLazyGetObservationStatsQuery,
  useGetObservationQuery,
  useLazyGetObservationQuery,
  useRescheduleObservationMutation,
  useAbandonObservationMutation,
  useGetObservationBirdnetResultsQuery,
  useLazyGetObservationBirdnetResultsQuery,
  useMergeOtherSpeciesMutation,
  useListAssignedPlotsQuery,
  useLazyListAssignedPlotsQuery,
  useGetOneAssignedPlotQuery,
  useLazyGetOneAssignedPlotQuery,
  useUpdateCompletedObservationPlotMutation,
  useCompletePlotObservationMutation,
  useUpdatePlotObservationMutation,
  useClaimMonitoringPlotMutation,
  useGetObservationMediaFileQuery,
  useLazyGetObservationMediaFileQuery,
  useGetObservationMediaStreamQuery,
  useLazyGetObservationMediaStreamQuery,
  useUploadOtherPlotMediaMutation,
  useUploadPlotPhotoMutation,
  useDeletePlotPhotoMutation,
  useGetPlotPhotoQuery,
  useLazyGetPlotPhotoQuery,
  useUpdatePlotPhotoMutation,
  useReleaseMonitoringPlotMutation,
  useReplaceObservationPlotMutation,
  usePreviewReplaceObservationPlotMutation,
  useGetObservationResultsQuery,
  useLazyGetObservationResultsQuery,
} = injectedRtkApi;
