import { type ReactNode, useState } from 'react';

import { rstest } from '@rstest/core';
import { act, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import AppBootstrap from 'src/AppBootstrap';
import LocaleSelector from 'src/components/LocaleSelector';
import { api as acceleratorReportsApi } from 'src/queries/generated/acceleratorReports';
import { api as usersApi } from 'src/queries/generated/users';
import { supportedLocales } from 'src/strings/locales';
import { buildUser, mockGet, mockPost, mockPut, renderWithProviders, server } from 'src/test-utils';

import LocalizationProvider from './LocalizationProvider';
import UserProvider from './UserProvider';
import { useTimeZones } from './hooks';

const TimeZoneName = () => <p>{useTimeZones().find(({ id }) => id === 'America/Los_Angeles')?.longName}</p>;

const FreshLocalization = ({ children }: { children?: ReactNode }) => {
  const [selectedLocale, setSelectedLocale] = useState<string | null>(null);
  const [activeLocale, setActiveLocale] = useState<string | null>(null);

  return (
    <LocalizationProvider
      selectedLocale={selectedLocale}
      setSelectedLocale={setSelectedLocale}
      activeLocale={activeLocale}
      setActiveLocale={setActiveLocale}
    >
      <TimeZoneName />
      {children}
    </LocalizationProvider>
  );
};

it('loads time zone names in the saved language on a fresh page load', async () => {
  const frenchName = 'heure du Pacifique';
  const requestedLocales: (string | null)[] = [];
  mockPost('/api/v1/search', { results: [] });
  server.use(
    http.get('/api/v1/i18n/timeZones', ({ request }) => {
      const locale = new URL(request.url).searchParams.get('locale') ?? request.headers.get('Accept-Language');
      requestedLocales.push(locale);
      return HttpResponse.json({
        status: 'ok',
        timeZones: [{ id: 'America/Los_Angeles', longName: locale === 'fr' ? frenchName : 'Pacific Time' }],
      });
    })
  );

  renderWithProviders(<FreshLocalization />, { currentUser: { user: buildUser({ locale: 'fr' }) } });

  expect(await screen.findByText(frenchName)).toBeVisible();
  expect(requestedLocales).toEqual(['fr']);
  await waitFor(() => expect(document.documentElement.lang).toBe('fr'));
});

it('saves the language and acknowledges the time zone before switching languages', async () => {
  mockPost('/api/v1/search', { results: [] });
  mockGet('/api/v1/i18n/timeZones', { timeZones: [] });
  mockGet('/api/v1/users/me/preferences', { preferences: {} });
  const profile = buildUser();
  const releaseSave = Promise.withResolvers<void>();
  const releaseAcknowledgement = Promise.withResolvers<void>();
  const profileRequests: Request[] = [];
  const acknowledgementRequests: Request[] = [];
  server.use(
    http.get('/api/v1/users/me', () => HttpResponse.json({ status: 'ok', user: profile })),
    http.put('/api/v1/users/me', async ({ request }) => {
      profileRequests.push(request);
      await releaseSave.promise;
      profile.locale = 'fr';
      return HttpResponse.json({ status: 'ok' });
    }),
    http.put('/api/v1/users/me/preferences', async ({ request }) => {
      acknowledgementRequests.push(request);
      await releaseAcknowledgement.promise;
      return HttpResponse.json({ status: 'ok' });
    })
  );
  const { store, user } = renderWithProviders(
    <UserProvider>
      <FreshLocalization>
        <LocaleSelector transparent />
      </FreshLocalization>
    </UserProvider>
  );

  try {
    await waitFor(() => expect(document.documentElement.lang).toBe('en'));
    const selector = screen.getByRole('button', { name: 'English' });
    rstest.spyOn(selector, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 10, 100, 20));
    await user.click(selector);
    await user.click(screen.getByRole('menuitem', { name: 'Français' }));

    await waitFor(() => expect(profileRequests).toHaveLength(1));
    expect(await profileRequests[0].json()).toMatchObject({ locale: 'fr' });
    expect(document.documentElement.lang).toBe('en');
    releaseSave.resolve();

    await waitFor(() => expect(acknowledgementRequests).toHaveLength(1));
    expect(await acknowledgementRequests[0].json()).toMatchObject({
      preferences: { timeZoneAcknowledgedOnMs: expect.any(Number) },
    });
    await waitFor(() => expect(usersApi.endpoints.getMyself.select()(store.getState()).data?.user.locale).toBe('fr'));
    expect(document.documentElement.lang).toBe('en');
    releaseAcknowledgement.resolve();

    await waitFor(() => expect(document.documentElement.lang).toBe('fr'));
    expect(profileRequests[0].signal.aborted).toBe(false);
    expect(acknowledgementRequests[0].signal.aborted).toBe(false);
  } finally {
    releaseSave.resolve();
    releaseAcknowledgement.resolve();
  }
});

it('lets a pending report save finish before refreshing cached data for the new language', async () => {
  mockGet('/api/v1/i18n/timeZones', { timeZones: [] });
  mockGet('/api/v1/organizations', { organizations: [] });
  mockGet('/api/v1/users/me', { user: buildUser({ timeZone: undefined }) });
  mockGet('/api/v1/users/me/preferences', { preferences: {} });
  mockPut('/api/v1/users/me');
  const countryQueryLocales: (string | null)[] = [];
  const releaseReportSave = Promise.withResolvers<void>();
  const reportRequest = Promise.withResolvers<Request>();
  server.use(
    http.post('/api/v1/search', ({ request }) => {
      countryQueryLocales.push(request.headers.get('Accept-Language'));
      return HttpResponse.json({ results: [] });
    }),
    http.post('/api/v1/accelerator/reports/1', async ({ request }) => {
      reportRequest.resolve(request);
      await releaseReportSave.promise;
      return HttpResponse.json({ status: 'ok' });
    })
  );
  const french = supportedLocales.find(({ id }) => id === 'fr')!;
  const frenchModule = await french.loadModule();
  const releaseFrenchStrings = Promise.withResolvers<typeof frenchModule>();
  const loadFrenchStrings = rstest.spyOn(french, 'loadModule').mockReturnValue(releaseFrenchStrings.promise);
  const { store, user } = renderWithProviders(
    <AppBootstrap>
      <LocaleSelector transparent />
      <label>
        Report draft
        <input />
      </label>
    </AppBootstrap>
  );

  try {
    await waitFor(() => expect(document.documentElement.lang).toBe('en'));
    await waitFor(() => expect(countryQueryLocales).toHaveLength(1));
    expect(await screen.findByRole('textbox', { name: 'Report draft' })).toBeVisible();
    const save = store.dispatch(
      acceleratorReportsApi.endpoints.updateOneAcceleratorReportValues.initiate({
        reportId: 1,
        updateAcceleratorReportValuesRequestPayload: { achievements: [], challenges: [] },
      })
    );
    const request = await reportRequest.promise;
    const selector = screen.getByRole('button', { name: 'English' });
    rstest.spyOn(selector, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 10, 100, 20));
    await user.click(selector);
    await user.click(screen.getByRole('menuitem', { name: 'Français' }));

    await waitFor(() => expect(loadFrenchStrings).toHaveBeenCalled());
    await act(() => {
      releaseFrenchStrings.resolve(frenchModule);
      return releaseFrenchStrings.promise.then(() => undefined);
    });
    expect(screen.getByRole('progressbar')).toBeVisible();
    expect(screen.queryByRole('textbox', { name: 'Report draft' })).not.toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
    expect(countryQueryLocales).toHaveLength(1);
    expect(request.signal.aborted).toBe(false);
    releaseReportSave.resolve();

    await expect(save.unwrap()).resolves.toEqual({ status: 'ok' });
    await waitFor(() => expect(countryQueryLocales).toContain('fr'));
    expect(await screen.findByRole('textbox', { name: 'Report draft' })).toBeVisible();
    expect(document.documentElement.lang).toBe('fr');
  } finally {
    loadFrenchStrings.mockRestore();
    releaseFrenchStrings.resolve(frenchModule);
    releaseReportSave.resolve();
  }
});
