import React from 'react';

import { Box, type BoxProps } from '@mui/material';

type Props = Pick<BoxProps, 'children'> & {
  hasNav?: boolean;
};

const AccountContentBox = ({ children, hasNav }: Props) => (
  <Box
    sx={(theme) => ({
      backgroundColor: theme.palette.TwClrBg,
      borderRadius: theme.spacing(2),
      margin: theme.spacing(0, hasNav === false ? 4 : 0),
      padding: theme.spacing(4),
    })}
  >
    {children}
  </Box>
);

export default AccountContentBox;
