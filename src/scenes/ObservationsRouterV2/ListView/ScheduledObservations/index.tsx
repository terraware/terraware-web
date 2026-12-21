import { type JSX, type Ref, useCallback, useImperativeHandle, useMemo, useRef, useState } from 'react';

import { Badge, Box, Drawer, IconButton, Popover, Typography, useTheme } from '@mui/material';
import { Button, Icon, Tooltip } from '@terraware/web-components';

import { type PlantingSiteId } from 'src/hooks/useStickyPlantingSiteId';
import { useLocalization } from 'src/providers';
import { ObservationPayload } from 'src/queries/generated/observations';
import { PlantingSite } from 'src/types/Tracking';

import { useAbandonObservationModal } from '../../Abandon';
import ScheduledObservationItem from './ScheduledObservationItem';
import ScheduledObservationSections from './ScheduledObservationSections';
import useScheduledObservations, { type ScheduledObservationSection } from './useScheduledObservations';

const FLYOUT_LIMIT = 3;
const BUTTON_ID = 'scheduled-observations';
const DEFAULT_EXPANDED_SECTIONS: ReadonlySet<ScheduledObservationSection> = new Set(['upcoming']);

export type ScheduledObservationsMenuHandle = {
  open: () => void;
};

type ScheduledObservationsMenuProps = {
  canReschedule: boolean;
  onFlyoutOpenChange?: (open: boolean) => void;
  plantingSiteId: PlantingSiteId;
  plantingSites: Pick<PlantingSite, 'id' | 'timeZone'>[];
  ref?: Ref<ScheduledObservationsMenuHandle>;
};

const ScheduledObservationsMenu = ({
  canReschedule,
  onFlyoutOpenChange,
  plantingSiteId,
  plantingSites,
  ref,
}: ScheduledObservationsMenuProps): JSX.Element => {
  const { strings } = useLocalization();
  const { openAbandonObservationModal } = useAbandonObservationModal();
  const theme = useTheme();
  const scheduledObservations = useScheduledObservations(plantingSiteId);
  const observations = useMemo(
    () => [...scheduledObservations.upcoming, ...scheduledObservations.inProgress, ...scheduledObservations.overdue],
    [scheduledObservations]
  );

  const [flyoutOpen, setFlyoutOpenState] = useState(false);
  const setFlyoutOpen = useCallback(
    (open: boolean) => {
      setFlyoutOpenState(open);
      onFlyoutOpenChange?.(open);
    },
    [onFlyoutOpenChange]
  );
  const [panelOpen, setPanelOpen] = useState(false);
  const [expandedSections, setExpandedSections] = useState(DEFAULT_EXPANDED_SECTIONS);
  const [reschedulingId, setReschedulingId] = useState<number>();
  const endReschedule = useCallback(() => setReschedulingId(undefined), []);

  useImperativeHandle(
    ref,
    () => ({
      open: () => {
        setFlyoutOpen(true);
        setExpandedSections(DEFAULT_EXPANDED_SECTIONS);
      },
    }),
    [setFlyoutOpen]
  );

  const siteNames = useMemo(
    () => [...new Set(observations.map((observation) => observation.plantingSiteName))],
    [observations]
  );
  const showSiteName = typeof plantingSiteId !== 'number';

  const subtitle = useMemo(() => {
    if (siteNames.length === 0) {
      return strings.NO_OBSERVATIONS_HAVE_BEEN_SCHEDULED;
    }
    if (siteNames.length === 1) {
      return strings.formatString(strings.SCHEDULED_OBSERVATIONS_AT_SITE, observations.length.toString(), siteNames[0]);
    }
    return strings.formatString(strings.SCHEDULED_OBSERVATIONS_ACROSS_SITES, observations.length, siteNames.length);
  }, [observations.length, siteNames, strings]);

  const getAnchor = useCallback(() => document.getElementById(BUTTON_ID), []);
  const closeFlyout = useCallback(() => {
    setFlyoutOpen(false);
    setReschedulingId(undefined);
  }, [setFlyoutOpen]);
  const panelSectionRef = useRef<ScheduledObservationSection>(undefined);
  const openPanel = useCallback(
    (section: ScheduledObservationSection) => {
      panelSectionRef.current = section;
      setFlyoutOpen(false);
      setExpandedSections((current) => new Set(current).add(section));
      setPanelOpen(true);
    },
    [setFlyoutOpen]
  );
  const closePanel = useCallback(() => {
    setPanelOpen(false);
    setReschedulingId(undefined);
  }, []);
  const endObservation = useCallback(
    (observationId: number) => {
      if (panelOpen) {
        closePanel();
      } else {
        closeFlyout();
      }
      openAbandonObservationModal(observationId);
    },
    [closeFlyout, closePanel, openAbandonObservationModal, panelOpen]
  );

  const scrollToPanelSection = useCallback((node: HTMLElement) => {
    node.querySelector(`[data-section="${panelSectionRef.current}"]`)?.scrollIntoView?.({ block: 'start' });
  }, []);

  const toggleSection = useCallback(
    (section: ScheduledObservationSection) => {
      if (
        expandedSections.has(section) &&
        scheduledObservations[section].some((observation) => observation.id === reschedulingId)
      ) {
        setReschedulingId(undefined);
      }
      setExpandedSections((current) => {
        const next = new Set(current);
        if (!next.delete(section)) {
          next.add(section);
        }
        return next;
      });
    },
    [expandedSections, reschedulingId, scheduledObservations]
  );

  const renderObservation = useCallback(
    (observation: ObservationPayload) => {
      const plantingSite = plantingSites.find(({ id }) => id === observation.plantingSiteId);
      return (
        <ScheduledObservationItem
          canReschedule={canReschedule && !!plantingSite}
          isRescheduling={reschedulingId === observation.id}
          observation={observation}
          onEndObservation={endObservation}
          onRescheduleEnd={endReschedule}
          onRescheduleStart={setReschedulingId}
          plantingSite={plantingSite}
          showSiteName={showSiteName}
        />
      );
    },
    [canReschedule, endObservation, endReschedule, plantingSites, reschedulingId, showSiteName]
  );

  const sections = (paddingX: number, limit?: number) =>
    observations.length > 0 && (
      <ScheduledObservationSections
        expandedSections={expandedSections}
        limit={limit}
        observations={scheduledObservations}
        onToggle={toggleSection}
        onViewAll={limit === undefined ? undefined : openPanel}
        paddingX={paddingX}
        renderObservation={renderObservation}
      />
    );

  const header = (onClose: () => void) => (
    <Box sx={{ alignItems: 'flex-start', display: 'flex', justifyContent: 'space-between' }}>
      <Box>
        <Typography
          sx={{
            fontSize: '18px',
            fontWeight: 600,
            lineHeight: '26px',
          }}
        >
          {strings.SCHEDULED_OBSERVATIONS}
        </Typography>
        <Typography
          color={theme.palette.TwClrTxtSecondary}
          sx={{
            fontSize: '14px',
            lineHeight: '20px',
          }}
        >
          {subtitle}
        </Typography>
      </Box>
      <IconButton aria-label={strings.CLOSE} onClick={onClose} size='small'>
        <Icon name='close' size='medium' />
      </IconButton>
    </Box>
  );

  return (
    <>
      <Popover
        anchorEl={getAnchor}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        disableEnforceFocus
        onClose={closeFlyout}
        open={flyoutOpen}
        slotProps={{
          paper: {
            sx: {
              border: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
              borderRadius: '8px',
              display: 'flex',
              flexDirection: 'column',
              marginTop: theme.spacing(1),
              maxWidth: `calc(100vw - ${theme.spacing(4)})`,
              overflow: 'hidden',
              width: '400px',
            },
          },
        }}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
      >
        <Box
          sx={{
            flexShrink: 0,
            padding: theme.spacing(2),
          }}
        >
          {header(closeFlyout)}
        </Box>
        {sections(2, FLYOUT_LIMIT)}
      </Popover>

      <Drawer
        anchor='right'
        disableEnforceFocus
        onClose={closePanel}
        open={panelOpen}
        PaperProps={{ sx: { maxWidth: '100vw', overflow: 'hidden', width: { sm: '480px', xs: '100%' } } }}
        slotProps={{
          transition: { onEntered: scrollToPanelSection },
        }}
      >
        <Box
          sx={{
            flexShrink: 0,
            padding: theme.spacing(3, 3, 2),
          }}
        >
          {header(closePanel)}
        </Box>
        {sections(3)}
      </Drawer>
    </>
  );
};

type ScheduledObservationsButtonProps = {
  active: boolean;
  onClick: () => void;
  plantingSiteId: PlantingSiteId;
};

export const ScheduledObservationsButton = ({
  active,
  onClick,
  plantingSiteId,
}: ScheduledObservationsButtonProps): JSX.Element => {
  const { strings } = useLocalization();
  const theme = useTheme();
  const { upcoming, inProgress, overdue } = useScheduledObservations(plantingSiteId);

  return (
    <Tooltip title={strings.SCHEDULED_OBSERVATIONS}>
      <Badge
        badgeContent={upcoming.length + inProgress.length + overdue.length}
        overlap='circular'
        sx={{
          '& .MuiBadge-badge': {
            backgroundColor: theme.palette.TwClrBaseOrange700,
            color: theme.palette.TwClrTxtInverse,
            fontWeight: 600,
            pointerEvents: 'none',
            right: 0,
            top: '10px',
          },
        }}
      >
        <Button
          icon='calendar'
          id={BUTTON_ID}
          onClick={onClick}
          priority='secondary'
          size='medium'
          sx={{
            '&.button': { margin: 0 },
            ...(active ? { backgroundColor: theme.palette.TwClrBgBrandTertiary } : {}),
          }}
        />
      </Badge>
    </Tooltip>
  );
};

export default ScheduledObservationsMenu;
