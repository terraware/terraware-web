import React, { ReactNode } from 'react';

import { Box } from '@mui/material';
import { Icon } from '@terraware/web-components';

const PlotSettingsDisclosure = ({
  label,
  children,
  padding,
}: {
  label: string;
  children: ReactNode;
  padding?: number;
}) => (
  <Box
    component='details'
    padding={padding}
    paddingTop={0}
    sx={{ textAlign: 'start', '&[open] summary svg': { transform: 'rotate(180deg)' } }}
  >
    <Box
      component='summary'
      display='flex'
      alignItems='center'
      gap={0.5}
      width='fit-content'
      sx={{
        color: 'TwClrTxtSecondary',
        cursor: 'pointer',
        '&::-webkit-details-marker': { display: 'none' },
        'details[open] &': { marginBottom: 1 },
      }}
    >
      {label}
      <Box component='span' aria-hidden='true' display='flex'>
        <Icon name='chevronDown' size='medium' fillColor='currentColor' />
      </Box>
    </Box>
    {children}
  </Box>
);

export default PlotSettingsDisclosure;
