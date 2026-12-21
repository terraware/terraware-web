import { type JSX } from 'react';

import { Grid, SxProps, useTheme } from '@mui/material';

interface GridEntryWrapperProps {
  children: JSX.Element;
  height?: string;
  md?: number;
  rightBorder?: boolean;
  sx?: SxProps;
}

const GridEntryWrapper = ({ children, height, md, rightBorder, sx }: GridEntryWrapperProps) => {
  const theme = useTheme();

  return (
    <Grid
      size={{
        xs: 12,
        md: md || 3,
      }}
      sx={{
        height: height,
        margin: `${theme.spacing(2)} 0`,
        borderRight: rightBorder ? `1px solid ${theme.palette.TwClrBaseGray100}` : 0,
        ...sx
      }}>
      {children}
    </Grid>
  );
};

export default GridEntryWrapper;
