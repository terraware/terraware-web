import { DateTime } from 'luxon';

import { SearchSeedWithdrawalPayload } from 'src/queries/search/seedWithdrawals';
import strings from 'src/strings';
import { unitAbbv } from 'src/units';
import { downloadCsv, escapeCsvFormula, makeCsv } from 'src/utils/csv';
import { seedWithdrawalPurposeLabel } from 'src/utils/withdrawalPurposes';

export const seedWithdrawalQuantity = (withdrawal: SearchSeedWithdrawalPayload): string => {
  if (withdrawal.quantity === undefined) {
    return '';
  }
  const abbreviation = withdrawal.units ? unitAbbv()[withdrawal.units] : undefined;
  return abbreviation ? `${withdrawal.quantity} ${abbreviation}` : `${withdrawal.quantity}`;
};

export const seedWithdrawalEstimatedWeight = (withdrawal: SearchSeedWithdrawalPayload): string => {
  if (withdrawal.estimatedWeightQuantity === undefined) {
    return '';
  }
  const abbreviation = withdrawal.estimatedWeightUnits ? unitAbbv()[withdrawal.estimatedWeightUnits] : undefined;
  return abbreviation
    ? `${withdrawal.estimatedWeightQuantity} ${abbreviation}`
    : `${withdrawal.estimatedWeightQuantity}`;
};

export const seedWithdrawalEstimatedCount = (withdrawal: SearchSeedWithdrawalPayload): string =>
  withdrawal.estimatedCount === undefined ? '' : `${withdrawal.estimatedCount} ${unitAbbv().Seeds}`;

export const seedWithdrawalQuantityWithEstimate = (withdrawal: SearchSeedWithdrawalPayload): string => {
  const quantity = seedWithdrawalQuantity(withdrawal);
  const estimate =
    withdrawal.units === 'Seeds' ? seedWithdrawalEstimatedWeight(withdrawal) : seedWithdrawalEstimatedCount(withdrawal);

  return quantity && estimate
    ? (strings.formatString(strings.VALUE_WITH_ESTIMATE, quantity, estimate) as string)
    : quantity;
};

const makeSeedWithdrawalsCsv = (seedWithdrawals: SearchSeedWithdrawalPayload[]): Blob => {
  const columnHeaders = [
    { key: 'date', displayLabel: strings.DATE },
    { key: 'accessionNumber', displayLabel: strings.ACCESSION },
    { key: 'speciesName', displayLabel: strings.SPECIES },
    { key: 'purpose', displayLabel: strings.PURPOSE },
    { key: 'seedBankName', displayLabel: strings.FROM_SEED_BANK },
    { key: 'quantity', displayLabel: strings.QUANTITY },
    { key: 'destination', displayLabel: strings.DESTINATION },
    { key: 'withdrawnByName', displayLabel: strings.WITHDRAWN_BY },
    { key: 'estimatedCount', displayLabel: strings.ESTIMATED_SEED_COUNT },
    { key: 'estimatedWeight', displayLabel: strings.ESTIMATED_WEIGHT },
    { key: 'projectName', displayLabel: strings.PROJECT },
    { key: 'notes', displayLabel: strings.NOTES },
  ];

  // Every column below that carries text someone typed is escaped; date and purpose are the only
  // two the application generates itself.
  const data = seedWithdrawals.map((withdrawal) => ({
    date: withdrawal.date,
    accessionNumber: escapeCsvFormula(withdrawal.accessionNumber),
    speciesName: escapeCsvFormula(withdrawal.speciesName),
    purpose: seedWithdrawalPurposeLabel(withdrawal.purpose, strings, withdrawal.customPurpose),
    seedBankName: escapeCsvFormula(withdrawal.seedBankName),
    quantity: escapeCsvFormula(seedWithdrawalQuantity(withdrawal)),
    destination: escapeCsvFormula(withdrawal.destination),
    withdrawnByName: escapeCsvFormula(withdrawal.withdrawnByName),
    estimatedCount: withdrawal.estimatedCount,
    estimatedWeight: escapeCsvFormula(seedWithdrawalEstimatedWeight(withdrawal)),
    projectName: escapeCsvFormula(withdrawal.projectName),
    notes: escapeCsvFormula(withdrawal.notes),
  }));

  return makeCsv(columnHeaders, data);
};

export const exportSeedWithdrawals = async ({
  isFiltered,
  seedWithdrawals,
}: {
  isFiltered: boolean;
  seedWithdrawals: SearchSeedWithdrawalPayload[];
}) => {
  const today = DateTime.now().toFormat('yyyy-MM-dd');
  const filteredSuffix = isFiltered ? `_${strings.FILTERED_LOWERCASE}` : '';
  const filename = `${strings.SEEDS_WITHDRAWALS}_${today}${filteredSuffix}`;
  const fileBlob = makeSeedWithdrawalsCsv(seedWithdrawals);
  const fileContent = await fileBlob.text();

  downloadCsv(filename, fileContent);
};
