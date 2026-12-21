import React, { type JSX } from 'react';

import { Box, CircularProgress, Typography, useTheme } from '@mui/material';
import { Button, IconName } from '@terraware/web-components';

type SecondaryButtonProps = {
  title?: string;
  icon?: IconName;
  onClick: () => void;
};

type PageContentProps = {
  title?: string;
  secondaryButton?: SecondaryButtonProps;
  children?: React.ReactNode;
  styles?: Record<string, string | number>;
};

const PageContent = ({ title, secondaryButton, children, styles }: PageContentProps): JSX.Element => {
  const theme = useTheme();

  if (!children) {
    return (
      <Box
        sx={{
          marginTop: '32px',
          display: 'flex',
          flexDirection: 'row',
          flexGrow: 1,
        }}
      >
        <CircularProgress
          sx={{
            height: '40px',
            width: '40px',
            position: 'relative',
            margin: 'auto',
            '& .MuiCircularProgress-svg': {
              color: theme.palette.TwClrIcnBrand,
              height: '40px',
              width: '40px',
            },
          }}
        />
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        flexGrow: 1,
        backgroundColor: theme.palette.TwClrBg,
        borderRadius: '16px',
        marginTop: '16px',
        padding: theme.spacing(3),
        minWidth: 'fit-content',
        ...(styles || {}),
      }}
    >
      {(title || secondaryButton) && (
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 2,
          }}
        >
          <Typography
            color={theme.palette.TwClrTxt}
            sx={{
              fontSize: '20px',
              fontWeight: 600,
            }}
          >
            {title ?? ''}
          </Typography>
          {secondaryButton && (
            <Button
              id={`button-${secondaryButton.title}`}
              label={secondaryButton.title}
              onClick={secondaryButton.onClick}
              size='small'
              priority='secondary'
              icon={secondaryButton.icon}
            />
          )}
        </Box>
      )}
      {children}
    </Box>
  );
};

export default PageContent;
