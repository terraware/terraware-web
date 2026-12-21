import React, { type JSX, useMemo } from 'react';

import { Box, Divider, Grid, useTheme } from '@mui/material';
import { Button, DialogBox, Textfield } from '@terraware/web-components';
import { getDateDisplayValue, useDeviceInfo } from '@terraware/web-components/utils';

import ThumbnailImage from 'src/components/common/ThumbnailImage';
import { API_PATHS } from 'src/constants';
import { useOrganization } from 'src/providers';
import { useGetBatchQuery } from 'src/queries/generated/nurseryBatches';
import strings from 'src/strings';
import { getNurseryById } from 'src/utils/organization';

import { BatchHistoryEvent } from './BatchHistory';
import { getEventType } from './BatchHistoryEventDescription';

const OTHER_VALUE = 'Other';

export interface EventDetailsModalProps {
  onClose: () => void;
  selectedEvent: BatchHistoryEvent;
  batchId: number;
}

export default function EventDetailsModal(props: EventDetailsModalProps): JSX.Element {
  const { onClose, selectedEvent, batchId } = props;
  const theme = useTheme();
  const { selectedOrganization } = useOrganization();
  const { isMobile } = useDeviceInfo();
  const previousEvent = selectedEvent.previousEvent;
  const gridSize = () => (isMobile ? 12 : 6);
  const marginTop = {
    marginTop: theme.spacing(0.5),
  };

  const paddingSeparator = useMemo(() => (isMobile ? 0 : 1.5), [isMobile]);

  const { currentData: relatedBatchData } = useGetBatchQuery(
    selectedEvent.type === 'IncomingWithdrawal' ? selectedEvent.fromBatchId : 0,
    { skip: selectedEvent.type !== 'IncomingWithdrawal' }
  );
  const relatedBatch = relatedBatchData?.batch;

  const changedDates = useMemo(() => {
    if (selectedEvent.type !== 'DetailsEdited' || previousEvent?.type !== 'DetailsEdited') {
      return [];
    }

    return [
      {
        after: selectedEvent.germinationStartedDate,
        before: previousEvent.germinationStartedDate,
        field: strings.GERMINATION_ESTABLISHMENT_STARTED_DATE,
        id: 'germinationStartedDate',
        labelAfter: strings.GERMINATION_ESTABLISHMENT_STARTED_DATE_AFTER,
        labelBefore: strings.GERMINATION_ESTABLISHMENT_STARTED_DATE_BEFORE,
      },
      {
        after: selectedEvent.readyByDate,
        before: previousEvent.readyByDate,
        field: strings.ESTIMATED_READY_DATE,
        id: 'readyByDate',
        labelAfter: strings.ESTIMATED_READY_DATE_AFTER,
        labelBefore: strings.ESTIMATED_READY_DATE_BEFORE,
      },
      {
        after: selectedEvent.seedsSownDate,
        before: previousEvent.seedsSownDate,
        field: strings.SEEDS_SOWN_DATE,
        id: 'seedsSownDate',
        labelAfter: strings.SEEDS_SOWN_DATE_AFTER,
        labelBefore: strings.SEEDS_SOWN_DATE_BEFORE,
      },
    ].filter((date) => selectedEvent.modifiedFields.includes(date.field));
  }, [previousEvent, selectedEvent]);

  const photoUrl = useMemo(
    () =>
      selectedEvent.type === 'PhotoCreated' && selectedEvent.fileId
        ? API_PATHS.NURSERY_BATCH_PHOTO.replace('{batchId}', batchId.toString()).replace(
            '{photoId}',
            selectedEvent.fileId.toString()
          )
        : undefined,
    [selectedEvent, batchId]
  );

  return (
    <DialogBox
      onClose={onClose}
      open={true}
      title={strings.EVENT_DETAILS}
      size='medium'
      middleButtons={[<Button id='done' onClick={onClose} label={strings.DONE} key='button-1' />]}
      scrolled={true}
    >
      <Grid
        container
        spacing={2}
        size={12}
        sx={{
          textAlign: 'left',
        }}
      >
        <Grid
          size={12}
          sx={[
            {
              paddingRight: paddingSeparator,
            },
            ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
          ]}
        >
          <Textfield id='event' value={getEventType(selectedEvent)} type='text' label={strings.EVENT} display={true} />
        </Grid>
        <Grid
          size={gridSize()}
          sx={[
            {
              paddingLeft: paddingSeparator,
            },
            ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
          ]}
        >
          <Textfield
            id='createdTime'
            value={getDateDisplayValue(selectedEvent.createdTime)}
            type='text'
            label={strings.DATE}
            display={true}
          />
        </Grid>
        <Grid
          size={gridSize()}
          sx={[
            {
              paddingRight: paddingSeparator,
            },
            ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
          ]}
        >
          <Textfield
            id='editedByName'
            value={selectedEvent.editedByName}
            type='text'
            label={strings.EDITED_BY}
            display={true}
          />
        </Grid>
        {(selectedEvent.modifiedFields.includes(strings.GERMINATION_ESTABLISHMENT_QUANTITY) ||
          selectedEvent.modifiedFields.includes(strings.ACTIVE_GROWTH_QUANTITY) ||
          selectedEvent.modifiedFields.includes(strings.READY_TO_PLANT_QUANTITY)) && (
          <Grid sx={marginTop} size={12}>
            <Divider />
          </Grid>
        )}
        {selectedEvent.modifiedFields.includes(strings.GERMINATION_ESTABLISHMENT_QUANTITY) && (
          <>
            {(!previousEvent ||
              previousEvent?.type === 'QuantityEdited' ||
              previousEvent?.type === 'StatusChanged') && (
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
                  id='germinationQuantityBefore'
                  value={previousEvent?.germinatingQuantity || 0}
                  type='text'
                  label={strings.GERMINATION_ESTABLISHMENT_QUANTITY_BEFORE}
                  display={true}
                />
              </Grid>
            )}
            {(selectedEvent.type === 'QuantityEdited' ||
              selectedEvent.type === 'StatusChanged' ||
              selectedEvent.type === 'AddedFromAccession') && (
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
                  id='germinationQuantityAfter'
                  value={selectedEvent.germinatingQuantity}
                  type='text'
                  label={strings.GERMINATION_ESTABLISHMENT_QUANTITY_AFTER}
                  display={true}
                />
              </Grid>
            )}
          </>
        )}
        {selectedEvent.modifiedFields.includes(strings.ACTIVE_GROWTH_QUANTITY) && (
          <>
            {(!previousEvent ||
              previousEvent?.type === 'QuantityEdited' ||
              previousEvent?.type === 'StatusChanged') && (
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
                  id='activeGrowthQuantityBefore'
                  value={previousEvent?.activeGrowthQuantity || 0}
                  type='text'
                  label={strings.ACTIVE_GROWTH_QUANTITY_BEFORE}
                  display={true}
                />
              </Grid>
            )}
            {(selectedEvent.type === 'QuantityEdited' || selectedEvent.type === 'StatusChanged') && (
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
                  id='notReadQuantityAfter'
                  value={selectedEvent.activeGrowthQuantity}
                  type='text'
                  label={strings.ACTIVE_GROWTH_QUANTITY_AFTER}
                  display={true}
                />
              </Grid>
            )}
          </>
        )}

        {selectedEvent.modifiedFields.includes(strings.HARDENING_OFF_QUANTITY) && (
          <>
            {(!previousEvent ||
              previousEvent?.type === 'QuantityEdited' ||
              previousEvent?.type === 'StatusChanged') && (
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
                  display
                  id='hardeningOffQuantityBefore'
                  label={strings.HARDENING_OFF_QUANTITY_BEFORE}
                  type='text'
                  value={previousEvent?.hardeningOffQuantity || 0}
                />
              </Grid>
            )}
            {(selectedEvent.type === 'QuantityEdited' || selectedEvent.type === 'StatusChanged') && (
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
                  display
                  id='hardeningOffQuantityAfter'
                  label={strings.HARDENING_OFF_QUANTITY_AFTER}
                  type='text'
                  value={selectedEvent.hardeningOffQuantity}
                />
              </Grid>
            )}
          </>
        )}

        {selectedEvent.modifiedFields.includes(strings.READY_TO_PLANT_QUANTITY) && (
          <>
            {(!previousEvent ||
              previousEvent?.type === 'QuantityEdited' ||
              previousEvent?.type === 'StatusChanged') && (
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
                  id='readyQuantityBefore'
                  value={previousEvent?.readyQuantity || 0}
                  type='text'
                  label={strings.READY_TO_PLANT_QUANTITY_BEFORE}
                  display={true}
                />
              </Grid>
            )}
            {(selectedEvent.type === 'QuantityEdited' || selectedEvent.type === 'StatusChanged') && (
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
                  id='readyQuantityAfter'
                  value={selectedEvent.readyQuantity}
                  type='text'
                  label={strings.READY_TO_PLANT_QUANTITY_AFTER}
                  display={true}
                />
              </Grid>
            )}
          </>
        )}
        {selectedEvent.modifiedFields.includes(strings.SUBSTRATE) && (
          <>
            <Grid sx={marginTop} size={12}>
              <Divider />
            </Grid>
            {previousEvent?.type === 'DetailsEdited' && (
              <>
                <Grid
                  size={gridSize()}
                  sx={[
                    {
                      paddingRight: paddingSeparator,
                    },
                    ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
                  ]}
                >
                  <Textfield
                    id='substrateBefore'
                    value={previousEvent.substrate}
                    type='text'
                    label={strings.SUBSTRATE_BEFORE}
                    display={true}
                  />
                </Grid>
                <Grid
                  size={gridSize()}
                  sx={{
                    padding: theme.spacing(3, 0, 1, 2),
                    alignSelf: 'flex-end',
                  }}
                >
                  {previousEvent.substrate === OTHER_VALUE && (
                    <Textfield id='substrateNotesBefore' value={previousEvent.substrateNotes} type='text' label='' />
                  )}
                </Grid>
              </>
            )}
            {selectedEvent?.type === 'DetailsEdited' && (
              <>
                <Grid
                  size={gridSize()}
                  sx={[
                    {
                      paddingRight: paddingSeparator,
                    },
                    ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
                  ]}
                >
                  <Textfield
                    id='substrateAfter'
                    value={selectedEvent.substrate}
                    type='text'
                    label={strings.SUBSTRATE_AFTER}
                    display={true}
                  />
                </Grid>
                <Grid
                  size={gridSize()}
                  sx={{
                    padding: theme.spacing(3, 0, 1, 2),
                    alignSelf: 'flex-end',
                  }}
                >
                  {selectedEvent.substrate === OTHER_VALUE && (
                    <Textfield id='substrateNotesAfter' value={selectedEvent.substrateNotes} type='text' label='' />
                  )}
                </Grid>
              </>
            )}
          </>
        )}

        {selectedEvent.modifiedFields.includes(strings.TREATMENT) && (
          <>
            <Grid sx={marginTop} size={12}>
              <Divider />
            </Grid>
            {previousEvent?.type === 'DetailsEdited' && (
              <>
                <Grid
                  size={gridSize()}
                  sx={[
                    {
                      paddingRight: paddingSeparator,
                    },
                    ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
                  ]}
                >
                  <Textfield
                    id='treatmentBefore'
                    value={previousEvent.treatment}
                    type='text'
                    label={strings.TREATMENT_BEFORE}
                    display={true}
                  />
                </Grid>
                <Grid
                  size={gridSize()}
                  sx={{
                    padding: theme.spacing(3, 0, 1, 2),
                    alignSelf: 'flex-end',
                  }}
                >
                  {previousEvent.treatment === OTHER_VALUE && (
                    <Textfield id='treatmentNotesBefore' value={previousEvent.treatmentNotes} type='text' label='' />
                  )}
                </Grid>
              </>
            )}
            {selectedEvent?.type === 'DetailsEdited' && (
              <>
                <Grid
                  size={gridSize()}
                  sx={[
                    {
                      paddingRight: paddingSeparator,
                    },
                    ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
                  ]}
                >
                  <Textfield
                    id='treatmentAfter'
                    value={selectedEvent.treatment}
                    type='text'
                    label={strings.TREATMENT_AFTER}
                    display={true}
                  />
                </Grid>
                <Grid
                  size={gridSize()}
                  sx={{
                    padding: theme.spacing(3, 0, 1, 2),
                    alignSelf: 'flex-end',
                  }}
                >
                  {selectedEvent.treatment === OTHER_VALUE && (
                    <Textfield id='treatmentNotesAfter' value={selectedEvent.treatmentNotes} type='text' label='' />
                  )}
                </Grid>
              </>
            )}
          </>
        )}

        {selectedEvent.modifiedFields.includes(strings.NOTES) && (
          <>
            <Grid sx={marginTop} size={12}>
              <Divider />
            </Grid>
            {previousEvent?.type === 'DetailsEdited' && (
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
                  id='notesBefore'
                  value={previousEvent.notes}
                  type='text'
                  label={strings.NOTES_BEFORE}
                  display={true}
                />
              </Grid>
            )}
            {selectedEvent?.type === 'DetailsEdited' && (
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
                  id='notesAfter'
                  value={selectedEvent.notes}
                  type='text'
                  label={strings.NOTES_AFTER}
                  display={true}
                />
              </Grid>
            )}
          </>
        )}
        {changedDates.length > 0 && (
          <Grid sx={marginTop} size={12}>
            <Divider />
          </Grid>
        )}
        {changedDates.map((date) => (
          <React.Fragment key={date.id}>
            <Grid
              size={gridSize()}
              sx={[
                {
                  paddingRight: paddingSeparator,
                },
                ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
              ]}
            >
              <Textfield display id={`${date.id}Before`} label={date.labelBefore} type='text' value={date.before} />
            </Grid>
            <Grid
              size={gridSize()}
              sx={[
                {
                  paddingRight: paddingSeparator,
                },
                ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
              ]}
            >
              <Textfield display id={`${date.id}After`} label={date.labelAfter} type='text' value={date.after} />
            </Grid>
          </React.Fragment>
        ))}

        {selectedEvent?.type === 'IncomingWithdrawal' && relatedBatch && (
          <>
            <Grid
              size={gridSize()}
              sx={[
                {
                  paddingRight: paddingSeparator,
                },
                ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
              ]}
            >
              <Textfield
                id='fromNursery'
                value={
                  selectedOrganization ? getNurseryById(selectedOrganization, relatedBatch.facilityId).name || '' : ''
                }
                type='text'
                label={strings.FROM_NURSERY}
                display={true}
              />
            </Grid>

            <Grid
              size={gridSize()}
              sx={[
                {
                  paddingRight: paddingSeparator,
                },
                ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
              ]}
            >
              <Textfield
                id='toNursery'
                value={selectedEvent.nurseryName || ''}
                type='text'
                label={strings.TO_NURSERY}
                display={true}
              />
            </Grid>
            <Grid
              size={gridSize()}
              sx={[
                {
                  paddingRight: paddingSeparator,
                },
                ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
              ]}
            >
              <Textfield
                id='totalQuantityMoved'
                value={
                  +selectedEvent.readyQuantityAdded +
                  +selectedEvent.activeGrowthQuantityAdded +
                  +selectedEvent.hardeningOffQuantityAdded
                }
                type='text'
                label={strings.TOTAL_QUANTITY_MOVED}
                display={true}
              />
            </Grid>
            <Grid
              size={gridSize()}
              sx={[
                {
                  paddingRight: paddingSeparator,
                },
                ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
              ]}
            >
              <Textfield
                id='fromBatchNumber'
                value={relatedBatch.batchNumber}
                type='text'
                label={strings.BATCH_NUMBER}
                display={true}
              />
            </Grid>
          </>
        )}
        {selectedEvent?.type === 'PhotoCreated' && photoUrl && (
          <Grid
            size={gridSize()}
            sx={[
              {
                paddingRight: paddingSeparator,
              },
              ...(Array.isArray(marginTop) ? marginTop : [marginTop]),
            ]}
          >
            <Box
              sx={{
                display: 'flex',
                position: 'relative',
                height: 122,
                width: 122,
                marginRight: isMobile ? 2 : 3,
                marginTop: 1,
                border: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
              }}
            >
              <ThumbnailImage
                src={`${photoUrl}?maxHeight=120`}
                alt={'new'}
                style={{
                  margin: 'auto auto',
                  objectFit: 'contain',
                  display: 'flex',
                  maxWidth: '120px',
                  maxHeight: '120px',
                }}
              />
            </Box>
          </Grid>
        )}
      </Grid>
    </DialogBox>
  );
}
