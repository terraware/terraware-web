import React from 'react';

import { Link, Stack, Typography } from '@mui/material';
import { Button } from '@terraware/web-components';

import { useLocalization } from 'src/providers';
import { GetUserSecurityResponsePayload } from 'src/queries/generated/users';

import useSecurityPopup from './useSecurityPopup';

type Props = {
  security: GetUserSecurityResponsePayload;
  onRefresh: () => void;
};

const TwoFactorSettings = ({ security, onRefresh }: Props) => {
  const { strings } = useLocalization();
  const { authenticators, hasRecoveryCodes } = security;
  const { open, fallback, activeOperation } = useSecurityPopup(onRefresh);
  const enrolled = authenticators.length > 0;

  return (
    <Stack spacing={2} alignItems='flex-start'>
      <Typography component='h2' fontSize='20px' fontWeight={600}>
        {strings.TWO_FACTOR_AUTHENTICATION}
      </Typography>
      <Typography>{strings.AUTHENTICATOR_APP_DESCRIPTION}</Typography>
      {authenticators.map(({ id, label }, index) => (
        <Typography key={id} sx={{ overflowWrap: 'anywhere' }}>
          {label || strings.formatString(strings.AUTHENTICATOR_X, index + 1)}
        </Typography>
      ))}
      <Button
        disabled={activeOperation === 'configureRecoveryCodes'}
        label={enrolled ? strings.ADD_ANOTHER_AUTHENTICATOR : strings.SET_UP_AUTHENTICATOR}
        onClick={(event) => open('configureTotp', event?.currentTarget)}
        size='medium'
      />
      {enrolled && (
        <>
          <Typography component='h3' fontSize='16px' fontWeight={600}>
            {strings.RECOVERY_CODES}
          </Typography>
          <Typography>
            {hasRecoveryCodes ? strings.REPLACE_RECOVERY_CODES_DESCRIPTION : strings.RECOVERY_CODES_MISSING}
          </Typography>
          <Button
            disabled={activeOperation === 'configureTotp'}
            label={hasRecoveryCodes ? strings.GENERATE_NEW_CODES : strings.SET_UP_RECOVERY_CODES}
            onClick={(event) => open('configureRecoveryCodes', event?.currentTarget)}
            priority='secondary'
            size='medium'
          />
        </>
      )}
      {fallback && (
        <Typography role='alert'>
          {strings.POPUP_BLOCKED} <Link href={fallback}>{strings.CONTINUE_IN_THIS_TAB}</Link>
        </Typography>
      )}
    </Stack>
  );
};

export default TwoFactorSettings;
