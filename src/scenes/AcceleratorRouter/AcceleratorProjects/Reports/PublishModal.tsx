import { type JSX } from 'react';

import { Typography, useTheme } from '@mui/material';
import { Confirm } from '@terraware/web-components';

import { useLocalization } from 'src/providers';

export type PublishModalProps = {
  disabled?: boolean;
  onClose: () => void;
  onSubmit: () => void;
};

export default function PublishModal({ disabled, onClose, onSubmit }: PublishModalProps): JSX.Element {
  const theme = useTheme();
  const { strings } = useLocalization();

  return (
    <Confirm
      size={'medium'}
      confirmButtonDisabled={disabled}
      closeButtonId='cancelPublish'
      closeButtonText={strings.CANCEL}
      confirmButtonId='confirmPublish'
      confirmButtonText={strings.PUBLISH}
      message={
        <>
          <Typography
            sx={{
              fontSize: '16px',
              fontWeight: 400,
              lineHeight: '24px',
              marginBottom: theme.spacing(2),
            }}
          >
            {strings.YOU_ARE_ABOUT_TO_PUBLISH}
          </Typography>

          <Typography
            sx={{
              fontSize: '16px',
              fontWeight: 600,
              lineHeight: '24px',
              marginBottom: theme.spacing(2),
            }}
          >
            {strings.THIS_ACTION_IS_NON_REVERSIBLE}
          </Typography>

          <Typography
            sx={{
              fontSize: '16px',
              fontWeight: 400,
              lineHeight: '24px',
              marginBottom: theme.spacing(2),
            }}
          >
            {strings.ARE_YOU_SURE}
          </Typography>
        </>
      }
      onClose={onClose}
      onConfirm={onSubmit}
      open={true}
      title={strings.PUBLISH_TO_FUNDER_PORTAL}
    />
  );
}
