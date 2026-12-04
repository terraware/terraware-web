import { DateTime } from 'luxon';

import strings from 'src/strings';

export type ObservationDateErrors = {
  startDateError?: string;
  endDateError?: string;
};

export const getObservationStartDateBounds = () => {
  const min = DateTime.now().startOf('day');
  return { min, max: min.plus({ years: 1 }).startOf('day') };
};

export const getObservationEndDateBounds = (start: DateTime) => ({
  min: start.plus({ days: 1 }).startOf('day'),
  max: start.plus({ months: 2 }).startOf('day'),
});

const getObservationDateErrors = (startDate?: string, endDate?: string, showReason = false): ObservationDateErrors => {
  if (!startDate || !endDate) {
    return {
      startDateError: startDate ? undefined : strings.REQUIRED_FIELD,
      endDateError: endDate ? undefined : strings.REQUIRED_FIELD,
    };
  }

  const start = DateTime.fromISO(startDate);
  const end = DateTime.fromISO(endDate);
  if (!start.isValid) {
    return { startDateError: strings.INVALID_DATE };
  }
  const startBounds = getObservationStartDateBounds();
  if (start < startBounds.min) {
    return { startDateError: showReason ? strings.START_DATE_CANT_BE_IN_THE_PAST : strings.INVALID_DATE };
  }
  if (start > startBounds.max) {
    return { startDateError: showReason ? strings.START_DATE_MUST_BE_WITHIN_1_YEAR_OF_TODAY : strings.INVALID_DATE };
  }
  if (!end.isValid) {
    return { endDateError: strings.INVALID_DATE };
  }
  const endBounds = getObservationEndDateBounds(start);
  if (end < endBounds.min) {
    return { endDateError: showReason ? strings.END_DATE_MUST_BE_AFTER_START_DATE : strings.INVALID_DATE };
  }
  if (end > endBounds.max) {
    return { endDateError: showReason ? strings.OBSERVATIONS_CAN_LAST_UP_TO_2_MONTHS : strings.INVALID_DATE };
  }
  return {};
};

export default getObservationDateErrors;
