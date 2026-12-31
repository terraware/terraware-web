import { type JSX, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { Alert, Chip, Container, Grid, Stack, useTheme } from '@mui/material';
import { DropdownItem, Message, Tabs } from '@terraware/web-components';

import Page from 'src/components/Page';
import BlockingSpinner from 'src/components/common/BlockingSpinner';
import EmptyMessage from 'src/components/common/EmptyMessage';
import { downloadCsvTemplateHandler } from 'src/components/common/ImportModal';
import OptionsMenu from 'src/components/common/OptionsMenu';
import TfMain from 'src/components/common/TfMain';
import Button from 'src/components/common/button/Button';
import { APP_PATHS } from 'src/constants';
import useNavigateTo from 'src/hooks/useNavigateTo';
import { useOrganizationSpecies } from 'src/hooks/useOrganizationSpecies';
import { useProjects } from 'src/hooks/useProjects';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useLocalization, useOrganization, useUser } from 'src/providers/hooks';
import { useLazyGetAccessionsListUploadTemplateQuery } from 'src/queries/generated/accessionsV2';
import { useGetAccessionStalledLimitsQuery } from 'src/queries/generated/seedBankStalledLimits';
import {
  ALL_ACCESSION_FIELDS,
  useLazyGetPendingAccessionsQuery,
  useLazySearchAccessionsQuery,
} from 'src/queries/search/accessions';
import SelectSeedBankModal from 'src/scenes/SeedBanksRouter/SelectSeedBankModal';
import strings from 'src/strings';
import { stateName } from 'src/types/Accession';
import { Facility } from 'src/types/Facility';
import { SearchResponseElementWithId } from 'src/types/Search';
import { isAdmin } from 'src/utils/organization';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import useStickyTabs from 'src/utils/useStickyTabs';

import AccessionsBySpeciesTable from './AccessionsBySpeciesTable';
import AccessionsTable from './AccessionsTable';
import ImportAccessionsModal from './ImportAccessionsModal';
import { getAccessionDrilldown } from './accessionDrilldown';

const PREF_DISMISSED_CHECKIN_IDS = 'dismissedCheckInAccessionIds';

type DatabaseProps = {
  hasSeedBanks: boolean;
  hasSpecies: boolean;
  speciesLoading?: boolean;
  reloadData?: () => void;
};

export default function Database(props: DatabaseProps): JSX.Element {
  const { hasSeedBanks, hasSpecies, speciesLoading, reloadData } = props;

  const { selectedOrganization } = useOrganization();
  const { activeLocale } = useLocalization();
  const { userPreferences, updateUserPreferences } = useUser();
  const { isMobile } = useDeviceInfo();
  const theme = useTheme();
  const navigate = useSyncNavigate();
  const { goToNewAccession } = useNavigateTo();
  const { availableProjects: projects } = useProjects();
  const [params, setParams] = useSearchParams();
  const { criteria, projectId, noProject, stage, attention, facilityId, speciesId } = useMemo(
    () => getAccessionDrilldown(params),
    [params]
  );
  const { findSpeciesById } = useOrganizationSpecies({ organizationId: selectedOrganization?.id });
  const { currentData: limits, isError: limitsFailed } = useGetAccessionStalledLimitsQuery(
    selectedOrganization?.id ?? 0,
    { skip: attention !== 'stalled' || !selectedOrganization }
  );

  const [selectedFacility, setSelectedFacility] = useState<Facility | undefined>();
  const [selectSeedBankForImportModalOpen, setSelectSeedBankForImportModalOpen] = useState(false);
  const [openImportModal, setOpenImportModal] = useState(false);

  const [fetchAccessions, searchAccessionsResult] = useLazySearchAccessionsQuery();
  const reloadAccessions = useCallback(() => {
    if (selectedOrganization) {
      void fetchAccessions({
        organizationId: selectedOrganization.id,
        fields: ALL_ACCESSION_FIELDS,
        searchCriteria: criteria,
      });
    }
  }, [criteria, fetchAccessions, selectedOrganization]);
  useEffect(reloadAccessions, [reloadAccessions]);
  const searchResults: SearchResponseElementWithId[] | null | undefined = searchAccessionsResult.isError
    ? null
    : (searchAccessionsResult.currentData as SearchResponseElementWithId[] | undefined);

  const [fetchPendingAccessions, pendingAccessionsResult] = useLazyGetPendingAccessionsQuery();
  useEffect(() => {
    if (selectedOrganization) {
      void fetchPendingAccessions(selectedOrganization.id);
    }
  }, [fetchPendingAccessions, selectedOrganization]);
  const pendingAccessions: SearchResponseElementWithId[] | null | undefined = pendingAccessionsResult.isError
    ? null
    : pendingAccessionsResult.data;

  const [fetchAccessionsListUploadTemplate] = useLazyGetAccessionsListUploadTemplateQuery();

  const isOnboarded = hasSeedBanks && hasSpecies;
  const hasDrilldown = Object.keys(criteria).length > 0;

  const handleViewCollections = () => {
    navigate(APP_PATHS.CHECKIN);
  };

  const dismissedCheckInIds = useMemo(
    () => (userPreferences[PREF_DISMISSED_CHECKIN_IDS] as string[] | undefined) ?? [],
    [userPreferences]
  );

  const hasNewPendingAccessions = useMemo(
    () => (pendingAccessions ?? []).some((a) => !dismissedCheckInIds.includes(a.id)),
    [dismissedCheckInIds, pendingAccessions]
  );

  const dismissCheckInBanner = useCallback(() => {
    const knownIds = new Set((searchResults ?? []).map((a) => a.id));
    const prunedExisting = hasDrilldown ? dismissedCheckInIds : dismissedCheckInIds.filter((id) => knownIds.has(id));
    const newIds = Array.from(new Set([...prunedExisting, ...(pendingAccessions ?? []).map((a) => a.id)]));
    void updateUserPreferences({ ...userPreferences, [PREF_DISMISSED_CHECKIN_IDS]: newIds });
  }, [dismissedCheckInIds, hasDrilldown, pendingAccessions, searchResults, updateUserPreferences, userPreferences]);

  const onSeedBankForImportSelected = (selectedFacilityOnModal: Facility | undefined) => {
    setSelectSeedBankForImportModalOpen(false);
    if (selectedFacilityOnModal) {
      setSelectedFacility(selectedFacilityOnModal);
      setOpenImportModal(true);
    }
  };

  const goTo = (appPath: string) => {
    navigate({ pathname: appPath });
  };

  const onOptionItemClick = (optionItem: DropdownItem) => {
    if (optionItem.value === 'import') {
      setSelectSeedBankForImportModalOpen(true);
    } else if (optionItem.value === 'checkin') {
      handleViewCollections();
    }
  };

  const getEmptyState = () => {
    const emptyState = [];

    if (!hasSeedBanks) {
      emptyState.push({
        title: strings.ADD_SEED_BANKS,
        text: strings.ACCESSIONS_ONBOARDING_SEEDBANKS_MSG,
        buttonText: strings.GO_TO_SEED_BANKS,
        onClick: () => goTo(APP_PATHS.SEED_BANKS),
      });
    }

    if (!hasSpecies) {
      emptyState.push({
        title: strings.CREATE_SPECIES_LIST,
        text: strings.ACCESSIONS_ONBOARDING_SPECIES_MSG,
        buttonText: strings.GO_TO_SPECIES,
        onClick: () => goTo(APP_PATHS.SPECIES),
        disabled: !hasSeedBanks,
        altItem: {
          title: strings.IMPORT_ACCESSIONS_ALT_TITLE,
          text: strings.IMPORT_ACCESSIONS_WITH_TEMPLATE,
          linkText: strings.DOWNLOAD_THE_CSV_TEMPLATE,
          onLinkClick: () =>
            downloadCsvTemplateHandler(
              () => fetchAccessionsListUploadTemplate().unwrap(),
              strings.TEMPLATE_FILENAME_ACCESSIONS
            ),
          buttonText: strings.IMPORT_ACCESSIONS,
          onClick: () => setSelectSeedBankForImportModalOpen(true),
        },
      });
    }

    return emptyState;
  };

  const emptyStateSpacer = () => <Grid size={12} sx={{ padding: theme.spacing(3) }} />;

  const messageStyles = {
    margin: '0 auto',
    maxWidth: '800px',
    padding: '48px',
    width: '800px',
  };

  const tabs = useMemo(() => {
    if (!activeLocale) {
      return [];
    }
    return [
      {
        id: 'byAccession',
        label: strings.BY_ACCESSION,
        children: (
          <AccessionsTable
            searchResults={searchResults}
            isFetching={searchAccessionsResult.isFetching}
            projects={projects}
            reloadData={reloadAccessions}
          />
        ),
      },
      {
        id: 'bySpecies',
        label: strings.BY_SPECIES,
        children: <AccessionsBySpeciesTable searchResults={searchResults} reloadData={reloadAccessions} />,
      },
    ];
  }, [activeLocale, searchResults, searchAccessionsResult.isFetching, projects, reloadAccessions]);

  const { activeTab, onChangeTab } = useStickyTabs({
    defaultTab: 'byAccession',
    tabs,
    viewIdentifier: 'accessions-database',
  });

  if (!selectedOrganization || speciesLoading) {
    return (
      <TfMain>
        <BlockingSpinner />
      </TfMain>
    );
  }

  const filterLabels = {
    species: speciesId && (findSpeciesById(Number(speciesId))?.scientificName ?? speciesId),
    active: speciesId && strings.ACTIVE_ACCESSIONS,
    facility:
      facilityId && (selectedOrganization.facilities?.find(({ id }) => String(id) === facilityId)?.name ?? facilityId),
    project: noProject
      ? strings.NO_PROJECT
      : projectId && (projects?.find(({ id }) => String(id) === projectId)?.name ?? projectId),
    stage: stage && stateName(stage),
    attention:
      attention &&
      {
        stalled: strings.STALLED,
        aging: strings.AGING,
        uncounted: strings.UNCOUNTED,
        missingSpecies: strings.MISSING_SPECIES,
      }[attention],
  };
  const activeFilters = Object.entries(filterLabels).filter(([, label]) => label);
  const clearDrilldown = () => {
    const next = new URLSearchParams(params);
    ['projectId', 'noProject', 'stage', 'attention', 'facilityId', 'speciesId', 'activeOnly', 'dashboard'].forEach(
      (key) => next.delete(key)
    );
    void setParams(next);
  };
  const stalledLimitLabels = limits
    ? [
        [strings.AWAITING_CHECK_IN, limits.awaitingCheckInDays],
        [strings.AWAITING_PROCESSING, limits.awaitingProcessingDays],
        [strings.PROCESSING, limits.processingDays],
        [strings.DRYING, limits.dryingDays],
      ]
        .map(([label, days]) => `${label}: ${strings.formatString(strings.X_DAYS, days).toString()}`)
        .join(' · ')
    : undefined;

  return (
    <>
      {selectedFacility && (
        <ImportAccessionsModal
          open={openImportModal}
          onClose={() => setOpenImportModal(false)}
          facility={selectedFacility}
          reloadData={reloadData}
        />
      )}
      {selectedOrganization && (
        <SelectSeedBankModal open={selectSeedBankForImportModalOpen} onClose={onSeedBankForImportSelected} />
      )}
      <Page
        title={strings.ACCESSIONS}
        titleComponent='h1'
        contentStyle={{ display: 'block' }}
        rightComponent={
          isOnboarded ? (
            <>
              <Button
                label={isMobile ? undefined : strings.NEW_ACCESSION}
                icon='plus'
                onClick={goToNewAccession}
                size='medium'
                id='newAccession'
              />
              <OptionsMenu
                onOptionItemClick={onOptionItemClick}
                optionItems={[
                  { label: strings.CHECKIN_ACCESSIONS, value: 'checkin' },
                  { label: strings.IMPORT, value: 'import' },
                ]}
              />
            </>
          ) : undefined
        }
      >
        {hasNewPendingAccessions && (
          <Grid size={12} sx={{ marginBottom: theme.spacing(2) }}>
            <Message
              onClose={dismissCheckInBanner}
              showCloseButton
              type='page'
              priority='info'
              title={strings.CHECKIN_ACCESSIONS}
              body={strings.formatString(strings.CHECK_IN_MESSAGE, (pendingAccessions ?? []).length).toString()}
              pageButtons={[
                <Button
                  key='1'
                  label={strings.VIEW}
                  onClick={handleViewCollections}
                  size='small'
                  priority='secondary'
                  type='passive'
                />,
              ]}
            />
          </Grid>
        )}
        <Container maxWidth={false} disableGutters sx={{ padding: 0 }}>
          {activeFilters.length > 0 && (
            <Stack direction='row' sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2 }}>
              {activeFilters.map(([key, label]) => (
                <Chip key={key} label={label} />
              ))}
              <Button label={strings.CLEAR_ALL_FILTERS} onClick={clearDrilldown} type='passive' size='small' />
            </Stack>
          )}
          {attention === 'stalled' && (
            <Alert severity={limitsFailed ? 'error' : 'info'} sx={{ mb: 2 }}>
              {limitsFailed ? strings.GENERIC_ERROR : (stalledLimitLabels ?? strings.LOADING)}
            </Alert>
          )}
          {isOnboarded || (hasSeedBanks && hasDrilldown) ? (
            <Tabs activeTab={activeTab} onChangeTab={onChangeTab} tabs={tabs} />
          ) : isAdmin(selectedOrganization) ? (
            <Container maxWidth={false} sx={{ padding: '32px 0' }}>
              {!isMobile && emptyStateSpacer()}
              <EmptyMessage title={strings.ONBOARDING_ADMIN_TITLE} rowItems={getEmptyState()} sx={messageStyles} />
            </Container>
          ) : (
            <Container maxWidth={false} sx={{ padding: '32px 0' }}>
              {!isMobile && emptyStateSpacer()}
              <EmptyMessage
                title={strings.REACH_OUT_TO_ADMIN_TITLE}
                text={strings.NO_SEEDBANKS_NON_ADMIN_MSG}
                sx={messageStyles}
              />
            </Container>
          )}
        </Container>
      </Page>
    </>
  );
}
