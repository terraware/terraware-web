import { useState } from 'react';
import { useLocation } from 'react-router';

import { Divider, Stack } from '@mui/material';
import { Button, Message } from '@terraware/web-components';

import { useLocalization } from 'src/providers';
import { useGetMySecurityQuery } from 'src/queries/generated/users';

import AccountContentBox from './AccountContentBox';
import ChangePasswordForm from './ChangePasswordForm';
import TwoFactorSettings from './TwoFactorSettings';

const AccountSecurityPage = ({ hasNav }: { hasNav?: boolean }) => {
  const { strings } = useLocalization();
  const { pathname, search } = useLocation();
  const { currentData, isError, isFetching, refetch } = useGetMySecurityQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const [loginExpired, setLoginExpired] = useState(false);
  const showReauthentication = () => setLoginExpired(true);
  const refreshSecurity = async () => {
    const result = await refetch();
    if (result.isSuccess) {
      setLoginExpired(false);
    }
  };

  return (
    <AccountContentBox hasNav={hasNav}>
      <Stack spacing={3} divider={<Divider />} sx={{ maxWidth: 480, width: '100%' }}>
        {isError && (
          <div role='alert'>
            <Message body={strings.GENERIC_ERROR} priority='critical' type='page' />
            <Button label={strings.RETRY} onClick={() => void refreshSecurity()} />
          </div>
        )}
        {currentData?.canChangePassword ? (
          currentData.reauthenticationRequired || loginExpired ? (
            <Stack
              component='form'
              action='/api/oauth2/authorization/keycloak'
              method='get'
              spacing={2}
              sx={{
                alignItems: 'flex-start',
              }}
            >
              <div role='alert'>
                <Message body={strings.SIGN_IN_AGAIN_TO_MANAGE_SECURITY_SETTINGS} priority='info' type='page' />
              </div>
              <input type='hidden' name='reauthenticate' value='true' />
              <input type='hidden' name='returnTo' value={pathname + search} />
              <Button
                label={strings.CONFIRM_ITS_YOU}
                onClick={(event) => event?.currentTarget.form?.requestSubmit()}
                size='medium'
              />
            </Stack>
          ) : (
            <ChangePasswordForm onReauthenticationRequired={showReauthentication} />
          )
        ) : currentData && !currentData.canManageTwoFactor ? (
          <div role='alert'>
            <Message body={strings.PASSWORD_CHANGE_UNAVAILABLE} priority='info' type='page' />
          </div>
        ) : null}
        {currentData?.canManageTwoFactor && !isError && (
          <TwoFactorSettings security={currentData} refreshing={isFetching} onRefresh={refreshSecurity} />
        )}
      </Stack>
    </AccountContentBox>
  );
};

export default AccountSecurityPage;
