import React from 'react';

import { Box, type BoxProps } from '@mui/material';

type Props = Pick<BoxProps, 'children' | 'ref'> & {
  hasNav?: boolean;
  includeHeader?: boolean;
};

const AccountContentBox = ({ children, ref, hasNav, includeHeader }: Props) => (
  <Box
    ref={ref}
    sx={(theme) => ({
      backgroundColor: theme.palette.TwClrBg,
      borderRadius: theme.spacing(2),
      margin: theme.spacing(0, hasNav === false ? 4 : 0),
      padding: theme.spacing(includeHeader ? 3 : 4),
    })}
  >
    {children}
  </Box>
);

export default AccountContentBox;
