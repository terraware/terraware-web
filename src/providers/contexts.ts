import { createContext } from 'react';

import defaultStrings from 'src/strings';
import { Organization } from 'src/types/Organization';
import { GlobalRolePermission } from 'src/utils/acl';

import {
  ProvidedLocalizationData,
  ProvidedOrganizationData,
  ProvidedUserData,
  ProvidedUserFundingEntityData,
} from './DataTypes';

export const UserContext = createContext<ProvidedUserData>({
  reloadUser: () => {
    // default no-op implementation
    return;
  },
  userPreferences: {},
  bootstrapped: false,
  isLoadingUser: false,
  updateUserCookieConsent: () => Promise.resolve(),
  updateUserPreferences: () => Promise.resolve(true),
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  isAllowed: (_: GlobalRolePermission, __?: unknown) => false,
});
UserContext.displayName = 'UserContext';

export const OrganizationContext = createContext<ProvidedOrganizationData>({
  isFetchingOrganizations: false,
  isLoadingOrganizations: false,
  organizations: [],
  orgPreferences: {},
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  redirectAndNotify: (organization: Organization) => {
    // default no-op implementation
    return;
  },
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  reloadOrganizations: (selectedOrgId?: number) => {
    // default no-op implementation
    return Promise.resolve();
  },
  selectedOrganization: undefined,
  bootstrapped: false,
});
OrganizationContext.displayName = 'OrganizationContext';

export const LocalizationContext = createContext<ProvidedLocalizationData>({
  activeLocale: null,
  countries: [],
  selectedLocale: 'en',
  setSelectedLocale: () => undefined,
  strings: defaultStrings,
  supportedTimeZones: [],
  bootstrapped: false,
});
LocalizationContext.displayName = 'LocalizationContext';

export const UserFundingEntityContext = createContext<ProvidedUserFundingEntityData>({
  userFundingEntity: undefined,
  bootstrapped: false,
});
UserFundingEntityContext.displayName = 'UserFundingEntityContext';
