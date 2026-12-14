import React, { useState } from 'react';
import { useLocation } from 'react-router';

import { Alert, Box, Stack } from '@mui/material';
import { Button } from '@terraware/web-components';

import { useLocalization } from 'src/providers';
import { useGetMySecurityQuery } from 'src/queries/generated/users';

import AccountContentBox from './AccountContentBox';
import ChangePasswordForm from './ChangePasswordForm';

const AccountSecurityPage = ({ hasNav }: { hasNav?: boolean }) => {
  const { strings } = useLocalization();
  const { pathname, search } = useLocation();
  const { currentData, isError, isFetching } = useGetMySecurityQuery(undefined, { refetchOnMountOrArgChange: true });
  const [loginExpired, setLoginExpired] = useState(false);
  const showReauthentication = () => setLoginExpired(true);

  return (
    <AccountContentBox hasNav={hasNav}>
      <Box sx={{ maxWidth: 480, width: '100%' }}>
        {isError ? (
          <Alert severity='error'>{strings.GENERIC_ERROR}</Alert>
        ) : isFetching ? null : currentData?.canChangePassword ? (
          currentData.reauthenticationRequired || loginExpired ? (
            <Stack
              component='form'
              action='/api/oauth2/authorization/keycloak'
              method='get'
              spacing={2}
              alignItems='flex-start'
            >
              <Alert severity='info'>{strings.SIGN_IN_AGAIN_TO_MANAGE_SECURITY_SETTINGS}</Alert>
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
        ) : currentData ? (
          <Alert severity='info'>{strings.PASSWORD_CHANGE_UNAVAILABLE}</Alert>
        ) : null}
      </Box>
    </AccountContentBox>
  );
};

export default AccountSecurityPage;
