import { type ReactNode, useState } from 'react';

import { rstest } from '@rstest/core';
import { screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import LocaleSelector from 'src/components/LocaleSelector';
import { buildUser, mockGet, mockPost, renderWithProviders, server } from 'src/test-utils';

import LocalizationProvider from './LocalizationProvider';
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

it('switches languages without aborting the in-progress profile save', async () => {
  mockPost('/api/v1/search', { results: [] });
  mockGet('/api/v1/i18n/timeZones', { timeZones: [] });
  const releaseSave = Promise.withResolvers<void>();
  const requests: Request[] = [];
  server.use(
    http.put('/api/v1/users/me', async ({ request }) => {
      requests.push(request);
      await releaseSave.promise;
      return HttpResponse.json({ status: 'ok' });
    })
  );
  const { user } = renderWithProviders(
    <FreshLocalization>
      <LocaleSelector transparent />
    </FreshLocalization>,
    { currentUser: { user: buildUser({ timeZone: undefined }) } }
  );

  try {
    await waitFor(() => expect(document.documentElement.lang).toBe('en'));
    const selector = screen.getByRole('button', { name: 'English' });
    rstest.spyOn(selector, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 10, 100, 20));
    await user.click(selector);
    await user.click(screen.getByRole('menuitem', { name: 'Français' }));

    await waitFor(() => expect(document.documentElement.lang).toBe('fr'));
    expect(requests).toHaveLength(1);
    expect(await requests[0].json()).toMatchObject({ locale: 'fr' });
    expect(requests[0].signal.aborted).toBe(false);
  } finally {
    releaseSave.resolve();
  }
});
