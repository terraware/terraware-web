import { type JSX, type ReactNode, useCallback, useMemo, useState } from 'react';

import { Box, Typography, useTheme } from '@mui/material';
import { Button } from '@terraware/web-components';
import { DateTime } from 'luxon';

import { useLocalization } from 'src/providers';
import { EventLogEntryPayload } from 'src/queries/generated/events';

type EventLogProps = {
  defaultExpanded?: boolean;
  emptyState?: ReactNode;
  events?: EventLogEntryPayload[];
  filterEvent?: (event: EventLogEntryPayload) => boolean;
  getUpdatedFieldLabel?: (event: EventLogEntryPayload) => ReactNode;
  hideToggle?: boolean;
  isLoading?: boolean;
  renderEventDescription?: (event: EventLogEntryPayload) => ReactNode;
};

export type EventLogRowProps = {
  date: string;
  description: ReactNode;
  disableTopPadding?: boolean;
  userName: string;
};

export const EventLogRow = ({ date, description, disableTopPadding, userName }: EventLogRowProps): JSX.Element => {
  const { strings } = useLocalization();
  const theme = useTheme();

  return (
    <Box
      sx={{
        borderBottom: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
        display: 'flex',
        gap: '24px',
        padding: 2,
        paddingTop: disableTopPadding ? 0 : 2,
      }}
    >
      <Box sx={{ flexShrink: { xs: 1, sm: 0 } }}>
        <Typography color={theme.palette.TwClrTxtSecondary} sx={{ whiteSpace: { xs: 'normal', sm: 'nowrap' } }}>
          {date} {strings.BY} {userName}
        </Typography>
      </Box>
      <Box
        sx={{
          flex: 1,
        }}
      >
        {description}
      </Box>
    </Box>
  );
};

const EventLog = ({
  defaultExpanded,
  emptyState,
  events,
  filterEvent,
  getUpdatedFieldLabel,
  hideToggle,
  isLoading,
  renderEventDescription,
}: EventLogProps): JSX.Element | null => {
  const { strings } = useLocalization();
  const theme = useTheme();
  const [showEventLog, setShowEventLog] = useState(defaultExpanded ?? false);
  // Hiding the toggle removes the only way to expand, so that mode always shows the list.
  const eventsVisible = hideToggle || showEventLog;

  const lastEvent = useMemo(() => events?.[0], [events]);
  const filteredEvents = useMemo(() => (filterEvent ? events?.filter(filterEvent) : events), [events, filterEvent]);

  const toggleEventLog = useCallback(() => {
    setShowEventLog((prev) => !prev);
  }, []);

  const defaultRenderEventDescription = useCallback(
    (event: EventLogEntryPayload): ReactNode => {
      if (event.action.type === 'FieldUpdated') {
        return strings.formatString(
          strings.VALUE_CHANGED_FROM_TO,
          <Typography
            sx={{
              display: 'inline',
              textTransform: 'capitalize',
            }}
          >
            {getUpdatedFieldLabel?.(event) ?? event.subject.fullText}
          </Typography>,
          <Typography
            color={theme.palette.TwClrTxtWarning}
            sx={{
              display: 'inline',
              fontWeight: 600,
            }}
          >
            {event.action.changedFrom?.toString() || strings.NONE}
          </Typography>,
          <Typography
            color={theme.palette.TwClrTxtSuccess}
            sx={{
              display: 'inline',
              fontWeight: 600,
            }}
          >
            {event.action.changedTo?.toString() || strings.NONE}
          </Typography>
        );
      }
      if (event.action.type === 'Created') {
        if (
          event.subject.type === 'PlantingSeasonScheduledDateSpecies' ||
          event.subject.type === 'PlantingDateRequestSpecies'
        ) {
          return strings.formatString(strings.EVENT_ADDED, event.subject.fullText);
        }
        return strings.formatString(strings.EVENT_CREATED, event.subject.fullText);
      }
      if (event.action.type === 'Deleted') {
        return strings.formatString(strings.EVENT_DELETED, event.subject.fullText);
      }

      return null;
    },
    [getUpdatedFieldLabel, strings, theme.palette.TwClrTxtSuccess, theme.palette.TwClrTxtWarning]
  );

  if (!lastEvent) {
    return emptyState && !isLoading ? <Box>{emptyState}</Box> : null;
  }

  return (
    <Box>
      {!hideToggle && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <Typography
            color={theme.palette.TwClrBaseBlack}
            sx={{
              fontSize: '14px',
              fontWeight: 400,
              marginRight: '16px',
            }}
          >
            {strings.formatString(
              strings.LAST_MODIFIED_ON_BY,
              DateTime.fromMillis(new Date(lastEvent.timestamp).getTime()).toFormat('yyyy-MM-dd'),
              lastEvent.userName
            )}
          </Typography>
          <Button
            priority='ghost'
            label={strings.CHANGE_HISTORY}
            onClick={toggleEventLog}
            sx={{ fontWeight: '400 !important', '&:focus': { outline: 'none !important' } }}
            rightIcon={showEventLog ? 'chevronUp' : 'chevronDown'}
          />
        </Box>
      )}
      {eventsVisible && !isLoading && (
        <Box>
          {filteredEvents?.map((event, index) => (
            <EventLogRow
              date={DateTime.fromMillis(new Date(event.timestamp).getTime()).toFormat('yyyy-MM-dd')}
              description={renderEventDescription?.(event) ?? defaultRenderEventDescription(event)}
              disableTopPadding={hideToggle && index === 0}
              key={`${event.timestamp}-${event.subject.type}-${index}`}
              userName={event.userName}
            />
          ))}
        </Box>
      )}
    </Box>
  );
};

export default EventLog;
