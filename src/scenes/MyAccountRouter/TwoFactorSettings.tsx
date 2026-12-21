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

const TwoFactorSettings = ({ security, refreshing, onRefresh }: Props) => {
  const { strings } = useLocalization();
  const { authenticators, hasRecoveryCodes } = security;
  const { open, fallback, activeOperation, clearFallback } = useSecurityPopup(onRefresh);
  const enrolled = authenticators.length > 0;
  const [selectedId, setSelectedId] = useState<string>();
  const devices = authenticators.map(({ id, label }, index) => ({
    id,
    name: label?.trim() || String(strings.formatString(strings.AUTHENTICATOR_X, index + 1)),
  }));
  const selected = devices.find(({ id }) => id === selectedId);
  const selectDevice = (id?: string) => {
    clearFallback();
    setSelectedId(id);
    // Another tab may have removed the other authenticator since we loaded the list.
    if (id && devices.length > 1) {
      void onRefresh();
    }
  };

  return (
    <Stack
      spacing={2}
      sx={{
        alignItems: 'flex-start',
      }}
    >
      <Typography
        component='h2'
        sx={{
          fontSize: '20px',
          fontWeight: 600,
        }}
      >
        {strings.TWO_FACTOR_AUTHENTICATION}
      </Typography>
      <Typography>{strings.AUTHENTICATOR_APP_DESCRIPTION}</Typography>
      {!enrolled && hasRecoveryCodes && (
        <Message body={strings.RECOVERY_CODES_ONLY_WARNING} priority='warning' type='page' />
      )}
      {devices.map(({ id, name }) => (
        <Stack
          key={id}
          direction='row'
          spacing={2}
          sx={{
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
          }}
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
      ))}
      <Button
        disabled={refreshing || (!!activeOperation && activeOperation !== 'configureTotp')}
        label={enrolled ? strings.ADD_ANOTHER_AUTHENTICATOR : strings.SET_UP_AUTHENTICATOR}
        onClick={(event) => open('configureTotp', event?.currentTarget)}
        size='medium'
      />
      {enrolled && (
        <>
          <Typography
            component='h3'
            sx={{
              fontSize: '16px',
              fontWeight: 600,
            }}
          >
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
      {!selected && fallback && <SecurityPopupFallback url={fallback} />}
      {selected && (
        <RemoveAuthenticatorDialog
          device={selected}
          fallback={fallback}
          last={devices.length === 1}
          refreshing={refreshing}
          reauthenticationRequired={security.reauthenticationRequired}
          onClose={() => selectDevice()}
          onReauthenticate={(trigger, reset) => open('reauthenticate', trigger, reset)}
        />
      )}
    </Stack>
  );
};

export default TwoFactorSettings;
