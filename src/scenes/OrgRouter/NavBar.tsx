import React, { type JSX, useCallback, useEffect, useMemo, useRef } from 'react';
import { useMatch } from 'react-router';

import { Box, Typography, useTheme } from '@mui/material';
import { Icon } from '@terraware/web-components';
import SubNavbar from '@terraware/web-components/components/Navbar/SubNavbar';

import LocaleSelector from 'src/components/LocaleSelector';
import NavFooter from 'src/components/common/Navbar/NavFooter';
import NavItem from 'src/components/common/Navbar/NavItem';
import NavSection from 'src/components/common/Navbar/NavSection';
import Navbar from 'src/components/common/Navbar/Navbar';
import NewBadge from 'src/components/common/NewBadge';
import { APP_PATHS } from 'src/constants';
import { useFeatureEnabled } from 'src/features';
import useAcceleratorConsole from 'src/hooks/useAcceleratorConsole';
import useOrganizationFeatures from 'src/hooks/useOrganizationFeatures';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { useParticipantData } from 'src/providers/Participant/ParticipantContext';
import { useLocalization, useOrganization, useUser } from 'src/providers/hooks';
import { useLazyListPlantingSeasonsQuery } from 'src/queries/generated/plantingSeasons';
import { useLazyCountNurseryWithdrawalsQuery } from 'src/queries/search/nurseries';
import { useLazyCountSeedWithdrawalsQuery } from 'src/queries/search/seedWithdrawals';
import { useReportingProjects } from 'src/scenes/Reports/useReportingProjects';
import { isAdmin, isManagerOrHigher } from 'src/utils/organization';
import useDeviceInfo from 'src/utils/useDeviceInfo';

type NavBarProps = {
  backgroundTransparent?: boolean;
  hasPlantingSites?: boolean;
  hasSpecies?: boolean;
  setShowNavBar: (value: boolean) => void;
};

export default function NavBar({
  backgroundTransparent,
  hasPlantingSites,
  hasSpecies,
  setShowNavBar,
}: NavBarProps): JSX.Element | null {
  const { isAllowed, userPreferences, updateUserPreferences } = useUser();
  const { selectedOrganization } = useOrganization();
  const theme = useTheme();
  const { isDesktop, isMobile } = useDeviceInfo();
  const navigate = useSyncNavigate();
  const trackEvent = useTrackEvent();
  const monitoringSetupEnabled = useFeatureEnabled('Monitoring Setup');

  const orgFeatures = useOrganizationFeatures();
  const {
    canReportAsNonPartner,
    hasPartnerProjects,
    isNonPartnerReportsEnabled,
    projects: reportingProjects,
  } = useReportingProjects();
  const showNonPartnerReports = !hasPartnerProjects;
  const showReports = isNonPartnerReportsEnabled
    ? canReportAsNonPartner || !!reportingProjects?.length
    : hasPartnerProjects && !!orgFeatures?.reports?.enabled;

  const { isAllowedViewConsole } = useAcceleratorConsole();
  const { strings } = useLocalization();
  const { currentAcceleratorProject, setCurrentAcceleratorProject, projectsWithModules, allAcceleratorProjects } =
    useParticipantData();

  const isAccessionDashboardRoute = useMatch({ path: APP_PATHS.SEEDS_DASHBOARD + '/', end: false });
  const isSeedlingsDashboardRoute = useMatch({ path: APP_PATHS.SEEDLINGS_DASHBOARD + '/', end: false });
  const isAccessionsRoute = useMatch({ path: APP_PATHS.ACCESSIONS + '/', end: false });
  const isSeedsWithdrawalsRoute = useMatch({ path: APP_PATHS.SEEDS_WITHDRAWALS + '/', end: false });
  const isApplicationRoute = useMatch({ path: APP_PATHS.APPLICATIONS + '/', end: false });
  const isCheckInRoute = useMatch({ path: APP_PATHS.CHECKIN + '/', end: false });
  const isDeliverablesRoute = useMatch({ path: APP_PATHS.DELIVERABLES + '/', end: false });
  const isDeliverableViewRoute = useMatch({ path: APP_PATHS.DELIVERABLE_VIEW + '/', end: false });
  const isHomeRoute = useMatch({ path: APP_PATHS.HOME + '/', end: false });
  const isSpeciesRoute = useMatch({ path: APP_PATHS.SPECIES + '/', end: false });
  const isSeedBanksRoute = useMatch({ path: APP_PATHS.SEED_BANKS + '/', end: false });
  const isNurseriesRoute = useMatch({ path: APP_PATHS.NURSERIES + '/', end: false });
  const isInventoryRoute = useMatch({ path: APP_PATHS.INVENTORY + '/', end: false });
  const isInventoryPlanningRoute = useMatch({ path: APP_PATHS.INVENTORY_PLANNING + '/', end: false });
  const isBatchWithdrawRoute = useMatch({ path: APP_PATHS.BATCH_WITHDRAW + '/', end: false });
  const isPlantingSitesRoute = useMatch({ path: APP_PATHS.PLANTING_SITES + '/', end: false });
  const isPlantsDashboardRoute = useMatch({ path: APP_PATHS.PLANTS_DASHBOARD + '/', end: false });
  const isPlantingPlansRoute = useMatch({ path: APP_PATHS.PLANTING_PLANS + '/', end: false });
  const isPlantingProgressRoute = useMatch({ path: APP_PATHS.PLANTING_PROGRESS + '/', end: false });
  const isWithdrawalLogRoute = useMatch({ path: APP_PATHS.NURSERY_WITHDRAWALS + '/', end: false });
  const isReportsRoute = useMatch({ path: APP_PATHS.REPORTS + '/', end: false });
  const isSeedFundReportsRoute = useMatch({ path: APP_PATHS.SEED_FUND_REPORTS + '/', end: false });
  const isObservationsRoute = useMatch({ path: APP_PATHS.OBSERVATIONS + '/', end: false });
  const isMonitoringSetupRoute = useMatch({ path: APP_PATHS.MONITORING_SETUP + '/', end: false });
  const isProjectModulesRoute = useMatch({ path: APP_PATHS.PROJECT_MODULES + '/', end: false });
  const isActivityLogRoute = useMatch({ path: APP_PATHS.ACTIVITY_LOG + '/', end: false });

  const closeNavBar = useCallback(() => {
    if (!isDesktop) {
      setShowNavBar(false);
    }
  }, [isDesktop, setShowNavBar]);

  const closeAndNavigateTo = useCallback(
    (path: string) => {
      closeNavBar();
      if (path) {
        navigate(path);
      }
    },
    [closeNavBar, navigate]
  );

  const navSectionExpanded = useCallback(
    (id: string, defaultExpanded: boolean): boolean => {
      const sections = userPreferences?.navSectionsExpanded as Record<string, boolean> | undefined;
      return sections?.[id] ?? defaultExpanded;
    },
    [userPreferences]
  );

  const navSectionsRef = useRef<Record<string, boolean>>({});
  useEffect(() => {
    const persisted = (userPreferences?.navSectionsExpanded as Record<string, boolean> | undefined) ?? {};
    navSectionsRef.current = { ...persisted, ...navSectionsRef.current };
  }, [userPreferences]);

  const navSectionsWriteRef = useRef<Promise<unknown>>(Promise.resolve());
  const persistNavSection = useCallback(
    (id: string, open: boolean) => {
      navSectionsRef.current = { ...navSectionsRef.current, [id]: open };
      navSectionsWriteRef.current = navSectionsWriteRef.current
        .catch(() => undefined)
        .then(() => updateUserPreferences({ navSectionsExpanded: { ...navSectionsRef.current } }));
    },
    [updateUserPreferences]
  );

  const [countNurseryWithdrawals, countNurseryWithdrawalsResponse] = useLazyCountNurseryWithdrawalsQuery();
  const showNurseryWithdrawals = useMemo(
    () => !!countNurseryWithdrawalsResponse?.currentData,
    [countNurseryWithdrawalsResponse?.currentData]
  );

  useEffect(() => {
    if (selectedOrganization) {
      void countNurseryWithdrawals({ organizationId: selectedOrganization.id }, true);
    }
  }, [countNurseryWithdrawals, selectedOrganization]);

  const [countSeedWithdrawals, countSeedWithdrawalsResponse] = useLazyCountSeedWithdrawalsQuery();
  const showSeedsWithdrawals = useMemo(
    () => !!countSeedWithdrawalsResponse?.currentData,
    [countSeedWithdrawalsResponse?.currentData]
  );

  useEffect(() => {
    if (selectedOrganization) {
      void countSeedWithdrawals({ organizationId: selectedOrganization.id }, true);
    }
  }, [countSeedWithdrawals, selectedOrganization]);

  const [listPlantingSeasonsForNav, plantingSeasonsForNavResponse] = useLazyListPlantingSeasonsQuery();
  const hasPlantingSeasonWithTargets = useMemo(
    () => (plantingSeasonsForNavResponse?.currentData?.seasons ?? []).some((s) => s.speciesTargets.length > 0),
    [plantingSeasonsForNavResponse?.currentData]
  );

  useEffect(() => {
    if (selectedOrganization) {
      void listPlantingSeasonsForNav({ organizationId: selectedOrganization.id }, true);
    }
  }, [listPlantingSeasonsForNav, selectedOrganization]);

  useEffect(() => {
    if (!currentAcceleratorProject && projectsWithModules && projectsWithModules.length > 0) {
      setCurrentAcceleratorProject(projectsWithModules[0].id);
    }
  }, [projectsWithModules, currentAcceleratorProject, setCurrentAcceleratorProject]);

  const getSeedlingsMenuItems = () => {
    const dashboardMenu = (
      <NavItem
        label={strings.DASHBOARD}
        selected={!!isSeedlingsDashboardRoute}
        onClick={() => {
          closeAndNavigateTo(APP_PATHS.SEEDLINGS_DASHBOARD);
        }}
        id='seedlings-dashboard'
        key='seedlings-dashboard'
      />
    );

    const inventoryMenu = (
      <NavItem
        label={strings.INVENTORY}
        selected={!!isInventoryRoute || !!isBatchWithdrawRoute}
        onClick={() => {
          closeAndNavigateTo(APP_PATHS.INVENTORY);
        }}
        id='inventory'
        key='inventory'
      />
    );

    const inventoryPlanningMenu = (
      <NavItem
        label={strings.INVENTORY_PLANNING}
        selected={!!isInventoryPlanningRoute}
        onClick={() => {
          closeAndNavigateTo(APP_PATHS.INVENTORY_PLANNING);
        }}
        id='inventoryplanning'
        key='inventoryplanning'
      />
    );

    const withdrawalLogMenu = (
      <NavItem
        label={strings.WITHDRAWALS}
        selected={!!isWithdrawalLogRoute}
        onClick={() => {
          closeAndNavigateTo(APP_PATHS.NURSERY_WITHDRAWALS);
        }}
        id='withdrawallog'
        key='withdrawallog'
      />
    );

    const items = [dashboardMenu, inventoryMenu];
    if (hasPlantingSeasonWithTargets) {
      items.push(inventoryPlanningMenu);
    }
    if (showNurseryWithdrawals) {
      items.push(withdrawalLogMenu);
    }
    return items;
  };

  const deliverablesMenu = useMemo<JSX.Element | null>(
    () =>
      orgFeatures?.deliverables?.enabled ? (
        <NavItem
          label={strings.DELIVERABLES}
          icon='iconSubmit'
          selected={!!isDeliverablesRoute}
          onClick={() => {
            trackEvent(MIXPANEL_EVENTS.PARTICIPANT_DELIVERABLES_NAV_CLICKED);
            closeAndNavigateTo(isDeliverablesRoute && !isDeliverableViewRoute ? '' : APP_PATHS.DELIVERABLES);
          }}
          id='deliverables'
        />
      ) : null,
    [
      orgFeatures?.deliverables?.enabled,
      strings.DELIVERABLES,
      isDeliverablesRoute,
      trackEvent,
      closeAndNavigateTo,
      isDeliverableViewRoute,
    ]
  );

  const reportsMenu = useMemo<JSX.Element | null>(
    () =>
      showReports && isAllowed('READ_REPORTS', { organization: selectedOrganization }) ? (
        <NavItem
          icon='iconGraphReport'
          label={strings.REPORTS}
          selected={!!isReportsRoute}
          onClick={() => {
            closeAndNavigateTo(APP_PATHS.REPORTS);
          }}
          id='reports-list'
        />
      ) : null,
    [closeAndNavigateTo, isAllowed, isReportsRoute, selectedOrganization, showReports, strings]
  );

  const seedFundReportsMenu = useMemo<JSX.Element | null>(
    () =>
      selectedOrganization?.canSubmitReports && isAdmin(selectedOrganization) ? (
        <NavItem
          icon='iconGraphReport'
          label={strings.SEED_FUND_REPORTS}
          selected={!!isSeedFundReportsRoute}
          onClick={() => {
            closeAndNavigateTo(APP_PATHS.SEED_FUND_REPORTS);
          }}
          id='seed-fund-reports-list'
        />
      ) : null,
    [closeAndNavigateTo, isSeedFundReportsRoute, selectedOrganization, strings.SEED_FUND_REPORTS]
  );

  const modulesMenu = useMemo<JSX.Element | null>(
    () =>
      currentAcceleratorProject && !!orgFeatures?.modules?.enabled && isManagerOrHigher(selectedOrganization) ? (
        <NavItem
          icon='iconModule'
          label={strings.MODULES}
          selected={!!isProjectModulesRoute}
          onClick={() => {
            trackEvent(MIXPANEL_EVENTS.PARTICIPANT_MODULES_NAV_CLICKED);
            closeAndNavigateTo(
              APP_PATHS.PROJECT_MODULES.replace(':projectId', currentAcceleratorProject.id.toString())
            );
          }}
          id='modules-list'
        />
      ) : null,
    [
      closeAndNavigateTo,
      currentAcceleratorProject,
      isProjectModulesRoute,
      trackEvent,
      orgFeatures,
      selectedOrganization,
      strings.MODULES,
    ]
  );

  const activityLogMenu = useMemo<JSX.Element | null>(
    () =>
      isAllowed('READ_ACTIVITIES', { organization: selectedOrganization }) && allAcceleratorProjects.length > 0 ? (
        <NavItem
          icon='checklist'
          id='activity-log'
          label={strings.ACTIVITY_LOG}
          onClick={() => {
            closeAndNavigateTo(APP_PATHS.ACTIVITY_LOG);
          }}
          selected={!!isActivityLogRoute}
        />
      ) : null,
    [
      allAcceleratorProjects.length,
      closeAndNavigateTo,
      isActivityLogRoute,
      isAllowed,
      selectedOrganization,
      strings.ACTIVITY_LOG,
    ]
  );

  const applicationMenu = useMemo<JSX.Element | null>(
    () =>
      orgFeatures?.applications?.enabled ? (
        <NavItem
          label={
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                padding: '11px 0px',

                '&:hover': { cursor: 'pointer' },
              }}
            >
              <Icon name='iconFile' className='nav-item--icon' fillColor={theme.palette.TwClrIcnSecondary} />
              <Typography
                color={theme.palette.TwClrTxt}
                sx={{ fontSize: '14px', fontWeight: 500, lineHeight: 'normal' }}
              >
                {strings.APPLICATION}
              </Typography>
              <Box sx={{ marginLeft: '8px' }}>
                <NewBadge />
              </Box>
            </Box>
          }
          selected={!!isApplicationRoute}
          onClick={() => closeAndNavigateTo(APP_PATHS.APPLICATIONS)}
          id='applications-list'
        />
      ) : null,
    [
      closeAndNavigateTo,
      isApplicationRoute,
      orgFeatures,
      strings.APPLICATION,
      theme.palette.TwClrIcnSecondary,
      theme.palette.TwClrTxt,
    ]
  );

  const acceleratorSectionTitle = useMemo<string>(
    () => (deliverablesMenu || modulesMenu ? strings.ACCELERATOR.toUpperCase() : ''),
    [deliverablesMenu, modulesMenu, strings.ACCELERATOR]
  );

  return (
    <Navbar
      setShowNavBar={setShowNavBar as React.Dispatch<React.SetStateAction<boolean>>}
      backgroundTransparent={backgroundTransparent}
    >
      {isMobile && isAllowedViewConsole && (
        <NavItem
          label={strings.ACCELERATOR_CONSOLE}
          icon='home'
          onClick={() => closeAndNavigateTo(APP_PATHS.ACCELERATOR_PROJECTS)}
          id='console'
        />
      )}
      <NavItem
        label={strings.HOME}
        icon='home'
        selected={!!isHomeRoute}
        onClick={() => {
          closeAndNavigateTo(APP_PATHS.HOME);
        }}
        id='home'
      />
      <NavItem
        label={strings.SPECIES}
        icon='species'
        selected={!!isSpeciesRoute}
        onClick={() => {
          closeAndNavigateTo(APP_PATHS.SPECIES);
        }}
        id='speciesNb'
      />
      {showNonPartnerReports && reportsMenu}
      {(applicationMenu ||
        deliverablesMenu ||
        modulesMenu ||
        activityLogMenu ||
        (!showNonPartnerReports && reportsMenu) ||
        seedFundReportsMenu) && (
        <>
          <NavSection title={acceleratorSectionTitle} />
          {applicationMenu}
          {deliverablesMenu}
          {modulesMenu}
          {activityLogMenu}
          {!showNonPartnerReports && reportsMenu}
          {seedFundReportsMenu}
        </>
      )}
      <NavSection />
      <NavItem
        label={strings.SEEDS}
        icon='seeds'
        id='seeds'
        defaultOpen={navSectionExpanded('seeds', true)}
        onClick={(open) => persistNavSection('seeds', !!open)}
      >
        <SubNavbar>
          <>
            <NavItem
              label={strings.DASHBOARD}
              selected={!!isAccessionDashboardRoute}
              onClick={() => {
                closeAndNavigateTo(isAccessionDashboardRoute ? '' : APP_PATHS.SEEDS_DASHBOARD);
              }}
              id='seeds-dashboard'
            />
            <NavItem
              label={strings.ACCESSIONS}
              selected={isAccessionsRoute || isCheckInRoute ? true : false}
              onClick={() => {
                closeAndNavigateTo(APP_PATHS.ACCESSIONS);
              }}
              id='accessions'
            />
            {showSeedsWithdrawals && (
              <NavItem
                label={strings.WITHDRAWALS}
                selected={!!isSeedsWithdrawalsRoute}
                onClick={() => {
                  closeAndNavigateTo(APP_PATHS.SEEDS_WITHDRAWALS);
                }}
                id='seeds-withdrawals'
              />
            )}
          </>
        </SubNavbar>
      </NavItem>
      <NavItem
        label={strings.SEEDLINGS}
        icon='iconSeedling'
        id='seedlings'
        defaultOpen={navSectionExpanded('seedlings', true)}
        onClick={(open) => persistNavSection('seedlings', !!open)}
      >
        <SubNavbar>{getSeedlingsMenuItems()}</SubNavbar>
      </NavItem>
      <NavItem
        label={strings.PLANTINGS}
        icon='iconRestorationSite'
        id='plants'
        defaultOpen={navSectionExpanded('plants', true)}
        onClick={(open) => persistNavSection('plants', !!open)}
      >
        <SubNavbar>
          <>
            <NavItem
              label={strings.DASHBOARD}
              selected={!!isPlantsDashboardRoute}
              onClick={() => {
                closeAndNavigateTo(APP_PATHS.PLANTS_DASHBOARD);
              }}
              id='plants-dashboard'
            />

            {hasPlantingSites === true && hasSpecies === true && (
              <NavItem
                label={strings.PLANTING_PLANS}
                selected={!!isPlantingPlansRoute}
                onClick={() => {
                  closeAndNavigateTo(APP_PATHS.PLANTING_PLANS);
                }}
                id='planting-plans'
              />
            )}

            {hasPlantingSites === true ? (
              <>
                <NavItem
                  label={strings.PLANTING_PROGRESS}
                  selected={!!isPlantingProgressRoute}
                  onClick={() => {
                    closeAndNavigateTo(APP_PATHS.PLANTING_PROGRESS);
                  }}
                  id='planting-progress'
                />
                <NavItem
                  label={strings.OBSERVATIONS}
                  selected={!!isObservationsRoute}
                  onClick={() => {
                    closeAndNavigateTo(APP_PATHS.OBSERVATIONS);
                  }}
                  id='observations'
                />
              </>
            ) : (
              <></>
            )}
            {monitoringSetupEnabled && isAdmin(selectedOrganization) && (
              <NavItem
                label={strings.MONITORING_SETUP}
                selected={!!isMonitoringSetupRoute}
                onClick={() => {
                  closeAndNavigateTo(APP_PATHS.MONITORING_SETUP);
                }}
                id='monitoring-setup'
              />
            )}
          </>
        </SubNavbar>
      </NavItem>

      {isManagerOrHigher(selectedOrganization) && (
        <>
          <NavSection />
          <NavItem
            label={strings.LOCATIONS}
            icon='iconMyLocation'
            id='locations'
            defaultOpen={navSectionExpanded('locations', false)}
            onClick={(open) => persistNavSection('locations', !!open)}
          >
            <SubNavbar>
              <NavItem
                label={strings.SEED_BANKS}
                selected={!!isSeedBanksRoute}
                onClick={() => {
                  closeAndNavigateTo(APP_PATHS.SEED_BANKS);
                }}
                id='seedbanks'
              />
              <NavItem
                label={strings.NURSERIES}
                selected={!!isNurseriesRoute}
                onClick={() => {
                  closeAndNavigateTo(APP_PATHS.NURSERIES);
                }}
                id='nurseries'
              />
              <NavItem
                label={strings.PLANTING_SITES}
                selected={!!isPlantingSitesRoute}
                onClick={() => {
                  closeAndNavigateTo(APP_PATHS.PLANTING_SITES);
                }}
                id='plantingSites'
              />
            </SubNavbar>
          </NavItem>
        </>
      )}

      <NavFooter>
        <LocaleSelector transparent={true} />
      </NavFooter>
    </Navbar>
  );
}
