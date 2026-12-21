import React, { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { generatePath } from 'react-router';

import { Box, Typography, capitalize } from '@mui/material';
import { skipToken } from '@reduxjs/toolkit/query';
import { Button } from '@terraware/web-components';
import { getDateDisplayValue } from '@terraware/web-components/utils';

import Link from 'src/components/common/Link';
import { APP_PATHS } from 'src/constants';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { useLocalization } from 'src/providers';
import {
  type StratumPlotSelectionSettingsSubjectPayload,
  useListEventLogEntriesMutation,
} from 'src/queries/generated/events';
import { useGetObservationResultsQuery } from 'src/queries/generated/observations';
import { getShortDate } from 'src/utils/dateFormatter';
import { useDefaultTimeZone } from 'src/utils/useTimeZoneUtils';

import plotSettingsHistory, { groupPlotSettingsSaves, isStratumHistoryEntry } from './plotSettingsHistory';
import { formatExpectedPrecision, percentFormatter, roundEventPercent } from './plotSettingsPercent';

const recommendationWidths = [260, 244, 244];
const recommendationGap = 32;

const HistoryDetails = ({
  fields,
  widths,
  gap = 2,
}: {
  fields: Record<string, ReactNode>;
  widths: number[];
  gap?: number | string;
}) => (
  <Box
    component='dl'
    sx={{
      display: 'flex',
      flexWrap: 'wrap',
      gap,
      margin: 0,
    }}
  >
    {Object.entries(fields).map(([label, value], index) => (
      <Box
        key={label}
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: 0.5,
          maxWidth: '100%',
          width: widths[index],
        }}
      >
        <Typography
          component='dt'
          color='TwClrTxtSecondary'
          sx={{
            fontSize: 14,
            lineHeight: '20px',
          }}
        >
          {label}
        </Typography>
        <Typography
          component='dd'
          color='TwClrTxt'
          sx={{
            fontSize: 16,
            lineHeight: '24px',
            margin: 0,
          }}
        >
          {value ?? '—'}
        </Typography>
      </Box>
    ))}
  </Box>
);

const RecommendationDetails = ({
  measuredVariability,
  observationId,
  expectedPrecision,
  timeZone,
}: Pick<StratumPlotSelectionSettingsSubjectPayload, 'measuredVariability' | 'observationId'> & {
  expectedPrecision?: string;
  timeZone?: string;
}) => {
  const { activeLocale, selectedLocale, strings } = useLocalization();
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
            <Link
              fontSize='16px'
              to={generatePath(APP_PATHS.OBSERVATION_DETAILS_V2, { observationId: String(observationId) })}
            >
              {date
                ? getShortDate(date, activeLocale)
                : strings.formatString(strings.OBSERVATION_X, String(observationId))}
            </Link>
          ),
        [strings.MEASURED_VARIABILITY_CV]:
          measuredVariability === undefined ? undefined : percentFormatter(locale).format(measuredVariability / 100),
        ...(expectedPrecision && { [strings.EXPECTED_PRECISION]: expectedPrecision }),
      }}
    />
  );
};

type Props = { organizationId: number; plantingSiteId: number; refreshVersion: number; timeZone?: string };

const HistoryHeading = ({ children }: { children: ReactNode }) => (
  <Typography
    component='h3'
    color='black'
    sx={{
      fontSize: 16,
      lineHeight: '24px',
      overflowWrap: 'anywhere',
    }}
  >
    {children}
  </Typography>
);

const HistoryHeader = ({
  timestamp,
  userName,
  by,
  children,
}: {
  timestamp: string;
  userName: string;
  by: string;
  children: ReactNode;
}) => (
  <Box
    sx={{
      display: 'grid',
      gap: { xs: 0.5, sm: 2 },
      gridTemplateColumns: { xs: '1fr', sm: '280px minmax(0, 1fr)' },
    }}
  >
    <Typography
      component='div'
      color='TwClrTxtSecondary'
      sx={{
        fontSize: 16,
        lineHeight: '24px',
        display: 'flex',
        gap: 1,
        minWidth: 0,
      }}
    >
      <Box
        component='span'
        sx={{
          whiteSpace: 'nowrap',
        }}
      >
        {getDateDisplayValue(timestamp)}
      </Box>
      <Typography component='span' noWrap title={userName} variant='inherit'>
        {by} {userName}
      </Typography>
    </Typography>
    <HistoryHeading>{children}</HistoryHeading>
  </Box>
);

const PlotSettingsChangeHistory = ({ organizationId, plantingSiteId, refreshVersion, timeZone }: Props) => {
  const { selectedLocale, strings } = useLocalization();
  const trackEvent = useTrackEvent();
  const [expanded, setExpanded] = useState(false);
  const [listEvents, { data, isError }] = useListEventLogEntriesMutation();

  useEffect(() => {
    void listEvents({ organizationId, plantingSiteId, subjects: ['StratumPlotSelectionSettings', 'PlantingSite'] });
  }, [listEvents, organizationId, plantingSiteId, refreshVersion, selectedLocale]);

  const saves = useMemo(
    () => groupPlotSettingsSaves(plotSettingsHistory(data?.events, selectedLocale ?? undefined)),
    [data, selectedLocale]
  );
  const toggleHistory = useCallback(() => {
    if (!expanded) {
      trackEvent(MIXPANEL_EVENTS.PLOT_SETTINGS_HISTORY_VIEWED, {
        planting_site_id: plantingSiteId,
        entry_count: saves.length,
      });
    }
    setExpanded(!expanded);
  }, [expanded, plantingSiteId, saves.length, trackEvent]);
  const latest = saves[0]?.[0];
  const author = (entry: (typeof saves)[number][number]) =>
    entry.subject.type === 'StratumPlotSelectionSettings' && entry.subject.source === 'Terraformation'
      ? strings.LEARN_MORE_CTA_TERRAFORMATION
      : entry.userName;
  const locale = selectedLocale ?? undefined;

  if (!latest) {
    return isError ? <Typography>{strings.SOMETHING_WENT_WRONG}</Typography> : null;
  }

  return (
    <Box>
      <Box
        sx={{
          alignItems: 'center',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 2,
        }}
      >
        <Typography color='TwClrTxtSecondary' variant='body2'>
          {strings.formatString(strings.LAST_MODIFIED_ON_BY, getDateDisplayValue(latest.timestamp), author(latest))}
        </Typography>
        <Button
          aria-expanded={expanded}
          label={strings.CHANGE_HISTORY}
          onClick={toggleHistory}
          priority='ghost'
          rightIcon={expanded ? 'chevronUp' : 'chevronDown'}
        />
      </Box>
      {expanded && (
        <Box
          sx={{
            mt: 3,
          }}
        >
          {saves.map((save, index) => {
            const first = save[0];
            const strata = save.filter(isStratumHistoryEntry);
            const defaultChange = save.find((entry) => 'defaultPrecisionChange' in entry)?.defaultPrecisionChange;
            const grouped = strata.length > 1;
            const by = strings.BY.toLocaleLowerCase(locale);
            const defaultSummary = defaultChange
              ? strings.formatString(
                  strings.VALUE_CHANGED_FROM_TO,
                  strings.SITE_WIDE_DEFAULT,
                  defaultChange.changedFrom?.[0] ?? '—',
                  defaultChange.changedTo?.[0] ?? '—'
                )
              : undefined;
            return (
              <Box
                key={first.eventId}
                sx={{
                  borderBottom: index < saves.length - 1 ? 1 : 0,
                  borderColor: 'TwClrBrdrTertiary',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                  py: 2,
                }}
              >
                {grouped && (
                  <HistoryHeader timestamp={first.timestamp} userName={author(first)} by={by}>
                    {strings.formatString(strings.X_STRATA_WERE_UPDATED, strata.length.toLocaleString(locale))}
                  </HistoryHeader>
                )}
                {defaultSummary &&
                  (grouped ? (
                    <HistoryHeading>{defaultSummary}</HistoryHeading>
                  ) : (
                    <HistoryHeader timestamp={first.timestamp} userName={author(first)} by={by}>
                      {defaultSummary}
                    </HistoryHeader>
                  ))}
                {strata.map((entry) => {
                  const { confidence, eventId, permanentPlots, precision, previousPrecision, subject, temporaryPlots } =
                    entry;
                  const { stratumName } = subject;
                  const userName = author(entry);
                  const isRecommendation = subject.source === 'AcceptedRecommendation';
                  const expectedPrecision = entry.expectedPrecision
                    ? formatExpectedPrecision(entry.expectedPrecision, locale)
                    : undefined;
                  const precisionTo = (
                    <Box
                      component='span'
                      sx={{
                        color: 'TwClrBaseLightGreen500',
                        fontWeight: 600,
                      }}
                    >
                      {precision}
                    </Box>
                  );
                  const summary =
                    precision && previousPrecision && precision !== previousPrecision
                      ? strings.formatString<string | React.JSX.Element>(
                          strings.X_PRECISION_CHANGED_FROM_TO,
                          stratumName,
                          <Box
                            component='span'
                            sx={{
                              color: '#a36a2d',
                              fontWeight: 600,
                            }}
                          >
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
                      sx={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                      }}
                    >
                      {grouped || defaultChange ? (
                        <HistoryHeading>{summary}</HistoryHeading>
                      ) : (
                        <HistoryHeader timestamp={entry.timestamp} userName={userName} by={by}>
                          {summary}
                        </HistoryHeader>
                      )}
                      {isRecommendation ? (
                        <RecommendationDetails {...subject} expectedPrecision={expectedPrecision} timeZone={timeZone} />
                      ) : (
                        expectedPrecision !== undefined && (
                          <HistoryDetails widths={[244]} fields={{ [strings.EXPECTED_PRECISION]: expectedPrecision }} />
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
            );
          })}
        </Box>
      )}
    </Box>
  );
};

export default PlotSettingsChangeHistory;
