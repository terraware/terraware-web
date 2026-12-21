import { type JSX, useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router';

import { Box, CircularProgress, Grid, Typography, useTheme } from '@mui/material';
import { skipToken } from '@reduxjs/toolkit/query';
import { BusySpinner, Button } from '@terraware/web-components';

import PageSnackbar from 'src/components/PageSnackbar';
import Card from 'src/components/common/Card';
import useNavigateTo from 'src/hooks/useNavigateTo';
import usePlantingSite from 'src/hooks/usePlantingSite';
import { useLocalization, useOrganization } from 'src/providers';
import { useGetPlantingSiteHistoryQuery } from 'src/queries/generated/plantingSites';
import usePlotSettingsAccess from 'src/scenes/ObservationsRouterV2/PlotSettings/usePlotSettingsAccess';
import SimplePlantingSiteMap from 'src/scenes/PlantsDashboardRouter/components/SimplePlantingSiteMap';
import { getMediumDate } from 'src/utils/dateFormatter';
import { isAdmin } from 'src/utils/organization';

import DeletePlantingSiteModal from '../edit/DeletePlantingSiteModal';
import PlantingSiteDetailsCard from './PlantingSiteDetailsCard';
import PlantingSiteDetailsHeader from './PlantingSiteDetailsHeader';
import PlantingSiteHistoryCard from './PlantingSiteHistoryCard';
import PlantingSiteMapDownload from './PlantingSiteMapDownload';
import PlantingSiteMapV2 from './PlantingSiteMapV2';

export default function PlantingSiteView(): JSX.Element {
  const params = useParams<{ plantingSiteId: string }>();
  const plantingSiteId = Number(params.plantingSiteId);
  return <PlantingSiteDetails key={plantingSiteId} plantingSiteId={plantingSiteId} />;
}

const PlantingSiteDetails = ({ plantingSiteId }: { plantingSiteId: number }): JSX.Element => {
  const theme = useTheme();
  const { activeLocale, strings } = useLocalization();
  const [deleteModalOpen, setDeleteModalOpen] = useState<boolean>(false);
  const [selectedVersion, setSelectedVersion] = useState<{ historyId: number; date: string }>();
  const boundaryCardRef = useRef<HTMLDivElement>(null);

  const { plantingSite, isLoading } = usePlantingSite(plantingSiteId);
  const { canView: canViewPlotSettings } = usePlotSettingsAccess(plantingSiteId);
  const { currentData: historyData, isFetching: historyLoading } = useGetPlantingSiteHistoryQuery(
    selectedVersion ? { id: plantingSiteId, historyId: selectedVersion.historyId } : skipToken
  );
  const snapshot = historyData?.site;
  const { selectedOrganization } = useOrganization();
  const { goToPlantingSiteEdit } = useNavigateTo();

  const openModal = useCallback(() => setDeleteModalOpen(true), []);
  const closeModal = useCallback(() => setDeleteModalOpen(false), []);
  const viewVersion = useCallback((historyId: number, date: string) => setSelectedVersion({ historyId, date }), []);
  const viewCurrent = useCallback(() => setSelectedVersion(undefined), []);
  const onEditBoundary = useCallback(
    () => goToPlantingSiteEdit(plantingSiteId),
    [goToPlantingSiteEdit, plantingSiteId]
  );

  useEffect(() => {
    if (selectedVersion) {
      boundaryCardRef.current?.scrollIntoView?.({ block: 'start' });
    }
  }, [selectedVersion]);

  if (isLoading || !plantingSite) {
    return <BusySpinner withSkrim={true} />;
  }

  return (
    <>
      {deleteModalOpen && plantingSite && (
        <DeletePlantingSiteModal plantingSiteId={plantingSite.id} onClose={closeModal} />
      )}
      <Box sx={{ display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
        <PlantingSiteDetailsHeader
          canViewPlotSettings={canViewPlotSettings}
          onDelete={openModal}
          plantingSite={plantingSite}
        />
        <Grid size={12}>
          <PageSnackbar />
        </Grid>
        <Box
          sx={{
            marginTop: theme.spacing(3),
          }}
        >
          <PlantingSiteDetailsCard key={plantingSite.id} plantingSite={plantingSite} />
        </Box>
        {(plantingSite.boundary || selectedVersion) && (
          <Box
            ref={boundaryCardRef}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              flexGrow: 1,
              scrollMarginTop: '96px',
            }}
          >
            <Card
              flushMobile
              radius={theme.spacing(1)}
              rightComponent={
                selectedVersion ? (
                  <Button label={strings.BACK_TO_CURRENT} onClick={viewCurrent} priority='secondary' />
                ) : (
                  <Box
                    sx={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 1,
                    }}
                  >
                    <PlantingSiteMapDownload plantingSiteId={plantingSite.id} map={plantingSite} />
                    {isAdmin(selectedOrganization) && !!plantingSite.strata?.length && (
                      <Button
                        icon='iconEdit'
                        id='edit-site-boundary'
                        label={strings.EDIT_SITE_BOUNDARY}
                        onClick={onEditBoundary}
                        priority='secondary'
                        size='medium'
                        type='passive'
                      />
                    )}
                  </Box>
                )
              }
              style={{
                flexGrow: 1,
                display: 'flex',
                flexDirection: 'column',
                marginTop: theme.spacing(2.5),
              }}
              title={
                selectedVersion
                  ? strings
                      .formatString(
                        strings.SITE_BOUNDARY_DATE,
                        getMediumDate(snapshot?.createdTime ?? selectedVersion.date, activeLocale)
                      )
                      .toString()
                  : strings.SITE_BOUNDARY
              }
            >
              {selectedVersion ? (
                snapshot?.boundary.coordinates.length ? (
                  <PlantingSiteMapV2 key={snapshot.id} plantingSiteId={plantingSite.id} snapshot={snapshot} />
                ) : historyLoading ? (
                  <CircularProgress />
                ) : (
                  <Typography role='alert'>{strings.GENERIC_ERROR}</Typography>
                )
              ) : plantingSite.strata ? (
                <PlantingSiteMapV2 plantingSiteId={plantingSite.id} />
              ) : (
                <Box
                  sx={{
                    display: 'flex',
                    flexGrow: 1,
                  }}
                >
                  <SimplePlantingSiteMap plantingSiteId={plantingSite.id} />
                </Box>
              )}
            </Card>
          </Box>
        )}
        <PlantingSiteHistoryCard plantingSiteId={plantingSite.id} onView={viewVersion} />
      </Box>
    </>
  );
};
