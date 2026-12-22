import { useCallback, useEffect, useMemo } from 'react';
import { Navigate, Route, Routes } from 'react-router';

import { Box, Slide, useTheme } from '@mui/material';

import ErrorBoundary from 'src/ErrorBoundary';
import ProjectsRouter from 'src/components/Projects/Router';
import SeedFundReportsRouter from 'src/components/SeedFundReports/Router';
import BlockingSpinner from 'src/components/common/BlockingSpinner';
import { APP_PATHS } from 'src/constants';
import { useFeatureEnabled } from 'src/features';
import useOrganizationFeatures from 'src/hooks/useOrganizationFeatures';
import { useOrganizationSpecies } from 'src/hooks/useOrganizationSpecies';
import { useProjects } from 'src/hooks/useProjects';
import { useOrganization } from 'src/providers';
import ParticipantProvider from 'src/providers/Participant/ParticipantProvider';
import { useLazyCountObservationsQuery } from 'src/queries/search/observations';
import { useLazyCountPlantingSitesQuery } from 'src/queries/search/plantingSites';
import AccessionsRouter from 'src/scenes/AccessionsRouter';
import ApplicationRouter from 'src/scenes/ApplicationRouter';
import BatchBulkWithdrawView from 'src/scenes/BatchBulkWithdrawView';
import CheckIn from 'src/scenes/CheckIn';
import DeliverablesRouter from 'src/scenes/DeliverablesRouter';
import HelpSupportRouter from 'src/scenes/HelpSupportRouter';
import Home from 'src/scenes/Home';
import InventoryPlanningRouter from 'src/scenes/InventoryPlanningRouter';
import InventoryRouter from 'src/scenes/InventoryRouter';
import ModulesRouter from 'src/scenes/ModulesRouter';
import MonitoringSetup from 'src/scenes/MonitoringSetup';
import MyAccountRouter from 'src/scenes/MyAccountRouter';
import NurseriesRouter from 'src/scenes/NurseriesRouter';
import NurseryRouter from 'src/scenes/NurseryRouter';
import PlantingProgressView from 'src/scenes/NurseryRouter/PlantingProgressView';
import PlantingSeasonsRouter from 'src/scenes/NurseryRouter/PlantingSeasons';
import ObservationRouterV2 from 'src/scenes/ObservationsRouterV2';
import OptInFeaturesView from 'src/scenes/OptInFeatures';
import NavBar from 'src/scenes/OrgRouter/NavBar';
import OrganizationRouter from 'src/scenes/OrganizationRouter';
import PeopleRouter from 'src/scenes/PeopleRouter';
import PlantingPlansRouter from 'src/scenes/PlantingPlansRouter';
import PlantingSites from 'src/scenes/PlantingSitesRouter';
import PlantsDashboardRouter from 'src/scenes/PlantsDashboardRouter';
import AcceleratorReportsRouter from 'src/scenes/Reports';
import SeedBanksRouter from 'src/scenes/SeedBanksRouter';
import SeedlingsDashboard from 'src/scenes/SeedlingsDashboard';
import SeedsDashboard from 'src/scenes/SeedsDashboard';
import SeedsWithdrawalsView from 'src/scenes/SeedsWithdrawals';
import SeedsWithdrawalDetailsView from 'src/scenes/SeedsWithdrawals/SeedsWithdrawalDetailsView';
import SettingsLayout from 'src/scenes/Settings/SettingsLayout';
import SettingsRedirect from 'src/scenes/Settings/SettingsRedirect';
import SpeciesRouter from 'src/scenes/Species';
import VirtualWalkthroughsView from 'src/scenes/VirtualWalkthrough/VirtualWalkthroughsView';
import { getRgbaFromHex } from 'src/utils/color';
import { isAdmin, isPlaceholderOrg, selectedOrgHasFacilityType } from 'src/utils/organization';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import useEnvironment from 'src/utils/useEnvironment';
import useStateLocation from 'src/utils/useStateLocation';

import ActivityLogRouter from '../ActivityLogRouter';

interface OrgRouterProps {
  showNavBar: boolean;
  setShowNavBar: (value: boolean) => void;
}

const OrgRouter = ({ showNavBar, setShowNavBar }: OrgRouterProps) => {
  const { type } = useDeviceInfo();
  const { isProduction } = useEnvironment();
  const location = useStateLocation();
  const { selectedOrganization } = useOrganization();
  const monitoringSetupEnabled = useFeatureEnabled('Monitoring Setup');
  const theme = useTheme();
  const { species, isInitialLoading: speciesInitialLoading } = useOrganizationSpecies();
  const { availableProjects: projects } = useProjects();

  const [countPlantingSites, countPlantingSitesResult] = useLazyCountPlantingSitesQuery();
  const [countObservations, countObservationsResult] = useLazyCountObservationsQuery();

  useEffect(() => {
    if (selectedOrganization) {
      void countPlantingSites(selectedOrganization.id, true);
      void countObservations({ organizationId: selectedOrganization.id }, true);
    }
  }, [countObservations, countPlantingSites, selectedOrganization]);

  const hasObservationsResults = useMemo(() => !!countObservationsResult, [countObservationsResult]);
  const hasPlantingSites = useMemo(() => !!countPlantingSitesResult.data, [countPlantingSitesResult.data]);
  const hasSpecies = useMemo(() => species.length > 0, [species]);

  const orgFeatures = useOrganizationFeatures();
  const isVirtualWalkthroughEnabled = !!orgFeatures?.virtualWalkthrough?.enabled;

  const contentStyles = {
    height: '100%',
    overflow: 'auto',
    '& > div, & > main': {
      paddingTop: '96px !important',
    },
  };

  const contentWithNavBar = {
    '& > div, & > main': {
      paddingTop: '96px !important',
      paddingLeft: '220px !important',
    },
  };

  const navBarOpened = {
    backdropFilter: 'blur(8px)',
    background: getRgbaFromHex(theme.palette.TwClrBgSecondary as string, 0.8),
    height: '100%',
    alignItems: 'center',
    position: 'fixed',
    zIndex: 1300,
    inset: '0px',
  };

  const selectedOrgHasSpecies = useCallback((): boolean => species.length > 0, [species]);

  const selectedOrgHasSeedBanks = useCallback(
    (): boolean => (selectedOrganization ? selectedOrgHasFacilityType(selectedOrganization, 'Seed Bank') : false),
    [selectedOrganization]
  );

  const selectedOrgHasNurseries = useCallback(
    (): boolean => (selectedOrganization ? selectedOrgHasFacilityType(selectedOrganization, 'Nursery') : false),
    [selectedOrganization]
  );

  const selectedOrgHasProjects = useCallback((): boolean => projects !== undefined && projects.length > 0, [projects]);

  const viewHasBackgroundImage = useCallback((): boolean => {
    return (
      location.pathname.startsWith(APP_PATHS.HOME) ||
      (location.pathname.startsWith(APP_PATHS.SPECIES) && !selectedOrgHasSpecies()) ||
      (location.pathname.startsWith(APP_PATHS.ACCESSIONS) &&
        (!selectedOrgHasSeedBanks() || !selectedOrgHasSpecies())) ||
      (location.pathname.startsWith(APP_PATHS.INVENTORY) && (!selectedOrgHasNurseries() || !selectedOrgHasSpecies())) ||
      (location.pathname.startsWith(APP_PATHS.SEED_BANKS) && !selectedOrgHasSeedBanks()) ||
      (location.pathname.startsWith(APP_PATHS.NURSERIES) && !selectedOrgHasNurseries()) ||
      (location.pathname.startsWith(APP_PATHS.OBSERVATIONS) && !hasObservationsResults) ||
      (location.pathname.startsWith(APP_PATHS.PLANTING_SITES) && !hasPlantingSites) ||
      (location.pathname.startsWith(APP_PATHS.PROJECTS) && !selectedOrgHasProjects())
    );
  }, [
    hasObservationsResults,
    hasPlantingSites,
    location.pathname,
    selectedOrgHasNurseries,
    selectedOrgHasProjects,
    selectedOrgHasSeedBanks,
    selectedOrgHasSpecies,
  ]);

  return (
    <>
      {type !== 'desktop' ? (
        <Slide direction='right' in={showNavBar} mountOnEnter unmountOnExit>
          <Box sx={navBarOpened}>
            <NavBar setShowNavBar={setShowNavBar} hasPlantingSites={hasPlantingSites} hasSpecies={hasSpecies} />
          </Box>
        </Slide>
      ) : (
        <NavBar
          setShowNavBar={setShowNavBar}
          backgroundTransparent={viewHasBackgroundImage()}
          hasPlantingSites={hasPlantingSites}
          hasSpecies={hasSpecies}
        />
      )}
      <Box
        sx={type === 'desktop' || showNavBar ? { ...contentStyles, ...contentWithNavBar } : contentStyles}
        className='scrollable-content'
      >
        <ErrorBoundary key={selectedOrganization?.id} setShowNavBar={setShowNavBar}>
          <Routes>
            {/* Routes, in order of their appearance down the side NavBar */}
            <Route
              path={APP_PATHS.HOME}
              element={<Home selectedOrgHasSpecies={selectedOrgHasSpecies} speciesLoading={speciesInitialLoading} />}
            />
            <Route path={APP_PATHS.SEEDLINGS_DASHBOARD} element={<SeedlingsDashboard />} />
            <Route path={APP_PATHS.SEEDS_DASHBOARD} element={<SeedsDashboard />} />
            <Route path={APP_PATHS.CHECKIN} element={<CheckIn />} />
            <Route path={APP_PATHS.ACCESSIONS + '/*'} element={<AccessionsRouter />} />
            <Route path={APP_PATHS.SPECIES + '/*'} element={<SpeciesRouter />} />
            <Route
              path={APP_PATHS.ORGANIZATION + '/*'}
              element={
                <SettingsLayout activeSection='organization'>
                  <OrganizationRouter />
                </SettingsLayout>
              }
            />
            <Route
              path={APP_PATHS.PEOPLE + '/*'}
              element={
                <SettingsLayout activeSection='people'>
                  <PeopleRouter />
                </SettingsLayout>
              }
            />
            {/* modules router *must* come before the projects router,
            or else the path will be picked up by the projects router */}
            <Route path={APP_PATHS.PROJECT_MODULES + '/*'} element={<ModulesRouter />} />
            <Route
              path={APP_PATHS.PROJECTS + '/*'}
              element={
                <ProjectsRouter
                  isPlaceholderOrg={() => (selectedOrganization ? isPlaceholderOrg(selectedOrganization.id) : true)}
                  selectedOrgHasProjects={selectedOrgHasProjects}
                />
              }
            />
            <Route path={APP_PATHS.SEED_BANKS + '/*'} element={<SeedBanksRouter />} />
            <Route path={APP_PATHS.NURSERIES + '/*'} element={<NurseriesRouter />} />
            <Route path={APP_PATHS.PLANTS_DASHBOARD + '/*'} element={<PlantsDashboardRouter />} />
            <Route path={APP_PATHS.INVENTORY + '/*'} element={<InventoryRouter />} />
            <Route path={APP_PATHS.BATCH_WITHDRAW} element={<BatchBulkWithdrawView />} />
            <Route path={APP_PATHS.PLANTING_SITES + '/*'} element={<PlantingSites />} />
            <Route path={APP_PATHS.NURSERY + '/*'} element={<NurseryRouter />} />
            <Route path={APP_PATHS.SEEDS_WITHDRAWALS} element={<SeedsWithdrawalsView />} />
            <Route path={APP_PATHS.SEEDS_WITHDRAWALS_DETAILS} element={<SeedsWithdrawalDetailsView />} />
            <Route path={APP_PATHS.PLANTING_PLANS + '/*'} element={<PlantingPlansRouter />} />
            <Route path={APP_PATHS.PLANTING_PROGRESS} element={<PlantingProgressView />} />
            <Route path={APP_PATHS.PLANTING_SEASONS + '/*'} element={<PlantingSeasonsRouter />} />
            <Route path={APP_PATHS.INVENTORY_PLANNING + '/*'} element={<InventoryPlanningRouter />} />
            <Route path={APP_PATHS.HELP_SUPPORT + '/*'} element={<HelpSupportRouter />} />
            <Route path={APP_PATHS.MY_ACCOUNT + '/*'} element={<MyAccountRouter />} />
            <Route path={APP_PATHS.SETTINGS} element={<SettingsRedirect />} />
            <Route path={APP_PATHS.REPORTS + '/*'} element={<AcceleratorReportsRouter />} />
            <Route path={APP_PATHS.SEED_FUND_REPORTS + '/*'} element={<SeedFundReportsRouter />} />
            {monitoringSetupEnabled && isAdmin(selectedOrganization) && (
              <Route path={APP_PATHS.MONITORING_SETUP} element={<MonitoringSetup />} />
            )}
            <Route path={APP_PATHS.OBSERVATIONS + '/*'} element={<ObservationRouterV2 />} />
            <Route path={APP_PATHS.DELIVERABLES + '/*'} element={<DeliverablesRouter />} />
            <Route path={APP_PATHS.APPLICATIONS + '/*'} element={<ApplicationRouter />} />
            <Route path={APP_PATHS.ACTIVITY_LOG + '/*'} element={<ActivityLogRouter />} />
            {isVirtualWalkthroughEnabled && (
              <Route path={APP_PATHS.VIRTUAL_WALKTHROUGHS + '/*'} element={<VirtualWalkthroughsView />} />
            )}

            {!isProduction && <Route path={APP_PATHS.OPT_IN} element={<OptInFeaturesView />} />}

            <Route path='*' element={orgFeatures ? <Navigate to={APP_PATHS.HOME} /> : <BlockingSpinner />} />
          </Routes>
        </ErrorBoundary>
      </Box>
    </>
  );
};

const OrgRouterWithProviders = (props: OrgRouterProps) => {
  return (
    <ParticipantProvider>
      <OrgRouter {...props} />
    </ParticipantProvider>
  );
};

export default OrgRouterWithProviders;
