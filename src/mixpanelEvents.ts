import { GetEmailNotificationSettingsResponsePayload } from 'src/queries/generated/emailNotificationSettings';
import type { PlotSettingsResponsePayload } from 'src/queries/generated/plotSettings';
import { ObservationType } from 'src/types/Observations';
import { BoundarySource } from 'src/types/PlantingSite';
import { User } from 'src/types/User';
import { ProductArea } from 'src/utils/productArea';

// Event names follow the convention "<Domain> <Object> <Past-tense Verb>"
// (e.g. "Accession Created", "Batch Withdrawn"). Past-tense encodes that the
// action completed; the domain prefix groups events in the Mixpanel sidebar.
// Fire events from successful API response paths or completed user actions,
// not from click handlers that may not result in a meaningful state change.

export enum MIXPANEL_EVENTS {
  // --- Seed bank ---
  ACCESSION_CREATED = 'Accession Created',
  ACCESSION_VIABILITY_TEST_RECORDED = 'Accession Viability Test Recorded',
  ACCESSION_WITHDRAWN = 'Accession Withdrawn',
  SEEDS_DASHBOARD_FILTER_APPLIED = 'Seeds Dashboard Filter Applied',
  SEEDS_DASHBOARD_ATTENTION_ITEM_OPENED = 'Seeds Dashboard Attention Item Opened',
  SEEDS_DASHBOARD_DRILLDOWN_OPENED = 'Seeds Dashboard Drilldown Opened',
  SEEDS_DASHBOARD_EMPTY_STATE_ACTION = 'Seeds Dashboard Empty State Action',
  SEEDS_DASHBOARD_STALLED_LIMITS_CHANGED = 'Seeds Dashboard Stalled Limits Changed',

  // --- Nursery / inventory ---
  BATCH_CREATED = 'Batch Created',
  // Started and Step Reached only fire from the old /batch/withdraw page, which nothing has linked to
  // since the Planting Seasons flag was removed (July 2026). The withdrawal modals report opens and
  // abandons through MODAL_OPENED / MODAL_ABANDONED instead.
  BATCH_WITHDRAWAL_STARTED = 'Batch Withdrawal Started',
  BATCH_WITHDRAWAL_STEP_REACHED = 'Batch Withdrawal Step Reached',
  BATCH_WITHDRAWN = 'Batch Withdrawn',
  BATCH_QUANTITY_EDITED = 'Batch Quantity Edited',

  // --- Planting & plants ---
  PLANTING_SITE_CREATED = 'Planting Site Created',
  PLANTING_SITE_BOUNDARY_UPLOADED = 'Planting Site Boundary Uploaded',
  PLANTING_SITE_BOUNDARY_UPLOAD_FAILED = 'Planting Site Boundary Upload Failed',

  // --- Observations ---
  OBSERVATION_SCHEDULED = 'Observation Scheduled',
  OBSERVATION_RESCHEDULED = 'Observation Rescheduled',
  OBSERVATIONS_FILTER_APPLIED = 'Observations Filter Applied',
  OBSERVATION_CALCULATIONS_VIEWED = 'Observation Calculations Viewed',
  OBSERVATION_TABLE_EXPORTED = 'Observation Table Exported',
  SPECIES_MERGED = 'Species Merged',
  PLOT_SETTINGS_UPDATED = 'Plot Settings Updated',
  PLOT_COUNT_RECOMMENDATION_VIEWED = 'Plot Count Recommendation Viewed',
  PLOT_COUNT_RECOMMENDATION_DISMISSED = 'Plot Count Recommendation Dismissed',
  PLOT_SETTINGS_HISTORY_VIEWED = 'Plot Settings History Viewed',
  PLOT_SETTINGS_HELP_OPENED = 'Plot Settings Help Opened',

  // --- Organization & people ---
  ORGANIZATION_CREATED = 'Organization Created',
  USER_INVITED = 'User Invited',
  USER_ROLE_UPDATED = 'User Role Updated',

  // --- Reporting & exports ---
  REPORT_VIEWED = 'Report Viewed',
  AUTO_CALCULATED_INDICATOR_REQUEST_CLICKED = 'Auto Calculated Indicator Request Clicked',
  REPORT_DOWNLOADED = 'Report Downloaded',
  INDICATORS_TAB_VIEWED = 'Indicators Tab Viewed',
  INDICATOR_CREATED = 'Indicator Created',
  INDICATOR_UPDATED = 'Indicator Updated',
  REPORT_SETTINGS_UPDATED = 'Report Settings Updated',
  TARGET_PLANNING_METHOD_CHANGED = 'TARGET_PLANNING_METHOD_CHANGED',
  REPORT_EXPORT_SELECTION_STARTED = 'Report Export Selection Started',

  // --- Accelerator program (top-level CTAs and module interactions) ---
  ACCELERATOR_APPLY_BUTTON_CLICKED = 'Accelerator Apply Button Clicked',
  ACCELERATOR_TF_LINK_CLICKED = 'Accelerator TF Link Clicked',
  ACCELERATOR_MODULE_SESSION_EVENT_LINK_CLICKED = 'Accelerator Module Session Event Link Clicked',
  ACCELERATOR_MODULE_ADDITIONAL_LINK_CLICKED = 'Accelerator Module Additional Link Clicked',

  // --- Accelerator: Participant (forester) views ---
  PARTICIPANT_TODO_EVENT_VIEWED = 'Participant To-Do Event Viewed',
  PARTICIPANT_TODO_DELIVERABLE_VIEWED = 'Participant To-Do Deliverable Viewed',
  PARTICIPANT_DELIVERABLES_NAV_CLICKED = 'Participant Deliverables Nav Clicked',
  PARTICIPANT_MODULES_NAV_CLICKED = 'Participant Modules Nav Clicked',
  PARTICIPANT_DELIVERABLES_FILTER_APPLIED = 'Participant Deliverables Filter Applied',

  // --- Accelerator: Console (admin) views ---
  CONSOLE_DELIVERABLES_NAV_CLICKED = 'Console Deliverables Nav Clicked',
  CONSOLE_DELIVERABLES_FILTER_APPLIED = 'Console Deliverables Filter Applied',

  // --- Tables ---
  TABLE_VIEW_SELECTED = 'Table View Selected',
  TABLE_VIEW_SAVE_STARTED = 'Table View Save Started',
  TABLE_VIEW_SAVED = 'Table View Saved',
  TABLE_VIEW_RENAMED = 'Table View Renamed',
  TABLE_VIEW_DELETED = 'Table View Deleted',

  // --- Generic UI / Navigation ---
  TOP_BAR_HOME_CLICKED = 'Top Bar Home Clicked',
  SETTINGS_TAB_CLICKED = 'Settings Tab Clicked',

  // --- Friction / failure (Phase 2) ---
  FORM_VALIDATION_FAILED = 'Form Validation Failed',
  SAVE_FAILED = 'Save Failed',
  MODAL_OPENED = 'Modal Opened',
  MODAL_ABANDONED = 'Modal Abandoned',

  // --- Species Intelligence ---
  SPECIES_INTELLIGENCE_BANNER_SHOWN = 'Species Intelligence Banner Shown',
  SPECIES_INTELLIGENCE_BANNER_DISMISSED = 'Species Intelligence Banner Dismissed',
  SPECIES_INTELLIGENCE_SETUP_PROMPT_SHOWN = 'Species Intelligence Setup Prompt Shown',
  SPECIES_INTELLIGENCE_SETUP_PROMPT_COMPLETED = 'Species Intelligence Setup Prompt Completed',
  SPECIES_INTELLIGENCE_SETUP_PROMPT_CANCELLED = 'Species Intelligence Setup Prompt Cancelled',
  SPECIES_INTELLIGENCE_PROJECT_LOCATION_SET = 'Species Intelligence Project Location Set',
  SPECIES_INTELLIGENCE_STATUS_INDICATOR_HOVERED = 'Species Intelligence Status Indicator Hovered',
  SPECIES_INTELLIGENCE_CHECK_RUN = 'Species Intelligence Check Run',
  SPECIES_INTELLIGENCE_CHECK_COMPLETED = 'Species Intelligence Check Completed',
  SPECIES_INTELLIGENCE_OVERRIDE_CREATED = 'Species Intelligence Override Created',
  SPECIES_AUTOFILL_FIELD_EDITED = 'Species Autofill Field Edited',
  SPECIES_INTELLIGENCE_SOURCE_ATTRIBUTION_HOVERED = 'Species Intelligence Source Attribution Hovered',
}

// Which UI recorded a batch withdrawal: the inventory withdraw modal, a planting-date request, or the old
// /batch/withdraw page.
export type BatchWithdrawalSource = 'inventory' | 'planting_date_request' | 'bulk_withdraw_page';
export type AccessionWithdrawalSourcePage = 'species_accessions';

export type BoundaryFileFormat = 'geojson' | 'kml' | 'kmz' | 'shapefile';

export type MonitoringTypeLabel = 'Plant Monitoring' | 'Biomass Monitoring' | 'Baseline Survey';

export const MONITORING_TYPE_LABELS: Record<ObservationType, MonitoringTypeLabel> = {
  'Baseline Survey': 'Baseline Survey',
  'Biomass Measurements': 'Biomass Monitoring',
  Monitoring: 'Plant Monitoring',
};

export type ObservationsViewMode = 'map' | 'split' | 'list';

// Which table of biomass calculations an event came from.
export type ObservationCalculationsTable = 'strata' | 'monitoring_plots' | 'ad_hoc_plots';

// The ad hoc plots table lists plots from many observations, so it reports 'Ad Hoc' rather than the
// monitoring type of any one of them.
export type ObservationCalculationsMonitoringType = 'Biomass Monitoring' | 'Baseline Survey' | 'Ad Hoc';

// How an observation's state reads in the UI. 'Completed (Ended)' is the Abandoned state, which is
// what an observation ended before every plot was observed lands in.
export type ObservationStateLabel = 'Upcoming' | 'In Progress' | 'Overdue' | 'Completed' | 'Completed (Ended)';

export type ObservationCalculationsEventContext = {
  table: ObservationCalculationsTable;
  monitoring_type: ObservationCalculationsMonitoringType;
  org_id?: number;
  // The strata and monitoring plots tables belong to one observation; the ad hoc plots table does not.
  observation_id?: number;
  observation_state?: ObservationStateLabel;
  // Whether the observation ended without every plot being observed. Absent until it ends.
  is_partial?: boolean;
  // The ad hoc plots table only, and absent when it is showing every planting site.
  planting_site_id?: number;
};

export type TableViewEventContext = {
  table: string;
  location: 'console' | 'forestry_view';
  user_id?: number;
  org_id?: number;
};

export type TableViewSaveSource = 'save_button' | 'menu';

export type ReportEventContext = {
  location: 'console' | 'forestry_view';
  project_id: number;
  org_id?: number;
  user_id?: number;
  user_role?: string;
};

export type ReportIndicatorType = 'project_specific' | 'common' | 'auto_calculated';

export type TargetPlanningMethodAnalytics = 'plan_to_end_date' | 'plan_year_by_year';

export type ReportExportEventContext = {
  location: 'console' | 'forestry_view' | 'funder_portal';
  partner_status?: 'partner' | 'non_partner';
  project_id: number;
  org_id?: number;
  user_id?: number;
  user_role?: string;
};

export type ReportExportEventProperties = ReportExportEventContext & {
  report_status: string;
  export_type: 'all' | 'selected';
  sections_included?: string[];
  indicators_selected_count: number;
  indicators_total_count: number;
};

export type SpeciesIntelligenceBannerType = 'set_location' | 'species_added';

// Shape of the user profile written via mixpanel.people.set(). Keys prefixed with
// `$` are Mixpanel reserved properties (they populate built-in profile fields,
// filters, and dashboards); unprefixed keys are our custom properties.
export type MixpanelUserProfile = {
  $email: User['email'];
  $first_name?: User['firstName'];
  $last_name?: User['lastName'];
  $country_code?: User['countryCode'];
  $timezone?: User['timeZone'];
  locale?: User['locale'];
  email_notifs_enabled?: GetEmailNotificationSettingsResponsePayload['emailNotificationsEnabled'];
  user_type: User['userType'];
  global_roles: User['globalRoles'];
  is_internal_user: boolean;
};

// Per-event property shapes. Each event added here gets compile-time checking of
// its property names + types at every track call site. Events NOT listed here
// accept any Record<string, unknown> — useful for legacy events and as a fallback
// while a new event is being designed. When instrumenting a Phase 1 event for the
// first time, add its shape to this map.
type PlotPrecisionLevel = PlotSettingsResponsePayload['defaultPlotPrecisionLevel'];
type PlotSettingsMode = 'Preset' | 'Custom' | 'Direct';
type PlotRecommendationProperties = {
  planting_site_id: number;
  stratum_id: number;
  observation_id: number;
  direction: 'increase' | 'decrease';
  current_plots: number;
  recommended_plots: number;
  plots_measured: number;
  location: 'site details' | 'observation results';
};

type SeedsDashboardStalledStage = 'awaiting_check_in' | 'awaiting_processing' | 'processing' | 'drying';

export type MixpanelEventPropertyMap = {
  [MIXPANEL_EVENTS.SEEDS_DASHBOARD_FILTER_APPLIED]: {
    filter: 'seed_bank' | 'project';
    all_selected: boolean;
  };
  [MIXPANEL_EVENTS.SEEDS_DASHBOARD_ATTENTION_ITEM_OPENED]: {
    item: 'stalled' | 'ageing' | 'uncounted' | 'missing_species';
    count: number;
  };
  [MIXPANEL_EVENTS.SEEDS_DASHBOARD_DRILLDOWN_OPENED]: {
    section: 'pipeline' | 'inventory_by_species_and_age' | 'map';
    target: 'accession_list' | 'accession';
  };
  [MIXPANEL_EVENTS.SEEDS_DASHBOARD_EMPTY_STATE_ACTION]: {
    state: 'no_seed_bank' | 'no_accessions' | 'empty_filter' | 'only_used_up';
    action: 'add_seed_bank' | 'add_accession' | 'import_accessions' | 'mobile_app' | 'show_all';
  };
  [MIXPANEL_EVENTS.SEEDS_DASHBOARD_STALLED_LIMITS_CHANGED]: {
    stages: SeedsDashboardStalledStage[];
    limits: Record<SeedsDashboardStalledStage, number>;
    reset: boolean;
  };
  [MIXPANEL_EVENTS.AUTO_CALCULATED_INDICATOR_REQUEST_CLICKED]: Omit<ReportEventContext, 'location'> & {
    partner_status?: 'partner' | 'non_partner';
  };
  [MIXPANEL_EVENTS.PLOT_SETTINGS_UPDATED]: {
    planting_site_id: number;
    default_precision_level: PlotPrecisionLevel;
    previous_default_precision_level: PlotPrecisionLevel;
    strata_changed: number;
    custom_strata: number;
    direct_strata: number;
    plots_before: number;
    plots_after: number;
    levels_previewed: PlotPrecisionLevel[];
    observation_in_progress: boolean;
  } & (
    | { scope: 'site'; source: 'editor' }
    | ({
        scope: 'strata';
        stratum_ids: number[];
        stratum_previous_modes: PlotSettingsMode[];
        stratum_modes: PlotSettingsMode[];
        stratum_previous_precision_levels: (PlotPrecisionLevel | null)[];
        stratum_precision_levels: (PlotPrecisionLevel | null)[];
        stratum_plots_before: number[];
        stratum_plots_after: number[];
      } & (
        | { source: 'editor' }
        | { source: 'recommendation'; direction: PlotRecommendationProperties['direction']; observation_id: number }
      ))
  );
  [MIXPANEL_EVENTS.PLOT_COUNT_RECOMMENDATION_VIEWED]: PlotRecommendationProperties;
  [MIXPANEL_EVENTS.PLOT_COUNT_RECOMMENDATION_DISMISSED]: PlotRecommendationProperties;
  [MIXPANEL_EVENTS.PLOT_SETTINGS_HISTORY_VIEWED]: { planting_site_id: number; entry_count: number };
  [MIXPANEL_EVENTS.PLOT_SETTINGS_HELP_OPENED]: { item: 'explanation' | 'knowledge base' };
  [MIXPANEL_EVENTS.INDICATORS_TAB_VIEWED]: ReportEventContext;
  [MIXPANEL_EVENTS.INDICATOR_CREATED]: ReportEventContext;
  [MIXPANEL_EVENTS.INDICATOR_UPDATED]: ReportEventContext & {
    indicator_type: ReportIndicatorType;
    changed_fields: string[];
  };
  [MIXPANEL_EVENTS.REPORT_SETTINGS_UPDATED]: ReportEventContext & { changed_fields: string[] };
  [MIXPANEL_EVENTS.TARGET_PLANNING_METHOD_CHANGED]: ReportEventContext & {
    new_method: TargetPlanningMethodAnalytics;
    previous_method: TargetPlanningMethodAnalytics | 'none';
    has_end_date: boolean;
    partner_status?: ReportExportEventContext['partner_status'];
  };
  [MIXPANEL_EVENTS.ACCESSION_CREATED]: {
    species_id?: number;
    initial_state?: string;
    has_photos: boolean;
    has_project_assigned: boolean;
    failed_photo_count: number;
  };
  [MIXPANEL_EVENTS.ACCESSION_VIABILITY_TEST_RECORDED]: {
    test_type: string;
  };
  [MIXPANEL_EVENTS.ACCESSION_WITHDRAWN]: {
    purpose: string;
    quantity?: number;
    source_page?: AccessionWithdrawalSourcePage;
  };
  [MIXPANEL_EVENTS.BATCH_CREATED]: {
    species_id?: number;
    from_accession: boolean;
  };
  [MIXPANEL_EVENTS.BATCH_WITHDRAWAL_STARTED]: {
    batch_count: number;
    source_page?: string;
  };
  [MIXPANEL_EVENTS.BATCH_WITHDRAWAL_STEP_REACHED]: {
    step: string;
  };
  [MIXPANEL_EVENTS.BATCH_WITHDRAWN]: {
    purpose: string;
    batch_count: number;
    has_photos: boolean;
    seedling_count?: number;
    source: BatchWithdrawalSource;
  };
  [MIXPANEL_EVENTS.PLANTING_SITE_CREATED]: {
    num_strata?: number;
    has_boundary: boolean;
    boundary_source?: BoundarySource;
  };
  [MIXPANEL_EVENTS.PLANTING_SITE_BOUNDARY_UPLOADED]: {
    format: BoundaryFileFormat;
    file_size_kb: number;
    num_polygons: number;
    num_vertices: number;
    area_ha: number;
    replaced_existing: boolean;
  };
  [MIXPANEL_EVENTS.PLANTING_SITE_BOUNDARY_UPLOAD_FAILED]: {
    format: BoundaryFileFormat | 'unknown';
    file_size_kb: number;
    error_code: string;
  };
  [MIXPANEL_EVENTS.OBSERVATION_SCHEDULED]: {
    duration_days?: number;
    monitoring_type: MonitoringTypeLabel;
    observation_id?: number;
    planting_site_id: number;
    substrata_count: number;
    site_has_plantings: boolean;
    default_type_changed: boolean;
    includes_surveyed_strata: boolean;
  };
  [MIXPANEL_EVENTS.OBSERVATION_RESCHEDULED]: {
    monitoring_type: MonitoringTypeLabel;
    observation_id: number;
    planting_site_id: number;
    duration_days?: number;
    start_date_change_days?: number;
  };
  [MIXPANEL_EVENTS.OBSERVATIONS_FILTER_APPLIED]: {
    filter: 'monitoring_type';
    value: 'All' | MonitoringTypeLabel;
    view: ObservationsViewMode;
  };
  [MIXPANEL_EVENTS.OBSERVATION_CALCULATIONS_VIEWED]: ObservationCalculationsEventContext;
  [MIXPANEL_EVENTS.OBSERVATION_TABLE_EXPORTED]: ObservationCalculationsEventContext & {
    // Rows in the downloaded file, which is what the table's filters left visible.
    row_count: number;
  };
  [MIXPANEL_EVENTS.SPECIES_MERGED]: {
    count: number;
  };
  [MIXPANEL_EVENTS.ORGANIZATION_CREATED]: {
    organization_type?: string;
    has_country_code: boolean;
    num_managed_locations: number;
  };
  [MIXPANEL_EVENTS.USER_INVITED]: {
    role: string;
  };
  [MIXPANEL_EVENTS.USER_ROLE_UPDATED]: {
    new_role: string;
  };
  [MIXPANEL_EVENTS.REPORT_VIEWED]: {
    viewer_persona: 'accelerator_admin' | 'funder' | 'forester';
  };
  [MIXPANEL_EVENTS.REPORT_DOWNLOADED]: {
    report_type: string;
    format: string;
    row_count?: number;
  } & Partial<ReportExportEventProperties>;
  [MIXPANEL_EVENTS.REPORT_EXPORT_SELECTION_STARTED]: ReportExportEventContext;
  [MIXPANEL_EVENTS.FORM_VALIDATION_FAILED]: {
    form_name: string;
    error_count: number;
    fields_with_errors?: string[];
  };
  [MIXPANEL_EVENTS.SAVE_FAILED]: {
    entity_type: string;
    error_details?: string;
  };
  [MIXPANEL_EVENTS.MODAL_OPENED]: {
    modal_name: string;
  };
  [MIXPANEL_EVENTS.MODAL_ABANDONED]: {
    modal_name: string;
    time_open_seconds: number;
    product_area?: ProductArea;
  };
  [MIXPANEL_EVENTS.TABLE_VIEW_SELECTED]: TableViewEventContext & {
    view_type: 'default' | 'preset' | 'my_view';
    preset_name?: string;
    my_views_count?: number;
    user_role?: string;
  };
  [MIXPANEL_EVENTS.TABLE_VIEW_SAVE_STARTED]: TableViewEventContext & {
    source: TableViewSaveSource;
    user_role?: string;
  };
  [MIXPANEL_EVENTS.TABLE_VIEW_SAVED]: TableViewEventContext & {
    source: TableViewSaveSource;
    base_view: string;
    filter_count: number;
    filtered_columns: string[];
    has_sort: boolean;
    has_search: boolean;
    columns_reordered: boolean;
    my_views_count: number;
    user_role?: string;
  };
  [MIXPANEL_EVENTS.TABLE_VIEW_RENAMED]: TableViewEventContext;
  [MIXPANEL_EVENTS.TABLE_VIEW_DELETED]: TableViewEventContext;
  [MIXPANEL_EVENTS.SPECIES_INTELLIGENCE_BANNER_SHOWN]: {
    banner_type: SpeciesIntelligenceBannerType;
  };
  [MIXPANEL_EVENTS.SPECIES_INTELLIGENCE_BANNER_DISMISSED]: {
    banner_type: SpeciesIntelligenceBannerType;
  };
  [MIXPANEL_EVENTS.SPECIES_INTELLIGENCE_SETUP_PROMPT_SHOWN]: {
    project_count: number;
    trigger: string;
  };
  [MIXPANEL_EVENTS.SPECIES_INTELLIGENCE_SETUP_PROMPT_COMPLETED]: {
    project_count: number;
    countries_set: number;
    botanical_country_set: number;
  };
  [MIXPANEL_EVENTS.SPECIES_INTELLIGENCE_SETUP_PROMPT_CANCELLED]: {
    project_count: number;
  };
  [MIXPANEL_EVENTS.SPECIES_INTELLIGENCE_PROJECT_LOCATION_SET]: {
    project_id: number;
    country_code?: string;
    botanical_country_id?: string;
    set_at: 'creation' | 'edit';
  };
  [MIXPANEL_EVENTS.SPECIES_INTELLIGENCE_STATUS_INDICATOR_HOVERED]: {
    species_id: number;
    status_state: 'invasive' | 'introduced' | 'native' | 'unknown';
  };
  [MIXPANEL_EVENTS.SPECIES_INTELLIGENCE_CHECK_RUN]: {
    project_scope: 'all' | number;
    species_count: number;
  };
  [MIXPANEL_EVENTS.SPECIES_INTELLIGENCE_CHECK_COMPLETED]: {
    project_scope: 'all' | number;
    species_count: number;
    invasive_count: number;
    unknown_count: number;
    duration_ms: number;
  };
  [MIXPANEL_EVENTS.SPECIES_INTELLIGENCE_OVERRIDE_CREATED]: {
    project_scope?: number;
    species_id: number;
    justification_length: number;
  };
  [MIXPANEL_EVENTS.SPECIES_AUTOFILL_FIELD_EDITED]: {
    species_id?: number;
    field_name: string;
    time_since_autofill_ms: number;
  };
  [MIXPANEL_EVENTS.SPECIES_INTELLIGENCE_SOURCE_ATTRIBUTION_HOVERED]: {
    species_id: number;
    field_name?: string;
    source: string;
  };
};
