import { type JSX, useCallback, useEffect, useMemo, useState } from 'react';

import { Box, Container, Divider, Grid, Typography, useTheme } from '@mui/material';
import { Button, DialogBox, Dropdown, Textfield } from '@terraware/web-components';
import { useDeviceInfo } from '@terraware/web-components/utils';
import getDateDisplayValue from '@terraware/web-components/utils/date';

import DatePicker from 'src/components/common/DatePicker';
import SelectPhotos from 'src/components/common/Photos/SelectPhotos';
import ThumbnailImage from 'src/components/common/ThumbnailImage';
import { API_PATHS } from 'src/constants';
import { useSaveBatch } from 'src/hooks/batches/useSaveBatch';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { useTrackModalAbandonment } from 'src/hooks/useTrackModalAbandonment';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { useLocalization, useOrganization } from 'src/providers/hooks';
import {
  useCreateBatchPhotoMutation,
  useDeleteBatchPhotoMutation,
  useListBatchPhotosQuery,
} from 'src/queries/generated/nurseryBatches';
import {
  batchSubstrateEnumToLocalized,
  batchSubstrateLocalizedToEnum,
  nurserySubstratesLocalized,
  treatments,
} from 'src/types/Accession';
import { Batch, BatchPhoto } from 'src/types/Batch';
import { Facility } from 'src/types/Facility';
import { isNumber } from 'src/types/utils';
import { getNurseryById } from 'src/utils/organization';
import useForm from 'src/utils/useForm';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';
import useSnackbar from 'src/utils/useSnackbar';
import { useLocationTimeZone } from 'src/utils/useTimeZoneUtils';

export interface BatchDetailsModalProps {
  batch: Batch;
  onClose: () => void;
}

type BatchPhotoWithUrl = BatchPhoto & { url: string };

export default function BatchDetailsModal({ batch, onClose }: BatchDetailsModalProps): JSX.Element | null {
  const { strings } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const numberFormatter = useNumberFormatter();
  const snackbar = useSnackbar();
  const trackEvent = useTrackEvent();
  const saveBatch = useSaveBatch();
  const markSubmitted = useTrackModalAbandonment('batch_details_edit', true);
  const theme = useTheme();
  const { isMobile } = useDeviceInfo();

  const [record, setRecord, onChange, onChangeCallback] = useForm(batch);
  const [validateFields, setValidateFields] = useState<boolean>(false);
  const [quantityNotes, setQuantityNotes] = useState<string>('');
  const totalQuantity = useMemo(() => {
    if (record) {
      const activeGrowthQuantity = record?.activeGrowthQuantity ?? 0;
      const hardeningOffQuantity = record?.hardeningOffQuantity ?? 0;
      const readyQuantity = record?.readyQuantity ?? 0;
      return +activeGrowthQuantity + +hardeningOffQuantity + +readyQuantity;
    }
    return 0;
  }, [record]);
  const [newPhotos, setNewPhotos] = useState<File[]>([]);
  const [photoIdsToRemove, setPhotoIdsToRemove] = useState<number[]>([]);
  const [facility, setFacility] = useState<Facility>();
  const tz = useLocationTimeZone().get(facility);
  const timeZone = tz.id;

  const { currentData: batchPhotos, isError: batchPhotosError } = useListBatchPhotosQuery(batch.id);
  const [createBatchPhoto] = useCreateBatchPhotoMutation();
  const [deleteBatchPhoto] = useDeleteBatchPhotoMutation();

  // Removals are only applied on save, so the removed ids are filtered out of the fetched list until then
  const photos = useMemo(
    (): BatchPhotoWithUrl[] =>
      (batchPhotos?.photos ?? [])
        .filter((photo) => !photoIdsToRemove.includes(photo.id))
        .map((photo) => ({
          ...photo,
          url: API_PATHS.NURSERY_BATCH_PHOTO.replace('{batchId}', batch.id.toString()).replace(
            '{photoId}',
            photo.id.toString()
          ),
        })),
    [batchPhotos, batch.id, photoIdsToRemove]
  );

  const onPhotosChanged = useCallback(
    (photosList: File[]) => {
      setNewPhotos(photosList);
    },
    [setNewPhotos]
  );

  useEffect(() => {
    if (batchPhotosError) {
      snackbar.toastError();
    }
  }, [batchPhotosError, snackbar]);

  useEffect(() => {
    if (record?.facilityId && selectedOrganization) {
      const newFacility = getNurseryById(selectedOrganization, record.facilityId);
      if (newFacility.id.toString() !== facility?.id.toString()) {
        setFacility(newFacility);
      }
    }
  }, [record?.facilityId, selectedOrganization, facility?.id]);

  useEffect(() => {
    if (selectedOrganization) {
      const foundFacility = selectedOrganization.facilities?.find(
        (f) => f.id.toString() === batch?.facilityId.toString()
      );
      if (foundFacility) {
        setFacility(foundFacility);
      }
    }
  }, [batch, setRecord, selectedOrganization]);

  const MANDATORY_FIELDS = useMemo(
    () =>
      ['germinatingQuantity', 'activeGrowthQuantity', 'hardeningOffQuantity', 'readyQuantity', 'addedDate'] as const,
    []
  );
  type MandatoryField = (typeof MANDATORY_FIELDS)[number];

  const quantityChanged = useMemo(
    () =>
      !!record &&
      (record.germinatingQuantity !== batch.germinatingQuantity ||
        record.activeGrowthQuantity !== batch.activeGrowthQuantity ||
        record.hardeningOffQuantity !== batch.hardeningOffQuantity ||
        record.readyQuantity !== batch.readyQuantity),
    [record, batch]
  );

  const hasErrors = useCallback(() => {
    if (record) {
      const missingMandatory = MANDATORY_FIELDS.some(
        (field: MandatoryField) => record[field] === '' || record[field] === undefined
      );
      const missingQuantityNotes = quantityChanged && !quantityNotes.trim();
      return missingMandatory || missingQuantityNotes;
    }
    return true;
  }, [MANDATORY_FIELDS, record, quantityChanged, quantityNotes]);

  const updatePhotos = useCallback(async () => {
    try {
      await Promise.all(newPhotos.map((file) => createBatchPhoto({ batchId: batch.id, body: { file } }).unwrap()));
      setNewPhotos([]);
      await Promise.all(photoIdsToRemove.map((photoId) => deleteBatchPhoto({ batchId: batch.id, photoId }).unwrap()));
      setPhotoIdsToRemove([]);
    } catch {
      snackbar.toastError(strings.GENERIC_ERROR);
    }
  }, [batch.id, createBatchPhoto, deleteBatchPhoto, newPhotos, photoIdsToRemove, snackbar, strings.GENERIC_ERROR]);

  const onCloseHandler = useCallback(() => {
    setValidateFields(false);
    onClose();
  }, [onClose, setValidateFields]);

  const submitBatch = useCallback(async () => {
    if (!record) {
      return;
    }

    if (hasErrors()) {
      setValidateFields(true);
      return;
    }

    const batchChanged = batch !== record;
    const photosChanged = newPhotos.length > 0 || photoIdsToRemove.length > 0;

    if (!batchChanged && !photosChanged) {
      onCloseHandler();
      return;
    }

    if (batchChanged) {
      if (!selectedOrganization) {
        return;
      }

      const savedBatch = await saveBatch({
        batch: record,
        organizationId: selectedOrganization.id,
        quantityNotes: quantityNotes.trim() || undefined,
      });

      if (!savedBatch) {
        snackbar.toastError();
        return;
      }

      trackEvent(MIXPANEL_EVENTS.BATCH_QUANTITY_EDITED);
    }

    markSubmitted();
    if (photosChanged) {
      await updatePhotos();
    }
    onCloseHandler();
  }, [
    record,
    hasErrors,
    updatePhotos,
    onCloseHandler,
    saveBatch,
    selectedOrganization,
    snackbar,
    trackEvent,
    markSubmitted,
    batch,
    newPhotos,
    photoIdsToRemove,
    quantityNotes,
  ]);

  const onChangeQuantityNotes = useCallback((value: unknown) => {
    setQuantityNotes(value as string);
  }, []);

  const handleSaveBatch = useCallback(() => {
    void submitBatch();
  }, [submitBatch]);

  const changeDate = useCallback(
    (id: string, value?: Date | null) => {
      const date = value ? getDateDisplayValue(value.getTime(), tz.id) : null;
      onChange(id, date);
    },
    [tz.id, onChange]
  );

  const handleSeedsSownDateChange = useCallback(
    (value?: Date | null) => {
      changeDate('seedsSownDate', value);
    },
    [changeDate]
  );

  const handleGerminationStartedDateChange = useCallback(
    (value?: Date | null) => {
      changeDate('germinationStartedDate', value);
    },
    [changeDate]
  );

  const handleReadyByDateChange = useCallback(
    (value?: Date | null) => {
      changeDate('readyByDate', value);
    },
    [changeDate]
  );

  const handleSubstrateChange = useCallback(
    (value: unknown) => {
      onChange('substrate', batchSubstrateLocalizedToEnum(value as string));
    },
    [onChange]
  );

  const handleRemovePhoto = useCallback((photoId: number) => {
    setPhotoIdsToRemove((currentIds) => [...currentIds, photoId]);
  }, []);

  const gridSize = useMemo(() => (isMobile ? 12 : 6), [isMobile]);

  const paddingSeparator = useMemo(() => (isMobile ? 0 : 1.5), [isMobile]);

  const marginTop = {
    marginTop: theme.spacing(0),
  };

  return record ? (
    <DialogBox
      onClose={onCloseHandler}
      open={true}
      title={strings.EDIT_BATCH_DETAILS}
      size='medium'
      middleButtons={[
        <Button
          id='cancelBatchDetails'
          label={strings.CANCEL}
          type='passive'
          onClick={onCloseHandler}
          priority='secondary'
          key='button-1'
        />,
        <Button id='saveBatchDetails' onClick={handleSaveBatch} label={strings.SAVE} key='button-2' />,
      ]}
      scrolled={true}
    >
      <Grid
        container
        spacing={2}
        sx={{
          textAlign: 'left',
        }}
      >
        <Grid
          size={gridSize}
          sx={[
            {
              paddingLeft: paddingSeparator,
            },
            ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
          ]}
        >
          <DatePicker
            id='seedsSownDate'
            label={strings.SEEDS_SOWN_DATE}
            aria-label={strings.SEEDS_SOWN_DATE}
            value={record.seedsSownDate}
            onChange={handleSeedsSownDateChange}
            defaultTimeZone={timeZone}
          />
        </Grid>
        <Grid sx={marginTop} size={gridSize} />
        <Grid sx={marginTop} size={gridSize}>
          <Textfield
            id='germinatingQuantity'
            value={record.germinatingQuantity}
            onChange={onChangeCallback('germinatingQuantity')}
            type='number'
            label={strings.GERMINATION_ESTABLISHMENT_QUANTITY_REQUIRED}
            tooltipTitle={strings.TOOLTIP_GERMINATION_ESTABLISHMENT_QUANTITY}
            errorText={validateFields && !isNumber(record?.germinatingQuantity) ? strings.REQUIRED_FIELD : ''}
            min={0}
          />
        </Grid>
        <Grid
          size={gridSize}
          sx={[
            {
              paddingLeft: paddingSeparator,
            },
            ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
          ]}
        >
          <DatePicker
            id='germinationStartedDate'
            label={strings.GERMINATION_ESTABLISHMENT_STARTED_DATE}
            aria-label={strings.GERMINATION_ESTABLISHMENT_STARTED_DATE}
            value={record.germinationStartedDate}
            onChange={handleGerminationStartedDateChange}
            defaultTimeZone={timeZone}
          />
        </Grid>
        <Grid
          size={gridSize}
          sx={[
            {
              paddingRight: paddingSeparator,
            },
            ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
          ]}
        >
          <Textfield
            id='activeGrowthQuantity'
            value={record.activeGrowthQuantity}
            onChange={onChangeCallback('activeGrowthQuantity')}
            type='number'
            label={strings.ACTIVE_GROWTH_QUANTITY_REQUIRED}
            tooltipTitle={strings.TOOLTIP_ACTIVE_GROWTH_QUANTITY}
            errorText={validateFields && !isNumber(record?.activeGrowthQuantity) ? strings.REQUIRED_FIELD : ''}
            min={0}
          />
        </Grid>
        <Grid
          size={gridSize}
          sx={[
            {
              paddingLeft: paddingSeparator,
            },
            ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
          ]}
        >
          <DatePicker
            id='readyByDate'
            label={strings.ESTIMATED_READY_DATE}
            aria-label={strings.ESTIMATED_READY_DATE}
            value={record.readyByDate}
            onChange={handleReadyByDateChange}
            defaultTimeZone={timeZone}
          />
        </Grid>

        <Grid
          size={gridSize}
          sx={[
            {
              paddingRight: paddingSeparator,
            },
            ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
          ]}
        >
          <Textfield
            id='hardeningOffQuantity'
            value={record.hardeningOffQuantity}
            onChange={onChangeCallback('hardeningOffQuantity')}
            type='number'
            label={strings.HARDENING_OFF_QUANTITY_REQUIRED}
            tooltipTitle={strings.TOOLTIP_HARDENING_OFF_QUANTITY}
            errorText={validateFields && !isNumber(record?.hardeningOffQuantity) ? strings.REQUIRED_FIELD : ''}
            min={0}
          />
        </Grid>

        <Grid
          size={gridSize}
          sx={[
            {
              paddingLeft: paddingSeparator,
            },
            ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
          ]}
        />

        <Grid
          size={gridSize}
          sx={[
            {
              paddingRight: paddingSeparator,
            },
            ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
          ]}
        >
          <Textfield
            id='readyQuantity'
            value={record.readyQuantity}
            onChange={onChangeCallback('readyQuantity')}
            type='number'
            label={strings.READY_TO_PLANT_QUANTITY_REQUIRED}
            tooltipTitle={strings.TOOLTIP_READY_TO_PLANT_QUANTITY}
            errorText={validateFields && !isNumber(record?.readyQuantity) ? strings.REQUIRED_FIELD : ''}
            min={0}
          />
        </Grid>

        <Grid
          size={gridSize}
          sx={[
            {
              paddingLeft: paddingSeparator,
            },
            ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
          ]}
        />
        <Grid
          size={gridSize}
          sx={[
            {
              paddingRight: paddingSeparator,
            },
            ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
          ]}
        >
          <Textfield
            id='totalQuantity'
            value={numberFormatter.format(totalQuantity)}
            type='text'
            label={strings.TOTAL_QUANTITY}
            display={true}
            tooltipTitle={strings.TOOLTIP_TOTAL_QUANTITY}
          />
        </Grid>
        <Grid
          size={12}
          sx={[
            {
              paddingRight: paddingSeparator,
            },
            ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
          ]}
        >
          <Textfield
            id='quantityNotes'
            value={quantityNotes}
            onChange={onChangeQuantityNotes}
            type='textarea'
            label={strings.QUANTITY_NOTES}
            errorText={validateFields && quantityChanged && !quantityNotes.trim() ? strings.REQUIRED_FIELD : ''}
            placeholder={strings.REMAINING_QUANTITY_NOTES_PLACEHOLDER}
            required
          />
        </Grid>
        <Grid sx={marginTop} size={12}>
          <Divider />
        </Grid>

        <Grid
          size={gridSize}
          sx={{
            padding: theme.spacing(2, 0, 0, 2),
          }}
        >
          <Dropdown
            id='substrate'
            label={strings.SUBSTRATE}
            selectedValue={batchSubstrateEnumToLocalized(record.substrate)}
            options={nurserySubstratesLocalized()}
            onChange={handleSubstrateChange}
            fullWidth={true}
          />
        </Grid>
        <Grid
          size={gridSize}
          sx={{
            padding: theme.spacing(2, 0, 0, 2),
            alignSelf: 'flex-end',
          }}
        >
          {record.substrate === 'Other' && (
            <Textfield
              preserveNewlines={true}
              id='substrateNotes'
              value={record.substrateNotes}
              type='text'
              label=''
              onChange={onChangeCallback('substrateNotes')}
            />
          )}
        </Grid>
        <Grid
          size={gridSize}
          sx={{
            padding: theme.spacing(2, 0, 0, 2),
          }}
        >
          <Dropdown
            id='treatment'
            label={strings.TREATMENT}
            selectedValue={record.treatment}
            options={treatments()}
            onChange={onChangeCallback('treatment')}
            fullWidth={true}
          />
        </Grid>
        <Grid
          size={gridSize}
          sx={{
            padding: theme.spacing(2, 0, 0, 2),
            alignSelf: 'flex-end',
          }}
        >
          {record.treatment === 'Other' && (
            <Textfield
              id='treatmentNotes'
              value={record.treatmentNotes}
              type='text'
              label=''
              onChange={onChangeCallback('treatmentNotes')}
            />
          )}
        </Grid>
        <Grid sx={marginTop} size={12}>
          <Divider />
        </Grid>
        <Grid
          size={12}
          sx={{
            padding: theme.spacing(2, 0, 0, 2),
          }}
        >
          <Textfield
            id='notes'
            value={record?.notes}
            onChange={onChangeCallback('notes')}
            type='textarea'
            label={strings.NOTES}
          />
        </Grid>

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
              flexWrap: 'wrap',
              flexDirection: 'row',
            }}
          >
            {photos.map((photo, index) => {
              return (
                <Box
                  key={index}
                  sx={{
                    display: 'flex',
                    position: 'relative',
                    height: 122,
                    width: 122,
                    marginRight: isMobile ? 2 : 3,
                    marginTop: 1,
                    border: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
                    cursor: 'pointer',
                  }}
                >
                  <Button
                    icon='iconTrashCan'
                    onClick={() => handleRemovePhoto(photo.id)}
                    size='small'
                    style={{
                      position: 'absolute',
                      top: -10,
                      right: -10,
                      backgroundColor: theme.palette.TwClrBgDanger,
                    }}
                  />
                  <ThumbnailImage
                    src={`${photo.url}?maxHeight=120&maxWidth=120`}
                    alt={`${index}`}
                    style={{
                      margin: 'auto auto',
                      objectFit: 'contain',
                      display: 'flex',
                      maxWidth: '120px',
                      maxHeight: '120px',
                    }}
                  />
                </Box>
              );
            })}
          </Box>
        </Grid>
        <Container maxWidth={false}>
          <SelectPhotos onPhotosChanged={onPhotosChanged} multipleSelection={true} />
        </Container>
      </Grid>
    </DialogBox>
  ) : null;
}
