import { type JSX } from 'react';

import { Box, Typography, useTheme } from '@mui/material';
import { Button, Icon } from '@terraware/web-components';

import strings from 'src/strings';

export type DrawingBoundaryStatusProps = {
  onUploadInstead: () => void;
};

export default function DrawingBoundaryStatus({ onUploadInstead }: DrawingBoundaryStatusProps): JSX.Element {
  const theme = useTheme();

  return (
    <Box
      sx={{
        alignItems: 'flex-start',
        background: theme.palette.TwClrBgSecondary,
        borderRadius: '8px',
        display: 'flex',
        gap: theme.spacing(1.5),
        marginBottom: theme.spacing(2),
        padding: theme.spacing(1.25, 2),
      }}
    >
      <Icon name='iconEdit' style={{ fill: theme.palette.TwClrIcnSecondary, flex: 'none' }} />
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: theme.spacing(1),
        }}
      >
        <Typography
          color={theme.palette.TwClrTxt}
          sx={{
            fontSize: '14px',
            fontWeight: 400,
            lineHeight: '20px',
          }}
        >
          {strings.SITE_BOUNDARY_DRAWING_ON_MAP}
        </Typography>
        <Button
          id='upload-boundary-file-instead'
          label={strings.UPLOAD_A_FILE_INSTEAD}
          onClick={onUploadInstead}
          priority='secondary'
          size='small'
          type='passive'
        />
      </Box>
    </Box>
  );
}
