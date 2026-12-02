import { useEffect, useMemo } from 'react';

import { useLocalization, useOrganization } from 'src/providers';
import {
  ListCustomPurposesApiArg,
  WithdrawalCustomPurposePayload,
  useLazyListCustomPurposesQuery,
} from 'src/queries/generated/withdrawalCustomPurposes';

export type WithdrawalCustomPurposeType = ListCustomPurposesApiArg['type'];

type UseWithdrawalCustomPurposesProps = {
  /** Nursery and seed bank withdrawals keep separate lists; names are never shared between them. */
  type: WithdrawalCustomPurposeType;
  includeArchived?: boolean;
};

/**
 * The organization's saved names for Other withdrawals of one kind, sorted by name. Archived
 * purposes are left out of the withdrawal form but are still needed where past withdrawals are
 * listed.
 */
const useWithdrawalCustomPurposes = ({ type, includeArchived }: UseWithdrawalCustomPurposesProps) => {
  const { activeLocale } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const [listCustomPurposes, listCustomPurposesResponse] = useLazyListCustomPurposesQuery();

  const organizationId = selectedOrganization?.id;

  useEffect(() => {
    if (organizationId) {
      void listCustomPurposes({ organizationId, type, includeArchived }, true);
    }
  }, [includeArchived, listCustomPurposes, organizationId, type]);

  const customPurposes = useMemo(
    (): WithdrawalCustomPurposePayload[] =>
      (listCustomPurposesResponse.currentData?.customPurposes ?? []).toSorted((a, b) =>
        a.name.localeCompare(b.name, activeLocale || undefined)
      ),
    [activeLocale, listCustomPurposesResponse.currentData]
  );

  return {
    customPurposes,
    hasLoaded: listCustomPurposesResponse.isSuccess,
    hasFailed: listCustomPurposesResponse.isError,
    isLoading: listCustomPurposesResponse.isFetching,
  };
};

export default useWithdrawalCustomPurposes;
