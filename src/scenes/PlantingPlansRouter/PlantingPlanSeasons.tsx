import { type JSX, useEffect, useMemo } from 'react';

import { Box, Typography, useTheme } from '@mui/material';
import { BusySpinner } from '@terraware/web-components';

import Card from 'src/components/common/Card';
import { useLocalization, useOrganization } from 'src/providers';
import { useLazyListPlantingSeasonsQuery } from 'src/queries/generated/plantingSeasons';
import { PlantingSitePayload } from 'src/queries/generated/plantingSites';
import PlantingSeasonBox from 'src/scenes/NurseryRouter/PlantingSeasons/PlantingSeasonBox';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';

import { siteGoalPlants } from './plantingPlanGoals';

type PlantingPlanSeasonsProps = {
  plantingSite: PlantingSitePayload;
};

const PlantingPlanSeasons = ({ plantingSite }: PlantingPlanSeasonsProps): JSX.Element => {
  const theme = useTheme();
  const { strings } = useLocalization();
  const numberFormatter = useNumberFormatter();
  const { selectedOrganization } = useOrganization();
  const { isDesktop } = useDeviceInfo();
  const organizationId = selectedOrganization?.id;

  const [listPlantingSeasons, plantingSeasonsResult] = useLazyListPlantingSeasonsQuery();
  const { data: plantingSeasonsData } = plantingSeasonsResult;

  useEffect(() => {
    if (organizationId) {
      void listPlantingSeasons({ organizationId });
    }
  }, [listPlantingSeasons, organizationId]);

  const seasons = useMemo(
    () =>
      (plantingSeasonsData?.seasons ?? [])
        .filter((season) => season.plantingSiteId === plantingSite.id)
        .sort((a, b) => {
          const startCmp = b.startDate.localeCompare(a.startDate);
          return startCmp !== 0 ? startCmp : b.endDate.localeCompare(a.endDate);
        }),
    [plantingSeasonsData, plantingSite.id]
  );

  // Sum of every season's Planting Target (all non-deleted seasons, regardless of what has been withdrawn).
  const totalPlantingTarget = useMemo(
    () =>
      seasons.reduce(
        (sum, season) =>
          sum + (season.speciesTargets ?? []).reduce((targetSum, target) => targetSum + target.quantity, 0),
        0
      ),
    [seasons]
  );

  const initialGoalLabel = useMemo(() => {
    const plants = siteGoalPlants(plantingSite, 'initial');
    return plants === undefined
      ? strings.NO_PLANTS_SET
      : strings.formatString(strings.X_PLANTS, numberFormatter.format(plants)).toString();
  }, [numberFormatter, plantingSite, strings]);

  const isLoading = !organizationId || plantingSeasonsResult.isFetching || plantingSeasonsData === undefined;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
      <Card style={{ width: '100%', padding: theme.spacing(3) }} radius={theme.spacing(1)}>
        <Box
          sx={{
            display: 'flex',
            flexDirection: isDesktop ? 'row' : 'column',
            alignItems: 'stretch',
            gap: theme.spacing(2),
            width: '100%',
          }}
        >
          <Box
            sx={{
              backgroundColor: theme.palette.TwClrBgBrandTertiary,
              borderRadius: theme.spacing(1),
              flex: 1,
              minWidth: '200px',
              padding: theme.spacing(1.5, 2),
            }}
          >
            <Typography
              color={theme.palette.TwClrBaseBlack}
              sx={{
                fontSize: '24px',
                fontWeight: 600,
                lineHeight: '32px',
              }}
            >
              {initialGoalLabel}
            </Typography>
            <Typography
              color={theme.palette.TwClrTxtSecondary}
              sx={{
                fontSize: '14px',
                fontWeight: 400,
                lineHeight: '20px',
              }}
            >
              {strings.BY_INITIAL_PLANTING_DENSITY}
            </Typography>
          </Box>
          <Box
            sx={{
              flex: 1,
              minWidth: '200px',
              padding: theme.spacing(1.5, 2),
            }}
          >
            <Typography
              color={theme.palette.TwClrBaseBlack}
              sx={{
                fontSize: '24px',
                fontWeight: 600,
                lineHeight: '32px',
              }}
            >
              {strings.formatString(strings.X_PLANTS, numberFormatter.format(totalPlantingTarget)).toString()}
            </Typography>
            <Typography
              color={theme.palette.TwClrTxtSecondary}
              sx={{
                fontSize: '14px',
                fontWeight: 400,
                lineHeight: '20px',
              }}
            >
              {strings.BY_PLANTING_SEASON_TARGETS}
            </Typography>
          </Box>
        </Box>
      </Card>

      <Box
        sx={{
          marginTop: theme.spacing(2),
        }}
      >
        {isLoading ? (
          <BusySpinner withSkrim={true} />
        ) : seasons.length === 0 ? (
          <Card style={{ width: '100%' }} radius={theme.spacing(1)}>
            <Box
              sx={{
                alignItems: 'center',
                display: 'flex',
                flexDirection: 'column',
                gap: theme.spacing(2),
                justifyContent: 'center',
                padding: theme.spacing(6),
              }}
            >
              <Box component='img' src='/assets/calendar.svg' alt='' sx={{ height: 64, width: 64 }} />
              <Typography
                color={theme.palette.TwClrTxtSecondary}
                sx={{
                  fontSize: '16px',
                }}
              >
                {strings.NO_PLANTING_SEASONS_HAVE_BEEN_CREATED}
              </Typography>
            </Box>
          </Card>
        ) : (
          seasons.map((season) => (
            <PlantingSeasonBox
              key={season.id}
              season={season}
              plantingSiteName={plantingSite.name}
              strata={plantingSite.strata ?? []}
              showPlantingSiteName={false}
            />
          ))
        )}
      </Box>
    </Box>
  );
};

export default PlantingPlanSeasons;
