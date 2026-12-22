import React, { createRef, useCallback, useState } from 'react';

import { rs } from '@rstest/core';
import { screen, waitFor, within } from '@testing-library/react';
import { UserEvent } from '@testing-library/user-event';
import { DateTime } from 'luxon';

import { dateFieldText, pasteDate } from 'src/components/common/dateFieldTestUtils';
import { ALL_PLANTING_SITES } from 'src/hooks/useStickyPlantingSiteId';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import AbandonObservationModalProvider from 'src/scenes/ObservationsRouterV2/Abandon';
import ScheduledObservationsMenu, {
  ScheduledObservationsButton,
  type ScheduledObservationsMenuHandle,
} from 'src/scenes/ObservationsRouterV2/ListView/ScheduledObservations';
import strings from 'src/strings';
import { buildObservation, buildUser, captureRequests, mockError, mockGet, renderWithProviders } from 'src/test-utils';
import { PlantingSite } from 'src/types/Tracking';

const { trackEvent } = rs.hoisted(() => ({ trackEvent: rs.fn() }));
rs.mock('src/hooks/useTrackEvent', () => ({ useTrackEvent: () => trackEvent }));

const isoDaysFromNow = (days: number) => DateTime.now().plus({ days }).toISODate()!;

const FIRST = buildObservation({
  endDate: isoDaysFromNow(40),
  id: 5,
  plantingSiteName: 'Mahogany Ridge',
  startDate: isoDaysFromNow(10),
});
const SECOND = buildObservation({
  endDate: isoDaysFromNow(60),
  id: 6,
  plantingSiteId: 2,
  plantingSiteName: 'Ceiba Grove',
  startDate: isoDaysFromNow(30),
});

const IN_PROGRESS = buildObservation({
  endDate: isoDaysFromNow(3),
  id: 7,
  plantingSiteName: 'Hilo Watershed',
  startDate: isoDaysFromNow(-10),
  state: 'InProgress',
});
const OVERDUE_DAYS = buildObservation({
  endDate: isoDaysFromNow(-48),
  id: 8,
  plantingSiteName: 'Kau Forest Reserve',
  startDate: isoDaysFromNow(-70),
  state: 'Overdue',
});
const OVERDUE_MONTHS = buildObservation({
  endDate: DateTime.now().minus({ months: 3 }).toISODate()!,
  id: 9,
  plantingSiteName: 'Mauna Kea South',
  startDate: DateTime.now().minus({ months: 4 }).toISODate()!,
  state: 'Overdue',
});
const PARTLY_OBSERVED = buildObservation({
  endDate: isoDaysFromNow(5),
  id: 12,
  numIncompletePlots: 2,
  numPlots: 3,
  plantingSiteName: 'Partly Observed Site',
  startDate: isoDaysFromNow(-5),
  state: 'InProgress',
});
const MORE_OVERDUE = [10, 11].map((id) =>
  buildObservation({
    endDate: isoDaysFromNow(-id),
    id,
    plantingSiteName: `Overdue Site ${id}`,
    startDate: isoDaysFromNow(-id - 20),
    state: 'Overdue',
  })
);

const rescheduleUrl = (id: number) => `/api/v1/tracking/observations/${id}`;
const PLANTING_SITES = [{ id: 1 }, { id: 2 }];

type MenuWithButtonProps = {
  canReschedule: boolean;
  menuRef: React.RefObject<ScheduledObservationsMenuHandle | null>;
  plantingSites: Pick<PlantingSite, 'id' | 'timeZone'>[];
};

const MenuWithButton = ({ canReschedule, menuRef, plantingSites }: MenuWithButtonProps) => {
  const [flyoutOpen, setFlyoutOpen] = useState(false);
  const open = useCallback(() => menuRef.current?.open(), [menuRef]);

  return (
    <>
      <ScheduledObservationsButton active={flyoutOpen} onClick={open} plantingSiteId={ALL_PLANTING_SITES} />
      <ScheduledObservationsMenu
        canReschedule={canReschedule}
        onFlyoutOpenChange={setFlyoutOpen}
        plantingSiteId={ALL_PLANTING_SITES}
        plantingSites={plantingSites}
        ref={menuRef}
      />
    </>
  );
};

const renderMenu = (
  canReschedule = true,
  observations = [SECOND, FIRST],
  plantingSites: MenuWithButtonProps['plantingSites'] = PLANTING_SITES
) => {
  mockGet('/api/v1/users/me/preferences', { preferences: {} });
  mockGet('/api/v1/users/me', { user: buildUser() });
  mockGet('/api/v1/tracking/observations', { observations });

  return renderWithProviders(
    <AbandonObservationModalProvider>
      <MenuWithButton
        canReschedule={canReschedule}
        menuRef={createRef<ScheduledObservationsMenuHandle>()}
        plantingSites={plantingSites}
      />
    </AbandonObservationModalProvider>
  );
};

const openFlyout = async (user: UserEvent) => {
  await user.click(document.querySelector('#scheduled-observations')!);
  await screen.findByText('Mahogany Ridge');
};

const startRescheduling = async (user: UserEvent, index = 0) => {
  await user.click(screen.getAllByText(strings.RESCHEDULE)[index]);
};

const enterDate = async (user: UserEvent, label: string, date: string) => {
  await pasteDate(user, screen.getByRole('group', { name: label }), date);
};

const section = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) });

const save = (user: UserEvent) => user.click(screen.getByRole('button', { name: strings.SAVE }));

beforeEach(() => {
  trackEvent.mockClear();
});

describe('ScheduledObservationsMenu rescheduling', () => {
  it('offers rescheduling only to users who can reschedule', async () => {
    const { user } = renderMenu(false);

    await openFlyout(user);

    expect(screen.queryByText(strings.RESCHEDULE)).not.toBeInTheDocument();
  });

  it("starts from the observation's current dates", async () => {
    const { user } = renderMenu();

    await openFlyout(user);
    await startRescheduling(user);

    expect(dateFieldText(screen.getByRole('group', { name: strings.START_DATE }))).toBe(FIRST.startDate);
    expect(dateFieldText(screen.getByRole('group', { name: strings.END_DATE }))).toBe(FIRST.endDate);
  });

  it('only lets users pick an end date from the next day through two calendar months after the start', async () => {
    const start = DateTime.now().plus({ months: 1 }).set({ day: 15 });
    const { user } = renderMenu(true, [
      { ...FIRST, startDate: start.toISODate()!, endDate: start.set({ day: 16 }).toISODate()! },
    ]);

    await openFlyout(user);
    await startRescheduling(user);
    await user.click(screen.getAllByRole('button', { name: /^Choose date/ })[1]);

    expect(await screen.findByRole('gridcell', { name: '15' })).toBeDisabled();
    expect(screen.getByRole('gridcell', { name: '16' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Next month' }));
    await user.click(screen.getByRole('button', { name: 'Next month' }));

    await waitFor(() => expect(screen.getByRole('gridcell', { name: '16' })).toBeDisabled());
    expect(screen.getByRole('gridcell', { name: '15' })).toBeEnabled();
  });

  it('moves the observation to the new dates and closes the form', async () => {
    const requests = captureRequests('put', rescheduleUrl(FIRST.id));
    const { store, user } = renderMenu();

    await openFlyout(user);
    await startRescheduling(user);
    await enterDate(user, strings.END_DATE, isoDaysFromNow(45));
    await save(user);

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(await requests[0].json()).toEqual({ endDate: isoDaysFromNow(45), startDate: FIRST.startDate });
    await waitFor(() => expect(screen.queryByRole('group', { name: strings.START_DATE })).not.toBeInTheDocument());
    expect(store.getState().snackbar.snackbars.toast).toMatchObject({
      msg: strings.OBSERVATION_RESCHEDULED,
      priority: 'success',
    });
  });

  it.each([
    {
      label: 'more than two months long',
      startDays: 10,
      endDays: 80,
      message: () => strings.OBSERVATIONS_CAN_LAST_UP_TO_2_MONTHS,
    },
    {
      label: 'ending before it starts',
      startDays: 10,
      endDays: 5,
      message: () => strings.END_DATE_MUST_BE_AFTER_START_DATE,
    },
    {
      label: 'starting more than a year out',
      startDays: 370,
      endDays: 380,
      message: () => strings.START_DATE_MUST_BE_WITHIN_1_YEAR_OF_TODAY,
    },
    {
      label: 'starting in the past',
      startDays: -1,
      endDays: 10,
      message: () => strings.START_DATE_CANT_BE_IN_THE_PAST,
    },
  ])('explains why it refuses an observation $label', async ({ startDays, endDays, message }) => {
    const requests = captureRequests('put', rescheduleUrl(FIRST.id));
    const { user } = renderMenu();

    await openFlyout(user);
    await startRescheduling(user);
    await enterDate(user, strings.START_DATE, isoDaysFromNow(startDays));
    await enterDate(user, strings.END_DATE, isoDaysFromNow(endDays));
    await save(user);

    expect(await screen.findByText(message())).toBeInTheDocument();
    expect(requests).toHaveLength(0);
  });

  it('refuses to reschedule to browser today when the planting site is already on the next day', async () => {
    const now = rs.spyOn(Date, 'now').mockReturnValue(Date.parse('2027-01-10T02:00:00Z'));
    try {
      const requests = captureRequests('put', rescheduleUrl(FIRST.id));
      const { user } = renderMenu(
        true,
        [{ ...FIRST, startDate: '2027-01-15', endDate: '2027-02-01' }],
        [{ id: FIRST.plantingSiteId, timeZone: 'Asia/Tokyo' }]
      );

      await openFlyout(user);
      await startRescheduling(user);
      expect(screen.getByText('Time zone: Asia/Tokyo')).toBeInTheDocument();
      await enterDate(user, strings.START_DATE, '2027-01-09');
      await save(user);

      expect(await screen.findByText(strings.START_DATE_CANT_BE_IN_THE_PAST)).toBeInTheDocument();
      expect(requests).toHaveLength(0);
    } finally {
      now.mockRestore();
    }
  });

  it('keeps the form open and reports the failure when rescheduling fails', async () => {
    mockError('put', rescheduleUrl(FIRST.id));
    const { store, user } = renderMenu();

    await openFlyout(user);
    await startRescheduling(user);
    await enterDate(user, strings.END_DATE, isoDaysFromNow(45));
    await save(user);

    await waitFor(() => expect(store.getState().snackbar.snackbars.toast).toMatchObject({ priority: 'critical' }));
    expect(dateFieldText(screen.getByRole('group', { name: strings.END_DATE }))).toBe(isoDaysFromNow(45));
    expect(screen.getByRole('button', { name: strings.SAVE })).toBeEnabled();
  });

  it('closes the form without rescheduling when cancelled', async () => {
    const requests = captureRequests('put', rescheduleUrl(FIRST.id));
    const { user } = renderMenu();

    await openFlyout(user);
    await startRescheduling(user);
    await user.click(screen.getByRole('button', { name: strings.CANCEL }));

    expect(screen.queryByRole('group', { name: strings.START_DATE })).not.toBeInTheDocument();
    expect(screen.getAllByText(strings.RESCHEDULE)).toHaveLength(2);
    expect(requests).toHaveLength(0);
  });

  it('reschedules one observation at a time, the one the user picked', async () => {
    const requests = captureRequests('put', rescheduleUrl(SECOND.id));
    const { user } = renderMenu();

    await openFlyout(user);
    await startRescheduling(user, 0);
    await startRescheduling(user, 0);

    // The first observation's form closed when the second's opened.
    expect(screen.getAllByRole('group', { name: strings.START_DATE })).toHaveLength(1);
    expect(dateFieldText(screen.getByRole('group', { name: strings.START_DATE }))).toBe(SECOND.startDate);

    await save(user);

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(await requests[0].json()).toEqual({ endDate: SECOND.endDate, startDate: SECOND.startDate });
  });

  it('forgets an unsaved reschedule when the menu closes', async () => {
    const { user } = renderMenu();

    await openFlyout(user);
    await startRescheduling(user);
    const header = screen.getByText(strings.SCHEDULED_OBSERVATIONS, { selector: 'p' }).parentElement!.parentElement!;
    await user.click(within(header).getByRole('button', { name: strings.CLOSE }));
    await waitFor(() => expect(screen.queryByText('Mahogany Ridge')).not.toBeInTheDocument());

    await openFlyout(user);

    expect(screen.queryByRole('group', { name: strings.START_DATE })).not.toBeInTheDocument();
  });
});

describe('ScheduledObservationsMenu sections', () => {
  const ALL = [SECOND, FIRST, IN_PROGRESS, OVERDUE_DAYS, OVERDUE_MONTHS, ...MORE_OVERDUE];

  it('opens with only the upcoming observations showing', async () => {
    const { user } = renderMenu(true, ALL);

    await openFlyout(user);

    expect(screen.getByText('Ceiba Grove')).toBeInTheDocument();
    expect(screen.queryByText(IN_PROGRESS.plantingSiteName)).not.toBeInTheDocument();
    expect(screen.queryByText(OVERDUE_DAYS.plantingSiteName)).not.toBeInTheDocument();
    expect(section(strings.UPCOMING)).toHaveAttribute('aria-expanded', 'true');
    expect(section(strings.IN_PROGRESS)).toHaveAttribute('aria-expanded', 'false');
    expect(section(strings.OVERDUE)).toHaveAttribute('aria-expanded', 'false');
  });

  it('lets several sections be open at once', async () => {
    const { user } = renderMenu(true, ALL);

    await openFlyout(user);
    await user.click(section(strings.IN_PROGRESS));
    await user.click(section(strings.OVERDUE));

    expect(screen.getByText('Mahogany Ridge')).toBeInTheDocument();
    expect(screen.getByText(IN_PROGRESS.plantingSiteName)).toBeInTheDocument();
    expect(screen.getByText(OVERDUE_DAYS.plantingSiteName)).toBeInTheDocument();

    await user.click(section(strings.UPCOMING));

    expect(screen.queryByText('Mahogany Ridge')).not.toBeInTheDocument();
    expect(screen.getByText(IN_PROGRESS.plantingSiteName)).toBeInTheDocument();
  });

  it('reopens with only the upcoming observations showing', async () => {
    const { user } = renderMenu(true, ALL);

    await openFlyout(user);
    await user.click(section(strings.OVERDUE));
    await user.keyboard('{Escape}');
    await openFlyout(user);

    expect(section(strings.UPCOMING)).toHaveAttribute('aria-expanded', 'true');
    expect(section(strings.OVERDUE)).toHaveAttribute('aria-expanded', 'false');
  });

  it('tells how soon in-progress observations end', async () => {
    const { user } = renderMenu(true, ALL);

    await openFlyout(user);
    await user.click(section(strings.IN_PROGRESS));

    expect(screen.getByText(strings.formatString(strings.ENDS_IN_X, '3 days') as string)).toBeInTheDocument();
  });

  it("counts days from today in the user's profile time zone", async () => {
    const timeZone = 'Pacific/Kiritimati';
    const endingSoon = buildObservation({
      endDate: DateTime.now().setZone(timeZone).plus({ days: 3 }).toISODate()!,
      id: 13,
      plantingSiteName: 'Line Islands Site',
      startDate: isoDaysFromNow(-10),
      state: 'InProgress',
    });
    const profile = buildUser({ timeZone });
    mockGet('/api/v1/users/me/preferences', { preferences: {} });
    mockGet('/api/v1/users/me', { user: profile });
    mockGet('/api/v1/tracking/observations', { observations: [FIRST, endingSoon] });
    const { user } = renderWithProviders(
      <MenuWithButton
        canReschedule
        menuRef={createRef<ScheduledObservationsMenuHandle>()}
        plantingSites={PLANTING_SITES}
      />,
      {
        currentUser: { user: profile },
        localization: { supportedTimeZones: [{ id: timeZone, longName: 'Line Islands Time' }] },
      }
    );

    await openFlyout(user);
    await user.click(section(strings.IN_PROGRESS));

    expect(screen.getByText(strings.formatString(strings.ENDS_IN_X, '3 days') as string)).toBeInTheDocument();
  });

  it('tells how long observations have been overdue in days, then months', async () => {
    const { user } = renderMenu(true, ALL);

    await openFlyout(user);
    await user.click(section(strings.OVERDUE));

    expect(screen.getByText(strings.formatString(strings.X_OVERDUE, '3 months') as string)).toBeInTheDocument();
    expect(screen.getByText(strings.formatString(strings.X_OVERDUE, '48 days') as string)).toBeInTheDocument();
  });

  it('lists every observation in a section when the user asks to view them all', async () => {
    mockGet(rescheduleUrl(OVERDUE_MONTHS.id), { observation: OVERDUE_MONTHS });
    const { user } = renderMenu(true, ALL);

    await openFlyout(user);
    await user.click(section(strings.UPCOMING));
    await user.click(section(strings.OVERDUE));
    expect(screen.queryByText('Overdue Site 10')).not.toBeInTheDocument();

    await user.click(screen.getByText(strings.formatString(strings.VIEW_ALL_X_OVERDUE, 4) as string));

    expect(await screen.findByText('Overdue Site 10')).toBeInTheDocument();
    expect(screen.getByText('Overdue Site 11')).toBeInTheDocument();
    expect(screen.getByText(OVERDUE_DAYS.plantingSiteName)).toBeInTheDocument();
    const reschedule = screen.getAllByRole('button', { name: strings.RESCHEDULE })[0];
    expect(reschedule).toBeEnabled();
    await user.click(reschedule);
    expect(dateFieldText(screen.getByRole('group', { name: strings.START_DATE }))).toBe(OVERDUE_MONTHS.startDate);
    await user.click(screen.getByRole('button', { name: strings.CANCEL }));

    await user.click(screen.getAllByRole('button', { name: strings.END_OBSERVATION })[0]);
    const dialog = await screen.findByRole('dialog', { name: strings.END_OBSERVATION });
    expect(within(dialog).getByRole('button', { name: strings.END_OBSERVATION })).toBeInTheDocument();
  });

  it.each([
    {
      observation: FIRST,
      label: 'deleting an upcoming observation',
      title: () => strings.DELETE_OBSERVATION,
      details: () => /hasn't started yet/,
      success: /has been deleted/,
      sectionName: () => strings.UPCOMING,
    },
    {
      observation: IN_PROGRESS,
      label: 'ending an observation with no completed plots',
      title: () => strings.END_OBSERVATION,
      details: () => strings.END_OBSERVATION_NO_COMPLETED_PLOTS,
      success: /has been deleted/,
      sectionName: () => strings.IN_PROGRESS,
    },
    {
      observation: PARTLY_OBSERVED,
      label: 'ending an observation with completed plots',
      title: () => strings.END_OBSERVATION,
      details: () => '1 of 3 plots have been completed.',
      success: /has been ended/,
      sectionName: () => strings.IN_PROGRESS,
    },
  ])(
    'asks a user who cannot reschedule to confirm $label',
    async ({ observation, title, details, success, sectionName }) => {
      const abandonUrl = `${rescheduleUrl(observation.id)}/abandon`;
      const requests = captureRequests('post', abandonUrl);
      mockGet(rescheduleUrl(observation.id), { observation });
      const { store, user } = renderMenu(false, observation === FIRST ? [FIRST] : [FIRST, observation]);

      await openFlyout(user);
      if (sectionName() !== strings.UPCOMING) {
        await user.click(section(sectionName()));
      }
      await user.click(screen.getByRole('button', { name: title() }));
      const dialog = await screen.findByRole('dialog', { name: title() });
      expect(dialog).toHaveTextContent(observation.plantingSiteName);
      expect(dialog).toHaveTextContent(strings.PLANT_MONITORING);
      expect(dialog).toHaveTextContent(/\d\s*[–-]\s*\w*\s*\d/);
      expect(dialog).toHaveTextContent(details());
      if (observation.state !== 'Upcoming') {
        expect(within(dialog).getByText(details(), { exact: false })).not.toHaveTextContent(
          observation.plantingSiteName
        );
      }
      expect(requests).toHaveLength(0);

      await user.click(within(dialog).getByRole('button', { name: title() }));
      await waitFor(() => expect(requests).toHaveLength(1));
      await waitFor(() =>
        expect(store.getState().snackbar.snackbars.toast).toMatchObject({
          msg: expect.stringMatching(success),
          priority: 'success',
        })
      );
      expect(store.getState().snackbar.snackbars.toast?.msg).toContain(observation.plantingSiteName);
    }
  );

  it('cancels rescheduling when the section holding the observation is collapsed', async () => {
    const { user } = renderMenu(true, ALL);

    await openFlyout(user);
    await startRescheduling(user);
    await user.click(section(strings.UPCOMING));
    await user.click(section(strings.UPCOMING));

    expect(screen.queryByRole('group', { name: strings.START_DATE })).not.toBeInTheDocument();
  });

  it('keeps rescheduling when another section is toggled', async () => {
    const { user } = renderMenu(true, ALL);

    await openFlyout(user);
    await startRescheduling(user);
    await user.click(section(strings.OVERDUE));

    expect(dateFieldText(screen.getByRole('group', { name: strings.START_DATE }))).toBe(FIRST.startDate);
  });

  it('allows rescheduling in-progress observations until a plot has been completed', async () => {
    const { user } = renderMenu(true, [FIRST, IN_PROGRESS, PARTLY_OBSERVED]);

    await openFlyout(user);
    await user.click(section(strings.UPCOMING));
    await user.click(section(strings.IN_PROGRESS));

    expect(screen.getByText(PARTLY_OBSERVED.plantingSiteName)).toBeInTheDocument();
    const [reschedule, disabledReschedule] = screen.getAllByRole('button', { name: strings.RESCHEDULE });
    expect(disabledReschedule).toBeDisabled();

    await user.hover(disabledReschedule.parentElement!);
    expect(
      await screen.findByRole('tooltip', { name: strings.CANT_RESCHEDULE_WITH_COLLECTED_PLOT_DATA })
    ).toBeVisible();
    await user.unhover(disabledReschedule.parentElement!);
    await waitFor(() =>
      expect(
        screen.queryByRole('tooltip', { name: strings.CANT_RESCHEDULE_WITH_COLLECTED_PLOT_DATA })
      ).not.toBeInTheDocument()
    );

    await user.tab();
    await user.tab();
    await user.tab();
    expect(screen.getByRole('button', { name: strings.MORE_INFO })).toHaveFocus();
    expect(
      await screen.findByRole('tooltip', { name: strings.CANT_RESCHEDULE_WITH_COLLECTED_PLOT_DATA })
    ).toBeVisible();

    await user.click(reschedule);
    expect(dateFieldText(screen.getByRole('group', { name: strings.START_DATE }))).toBe(IN_PROGRESS.startDate);
  });
});

describe('ScheduledObservationsMenu analytics', () => {
  const rescheduledEvents = () =>
    trackEvent.mock.calls
      .filter(([name]) => name === MIXPANEL_EVENTS.OBSERVATION_RESCHEDULED)
      .map(([, properties]) => properties);

  it('reports moving an observation earlier as a negative change in its start date', async () => {
    captureRequests('put', rescheduleUrl(FIRST.id));
    const { user } = renderMenu();

    await openFlyout(user);
    await startRescheduling(user);
    await enterDate(user, strings.START_DATE, isoDaysFromNow(3));
    await enterDate(user, strings.END_DATE, isoDaysFromNow(20));
    await save(user);

    await waitFor(() =>
      expect(rescheduledEvents()).toEqual([
        {
          duration_days: 17,
          monitoring_type: 'Plant Monitoring',
          observation_id: FIRST.id,
          planting_site_id: FIRST.plantingSiteId,
          start_date_change_days: -7,
        },
      ])
    );
  });

  it("reports the rescheduled observation's monitoring type", async () => {
    const biomass = buildObservation({ ...FIRST, id: 14, type: 'Biomass Measurements' });
    captureRequests('put', rescheduleUrl(biomass.id));
    const { user } = renderMenu(true, [biomass]);

    await openFlyout(user);
    await startRescheduling(user);
    await enterDate(user, strings.END_DATE, isoDaysFromNow(45));
    await save(user);

    await waitFor(() =>
      expect(rescheduledEvents()).toEqual([
        {
          duration_days: 35,
          monitoring_type: 'Biomass Monitoring',
          observation_id: biomass.id,
          planting_site_id: biomass.plantingSiteId,
          start_date_change_days: 0,
        },
      ])
    );
  });

  it('reports nothing when the server rejects the reschedule', async () => {
    mockError('put', rescheduleUrl(FIRST.id));
    const { store, user } = renderMenu();

    await openFlyout(user);
    await startRescheduling(user);
    await enterDate(user, strings.END_DATE, isoDaysFromNow(45));
    await save(user);

    await waitFor(() => expect(store.getState().snackbar.snackbars.toast).toMatchObject({ priority: 'critical' }));
    expect(rescheduledEvents()).toEqual([]);
  });
});
