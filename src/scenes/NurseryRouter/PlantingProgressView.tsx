import { type JSX } from 'react';

import { Box } from '@mui/material';

import Page from 'src/components/Page';
import strings from 'src/strings';

import PlantingProgressTabContent from './PlantingProgressTabContent';

export default function PlantingProgressView(): JSX.Element {
  return (
    <Page title={strings.PLANTING_PROGRESS} contentStyle={{ display: 'contents' }}>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          flexGrow: 1,
          maxWidth: '100%',
        }}
      >
        <PlantingProgressTabContent />
      </Box>
    </Page>
  );
}
