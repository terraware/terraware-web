import { type JSX, type ReactNode, useMemo } from 'react';

import { Box, IconButton, Tooltip, Typography, useTheme } from '@mui/material';
import { Icon } from '@terraware/web-components';
import { DateTime, Duration } from 'luxon';

import Link from 'src/components/common/Link';
import { useLocalization } from 'src/providers';
import { ObservationPayload } from 'src/queries/generated/observations';
import { getObservationTypeLabel } from 'src/types/Observations';
import { Location } from 'src/types/Tracking';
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
  plantingSite?: Location;
  showSiteName: boolean;
};

const ScheduledObservationItem = ({
  canReschedule,
  isRescheduling,
  observation,
  onEndObservation,
  onRescheduleEnd,
  onRescheduleStart,
  plantingSite,
  showSiteName,
}: ScheduledObservationItemProps): JSX.Element => {
  const { activeLocale, strings } = useLocalization();
  const theme = useTheme();
  const rescheduleDisabled = observation.numPlots > observation.numIncompletePlots;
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
        <Typography
          sx={{
            fontSize: '16px',
            fontWeight: 600,
            lineHeight: '24px',
          }}
        >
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
      <Typography
        sx={{
          fontSize: '14px',
          lineHeight: '20px',
        }}
      >
        {monitoringType}
      </Typography>
      {showRescheduleForm && (
        <InlineRescheduleForm observation={observation} onClose={onRescheduleEnd} plantingSite={plantingSite} />
      )}
      {showSiteName && !showRescheduleForm && (
        <Typography
          color={theme.palette.TwClrTxtSecondary}
          sx={{
            fontSize: '14px',
            lineHeight: '20px',
          }}
        >
          {dateRange}
        </Typography>
      )}
      {!showRescheduleForm && (
        <Box
          sx={{
            alignItems: 'center',
            display: 'flex',
            flexWrap: 'wrap',
            gap: theme.spacing(2),
            marginTop: theme.spacing(0.5),
          }}
        >
          {canReschedule &&
            (rescheduleDisabled ? (
              <Box sx={{ alignItems: 'center', display: 'flex', gap: 0.5 }}>
                <Tooltip describeChild disableTouchListener title={strings.CANT_RESCHEDULE_WITH_COLLECTED_PLOT_DATA}>
                  <span style={{ display: 'inline-flex' }}>
                    <Link disabled style={{ pointerEvents: 'none' }}>
                      {strings.RESCHEDULE}
                    </Link>
                  </span>
                </Tooltip>
                <Tooltip describeChild enterTouchDelay={0} title={strings.CANT_RESCHEDULE_WITH_COLLECTED_PLOT_DATA}>
                  <IconButton aria-label={strings.MORE_INFO} size='small'>
                    <Icon name='info' style={{ fill: theme.palette.TwClrIcnSecondary }} />
                  </IconButton>
                </Tooltip>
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
