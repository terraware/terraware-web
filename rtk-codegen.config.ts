import type { ConfigFile } from '@rtk-query/codegen-openapi';
import { readdirSync, rmSync } from 'fs';
import path from 'path';

require('dotenv').config();

const config: ConfigFile = {
  schemaFile: `${process.env.PUBLIC_TERRAWARE_API}/v3/api-docs`,
  apiFile: './src/queries/baseApi.ts',
  apiImport: 'baseApi',
  exportName: 'api',
  hooks: { queries: true, lazyQueries: true, mutations: true },
  outputFiles: {
    './src/queries/generated/acceleratorOrganizations.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/accelerator/organizations'),
    },
    './src/queries/generated/acceleratorProjects.ts': {
      filterEndpoints: (_, operation) =>
        operation.path === '/api/v1/accelerator/projects' ||
        operation.path === '/api/v1/accelerator/projects/{projectId}',
    },
    './src/queries/generated/acceleratorProjectSpecies.ts': {
      filterEndpoints: (_, operation) =>
        operation.path.startsWith('/api/v1/accelerator/projects/species') ||
        operation.path.startsWith('/api/v1/accelerator/projects/{projectId}/species') ||
        operation.path === '/api/v1/accelerator/species/{speciesId}/projects',
    },
    './src/queries/generated/acceleratorReports.ts': {
      filterEndpoints: (_, operation) =>
        (operation.path.startsWith('/api/v1/accelerator/projects/{projectId}/reports') &&
          !operation.path.startsWith('/api/v1/accelerator/projects/{projectId}/reports/indicators')) ||
        operation.path.startsWith('/api/v1/accelerator/reports/{reportId}'),
    },
    './src/queries/generated/applications.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/accelerator/applications'),
    },
    './src/queries/generated/countryBoundary.ts': {
      filterEndpoints: (_, operation) => operation.path === '/api/v1/countries/{countryCode}/boundary',
    },
    './src/queries/generated/deliveries.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/tracking/deliveries'),
    },
    './src/queries/generated/deliverables.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/accelerator/deliverables'),
    },
    './src/queries/generated/disclaimer.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/disclaimer'),
    },
    './src/queries/generated/emailNotificationSettings.ts': {
      filterEndpoints: (_, operation) => operation.path === '/api/v1/users/me/emailNotifications',
    },
    './src/queries/generated/users.ts': {
      filterEndpoints: (_, operation) =>
        operation.path === '/api/v1/users' ||
        operation.path === '/api/v1/users/me' ||
        operation.path === '/api/v1/users/me/security' ||
        operation.path === '/api/v1/users/me/security/authenticators/{credentialId}' ||
        operation.path === '/api/v1/users/me/security/passkeys/{credentialId}' ||
        operation.path === '/api/v1/users/{userId}',
    },
    './src/queries/generated/documentProducerDocuments.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/document-producer/documents'),
    },
    './src/queries/generated/documentProducerTemplates.ts': {
      filterEndpoints: (_, operation) => operation.path === '/api/v1/document-producer/templates',
    },
    './src/queries/generated/documentProducerValues.ts': {
      filterEndpoints: (_, operation) =>
        operation.path.startsWith('/api/v1/document-producer/projects/{projectId}/values') ||
        operation.path.startsWith('/api/v1/document-producer/projects/{projectId}/images'),
    },
    './src/queries/generated/documentProducerVariables.ts': {
      filterEndpoints: (_, operation) =>
        operation.path === '/api/v1/document-producer/variables' ||
        operation.path.startsWith('/api/v1/document-producer/projects/{projectId}/owners') ||
        operation.path.startsWith('/api/v1/document-producer/projects/{projectId}/workflow'),
    },
    './src/queries/generated/draftPlantingSites.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/tracking/draftSites'),
    },
    './src/queries/generated/events.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/events/'),
    },
    './src/queries/generated/activities.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/accelerator/activities'),
    },
    './src/queries/generated/facilities.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/facilities'),
    },
    './src/queries/generated/funderActivities.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/funder/activities'),
    },
    './src/queries/generated/funderProjects.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/funder/projects'),
    },
    './src/queries/generated/fundingEntities.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/funder/entities'),
    },
    './src/queries/generated/globalRoles.ts': {
      filterEndpoints: (_, operation) =>
        operation.path.startsWith('/api/v1/globalRoles') || operation.path === '/api/v1/users/{userId}/globalRoles',
    },
    './src/queries/generated/indicators.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/indicators'),
    },
    './src/queries/generated/mapbox.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/tracking/mapbox'),
    },
    './src/queries/generated/moduleEvents.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/accelerator/events'),
    },
    './src/queries/generated/modules.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/accelerator/modules'),
    },
    './src/queries/generated/notifications.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/notifications'),
    },
    './src/queries/generated/nurseryBatches.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/nursery/batches'),
    },
    './src/queries/generated/nurserySummaries.ts': {
      filterEndpoints: (_, operation) =>
        operation.path === '/api/v1/nursery/summary' ||
        operation.path === '/api/v1/nursery/facilities/{facilityId}/summary' ||
        operation.path === '/api/v1/nursery/species/{speciesId}/summary',
    },
    './src/queries/generated/nurseryWithdrawals.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/nursery/withdrawals'),
    },
    './src/queries/generated/observations.ts': {
      filterEndpoints: (_, operation) =>
        operation.path.startsWith('/api/v1/tracking/observations') &&
        !operation.path.includes('{observationId}/splats'),
    },
    './src/queries/generated/organizations.ts': {
      filterEndpoints: (_, operation) =>
        operation.path === '/api/v1/organizations' ||
        operation.path === '/api/v1/organizations/{organizationId}' ||
        operation.path === '/api/v1/organizations/{organizationId}/location' ||
        operation.path === '/api/v1/organizations/{organizationId}/roles',
    },
    './src/queries/generated/organizationUsers.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/organizations/{organizationId}/users'),
    },
    './src/queries/generated/organizationFeatures.ts': {
      filterEndpoints: (_, operation) => operation.path === '/api/v1/organizations/{organizationId}/features',
    },
    './src/queries/generated/organizationMedia.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/organizations/{organizationId}/media'),
    },
    './src/queries/generated/observationSplats.ts': {
      filterEndpoints: (_, operation) =>
        operation.path === '/api/v1/tracking/observations/{observationId}/splats' && operation.verb === 'get',
    },
    './src/queries/generated/splats.ts': {
      filterEndpoints: (_, operation) =>
        operation.path === '/api/v1/splats' || operation.path.startsWith('/api/v1/splats/'),
      flattenArg: false,
    },
    './src/queries/generated/plantingSites.ts': {
      filterEndpoints: (_, operation) =>
        operation.path.startsWith('/api/v1/tracking/sites') &&
        !operation.path.startsWith('/api/v1/tracking/sites/{id}/plotSettings') &&
        !operation.path.startsWith('/api/v1/tracking/sites/{id}/thumbnail'),
    },
    './src/queries/generated/plotSettings.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/tracking/sites/{id}/plotSettings'),
      endpointOverrides: [{ pattern: 'previewPlotSettings', type: 'query' }],
    },
    './src/queries/generated/preferences.ts': {
      filterEndpoints: (_, operation) =>
        operation.path === '/api/v1/users/me/preferences' || operation.path === '/api/v1/users/me/cookies',
    },
    './src/queries/generated/projects.ts': {
      filterEndpoints: (_, operation) =>
        operation.path.startsWith('/api/v1/projects') && !operation.path.includes('{id}/internalUsers'),
    },
    './src/queries/generated/projectInternalUsers.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/projects/{id}/internalUsers'),
    },
    './src/queries/generated/projectModules.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/accelerator/projects/{projectId}/modules'),
    },
    './src/queries/generated/publishedReports.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/funder/reports'),
    },
    './src/queries/generated/projectScores.ts': {
      filterEndpoints: (_, operation) => operation.path === '/api/v2/accelerator/projects/{projectId}/scores',
    },
    './src/queries/generated/seedFundReports.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/reports'),
    },
    './src/queries/generated/substrata.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/tracking/substrata'),
    },
    './src/queries/generated/strata.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/tracking/strata'),
    },
    './src/queries/generated/siteThumbnail.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/tracking/sites/{id}/thumbnail'),
    },
    './src/queries/generated/accessionsV1.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/seedbank/accessions'),
    },
    './src/queries/generated/accessionsV2.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v2/seedbank/accessions'),
    },
    './src/queries/generated/seedBankSummary.ts': {
      filterEndpoints: (_, operation) =>
        (operation.path === '/api/v1/seedbank/summary' ||
          operation.path === '/api/v1/seedbank/species/{speciesId}/summary') &&
        operation.verb === 'get',
    },
    './src/queries/generated/seedBankDashboard.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/seedbank/dashboard/'),
    },
    './src/queries/generated/seedBankStalledLimits.ts': {
      filterEndpoints: (_, operation) => operation.path === '/api/v1/seedbank/stalledLimits',
    },
    './src/queries/generated/userInternalInterests.ts': {
      filterEndpoints: (_, operation) => operation.path === '/api/v1/users/{userId}/internalInterests',
    },
    './src/queries/generated/t0.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/tracking/t0'),
    },
    './src/queries/generated/plantingSeasons.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/planting-seasons'),
    },
    './src/queries/generated/species.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/species'),
    },
    './src/queries/generated/stats.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/tracking/stats'),
    },
    './src/queries/generated/timeZones.ts': {
      filterEndpoints: (_, operation) => operation.path === '/api/v1/i18n/timeZones',
    },
    './src/queries/generated/support.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/support'),
    },
    './src/queries/generated/publicStatistics.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/public/statistics'),
    },
    './src/queries/generated/projectVotes.ts': {
      filterEndpoints: (_, operation) => operation.path === '/api/v1/accelerator/projects/{projectId}/votes',
    },
    './src/queries/generated/savedTableViews.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/users/me/savedTableViews'),
    },
    './src/queries/generated/search.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/search'),
    },
    './src/queries/generated/withdrawalCustomPurposes.ts': {
      filterEndpoints: (_, operation) => operation.path.startsWith('/api/v1/withdrawalCustomPurposes'),
    },
  },
  prettierConfigFile: '.prettierrc.cjs',
  flattenArg: true,
};

const generatedDir = './src/queries/generated';

readdirSync(generatedDir).forEach((file) => rmSync(path.join(generatedDir, file), { force: true }));

export default config;
