import React, { type JSX, useEffect, useMemo, useState } from 'react';

import { Typography } from '@mui/material';
import { BusySpinner, theme } from '@terraware/web-components';
import { getTodaysDateFormatted } from '@terraware/web-components/utils';

import TfMain from 'src/components/common/TfMain';
import { APP_PATHS } from 'src/constants';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useTrackEvent } from 'src/hooks/useTrackEvent';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { useOrganization } from 'src/providers/hooks';
import {
  NurseryWithdrawalPayload,
  useCreateBatchWithdrawalMutation,
  useUploadWithdrawalPhotoMutation,
} from 'src/queries/generated/nurseryWithdrawals';
import { useLazyListBatchesByIdsQuery } from 'src/queries/search/batches';
import strings from 'src/strings';
import { NurseryWithdrawalRequest, NurseryWithdrawalRequestPurposes } from 'src/types/Batch';
import { SearchResponseElement } from 'src/types/Search';
import { getNurseryById, isContributor } from 'src/utils/organization';
import useForm from 'src/utils/useForm';
import useSnackbar from 'src/utils/useSnackbar';
import { useLocationTimeZone } from 'src/utils/useTimeZoneUtils';

import EmptyBatchesInfoModal from './EmptyBatchesInfoModal';
import AddPhotos from './flow/AddPhotos';
import SelectBatchesWithdrawnQuantity from './flow/SelectBatchesWithdrawnQuantity';
import SelectPurposeForm from './flow/SelectPurposeForm';

type FlowStates = 'purpose' | 'select batches' | 'photos';

type BatchWithdrawFlowProps = {
  batchIds: number[];
  sourcePage?: string;
};

export default function BatchWithdrawFlow(props: BatchWithdrawFlowProps): JSX.Element {
  const { selectedOrganization } = useOrganization();
  const { batchIds, sourcePage } = props;
  const { OUTPLANT, NURSERY_TRANSFER, OTHER } = NurseryWithdrawalRequestPurposes;
  const locationTimeZone = useLocationTimeZone();
  const [flowState, setFlowState] = useState<FlowStates>('purpose');
  const [record, setRecord] = useForm<NurseryWithdrawalRequest>({
    batchWithdrawals: [],
    facilityId: -1,
    purpose: isContributor(selectedOrganization) ? NURSERY_TRANSFER : OUTPLANT,
    withdrawnDate: getTodaysDateFormatted(),
  });
  const [showEmptyBatchesModalFor, setShowEmptyBatchesModalFor] = useState<NurseryWithdrawalPayload>();
  const [filterProjectId, setFilterProjectId] = useState<number>();
  const [hasWithdrawn, setHasWithdrawn] = useState(false);
  const snackbar = useSnackbar();
  const navigate = useSyncNavigate();
  const trackEvent = useTrackEvent();

  const [listBatchesById, { currentData: searchedBatches }] = useLazyListBatchesByIdsQuery();
  const [createBatchWithdrawal] = useCreateBatchWithdrawalMutation();
  const [uploadWithdrawalPhotos] = useUploadWithdrawalPhotoMutation();

  // Funnel anchor: fires once when the flow mounts. Lets us measure overall
  // funnel entry volume + segment by which page the user came from.
  useEffect(() => {
    trackEvent(MIXPANEL_EVENTS.BATCH_WITHDRAWAL_STARTED, {
      batch_count: batchIds.length,
      source_page: sourcePage,
    });
    // Intentionally empty dep array beyond trackEvent: we want this once per
    // mount, not on every batchIds/sourcePage re-reference.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackEvent]);

  // Funnel step marker: fires on each flowState change (including the initial
  // 'purpose' on mount). Building a Mixpanel funnel on this event + `step`
  // property shows drop-off between every step in the multi-step flow.
  useEffect(() => {
    trackEvent(MIXPANEL_EVENTS.BATCH_WITHDRAWAL_STEP_REACHED, { step: flowState });
  }, [flowState, trackEvent]);

  useEffect(() => {
    if (selectedOrganization) {
      void listBatchesById({ organizationId: selectedOrganization.id, batchIds }, true);
    }
  }, [batchIds, listBatchesById, selectedOrganization]);

  const batches = useMemo(
    (): SearchResponseElement[] | undefined =>
      searchedBatches?.filter((batch) => +batch['totalQuantity(raw)'] + +batch['germinatingQuantity(raw)'] > 0),
    [searchedBatches]
  );

  useEffect(() => {
    // Only when the flow opened with nothing to withdraw. After a withdrawal the batches are
    // refetched, and a batch we just emptied would otherwise toast over the success message.
    if (!hasWithdrawn && searchedBatches && !batches?.length) {
      snackbar.toastError(strings.NO_BATCHES_TO_WITHDRAW_FROM); // temporary until we have a solution from design
    }
  }, [batches, hasWithdrawn, searchedBatches, snackbar]);

  const onWithdrawalConfigured = (withdrawal: NurseryWithdrawalRequest) => {
    setRecord(withdrawal);
    if (batches?.length === 1) {
      setFlowState('photos');
    } else {
      setFlowState('select batches');
    }
  };

  const onBatchesSelected = (withdrawal: NurseryWithdrawalRequest) => {
    setRecord(withdrawal);
    setFlowState('photos');
  };

  const withdraw = async (photos: File[]) => {
    // first create the withdrawal
    record.batchWithdrawals = record.batchWithdrawals
      .map((batchWithdrawal) => {
        const {
          readyQuantityWithdrawn,
          activeGrowthQuantityWithdrawn,
          hardeningOffQuantityWithdrawn,
          germinatingQuantityWithdrawn,
        } = batchWithdrawal;

        return {
          ...batchWithdrawal,
          readyQuantityWithdrawn: isNaN(readyQuantityWithdrawn) ? 0 : readyQuantityWithdrawn,
          activeGrowthQuantityWithdrawn: isNaN(activeGrowthQuantityWithdrawn) ? 0 : activeGrowthQuantityWithdrawn,
          hardeningOffQuantityWithdrawn:
            hardeningOffQuantityWithdrawn && isNaN(hardeningOffQuantityWithdrawn) ? 0 : hardeningOffQuantityWithdrawn,
          germinatingQuantityWithdrawn:
            germinatingQuantityWithdrawn && isNaN(germinatingQuantityWithdrawn) ? 0 : germinatingQuantityWithdrawn,
        };
      })
      .filter((batchWithdrawal) => {
        return (
          batchWithdrawal.readyQuantityWithdrawn +
            batchWithdrawal.activeGrowthQuantityWithdrawn +
            (batchWithdrawal.hardeningOffQuantityWithdrawn ?? 0) +
            (batchWithdrawal.germinatingQuantityWithdrawn ?? 0) >
          0
        );
      });

    if (record.batchWithdrawals.length === 0) {
      trackEvent(MIXPANEL_EVENTS.FORM_VALIDATION_FAILED, {
        form_name: 'batch_withdraw',
        error_count: 1,
        fields_with_errors: ['no_batches_selected'],
      });
      snackbar.toastError(strings.NO_BATCHES_TO_WITHDRAW_FROM); // temporary until we have a solution from design
      return;
    }

    try {
      const withdrawalResponse = await createBatchWithdrawal({
        ...record,
        customPurpose: record.purpose === OTHER ? record.customPurpose?.trim() || undefined : undefined,
      }).unwrap();
      setHasWithdrawn(true);
      const { withdrawal } = withdrawalResponse;
      trackEvent(MIXPANEL_EVENTS.BATCH_WITHDRAWN, {
        purpose: record.purpose,
        batch_count: record.batchWithdrawals.length,
        has_photos: photos.length > 0,
        source: 'bulk_withdraw_page',
      });
      if (photos.length) {
        const uploadPhotoPromises = photos.map((photo) =>
          uploadWithdrawalPhotos({ withdrawalId: withdrawal.id, body: { file: photo } })
        );
        await Promise.allSettled(uploadPhotoPromises);
      }

      const nursery = selectedOrganization ? getNurseryById(selectedOrganization, record.facilityId) : undefined;
      const timeZone = locationTimeZone.get(nursery).id;

      const hasEmptyBatchesAfterWithdrawal = record.batchWithdrawals.some((batchWithdrawal) => {
        const {
          batchId,
          germinatingQuantityWithdrawn,
          activeGrowthQuantityWithdrawn,
          hardeningOffQuantityWithdrawn,
          readyQuantityWithdrawn,
        } = batchWithdrawal;
        const sourceBatch = batches && batches.find((batch) => Number(batch.id) === Number(batchId));
        return (
          sourceBatch &&
          Number(sourceBatch['germinatingQuantity(raw)']) === Number(germinatingQuantityWithdrawn) &&
          Number(sourceBatch['activeGrowthQuantity(raw)']) === Number(activeGrowthQuantityWithdrawn) &&
          Number(sourceBatch['hardeningOffQuantity(raw)']) === Number(hardeningOffQuantityWithdrawn) &&
          Number(sourceBatch['readyQuantity(raw)']) === Number(readyQuantityWithdrawn) &&
          record.withdrawnDate === getTodaysDateFormatted(timeZone)
        );
      });

      if (hasEmptyBatchesAfterWithdrawal) {
        setShowEmptyBatchesModalFor(withdrawal);
      } else {
        onWithdrawSuccess(withdrawal);
      }
    } catch {
      trackEvent(MIXPANEL_EVENTS.SAVE_FAILED, { entity_type: 'batch_withdrawal' });
      snackbar.toastError();
    }
  };

  const onWithdrawSuccess = (withdrawal: NurseryWithdrawalPayload | undefined) => {
    setShowEmptyBatchesModalFor(undefined);
    if (withdrawal) {
      // set snackbar with status
      snackbar.toastSuccess(getFormattedSuccessMessage(withdrawal));
    }
    // redirect to inventory
    goToInventory();
  };

  const getFormattedSuccessMessage = (withdrawal: NurseryWithdrawalPayload): string => {
    const numBatches = withdrawal.batchWithdrawals?.length;
    const totalWithdrawn = withdrawal.batchWithdrawals?.reduce((total, batchWithdrawal) => {
      const {
        germinatingQuantityWithdrawn,
        activeGrowthQuantityWithdrawn,
        hardeningOffQuantityWithdrawn,
        readyQuantityWithdrawn,
      } = batchWithdrawal;
      if (germinatingQuantityWithdrawn) {
        total += germinatingQuantityWithdrawn;
      }
      if (activeGrowthQuantityWithdrawn) {
        total += activeGrowthQuantityWithdrawn;
      }
      if (hardeningOffQuantityWithdrawn) {
        total += hardeningOffQuantityWithdrawn;
      }
      if (readyQuantityWithdrawn) {
        total += readyQuantityWithdrawn;
      }
      return total;
    }, 0);

    return strings.formatString(
      strings.BATCH_WITHDRAW_SUCCESS,
      numBatches,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (numBatches === 1 ? strings.BATCHES_SINGULAR : strings.BATCHES_PLURAL) as any,
      totalWithdrawn,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (totalWithdrawn === 1 ? strings.SEEDLINGS_SINGULAR : strings.SEEDLINGS_PLURAL) as any
    ) as string;
  };

  const goToInventory = () => {
    if (sourcePage && sourcePage.startsWith(APP_PATHS.INVENTORY)) {
      navigate({ pathname: sourcePage });
    } else {
      navigate({ pathname: APP_PATHS.INVENTORY });
    }
  };

  if (!batches) {
    return <BusySpinner />;
  }

  return (
    <TfMain>
      <Typography variant='h2' sx={{ fontSize: '24px', fontWeight: 'bold', paddingLeft: theme.spacing(3) }}>
        {strings.WITHDRAW_FROM_BATCHES}
      </Typography>

      {flowState === 'purpose' && (
        <SelectPurposeForm
          onNext={onWithdrawalConfigured}
          batches={batches}
          nurseryWithdrawal={record}
          onCancel={goToInventory}
          saveText={strings.NEXT}
          setFilterProjectId={setFilterProjectId}
        />
      )}
      {flowState === 'select batches' && (
        <SelectBatchesWithdrawnQuantity
          onNext={onBatchesSelected}
          onCancel={goToInventory}
          saveText={strings.NEXT}
          batches={batches}
          nurseryWithdrawal={record}
          filterProjectId={filterProjectId}
        />
      )}
      {flowState === 'photos' && <AddPhotos onNext={withdraw} onCancel={goToInventory} saveText={strings.WITHDRAW} />}
      <EmptyBatchesInfoModal
        open={showEmptyBatchesModalFor !== undefined}
        onClose={() => onWithdrawSuccess(showEmptyBatchesModalFor)}
      />
    </TfMain>
  );
}
