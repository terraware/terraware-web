/**
 * Delete mutations must not invalidate the deleted entity's own id tag. Any still-mounted query
 * holding that tag would immediately refetch the entity that no longer exists and 404. Invalidate
 * the 'LIST' tag (plus any parent/summary tags) instead, and let navigation unmount the detail views.
 */
export enum QueryTagTypes {
  AcceleratorOrganizations = 'AcceleratorOrganizations',
  AcceleratorProjectSpecies = 'AcceleratorProjectSpecies',
  AcceleratorProjectsBySpecies = 'AcceleratorProjectsBySpecies',
  AcceleratorSpeciesByProject = 'AcceleratorSpeciesByProject',
  AcceleratorProjects = 'AcceleratorProjects',
  AcceleratorReport = 'AcceleratorReport',
  AcceleratorReportMedia = 'AcceleratorReportMedia',
  AccessionPhotos = 'AccessionPhotos',
  AccessionWithdrawals = 'AccessionWithdrawals',
  AutoCalculatedIndicators = 'AutoCalculatedIndicators',
  Accessions = 'Accessions',
  Activities = 'Activities',
  ApplicationDeliverables = 'ApplicationDeliverables',
  ApplicationModules = 'ApplicationModules',
  Applications = 'Applications',
  Deliverables = 'Deliverables',
  Deliveries = 'Deliveries',
  Disclaimer = 'Disclaimer',
  DocumentHistory = 'DocumentHistory',
  Documents = 'Documents',
  EmailNotificationSettings = 'EmailNotificationSettings',
  FunderActivities = 'FunderActivities',
  FunderProjects = 'FunderProjects',
  InventoryPlanning = 'InventoryPlanning',
  CommonIndicators = 'CommonIndicators',
  ProjectIndicators = 'ProjectIndicators',
  DraftPlantingSites = 'DraftPlantingSites',
  Facilities = 'Facilities',
  Funders = 'Funders',
  FundingEntities = 'FundingEntities',
  GlobalRolesUsers = 'GlobalRolesUsers',
  InternalInterests = 'InternalInterests',
  ModuleEvents = 'ModuleEvents',
  Modules = 'Modules',
  MonitoringPlots = 'MonitoringPlots',
  Notifications = 'Notifications',
  NurseryBatchHistory = 'NurseryBatchHistory',
  NurseryBatchPhotos = 'NurseryBatchPhotos',
  NurseryBatches = 'NurseryBatches',
  NurseryOrganizationSummary = 'NurseryOrganizationSummary',
  NurserySpeciesSummary = 'NurserySpeciesSummary',
  NurserySummary = 'NurserySummary',
  NurseryWithdrawalPhotos = 'NurseryWithdrawalPhotos',
  NurseryWithdrawals = 'NurseryWithdrawals',
  Observation = 'Observation',
  ObservationBirdnet = 'ObservationBirdnet',
  ObservationMedia = 'ObservationMedia',
  OrganizationFeatures = 'OrganizationFeatures',
  OrganizationMedia = 'OrganizationMedia',
  OrganizationRoles = 'OrganizationRoles',
  OrganizationUsers = 'OrganizationUsers',
  Organizations = 'Organizations',
  Splats = 'Splats',
  PlantingDateRequests = 'PlantingDateRequests',
  PlantingSeasonDates = 'PlantingSeasonDates',
  PlantingSeasonNotifications = 'PlantingSeasonNotifications',
  PlantingSeasons = 'PlantingSeasons',
  PlantingSiteObservation = 'PlantingSiteObservation',
  PlantingSiteSpeciesTargets = 'PlantingSiteSpeciesTargets',
  PlantingSiteSurvivalRate = 'PlantingSiteSurvivalRate',
  PlantingSiteSurvivalRateCalculation = 'PlantingSiteSurvivalRateCalculation',
  PlantingSites = 'PlantingSites',
  PlotSelectionParams = 'PlotSelectionParams',
  ProjectAcceleratorReport = 'ProjectAcceleratorReport',
  ProjectAcceleratorReportConfigs = 'ProjectAcceleratorReportConfigs',
  ProjectAcceleratorReportTargets = 'ProjectAcceleratorReportTargets',
  ProjectInternalUsers = 'ProjectInternalUsers',
  ProjectModules = 'ProjectModules',
  ProjectScores = 'ProjectScores',
  ProjectVotes = 'ProjectVotes',
  Projects = 'Projects',
  ProjectAssignments = 'ProjectAssignments',
  PublishedAcceleratorReport = 'PublishedAcceleratorReport',
  PublishedAcceleratorReportMedia = 'PublishedAcceleratorReportMedia',
  SavedTableViews = 'SavedTableViews',
  SeedbankSummary = 'SeedbankSummary',
  SeedbankStalledLimits = 'SeedbankStalledLimits',
  SeedFundReportMedia = 'SeedFundReportMedia',
  SeedFundReports = 'SeedFundReports',
  Species = 'Species',
  SpeciesProblems = 'SpeciesProblems',
  SubLocations = 'SubLocations',
  SubLocationAccessionCounts = 'SubLocationAccessionCounts',
  T0 = 'T0',
  UploadStatus = 'UploadStatus',
  TrackingStats = 'TrackingStats',
  UserPreferences = 'UserPreferences',
  Users = 'Users',
  VariableOwners = 'VariableOwners',
  VariableValues = 'VariableValues',
  VariableWorkflowHistory = 'VariableWorkflowHistory',
  Variables = 'Variables',
  ViabilityTests = 'ViabilityTests',
  WithdrawalCustomPurposes = 'WithdrawalCustomPurposes',
}

export const QUERY_TAGS = Object.values(QueryTagTypes);

export const projectAssignmentTags = (projectId: number | undefined) =>
  typeof projectId === 'number' ? [{ type: QueryTagTypes.ProjectAssignments, id: projectId }] : [];

export const subLocationAccessionCountsTag = (facilityId: number | undefined) =>
  facilityId === undefined
    ? QueryTagTypes.SubLocationAccessionCounts
    : { type: QueryTagTypes.SubLocationAccessionCounts, id: facilityId };

export const accessionPhotoListTag = (accessionId: number) => ({
  type: QueryTagTypes.AccessionPhotos,
  id: accessionId,
});

export const acceleratorReportTag = (reportId: number) => ({ type: QueryTagTypes.AcceleratorReport, id: reportId });

export const acceleratorReportMediaTag = (fileId: number) => ({
  type: QueryTagTypes.AcceleratorReportMedia,
  id: fileId,
});

export const publishedReportMediaTag = (reportId: number) => ({
  type: QueryTagTypes.PublishedAcceleratorReportMedia,
  id: `report:${reportId}`,
});

export const projectSeedFundReportsTag = (projectId: number) => ({
  type: QueryTagTypes.SeedFundReports,
  id: `project:${projectId}`,
});

export const projectAcceleratorReportTag = (projectId: number) => ({
  type: QueryTagTypes.ProjectAcceleratorReport,
  id: projectId,
});

export const projectAcceleratorReportConfigsTag = (projectId: number) => ({
  type: QueryTagTypes.ProjectAcceleratorReportConfigs,
  id: projectId,
});

export const projectAcceleratorReportTargetsTag = (projectId: number) => ({
  type: QueryTagTypes.ProjectAcceleratorReportTargets,
  id: projectId,
});
