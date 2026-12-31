import { type JSX, useRef, useState } from 'react';

import { Alert, Box, CircularProgress, Divider, Grid, Typography } from '@mui/material';
import { skipToken } from '@reduxjs/toolkit/query';
import { Button } from '@terraware/web-components';

import PageSnackbar from 'src/components/PageSnackbar';
import Card from 'src/components/common/Card';
import Dropdown from 'src/components/common/Dropdown';
import TfMain from 'src/components/common/TfMain';
import useNavigateTo from 'src/hooks/useNavigateTo';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import useUpdateUserPreferences from 'src/hooks/useUpdateUserPreferences';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { useLocalization } from 'src/providers';
import { useGetUserPreferencesQuery } from 'src/queries/generated/preferences';
import { useListProjectsQuery } from 'src/queries/generated/projects';
import {
  type SeedBankDashboardSummaryResponsePayload,
  useGetSeedBankDashboardCollectionSitesQuery,
  useGetSeedBankDashboardSummaryQuery,
} from 'src/queries/generated/seedBankDashboard';
import { type Organization } from 'src/types/Organization';
import { isAdmin, isManagerOrHigher } from 'src/utils/organization';

import CollectionSites from './CollectionSites';
import NeedsAttention from './NeedsAttention';
import SeedBankActivity from './SeedBankActivity';
import SeedBankOnboarding from './SeedBankOnboarding';
import SeedBankTotals from './SeedBankTotals';
import SeedBankViability from './SeedBankViability';
import SpeciesInventory from './SpeciesInventory';

const ALL = 'all';
const NO_PROJECT = 'none';
const PREFERENCE = 'seedsDashboardScope';

type ScopeSelection = { seedBank?: string; project?: string };

const countAccessions = (summary: SeedBankDashboardSummaryResponsePayload) =>
  Object.values(summary.accessionsByState).reduce((total, count) => total + count, 0);

const SeedsDashboardV2 = ({ organization }: { organization: Organization }): JSX.Element => {
  const { strings } = useLocalization();
  const { goToNewAccession } = useNavigateTo();
  const trackEvent = useTrackEvent();
  const organizationId = organization.id;
  const seedBanks = (organization.facilities ?? []).filter(({ type }) => type === 'Seed Bank');
  const canAddAccessions = isManagerOrHigher(organization);
  const { currentData: projectsData, isError: projectsFailed } = useListProjectsQuery(organizationId);
  const projects = projectsData?.projects ?? [];
  const { currentData: preferencesData, isError: preferencesFailed } = useGetUserPreferencesQuery(organizationId);
  const updatePreferences = useUpdateUserPreferences();
  const pendingSave = useRef(Promise.resolve());
  const [selection, setSelection] = useState<ScopeSelection>();
  const saved = preferencesData?.preferences?.[PREFERENCE] as ScopeSelection | undefined;
  const preferred = selection ?? saved;

  const {
    currentData: orgSummary,
    isError: orgSummaryFailed,
    refetch: refreshSummary,
  } = useGetSeedBankDashboardSummaryQuery(seedBanks.length ? { organizationId } : skipToken);
  const hasAccessions = orgSummary !== undefined && countAccessions(orgSummary) > 0;
  const checkProjectCoverage = hasAccessions && projects.length > 0;
  const { currentData: unassignedSummary, isError: unassignedFailed } = useGetSeedBankDashboardSummaryQuery(
    checkProjectCoverage ? { organizationId, noProject: true } : skipToken
  );
  const showSeedBank = seedBanks.length > 1 && hasAccessions;
  const showProject =
    checkProjectCoverage &&
    unassignedSummary !== undefined &&
    countAccessions(unassignedSummary) < countAccessions(orgSummary);
  const seedBank =
    showSeedBank && seedBanks.some(({ id }) => String(id) === preferred?.seedBank) ? (preferred?.seedBank ?? ALL) : ALL;
  const project =
    showProject && (preferred?.project === NO_PROJECT || projects.some(({ id }) => String(id) === preferred?.project))
      ? (preferred?.project ?? ALL)
      : ALL;
  const ready =
    orgSummary !== undefined &&
    projectsData !== undefined &&
    (preferencesData !== undefined || preferencesFailed) &&
    (!checkProjectCoverage || unassignedSummary !== undefined);
  const scoped = seedBank !== ALL || project !== ALL;
  const scope = {
    organizationId,
    facilityId: seedBank === ALL ? undefined : Number(seedBank),
    projectId: project === ALL || project === NO_PROJECT ? undefined : Number(project),
    noProject: project === NO_PROJECT || undefined,
  };
  const { currentData: scopedSummary, isError: scopedFailed } = useGetSeedBankDashboardSummaryQuery(
    ready && scoped ? scope : skipToken
  );
  const summary = scoped ? scopedSummary : orgSummary;
  const hasActiveAccessions = !!summary?.activeAccessions;
  const { currentData: collectionSites } = useGetSeedBankDashboardCollectionSitesQuery(
    ready && summary && countAccessions(summary) > 0 ? scope : skipToken
  );
  const alongsideMap = !!collectionSites?.hasData && collectionSites.points.length > 0;
  const failed =
    orgSummaryFailed || projectsFailed || (checkProjectCoverage && unassignedFailed) || (scoped && scopedFailed);

  const select = (value: ScopeSelection) => {
    const next = { seedBank, project, ...value };
    setSelection(next);
    pendingSave.current = pendingSave.current
      .then(() => updatePreferences({ [PREFERENCE]: next }, organizationId))
      .then(() => undefined)
      .catch(() => undefined);
  };

  const applyFilter = (filter: 'seedBank' | 'project', value: string) => {
    if (value === (filter === 'seedBank' ? seedBank : project)) {
      return;
    }
    trackEvent(MIXPANEL_EVENTS.SEEDS_DASHBOARD_FILTER_APPLIED, {
      filter: filter === 'seedBank' ? 'seed_bank' : 'project',
      all_selected: value === ALL,
    });
    select({ [filter]: value });
  };

  const addAccession = (state: 'empty_filter' | 'only_used_up') => {
    trackEvent(MIXPANEL_EVENTS.SEEDS_DASHBOARD_EMPTY_STATE_ACTION, { state, action: 'add_accession' });
    goToNewAccession();
  };

  const filterWidth = { xs: '100%', sm: 200 };
  const showFilters = ready && (showSeedBank || showProject);
  const scopeLabel = [
    seedBanks.find(({ id }) => String(id) === seedBank)?.name,
    project === NO_PROJECT ? strings.NO_PROJECT : projects.find(({ id }) => String(id) === project)?.name,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <TfMain>
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          alignItems: { sm: 'center' },
          gap: 2,
          mb: 3,
          pt: { sm: showFilters ? 1 : 0 },
        }}
      >
        <Typography component='h1' sx={{ fontSize: 24, fontWeight: 600, flexShrink: 0 }}>
          {strings.SEEDS_DASHBOARD}
        </Typography>
        {showFilters && <Divider orientation='vertical' flexItem sx={{ display: { xs: 'none', sm: 'block' } }} />}
        {ready && showSeedBank && (
          <Box sx={{ width: filterWidth, minWidth: 0 }}>
            <Dropdown
              id='seed-bank-selector'
              label={strings.SEED_BANK}
              values={[
                { label: strings.ALL_SEED_BANKS, value: ALL },
                ...seedBanks.map(({ id, name }) => ({ label: name, value: String(id) })),
              ]}
              selected={seedBank}
              onChange={(value) => applyFilter('seedBank', value)}
            />
          </Box>
        )}
        {ready && showProject && (
          <Box sx={{ width: filterWidth, minWidth: 0 }}>
            <Dropdown
              id='seed-project-selector'
              label={strings.PROJECT}
              values={[
                { label: strings.ALL_PROJECTS, value: ALL },
                ...projects.map(({ id, name }) => ({ label: name, value: String(id) })),
                { label: strings.NO_PROJECT, value: NO_PROJECT },
              ]}
              selected={project}
              onChange={(value) => applyFilter('project', value)}
            />
          </Box>
        )}
      </Box>
      <PageSnackbar pageKey='seeds' />
      {seedBanks.length === 0 || (orgSummary && !hasAccessions) ? (
        <SeedBankOnboarding
          organizationId={organizationId}
          seedBanks={seedBanks}
          canAddSeedBank={isAdmin(organization)}
          canAddAccessions={canAddAccessions}
          onImport={() => {
            void refreshSummary();
          }}
        />
      ) : failed ? (
        <Alert severity='error'>{strings.GENERIC_ERROR}</Alert>
      ) : !ready || !summary ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', padding: 3 }}>
          <CircularProgress aria-label={strings.LOADING} />
        </Box>
      ) : countAccessions(summary) === 0 ? (
        <Card>
          <Typography component='h2' sx={{ fontSize: 20, fontWeight: 600 }}>
            {strings.formatString(strings.NO_ACCESSIONS_IN_SCOPE, scopeLabel)}
          </Typography>
          <Typography sx={{ mt: 1 }}>{strings.SHOW_ALL_SEED_BANKS_AND_PROJECTS_DESCRIPTION}</Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 2 }}>
            {canAddAccessions && <Button label={strings.NEW_ACCESSION} onClick={() => addAccession('empty_filter')} />}
            <Button
              label={strings.SHOW_ALL_SEED_BANKS_AND_PROJECTS}
              priority={canAddAccessions ? 'secondary' : 'primary'}
              onClick={() => {
                trackEvent(MIXPANEL_EVENTS.SEEDS_DASHBOARD_EMPTY_STATE_ACTION, {
                  state: 'empty_filter',
                  action: 'show_all',
                });
                select({ seedBank: ALL, project: ALL });
              }}
            />
          </Box>
        </Card>
      ) : (
        <Grid container spacing={3}>
          {!hasActiveAccessions && (
            <Grid size={12} sx={{ order: { lg: -3 } }}>
              <Alert
                severity='info'
                action={
                  canAddAccessions ? (
                    <Button label={strings.NEW_ACCESSION} onClick={() => addAccession('only_used_up')} size='small' />
                  ) : undefined
                }
                sx={{ flexWrap: 'wrap' }}
              >
                <Typography sx={{ fontWeight: 600 }}>{strings.NO_ACTIVE_SEED}</Typography>
                {strings.ALL_ACCESSIONS_USED_UP}
              </Alert>
            </Grid>
          )}
          <Grid size={12} sx={{ order: { lg: -2 } }}>
            <SeedBankTotals scope={scope} summary={summary} />
          </Grid>
          {hasActiveAccessions && (
            <Grid size={{ xs: 12, lg: alongsideMap ? 5 : 12 }}>
              <NeedsAttention
                counts={summary.needsAttention}
                scope={scope}
                alongsideMap={alongsideMap}
                canEditLimits={canAddAccessions}
              />
            </Grid>
          )}
          {alongsideMap && (
            <Grid size={{ xs: 12, lg: hasActiveAccessions ? 7 : 12 }} sx={{ order: { lg: -1 } }}>
              <CollectionSites data={collectionSites} organizationId={organizationId} />
            </Grid>
          )}
          {hasActiveAccessions && (
            <Grid size={12}>
              <SpeciesInventory key={`${organizationId}/${seedBank}/${project}`} scope={scope} />
            </Grid>
          )}
          <Grid size={12}>
            <SeedBankActivity scope={scope} />
          </Grid>
          {hasActiveAccessions && <SeedBankViability scope={scope} />}
        </Grid>
      )}
    </TfMain>
  );
};

export default SeedsDashboardV2;
