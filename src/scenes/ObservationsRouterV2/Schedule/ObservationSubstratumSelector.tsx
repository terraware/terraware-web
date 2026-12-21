import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Box, Divider, Grid, Typography, useTheme } from '@mui/material';
import { Badge, Checkbox, Icon, Pill } from '@terraware/web-components';
import { getDateDisplayValue } from '@terraware/web-components/utils';
import { DateTime } from 'luxon';

import Link from 'src/components/common/Link';
import { APP_PATHS } from 'src/constants';
import usePlantingSite from 'src/hooks/usePlantingSite';
import { useLocalization, useOrganization } from 'src/providers';
import { useListPlantingSiteReportedPlantsQuery } from 'src/queries/generated/plantingSites';
import { Stratum } from 'src/types/Tracking';
import { isAfter } from 'src/utils/dateUtils';

import getSubstratumPlotEstimates, { PlotCounts } from './getSubstratumPlotEstimates';
import { MonitoringType } from './monitoringTypes';

const PLOT_COUNT_COLUMN_WIDTH = '64px';

interface StatusPillProps {
  id: number;
  label?: string;
  value: string;
  wrap?: boolean;
}

const StatusPill = ({ id, label, value, wrap }: StatusPillProps) => {
  const theme = useTheme();

  return (
    <Box
      sx={{
        flexShrink: wrap ? 1 : 0,
        maxWidth: '100%',
        whiteSpace: wrap ? 'normal' : 'nowrap',
        '& .pill': { background: theme.palette.TwClrBgSecondary },
      }}
    >
      <Pill id={id} label={label} value={value} />
    </Box>
  );
};

interface ObservationSubstratumSelectorProps {
  errorText?: string;
  monitoringType: MonitoringType;
  onChangeSelectedSubstrata: (requestedSubstratumIds: number[]) => void;
  plantingSiteId: number;
  preselectBaselineSubstrata?: boolean;
}

const ObservationSubstratumSelector = ({
  errorText,
  monitoringType,
  onChangeSelectedSubstrata,
  plantingSiteId,
  preselectBaselineSubstrata = false,
}: ObservationSubstratumSelectorProps) => {
  const { strings } = useLocalization();
  const theme = useTheme();
  const { plantingSite } = usePlantingSite(plantingSiteId);
  const { selectedOrganization } = useOrganization();
  const isBaseline = monitoringType === 'Baseline Survey';
  const reportedPlants = useListPlantingSiteReportedPlantsQuery(
    { organizationId: selectedOrganization?.id ?? -1 },
    { skip: !isBaseline || !selectedOrganization }
  );

  const plantedSubstrata = useMemo(
    () =>
      new Set(
        reportedPlants.currentData?.sites
          .find((site) => site.id === plantingSiteId)
          ?.strata.flatMap((stratum) => stratum.substrata)
          .filter((substratum) => substratum.totalPlants > 0)
          .map((substratum) => substratum.id)
      ),
    [plantingSiteId, reportedPlants.currentData]
  );

  const [selectAll, setSelectAll] = useState<boolean>(true);
  const [selectedSubstrata, setSelectedSubstrata] = useState<number[]>([]);
  const baselineSelectionInitialized = useRef(false);
  const previousPlantingSite = useRef<typeof plantingSite>(undefined);
  const shouldPreselectBaseline = isBaseline && preselectBaselineSubstrata;
  const substratumIds =
    plantingSite?.strata?.flatMap((stratum) => stratum.substrata.map((substratum) => substratum.id)) ?? [];
  const allSubstrataSelected = substratumIds.length > 0 && substratumIds.every((id) => selectedSubstrata.includes(id));

  const onChangeSelectAll = useCallback(
    (value: boolean) => {
      setSelectAll(value);
      setSelectedSubstrata(
        value
          ? (plantingSite?.strata?.flatMap((stratum) => stratum.substrata.map((substratum) => substratum.id)) ?? [])
          : []
      );
    },
    [plantingSite]
  );

  const plotCountsFor = useCallback(
    (stratum: Stratum) =>
      stratum.plotCounts.find((counts) => counts.observationType === monitoringType) ??
      (monitoringType === 'Monitoring'
        ? { numPermanentPlots: stratum.numPermanentPlots, numTemporaryPlots: stratum.numTemporaryPlots }
        : { numPermanentPlots: 0, numTemporaryPlots: 0 }),
    [monitoringType]
  );

  const onChangeSubstratumCheckbox = useCallback(
    (substratumId: number) => (value: boolean) => {
      setSelectedSubstrata((existingSelectedSubstrata) => {
        if (!existingSelectedSubstrata.includes(substratumId) && value) {
          return [...existingSelectedSubstrata, substratumId];
        } else if (existingSelectedSubstrata.includes(substratumId) && !value) {
          return existingSelectedSubstrata.filter((existingId) => existingId !== substratumId);
        }
        return existingSelectedSubstrata;
      });
    },
    []
  );

  const onChangeStratumCheckbox = useCallback(
    (stratum: Stratum) => (value: boolean) => {
      setSelectedSubstrata((existingSelectedSubstrata) => {
        if (value) {
          const nextSelectedSubstrata = [...existingSelectedSubstrata];
          stratum.substrata.forEach((substratum) => {
            if (!existingSelectedSubstrata.includes(substratum.id)) {
              nextSelectedSubstrata.push(substratum.id);
            }
          });
          return nextSelectedSubstrata;
        } else {
          return existingSelectedSubstrata.filter(
            (substratumId) => stratum.substrata.find((substratum) => substratum.id === substratumId) === undefined
          );
        }
      });
    },
    []
  );

  const isStratumFullySelected = useCallback(
    (stratum: Stratum) =>
      stratum.substrata.length > 0 &&
      stratum.substrata.every(
        (substratum) => !!selectedSubstrata.find((substratumId) => substratumId === substratum.id)
      ),
    [selectedSubstrata]
  );

  const isStratumPartiallySelected = useCallback(
    (stratum: Stratum) =>
      !isStratumFullySelected(stratum) &&
      stratum.substrata.some((substratum) => selectedSubstrata.find((substratumId) => substratumId === substratum.id)),
    [isStratumFullySelected, selectedSubstrata]
  );

  useEffect(() => {
    baselineSelectionInitialized.current = false;
  }, [plantingSiteId, shouldPreselectBaseline]);

  useEffect(() => {
    if (!plantingSite || plantingSite.id !== plantingSiteId) {
      return;
    }
    const substrata = plantingSite.strata?.flatMap((stratum) => stratum.substrata) ?? [];
    if (shouldPreselectBaseline) {
      if (!baselineSelectionInitialized.current) {
        baselineSelectionInitialized.current = true;
        const selected = substrata.filter((substratum) => !substratum.latestBaselineSurveyStatus);
        setSelectedSubstrata(selected.map((substratum) => substratum.id));
        setSelectAll(selected.length > 0 && selected.length === substrata.length);
      }
    } else if (previousPlantingSite.current !== plantingSite) {
      setSelectedSubstrata(selectAll ? substrata.map((substratum) => substratum.id) : []);
    }
    previousPlantingSite.current = plantingSite;
  }, [plantingSite, plantingSiteId, selectAll, shouldPreselectBaseline]);

  useEffect(() => {
    onChangeSelectedSubstrata(selectedSubstrata);
  }, [onChangeSelectedSubstrata, selectedSubstrata]);

  const substratumEstimates = useMemo(() => {
    const estimates = new Map<number, PlotCounts>();
    plantingSite?.strata?.forEach((stratum) => {
      getSubstratumPlotEstimates(stratum, plotCountsFor(stratum)).forEach((counts, substratumId) =>
        estimates.set(substratumId, counts)
      );
    });
    return estimates;
  }, [plantingSite, plotCountsFor]);

  const assignedPlots = useMemo(
    () =>
      selectedSubstrata.reduce(
        (totals, substratumId) => {
          const estimate = substratumEstimates.get(substratumId);
          return {
            permanent: totals.permanent + (estimate?.numPermanentPlots ?? 0),
            temporary: totals.temporary + (estimate?.numTemporaryPlots ?? 0),
          };
        },
        { permanent: 0, temporary: 0 }
      ),
    [selectedSubstrata, substratumEstimates]
  );

  const approximate = useCallback((count: number) => `${strings.APPROX_SYMBOL}${count}`, [strings.APPROX_SYMBOL]);

  const totalAssignedPlotsText = useMemo(() => {
    const total = assignedPlots.permanent + assignedPlots.temporary;
    return strings.formatString(total === 1 ? strings.X_PLOT : strings.X_PLOTS, approximate(total)) as string;
  }, [approximate, assignedPlots, strings]);

  return (
    plantingSite &&
    plantingSite.strata?.length && (
      <Grid container spacing={3}>
        <Grid size={12}>
          <Typography
            sx={{
              fontSize: '14px',
            }}
          >
            {strings.SCHEDULE_OBSERVATION_MESSAGE}
          </Typography>
          <Typography
            component='ul'
            color={theme.palette.TwClrTxtSecondary}
            sx={{
              fontSize: '14px',
              margin: 0,
              paddingLeft: theme.spacing(3),
            }}
          >
            <li>{strings.SCHEDULE_OBSERVATION_STRATUM_COUNTS_MESSAGE}</li>
            <li>{strings.SCHEDULE_OBSERVATION_SUBSTRATUM_COUNTS_MESSAGE}</li>
          </Typography>
          {errorText && (
            <Typography
              color={theme.palette.TwClrBaseOrange700}
              sx={{
                fontSize: '14px',
              }}
            >
              {errorText}
            </Typography>
          )}
        </Grid>
        <Grid size={12}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <Box
              sx={{
                flex: 1,
              }}
            >
              <Checkbox
                id='selectAll'
                name='SelectAll'
                label={strings.SELECT_ALL}
                value={allSubstrataSelected}
                onChange={onChangeSelectAll}
              />
            </Box>
            <Typography
              color={theme.palette.TwClrTxtSecondary}
              sx={{
                fontSize: '12px',
                textAlign: 'right',
                width: PLOT_COUNT_COLUMN_WIDTH,
                flexShrink: 0,
              }}
            >
              {isBaseline ? strings.PLOTS : strings.PERMANENT_PLOTS}
            </Typography>
            {!isBaseline && (
              <Typography
                color={theme.palette.TwClrTxtSecondary}
                sx={{
                  fontSize: '12px',
                  textAlign: 'right',
                  width: PLOT_COUNT_COLUMN_WIDTH,
                  flexShrink: 0,
                }}
              >
                {strings.TEMPORARY_PLOTS}
              </Typography>
            )}
          </Box>
        </Grid>
        {plantingSite.strata?.map((stratum, index) => {
          const { numPermanentPlots, numTemporaryPlots } = plotCountsFor(stratum);

          return (
            <Grid key={index} size={12}>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <Box
                  sx={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 1,
                  }}
                >
                  <Checkbox
                    id={`observation-stratum-${stratum.id}`}
                    indeterminate={isStratumPartiallySelected(stratum)}
                    label={stratum.name}
                    name='Limit Observation to Stratum'
                    onChange={onChangeStratumCheckbox(stratum)}
                    value={isStratumFullySelected(stratum)}
                  />
                  {!isBaseline &&
                    (stratum.latestObservationCompletedTime ? (
                      <StatusPill
                        id={stratum.id}
                        label={strings.LAST_OBSERVATION}
                        value={getDateDisplayValue(stratum.latestObservationCompletedTime)}
                      />
                    ) : (
                      <StatusPill id={stratum.id} value={strings.NO_OBSERVATIONS_HAVE_BEEN_SCHEDULED} wrap />
                    ))}
                </Box>
                <Typography
                  sx={{
                    textAlign: 'right',
                    fontWeight: 500,
                    width: PLOT_COUNT_COLUMN_WIDTH,
                    flexShrink: 0,
                  }}
                >
                  {isBaseline ? numPermanentPlots + numTemporaryPlots : numPermanentPlots}
                </Typography>
                {!isBaseline && (
                  <Typography
                    sx={{
                      textAlign: 'right',
                      fontWeight: 500,
                      width: PLOT_COUNT_COLUMN_WIDTH,
                      flexShrink: 0,
                    }}
                  >
                    {numTemporaryPlots}
                  </Typography>
                )}
              </Box>
              {!isBaseline &&
                stratum.latestObservationCompletedTime &&
                isAfter(stratum.boundaryModifiedTime, stratum.latestObservationCompletedTime) && (
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      marginTop: 2,
                      marginBottom: 1,
                    }}
                  >
                    <Icon name='warning' fillColor={theme.palette.TwClrTxtSecondary} size='medium' />
                    <Typography
                      color={theme.palette.TwClrTxtSecondary}
                      sx={{
                        paddingLeft: 1,
                      }}
                    >
                      {strings.formatString(
                        strings.STRATUM_GEOMETRY_CHANGED,
                        stratum.name,
                        DateTime.fromISO(stratum.boundaryModifiedTime).toFormat('yyyy-MM-dd')
                      )}{' '}
                      <Link
                        target='_blank'
                        fontSize={'16px'}
                        style={{ whiteSpace: 'nowrap' }}
                        to={APP_PATHS.PLANTING_SITES_VIEW.replace(':plantingSiteId', plantingSite.id.toString())}
                      >
                        {strings.VIEW_MAP}
                      </Link>
                    </Typography>
                  </Box>
                )}
              <Box sx={{ paddingLeft: `${theme.spacing(4)}` }}>
                {stratum.substrata.map((substratum, _index) => {
                  const estimate = substratumEstimates.get(substratum.id);

                  return (
                    <Box
                      key={_index}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                      }}
                    >
                      <Box
                        sx={{
                          flex: 1,
                          display: 'flex',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 1,
                        }}
                      >
                        <Checkbox
                          id={`observation-substratum-${stratum.id}`}
                          label={substratum.name}
                          name='Limit Observation to Substratum'
                          onChange={onChangeSubstratumCheckbox(substratum.id)}
                          value={selectedSubstrata.includes(substratum.id)}
                        />
                        {isBaseline && (
                          <Box
                            component='span'
                            sx={{
                              display: 'inline-flex',
                              gap: 1,
                              flexWrap: 'wrap',
                              alignItems: 'center',
                              marginTop: 1,
                              '& > span': { padding: theme.spacing(0, 0.5) },
                            }}
                          >
                            {substratum.latestBaselineSurveyDate && substratum.latestBaselineSurveyStatus && (
                              <Badge
                                label={
                                  strings.formatString(
                                    substratum.latestBaselineSurveyStatus === 'Overdue'
                                      ? strings.BASELINE_OVERDUE_X
                                      : ['Completed', 'Abandoned'].includes(substratum.latestBaselineSurveyStatus)
                                        ? strings.BASELINE_COMPLETED_X
                                        : strings.BASELINE_SCHEDULED_X,
                                    substratum.latestBaselineSurveyDate
                                  ) as string
                                }
                                backgroundColor={
                                  substratum.latestBaselineSurveyStatus === 'Overdue'
                                    ? theme.palette.TwClrBgWarningTertiary
                                    : undefined
                                }
                                borderColor={
                                  substratum.latestBaselineSurveyStatus === 'Overdue'
                                    ? theme.palette.TwClrBrdrWarning
                                    : undefined
                                }
                                labelColor={
                                  substratum.latestBaselineSurveyStatus === 'Overdue'
                                    ? theme.palette.TwClrTxtWarning
                                    : theme.palette.TwClrTxt
                                }
                              />
                            )}
                            {plantedSubstrata.has(substratum.id) && (
                              <Badge
                                label={strings.HAS_PLANTINGS}
                                backgroundColor={theme.palette.TwClrBgSuccessTertiary}
                                borderColor={theme.palette.TwClrBrdrSuccess}
                                labelColor={theme.palette.TwClrTxtSuccess}
                              />
                            )}
                          </Box>
                        )}
                        {!isBaseline && substratum.latestObservationCompletedTime && (
                          <StatusPill
                            id={substratum.id}
                            label={strings.LAST_OBSERVATION}
                            value={getDateDisplayValue(substratum.latestObservationCompletedTime)}
                          />
                        )}
                      </Box>
                      <Typography
                        sx={{
                          textAlign: 'right',
                          width: PLOT_COUNT_COLUMN_WIDTH,
                          flexShrink: 0,
                        }}
                      >
                        {approximate(
                          (estimate?.numPermanentPlots ?? 0) + (isBaseline ? (estimate?.numTemporaryPlots ?? 0) : 0)
                        )}
                      </Typography>
                      {!isBaseline && (
                        <Typography
                          sx={{
                            textAlign: 'right',
                            width: PLOT_COUNT_COLUMN_WIDTH,
                            flexShrink: 0,
                          }}
                        >
                          {approximate(estimate?.numTemporaryPlots ?? 0)}
                        </Typography>
                      )}
                    </Box>
                  );
                })}
              </Box>
            </Grid>
          );
        })}
        {selectedSubstrata.length > 0 && (
          <Grid size={12}>
            <Divider sx={{ marginBottom: theme.spacing(3) }} />
            <Typography
              sx={{
                fontSize: '14px',
              }}
            >
              {strings.formatString(
                isBaseline
                  ? strings.X_WILL_BE_ASSIGNED_FOR_THE_SELECTED_AREAS
                  : strings.SCHEDULE_OBSERVATION_PLOTS_ASSIGNED,
                <b>{totalAssignedPlotsText}</b>,
                <>{approximate(assignedPlots.temporary)}</>,
                <>{approximate(assignedPlots.permanent)}</>
              )}
            </Typography>
          </Grid>
        )}
      </Grid>
    )
  );
};

export default ObservationSubstratumSelector;
