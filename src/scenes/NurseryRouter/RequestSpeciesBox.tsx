import { type JSX } from 'react';

import { Box, Typography, useTheme } from '@mui/material';

import TextField from 'src/components/common/Textfield/Textfield';
import { useLocalization } from 'src/providers';
import { BatchForWithdraw } from 'src/queries/search/batchesForWithdraw';
import { PlantingDateRequestSubstratumSpecies } from 'src/queries/search/plantingDateRequests';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';

const batchGridTemplateColumns = '2fr 1fr 1fr 1fr';
const withdrawColumnSx = { gridColumn: 4 };
const withdrawInputSx = { gridColumn: 4, justifySelf: 'end', width: '100px' };

type RequestSpeciesBoxProps = {
  species: PlantingDateRequestSubstratumSpecies;
  substratumId: number;
  batches: BatchForWithdraw[];
  withdrawByBatchSubstratum: Record<string, number>;
  totalByBatch: Map<number, number>;
  setWithdrawByBatchSubstratum: (updater: (prev: Record<string, number>) => Record<string, number>) => void;
  cellKey: (batchId: number, substratumId: number) => string;
};

const RequestSpeciesBox = ({
  species,
  substratumId,
  batches,
  withdrawByBatchSubstratum,
  totalByBatch,
  setWithdrawByBatchSubstratum,
  cellKey,
}: RequestSpeciesBoxProps): JSX.Element => {
  const theme = useTheme();
  const { strings } = useLocalization();
  const { format } = useNumberFormatter();

  return (
    <Box sx={{ border: `1px solid ${theme.palette.TwClrBrdrTertiary}` }}>
      <Box
        sx={{
          padding: theme.spacing(1.5, 2),
          backgroundColor: theme.palette.TwClrBgSecondary,
          borderBottom: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <Typography
          sx={{
            fontSize: '16px',
            fontWeight: 400,
            textAlign: 'left',
          }}
        >
          {species.scientificName}
          {species.commonName ? ` (${species.commonName})` : ''}
        </Typography>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            backgroundColor: theme.palette.TwClrBaseWhite,
            borderRadius: theme.spacing(1),
            padding: theme.spacing(0, 1),
          }}
        >
          <Typography
            noWrap
            sx={{
              fontSize: '14px',
              fontWeight: 600,
              paddingRight: 1,
            }}
          >
            {strings.REMAINING_TO_WITHDRAW}:
          </Typography>
          <Typography
            sx={{
              fontSize: '16px',
              fontWeight: 600,
            }}
          >
            {format(Math.max(0, species.quantity - species.withdrawnQuantity))}
          </Typography>
        </Box>
      </Box>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: batchGridTemplateColumns,
          gap: theme.spacing(1),
          padding: theme.spacing(1, 2),
          backgroundColor: theme.palette.TwClrBgSecondary,
        }}
      >
        <Typography
          sx={{
            fontSize: '14px',
            fontWeight: 600,
            textAlign: 'left',
          }}
        >
          {strings.SEEDLING_BATCH}
        </Typography>
        <Typography
          sx={{
            fontSize: '14px',
            fontWeight: 600,
            textAlign: 'right',
          }}
        >
          {strings.READY_TO_PLANT}
        </Typography>
        <Typography
          sx={[
            {
              fontSize: '14px',
              fontWeight: 600,
              textAlign: 'right',
            },
            ...(Array.isArray(withdrawColumnSx) ? withdrawColumnSx : [withdrawColumnSx]),
          ]}
        >
          {strings.WITHDRAW}
        </Typography>
      </Box>
      {batches.length === 0 ? (
        <Box
          sx={{
            padding: theme.spacing(2),
          }}
        >
          <Typography
            color={theme.palette.TwClrTxtSecondary}
            sx={{
              fontSize: '14px',
            }}
          >
            -
          </Typography>
        </Box>
      ) : (
        batches.map((batch) => {
          const key = cellKey(batch.batchId, substratumId);
          const value = withdrawByBatchSubstratum[key] ?? 0;
          const batchTotal = totalByBatch.get(batch.batchId) ?? 0;
          const exceeds = batchTotal > batch.readyQuantity;
          return (
            <Box
              key={batch.batchId}
              sx={{
                display: 'grid',
                gridTemplateColumns: batchGridTemplateColumns,
                gap: theme.spacing(1),
                alignItems: 'center',
                padding: theme.spacing(1, 2),
              }}
            >
              <Typography
                sx={{
                  fontSize: '16px',
                  textAlign: 'left',
                }}
              >
                {batch.batchNumber}
              </Typography>
              <Typography
                sx={{
                  fontSize: '16px',
                  textAlign: 'right',
                }}
              >
                {format(batch.readyQuantity)}
              </Typography>
              <Box sx={withdrawInputSx}>
                <TextField
                  id={`withdraw-${batch.batchId}-${substratumId}`}
                  type='number'
                  label=''
                  value={value === 0 ? '' : value.toString()}
                  onChange={(v) =>
                    setWithdrawByBatchSubstratum((prev) => ({
                      ...prev,
                      [key]: Math.max(0, Number(v ?? 0)),
                    }))
                  }
                  min={0}
                  max={batch.readyQuantity}
                  errorText={
                    exceeds
                      ? strings.formatString(strings.EXCEEDS_READY_TO_PLANT, batchTotal, batch.readyQuantity).toString()
                      : ''
                  }
                />
              </Box>
            </Box>
          );
        })
      )}
    </Box>
  );
};

export default RequestSpeciesBox;
