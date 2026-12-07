import React, { useState } from 'react';
import { Navigate } from 'react-router';

import { Alert, Box, Stack } from '@mui/material';
import { Button } from '@terraware/web-components';

import Page from 'src/components/Page';
import { APP_PATHS } from 'src/constants';
import { useFeatureEnabled } from 'src/features';
import { useLocalization, useUser } from 'src/providers';
import { useGetMySecurityQuery } from 'src/queries/generated/users';

import ChangePasswordForm from './ChangePasswordForm';

const AccountSecurityPage = () => {
  const { strings } = useLocalization();
  const { user } = useUser();
  const enabled = useFeatureEnabled('Account Security');
  const accountPath = user?.userType === 'Funder' ? APP_PATHS.SETTINGS : APP_PATHS.MY_ACCOUNT;
  const { currentData, isError, isLoading } = useGetMySecurityQuery(undefined, { skip: !enabled });
  const [loginExpired, setLoginExpired] = useState(false);
  const showReauthentication = () => setLoginExpired(true);

  if (!enabled) {
    return <Navigate to={accountPath} replace />;
  }

  return (
    <Page
      crumbs={[{ name: strings.MY_ACCOUNT, to: accountPath }]}
      isLoading={isLoading}
      title={strings.SECURITY}
      titleComponent='h1'
    >
      <Box sx={{ maxWidth: 480, width: '100%' }}>
        {isError ? (
          <Alert severity='error'>{strings.GENERIC_ERROR}</Alert>
        ) : currentData?.canChangePassword ? (
          currentData.reauthenticationRequired || loginExpired ? (
            <Stack
              component='form'
              action='/api/oauth2/authorization/keycloak'
              method='get'
              spacing={2}
              alignItems='flex-start'
            >
              <Alert severity='info'>{strings.SIGN_IN_AGAIN_TO_CHANGE_PASSWORD}</Alert>
              <input type='hidden' name='reauthenticate' value='true' />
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
    </Page>
  );
};

export default AccountSecurityPage;
