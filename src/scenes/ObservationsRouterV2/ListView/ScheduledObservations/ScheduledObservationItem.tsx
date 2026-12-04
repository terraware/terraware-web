import React, { type JSX, type ReactNode, useMemo } from 'react';

import { Box, Tooltip, Typography, useTheme } from '@mui/material';
import { Icon, IconTooltip } from '@terraware/web-components';
import { useDeviceInfo } from '@terraware/web-components/utils';
import { DateTime, Duration } from 'luxon';

import Link from 'src/components/common/Link';
import { useFeatureEnabled } from 'src/features';
import { useLocalization } from 'src/providers';
import { ObservationPayload } from 'src/queries/generated/observations';
import { getObservationTypeLabel } from 'src/types/Observations';
import { getMediumDateRange } from 'src/utils/dateFormatter';
import { useUserTimeZone } from 'src/utils/useTimeZoneUtils';

import InlineRescheduleForm from './InlineRescheduleForm';

const URGENT_WITHIN_DAYS = 7;
const DAYS_BEFORE_MONTHS = 60;

type ObservationTag = {
  label: ReactNode;
  tone: 'inProgress' | 'neutral' | 'overdue' | 'urgent';
};

type ScheduledObservationItemProps = {
  canReschedule: boolean;
  isRescheduling: boolean;
  observation: ObservationPayload;
  onEndObservation: (observationId: number) => void;
  onRescheduleEnd: () => void;
  onRescheduleStart: (observationId: number) => void;
  showSiteName: boolean;
};

const ScheduledObservationItem = ({
  canReschedule,
  isRescheduling,
  observation,
  onEndObservation,
  onRescheduleEnd,
  onRescheduleStart,
  showSiteName,
}: ScheduledObservationItemProps): JSX.Element => {
  const { activeLocale, strings } = useLocalization();
  const theme = useTheme();
  const biomassSchedulingEnabled = useFeatureEnabled('Scheduled Biomass Monitoring Observations');
  const { isMobile } = useDeviceInfo();
  const rescheduleDisabled = observation.numPlots > observation.numIncompletePlots;
  const rescheduleHelp = strings.CANT_RESCHEDULE_WITH_COLLECTED_PLOT_DATA;
  const showRescheduleForm = isRescheduling && canReschedule && !rescheduleDisabled;
  const endActionLabel = observation.state === 'Upcoming' ? strings.DELETE_OBSERVATION : strings.END_OBSERVATION;
  const timeZoneId = useUserTimeZone()?.id;
  const dateRange = getMediumDateRange(observation.startDate, observation.endDate, activeLocale);

  const tag = useMemo<ObservationTag | undefined>(() => {
    const locale = activeLocale || 'en-US';
    // Compare calendar dates in UTC so days skipped or shortened by DST in the user's zone count as whole days.
    const toCalendarDate = (isoDate: string) => DateTime.fromISO(isoDate, { zone: 'utc' }).setLocale(locale);
    const today = toCalendarDate(DateTime.now().setZone(timeZoneId).toISODate()!);
    const start = toCalendarDate(observation.startDate);
    const end = toCalendarDate(observation.endDate);

    const daysOrMonths = (from: DateTime, to: DateTime): string => {
      const days = Math.max(Math.round(to.diff(from, 'days').days), 1);
      const duration =
        days < DAYS_BEFORE_MONTHS
          ? Duration.fromObject({ days })
          : Duration.fromObject({ months: Math.round(to.diff(from, 'months').months) });
      return duration.reconfigure({ locale }).toHuman();
    };

    if (observation.state === 'InProgress') {
      return {
        label: end <= today ? strings.ENDS_TODAY : strings.formatString(strings.ENDS_IN_X, daysOrMonths(today, end)),
        tone: 'inProgress',
      };
    }
    if (observation.state === 'Overdue') {
      return { label: strings.formatString(strings.X_OVERDUE, daysOrMonths(end, today)), tone: 'overdue' };
    }

    const daysUntilStart = Math.round(start.diff(today, 'days').days);
    const label =
      daysUntilStart < 2
        ? start.toRelativeCalendar({ base: today, unit: 'days' })
        : start.toRelative({
            base: today,
            unit: daysUntilStart < 14 ? 'days' : daysUntilStart < 60 ? 'weeks' : 'months',
          });
    return label ? { label, tone: daysUntilStart < URGENT_WITHIN_DAYS ? 'urgent' : 'neutral' } : undefined;
  }, [activeLocale, observation.endDate, observation.startDate, observation.state, strings, timeZoneId]);

  const monitoringType = useMemo(() => getObservationTypeLabel(observation.type, strings), [observation.type, strings]);

  const tagColors = useMemo(
    (): Record<ObservationTag['tone'], { backgroundColor?: string; color?: string }> => ({
      inProgress: { backgroundColor: theme.palette.TwClrBgSuccessTertiary, color: theme.palette.TwClrTxtSuccess },
      neutral: { backgroundColor: theme.palette.TwClrBgSecondary, color: theme.palette.TwClrTxtSecondary },
      overdue: { backgroundColor: theme.palette.TwClrBgDangerTertiary, color: theme.palette.TwClrTxtDanger },
      urgent: { backgroundColor: theme.palette.TwClrBaseOrange050, color: theme.palette.TwClrBaseOrange700 },
    }),
    [theme]
  );

  return (
    <Box>
      <Box sx={{ alignItems: 'flex-start', display: 'flex', gap: theme.spacing(1), justifyContent: 'space-between' }}>
        <Typography fontSize='16px' fontWeight={600} lineHeight='24px'>
          {showSiteName ? observation.plantingSiteName : dateRange}
        </Typography>
        {tag && (
          <Typography
            sx={{
              ...tagColors[tag.tone],
              borderRadius: '12px',
              flexShrink: 0,
              fontSize: '14px',
              fontWeight: 500,
              lineHeight: '20px',
              padding: theme.spacing(0.25, 1),
              whiteSpace: 'nowrap',
            }}
          >
            {tag.label}
          </Typography>
        )}
      </Box>
      {biomassSchedulingEnabled && (
        <Typography fontSize='14px' lineHeight='20px'>
          {monitoringType}
        </Typography>
      )}
      {showRescheduleForm && <InlineRescheduleForm observation={observation} onClose={onRescheduleEnd} />}
      {showSiteName && !showRescheduleForm && (
        <Typography color={theme.palette.TwClrTxtSecondary} fontSize='14px' lineHeight='20px'>
          {dateRange}
        </Typography>
      )}
      {!showRescheduleForm && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: theme.spacing(2), marginTop: theme.spacing(0.5) }}>
          {canReschedule &&
            (rescheduleDisabled ? (
              <Box sx={{ alignItems: 'center', display: 'flex', gap: 0.5 }}>
                <Tooltip describeChild disableTouchListener title={rescheduleHelp}>
                  <span>
                    <Link disabled style={{ pointerEvents: 'none' }}>
                      {strings.RESCHEDULE}
                    </Link>
                  </span>
                </Tooltip>
                <Box sx={{ display: 'none', '@media (any-pointer: coarse)': { display: 'flex' } }}>
                  {isMobile ? (
                    <IconTooltip disableRightMargin title={rescheduleHelp} />
                  ) : (
                    <Tooltip enterTouchDelay={0} title={rescheduleHelp}>
                      <span>
                        <Icon
                          name='info'
                          style={{ fill: theme.palette.TwClrIcnSecondary, verticalAlign: 'text-top' }}
                        />
                      </span>
                    </Tooltip>
                  )}
                </Box>
              </Box>
            ) : (
              <Link fontSize='14px' onClick={() => onRescheduleStart(observation.id)}>
                {strings.RESCHEDULE}
              </Link>
            ))}
          <Link fontSize='14px' onClick={() => onEndObservation(observation.id)}>
            {endActionLabel}
          </Link>
        </Box>
      )}
    </Box>
  );
};

export default ScheduledObservationItem;
