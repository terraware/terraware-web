import { type JSX } from 'react';
import { useParams } from 'react-router';

import { Box, Typography, useTheme } from '@mui/material';
import { Button, DialogBox } from '@terraware/web-components';

import useAccession from 'src/hooks/useAccession';
import { useUpdateAccessionMutation } from 'src/queries/generated/accessionsV2';
import strings from 'src/strings';
import { ViabilityTest } from 'src/types/Accession';
import useSnackbar from 'src/utils/useSnackbar';

import { getCutTestViabilityPercent } from './utils';

export interface ViabilityResultModalProps {
  open: boolean;
  onClose: () => void;
  viabilityTest: ViabilityTest;
}

export default function ViabilityResultModal(props: ViabilityResultModalProps): JSX.Element {
  const { onClose, open, viabilityTest } = props;
  const theme = useTheme();
  const { accessionId } = useParams<{ accessionId: string }>();
  const { accession } = useAccession(Number(accessionId));

  const snackbar = useSnackbar();
  const [updateAccession] = useUpdateAccessionMutation();

  const saveResult = async () => {
    if (accession) {
      const newAccession = { ...accession, viabilityPercent: getViabilityPercent() };
      try {
        await updateAccession({
          id: newAccession.id,
          updateAccessionRequestPayloadV2: newAccession,
        }).unwrap();
        onClose();
      } catch {
        snackbar.toastError();
      }
    }
  };

  const getViabilityPercent = () => {
    if (viabilityTest?.testType === 'Cut') {
      return getCutTestViabilityPercent(viabilityTest);
    }

    let sum = 0;
    viabilityTest?.testResults?.forEach((tr) => {
      sum = sum + Number(tr.seedsGerminated);
    });
    const result = (sum / Number(viabilityTest.seedsTested)) * 100;
    // eslint-disable-next-line no-bitwise
    return isNaN(result) ? 0 : ~~result;
  };

  return (
    <DialogBox
      onClose={onClose}
      open={open}
      title={strings.VIABILITY_TEST}
      size='large'
      middleButtons={[
        <Button
          id='cancelViabilityResult'
          label={strings.CANCEL}
          type='passive'
          onClick={onClose}
          priority='secondary'
          key='button-1'
        />,
        <Button
          id='saveViabilityResult'
          onClick={() => void saveResult()}
          label={strings.APPLY_RESULT}
          key='button-2'
        />,
      ]}
      scrolled={true}
    >
      <Box
        sx={{
          padding: 3,
        }}
      >
        <Typography color={theme.palette.TwClrTxtSecondary}>{strings.VIABILITY_RESULT}</Typography>
        <Typography
          sx={{
            fontSize: '24px',
          }}
        >
          {getViabilityPercent()}%
        </Typography>
      </Box>

      <Typography
        sx={{
          marginBottom: 3,
        }}
      >
        {strings.APPLY_RESULT_QUESTION}
      </Typography>
    </DialogBox>
  );
}
