import { type JSX, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router';

import { Box, Tooltip, Typography, useMediaQuery, useTheme } from '@mui/material';
import { Button, DropdownItem, Icon, Tabs } from '@terraware/web-components';
import { useDeviceInfo } from '@terraware/web-components/utils';

import Page from 'src/components/Page';
import Card from 'src/components/common/Card';
import ProgressChart from 'src/components/common/Chart/ProgressChart';
import Link from 'src/components/common/Link';
import OptionsMenu from 'src/components/common/OptionsMenu';
import PlantingSeasonNotificationBanners from 'src/components/common/PlantingSeasonNotificationBanners';
import TfMain from 'src/components/common/TfMain';
import { APP_PATHS } from 'src/constants';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useLocalization, useOrganization } from 'src/providers';
import {
  useClosePlantingSeasonMutation,
  useDeletePlantingSeasonMutation,
  useLazyGetPlantingSeasonQuery,
  useLazyGetSpeciesTargetsQuery,
} from 'src/queries/generated/plantingSeasons';
import { useLazyGetPlantingSiteQuery } from 'src/queries/generated/plantingSites';
import { useGetPlantingSeasonSpeciesSummaryQuery } from 'src/queries/search/plantingSeasons';
import strings from 'src/strings';
import { NurseryWithdrawalPurposes } from 'src/types/Batch';
import { getMediumDate } from 'src/utils/dateFormatter';
import { isManagerOrHigher } from 'src/utils/organization';
import useSnackbar from 'src/utils/useSnackbar';
import useStickyTabs from 'src/utils/useStickyTabs';

import ClosePlantingSeasonModal from './ClosePlantingSeasonModal';
import DeletePlantingSeasonModal from './DeletePlantingSeasonModal';
import EditPlantingSeasonModal from './EditPlantingSeasonModal';
import PlantingDatesTab from './PlantingDatesTab';
import PlantingSeasonStatusBadge from './PlantingSeasonStatusBadge';
import SpeciesSummaryDrawer from './SpeciesSummaryDrawer';
import SpeciesTargetsTab from './SpeciesTargetsTab';
import { getTargetLocationNames } from './targetLocationNames';

const PlantingSeasonDetailsView = (): JSX.Element => {
  const theme = useTheme();
  const { activeLocale } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const { isMobile, isTablet } = useDeviceInfo();
  const isBelowLargeDesktop = useMediaQuery(theme.breakpoints.down('lg'));
  const showTabletLayout = isTablet || (!isMobile && isBelowLargeDesktop);
  const { plantingSeasonId } = useParams<{ plantingSeasonId: string }>();
  const seasonIdNumber = Number(plantingSeasonId);

  const [getPlantingSeason, { data: plantingSeasonData }] = useLazyGetPlantingSeasonQuery();
  const [getPlantingSite, { data: plantingSiteData }] = useLazyGetPlantingSiteQuery();
  const [getSpeciesTargets, { data: speciesTargets }] = useLazyGetSpeciesTargetsQuery();
  const { data: speciesSummary } = useGetPlantingSeasonSpeciesSummaryQuery(seasonIdNumber, { skip: !plantingSeasonId });

  useEffect(() => {
    if (plantingSeasonId) {
      void getPlantingSeason(seasonIdNumber);
      void getSpeciesTargets(seasonIdNumber);
    }
  }, [getPlantingSeason, getSpeciesTargets, plantingSeasonId, seasonIdNumber]);

  const season = plantingSeasonData?.season;

  useEffect(() => {
    if (season?.plantingSiteId) {
      void getPlantingSite({ id: season.plantingSiteId });
    }
  }, [getPlantingSite, season?.plantingSiteId]);

  const plantingSite = plantingSiteData?.site;

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [speciesSummaryOpen, setSpeciesSummaryOpen] = useState(false);

  const navigate = useSyncNavigate();
  const snackbar = useSnackbar();
  const [deletePlantingSeason, { isLoading: isDeleting }] = useDeletePlantingSeasonMutation();
  const [closePlantingSeason, { isLoading: isClosing }] = useClosePlantingSeasonMutation();

  const backTo = season?.plantingSiteId
    ? APP_PATHS.PLANTING_PLANS_VIEW.replace(':plantingSiteId', String(season.plantingSiteId))
    : APP_PATHS.PLANTING_SEASONS;

  const onConfirmDelete = async () => {
    try {
      await deletePlantingSeason(seasonIdNumber).unwrap();
      setDeleteModalOpen(false);
      navigate(backTo);
    } catch (e) {
      snackbar.toastError();
    }
  };

  const onConfirmClose = async () => {
    try {
      await closePlantingSeason(seasonIdNumber).unwrap();
      setCloseModalOpen(false);
    } catch (e) {
      snackbar.toastError();
    }
  };

  const isClosed = plantingSeasonData?.season?.status === 'Closed';
  const canManage = isManagerOrHigher(selectedOrganization);
  const canEdit = !isClosed && canManage;

  const optionItems = useMemo<DropdownItem[]>(
    () => [
      { label: strings.DELETE_PLANTING_SEASON, value: 'delete' },
      ...(isClosed ? [] : [{ label: strings.CLOSE_PLANTING_SEASON, value: 'close' }]),
    ],
    [isClosed]
  );

  const onOptionItemClick = (item: DropdownItem) => {
    if (item.value === 'delete') {
      setDeleteModalOpen(true);
    } else if (item.value === 'close') {
      setCloseModalOpen(true);
    }
  };

  const plantingGoal = useMemo(() => {
    if (speciesSummary && speciesSummary.length > 0) {
      return speciesSummary.reduce((sum, target) => sum + target.target, 0);
    }

    const targets = speciesTargets?.targets;
    if (!targets || targets.length === 0) {
      return undefined;
    }
    return targets.reduce((sum, t) => sum + t.quantity, 0);
  }, [speciesSummary, speciesTargets]);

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

  const hasSpeciesTargets = (speciesTargets?.targets.length ?? 0) > 0;
  const plantingProgressValue = withdrawnForPlantingTotal ?? 0;
  const withdrawnForPlantingUrl = useMemo(() => {
    const params = new URLSearchParams({
      plantingSeasonId: String(seasonIdNumber),
      purpose: NurseryWithdrawalPurposes.OUTPLANT,
      tab: 'withdrawals',
    });

    return `${APP_PATHS.NURSERY_WITHDRAWALS}?${params.toString()}`;
  }, [seasonIdNumber]);

  const dateRange = useMemo(() => {
    if (!season) {
      return '';
    }
    return `${getMediumDate(season.startDate, activeLocale)} - ${getMediumDate(season.endDate, activeLocale)}`;
  }, [season, activeLocale]);

  const { strataNames, substrataNames } = useMemo(
    () => getTargetLocationNames(plantingSite?.strata ?? [], speciesTargets?.targets ?? season?.speciesTargets ?? []),
    [plantingSite?.strata, season?.speciesTargets, speciesTargets?.targets]
  );

  const numberColumn = (
    label: string,
    value: number | undefined,
    align: 'left' | 'center' | 'right' = 'right',
    highlight = false,
    to?: string
  ) => {
    const compactLayout = isMobile || showTabletLayout;
    const justifyContent = align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center';

    return (
      <Box
        sx={[
          {
            textAlign: compactLayout ? align : 'right',
            minWidth: isMobile ? undefined : '120px',
          },
          isMobile ? { minWidth: 0 } : { minWidth: '120px' },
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
            compactLayout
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
        <Link
          to={value === undefined ? undefined : to}
          fontSize={showTabletLayout ? '20px' : '24px'}
          fontWeight={600}
          lineHeight={showTabletLayout ? '28px' : '32px'}
          style={{
            color: (highlight || to) && value !== undefined ? theme.palette.TwClrTxtBrand : theme.palette.TwClrTxt,
            pointerEvents: to && value !== undefined ? undefined : 'none',
            ...((highlight || to) && value !== undefined ? { textDecoration: 'underline' } : undefined),
          }}
        >
          {value === undefined ? '-' : value.toLocaleString(activeLocale || undefined)}
        </Link>
      </Box>
    );
  };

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

  const twoColumnNamesList = (names: string[]) =>
    names.length > 0 ? (
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, max-content)',
          columnGap: theme.spacing(2),
        }}
      >
        {names.map((name) => (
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
        ))}
      </Box>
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

  const tabs = useMemo(
    () => [
      {
        id: 'species-targets',
        label: strings.SPECIES_TARGETS,
        children:
          season && plantingSite ? <SpeciesTargetsTab plantingSeason={season} plantingSite={plantingSite} /> : <Box />,
      },
      {
        id: 'planting-dates',
        label: strings.PLANTING_DATES,
        children:
          season && plantingSite ? <PlantingDatesTab plantingSeason={season} plantingSite={plantingSite} /> : <Box />,
      },
    ],
    [season, plantingSite]
  );

  const { activeTab, onChangeTab } = useStickyTabs({
    defaultTab: 'species-targets',
    tabs,
    viewIdentifier: 'planting-season-details',
  });

  if (!season || !plantingSite) {
    return <TfMain />;
  }

  return (
    <Page
      crumbs={[
        { name: strings.PLANTING_PLANS, to: APP_PATHS.PLANTING_PLANS },
        { name: plantingSite.name, to: `${backTo}?section=plantingSeasons` },
        { name: season.name, to: APP_PATHS.PLANTING_SEASONS_VIEW.replace(':plantingSeasonId', String(season.id)) },
      ]}
      hierarchicalCrumbs={false}
      titleContainerStyle={{ display: 'none' }}
      contentStyle={{ display: 'contents' }}
    >
      {editModalOpen && (
        <EditPlantingSeasonModal
          onClose={() => setEditModalOpen(false)}
          plantingSeason={season}
          plantingSite={plantingSite}
        />
      )}
      <DeletePlantingSeasonModal
        open={deleteModalOpen}
        seasonName={season.name}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={() => void onConfirmDelete()}
        busy={isDeleting}
      />
      <ClosePlantingSeasonModal
        open={closeModalOpen}
        seasonName={season.name}
        onClose={() => setCloseModalOpen(false)}
        onConfirm={() => void onConfirmClose()}
        busy={isClosing}
      />
      <Card
        style={{
          width: '100%',
          marginTop: theme.spacing(3),
          ...(showTabletLayout ? { padding: theme.spacing(2) } : {}),
        }}
        radius={theme.spacing(1)}
      >
        {isMobile ? (
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: theme.spacing(1),
                flexWrap: 'wrap',
                minWidth: 0,
              }}
            >
              <Icon name='iconCalendar' size='medium' fillColor={theme.palette.TwClrIcnSecondary} />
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
              <PlantingSeasonStatusBadge status={season.status} />
            </Box>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                columnGap: theme.spacing(2),
                rowGap: 0,
                flexWrap: 'wrap',
                marginTop: theme.spacing(1),
              }}
            >
              <Typography color={theme.palette.TwClrTxtSecondary}>{plantingSite.name}</Typography>
              <Typography color={theme.palette.TwClrTxt}>{dateRange}</Typography>
            </Box>
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: theme.spacing(2),
                marginTop: theme.spacing(2),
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
              {numberColumn(strings.PLANTING_TARGET, plantingGoal, 'left')}
              {numberColumn(
                strings.WITHDRAWN_FOR_PLANTING,
                withdrawnForPlantingTotal,
                'center',
                true,
                withdrawnForPlantingUrl
              )}
              {numberColumn(strings.LEFT_TO_PLANT, leftToPlantTotal, 'right')}
            </Box>
            {hasSpeciesTargets && (
              <Box
                sx={{
                  marginTop: theme.spacing(3),
                }}
              >
                <Link
                  style={{ fontSize: '16px', textDecoration: 'underline' }}
                  onClick={() => setSpeciesSummaryOpen(true)}
                >
                  {strings.SPECIES_SUMMARY}
                </Link>
              </Box>
            )}
            <Box
              sx={{
                marginTop: theme.spacing(hasSpeciesTargets ? 2 : 3),
              }}
            >
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: theme.spacing(0.5),
                  marginBottom: theme.spacing(0.5),
                }}
              >
                <Typography
                  color={theme.palette.TwClrTxt}
                  sx={{
                    fontSize: '14px',
                    fontWeight: 400,
                  }}
                >
                  {strings.PLANTING_PROGRESS}
                </Typography>
                <Tooltip title={strings.PLANTING_PROGRESS_TOOLTIP}>
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <Icon name='info' size='small' fillColor={theme.palette.TwClrIcnSecondary} />
                  </Box>
                </Tooltip>
              </Box>
              <ProgressChart value={plantingProgressValue} target={plantingGoal ?? 0} />
            </Box>
          </Box>
        ) : showTabletLayout ? (
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: theme.spacing(1),
                flexWrap: 'wrap',
              }}
            >
              <Icon name='iconCalendar' size='small' fillColor={theme.palette.TwClrIcnSecondary} />
              <Typography
                color={theme.palette.TwClrTxt}
                sx={{
                  fontSize: '16px',
                  lineHeight: '24px',
                  fontWeight: 600,
                }}
              >
                {season.name}
              </Typography>
              <PlantingSeasonStatusBadge status={season.status} />
            </Box>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: theme.spacing(2),
                marginTop: theme.spacing(0.5),
                flexWrap: 'wrap',
              }}
            >
              <Typography
                color={theme.palette.TwClrTxtSecondary}
                sx={{
                  fontSize: '14px',
                  lineHeight: '20px',
                }}
              >
                {plantingSite.name}
              </Typography>
              <Typography
                color={theme.palette.TwClrTxt}
                sx={{
                  fontSize: '14px',
                  lineHeight: '20px',
                }}
              >
                {dateRange}
              </Typography>
            </Box>
            <Box
              sx={{
                display: 'flex',
                gap: theme.spacing(6),
                flexWrap: 'wrap',
                marginTop: theme.spacing(2),
                alignItems: 'start',
              }}
            >
              <Box
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: theme.spacing(0.75),
                }}
              >
                <Typography
                  color={theme.palette.TwClrTxtSecondary}
                  sx={{
                    fontSize: '14px',
                    lineHeight: '20px',
                  }}
                >
                  {strings.STRATA}
                </Typography>
                <Box>{namesList(strataNames)}</Box>
              </Box>
              <Box
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: theme.spacing(0.75),
                }}
              >
                <Typography
                  color={theme.palette.TwClrTxtSecondary}
                  sx={{
                    fontSize: '14px',
                    lineHeight: '20px',
                  }}
                >
                  {strings.SUBSTRATA}
                </Typography>
                {twoColumnNamesList(substrataNames)}
              </Box>
            </Box>
            <Box
              sx={{
                display: 'flex',
                gap: theme.spacing(6),
                flexWrap: 'wrap',
                marginTop: theme.spacing(2),
                alignItems: 'end',
              }}
            >
              {numberColumn(strings.PLANTING_TARGET, plantingGoal, 'left')}
              {numberColumn(
                strings.WITHDRAWN_FOR_PLANTING,
                withdrawnForPlantingTotal,
                'left',
                true,
                withdrawnForPlantingUrl
              )}
              {numberColumn(strings.LEFT_TO_PLANT, leftToPlantTotal, 'left')}
            </Box>
            {hasSpeciesTargets && (
              <Box
                sx={{
                  marginTop: theme.spacing(2),
                }}
              >
                <Link
                  style={{ fontSize: '14px', textDecoration: 'underline' }}
                  onClick={() => setSpeciesSummaryOpen(true)}
                >
                  {strings.SPECIES_SUMMARY}
                </Link>
              </Box>
            )}
            <Box
              sx={{
                marginTop: theme.spacing(hasSpeciesTargets ? 2 : 3),
              }}
            >
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: theme.spacing(0.5),
                  marginBottom: theme.spacing(0.5),
                }}
              >
                <Typography
                  color={theme.palette.TwClrTxt}
                  sx={{
                    fontSize: '14px',
                    fontWeight: 400,
                  }}
                >
                  {strings.PLANTING_PROGRESS}
                </Typography>
                <Tooltip title={strings.PLANTING_PROGRESS_TOOLTIP}>
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <Icon name='info' size='small' fillColor={theme.palette.TwClrIcnSecondary} />
                  </Box>
                </Tooltip>
              </Box>
              <ProgressChart value={plantingProgressValue} target={plantingGoal ?? 0} />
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
                    fontSize: '20px',
                    fontWeight: 600,
                  }}
                >
                  {season.name}
                </Typography>
                {canEdit && (
                  <Button
                    icon='iconEdit'
                    onClick={() => setEditModalOpen(true)}
                    priority='ghost'
                    size='small'
                    type='passive'
                  />
                )}
                <PlantingSeasonStatusBadge status={season.status} />
              </Box>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: theme.spacing(2),
                  marginTop: theme.spacing(1),
                }}
              >
                <Typography color={theme.palette.TwClrTxtSecondary}>{plantingSite.name}</Typography>
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: theme.spacing(1),
                  }}
                >
                  <Typography color={theme.palette.TwClrTxt}>{dateRange}</Typography>
                  {canEdit && (
                    <Button
                      icon='iconEdit'
                      onClick={() => setEditModalOpen(true)}
                      priority='ghost'
                      size='small'
                      type='passive'
                    />
                  )}
                </Box>
              </Box>
              <Box
                sx={{
                  marginY: theme.spacing(2),
                }}
              >
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: theme.spacing(0.5),
                    marginBottom: theme.spacing(0.5),
                  }}
                >
                  <Typography
                    color={theme.palette.TwClrTxt}
                    sx={{
                      fontSize: '14px',
                      fontWeight: 400,
                    }}
                  >
                    {strings.PLANTING_PROGRESS}
                  </Typography>
                  <Tooltip title={strings.PLANTING_PROGRESS_TOOLTIP}>
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                      }}
                    >
                      <Icon name='info' size='small' fillColor={theme.palette.TwClrIcnSecondary} />
                    </Box>
                  </Tooltip>
                </Box>
                <ProgressChart value={plantingProgressValue} target={plantingGoal ?? 0} />
              </Box>
              <Box
                sx={{
                  display: 'flex',
                  gap: theme.spacing(6),
                  flexWrap: 'wrap',
                }}
              >
                <Box
                  sx={{
                    display: 'flex',
                    gap: theme.spacing(2),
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
                  <Box>
                    {strataNames.length > 0 ? (
                      strataNames.map((name) => (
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
                      ))
                    ) : (
                      <Typography
                        sx={{
                          fontSize: '14px',
                        }}
                      >
                        {'-'}
                      </Typography>
                    )}
                  </Box>
                </Box>
                <Box
                  sx={{
                    display: 'flex',
                    gap: theme.spacing(2),
                  }}
                >
                  <Typography
                    color={theme.palette.TwClrTxtSecondary}
                    sx={{
                      fontSize: '14px',
                      fontWeight: 400,
                    }}
                  >
                    {strings.SUBSTRATA}
                  </Typography>
                  <Box>
                    {substrataNames.length > 0 ? (
                      <Box
                        sx={{
                          display: 'flex',
                          flexDirection: 'column',
                        }}
                      >
                        {Array.from({ length: Math.ceil(substrataNames.length / 2) }, (_, i) => {
                          const pair = substrataNames.slice(i * 2, i * 2 + 2);
                          return (
                            <Box
                              key={i}
                              sx={{
                                display: 'flex',
                                gap: '8px',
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
                    ) : (
                      <Typography
                        sx={{
                          fontSize: '14px',
                        }}
                      >
                        {'-'}
                      </Typography>
                    )}
                  </Box>
                </Box>
              </Box>
            </Box>
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-end',
                gap: theme.spacing(2),
              }}
            >
              <Box
                sx={{
                  display: 'flex',
                  gap: theme.spacing(4),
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
                {canManage && (
                  <OptionsMenu
                    optionItems={optionItems}
                    onOptionItemClick={onOptionItemClick}
                    size='small'
                    priority='ghost'
                    type='passive'
                  />
                )}
              </Box>
              {hasSpeciesTargets && (
                <Link
                  style={{ fontSize: '16px', textDecoration: 'underline' }}
                  onClick={() => setSpeciesSummaryOpen(true)}
                >
                  {strings.SPECIES_SUMMARY}
                </Link>
              )}
            </Box>
          </Box>
        )}
      </Card>
      <PlantingSeasonNotificationBanners
        organizationId={selectedOrganization?.id}
        plantingSeasonId={seasonIdNumber}
        notificationPage='PlantingSeasonPlanning'
        marginTop={theme.spacing(3)}
      />
      <SpeciesSummaryDrawer
        open={speciesSummaryOpen}
        onClose={() => setSpeciesSummaryOpen(false)}
        plantingSeasonId={seasonIdNumber}
      />
      <Box
        sx={{
          marginTop: theme.spacing(3),
        }}
      >
        <Tabs
          activeTab={activeTab}
          onChangeTab={onChangeTab}
          tabs={tabs}
          tabStyle={isMobile ? { flex: '1 1 0', minWidth: 0, whiteSpace: 'normal' } : undefined}
        />
      </Box>
    </Page>
  );
};

export default PlantingSeasonDetailsView;
