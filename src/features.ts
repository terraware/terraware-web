import { useGetUserPreferencesQuery } from 'src/queries/generated/preferences';
import { useGetMyselfQuery } from 'src/queries/generated/users';
import env from 'src/utils/useEnvironment';
import { isTerraformationEmail } from 'src/utils/user';

export type FeatureName =
  | 'Show Production View'
  | 'Virtual Monitoring Plots'
  | 'Scheduled Biomass Monitoring Observations'
  | 'Baseline Survey'
  | 'Non-Partner Reports'
  | 'Reporting Usability Improvements'
  | 'Year-by-Year Report Target Settings'
  | 'Report Rich Text'
  | 'Plot Selection Params'
  | 'Account Security'
  | 'Seed Bank Species Page';

export type Feature = {
  name: FeatureName;
  preferenceName: string;
  // whether this feature check is active
  active: boolean;
  // whether this feature is enabled for all, if not, check user preference
  // feature is usually enabled prior to release - gives devs time to clean up code
  enabled: boolean;
  // whether this feature is open to Terraformation employees on production (matches user email)
  allowInternalProduction: boolean;
  description: string[];
  disclosure: string[];
  get?: () => boolean;
  set?: (val: boolean) => void;
};

// list of feature names and associated properties
export const OPT_IN_FEATURES: Feature[] = [
  {
    name: 'Show Production View',
    preferenceName: 'showProductionUIView',
    active: true,
    enabled: false,
    allowInternalProduction: false,
    description: ['Allow testing production view without any WIP UI features.'],
    disclosure: [
      'Does not test against production servers.',
      'Clear "productionView" from session storage to clear this preference.',
    ],
    get: env().isForcedProductionView,
    set: env().forceProductionView,
  },
  {
    name: 'Virtual Monitoring Plots',
    preferenceName: 'virtualMonitoringPlots',
    active: true,
    enabled: false,
    allowInternalProduction: false,
    description: ['Support for virtual monitoring plots'],
    disclosure: ['This is a WIP'],
  },
  {
    name: 'Scheduled Biomass Monitoring Observations',
    preferenceName: 'scheduledBiomassMonitoringObservations',
    active: true,
    enabled: false,
    allowInternalProduction: false,
    description: ['Support for scheduling biomass monitoring observations.'],
    disclosure: ['This is a WIP'],
  },
  {
    name: 'Baseline Survey',
    preferenceName: 'baselineSurveyObservations',
    active: true,
    enabled: false,
    allowInternalProduction: false,
    description: ['Schedule Baseline Survey observations. Requires Scheduled Biomass Monitoring Observations.'],
    disclosure: ['This is a WIP'],
  },
  {
    name: 'Non-Partner Reports',
    preferenceName: 'nonPartnerReports',
    active: true,
    enabled: false,
    allowInternalProduction: false,
    description: ['Support reporting and indicator settings for non-partner projects.'],
    disclosure: ['This is a WIP'],
  },
  {
    name: 'Reporting Usability Improvements',
    preferenceName: 'reportingUsabilityImprovements',
    active: true,
    enabled: false,
    allowInternalProduction: false,
    description: ['Usability improvements to the reporting experience.'],
    disclosure: ['This is a WIP'],
  },
  {
    name: 'Year-by-Year Report Target Settings',
    preferenceName: 'yearByYearReportTargetSettings',
    active: true,
    enabled: false,
    allowInternalProduction: false,
    description: ['Set report targets year by year.'],
    disclosure: ['This is a WIP'],
  },
  {
    name: 'Report Rich Text',
    preferenceName: 'reportRichText',
    active: true,
    enabled: false,
    allowInternalProduction: false,
    description: ['Write the narrative fields of a report as rich text.'],
    disclosure: ['This is a WIP'],
  },
  {
    name: 'Plot Selection Params',
    preferenceName: 'plotSelectionParams',
    active: true,
    enabled: false,
    allowInternalProduction: false,
    description: ['View assigned plot settings for planting sites.'],
    disclosure: ['This is a WIP'],
  },
  {
    name: 'Account Security',
    preferenceName: 'accountSecurity',
    active: true,
    enabled: false,
    allowInternalProduction: false,
    description: ['Change your password from account settings.'],
    disclosure: ['This is a WIP'],
  },
  {
    name: 'Seed Bank Species Page',
    preferenceName: 'seedBankSpeciesPage',
    active: true,
    enabled: false,
    allowInternalProduction: false,
    description: ['View seed bank statistics and accessions for a species.'],
    disclosure: ['This is a WIP'],
  },
];

type FeatureMap = { [key: string]: Feature };

const FEATURE_MAP: FeatureMap = {};

// create a reverse map of feature name to feature map
OPT_IN_FEATURES.forEach((feature) => {
  FEATURE_MAP[feature.name] = feature;
});

/**
 * Hook to check if a feature is enabled
 */
export const useFeatureEnabled = (name: FeatureName): boolean => {
  const { isProduction } = env();
  const feature = FEATURE_MAP[name];

  const { currentData: preferencesData } = useGetUserPreferencesQuery(undefined);
  const { currentData: userData } = useGetMyselfQuery();

  if (!feature) {
    return false;
  }

  if (feature.get) {
    return feature.get();
  }

  if (!feature.active || feature.enabled) {
    return feature.enabled;
  }

  if (!isProduction) {
    return preferencesData?.preferences?.[feature.preferenceName] === true;
  }

  return feature.allowInternalProduction && isTerraformationEmail(userData?.user.email);
};
