import { type JSX, useState } from 'react';

import { Box, Grid, useTheme } from '@mui/material';

import AddLink from 'src/components/common/AddLink';
import Textfield from 'src/components/common/Textfield/Textfield';
import { CreateAccessionRequestPayloadV2Write } from 'src/queries/generated/accessionsV2';
import strings from 'src/strings';
import useDeviceInfo from 'src/utils/useDeviceInfo';

import { CollectionSource } from './index';

type Accession2PlantSiteDetailsProps = {
  record: CreateAccessionRequestPayloadV2Write;
  onChange: (id: string, value?: any) => void;
  opened?: boolean;
};

export default function Accession2PlantSiteDetails(props: Accession2PlantSiteDetailsProps): JSX.Element {
  const { record, onChange, opened } = props;
  const [isOpen, setIsOpen] = useState<boolean>(opened || false);
  const { isMobile } = useDeviceInfo();
  const theme = useTheme();

  if (!isOpen) {
    return (
      <Grid
        size={12}
        sx={{
          marginTop: theme.spacing(2),
        }}
      >
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'flex-start',
          }}
        >
          <AddLink
            id='addPlantSiteDescription'
            onClick={() => setIsOpen(true)}
            large={true}
            text={strings.ADD_PLANT_SITE_DESCRIPTION}
          />
        </Box>
      </Grid>
    );
  }

  return (
    <Grid
      size={12}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        marginTop: theme.spacing(2),
      }}
    >
      <Grid size={12}>
        <CollectionSource
          id='collectionSource'
          label={strings.COLLECTION_SOURCE}
          placeholder={strings.SELECT}
          selectedValue={record.collectionSource}
          onChange={(value) => onChange('collectionSource', value)}
        />
      </Grid>
      <Grid
        size={12}
        sx={{
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          marginTop: theme.spacing(2),
        }}
      >
        <Grid sx={{ marginRight: isMobile ? 0 : theme.spacing(2) }} size={isMobile ? 12 : 7}>
          <Textfield
            id='plantsCollectedFrom'
            value={record.plantsCollectedFrom}
            onChange={(value) => onChange('plantsCollectedFrom', value)}
            type='number'
            min={0}
            label={strings.NUMBER_PLANTS_COLLECTED_FROM}
          />
        </Grid>
        <Grid sx={{ marginTop: isMobile ? theme.spacing(2) : 0 }} size={isMobile ? 12 : 5}>
          <Textfield
            id='plantId'
            value={record.plantId}
            onChange={(value) => onChange('plantId', value)}
            type='text'
            label={strings.PLANT_ID_IF_APPLICABLE}
            tooltipTitle={strings.TOOLTIP_ACCESSIONS_ADD_PLANT_ID}
          />
        </Grid>
      </Grid>
      <Grid sx={{ marginTop: theme.spacing(2) }} size={12}>
        <Textfield
          id='notes'
          value={record.notes}
          onChange={(value) => onChange('notes', value)}
          type='textarea'
          label={strings.PLANT_DESCRIPTION}
        />
      </Grid>
    </Grid>
  );
}
