import { type JSX } from 'react';

import { Box } from '@mui/material';

import Page from 'src/components/Page';
import Card from 'src/components/common/Card';
import SeedsWithdrawalsTable from 'src/scenes/SeedsWithdrawals/SeedsWithdrawalsTable';
import strings from 'src/strings';

const SeedsWithdrawalsView = (): JSX.Element => {
  return (
    <Page title={strings.SEEDS_WITHDRAWALS} contentStyle={{ display: 'contents' }}>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          flexGrow: 1,
          maxWidth: '100%',
        }}
      >
        <Card flushMobile radius={'8px'}>
          <SeedsWithdrawalsTable />
        </Card>
      </Box>
    </Page>
  );
};

export default SeedsWithdrawalsView;
