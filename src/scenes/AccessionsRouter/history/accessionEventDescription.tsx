import { type JSX, type ReactNode } from 'react';

import { Typography } from '@mui/material';
import { getDateDisplayValue } from '@terraware/web-components/utils';

import { API_PATHS } from 'src/constants';
import type { ProvidedLocalizationData } from 'src/providers';
import { type EventLogEntryPayload } from 'src/queries/generated/events';

type Strings = ProvidedLocalizationData['strings'];

export type AccessionEventTarget =
  | { kind: 'photo'; accessionId: number; fullText: string }
  | { kind: 'viabilityTest'; accessionId: number; viabilityTestId: number }
  | { kind: 'withdrawal'; withdrawalId: number };

export const accessionEventTarget = (
  event: EventLogEntryPayload,
  pairs?: ViabilityTestWithdrawals
): AccessionEventTarget | undefined => {
  const { subject } = event;

  if (subject.deleted) {
    return undefined;
  }

  switch (subject.type) {
    case 'AccessionPhoto':
      return { kind: 'photo', accessionId: subject.accessionId, fullText: subject.fullText };
    case 'ViabilityTest':
      return {
        kind: 'viabilityTest',
        accessionId: subject.accessionId,
        viabilityTestId: subject.viabilityTestId,
      };
    case 'Withdrawal': {
      // A viability test withdrawal opens the test it was withdrawn for; every other purpose has a
      // withdrawal details page.
      const viabilityTestId = pairs?.get(subject.withdrawalId);

      return viabilityTestId === undefined
        ? { kind: 'withdrawal', withdrawalId: subject.withdrawalId }
        : { kind: 'viabilityTest', accessionId: subject.accessionId, viabilityTestId };
    }
    default:
      return undefined;
  }
};

export const accessionPhotoUrl = (accessionId: number, filename: string): string =>
  API_PATHS.ACCESSION_PHOTO.replace('{accessionId}', String(accessionId)).replace(
    '{photoFilename}',
    encodeURIComponent(filename)
  );

/** Reads one value out of a creation event's initial field values. */
const createdField = (action: EventLogEntryPayload['action'], fieldName: string): string | undefined =>
  action.type === 'Created' ? action.fields.find((field) => field.fieldName === fieldName)?.value?.[0] : undefined;

/**
 * Withdrawing seeds for a viability test logs both a withdrawal and the test, so one user action
 * would otherwise be reported as two rows -- on creation, and again on deletion. The withdrawal row
 * is the one kept, since it can say what the withdrawal was for; the test's own row is dropped.
 */
export type ViabilityTestWithdrawals = Map<number, number>;

export const findViabilityTestWithdrawals = (events: EventLogEntryPayload[]): ViabilityTestWithdrawals => {
  const pairs: ViabilityTestWithdrawals = new Map();

  events.forEach(({ action, subject }) => {
    if (subject.type !== 'Withdrawal') {
      return;
    }

    const viabilityTestId = createdField(action, 'viabilityTestId');

    if (viabilityTestId !== undefined) {
      pairs.set(subject.withdrawalId, Number(viabilityTestId));
    }
  });

  return pairs;
};

const isViabilityTestWithdrawal = (event: EventLogEntryPayload, pairs: ViabilityTestWithdrawals | undefined): boolean =>
  event.subject.type === 'Withdrawal' && pairs?.has(event.subject.withdrawalId) === true;

/**
 * True for the viability test row that the paired withdrawal row already accounts for, so that one
 * user action produces one row.
 */
export const isPairedViabilityTestEvent = (
  event: EventLogEntryPayload,
  pairs: ViabilityTestWithdrawals | undefined
): boolean => {
  const { action, subject } = event;

  if (subject.type !== 'ViabilityTest' || (action.type !== 'Created' && action.type !== 'Deleted') || !pairs) {
    return false;
  }

  return [...pairs.values()].includes(subject.viabilityTestId);
};

export type ChangedValueColors = {
  changedFrom: string;
  changedTo: string;
};

const renderChangedValue = (strings: Strings, color: string, values?: string[]): JSX.Element => (
  <Typography
    color={color}
    sx={{
      display: 'inline',
      fontWeight: 600,
    }}
  >
    {values?.join(strings.LIST_SEPARATOR) || strings.NONE}
  </Typography>
);

const renderFieldChange = (
  strings: Strings,
  colors: ChangedValueColors,
  template: string,
  fieldName: string,
  changedFrom?: string[],
  changedTo?: string[]
): ReactNode =>
  strings.formatString<string | JSX.Element>(
    template,
    fieldName,
    renderChangedValue(strings, colors.changedFrom, changedFrom),
    renderChangedValue(strings, colors.changedTo, changedTo)
  );

export type AccessionEventDescriptionOptions = {
  colors: ChangedValueColors;
  /** Batch ID to the nursery it went to, for naming a transfer's destination. */
  nurseryNames?: Record<number, string>;
  strings: Strings;
  viabilityTestWithdrawals?: ViabilityTestWithdrawals;
};

export const renderAccessionEventDescription = (
  event: EventLogEntryPayload,
  { colors, nurseryNames, strings, viabilityTestWithdrawals }: AccessionEventDescriptionOptions
): ReactNode => {
  const { action, subject } = event;
  const forViabilityTest = isViabilityTestWithdrawal(event, viabilityTestWithdrawals);

  switch (subject.type) {
    case 'Accession':
      switch (action.type) {
        case 'Created':
          return strings.formatString(strings.EVENT_CREATED, subject.fullText);
        case 'Deleted':
          return strings.formatString(strings.EVENT_DELETED, subject.fullText);
        case 'FieldUpdated':
          return renderFieldChange(
            strings,
            colors,
            strings.VALUE_CHANGED_FROM_TO,
            action.fieldName,
            action.changedFrom,
            action.changedTo
          );
        default:
          return null;
      }

    case 'AccessionPhoto':
      switch (action.type) {
        case 'Created':
          return strings.PHOTO_ADDED;
        case 'Deleted':
          return strings.PHOTO_DELETED;
        // Re-uploading over an existing filename is logged as an update whose values are the old and
        // new file IDs.
        case 'FieldUpdated':
          return strings.ACCESSION_EVENT_PHOTO_REPLACED;
        default:
          return null;
      }

    case 'Withdrawal':
      switch (action.type) {
        case 'Created': {
          const withdrawnQuantity = createdField(action, 'withdrawnQuantity');

          if (withdrawnQuantity === undefined) {
            return strings.ACCESSION_EVENT_WITHDRAWAL_ADDED;
          }

          const estimate = createdField(action, 'estimatedCount') ?? createdField(action, 'estimatedWeight');
          const quantity =
            estimate === undefined
              ? withdrawnQuantity
              : (strings.formatString(strings.VALUE_WITH_ESTIMATE, withdrawnQuantity, estimate) as string);

          const purposeName = createdField(action, 'purpose');
          const customPurpose = createdField(action, 'customPurpose');
          // The event carries the purpose already in words, so the name is appended to whatever
          // the server called it rather than to a label chosen here.
          const purpose =
            purposeName !== undefined && customPurpose !== undefined
              ? (strings.formatString(strings.X_COLON_Y, purposeName, customPurpose) as string)
              : purposeName;
          const batchId = createdField(action, 'batchId');
          const nursery = batchId === undefined ? undefined : nurseryNames?.[Number(batchId)];

          let description: string;

          if (nursery !== undefined) {
            description = strings.formatString(
              strings.ACCESSION_EVENT_WITHDRAWAL_ADDED_TO,
              quantity,
              nursery
            ) as string;
          } else if (purpose !== undefined) {
            description = strings.formatString(
              strings.ACCESSION_EVENT_WITHDRAWAL_ADDED_FOR,
              quantity,
              purpose
            ) as string;
          } else {
            description = strings.formatString(strings.ACCESSION_EVENT_WITHDRAWAL_ADDED_QUANTITY, quantity) as string;
          }

          const date = createdField(action, 'date');

          return date === undefined
            ? description
            : strings.formatString(strings.ACCESSION_EVENT_WITHDRAWAL_ON_DATE, description, getDateDisplayValue(date));
        }
        case 'Deleted':
          return forViabilityTest
            ? strings.ACCESSION_EVENT_WITHDRAWAL_DELETED_FOR_VIABILITY_TEST
            : strings.ACCESSION_EVENT_WITHDRAWAL_DELETED;
        case 'FieldUpdated':
          return renderFieldChange(
            strings,
            colors,
            strings.ACCESSION_EVENT_WITHDRAWAL_UPDATED,
            action.fieldName,
            action.changedFrom,
            action.changedTo
          );
        default:
          return null;
      }

    case 'ViabilityTest':
      switch (action.type) {
        case 'Created': {
          const testType = createdField(action, 'testType');

          return testType === undefined
            ? strings.ACCESSION_EVENT_VIABILITY_TEST_ADDED
            : strings.formatString(strings.ACCESSION_EVENT_VIABILITY_TEST_STARTED, testType);
        }
        case 'Deleted':
          return strings.ACCESSION_EVENT_VIABILITY_TEST_DELETED;
        case 'FieldUpdated':
          return renderFieldChange(
            strings,
            colors,
            strings.ACCESSION_EVENT_VIABILITY_TEST_UPDATED,
            action.fieldName,
            action.changedFrom,
            action.changedTo
          );
        default:
          return null;
      }

    default:
      return null;
  }
};
