import { useState } from 'react';

import { Stack, Typography } from '@mui/material';
import { Button, Message } from '@terraware/web-components';

import { useLocalization } from 'src/providers';
import { GetUserSecurityResponsePayload } from 'src/queries/generated/users';

import RemoveAuthenticatorDialog from './RemoveAuthenticatorDialog';
import SecurityPopupFallback from './SecurityPopupFallback';
import useSecurityPopup from './useSecurityPopup';

type Props = {
  security: GetUserSecurityResponsePayload;
  refreshing: boolean;
  onRefresh: () => Promise<void>;
};

const SignInSettings = ({ security, refreshing, onRefresh }: Props) => {
  const { strings } = useLocalization();
  const { authenticators, hasRecoveryCodes } = security;
  const { open, fallback, activeOperation, clearFallback } = useSecurityPopup(onRefresh);
  const enrolled = authenticators.length > 0;
  const [selectedId, setSelectedId] = useState<string>();
  const devices = authenticators.map(({ id, label }, index) => ({
    id,
    name: label?.trim() || String(strings.formatString(strings.AUTHENTICATOR_X, index + 1)),
  }));
  const passkeys = security.passkeys.map(({ id, label }, index) => ({
    id,
    name: label?.trim() || String(strings.formatString(strings.PASSKEY_X, index + 1)),
  }));
  const selectedPasskey = passkeys.find(({ id }) => id === selectedId);
  const selected = selectedPasskey ?? devices.find(({ id }) => id === selectedId);
  const selectDevice = (id?: string) => {
    clearFallback();
    setSelectedId(id);
    // Another tab may have removed the other authenticator since we loaded the list.
    if (id && devices.length > 1 && devices.some((device) => device.id === id)) {
      void onRefresh();
    }
  };

  const renderDevices = (items: typeof devices) =>
    items.map(({ id, name }) => (
      <Stack
        key={id}
        direction='row'
        spacing={2}
        sx={{ alignItems: 'center', justifyContent: 'space-between', width: '100%' }}
      >
        <Typography sx={{ overflowWrap: 'anywhere' }}>{name}</Typography>
        <Button
          disabled={refreshing || !!activeOperation}
          label={strings.REMOVE}
          priority='ghost'
          type='destructive'
          onClick={() => selectDevice(id)}
        />
      </Stack>
    ));

  return (
    <>
      <Stack component='section' aria-label={strings.PASSKEYS} spacing={2} sx={{ alignItems: 'flex-start' }}>
        <Typography component='h2' sx={{ fontSize: '20px', fontWeight: 600 }}>
          {strings.PASSKEYS}
        </Typography>
        <Typography>{strings.PASSKEY_DESCRIPTION}</Typography>
        {renderDevices(passkeys)}
        <Button
          disabled={refreshing || (!!activeOperation && activeOperation !== 'configurePasskey')}
          label={strings.ADD_A_PASSKEY}
          onClick={(event) => open('configurePasskey', event?.currentTarget)}
          size='medium'
        />
      </Stack>
      <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
        <Typography component='h2' sx={{ fontSize: '20px', fontWeight: 600 }}>
          {strings.TWO_FACTOR_AUTHENTICATION}
        </Typography>
        <Typography>{strings.AUTHENTICATOR_APP_DESCRIPTION}</Typography>
        {!enrolled && hasRecoveryCodes && (
          <Message body={strings.RECOVERY_CODES_ONLY_WARNING} priority='warning' type='page' />
        )}
        {renderDevices(devices)}
        <Button
          disabled={refreshing || (!!activeOperation && activeOperation !== 'configureTotp')}
          label={enrolled ? strings.ADD_ANOTHER_AUTHENTICATOR : strings.SET_UP_AUTHENTICATOR}
          onClick={(event) => open('configureTotp', event?.currentTarget)}
          size='medium'
        />
        {enrolled && (
          <>
            <Typography component='h3' sx={{ fontSize: '16px', fontWeight: 600 }}>
              {strings.RECOVERY_CODES}
            </Typography>
            <Typography>
              {hasRecoveryCodes ? strings.REPLACE_RECOVERY_CODES_DESCRIPTION : strings.RECOVERY_CODES_MISSING}
            </Typography>
            <Button
              disabled={refreshing || (!!activeOperation && activeOperation !== 'configureRecoveryCodes')}
              label={hasRecoveryCodes ? strings.GENERATE_NEW_CODES : strings.SET_UP_RECOVERY_CODES}
              onClick={(event) => open('configureRecoveryCodes', event?.currentTarget)}
              priority='secondary'
              size='medium'
            />
          </>
        )}
      </Stack>
      {!selected && fallback && <SecurityPopupFallback url={fallback} />}
      {selected && (
        <RemoveAuthenticatorDialog
          device={selected}
          fallback={fallback}
          kind={selectedPasskey ? 'passkey' : devices.length === 1 ? 'lastAuthenticator' : 'authenticator'}
          refreshing={refreshing}
          reauthenticationRequired={security.reauthenticationRequired}
          onClose={() => selectDevice()}
          onReauthenticate={(trigger, reset) => open('reauthenticate', trigger, reset)}
        />
      )}
    </>
  );
};

export default SignInSettings;
