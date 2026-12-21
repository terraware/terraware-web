import { type JSX, useEffect } from 'react';

import { Box, Typography, useTheme } from '@mui/material';
import DialogBox from '@terraware/web-components/components/DialogBox/DialogBox';

import Button from 'src/components/common/button/Button';
import { useLocalization } from 'src/providers';
import { PlantingDateRequestRow } from 'src/queries/search/plantingDateRequests';

import { RequestedSpeciesTable, useRequestedSpecies } from './RequestedSpeciesTable';
import { useRequestedSpeciesSubtitle } from './requestedSpeciesSubtitle';

type RequestedSpeciesModalProps = {
  open: boolean;
  onClose: () => void;
  onWithdrawClick: () => void;
  request: PlantingDateRequestRow;
};

const RequestedSpeciesModal = ({
  open,
  onClose,
  onWithdrawClick,
  request,
}: RequestedSpeciesModalProps): JSX.Element => {
  const theme = useTheme();
  const { strings } = useLocalization();
  const { species, remainingPlants } = useRequestedSpecies(request);
  const subtitle = useRequestedSpeciesSubtitle(request);

  useEffect(() => {
    if (!open) {
      return;
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [onClose, open]);

  return (
    <Box
      sx={{
        '& .dialog-box--body': { display: 'flex', flexDirection: 'column', minHeight: 0 },
        '& .dialog-box--boundary': { display: 'flex', flexDirection: 'column', minHeight: '200px' },
      }}
    >
      <DialogBox
        onClose={onClose}
        open={open}
        title={strings.VIEW_SPECIES_QUANTITIES}
        size='x-large'
        scrolled={true}
        skrim={true}
        middleButtons={[
          <Button
            key='close-requested-species'
            id='closeRequestedSpecies'
            label={strings.CLOSE}
            priority='secondary'
            type='passive'
            onClick={onClose}
            size='medium'
          />,
          <Button
            key='withdraw-requested-species'
            id='withdrawRequestedSpecies'
            label={strings.WITHDRAW}
            onClick={onWithdrawClick}
            size='medium'
          />,
        ]}
      >
        <Box
          sx={{
            textAlign: 'left',
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
          }}
        >
          <Typography
            color={theme.palette.TwClrTxtSecondary}
            sx={{
              fontSize: '14px',
            }}
          >
            {subtitle}
          </Typography>

          <Box
            sx={{
              marginTop: theme.spacing(2),
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
            }}
          >
            <RequestedSpeciesTable
              species={species}
              requestedPlants={request.requestedPlants}
              withdrawnPlants={request.withdrawnPlants}
              remainingPlants={remainingPlants}
              status={request.status}
            />
          </Box>
        </Box>
      </DialogBox>
    </Box>
  );
};

export default RequestedSpeciesModal;
