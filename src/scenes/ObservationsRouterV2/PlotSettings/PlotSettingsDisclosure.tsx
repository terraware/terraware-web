import React, { ReactNode, useCallback } from 'react';

import { Box } from '@mui/material';
import { Icon } from '@terraware/web-components';

const PlotSettingsDisclosure = ({
  label,
  children,
  padding,
  onExpand,
}: {
  label: string;
  children: ReactNode;
  padding?: number;
  onExpand?: () => void;
}) => {
  const onToggle = useCallback(
    (event: React.SyntheticEvent<HTMLDetailsElement>) => {
      if (event.currentTarget.open) {
        onExpand?.();
      }
    },
    [onExpand]
  );
  return (
    <Box
      component='details'
      onToggle={onExpand ? onToggle : undefined}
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
};

export default PlotSettingsDisclosure;
