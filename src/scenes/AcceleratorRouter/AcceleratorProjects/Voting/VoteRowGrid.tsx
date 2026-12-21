import React, { type JSX } from 'react';

import { Grid, useTheme } from '@mui/material';

import useDeviceInfo from 'src/utils/useDeviceInfo';

type Props = {
  leftChild?: React.ReactNode;
  rightChild?: React.ReactNode;
  style?: Record<string, string | number>;
};

const VoteRowGrid = ({ leftChild, rightChild, style }: Props): JSX.Element => {
  const { isMobile } = useDeviceInfo();
  const theme = useTheme();

  return (
    <Grid
      sx={[
        {
          alignItems: isMobile ? 'flex-start' : 'center',
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          flexGrow: 1,
        },
        ...(Array.isArray(style) ? style : [style]),
      ]}
    >
      <Grid size={4}>{leftChild}</Grid>
      <Grid
        size={8}
        sx={{
          marginTop: isMobile ? theme.spacing(1) : 0,
        }}
      >
        {rightChild}
      </Grid>
    </Grid>
  );
};

export default VoteRowGrid;
