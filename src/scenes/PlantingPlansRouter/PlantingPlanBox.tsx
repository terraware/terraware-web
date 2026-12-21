import { type JSX, useMemo } from 'react';

import { Box, Divider, Typography, useTheme } from '@mui/material';
import { useDeviceInfo } from '@terraware/web-components/utils';

import Card from 'src/components/common/Card';
import { APP_PATHS } from 'src/constants';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { PlantingSitePayload, useListPlantingSiteSpeciesTargetsQuery } from 'src/queries/generated/plantingSites';
import strings from 'src/strings';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';

import PlantingPlanMapThumbnail from './PlantingPlanMapThumbnail';
import { siteGoalPlants } from './plantingPlanGoals';

const PLACEHOLDER = '-';

type PlantingPlanBoxProps = {
  plantingSite: PlantingSitePayload;
};

const PlantingPlanBox = ({ plantingSite }: PlantingPlanBoxProps): JSX.Element => {
  const theme = useTheme();
  const { isMobile, isTablet } = useDeviceInfo();
  const isCompact = isMobile || isTablet;
  const navigate = useSyncNavigate();
  const numberFormatter = useNumberFormatter();

  const { data: speciesTargetsData } = useListPlantingSiteSpeciesTargetsQuery(plantingSite.id);

  const strata = useMemo(() => plantingSite.strata ?? [], [plantingSite.strata]);

  const strataNames = useMemo(() => strata.map((stratum) => stratum.name), [strata]);
  const substrataNames = useMemo(
    () => strata.flatMap((stratum) => stratum.substrata.map((substratum) => substratum.name)),
    [strata]
  );

  const plantingGoalLabel = useMemo(() => {
    const plants = siteGoalPlants(plantingSite, 'initial');
    return plants === undefined
      ? strings.NO_PLANTS_SET
      : strings.formatString(strings.X_PLANTS, numberFormatter.format(plants)).toString();
  }, [numberFormatter, plantingSite]);

  const speciesLabel = useMemo(() => {
    const targets = speciesTargetsData?.targets;
    if (targets === undefined) {
      return strings.formatString(strings.X_SPECIES, PLACEHOLDER).toString();
    }
    return targets.length === 0
      ? strings.NO_SPECIES_SET
      : strings.formatString(strings.X_SPECIES, numberFormatter.format(targets.length)).toString();
  }, [numberFormatter, speciesTargetsData]);

  const navigateToDetails = () =>
    navigate(APP_PATHS.PLANTING_PLANS_VIEW.replace(':plantingSiteId', plantingSite.id.toString()));

  const namesList = (names: string[], twoColumn: boolean) => {
    if (names.length === 0) {
      return (
        <Typography
          sx={{
            fontSize: '14px',
          }}
        >
          {PLACEHOLDER}
        </Typography>
      );
    }

    return (
      <Box
        sx={{
          display: twoColumn ? 'grid' : 'flex',
          flexDirection: twoColumn ? undefined : 'column',
          gridTemplateColumns: twoColumn ? 'repeat(2, max-content)' : undefined,
          gap: '4px 16px',
        }}
      >
        {names.map((name, index) => (
          <Typography
            key={`${name}-${index}`}
            color={theme.palette.TwClrTxtSecondary}
            sx={{
              fontSize: '14px',
              fontWeight: 600,
              lineHeight: '20px',
            }}
          >
            {name}
          </Typography>
        ))}
      </Box>
    );
  };

  const namesColumn = (label: string, names: string[], twoColumn = false) => (
    <Box
      sx={{
        display: 'flex',
        gap: theme.spacing(2),
        minWidth: 0,
      }}
    >
      <Typography
        color={theme.palette.TwClrTxtSecondary}
        sx={{
          fontSize: '14px',
          fontWeight: 400,
          whiteSpace: 'nowrap',
        }}
      >
        {label}
      </Typography>
      <Box
        sx={{
          minWidth: 0,
        }}
      >
        {namesList(names, twoColumn)}
      </Box>
    </Box>
  );

  const plantingGoal = (
    <Box
      sx={{
        alignItems: 'flex-start',
        backgroundColor: theme.palette.TwClrBgSecondary,
        borderRadius: theme.spacing(1),
        display: 'flex',
        gap: theme.spacing(2),
        minWidth: '220px',
        padding: theme.spacing(4, 3),
        width: '410px',
        justifyContent: 'center',
      }}
    >
      <Typography
        color={theme.palette.TwClrBaseBlack}
        sx={{
          fontSize: '16px',
          fontWeight: 400,
        }}
      >
        {`${strings.PLANTING_GOAL}:`}
      </Typography>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: theme.spacing(1),
        }}
      >
        <Typography
          color={theme.palette.TwClrBaseBlack}
          sx={{
            fontSize: '16px',
            fontWeight: 600,
          }}
        >
          {plantingGoalLabel}
        </Typography>
        <Typography
          color={theme.palette.TwClrBaseBlack}
          sx={{
            fontSize: '16px',
            fontWeight: 600,
          }}
        >
          {speciesLabel}
        </Typography>
      </Box>
    </Box>
  );

  const titleAndStrata = (
    <Box
      sx={{
        flex: 1,
        minWidth: 0,
      }}
    >
      <Typography
        color={theme.palette.TwClrTxt}
        sx={{
          fontSize: isCompact ? '20px' : '28px',
          fontWeight: 600,
          lineHeight: '36px',
        }}
      >
        {plantingSite.name}
      </Typography>
      <Divider sx={{ marginY: theme.spacing(1), borderColor: theme.palette.TwClrBrdrTertiary }} />
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: theme.spacing(4),
        }}
      >
        {namesColumn(strings.STRATA, strataNames)}
        {namesColumn(strings.SUBSTRATA, substrataNames, !isMobile)}
      </Box>
    </Box>
  );

  const metrics = (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        marginTop: isCompact ? theme.spacing(2) : 0,
      }}
    >
      {plantingGoal}
    </Box>
  );

  return (
    <Box
      onClick={navigateToDetails}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          navigateToDetails();
        }
      }}
      role='button'
      tabIndex={0}
      sx={{
        border: '1px solid transparent',
        borderRadius: theme.spacing(1),
        cursor: 'pointer',
        marginBottom: theme.spacing(2),
        transition: 'box-shadow 0.15s ease, border-color 0.15s ease',
        '&:hover, &:focus-visible': {
          border: `1px solid ${theme.palette.TwClrBrdrBrand}`,
          boxShadow: '2px 2px 4px 0 rgba(0, 0, 0, 0.15)',
          outline: 'none',
        },
      }}
    >
      <Card style={{ width: '100%', padding: theme.spacing(2) }} radius={theme.spacing(1)}>
        <Box
          sx={{
            display: 'flex',
            flexDirection: isCompact ? 'column' : 'row',
            gap: theme.spacing(3),
            alignItems: isCompact ? 'stretch' : 'flex-start',
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: theme.spacing(3),
              flex: 1,
              minWidth: 0,
            }}
          >
            <PlantingPlanMapThumbnail plantingSiteId={plantingSite.id} />
            {titleAndStrata}
          </Box>
          {metrics}
        </Box>
      </Card>
    </Box>
  );
};

export default PlantingPlanBox;
