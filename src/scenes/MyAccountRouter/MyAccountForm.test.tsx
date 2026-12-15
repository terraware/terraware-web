import React from 'react';
import { Route, Routes } from 'react-router';

import { screen, waitFor, within } from '@testing-library/react';

import MyAccountForm from 'src/scenes/MyAccountRouter/MyAccountForm';
import MyAccountPage from 'src/scenes/MyAccountRouter/MyAccountPage';
import strings from 'src/strings';
import {
  buildFunderUser,
  buildUser,
  captureRequests,
  mockError,
  mockGet,
  mockPut,
  renderWithProviders,
} from 'src/test-utils';

import MyAccountRouter from './index';

const EMAIL_SETTINGS_URL = '/api/v1/users/me/emailNotifications';
const ME_URL = '/api/v1/users/me';

type CategorySetting = {
  category: 'SeedBank' | 'Nursery' | 'PlantingAndObservations' | 'Accelerator';
  optedIn: boolean;
};

const ALL_CATEGORIES: CategorySetting[] = [
  { category: 'SeedBank', optedIn: true },
  { category: 'Nursery', optedIn: false },
  { category: 'PlantingAndObservations', optedIn: true },
  { category: 'Accelerator', optedIn: true },
];

const mockEmailSettings = (categories: CategorySetting[], emailNotificationsEnabled = true) =>
  mockGet(EMAIL_SETTINGS_URL, { categories, emailNotificationsEnabled });

// Saving the form also writes preferences and acknowledges the time zone; neither is under test here.
const mockProfileSaveSideEffects = () => {
  mockGet('/api/v1/users/me/preferences', { preferences: {} });
  mockPut('/api/v1/users/me/preferences');
};

const renderForm = (edit: boolean, profile = buildUser({ firstName: 'Ada' })) => {
  mockGet(ME_URL, { user: profile });
  mockGet('/api/v1/users/me/preferences', { preferences: {} });
  let returnedToView = false;
  const result = renderWithProviders(
    <MyAccountForm edit={edit} user={profile} reloadUser={() => undefined} backToView={() => (returnedToView = true)} />
  );
  return { ...result, returnedToView: () => returnedToView };
};

// Each switch is named by its setting's title.
const settingSwitch = (name: string) => screen.getByRole('switch', { name });
const findMasterSwitch = () => screen.findByRole('switch', { name: strings.EMAIL_NOTIFICATIONS });

describe('MyAccountForm email notification settings', () => {
  it('shows funders only the master email toggle and saves it without categories', async () => {
    mockGet('/api/v1/disclaimer', { status: 'ok' });
    mockEmailSettings([], false);
    mockProfileSaveSideEffects();
    mockPut(ME_URL);
    const emailRequests = captureRequests('put', EMAIL_SETTINGS_URL);
    const { user, returnedToView } = renderForm(true, buildFunderUser());

    const master = await findMasterSwitch();
    expect(screen.getAllByRole('switch')).toEqual([master]);
    await user.click(master);
    await user.click(screen.getByRole('button', { name: strings.SAVE }));

    await waitFor(() => expect(returnedToView()).toBe(true));
    expect(emailRequests).toHaveLength(1);
    expect(await emailRequests[0].json()).toEqual({ categories: [], emailNotificationsEnabled: true });
  });

  it('shows only the categories the server returns, in a fixed order, and saves only those categories', async () => {
    mockEmailSettings([
      { category: 'PlantingAndObservations', optedIn: true },
      { category: 'SeedBank', optedIn: true },
      { category: 'Nursery', optedIn: false },
    ]);
    mockProfileSaveSideEffects();
    mockPut(ME_URL);
    const emailRequests = captureRequests('put', EMAIL_SETTINGS_URL);

    const { user, returnedToView } = renderForm(true);

    const master = await findMasterSwitch();
    expect(screen.getAllByRole('switch')).toEqual([
      master,
      settingSwitch(strings.SEED_BANK),
      settingSwitch(strings.NURSERY),
      settingSwitch(strings.PLANTING_AND_OBSERVATIONS),
    ]);
    expect(screen.queryByRole('switch', { name: strings.ACCELERATOR })).not.toBeInTheDocument();

    await user.click(settingSwitch(strings.NURSERY));
    await user.click(screen.getByRole('button', { name: strings.SAVE }));

    await waitFor(() => expect(returnedToView()).toBe(true));
    expect(emailRequests).toHaveLength(1);
    expect(await emailRequests[0].json()).toEqual({
      categories: [
        { category: 'PlantingAndObservations', optedIn: true },
        { category: 'SeedBank', optedIn: true },
        { category: 'Nursery', optedIn: true },
      ],
      emailNotificationsEnabled: true,
    });
  });

  it('reflects the saved settings and disables every switch when not editing', async () => {
    mockEmailSettings(ALL_CATEGORIES);
    mockGet(ME_URL, { user: buildUser() });
    mockGet('/api/v1/users/me/preferences', { preferences: {} });

    renderWithProviders(<MyAccountPage edit={false} />);

    expect(screen.getAllByRole('tab')).toEqual([screen.getByRole('tab', { name: strings.GENERAL, selected: true })]);
    expect(
      within(screen.getByRole('tabpanel')).getByRole('button', { name: strings.EDIT_ACCOUNT })
    ).toBeInTheDocument();
    const master = await findMasterSwitch();
    expect(master).toBeChecked();
    expect(settingSwitch(strings.NURSERY)).not.toBeChecked();
    expect(settingSwitch(strings.SEED_BANK)).toBeChecked();
    for (const element of screen.getAllByRole('switch')) {
      expect(element).toBeDisabled();
    }
  });

  it('keeps edit actions in the General tab and returns to read-only when cancelled', async () => {
    mockEmailSettings(ALL_CATEGORIES);
    mockGet(ME_URL, { user: buildUser() });
    mockGet('/api/v1/users/me/preferences', { preferences: {} });
    const { user } = renderWithProviders(
      <Routes>
        <Route path='/myaccount/*' element={<MyAccountRouter />} />
      </Routes>,
      { route: '/myaccount/edit' }
    );

    expect(screen.getByRole('tab', { name: strings.GENERAL, selected: true })).toBeInTheDocument();
    const panel = within(screen.getByRole('tabpanel'));
    const cancel = panel.getByRole('button', { name: strings.CANCEL });
    const save = panel.getByRole('button', { name: strings.SAVE });
    expect(save).toBeDisabled();

    await user.click(await findMasterSwitch());
    expect(save).toBeEnabled();
    expect(panel.getByText(strings.UNSAVED_CHANGES)).toBeInTheDocument();

    await user.click(cancel);
    expect(await screen.findByRole('button', { name: strings.EDIT_ACCOUNT })).toBeInTheDocument();
    expect(settingSwitch(strings.EMAIL_NOTIFICATIONS)).toBeChecked();
    expect(settingSwitch(strings.EMAIL_NOTIFICATIONS)).toBeDisabled();
  });

  it('disables the category switches while email notifications are turned off', async () => {
    mockEmailSettings(ALL_CATEGORIES);

    const { user } = renderForm(true);

    const master = await findMasterSwitch();
    expect(settingSwitch(strings.SEED_BANK)).toBeEnabled();

    await user.click(master);

    expect(master).toBeEnabled();
    expect(master).not.toBeChecked();
    for (const name of [strings.SEED_BANK, strings.NURSERY, strings.PLANTING_AND_OBSERVATIONS, strings.ACCELERATOR]) {
      expect(settingSwitch(name)).toBeDisabled();
      expect(settingSwitch(name)).not.toBeChecked();
    }
  });

  it('opts into every available category when email notifications are enabled and saves those defaults', async () => {
    mockEmailSettings(
      ALL_CATEGORIES.map((setting) => ({ ...setting, optedIn: false })),
      false
    );
    mockProfileSaveSideEffects();
    mockPut(ME_URL);
    const emailRequests = captureRequests('put', EMAIL_SETTINGS_URL);
    const { user, returnedToView } = renderForm(true);

    await user.click(await findMasterSwitch());

    for (const name of [strings.SEED_BANK, strings.NURSERY, strings.PLANTING_AND_OBSERVATIONS, strings.ACCELERATOR]) {
      expect(settingSwitch(name)).toBeEnabled();
      expect(settingSwitch(name)).toBeChecked();
    }

    await user.click(settingSwitch(strings.NURSERY));
    await user.click(screen.getByRole('button', { name: strings.SAVE }));

    await waitFor(() => expect(returnedToView()).toBe(true));
    expect(emailRequests).toHaveLength(1);
    expect(await emailRequests[0].json()).toEqual({
      categories: ALL_CATEGORIES,
      emailNotificationsEnabled: true,
    });
  });

  it('sends the updated categories once when a category is toggled and saved', async () => {
    mockEmailSettings(ALL_CATEGORIES);
    mockProfileSaveSideEffects();
    mockPut(ME_URL);
    const emailRequests = captureRequests('put', EMAIL_SETTINGS_URL);

    const { user, returnedToView } = renderForm(true);

    await findMasterSwitch();
    await user.click(settingSwitch(strings.NURSERY));
    await user.click(screen.getByRole('button', { name: strings.SAVE }));

    await waitFor(() => expect(returnedToView()).toBe(true));
    expect(emailRequests).toHaveLength(1);
    expect(await emailRequests[0].json()).toEqual({
      categories: [
        { category: 'SeedBank', optedIn: true },
        { category: 'Nursery', optedIn: true },
        { category: 'PlantingAndObservations', optedIn: true },
        { category: 'Accelerator', optedIn: true },
      ],
      emailNotificationsEnabled: true,
    });
  });

  it('leaves email settings alone when only the profile changed', async () => {
    mockEmailSettings(ALL_CATEGORIES);
    mockProfileSaveSideEffects();
    const meRequests = captureRequests('put', ME_URL);
    // Registered so a stray write is recorded rather than failing as an unhandled request, which
    // lets the assertion below distinguish "never sent" from "sent and rejected".
    const emailRequests = captureRequests('put', EMAIL_SETTINGS_URL);

    const { user, returnedToView } = renderForm(true);

    await findMasterSwitch();
    const firstName = screen.getByDisplayValue('Ada');
    await user.clear(firstName);
    await user.type(firstName, 'Grace');
    await user.click(screen.getByRole('button', { name: strings.SAVE }));

    await waitFor(() => expect(returnedToView()).toBe(true));
    expect(meRequests).toHaveLength(1);
    const meBody = await meRequests[0].json();
    expect(meBody).toMatchObject({ firstName: 'Grace' });
    expect(meBody).not.toHaveProperty('emailNotificationsEnabled');
    expect(emailRequests).toHaveLength(0);
  });

  it('restores the saved settings when editing is cancelled', async () => {
    mockEmailSettings(ALL_CATEGORIES);
    const emailRequests = captureRequests('put', EMAIL_SETTINGS_URL);

    const { user, returnedToView } = renderForm(true);

    await user.click(await findMasterSwitch());
    expect(screen.getByRole('button', { name: strings.SAVE })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: strings.CANCEL }));

    expect(returnedToView()).toBe(true);
    expect(settingSwitch(strings.EMAIL_NOTIFICATIONS)).toBeChecked();
    expect(screen.getByRole('button', { name: strings.SAVE })).toBeDisabled();
    expect(emailRequests).toHaveLength(0);
  });
});

describe('MyAccountForm save errors', () => {
  it('reports a profile save failure and does not send changed email settings', async () => {
    mockEmailSettings(ALL_CATEGORIES);
    mockProfileSaveSideEffects();
    mockError('put', ME_URL);
    const emailRequests = captureRequests('put', EMAIL_SETTINGS_URL);
    const { user, store } = renderForm(true);

    await user.click(await findMasterSwitch());
    await user.click(screen.getByRole('button', { name: strings.SAVE }));

    await waitFor(() =>
      expect(store.getState().snackbar.snackbars.toast).toMatchObject({
        priority: 'critical',
        msg: strings.GENERIC_ERROR,
      })
    );
    expect(emailRequests).toHaveLength(0);
  });

  it('reports failure when notification settings cannot be saved', async () => {
    mockEmailSettings(ALL_CATEGORIES);
    mockProfileSaveSideEffects();
    mockPut(ME_URL);
    mockError('put', EMAIL_SETTINGS_URL);
    const { user, store } = renderForm(true);

    await user.click(await findMasterSwitch());
    await user.click(screen.getByRole('button', { name: strings.SAVE }));

    await waitFor(() =>
      expect(store.getState().snackbar.snackbars.toast).toMatchObject({
        priority: 'critical',
        msg: strings.GENERIC_ERROR,
      })
    );
  });
});
