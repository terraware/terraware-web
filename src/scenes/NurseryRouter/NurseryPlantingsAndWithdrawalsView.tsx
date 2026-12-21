/**
 * Nursery withdrawals
 */
import { type JSX, useEffect, useMemo } from 'react';

import { Box, useTheme } from '@mui/material';
import { Tabs } from '@terraware/web-components';

import Page from 'src/components/Page';
import PlantingSeasonNotificationBanners from 'src/components/common/PlantingSeasonNotificationBanners';
import { useLocalization, useOrganization } from 'src/providers';
import { useLazyListPlantingSeasonsQuery } from 'src/queries/generated/plantingSeasons';
import { useLazyListPlantingDateRequestsQuery } from 'src/queries/search/plantingDateRequests';
import useStickyTabs from 'src/utils/useStickyTabs';

import NurseryWithdrawals from './NurseryWithdrawalsTabContent';
import PlantingDateRequestsTabContent from './PlantingDateRequestsTabContent';

export default function NurseryPlantingsAndWithdrawalsView(): JSX.Element {
  const { strings } = useLocalization();
  const theme = useTheme();
  const { selectedOrganization } = useOrganization();
  const organizationId = selectedOrganization?.id;

  const [listPlantingSeasons, { data: plantingSeasonsData }] = useLazyListPlantingSeasonsQuery();
  const [listPlantingDateRequests, { data: requests }] = useLazyListPlantingDateRequestsQuery();

  useEffect(() => {
    if (organizationId) {
      void listPlantingSeasons({ organizationId }, true);
    }
  }, [listPlantingSeasons, organizationId]);

  const hasPlantingSeasons = (plantingSeasonsData?.seasons.length ?? 0) > 0;

  useEffect(() => {
    if (organizationId && hasPlantingSeasons) {
      void listPlantingDateRequests({ organizationId }, true);
    }
  }, [listPlantingDateRequests, organizationId, hasPlantingSeasons]);

  const requestsCount = requests?.length ?? 0;

  const tabs = useMemo(
    () => [
      {
        id: 'withdrawals',
        label: strings.WITHDRAWALS,
        children: <NurseryWithdrawals />,
      },
      {
        id: 'requests',
        label: strings.formatString(strings.REQUESTS_X, requestsCount).toString(),
        children: <PlantingDateRequestsTabContent />,
      },
    ],
    [requestsCount, strings]
  );

  const { activeTab, onChangeTab } = useStickyTabs({
    defaultTab: 'withdrawals',
    tabs,
    viewIdentifier: 'nursery-withdrawals',
  });

  return (
    <Page title={strings.SEEDLINGS_WITHDRAWALS} contentStyle={{ display: 'contents' }}>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          flexGrow: 1,
          maxWidth: '100%',
        }}
      >
        {hasPlantingSeasons ? (
          <>
            <PlantingSeasonNotificationBanners
              organizationId={organizationId}
              notificationPage='Withdrawals'
              marginBottom={theme.spacing(3)}
            />
            <Tabs activeTab={activeTab} onChangeTab={onChangeTab} tabs={tabs} />
          </>
        ) : (
          <NurseryWithdrawals />
        )}
      </Box>
    </Page>
  );
}
