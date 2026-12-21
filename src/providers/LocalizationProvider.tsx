import React, { type JSX, useEffect, useMemo, useRef, useState } from 'react';
import LocalizedStrings from 'react-localization';

import { skipToken } from '@reduxjs/toolkit/query';
import { getStrings as getComponentStrings, setLocale as setComponentLocale } from '@terraware/web-components';

import { baseApi } from 'src/queries/baseApi';
import { useListTimeZoneNamesQuery } from 'src/queries/generated/timeZones';
import { setQueryLocale } from 'src/queries/locale';
import { useListCountriesQuery } from 'src/queries/search/countries';
import { useAppDispatch } from 'src/redux/store';
import { HttpService } from 'src/services';
import defaultStrings, { ILocalizedStringsMap } from 'src/strings';
import { Country } from 'src/types/Country';
import { TimeZoneDescription } from 'src/types/TimeZones';

import { ProvidedLocalizationData, useUser } from '.';
import { useSupportedLocales } from '../strings/locales';
import { LocalizationContext } from './contexts';

export type LocalizationProviderProps = {
  children?: React.ReactNode;
  selectedLocale: string | null;
  setSelectedLocale: (locale: string) => void;
  activeLocale: string | null;
  setActiveLocale: (locale: string) => void;
};

export default function LocalizationProvider({
  children,
  selectedLocale,
  setSelectedLocale,
  activeLocale,
  setActiveLocale,
}: LocalizationProviderProps): JSX.Element | null {
  const [strings, setStrings] = useState<typeof defaultStrings>(defaultStrings);

  const { user } = useUser();
  const supportedLocales = useSupportedLocales();
  const dispatch = useAppDispatch();
  const previousLocaleRef = useRef<string | null>(null);
  const cacheResetRef = useRef<Promise<void> | undefined>(undefined);
  const activeLocaleRef = useRef(activeLocale);
  activeLocaleRef.current = activeLocale;

  // Keep the locale that RTK Query sends as Accept-Language in sync synchronously (before the query
  // hooks below run) so the initial fetch is already localized.
  setQueryLocale(selectedLocale ?? undefined);

  const { currentData: countriesData } = useListCountriesQuery();
  const { currentData: timeZonesData } = useListTimeZoneNamesQuery(selectedLocale ?? skipToken);

  const countries = useMemo<Country[]>(() => {
    if (!countriesData) {
      return [];
    }
    return [...countriesData].sort((a, b) => a.name.localeCompare(b.name, selectedLocale ?? 'en'));
  }, [selectedLocale, countriesData]);

  const timeZones = useMemo<TimeZoneDescription[]>(() => {
    if (!timeZonesData) {
      return [];
    }
    return [...timeZonesData.timeZones].sort((a, b) => a.longName.localeCompare(b.longName, selectedLocale ?? 'en'));
  }, [selectedLocale, timeZonesData]);

  // Use the saved preference on startup. Later user refetches can finish before the rest of a
  // profile save, so the save handlers explicitly switch languages once their writes finish.
  useEffect(() => {
    if (selectedLocale === null && user) {
      setSelectedLocale(user.locale || 'en');
    }
  }, [selectedLocale, setSelectedLocale, user]);

  useEffect(() => {
    let cancelled = false;
    cacheResetRef.current = undefined;
    if (selectedLocale) {
      HttpService.setDefaultHeaders({ 'Accept-Language': selectedLocale });

      // On an actual language change (not the initial load), reset the RTK Query cache so every
      // endpoint refetches with the new locale. RTK Query hooks only resubscribe when their arg
      // changes, so this is how locale-dependent data is refreshed without threading the locale
      // into each endpoint's arguments.
      if (previousLocaleRef.current !== null && previousLocaleRef.current !== selectedLocale) {
        // Reset aborts in-flight writes, including saves unrelated to the language change.
        const resetAfterMutations = async () => {
          while (!cancelled) {
            const mutations = dispatch(baseApi.util.getRunningMutationsThunk());
            if (!mutations.length) {
              dispatch(baseApi.util.resetApiState());
              return;
            }
            await Promise.all(mutations);
          }
        };
        cacheResetRef.current = resetAfterMutations();
      }
      previousLocaleRef.current = selectedLocale;
    }
    return () => {
      cancelled = true;
    };
  }, [dispatch, selectedLocale]);

  useEffect(() => {
    if (selectedLocale) {
      // A quick switch to another locale can finish loading before this one does; don't let this one
      // overwrite it.
      let cancelled = false;

      const fetchStrings = async () => {
        const language = selectedLocale.replace(/[-_].*/, ''); // 'en-US' => 'en'
        const localeDetails =
          supportedLocales.find((details) => details.id === selectedLocale) ||
          supportedLocales.find((details) => details.id === language) ||
          supportedLocales[0];

        // Keep bootstrap blocked until the reset so the app doesn't remount on the old cache.
        const [localeModule] = await Promise.all([localeDetails.loadModule(), cacheResetRef.current]);
        if (cancelled) {
          return;
        }

        // The component library keeps its own string tables, and owning the locale is the
        // application's job. Switch it here so the components change language at the same moment
        // the app does, and before reading the table below.
        setComponentLocale(selectedLocale);

        // The component library's table is the base layer: this application's strings are laid over
        // it so a single lookup reaches either. The type check rejects keys defined in both, so
        // nothing is being shadowed here.
        const localeMap: ILocalizedStringsMap = {
          [selectedLocale]: { ...getComponentStrings(), ...localeModule.strings },
        };
        defaultStrings.setContent(localeMap);
        defaultStrings.setLanguage(selectedLocale);
        const localizedStrings = new LocalizedStrings(localeMap);

        setActiveLocale(selectedLocale);
        setStrings(localizedStrings);
      };

      fetchStrings().catch(() => {
        // Stay on the language that's already loaded rather than waiting forever for this one.
        if (!cancelled && activeLocaleRef.current) {
          setSelectedLocale(activeLocaleRef.current);
        }
      });

      return () => {
        cancelled = true;
      };
    }
  }, [selectedLocale, setActiveLocale, setSelectedLocale, supportedLocales]);

  useEffect(() => {
    if (activeLocale) {
      document.documentElement.lang = activeLocale;
    }
  }, [activeLocale]);

  if (selectedLocale) {
    const context: ProvidedLocalizationData = {
      activeLocale,
      countries,
      bootstrapped: !!activeLocale,
      selectedLocale,
      setSelectedLocale,
      strings,
      supportedTimeZones: timeZones,
    };

    return <LocalizationContext.Provider value={context}>{children}</LocalizationContext.Provider>;
  } else {
    return null;
  }
}
