import React, { useCallback, useState } from 'react';
import { Navigate, generatePath, useParams } from 'react-router';

import { Box, Typography } from '@mui/material';
import { Button, Message } from '@terraware/web-components';

import Page from 'src/components/Page';
import Card from 'src/components/common/Card';
import { APP_PATHS } from 'src/constants';
import { useLocalization, useOrganization } from 'src/providers';
import { useGetPlotSettingsQuery } from 'src/queries/generated/plantingSites';

import PlotPrecisionDialog from './PlotPrecisionDialog';
import StratumPlotSettingsTable, { PlotPrecisionChip } from './StratumPlotSettingsTable';
import usePlotSettingsAccess from './usePlotSettingsAccess';

const PlotSettingsView = () => {
  const { plantingSiteId } = useParams<{ plantingSiteId: string }>();
  const siteId = Number(plantingSiteId);
  const { site, canView, isLoading } = usePlotSettingsAccess(siteId);
  const { currentData: settings, isError } = useGetPlotSettingsQuery(siteId, { skip: !canView });
  const { strings } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const [editingSiteId, setEditingSiteId] = useState<number>();
  const openEditor = useCallback(() => setEditingSiteId(siteId), [siteId]);
  const closeEditor = useCallback(() => setEditingSiteId(undefined), []);
  const canEdit =
    canView &&
    selectedOrganization?.id === site?.organizationId &&
    (selectedOrganization?.role === 'Admin' || selectedOrganization?.role === 'Owner');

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
              {canEdit && (
                <Box marginLeft='auto'>
                  <Button icon='iconEdit' label={strings.EDIT_PRECISION} onClick={openEditor} priority='secondary' />
                </Box>
              )}
            </Box>
            <StratumPlotSettingsTable strata={settings.strata} />
            {canEdit && editingSiteId === siteId && (
              <PlotPrecisionDialog siteId={siteId} siteName={site.name} settings={settings} onClose={closeEditor} />
            )}
          </Box>
        ) : (
          <Message body={strings.SOMETHING_WENT_WRONG} priority='critical' type='page' />
        )}
      </Card>
    </Page>
  );
};

export default PlotSettingsView;
