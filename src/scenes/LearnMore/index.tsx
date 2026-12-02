import React, { type JSX, useEffect, useState } from 'react';
import { Provider } from 'react-redux';

import { CssBaseline, GlobalStyles, StyledEngineProvider, Theme } from '@mui/material';
import { setLocale as setComponentLocale } from '@terraware/web-components';

import BlockingSpinner from 'src/components/common/BlockingSpinner';
import { store } from 'src/redux/store';
import strings from 'src/strings';
import { findLocaleDetails, supportedLocales } from 'src/strings/locales';

import LearnMoreView from './LearnMoreView';

const detectPreferredLocale = (): string =>
  new URLSearchParams(window.location.search).get('locale') || navigator.language || 'en';

// The public Learn More page renders outside of `AppContent`, so it does not inherit the app-wide MUI
// styling scaffolding. Reproduce the purely presentational pieces of `AppContent` here — the emotion
// injection order (`injectFirst`, so `@terraware/web-components` SCSS resolves correctly against MUI's
// styles), the CSS baseline, and the page background. The auth-only providers, top bar, and routers
// that `AppContent` also sets up are intentionally left out: they require a logged-in user and would
// redirect a public visitor to the login flow.
const globalStyles = (theme: Theme) => ({
  html: { backgroundColor: theme.palette.TwClrBaseWhite },
  body: { backgroundColor: theme.palette.TwClrBaseWhite },
});

const LearnMore = (): JSX.Element => {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const loadStrings = async () => {
      const publicLocales = supportedLocales.filter((locale) => !locale.inDevelopment);
      const localeDetails = findLocaleDetails(publicLocales, detectPreferredLocale());
      strings.setContent({ [localeDetails.id]: (await localeDetails.loadModule()).strings });
      strings.setLanguage(localeDetails.id);
      document.documentElement.lang = localeDetails.id;
      // This page loads its strings outside of LocalizationProvider, so it has to tell the
      // component library which locale to use.
      setComponentLocale(localeDetails.id);
      setReady(true);
    };

    void loadStrings();
  }, []);

  return (
    <Provider store={store}>
      <StyledEngineProvider injectFirst>
        <CssBaseline />
        <GlobalStyles styles={globalStyles} />
        {ready ? <LearnMoreView /> : <BlockingSpinner />}
      </StyledEngineProvider>
    </Provider>
  );
};

export default LearnMore;
