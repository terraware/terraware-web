import { baseApi as api } from '../baseApi';

const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    listEventLogEntries: build.mutation<ListEventLogEntriesApiResponse, ListEventLogEntriesApiArg>({
      query: (queryArg) => ({ url: `/api/v1/events/list`, method: 'POST', body: queryArg }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as api };
export type ListEventLogEntriesApiResponse = /** status 200 OK */ ListEventLogEntriesResponsePayload;
export type ListEventLogEntriesApiArg = ListEventLogEntriesRequestPayload;
export type EventActionPayloadBase = {
  type: string;
};
export type CreatedFieldPayload = {
  fieldName: string;
  value?: string[];
};
export type CreatedActionPayload = {
  type: 'Created';
} & EventActionPayloadBase & {
    fields: CreatedFieldPayload[];
  };
export type DeletedActionPayload = {
  type: 'Deleted';
} & EventActionPayloadBase;
export type CalculatedValuePayload = {
  /** Stable field key, independent of locale. */
  fieldKey: string;
  /** Localized field name. */
  fieldName: string;
  value: string[];
};
export type FieldUpdatedActionPayload = {
  type: 'FieldUpdated';
} & EventActionPayloadBase & {
    calculatedValues?: CalculatedValuePayload[];
    changedFrom?: string[];
    changedTo?: string[];
    /** Stable field key, independent of locale. */
    fieldKey: string;
    /** Localized field name. */
    fieldName: string;
  };
export type EventSubjectPayloadBase = {
  /** If this is true, the entity referred to by this subject has been deleted. This property will be omitted if the entity still exists, i.e., this property will always be true if it exists. */
  deleted?: boolean;
  /** A localized extended human-readable description of the subject of the event, suitable for display in cases where events for many subjects are being shown in the same list. */
  fullText: string;
  /** A localized short human-readable name (often a single word) for the subject of the event, suitable for display in cases where only events for a single subject are being shown or where the subject doesn't need to be distinguished from others of the same type. */
  shortText: string;
  type: string;
};
export type AccessionPhotoSubjectPayload = {
  type: 'AccessionPhoto';
} & EventSubjectPayloadBase & {
    accessionId: number;
    facilityId: number;
    fileId: number;
  };
export type AccessionSubjectPayload = {
  type: 'Accession';
} & EventSubjectPayloadBase & {
    accessionId: number;
    facilityId: number;
  };
export type BiomassAdditionalSpeciesSubjectPayload = {
  type: 'BiomassAdditionalSpecies';
} & EventSubjectPayloadBase & {
    monitoringPlotId: number;
    observationId: number;
    plantingSiteId: number;
    scientificName?: string;
    speciesId?: number;
  };
export type BiomassDetailsSubjectPayload = {
  type: 'BiomassDetails';
} & EventSubjectPayloadBase & {
    monitoringPlotId: number;
    observationId: number;
    plantingSiteId: number;
  };
export type BiomassQuadratSpeciesSubjectPayload = {
  type: 'BiomassQuadratSpecies';
} & EventSubjectPayloadBase & {
    monitoringPlotId: number;
    observationId: number;
    plantingSiteId: number;
    position: 'SouthwestCorner' | 'SoutheastCorner' | 'NortheastCorner' | 'NorthwestCorner';
    scientificName?: string;
    speciesId?: number;
  };
export type BiomassQuadratSubjectPayload = {
  type: 'BiomassQuadrat';
} & EventSubjectPayloadBase & {
    monitoringPlotId: number;
    observationId: number;
    plantingSiteId: number;
    position: 'SouthwestCorner' | 'SoutheastCorner' | 'NortheastCorner' | 'NorthwestCorner';
  };
export type BiomassSpeciesSubjectPayload = {
  type: 'BiomassSpecies';
} & EventSubjectPayloadBase & {
    monitoringPlotId: number;
    observationId: number;
    plantingSiteId: number;
    scientificName?: string;
    speciesId?: number;
  };
export type MonitoringSpeciesSubjectPayload = {
  type: 'MonitoringSpecies';
} & EventSubjectPayloadBase & {
    monitoringPlotId: number;
    observationId: number;
    plantingSiteId: number;
    scientificName?: string;
    speciesId?: number;
  };
export type ObservationPlotCoordinatesSubjectPayload = {
  type: 'ObservationPlotCoordinates';
} & EventSubjectPayloadBase & {
    monitoringPlotId: number;
    observationId: number;
    plantingSiteId: number;
    position: 'SouthwestCorner' | 'SoutheastCorner' | 'NortheastCorner' | 'NorthwestCorner';
  };
export type ObservationPlotMediaSubjectPayload = {
  type: 'ObservationPlotMedia';
} & EventSubjectPayloadBase & {
    fileId: number;
    /** True if this file was uploaded as part of the original submission of observation data; false if it was uploaded later. */
    isOriginal: boolean;
    mediaKind: 'Photo' | 'Video';
    monitoringPlotId: number;
    observationId: number;
    plantingSiteId: number;
  };
export type ObservationPlotSubjectPayload = {
  type: 'ObservationPlot';
} & EventSubjectPayloadBase & {
    monitoringPlotId: number;
    observationId: number;
    plantingSiteId: number;
  };
export type OrganizationSubjectPayload = {
  type: 'Organization';
} & EventSubjectPayloadBase & {
    organizationId: number;
  };
export type PlantingDateRequestSpeciesSubjectPayload = {
  type: 'PlantingDateRequestSpecies';
} & EventSubjectPayloadBase & {
    plantingSeasonId: number;
    plantingSiteId: number;
    scheduledPlantingDateId: number;
    scientificName?: string;
    speciesId: number;
    stratumName: string;
    substratumHistoryId: number;
    substratumId: number;
    substratumName: string;
  };
export type PlantingDateRequestSubjectPayload = {
  type: 'PlantingDateRequest';
} & EventSubjectPayloadBase & {
    plantingSeasonId: number;
    plantingSiteId: number;
    scheduledPlantingDateId: number;
  };
export type PlantingSeasonAllocatedSpeciesSubjectPayload = {
  type: 'PlantingSeasonAllocatedSpecies';
} & EventSubjectPayloadBase & {
    plantingSeasonId: number;
    plantingSiteId: number;
    scientificName?: string;
    speciesId: number;
  };
export type PlantingSeasonScheduledDateSpeciesSubjectPayload = {
  type: 'PlantingSeasonScheduledDateSpecies';
} & EventSubjectPayloadBase & {
    activeDate: string;
    plantingSeasonId: number;
    plantingSiteId: number;
    scheduledPlantingDateId: number;
    scientificName?: string;
    speciesId: number;
    stratumName: string;
    substratumHistoryId: number;
    substratumId: number;
    substratumName: string;
  };
export type PlantingSeasonScheduledDateSubjectPayload = {
  type: 'PlantingSeasonScheduledDate';
} & EventSubjectPayloadBase & {
    plantingSeasonId: number;
    plantingSiteId: number;
    scheduledPlantingDateId: number;
  };
export type PlantingSeasonSpeciesTargetSubjectPayload = {
  type: 'PlantingSeasonSpeciesTarget';
} & EventSubjectPayloadBase & {
    plantingSeasonId: number;
    plantingSiteId: number;
    scientificName?: string;
    speciesId: number;
    stratumName: string;
    substratumHistoryId: number;
    substratumId: number;
    substratumName: string;
  };
export type PlantingSeasonSubjectPayload = {
  type: 'PlantingSeason';
} & EventSubjectPayloadBase & {
    plantingSeasonId: number;
  };
export type PlantingSeasonWithdrawalSubjectPayload = {
  type: 'PlantingSeasonWithdrawal';
} & EventSubjectPayloadBase & {
    facilityId: number;
    plantingSeasonId: number;
    plantingSiteId: number;
    withdrawalDate: string;
    withdrawalId: number;
  };
export type PlantingSiteSubjectPayload = {
  type: 'PlantingSite';
} & EventSubjectPayloadBase & {
    plantingSiteId: number;
  };
export type PlotT0DensitySubjectPayload = {
  type: 'PlotT0Density';
} & EventSubjectPayloadBase & {
    monitoringPlotId: number;
    plantingSiteId: number;
    plotNumber: number;
    scientificName: string;
    speciesId: number;
  };
export type PlotT0ObservationSubjectPayload = {
  type: 'PlotT0Observation';
} & EventSubjectPayloadBase & {
    monitoringPlotId: number;
    plantingSiteId: number;
    plotNumber: number;
  };
export type ProjectSubjectPayload = {
  type: 'Project';
} & EventSubjectPayloadBase & {
    projectId: number;
  };
export type RecordedTreeSubjectPayload = {
  type: 'RecordedTree';
} & EventSubjectPayloadBase & {
    monitoringPlotId: number;
    observationId: number;
    plantingSiteId: number;
    recordedTreeId: number;
    treeGrowthForm: 'Tree' | 'Shrub' | 'Trunk';
    treeNumber: number;
    trunkNumber: number;
  };
export type StratumPlotSelectionSettingsSubjectPayload = {
  type: 'StratumPlotSelectionSettings';
} & EventSubjectPayloadBase & {
    measuredVariability?: number;
    observationId?: number;
    observationType: 'Monitoring' | 'Biomass Measurements' | 'Baseline Survey';
    plantingSiteId: number;
    source: 'UserEdit' | 'AcceptedRecommendation' | 'Terraformation';
    stratumId: number;
    stratumName: string;
  };
export type StratumT0DensitySubjectPayload = {
  type: 'StratumT0Density';
} & EventSubjectPayloadBase & {
    plantingSiteId: number;
    scientificName: string;
    speciesId: number;
    stratumId: number;
    stratumName: string;
  };
export type ViabilityTestSubjectPayload = {
  type: 'ViabilityTest';
} & EventSubjectPayloadBase & {
    accessionId: number;
    facilityId: number;
    viabilityTestId: number;
  };
export type WithdrawalSubjectPayload = {
  type: 'Withdrawal';
} & EventSubjectPayloadBase & {
    accessionId: number;
    facilityId: number;
    withdrawalId: number;
  };
export type EventLogEntryPayload = {
  action: CreatedActionPayload | DeletedActionPayload | FieldUpdatedActionPayload;
  /** ID shared by all actions from the same event. */
  eventId: number;
  /** ID shared by events emitted by the same operation, if recorded. */
  operationId?: number;
  subject:
    | AccessionPhotoSubjectPayload
    | AccessionSubjectPayload
    | BiomassAdditionalSpeciesSubjectPayload
    | BiomassDetailsSubjectPayload
    | BiomassQuadratSpeciesSubjectPayload
    | BiomassQuadratSubjectPayload
    | BiomassSpeciesSubjectPayload
    | MonitoringSpeciesSubjectPayload
    | ObservationPlotCoordinatesSubjectPayload
    | ObservationPlotMediaSubjectPayload
    | ObservationPlotSubjectPayload
    | OrganizationSubjectPayload
    | PlantingDateRequestSpeciesSubjectPayload
    | PlantingDateRequestSubjectPayload
    | PlantingSeasonAllocatedSpeciesSubjectPayload
    | PlantingSeasonScheduledDateSpeciesSubjectPayload
    | PlantingSeasonScheduledDateSubjectPayload
    | PlantingSeasonSpeciesTargetSubjectPayload
    | PlantingSeasonSubjectPayload
    | PlantingSeasonWithdrawalSubjectPayload
    | PlantingSiteSubjectPayload
    | PlotT0DensitySubjectPayload
    | PlotT0ObservationSubjectPayload
    | ProjectSubjectPayload
    | RecordedTreeSubjectPayload
    | StratumPlotSelectionSettingsSubjectPayload
    | StratumT0DensitySubjectPayload
    | ViabilityTestSubjectPayload
    | WithdrawalSubjectPayload;
  timestamp: string;
  userId: number;
  userName: string;
};
export type SuccessOrError = 'ok' | 'error';
export type ListEventLogEntriesResponsePayload = {
  events: EventLogEntryPayload[];
  status: SuccessOrError;
};
export type ListEventLogEntriesRequestPayload = {
  accessionId?: number;
  facilityId?: number;
  fileId?: number;
  monitoringPlotId?: number;
  observationId?: number;
  organizationId: number;
  plantingSeasonId?: number;
  plantingSiteId?: number;
  projectId?: number;
  stratumId?: number;
  /** If specified, only return event log entries for specific subject types. This can be used to narrow the scope of the results in cases where there might be events related to child entities and you don't care about those. */
  subjects?: (
    | 'Accession'
    | 'AccessionPhoto'
    | 'BiomassAdditionalSpecies'
    | 'BiomassDetails'
    | 'BiomassQuadrat'
    | 'BiomassQuadratSpecies'
    | 'BiomassSpecies'
    | 'MonitoringSpecies'
    | 'ObservationPlot'
    | 'ObservationPlotCoordinates'
    | 'ObservationPlotMedia'
    | 'Organization'
    | 'PlantingDateRequest'
    | 'PlantingDateRequestSpecies'
    | 'PlantingSeason'
    | 'PlantingSeasonAllocatedSpecies'
    | 'PlantingSeasonScheduledDate'
    | 'PlantingSeasonScheduledDateSpecies'
    | 'PlantingSeasonSpeciesTarget'
    | 'PlantingSeasonWithdrawal'
    | 'PlantingSite'
    | 'PlotT0Density'
    | 'PlotT0Observation'
    | 'Project'
    | 'RecordedTree'
    | 'StratumPlotSelectionSettings'
    | 'StratumT0Density'
    | 'ViabilityTest'
    | 'Withdrawal'
  )[];
};
export const { useListEventLogEntriesMutation } = injectedRtkApi;
