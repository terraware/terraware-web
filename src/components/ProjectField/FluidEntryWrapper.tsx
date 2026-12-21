import { type JSX } from 'react';

import { Grid, useTheme } from '@mui/material';

interface FluidWrapperProps {
  height?: string;
  children: JSX.Element;
}

const FluidEntryWrapper = ({ height, children }: FluidWrapperProps) => {
  const theme = useTheme();

  return (
    <Grid
      sx={{
        width: 'fit-content',
        height: height,
        margin: `${theme.spacing(2)} 0`
      }}>
      {children}
    </Grid>
  );
};

export default FluidEntryWrapper;
