import { type JSX, useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router';

import { Box, Container, Grid, Typography, useTheme } from '@mui/material';
import { Button, DialogBox, Textfield } from '@terraware/web-components';
import { useDeviceInfo } from '@terraware/web-components/utils';

import SelectPhotos from 'src/components/common/Photos/SelectPhotos';
import ProgressCircle from 'src/components/common/ProgressCircle/ProgressCircle';
import SpeciesSelector from 'src/components/common/SpeciesSelector';
import ThumbnailImage from 'src/components/common/ThumbnailImage';
import { API_PATHS } from 'src/constants';
import useAccession from 'src/hooks/useAccession';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { useTrackModalAbandonment } from 'src/hooks/useTrackModalAbandonment';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { useLocalization, useOrganization } from 'src/providers';
import { useDeletePhotoMutation, useUploadPhotoMutation } from 'src/queries/generated/accessionsV1';
import { useUpdateAccessionMutation } from 'src/queries/generated/accessionsV2';
import strings from 'src/strings';
import { Accession } from 'src/types/Accession';
import { getSeedBank } from 'src/utils/organization';
import useForm from 'src/utils/useForm';
import useSnackbar from 'src/utils/useSnackbar';
import { useLocationTimeZone } from 'src/utils/useTimeZoneUtils';

import { MAX_ACCESSION_PHOTOS } from '../Accession2CreateView';
import {
  Accession2Address,
  Accession2GPS,
  Accession2PlantSiteDetails,
  CollectedReceivedDate2,
  Collectors2,
} from '../properties';
import CollectionSiteName from '../properties/CollectionSiteName';

export interface Accession2EditModalProps {
  open: boolean;
  onClose: () => void;
}

const MANDATORY_FIELDS = ['speciesId', 'collectedTime'] as const;

type MandatoryField = (typeof MANDATORY_FIELDS)[number];

export default function Accession2EditModal({ open, onClose }: Accession2EditModalProps): JSX.Element | null {
  const { accessionId } = useParams<{ accessionId: string }>();
  const { accession } = useAccession(Number(accessionId));

  if (!accession) {
    return null;
  }

  return <Accession2EditModalForm accession={accession} open={open} onClose={onClose} />;
}

interface Accession2EditModalFormProps {
  open: boolean;
  accession: Accession;
  onClose: () => void;
}

function Accession2EditModalForm({ accession, open, onClose }: Accession2EditModalFormProps): JSX.Element | null {
  const { activeLocale } = useLocalization();
  const theme = useTheme();
  const { isMobile } = useDeviceInfo();
  const [record, setRecord, onChange, onChangeCallback] = useForm(accession);
  const [validateFields, setValidateFields] = useState<boolean>(false);
  const snackbar = useSnackbar();
  const { selectedOrganization } = useOrganization();
  const selectedSeedBank = selectedOrganization ? getSeedBank(selectedOrganization, record.facilityId) : undefined;
  const tz = useLocationTimeZone().get(selectedSeedBank);
  const timeZone = tz.id;
  const [collectedTimeError, setCollectedTimeError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [photoFilenames, setPhotoFilenames] = useState<string[]>([]);
  const [newPhotos, setNewPhotos] = useState<File[]>([]);
  const [photoFilenamesToRemove, setPhotoFilenamesToRemove] = useState<string[]>([]);
  const [uploadPhoto] = useUploadPhotoMutation();
  const [deletePhoto] = useDeletePhotoMutation();
  const [updateAccession] = useUpdateAccessionMutation();
  const markSubmitted = useTrackModalAbandonment('accession_edit', open);
  const trackEvent = useTrackEvent();

  const onPhotosChanged = (photosList: File[]) => {
    setNewPhotos(photosList);
  };

  const removePhoto = (photoFilename: string, index: number) => {
    const _photoFilenames = [...photoFilenames];
    _photoFilenames.splice(index, 1);
    setPhotoFilenames(_photoFilenames);

    const _photoFilenamesToRemove = [...photoFilenamesToRemove];
    _photoFilenamesToRemove.push(photoFilename);
    setPhotoFilenamesToRemove(_photoFilenamesToRemove);
  };

  const updatePhotos = useCallback(async () => {
    if (newPhotos.length) {
      await Promise.all(
        newPhotos.map((photo) =>
          uploadPhoto({ id: record.id, photoFilename: photo.name, body: { file: photo } }).unwrap()
        )
      );
      setNewPhotos([]);
    }

    if (photoFilenamesToRemove.length) {
      await Promise.all(
        photoFilenamesToRemove.map((photoFilename) => deletePhoto({ id: record.id, photoFilename }).unwrap())
      );
      setPhotoFilenamesToRemove([]);
    }
  }, [deletePhoto, newPhotos, photoFilenamesToRemove, record.id, uploadPhoto]);

  const onCollectedTimeError = (error?: string) => {
    setCollectedTimeError(error);
  };

  const hasErrors = useCallback(() => {
    const missingRequiredField = MANDATORY_FIELDS.some((field: MandatoryField) => !record || !record[field]);
    return missingRequiredField || collectedTimeError;
  }, [collectedTimeError, record]);

  useEffect(() => {
    setRecord(accession);
    setPhotoFilenames([...(accession?.photoFilenames || [])]);
  }, [accession, setRecord]);

  const onCloseHandler = useCallback(() => {
    setLoading(false);
    onClose();
  }, [onClose]);

  const saveAccession = useCallback(async () => {
    if (record) {
      try {
        if (hasErrors()) {
          setValidateFields(true);
          return;
        }
        setLoading(true);
        await updateAccession({
          id: record.id,
          updateAccessionRequestPayloadV2: record,
        }).unwrap();
        markSubmitted();
        await updatePhotos();
        onCloseHandler();
      } catch {
        trackEvent(MIXPANEL_EVENTS.SAVE_FAILED, { entity_type: 'accession' });
        snackbar.toastError();
        onCloseHandler();
      }
    }
  }, [hasErrors, markSubmitted, onCloseHandler, record, snackbar, trackEvent, updateAccession, updatePhotos]);

  return !activeLocale ? null : (
    <DialogBox
      middleButtons={[
        <Button
          disabled={loading}
          id='cancelEditAccession'
          key='button-1'
          label={strings.CANCEL}
          onClick={onCloseHandler}
          priority='secondary'
          type='passive'
        />,
        <Button
          disabled={loading}
          id='saveEditAccession'
          key='button-2'
          label={strings.SAVE}
          onClick={() => void saveAccession()}
        />,
      ]}
      onClose={() => !loading && onCloseHandler()}
      open={open}
      scrolled={true}
      size='x-large'
      skrim={true}
      title={strings.EDIT_ACCESSION_DETAIL}
    >
      {loading && (
        <Box
          sx={{
            alignItems: 'center',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <Box sx={{ margin: '40px auto' }}>
            <ProgressCircle determinate={false} />
          </Box>
        </Box>
      )}

      {!loading && (
        <Grid
          container
          spacing={2}
          size={12}
          sx={{
            textAlign: 'left',
          }}
        >
          <Grid size={12}>
            <Textfield
              id='accessionNumber'
              type='text'
              label={strings.ID}
              value={record?.accessionNumber}
              onChange={onChangeCallback('accessionNumber')}
              readonly={true}
              tooltipTitle={strings.TOOLTIP_ACCESSIONS_ID}
            />
          </Grid>
          <SpeciesSelector
            speciesId={record.speciesId}
            record={record}
            disabled={record.hasDeliveries}
            setRecord={setRecord}
            validate={validateFields}
            tooltipTitle={record.hasDeliveries ? strings.TOOLTIP_ACCESSIONS_HAS_DELIVERIES : undefined}
          />
          <CollectedReceivedDate2
            onChange={onChange}
            validate={validateFields}
            timeZone={timeZone}
            id='collectedTime'
            includeTime={true}
            onDateError={onCollectedTimeError}
            label={strings.COLLECTION_TIME_REQUIRED}
            maxDate={new Date()}
            dateError={collectedTimeError}
            value={record.collectedTime}
          />
          <Grid size={12}>
            <Collectors2 onChange={onChange} collectors={record.collectors} />
          </Grid>
          <Grid size={12}>
            <Typography>{strings.SITE_DETAIL} </Typography>
          </Grid>
          <Grid size={12}>
            <CollectionSiteName
              onChange={onChange}
              collectionSiteName={record?.collectionSiteName}
              label={strings.COLLECTION_SITE}
            />
          </Grid>

          <Grid size={12}>
            <Textfield
              id='collectionSiteLandowner'
              type='text'
              label={strings.LANDOWNER}
              value={record?.collectionSiteLandowner}
              onChange={onChangeCallback('collectionSiteLandowner')}
            />
          </Grid>
          <Accession2Address record={record} onChange={onChange} opened={true} />
          <Grid size={12}>
            <Typography>{strings.GPS_COORDINATES} </Typography>
          </Grid>
          <Grid size={12}>
            <Accession2GPS record={record} onChange={onChange} opened={true} />
          </Grid>
          <Grid size={12}>
            <Typography>{strings.PLANT_DETAIL} </Typography>
          </Grid>
          <Accession2PlantSiteDetails record={record} onChange={onChange} opened={true} />

          <Grid
            size={12}
            sx={{
              padding: theme.spacing(2, 0, 0, 2),
            }}
          >
            <Typography
              color={theme.palette.TwClrTxtSecondary}
              sx={{
                fontSize: '14px',
              }}
            >
              {strings.PHOTOS}
            </Typography>
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'row',
                flexWrap: 'wrap',
              }}
            >
              {photoFilenames?.map((photoFilename, index) => (
                <Box
                  key={index}
                  sx={{
                    border: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
                    display: 'flex',
                    height: 122,
                    marginRight: isMobile ? 2 : 3,
                    marginTop: 1,
                    position: 'relative',
                    width: 122,
                    cursor: 'pointer',
                  }}
                >
                  <Button
                    icon='iconTrashCan'
                    onClick={() => removePhoto(photoFilename, index)}
                    size='small'
                    style={{
                      backgroundColor: theme.palette.TwClrBgDanger,
                      position: 'absolute',
                      right: -10,
                      top: -10,
                    }}
                  />
                  <ThumbnailImage
                    alt={`${index}`}
                    src={`${API_PATHS.ACCESSION_PHOTO.replace('{accessionId}', String(accession.id)).replace('{photoFilename}', photoFilename)}?maxHeight=120&maxWidth=120`}
                    style={{
                      display: 'flex',
                      margin: 'auto auto',
                      maxHeight: '120px',
                      maxWidth: '120px',
                      objectFit: 'contain',
                    }}
                  />
                </Box>
              ))}
            </Box>
          </Grid>

          <Container maxWidth={false}>
            <Box sx={{ marginLeft: `-${theme.spacing(4)}`, marginRight: `-${theme.spacing(4)}` }}>
              <SelectPhotos
                onPhotosChanged={onPhotosChanged}
                multipleSelection={true}
                maxPhotos={MAX_ACCESSION_PHOTOS - (photoFilenames.length + newPhotos.length)}
              />
            </Box>
          </Container>
        </Grid>
      )}
    </DialogBox>
  );
}
