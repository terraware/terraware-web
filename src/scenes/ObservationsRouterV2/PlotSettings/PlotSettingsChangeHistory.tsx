import React, { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Link, generatePath } from 'react-router';

import { Box, Link as MuiLink, Typography, capitalize } from '@mui/material';
import { skipToken } from '@reduxjs/toolkit/query';
import { Button } from '@terraware/web-components';
import { getDateDisplayValue } from '@terraware/web-components/utils';

import { APP_PATHS } from 'src/constants';
import { useLocalization } from 'src/providers';
import {
  type FieldUpdatedActionPayload,
  type StratumPlotSelectionSettingsSubjectPayload,
  useListEventLogEntriesMutation,
} from 'src/queries/generated/events';
import { useGetObservationResultsQuery } from 'src/queries/generated/observations';
import { useDefaultTimeZone } from 'src/utils/useTimeZoneUtils';

import plotSettingsHistory from './plotSettingsHistory';

const recommendationWidths = [260, 244, 244];
const recommendationGap = 32;
const expectedPrecisionOffset = recommendationWidths[0] + recommendationWidths[1] + 2 * recommendationGap;
const recommendationRowWidth = expectedPrecisionOffset + recommendationWidths[2];

const HistoryDetails = ({
  fields,
  widths,
  gap = 2,
}: {
  fields: Record<string, ReactNode>;
  widths: number[];
  gap?: number | string;
}) => (
  <Box component='dl' display='flex' flexWrap='wrap' gap={gap} margin={0}>
    {Object.entries(fields).map(([label, value], index) => (
      <Box key={label} display='flex' flexDirection='column' gap={0.5} sx={{ maxWidth: '100%', width: widths[index] }}>
        <Typography component='dt' color='TwClrTxtSecondary' fontSize={14} lineHeight='20px'>
          {label}
        </Typography>
        <Typography component='dd' color='TwClrTxt' fontSize={16} lineHeight='24px' margin={0}>
          {value ?? '—'}
        </Typography>
      </Box>
    ))}
  </Box>
);

const percentFormatter = (locale?: string) =>
  new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });

const roundEventPercent = (value: string | undefined, locale?: string) => {
  if (!value) {
    return undefined;
  }
  const parts = new Intl.NumberFormat(locale).formatToParts(12345.6);
  const group = parts.find(({ type }) => type === 'group')?.value ?? ',';
  const decimal = parts.find(({ type }) => type === 'decimal')?.value ?? '.';
  const percent = Number(value.replaceAll(group, '').replace(/[\s%]/g, '').replace(decimal, '.'));
  return Number.isFinite(percent) ? percentFormatter(locale).format(percent / 100) : value;
};

const formatExpectedPrecision = ({ changedFrom, changedTo }: FieldUpdatedActionPayload, locale?: string) => {
  const from = changedFrom?.[0];
  const to = changedTo?.[0];
  const before = roundEventPercent(from, locale);
  const after = roundEventPercent(to, locale);
  if (from && to && from !== to && before === after) {
    return `±${from} → ±${to}`;
  }
  return `${before ? `±${before}` : '–'} → ${after ? `±${after}` : '–'}`;
};

const RecommendationDetails = ({
  measuredVariability,
  observationId,
  expectedPrecision,
  timeZone,
}: Pick<StratumPlotSelectionSettingsSubjectPayload, 'measuredVariability' | 'observationId'> & {
  expectedPrecision?: string;
  timeZone?: string;
}) => {
  const { selectedLocale, strings } = useLocalization();
  const defaultTimeZone = useDefaultTimeZone().get().id;
  const { currentData } = useGetObservationResultsQuery(
    observationId === undefined ? skipToken : { observationId, depth: 'Site' }
  );
  const locale = selectedLocale ?? undefined;
  const observation = currentData?.observation;
  const date = observation?.completedTime
    ? getDateDisplayValue(observation.completedTime, timeZone ?? defaultTimeZone)
    : observation?.startDate;

  return (
    <HistoryDetails
      widths={recommendationWidths}
      gap={`${recommendationGap}px`}
      fields={{
        [strings.SOURCE_OBSERVATION]:
          observationId === undefined ? undefined : (
            <MuiLink
              component={Link}
              color='TwClrTxtBrand'
              to={generatePath(APP_PATHS.OBSERVATION_DETAILS_V2, { observationId: String(observationId) })}
              underline='hover'
            >
              {date
                ? strings.formatString(strings.OBSERVATION_X_WITH_DATE, String(observationId), date)
                : strings.formatString(strings.OBSERVATION_X, String(observationId))}
            </MuiLink>
          ),
        [strings.MEASURED_VARIABILITY_CV]:
          measuredVariability === undefined ? undefined : percentFormatter(locale).format(measuredVariability / 100),
        ...(expectedPrecision && { [strings.EXPECTED_PRECISION]: expectedPrecision }),
      }}
    />
  );
};

type Props = { organizationId: number; plantingSiteId: number; timeZone?: string };

const PlotSettingsChangeHistory = ({ organizationId, plantingSiteId, timeZone }: Props) => {
  const { selectedLocale, strings } = useLocalization();
  const [expanded, setExpanded] = useState(false);
  const [listEvents, { data, isError }] = useListEventLogEntriesMutation();

  useEffect(() => {
    void listEvents({ organizationId, plantingSiteId, subjects: ['StratumPlotSelectionSettings'] });
  }, [listEvents, organizationId, plantingSiteId, selectedLocale]);

  const history = useMemo(() => plotSettingsHistory(data?.events, selectedLocale ?? undefined), [data, selectedLocale]);
  const latest = history[0];
  const author = (entry: (typeof history)[number]) =>
    entry.subject.source === 'Terraformation' ? strings.LEARN_MORE_CTA_TERRAFORMATION : entry.userName;
  const locale = selectedLocale ?? undefined;

  if (!latest) {
    return isError ? <Typography>{strings.SOMETHING_WENT_WRONG}</Typography> : null;
  }

  return (
    <Box>
      <Box alignItems='center' display='flex' flexWrap='wrap' gap={2}>
        <Typography color='TwClrTxtSecondary' variant='body2'>
          {strings.formatString(strings.LAST_MODIFIED_ON_BY, getDateDisplayValue(latest.timestamp), author(latest))}
        </Typography>
        <Button
          aria-expanded={expanded}
          label={strings.CHANGE_HISTORY}
          onClick={() => setExpanded((previous) => !previous)}
          priority='ghost'
          rightIcon={expanded ? 'chevronUp' : 'chevronDown'}
        />
      </Box>
      {expanded && (
        <Box mt={3} sx={{ containerType: 'inline-size' }}>
          {history.map((entry) => {
            const { confidence, eventId, permanentPlots, precision, previousPrecision, subject, temporaryPlots } =
              entry;
            const { stratumName } = subject;
            const userName = author(entry);
            const isRecommendation = subject.source === 'AcceptedRecommendation';
            const expectedPrecision = entry.expectedPrecision
              ? formatExpectedPrecision(entry.expectedPrecision, locale)
              : undefined;
            const precisionTo = (
              <Box component='span' color='TwClrBaseLightGreen500' fontWeight={600}>
                {precision}
              </Box>
            );
            const summary =
              precision && previousPrecision && precision !== previousPrecision
                ? strings.formatString<string | React.JSX.Element>(
                    strings.X_PRECISION_CHANGED_FROM_TO,
                    stratumName,
                    <Box component='span' color='#a36a2d' fontWeight={600}>
                      {previousPrecision}
                    </Box>,
                    precisionTo
                  )
                : precision && !previousPrecision
                  ? strings.formatString<string | React.JSX.Element>(
                      strings.X_PRECISION_SET_TO,
                      stratumName,
                      precisionTo
                    )
                  : strings.formatString(strings.X_PLOT_SETTINGS_CHANGED, stratumName);

            return (
              <Box
                key={eventId}
                borderBottom={1}
                borderColor='TwClrBrdrTertiary'
                display='flex'
                flexDirection='column'
                gap={2}
                py={2}
              >
                <Box
                  display='grid'
                  gap={{ xs: 0.5, sm: 2 }}
                  gridTemplateColumns={{ xs: '1fr', sm: '280px minmax(0, 1fr)' }}
                >
                  <Typography
                    component='div'
                    color='TwClrTxtSecondary'
                    fontSize={16}
                    lineHeight='24px'
                    sx={{ display: 'flex', gap: 1, minWidth: 0 }}
                  >
                    <Box component='span' whiteSpace='nowrap'>
                      {getDateDisplayValue(entry.timestamp)}
                    </Box>
                    <Typography component='span' noWrap title={userName} variant='inherit'>
                      {strings.BY.toLocaleLowerCase(locale)} {userName}
                    </Typography>
                  </Typography>
                  <Typography
                    component='h3'
                    color='black'
                    fontSize={16}
                    lineHeight='24px'
                    sx={{ overflowWrap: 'anywhere' }}
                  >
                    {summary}
                  </Typography>
                </Box>
                {isRecommendation ? (
                  <RecommendationDetails {...subject} expectedPrecision={expectedPrecision} timeZone={timeZone} />
                ) : (
                  expectedPrecision !== undefined && (
                    <Box
                      sx={{
                        [`@container (min-width: ${recommendationRowWidth}px)`]: {
                          paddingInlineStart: `${expectedPrecisionOffset}px`,
                        },
                      }}
                    >
                      <HistoryDetails
                        widths={[recommendationWidths[2]]}
                        fields={{ [strings.EXPECTED_PRECISION]: expectedPrecision }}
                      />
                    </Box>
                  )
                )}
                <HistoryDetails
                  widths={[128, 128, 128, 126, 126]}
                  fields={{
                    [strings.PRECISION_LEVEL]: precision,
                    [strings.CONFIDENCE_LEVEL]: confidence,
                    [strings.VARIABILITY_CV]: roundEventPercent(entry.variability, locale),
                    [capitalize(strings.PERMANENT_PLOTS.toLocaleLowerCase(locale))]: permanentPlots,
                    [capitalize(strings.TEMPORARY_PLOTS.toLocaleLowerCase(locale))]: temporaryPlots,
                  }}
                />
              </Box>
            );
          })}
        </Box>
      )}
    </Box>
  );
};

export default PlotSettingsChangeHistory;
