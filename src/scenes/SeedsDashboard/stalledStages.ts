// Stages follow the accession workflow; each entry is [status, API limit field, default days].
export const stalledStages = [
  ['Awaiting Check-In', 'awaitingCheckInDays', 7],
  ['Awaiting Processing', 'awaitingProcessingDays', 7],
  ['Processing', 'processingDays', 7],
  ['Drying', 'dryingDays', 60],
] as const;
