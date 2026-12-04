import React from 'react';
import { Navigate, generatePath, useParams } from 'react-router';

import { Box, Typography } from '@mui/material';
import { Message } from '@terraware/web-components';

import Page from 'src/components/Page';
import Card from 'src/components/common/Card';
import { APP_PATHS } from 'src/constants';
import { useLocalization } from 'src/providers';
import { useGetPlotSettingsQuery } from 'src/queries/generated/plantingSites';

import PlotSettingsChangeHistory from './PlotSettingsChangeHistory';
import StratumPlotSettingsTable, { PlotPrecisionChip } from './StratumPlotSettingsTable';
import usePlotSettingsAccess from './usePlotSettingsAccess';

const PlotSettingsView = () => {
  const { plantingSiteId } = useParams<{ plantingSiteId: string }>();
  const siteId = Number(plantingSiteId);
  const { site, canView, isLoading } = usePlotSettingsAccess(siteId);
  const { currentData: settings, isError } = useGetPlotSettingsQuery(siteId, { skip: !canView });
  const { strings } = useLocalization();

  if (isLoading) {
    return <Page isLoading />;
  }

  if (!canView || !site) {
    return <Navigate replace to={APP_PATHS.OBSERVATIONS} />;
  }

  return (
    <Page
      crumbs={[
        { name: site.name, to: generatePath(APP_PATHS.PLANTING_SITES_VIEW, { plantingSiteId: String(siteId) }) },
      ]}
      title={strings.formatString(strings.ASSIGNED_PLOT_SETTINGS_FOR, site.name)}
      isLoading={!settings && !isError}
    >
      <Card flushMobile radius='8px'>
        {settings ? (
          <Box display='flex' flexDirection='column' gap={2}>
            <Message body={strings.PRECISION_CONTROLS_HOW_MANY_MONITORING_PLOTS} priority='info' type='page' />
            <Box
              alignItems='center'
              border={1}
              borderColor='TwClrBrdrTertiary'
              borderRadius={2}
              display='flex'
              flexWrap='wrap'
              gap={2}
              padding={2}
            >
              <Typography component='h2' fontWeight={600}>
                {strings.SITE_WIDE_DEFAULT}
              </Typography>
              <PlotPrecisionChip level={settings.defaultPlotPrecisionLevel} />
            </Box>
            <StratumPlotSettingsTable strata={settings.strata} />
            <PlotSettingsChangeHistory
              key={siteId}
              organizationId={site.organizationId}
              plantingSiteId={siteId}
              timeZone={site.timeZone}
            />
          </Box>
        ) : (
          <Message body={strings.SOMETHING_WENT_WRONG} priority='critical' type='page' />
        )}
      </Card>
    </Page>
  );
};

export default PlotSettingsView;
