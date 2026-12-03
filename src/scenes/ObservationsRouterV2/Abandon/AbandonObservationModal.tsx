import React, { type JSX, useCallback, useEffect } from 'react';

import { skipToken } from '@reduxjs/toolkit/query';
import { BusySpinner, Button, DialogBox } from '@terraware/web-components';

import { useTrackModalAbandonment } from 'src/hooks/useTrackModalAbandonment';
import { useLocalization } from 'src/providers';
import { useAbandonObservationMutation, useGetObservationQuery } from 'src/queries/generated/observations';
import { getObservationTypeLabel } from 'src/types/Observations';
import { getMediumDateRange } from 'src/utils/dateFormatter';
import useSnackbar from 'src/utils/useSnackbar';

import { useAbandonObservationModal } from '.';

export default function AbandonObservationModal(): JSX.Element {
  const { open, observationId, closeAbandonObservationModal } = useAbandonObservationModal();

  const { strings, activeLocale } = useLocalization();
  const snackbar = useSnackbar();

  const { currentData, isFetching, isError } = useGetObservationQuery(observationId ?? skipToken, {
    refetchOnMountOrArgChange: true,
  });
  const [abandonObservation, { isLoading: isSaving }] = useAbandonObservationMutation();
  const observation = currentData?.observation;
  const isUpcoming = observation?.state === 'Upcoming';
  const numCompleted = observation ? observation.numPlots - observation.numIncompletePlots : 0;
  const willDelete = isUpcoming || numCompleted === 0;
  const title = isUpcoming ? strings.DELETE_OBSERVATION : strings.END_OBSERVATION;
  const observationName = observation
    ? (strings.formatString(
        strings.OBSERVATION_DATE_RANGE_TYPE_SITE,
        getMediumDateRange(observation.startDate, observation.endDate, activeLocale),
        getObservationTypeLabel(observation.type, strings),
        observation.plantingSiteName
      ) as string)
    : '';
  const message = isUpcoming
    ? (strings.formatString(strings.DELETE_UPCOMING_OBSERVATION_MESSAGE, observationName) as string)
    : observationName;
  const endMessage = willDelete
    ? strings.END_OBSERVATION_NO_COMPLETED_PLOTS
    : strings.formatString(
        strings.END_OBSERVATION_WITH_COMPLETED_PLOTS,
        numCompleted.toLocaleString(activeLocale || undefined),
        (observation?.numPlots ?? 0).toLocaleString(activeLocale || undefined)
      );
  const dialogOpen = open && !!observation;
  const markSubmitted = useTrackModalAbandonment(isUpcoming ? 'observation_delete' : 'observation_end', dialogOpen);

  const stopPropagation = useCallback((e: React.MouseEvent | React.SyntheticEvent) => {
    e.stopPropagation();
  }, []);

  useEffect(() => {
    if (open && isError && !observation) {
      snackbar.toastError();
      closeAbandonObservationModal();
    }
  }, [closeAbandonObservationModal, isError, observation, open, snackbar]);

  const onSave = useCallback(async () => {
    if (observation) {
      try {
        await abandonObservation(observation.id).unwrap();
        markSubmitted();
        snackbar.toastSuccess(
          strings.formatString(
            willDelete ? strings.OBSERVATION_DELETED_MESSAGE : strings.OBSERVATION_ENDED_MESSAGE,
            observationName
          )
        );
        closeAbandonObservationModal();
      } catch {
        snackbar.toastError();
      }
    }
  }, [
    abandonObservation,
    closeAbandonObservationModal,
    markSubmitted,
    observation,
    observationName,
    snackbar,
    strings,
    willDelete,
  ]);

  return (
    <>
      {(isFetching || isSaving) && <BusySpinner withSkrim={true} />}
      <div onClick={stopPropagation} onMouseDown={stopPropagation}>
        <DialogBox
          onClose={closeAbandonObservationModal}
          open={dialogOpen}
          title={title}
          size='medium'
          message={message}
          middleButtons={[
            <Button
              id='cancel'
              label={strings.CANCEL}
              type='passive'
              onClick={closeAbandonObservationModal}
              priority='secondary'
              key='button-1'
            />,
            <Button
              id='end-observation-confirm'
              onClick={() => void onSave()}
              disabled={isFetching || isSaving}
              label={title}
              type='destructive'
              key='button-2'
            />,
          ]}
          scrolled
        >
          {!isUpcoming && <p>{endMessage}</p>}
        </DialogBox>
      </div>
    </>
  );
}
