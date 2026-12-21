import { type JSX, useCallback, useMemo } from 'react';

import { Box, Grid, useTheme } from '@mui/material';

import ProjectOverviewItemCard from 'src/components/ProjectOverviewItemCard';
import Link from 'src/components/common/Link';
import OverviewItemCard from 'src/components/common/OverviewItemCard';
import { APP_PATHS } from 'src/constants';
import { useUpdateBatchMutation } from 'src/queries/generated/nurseryBatches';
import BatchTimeInStage from 'src/scenes/InventoryRouter/BatchTimeInStage';
import OverviewItemCardSubLocations from 'src/scenes/InventoryRouter/view/OverviewItemCardSubLocations';
import strings from 'src/strings';
import { Batch, getBatchAccessions } from 'src/types/Batch';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';
import useSnackbar from 'src/utils/useSnackbar';

interface BatchSummaryProps {
  batch: Batch;
}

export default function BatchSummary(props: BatchSummaryProps): JSX.Element {
  const { batch } = props;
  const { isMobile, isTablet } = useDeviceInfo();
  const snackbar = useSnackbar();
  const theme = useTheme();
  const numberFormatter = useNumberFormatter();
  const [updateBatch] = useUpdateBatchMutation();

  const accessionLinks = useMemo(() => getBatchAccessions(batch), [batch]);

  const accessionLinkContents = useMemo(
    () =>
      accessionLinks.length ? (
        <Box
          component='span'
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
          }}
        >
          {accessionLinks.map(({ accessionId, accessionNumber }, index) => {
            const hasFollowingAccession = index < accessionLinks.length - 1;

            return (
              <Box
                key={accessionId}
                component='span'
                sx={{
                  display: 'inline-flex',
                }}
              >
                <Link to={APP_PATHS.ACCESSIONS2_ITEM.replace(':accessionId', `${accessionId}`)}>
                  {accessionNumber || accessionId}
                </Link>
                {hasFollowingAccession ? (
                  <Box
                    component='span'
                    sx={{
                      whiteSpace: 'pre',
                    }}
                  >
                    {strings.LIST_SEPARATOR}
                  </Box>
                ) : null}
              </Box>
            );
          })}
        </Box>
      ) : null,
    [accessionLinks]
  );

  const onProjectUnAssign = useCallback(async () => {
    try {
      await updateBatch({
        id: batch.id,
        updateBatchRequestPayload: { ...batch, projectId: undefined },
      }).unwrap();
    } catch {
      snackbar.toastError();
    }
  }, [batch, snackbar, updateBatch]);

  const overviewItemCount = 7;
  const overviewGridSize = isMobile ? 100 : isTablet ? 50 : overviewItemCount <= 6 ? 33 : 25;
  const overviewGridFlexBasis = `calc(${overviewGridSize}% - ${
    Number.parseFloat(theme.spacing(3)) * (1 - overviewGridSize / 100)
  }px)`;

  return (
    <>
      <Grid
        container
        spacing={3}
        sx={{
          marginBottom: theme.spacing(4),
        }}
      >
        <BatchTimeInStage batch={batch} />
        <Grid
          sx={{
            flexBasis: overviewGridFlexBasis,
            flexGrow: 1,
          }}
        >
          <OverviewItemCardSubLocations batch={batch} />
        </Grid>
        <Grid
          sx={{
            flexBasis: overviewGridFlexBasis,
            flexGrow: 1,
          }}
        >
          <OverviewItemCard
            isEditable={false}
            title={strings.GERMINATION_ESTABLISHMENT_RATE}
            contents={batch.germinationRate ? numberFormatter.format(batch.germinationRate) : '%'}
          />
        </Grid>
        <Grid
          sx={{
            flexBasis: overviewGridFlexBasis,
            flexGrow: 1,
          }}
        >
          <OverviewItemCard
            isEditable={false}
            title={strings.LOSS_RATE}
            contents={batch.lossRate ? numberFormatter.format(batch.lossRate) : '%'}
          />
        </Grid>
        <Grid
          sx={{
            flexBasis: overviewGridFlexBasis,
            flexGrow: 1,
          }}
        >
          <OverviewItemCard
            isEditable={false}
            title={strings.TOTAL_WITHDRAWN}
            contents={numberFormatter.format(batch.totalWithdrawn)}
          />
        </Grid>
        <Grid
          sx={{
            flexBasis: overviewGridFlexBasis,
            flexGrow: 1,
          }}
        >
          <OverviewItemCard isEditable={false} title={strings.ACCESSION_ID} contents={accessionLinkContents} />
        </Grid>
        <Grid
          sx={{
            flexBasis: overviewGridFlexBasis,
            flexGrow: 1,
          }}
        >
          <OverviewItemCard isEditable={false} title={strings.BATCH_CREATED} contents={batch.addedDate} />
        </Grid>

        {batch && (
          <Grid
            sx={{
              flexBasis: overviewGridFlexBasis,
              flexGrow: 1,
            }}
          >
            <ProjectOverviewItemCard<Batch>
              entity={batch}
              projectAssignPayloadCreator={() => ({ batchIds: [batch.id] })}
              onUnAssign={() => void onProjectUnAssign()}
            />
          </Grid>
        )}
      </Grid>
    </>
  );
}
