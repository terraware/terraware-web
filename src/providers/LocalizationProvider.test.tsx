import React, { useState } from 'react';

import { screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import { buildUser, mockPost, renderWithProviders, server } from 'src/test-utils';

import LocalizationProvider from './LocalizationProvider';
import { useTimeZones } from './hooks';

const TimeZoneName = () => <p>{useTimeZones().find(({ id }) => id === 'America/Los_Angeles')?.longName}</p>;

const FreshLocalization = () => {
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
