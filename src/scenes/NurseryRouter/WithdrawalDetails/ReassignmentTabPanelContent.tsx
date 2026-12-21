import { type JSX, useMemo } from 'react';

import { Box, Grid, Typography, useTheme } from '@mui/material';

import OverviewItemCard from 'src/components/common/OverviewItemCard';
import { BatchPayload, DeliveryPayload, NurseryWithdrawalPayload } from 'src/queries/generated/nurseryWithdrawals';
import strings from 'src/strings';
import { Species } from 'src/types/Species';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';

import OutplantReassignmentTable from './sections/OutplantReassignmentTable';

type ReassignmentTabPanelContentProps = {
  species: Species[];
  withdrawal?: NurseryWithdrawalPayload;
  delivery?: DeliveryPayload;
  batches?: BatchPayload[];
  reassignmentDeliveries?: DeliveryPayload[];
};

export default function ReassignmentTabPanelContent({
  species,
  withdrawal,
  delivery,
  reassignmentDeliveries = [],
}: ReassignmentTabPanelContentProps): JSX.Element {
  const numberFormatter = useNumberFormatter();
  const { isMobile } = useDeviceInfo();
  const theme = useTheme();

  const combinedPlantings = useMemo(
    () =>
      [delivery, ...reassignmentDeliveries].flatMap((item) =>
        item ? item.plantings.map((planting) => ({ ...planting, plantingSiteId: item.plantingSiteId })) : []
      ),
    [delivery, reassignmentDeliveries]
  );

  const quantity = combinedPlantings
    .filter((planting) => planting.type === 'Reassignment To')
    .reduce((acc, planting) => acc + planting.numPlants, 0);

  const overviewCardData = [
    {
      title: strings.DATE,
      data: withdrawal?.withdrawnDate ?? '',
    },
    {
      title: strings.PURPOSE,
      data: strings.REASSIGNMENT,
    },
    {
      title: strings.QUANTITY,
      data: numberFormatter.format(quantity),
    },
  ];

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Typography
        sx={{
          fontSize: '20px',
          fontWeight: 600,
        }}
      >
        {strings.REASSIGNMENT}
      </Typography>
      <Grid container>
        {overviewCardData.map((item) => (
          <Grid key={item.title} size={isMobile ? 12 : 4}>
            <OverviewItemCard isEditable={false} title={item.title} contents={item.data} />
          </Grid>
        ))}
      </Grid>
      <Box
        sx={{
          marginTop: theme.spacing(3),
          minWidth: 0,
          overflowX: 'auto',
        }}
      >
        <OutplantReassignmentTable
          species={species}
          plantings={combinedPlantings}
          withdrawalNotes={withdrawal?.notes}
        />
      </Box>
    </Box>
  );
}
