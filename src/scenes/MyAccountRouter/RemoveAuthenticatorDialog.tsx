import { Alert } from '@mui/material';
import { Button, DialogBox } from '@terraware/web-components';

import { useTrackModalAbandonment } from 'src/hooks/useTrackModalAbandonment';
import { useLocalization } from 'src/providers';
import { useRemoveMyAuthenticatorMutation, useRemoveMyPasskeyMutation } from 'src/queries/generated/users';

import SecurityPopupFallback from './SecurityPopupFallback';

type Props = {
  device: { id: string; name: string };
  fallback?: string;
  kind: 'passkey' | 'authenticator' | 'lastAuthenticator';
  refreshing: boolean;
  reauthenticationRequired: boolean;
  onClose: () => void;
  onReauthenticate: (trigger: HTMLButtonElement | undefined, reset: () => void) => void;
};

const RemoveAuthenticatorDialog = ({
  device,
  fallback,
  kind,
  refreshing,
  reauthenticationRequired,
  onClose,
  onReauthenticate,
}: Props) => {
  const { strings } = useLocalization();
  const isPasskey = kind === 'passkey';
  const markSubmitted = useTrackModalAbandonment(isPasskey ? 'remove_passkey' : 'remove_authenticator', true);
  const removeAuthenticator = useRemoveMyAuthenticatorMutation();
  const removePasskey = useRemoveMyPasskeyMutation();
  const [remove, { error, isLoading, reset }] = isPasskey ? removePasskey : removeAuthenticator;
  const status = error && 'status' in error ? error.status : undefined;
  const needsLogin = reauthenticationRequired || status === 409;
  const confirmation = isPasskey
    ? strings.REMOVE_PASSKEY_CONFIRMATION
    : kind === 'lastAuthenticator'
      ? strings.REMOVE_LAST_AUTHENTICATOR_CONFIRMATION
      : strings.REMOVE_AUTHENTICATOR_CONFIRMATION;

  const confirm = async () => {
    const result = await remove(device.id);
    if ('data' in result) {
      markSubmitted();
      onClose();
    }
  };

  return (
    <DialogBox
      open
      skrim
      size='medium'
      title={isPasskey ? strings.REMOVE_PASSKEY : strings.REMOVE_AUTHENTICATOR}
      message={String(strings.formatString(confirmation, device.name))}
      onClose={isLoading ? undefined : onClose}
      middleButtons={[
        <Button
          key='cancel'
          label={strings.CANCEL}
          type='passive'
          priority='secondary'
          disabled={isLoading}
          onClick={onClose}
        />,
        needsLogin ? (
          <Button
            key='login'
            label={strings.CONFIRM_ITS_YOU}
            disabled={refreshing}
            onClick={(event) => onReauthenticate(event?.currentTarget, reset)}
          />
        ) : (
          <Button
            key='remove'
            label={strings.REMOVE}
            type='destructive'
            disabled={isLoading || refreshing}
            onClick={() => void confirm()}
          />
        ),
      ]}
    >
      {needsLogin ? (
        fallback ? (
          <SecurityPopupFallback url={fallback} />
        ) : (
          <Alert severity='info'>{strings.SIGN_IN_AGAIN_TO_MANAGE_SECURITY_SETTINGS}</Alert>
        )
      ) : error ? (
        <Alert severity='error'>
          {status === 423 ? strings.AUTHENTICATOR_REMOVAL_IN_PROGRESS : strings.GENERIC_ERROR}
        </Alert>
      ) : null}
    </DialogBox>
  );
};

export default RemoveAuthenticatorDialog;
