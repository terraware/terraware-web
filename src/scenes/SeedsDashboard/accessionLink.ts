import { type AttentionField } from 'src/components/seeds/database/accessionDrilldown';
import { APP_PATHS } from 'src/constants';
import { type GetSeedBankDashboardSummaryApiArg } from 'src/queries/generated/seedBankDashboard';
import { type AccessionState } from 'src/types/Accession';

export const accessionLink = (
  scope: GetSeedBankDashboardSummaryApiArg,
  filter: { stage: AccessionState } | { attention: AttentionField } | { speciesId: number } | { tab: 'bySpecies' }
) => {
  const params = new URLSearchParams({ organizationId: String(scope.organizationId), tab: 'byAccession' });
  Object.entries(filter).forEach(([name, value]) => params.set(name, String(value)));
  if ('speciesId' in filter) {
    params.set('activeOnly', 'true');
  } else if ('tab' in filter) {
    params.set('dashboard', 'true');
  }
  if (scope.facilityId !== undefined) {
    params.set('facilityId', String(scope.facilityId));
  }
  if (scope.noProject) {
    params.set('noProject', 'true');
  } else if (scope.projectId !== undefined) {
    params.set('projectId', String(scope.projectId));
  }
  return `${APP_PATHS.ACCESSIONS}?${params.toString()}`;
};
