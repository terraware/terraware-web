import { type JSX, useCallback, useEffect, useMemo, useState } from 'react';
import { useMatch, useParams, useSearchParams } from 'react-router';

import { Box, Grid, Typography, useTheme } from '@mui/material';
import { Dropdown } from '@terraware/web-components';
import { useDeviceInfo } from '@terraware/web-components/utils';

import SurvivalRateRecalculationMessage from 'src/components/SurvivalRate/SurvivalRateRecalculationMessage';
import FormattedNumber from 'src/components/common/FormattedNumber';
import { APP_PATHS } from 'src/constants';
import { useLatestSiteObservationResult } from 'src/hooks/observations';
import useAcceleratorConsole from 'src/hooks/useAcceleratorConsole';
import usePlantingSite from 'src/hooks/usePlantingSite';
import usePollPendingSurvivalRates from 'src/hooks/usePollPendingSurvivalRates';
import useStickyPlantingSiteId, { ALL_PLANTING_SITES } from 'src/hooks/useStickyPlantingSiteId';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useLocalization, useOrganization } from 'src/providers';
import SimplePlantingSiteMap from 'src/scenes/PlantsDashboardRouter/components/SimplePlantingSiteMap';
import { hasPendingResults } from 'src/utils/observation';

import EmptyPlantingSiteMap from './components/EmptyPlantingSiteMap';
import LatestObservationLink from './components/LatestObservationLink';
import MultiplePlantingSiteMap from './components/MultiplePlantingSiteMap';
import PlantDashboardMap from './components/PlantDashboardMap';
import PlantingDensityCard from './components/PlantingDensityCard';
import PlantingSiteTrendsCard from './components/PlantingSiteTrendsCard';
import PlantsAndSpeciesCard from './components/PlantsAndSpeciesCard';
import PlantsDashboardHeader from './components/PlantsDashboardHeader';
import SurvivalRateCard from './components/SurvivalRateCard';
import useDashboardPlantingSites from './useDashboardPlantingSites';

type PlantsDashboardViewProps = {
  projectId?: number;
  organizationId?: number;
};

type ProjectId = number | 'all';
type TotalsStratumId = number | 'all';

const PREFERENCE_NAME = 'plants.dashboard.lastVisitedPlantingSite';
const ACCELERATOR_PREFERENCE_NAME = 'accelerator.plants.dashboard.lastVisitedPlantingSite';

export default function PlantsDashboardView({
  projectId: acceleratorProjectId,
  organizationId,
}: PlantsDashboardViewProps): JSX.Element {
  const { strings } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const { isMobile } = useDeviceInfo();
  const theme = useTheme();
  const navigate = useSyncNavigate();
  const { isAcceleratorRoute } = useAcceleratorConsole();

  const [projectId, setProjectId] = useState<ProjectId>(acceleratorProjectId ?? 'all');
  const [totalsStratumId, setTotalsStratumId] = useState<TotalsStratumId>('all');
  const isProjectSelected = typeof projectId === 'number';

  const { plantingSiteId: plantingSiteIdParam } = useParams<{ plantingSiteId: string }>();
  const [searchParams] = useSearchParams();
  const plantsDashboardMatch = useMatch(APP_PATHS.PLANTS_DASHBOARD);
  const plantingSiteDashboardMatch = useMatch(APP_PATHS.PLANTING_SITE_DASHBOARD);
  const isDashboardRoute = plantsDashboardMatch !== null || plantingSiteDashboardMatch !== null;
  const urlOrganizationId = searchParams.get('organizationId');

  const {
    isRestoring: isRestoringPlantingSite,
    selectPlantingSite,
    selectedPlantingSiteId,
  } = useStickyPlantingSiteId(isAcceleratorRoute ? ACCELERATOR_PREFERENCE_NAME : PREFERENCE_NAME);

  // Effective organization for the dashboard: the accelerator project's org when on an accelerator
  // route, otherwise the selected org. Threaded down so species/planting-site queries target it.
  const dashboardOrganizationId = useMemo(
    () => (isAcceleratorRoute ? organizationId : undefined) ?? selectedOrganization?.id,
    [isAcceleratorRoute, organizationId, selectedOrganization?.id]
  );

  // The header owns selection normalization; the view only needs `showAllSitesOption` to label the
  // totals section. The scoped query is shared (RTK cache) with the header.
  const {
    plantingSites,
    showAllSitesOption,
    isSuccess: plantingSitesLoaded,
  } = useDashboardPlantingSites(projectId, dashboardOrganizationId);

  // Keep the URL :plantingSiteId param in sync with the selection in org mode (no project selected),
  // so a specific site stays bookmarkable/deep-linkable.
  const orgMode = !isAcceleratorRoute && !isProjectSelected;

  useEffect(() => {
    if (!orgMode || !plantingSiteIdParam) {
      return;
    }
    const paramId = Number(plantingSiteIdParam);
    if (!isNaN(paramId) && paramId !== selectedPlantingSiteId) {
      selectPlantingSite(paramId);
    }
    // Only react to the URL param changing (deep-link / back-button); the selection itself is synced below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plantingSiteIdParam]);

  const isUrlForSelectedOrganization =
    urlOrganizationId === null || Number(urlOrganizationId) === selectedOrganization?.id;

  useEffect(() => {
    if (
      orgMode &&
      isDashboardRoute &&
      isUrlForSelectedOrganization &&
      typeof selectedPlantingSiteId === 'number' &&
      Number(plantingSiteIdParam) !== selectedPlantingSiteId &&
      plantingSitesLoaded &&
      plantingSites.some((site) => site.id === selectedPlantingSiteId)
    ) {
      navigate(
        {
          pathname: APP_PATHS.PLANTING_SITE_DASHBOARD.replace(':plantingSiteId', selectedPlantingSiteId.toString()),
          search: searchParams.toString(),
        },
        { replace: true }
      );
    }
  }, [
    isDashboardRoute,
    isUrlForSelectedOrganization,
    navigate,
    orgMode,
    plantingSiteIdParam,
    plantingSites,
    plantingSitesLoaded,
    searchParams,
    selectedPlantingSiteId,
  ]);

  const { plantingSite } = usePlantingSite(
    selectedPlantingSiteId === ALL_PLANTING_SITES ? undefined : selectedPlantingSiteId
  );

  const onlyStratumId = plantingSite?.strata?.length === 1 ? plantingSite.strata[0].id : undefined;
  const activeTotalsStratumId = onlyStratumId ?? totalsStratumId;

  const totalsStratumOptions = useMemo(() => {
    const stratumOptions = plantingSite?.strata?.map((stratum) => ({ label: stratum.name, value: stratum.id })) ?? [];

    return stratumOptions.length === 1
      ? stratumOptions
      : [{ label: strings.ALL_STRATA, value: 'all' }, ...stratumOptions];
  }, [plantingSite?.strata, strings.ALL_STRATA]);

  useEffect(() => {
    setTotalsStratumId(onlyStratumId ?? 'all');
  }, [onlyStratumId, plantingSite?.id]);

  const { observation: latestObservationResult } = useLatestSiteObservationResult(plantingSite?.id, 'Stratum');
  const survivalRateRecalculationInProgress = hasPendingResults(latestObservationResult);
  usePollPendingSurvivalRates(plantingSite?.id, survivalRateRecalculationInProgress);
  const hasObservationResults = useMemo(() => !!plantingSite?.latestObservationId, [plantingSite]);

  const sectionHeader = (title: string) => (
    <Grid size={12}>
      <Typography
        sx={{
          fontSize: '20px',
          fontWeight: 600,
        }}
      >
        {title}
      </Typography>
    </Grid>
  );

  const renderSurvivalRate = useCallback(
    () =>
      plantingSite || isProjectSelected ? (
        <>
          <Grid size={12}>
            <Box
              sx={{
                display: 'flex',
                alignItems: isMobile ? 'flex-start' : 'center',
                flexDirection: isMobile ? 'column' : 'row',
              }}
            >
              <Typography
                sx={{
                  fontWeight: 600,
                  fontSize: '20px',
                  paddingRight: 1,
                  paddingLeft: 3,
                }}
              >
                {strings.SURVIVAL_RATE}
              </Typography>
              {hasObservationResults && (
                <Typography>
                  {strings.formatString(strings.AS_OF_X, <LatestObservationLink plantingSite={plantingSite} />)}
                </Typography>
              )}
            </Box>
          </Grid>
          <Grid size={12}>
            <SurvivalRateCard
              plantingSiteId={plantingSite?.id}
              projectId={projectId}
              organizationId={dashboardOrganizationId}
            />
          </Grid>
        </>
      ) : undefined,
    [plantingSite, isMobile, hasObservationResults, strings, projectId, isProjectSelected, dashboardOrganizationId]
  );

  const renderTotalPlantsAndSpecies = () => (
    <>
      <Grid size={12}>
        <Box
          sx={{
            display: 'flex',
            alignItems: isMobile ? 'flex-start' : 'center',
            flexDirection: isMobile ? 'column' : 'row',
            paddingLeft: theme.spacing(3),
          }}
        >
          <Typography
            sx={{
              fontWeight: 600,
              fontSize: '20px',
              paddingRight: 1,
            }}
          >
            {selectedPlantingSiteId === ALL_PLANTING_SITES && showAllSitesOption
              ? strings.PROJECT_AREA_TOTALS
              : strings.PLANTED_TOTALS}
          </Typography>
          {plantingSite?.strata?.length ? (
            <Dropdown
              id='planting-site-totals-stratum'
              options={totalsStratumOptions}
              onChange={(newValue) => setTotalsStratumId(newValue === 'all' ? 'all' : Number(newValue))}
              selectedValue={activeTotalsStratumId}
              sx={{ minWidth: '240px' }}
            />
          ) : null}
        </Box>
      </Grid>
      <Grid size={12}>
        <PlantsAndSpeciesCard
          plantingSiteId={selectedPlantingSiteId !== ALL_PLANTING_SITES ? plantingSite?.id : undefined}
          projectId={projectId}
          organizationId={dashboardOrganizationId}
          stratumId={activeTotalsStratumId === 'all' ? undefined : activeTotalsStratumId}
        />
      </Grid>
    </>
  );

  const renderPlantingProgressAndDensity = useCallback(
    () =>
      plantingSite ? (
        <>
          <Grid size={12}>
            <Box
              sx={{
                display: 'flex',
                alignItems: isMobile ? 'flex-start' : 'center',
                flexDirection: isMobile ? 'column' : 'row',
                paddingLeft: theme.spacing(3),
              }}
            >
              <Typography
                sx={{
                  fontWeight: 600,
                  fontSize: '20px',
                  paddingRight: 1,
                }}
              >
                {strings.PLANT_DENSITY}
              </Typography>
              {hasObservationResults && (
                <Typography>
                  {strings.formatString(strings.AS_OF_X, <LatestObservationLink plantingSite={plantingSite} />)}
                </Typography>
              )}
            </Box>
          </Grid>
          <Grid size={12}>
            <PlantingDensityCard hasObservations={hasObservationResults} plantingSiteId={plantingSite.id} />
          </Grid>
        </>
      ) : undefined,
    [plantingSite, isMobile, hasObservationResults, strings, theme]
  );

  const renderPlantingSiteTrends = useCallback(
    () =>
      plantingSite ? (
        <>
          <Grid size={12}>
            <Box sx={{ display: 'flex', alignItems: 'center', paddingLeft: theme.spacing(3) }}>
              <Typography
                sx={{
                  fontWeight: 600,
                  fontSize: '20px',
                  paddingRight: 1,
                }}
              >
                {strings.STRATUM_TRENDS}
              </Typography>

              <Typography>{strings.ALL_OBSERVATIONS}</Typography>
            </Box>
          </Grid>
          <Grid size={12}>
            <PlantingSiteTrendsCard plantingSiteId={plantingSite?.id} />
          </Grid>
        </>
      ) : undefined,
    [plantingSite, strings, theme]
  );

  const renderStratumLevelData = useCallback(
    () =>
      plantingSite ? (
        <>
          <Grid size={12}>
            <Box
              sx={{
                display: 'flex',
                alignItems: isMobile ? 'flex-start' : 'center',
                flexDirection: isMobile ? 'column' : 'row',
              }}
            >
              <Typography
                sx={{
                  fontWeight: 600,
                  fontSize: '20px',
                  paddingRight: 1,
                  paddingLeft: 3,
                }}
              >
                {strings.SITE_MAP}
              </Typography>
              {hasObservationResults && (
                <Typography>
                  {strings.formatString(strings.AS_OF_X, <LatestObservationLink plantingSite={plantingSite} />)}
                </Typography>
              )}
            </Box>
          </Grid>
          <Grid size={12}>
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                background: theme.palette.TwClrBg,
                borderRadius: '8px',
                padding: theme.spacing(1),
                gap: theme.spacing(3),
              }}
            >
              <Typography
                sx={{
                  fontSize: '20px',
                  fontWeight: 600,
                }}
              >
                {plantingSite?.areaHa !== undefined &&
                  strings.formatString(
                    strings.X_HA_IN_TOTAL_PLANTING_AREA,
                    <FormattedNumber value={plantingSite.areaHa} decimals={1} />
                  )}
              </Typography>
              <PlantDashboardMap plantingSiteId={plantingSite.id} />
            </Box>
          </Grid>
        </>
      ) : undefined,
    [hasObservationResults, isMobile, plantingSite, strings, theme]
  );

  const renderSimpleSiteMap = useCallback(
    () =>
      plantingSite ? (
        <>
          {sectionHeader(strings.SITE_MAP)}
          <Grid size={12}>
            <Box
              sx={{
                background: theme.palette.TwClrBg,
                borderRadius: '24px',
                padding: theme.spacing(3),
                gap: theme.spacing(3),
              }}
            >
              <SimplePlantingSiteMap plantingSiteId={plantingSite.id} />
            </Box>
          </Grid>
        </>
      ) : undefined,
    [plantingSite, strings, theme]
  );

  const hasPolygons = useMemo(
    () => !!plantingSite && !!plantingSite.boundary && plantingSite.boundary.coordinates?.length > 0,
    [plantingSite]
  );

  const hasStrata = useMemo(
    () => !!plantingSite && !!plantingSite.strata && plantingSite.strata.length > 0,
    [plantingSite]
  );

  return (
    <PlantsDashboardHeader
      isRestoringPlantingSite={isRestoringPlantingSite}
      selectedPlantingSiteId={selectedPlantingSiteId}
      onSelectPlantingSite={selectPlantingSite}
      projectId={projectId}
      onSelectProject={setProjectId}
      organizationId={dashboardOrganizationId}
    >
      <Grid
        container
        spacing={3}
        sx={{
          alignItems: 'flex-start',
          height: 'fit-content',
        }}
      >
        {survivalRateRecalculationInProgress && (
          <Grid size={12}>
            <SurvivalRateRecalculationMessage inProgress={survivalRateRecalculationInProgress} />
          </Grid>
        )}
        {renderTotalPlantsAndSpecies()}
        {hasObservationResults && selectedPlantingSiteId !== ALL_PLANTING_SITES && renderPlantingSiteTrends()}
        {selectedPlantingSiteId !== ALL_PLANTING_SITES && hasObservationResults && renderPlantingProgressAndDensity()}
        {((hasObservationResults && selectedPlantingSiteId !== ALL_PLANTING_SITES) ||
          (isProjectSelected && !plantingSite)) &&
          renderSurvivalRate()}
        {selectedPlantingSiteId !== ALL_PLANTING_SITES && hasStrata && renderStratumLevelData()}
        {selectedPlantingSiteId !== ALL_PLANTING_SITES && hasPolygons && !hasStrata && renderSimpleSiteMap()}
        {(selectedPlantingSiteId === ALL_PLANTING_SITES || !plantingSite) && (
          <>
            {sectionHeader(strings.PROJECT_AREA_MAP)}
            <Grid size={12}>
              <Box
                sx={{
                  background: theme.palette.TwClrBg,
                  borderRadius: '24px',
                  padding: theme.spacing(3),
                  gap: theme.spacing(3),
                }}
              >
                {typeof projectId === 'number' ? (
                  <MultiplePlantingSiteMap projectId={projectId} />
                ) : (
                  <EmptyPlantingSiteMap />
                )}
              </Box>
            </Grid>
          </>
        )}
      </Grid>
    </PlantsDashboardHeader>
  );
}
