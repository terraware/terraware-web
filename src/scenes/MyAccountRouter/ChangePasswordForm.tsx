import React, { FormEvent, useState } from 'react';

import { Alert, Stack, TextField, Typography } from '@mui/material';
import { Button } from '@terraware/web-components';

import { useLocalization } from 'src/providers';
import type { ChangeMyPasswordApiArg } from 'src/queries/generated/users';
import { redirectToLogin } from 'src/utils/login';
import useSnackbar from 'src/utils/useSnackbar';

import { isAccountSecurityDemoEnabled, simulatePasswordChange } from './accountSecurityDemo';

type Props = {
  onReauthenticationRequired: () => void;
};

const ChangePasswordForm = ({ onReauthenticationRequired }: Props) => {
  const { strings, activeLocale } = useLocalization();
  const snackbar = useSnackbar();
  const [submitting, setSubmitting] = useState(false);
  const [mismatch, setMismatch] = useState(false);
  const [error, setError] = useState<string>();

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) {
      return;
    }

    setError(undefined);
    const form = event.currentTarget;
    const passwordValue = (name: string) => (form.elements.namedItem(name) as HTMLInputElement).value;
    const newPassword = passwordValue('newPassword');
    if (newPassword !== passwordValue('confirmPassword')) {
      setMismatch(true);
      return;
    }

    const payload: ChangeMyPasswordApiArg = { newPassword };
    setSubmitting(true);
    try {
      // Do not put passwords in Redux mutation arguments or action metadata.
      const response = isAccountSecurityDemoEnabled()
        ? await simulatePasswordChange(newPassword.length)
        : await fetch('/api/v1/users/me/password', {
            method: 'PUT',
            credentials: 'same-origin',
            headers: {
              Accept: 'application/json',
              'Content-Type': 'application/json',
              ...(activeLocale && { 'Accept-Language': activeLocale }),
            },
            body: JSON.stringify(payload),
          });
      if (response.status === 401) {
        redirectToLogin();
      } else if (response.status === 409) {
        onReauthenticationRequired();
      } else if (response.ok) {
        form.reset();
        snackbar.toastSuccess(strings.PASSWORD_CHANGED);
      } else if (response.status === 400) {
        const body = await response.json();
        const message: unknown = body?.error?.message;
        setError(typeof message === 'string' && message ? message : strings.GENERIC_ERROR);
      } else {
        setError(strings.GENERIC_ERROR);
      }
    } catch {
      setError(strings.GENERIC_ERROR);
    } finally {
      setSubmitting(false);
    }
  };

  const clearMismatch = () => setMismatch(false);

  return (
    <Stack component='form' onSubmit={(event) => void onSubmit(event)} spacing={2}>
      <Typography component='h2' variant='h6'>
        {strings.CHANGE_PASSWORD}
      </Typography>
      {error && <Alert severity='error'>{error}</Alert>}
      <TextField
        id='new-password'
        name='newPassword'
        label={strings.NEW_PASSWORD}
        type='password'
        autoComplete='new-password'
        onChange={clearMismatch}
        required
        disabled={submitting}
      />
      <TextField
        id='confirm-password'
        name='confirmPassword'
        label={strings.CONFIRM_NEW_PASSWORD}
        type='password'
        autoComplete='new-password'
        onChange={clearMismatch}
        required
        disabled={submitting}
        error={mismatch}
        helperText={mismatch ? strings.PASSWORDS_DO_NOT_MATCH : undefined}
      />
      <input type='submit' hidden disabled={submitting} />
      <Button
        disabled={submitting}
        label={strings.CHANGE_PASSWORD}
        onClick={(event) => event?.currentTarget.form?.requestSubmit()}
        size='medium'
        sx={{ alignSelf: 'flex-start' }}
      />
    </Stack>
  );
};

export default ChangePasswordForm;
