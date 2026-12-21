import { type JSX, useCallback, useMemo, useState } from 'react';
import { useParams } from 'react-router';

import { Box, Typography, useTheme } from '@mui/material';
import { BusySpinner, Button } from '@terraware/web-components';

import { Crumb } from 'src/components/BreadCrumbs';
import Page from 'src/components/Page';
import SegmentControl, { SegmentOption } from 'src/components/common/SegmentControl';
import { APP_PATHS } from 'src/constants';
import useBoolean from 'src/hooks/useBoolean';
import usePlantingSite from 'src/hooks/usePlantingSite';
import { useLocalization, useOrganization } from 'src/providers';
import AddPlantingSeasonModal from 'src/scenes/NurseryRouter/PlantingSeasons/AddPlantingSeasonModal';
import { isManagerOrHigher } from 'src/utils/organization';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import useQuery from 'src/utils/useQuery';

import PlantingPlanOverview from './PlantingPlanOverview';
import PlantingPlanSeasons from './PlantingPlanSeasons';
import PlantingPlanSiteGoals from './PlantingPlanSiteGoals';

type PlantingPlanSegment = 'overview' | 'siteGoals' | 'plantingSeasons';

const SEGMENT_STORAGE_KEY = 'plantingPlanSegment';

const isSegment = (value: string | null): value is PlantingPlanSegment =>
  value === 'overview' || value === 'siteGoals' || value === 'plantingSeasons';

const readStoredSegment = (): PlantingPlanSegment => {
  const stored = sessionStorage.getItem(SEGMENT_STORAGE_KEY);
  return isSegment(stored) ? stored : 'overview';
};

const PlantingPlanDetailsView = (): JSX.Element => {
  const { strings } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const theme = useTheme();
  const { isDesktop, isMobile } = useDeviceInfo();

  const params = useParams<{ plantingSiteId: string }>();
  const plantingSiteId = Number(params.plantingSiteId);
  const { plantingSite, isLoading } = usePlantingSite(plantingSiteId);
  const query = useQuery();
  const requestedSection = query.get('section');

  const [segment, setSegment] = useState<PlantingPlanSegment>(() =>
    isSegment(requestedSection) ? requestedSection : readStoredSegment()
  );
  const [addSeasonModalOpen, , openAddSeasonModal, closeAddSeasonModal] = useBoolean(false);

  const [syncedSection, setSyncedSection] = useState(requestedSection);
  if (requestedSection !== syncedSection) {
    setSyncedSection(requestedSection);
    if (isSegment(requestedSection)) {
      setSegment(requestedSection);
    }
  }

  const selectSegment = useCallback((next: PlantingPlanSegment) => {
    setSegment(next);
    sessionStorage.setItem(SEGMENT_STORAGE_KEY, next);
  }, []);

  const crumbs = useMemo(
    (): Crumb[] => [
      { name: strings.PLANTING_PLANS, to: APP_PATHS.PLANTING_PLANS },
      {
        name: plantingSite?.name ?? '',
        to: `/${plantingSiteId}`,
      },
    ],
    [plantingSite?.name, plantingSiteId, strings.PLANTING_PLANS]
  );

  const segments = useMemo(
    (): SegmentOption<PlantingPlanSegment>[] => [
      { id: 'overview', label: strings.OVERVIEW, icon: 'iconList' },
      { id: 'siteGoals', label: strings.SITE_GOALS, icon: 'iconMyLocation' },
      { id: 'plantingSeasons', label: strings.PLANTING_SEASONS, icon: 'iconCalendar' },
    ],
    [strings]
  );

  const description = useMemo(() => {
    if (segment === 'siteGoals') {
      return strings.SITE_GOALS_DESCRIPTION;
    }
    if (segment === 'plantingSeasons') {
      return strings.MANAGE_PLANTING_SEASONS_TO_MEET_GOALS;
    }
    return strings.PLANTING_PLAN_DESCRIPTION;
  }, [segment, strings]);

  const title = useMemo(
    () =>
      plantingSite ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: theme.spacing(1), width: '100%' }}>
          <Typography
            color={theme.palette.TwClrTxt}
            sx={{
              fontSize: '14px',
              lineHeight: '20px',
            }}
          >
            {strings.PLANTING_PLAN}
          </Typography>
          <Box sx={{ alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: theme.spacing(2) }}>
            <Typography
              color={theme.palette.TwClrTxt}
              sx={{
                fontSize: '24px',
                fontWeight: 600,
              }}
            >
              {plantingSite.name}
            </Typography>
            <SegmentControl segments={segments} selected={segment} onChange={selectSegment} />
          </Box>
          <Typography
            color={theme.palette.TwClrTxt}
            sx={{
              fontSize: '14px',
              lineHeight: '20px',
            }}
          >
            {description}
          </Typography>
        </Box>
      ) : undefined,
    [description, plantingSite, segment, segments, selectSegment, strings, theme]
  );

  if (isLoading || !plantingSite) {
    return <BusySpinner withSkrim={true} />;
  }

  const showAddSeasonButton = segment === 'plantingSeasons' && isManagerOrHigher(selectedOrganization);

  const rightComponent = showAddSeasonButton ? (
    <Box
      sx={
        isDesktop
          ? undefined
          : {
              marginLeft: isMobile ? theme.spacing(-3) : 0,
              paddingTop: theme.spacing(1),
              textAlign: isMobile ? 'center' : 'right',
            }
      }
    >
      <Button
        id='addPlantingSeason'
        icon='plus'
        label={strings.ADD_PLANTING_SEASON}
        onClick={openAddSeasonModal}
        size='medium'
      />
    </Box>
  ) : undefined;

  return (
    <Page
      title={title}
      crumbs={crumbs}
      titleContainerStyle={{ marginTop: theme.spacing(2) }}
      rightComponent={rightComponent}
      leftComponentGridSize={0}
      rightComponentGridSize={showAddSeasonButton ? 3 : 0}
    >
      {addSeasonModalOpen && (
        <AddPlantingSeasonModal
          onClose={closeAddSeasonModal}
          initialPlantingSiteId={plantingSite.id}
          hidePlantingSiteSelector
        />
      )}
      {segment === 'overview' && <PlantingPlanOverview plantingSite={plantingSite} />}
      {segment === 'siteGoals' && <PlantingPlanSiteGoals plantingSite={plantingSite} />}
      {segment === 'plantingSeasons' && <PlantingPlanSeasons plantingSite={plantingSite} />}
    </Page>
  );
};

export default PlantingPlanDetailsView;
