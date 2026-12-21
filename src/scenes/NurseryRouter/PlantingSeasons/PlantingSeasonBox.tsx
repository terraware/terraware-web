import { type JSX, useMemo } from 'react';

import { Box, Divider, Typography, useTheme } from '@mui/material';
import { Icon } from '@terraware/web-components';
import { useDeviceInfo } from '@terraware/web-components/utils';

import Card from 'src/components/common/Card';
import Link from 'src/components/common/Link';
import { APP_PATHS } from 'src/constants';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useLocalization } from 'src/providers';
import { PlantingSeasonPayload } from 'src/queries/generated/plantingSeasons';
import { StratumResponsePayload } from 'src/queries/generated/plantingSites';
import { useGetPlantingSeasonSpeciesSummaryQuery } from 'src/queries/search/plantingSeasons';
import strings from 'src/strings';
import { NurseryWithdrawalPurposes } from 'src/types/Batch';
import { getMediumDate } from 'src/utils/dateFormatter';

import PlantingSeasonStatusBadge from './PlantingSeasonStatusBadge';
import { getTargetLocationNames } from './targetLocationNames';

type PlantingSeasonBoxProps = {
  season: PlantingSeasonPayload;
  plantingSiteName: string;
  strata: StratumResponsePayload[];
  showPlantingSiteName?: boolean;
};

const PlantingSeasonBox = ({
  season,
  plantingSiteName,
  strata,
  showPlantingSiteName = true,
}: PlantingSeasonBoxProps): JSX.Element => {
  const theme = useTheme();
  const { activeLocale } = useLocalization();
  const { isMobile, isTablet } = useDeviceInfo();
  const isCompact = isMobile || isTablet;
  const navigate = useSyncNavigate();

  const { data: speciesSummary } = useGetPlantingSeasonSpeciesSummaryQuery(season.id);

  const plantingGoal = useMemo(() => {
    if (speciesSummary && speciesSummary.length > 0) {
      return speciesSummary.reduce((sum, target) => sum + target.target, 0);
    }

    const targets = season.speciesTargets ?? [];
    if (targets.length === 0) {
      return undefined;
    }
    return targets.reduce((sum, t) => sum + t.quantity, 0);
  }, [season.speciesTargets, speciesSummary]);

  const withdrawnForPlantingTotal = useMemo(() => {
    if (!speciesSummary || speciesSummary.length === 0) {
      return undefined;
    }
    return speciesSummary.reduce((sum, target) => sum + target.withdrawn, 0);
  }, [speciesSummary]);

  const leftToPlantTotal = useMemo(() => {
    if (!speciesSummary || speciesSummary.length === 0) {
      return undefined;
    }
    return speciesSummary.reduce((sum, target) => sum + target.leftToPlant, 0);
  }, [speciesSummary]);

  const withdrawnForPlantingUrl = useMemo(() => {
    const params = new URLSearchParams({
      plantingSeasonId: String(season.id),
      purpose: NurseryWithdrawalPurposes.OUTPLANT,
      tab: 'withdrawals',
    });

    return `${APP_PATHS.NURSERY_WITHDRAWALS}?${params.toString()}`;
  }, [season.id]);

  const dateRange = `${getMediumDate(season.startDate, activeLocale)} - ${getMediumDate(season.endDate, activeLocale)}`;

  const { strataNames, substrataNames } = useMemo(
    () => getTargetLocationNames(strata, season.speciesTargets ?? []),
    [season.speciesTargets, strata]
  );

  const numberColumn = (
    label: string,
    value: number | undefined,
    align: 'left' | 'center' | 'right' = 'right',
    highlight = false,
    url?: string
  ) => {
    const justifyContent = align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center';
    const isLink = url !== undefined && value !== undefined;

    return (
      <Box
        sx={[
          {
            textAlign: isCompact ? align : 'right',
            minWidth: isCompact ? undefined : '120px',
          },
          isCompact ? { minWidth: 0 } : { minWidth: '120px' },
        ]}
      >
        <Typography
          color={theme.palette.TwClrTxt}
          sx={[
            {
              fontSize: '14px',
              fontWeight: 500,
              lineHeight: '20px',
            },
            isCompact
              ? {
                  alignItems: 'flex-end',
                  display: 'flex',
                  justifyContent,
                  minHeight: '40px',
                }
              : false,
          ]}
        >
          {label}
        </Typography>
        {isLink ? (
          <Box component='span' onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
            <Link
              to={url}
              fontSize='24px'
              fontWeight={600}
              lineHeight='32px'
              style={{ color: theme.palette.TwClrTxtBrand, textDecoration: 'underline' }}
            >
              {value.toLocaleString(activeLocale || undefined)}
            </Link>
          </Box>
        ) : (
          <Typography
            color={highlight && value !== undefined ? theme.palette.TwClrTxtBrand : theme.palette.TwClrTxt}
            sx={[
              {
                fontSize: '24px',
                fontWeight: 600,
                lineHeight: '32px',
              },
              highlight && value !== undefined && { textDecoration: 'underline' },
            ]}
          >
            {value === undefined ? '-' : value.toLocaleString(activeLocale || undefined)}
          </Typography>
        )}
      </Box>
    );
  };

  const navigateToDetails = () =>
    navigate(APP_PATHS.PLANTING_SEASONS_VIEW.replace(':plantingSeasonId', season.id.toString()));

  const namesList = (names: string[]) =>
    names.length > 0 ? (
      names.map((name) => (
        <Typography
          key={name}
          color={theme.palette.TwClrTxtSecondary}
          sx={{
            fontSize: '14px',
            fontWeight: 600,
            lineHeight: '20px',
          }}
        >
          {name}
        </Typography>
      ))
    ) : (
      <Typography
        sx={{
          fontSize: '14px',
        }}
      >
        {'-'}
      </Typography>
    );

  const mobileNamesSection = (label: string, names: string[]) => (
    <Box>
      <Typography
        color={theme.palette.TwClrTxtSecondary}
        sx={{
          fontSize: '14px',
          fontWeight: 400,
          lineHeight: '20px',
          marginBottom: theme.spacing(0.75),
        }}
      >
        {label}
      </Typography>
      <Box>{namesList(names)}</Box>
    </Box>
  );

  const desktopNamesList = (names: string[], twoColumn = false) => {
    if (names.length === 0) {
      return (
        <Typography
          sx={{
            fontSize: '14px',
          }}
        >
          {'-'}
        </Typography>
      );
    }

    if (!twoColumn) {
      return namesList(names);
    }

    return (
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {Array.from({ length: Math.ceil(names.length / 2) }, (_, i) => {
          const pair = names.slice(i * 2, i * 2 + 2);
          return (
            <Box
              key={i}
              sx={{
                display: 'flex',
                gap: '8px',
                flexWrap: 'wrap',
              }}
            >
              {pair.map((name) => (
                <Typography
                  key={name}
                  color={theme.palette.TwClrTxtSecondary}
                  sx={{
                    fontSize: '14px',
                    fontWeight: 600,
                  }}
                >
                  {name}
                </Typography>
              ))}
            </Box>
          );
        })}
      </Box>
    );
  };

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
        borderRadius: theme.spacing(1),
        cursor: 'pointer',
        marginBottom: theme.spacing(2),
        transition: 'box-shadow 0.15s ease',
        '&:hover, &:focus-visible': {
          boxShadow: `0 0 0 1px ${theme.palette.TwClrBrdrBrand}, 2px 2px 4px 0 rgba(0, 0, 0, 0.15)`,
          outline: 'none',
        },
      }}
    >
      <Card style={{ width: '100%' }} radius={theme.spacing(1)}>
        {isCompact ? (
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: theme.spacing(1),
              }}
            >
              <Icon name='iconCalendar' size='medium' fillColor={theme.palette.TwClrIcnSecondary} />
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: theme.spacing(1),
                  flexWrap: 'wrap',
                  minWidth: 0,
                }}
              >
                <Typography
                  color={theme.palette.TwClrTxt}
                  sx={{
                    fontSize: '20px',
                    lineHeight: '28px',
                    fontWeight: 600,
                  }}
                >
                  {season.name}
                </Typography>
                {isTablet && <PlantingSeasonStatusBadge status={season.status} />}
              </Box>
            </Box>
            {showPlantingSiteName && (
              <Typography
                color={theme.palette.TwClrTxtSecondary}
                sx={{
                  marginTop: theme.spacing(1),
                }}
              >
                {plantingSiteName}
              </Typography>
            )}
            <Typography
              color={theme.palette.TwClrTxt}
              sx={{
                marginTop: theme.spacing(0.5),
              }}
            >
              {dateRange}
            </Typography>
            {isMobile && (
              <Box
                sx={{
                  marginTop: theme.spacing(1),
                }}
              >
                <PlantingSeasonStatusBadge status={season.status} />
              </Box>
            )}
            <Divider sx={{ marginY: theme.spacing(2) }} />
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: theme.spacing(2),
              }}
            >
              {mobileNamesSection(strings.STRATA, strataNames)}
              {mobileNamesSection(strings.SUBSTRATA, substrataNames)}
            </Box>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: theme.spacing(1),
                marginTop: theme.spacing(3),
                alignItems: 'end',
              }}
            >
              {numberColumn(strings.TOTAL_GOAL, plantingGoal, 'left')}
              {numberColumn(
                strings.WITHDRAWN_FOR_PLANTING,
                withdrawnForPlantingTotal,
                'center',
                true,
                withdrawnForPlantingUrl
              )}
              {numberColumn(strings.LEFT_TO_PLANT, leftToPlantTotal, 'right')}
            </Box>
          </Box>
        ) : (
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'row',
              gap: theme.spacing(2),
            }}
          >
            <Box
              sx={{
                flex: 1,
              }}
            >
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: theme.spacing(1),
                }}
              >
                <Icon name='iconCalendar' size='medium' fillColor={theme.palette.TwClrIcnSecondary} />
                <Typography
                  sx={{
                    fontSize: '18px',
                    fontWeight: 600,
                  }}
                >
                  {season.name}
                </Typography>
                <Box
                  sx={{
                    paddingLeft: 2,
                  }}
                >
                  <PlantingSeasonStatusBadge status={season.status} />
                </Box>
              </Box>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: theme.spacing(2),
                  marginTop: theme.spacing(1),
                }}
              >
                {showPlantingSiteName && (
                  <Typography color={theme.palette.TwClrTxtSecondary}>{plantingSiteName}</Typography>
                )}
                <Typography color={theme.palette.TwClrTxt}>{dateRange}</Typography>
              </Box>
              <Divider sx={{ marginY: theme.spacing(2) }} />
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'max-content minmax(160px, 180px) max-content minmax(0, 1fr)',
                  columnGap: theme.spacing(2),
                  rowGap: theme.spacing(1),
                  alignItems: 'start',
                }}
              >
                <Typography
                  color={theme.palette.TwClrTxtSecondary}
                  sx={{
                    fontSize: '14px',
                    fontWeight: 400,
                  }}
                >
                  {strings.STRATA}
                </Typography>
                <Box
                  sx={{
                    minWidth: 0,
                  }}
                >
                  {desktopNamesList(strataNames)}
                </Box>
                <Typography
                  color={theme.palette.TwClrTxtSecondary}
                  sx={{
                    fontSize: '14px',
                    fontWeight: 400,
                  }}
                >
                  {strings.SUBSTRATA}
                </Typography>
                <Box
                  sx={{
                    minWidth: 0,
                  }}
                >
                  {desktopNamesList(substrataNames, true)}
                </Box>
              </Box>
            </Box>
            <Box
              sx={{
                display: 'flex',
                gap: theme.spacing(3),
                alignItems: 'flex-start',
              }}
            >
              {numberColumn(strings.PLANTING_TARGET, plantingGoal)}
              {numberColumn(
                strings.WITHDRAWN_FOR_PLANTING,
                withdrawnForPlantingTotal,
                'right',
                true,
                withdrawnForPlantingUrl
              )}
              {numberColumn(strings.LEFT_TO_PLANT, leftToPlantTotal)}
            </Box>
          </Box>
        )}
      </Card>
    </Box>
  );
};

export default PlantingSeasonBox;
