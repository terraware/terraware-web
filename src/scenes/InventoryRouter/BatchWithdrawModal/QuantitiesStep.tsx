import { type JSX, useEffect, useMemo } from 'react';

import { Box, Typography, useTheme } from '@mui/material';

import { useLocalization, useOrganization } from 'src/providers';
import { useLazyListPlantingSeasonsQuery } from 'src/queries/generated/plantingSeasons';
import { useLazyListPlantingSitesQuery } from 'src/queries/generated/plantingSites';
import { SpeciesTargetForSubstratum } from 'src/queries/search/speciesTargetsForSubstratum';
import { NurseryWithdrawalRequestPurposes } from 'src/types/Batch';
import { getMediumDate } from 'src/utils/dateFormatter';

import SeedlingBatchBox from './SeedlingBatchBox';
import SpeciesTargetsTable from './SpeciesTargetsTable';
import { BatchInfo, BatchWithdrawDraft, BatchWithdrawQuantities, PlantingDateForWithdrawal } from './types';

type QuantitiesStepProps = {
  batches: BatchInfo[];
  draft: BatchWithdrawDraft;
  selectedPlantingDate?: PlantingDateForWithdrawal;
  speciesTargets?: SpeciesTargetForSubstratum[];
  setWithdrawByBatch: (
    updater: (prev: Record<number, BatchWithdrawQuantities>) => Record<number, BatchWithdrawQuantities>
  ) => void;
};

const QuantitiesStep = ({
  batches,
  draft,
  selectedPlantingDate,
  speciesTargets,
  setWithdrawByBatch,
}: QuantitiesStepProps): JSX.Element => {
  const theme = useTheme();
  const { activeLocale, strings } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const organizationId = selectedOrganization?.id;

  const isPlanting = draft.purpose === NurseryWithdrawalRequestPurposes.OUTPLANT;
  const isNurseryTransfer = draft.purpose === NurseryWithdrawalRequestPurposes.NURSERY_TRANSFER;
  const shouldShowSpeciesTargets =
    isPlanting &&
    draft.plantingSeasonId !== undefined &&
    draft.stratumId !== undefined &&
    draft.substratumId !== undefined;

  const [listPlantingSites, { data: plantingSitesData }] = useLazyListPlantingSitesQuery();
  const [listPlantingSeasons, { data: plantingSeasonsData }] = useLazyListPlantingSeasonsQuery();

  useEffect(() => {
    if (isPlanting && organizationId) {
      void listPlantingSites({ organizationId, full: true }, true);
      void listPlantingSeasons({ organizationId }, true);
    }
  }, [isPlanting, listPlantingSeasons, listPlantingSites, organizationId]);

  const plantingDestination = useMemo(() => {
    if (!isPlanting) {
      return undefined;
    }
    const site = (plantingSitesData?.sites ?? []).find((s) => s.id === draft.plantingSiteId);
    const stratum = site?.strata?.find((s) => s.id === draft.stratumId);
    const substratum = stratum?.substrata.find((sub) => sub.id === draft.substratumId);
    return {
      siteName: site?.name,
      stratumName: stratum?.name,
      substratumName: substratum?.name,
    };
  }, [draft.plantingSiteId, draft.stratumId, draft.substratumId, isPlanting, plantingSitesData]);

  const plantingSeasonName = useMemo(() => {
    if (!isPlanting || draft.plantingSeasonId === undefined) {
      return undefined;
    }
    return (plantingSeasonsData?.seasons ?? []).find((s) => s.id === draft.plantingSeasonId)?.name;
  }, [draft.plantingSeasonId, isPlanting, plantingSeasonsData]);

  // Group batches by species so we can render one box per species, sorted by
  // scientific name for stable order.
  const batchesBySpecies = useMemo(() => {
    const map = new Map<number, { speciesId: number; speciesName: string; batches: BatchInfo[] }>();
    batches.forEach((b) => {
      const existing = map.get(b.speciesId);
      const speciesName = b.scientificName + (b.commonName ? ` (${b.commonName})` : '');
      if (existing) {
        existing.batches.push(b);
      } else {
        map.set(b.speciesId, { speciesId: b.speciesId, speciesName, batches: [b] });
      }
    });
    return [...map.values()].sort((a, b) => a.speciesName.localeCompare(b.speciesName));
  }, [batches]);

  const remainingToWithdrawBySpecies = useMemo(() => {
    if (!selectedPlantingDate || draft.substratumId === undefined) {
      return undefined;
    }
    const selectedSubstratum = selectedPlantingDate.substrata.find(
      (substratum) => substratum.substratumId === draft.substratumId
    );
    return new Map(
      selectedSubstratum?.species.map((species) => [
        species.speciesId,
        Math.max(0, species.quantity - species.withdrawnQuantity),
      ]) ?? []
    );
  }, [draft.substratumId, selectedPlantingDate]);

  const destinationNurseryName = useMemo(() => {
    if (!isNurseryTransfer) {
      return undefined;
    }
    return (selectedOrganization?.facilities ?? []).find((f) => f.id === draft.destinationFacilityId)?.name;
  }, [draft.destinationFacilityId, isNurseryTransfer, selectedOrganization]);

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: theme.spacing(2),
      }}
    >
      {plantingDestination?.siteName && (
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            columnGap: theme.spacing(4),
            rowGap: theme.spacing(2),
            textAlign: 'left',
            paddingLeft: theme.spacing(2),
          }}
        >
          <Box>
            <Typography
              color={theme.palette.TwClrTxtSecondary}
              sx={{
                fontSize: '14px',
              }}
            >
              {strings.PLANTING_SITE}
            </Typography>
            <Typography
              sx={{
                fontSize: '14px',
              }}
            >
              {plantingDestination.siteName}
            </Typography>
          </Box>
          {plantingDestination.stratumName && (
            <Box>
              <Typography
                color={theme.palette.TwClrTxtSecondary}
                sx={{
                  fontSize: '14px',
                }}
              >
                {strings.STRATUM}
              </Typography>
              <Typography
                sx={{
                  fontSize: '14px',
                }}
              >
                {plantingDestination.stratumName}
              </Typography>
            </Box>
          )}
          {plantingDestination.substratumName && (
            <Box>
              <Typography
                color={theme.palette.TwClrTxtSecondary}
                sx={{
                  fontSize: '14px',
                }}
              >
                {strings.SUBSTRATUM}
              </Typography>
              <Typography
                sx={{
                  fontSize: '14px',
                }}
              >
                {plantingDestination.substratumName}
              </Typography>
            </Box>
          )}
        </Box>
      )}

      {(plantingSeasonName || selectedPlantingDate) && (
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            columnGap: theme.spacing(4),
            rowGap: theme.spacing(2),
            textAlign: 'left',
            paddingLeft: theme.spacing(2),
          }}
        >
          {plantingSeasonName && (
            <Box>
              <Typography
                color={theme.palette.TwClrTxtSecondary}
                sx={{
                  fontSize: '14px',
                }}
              >
                {strings.PLANTING_SEASON}
              </Typography>
              <Typography
                sx={{
                  fontSize: '14px',
                }}
              >
                {plantingSeasonName}
              </Typography>
            </Box>
          )}
          {selectedPlantingDate && (
            <Box>
              <Typography
                color={theme.palette.TwClrTxtSecondary}
                sx={{
                  fontSize: '14px',
                }}
              >
                {strings.PLANTING_DATE}
              </Typography>
              <Typography
                sx={{
                  fontSize: '14px',
                }}
              >
                {getMediumDate(selectedPlantingDate.date, activeLocale)}
              </Typography>
            </Box>
          )}
        </Box>
      )}

      {destinationNurseryName && (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: '110px 1fr',
            gap: theme.spacing(2),
            alignItems: 'center',
            textAlign: 'left',
            paddingLeft: theme.spacing(2),
          }}
        >
          <Typography
            color={theme.palette.TwClrTxtSecondary}
            sx={{
              fontSize: '14px',
            }}
          >
            {strings.NURSERY}
          </Typography>
          <Typography
            sx={{
              fontSize: '14px',
            }}
          >
            {destinationNurseryName}
          </Typography>
        </Box>
      )}

      {shouldShowSpeciesTargets && speciesTargets && speciesTargets.length > 0 && (
        <SpeciesTargetsTable rows={speciesTargets} />
      )}
      {batchesBySpecies.map((group) => (
        <SeedlingBatchBox
          key={group.speciesName}
          speciesName={group.speciesName}
          batches={group.batches}
          isPlanting={isPlanting}
          remainingToWithdraw={
            remainingToWithdrawBySpecies ? (remainingToWithdrawBySpecies.get(group.speciesId) ?? 0) : undefined
          }
          withdrawByBatch={draft.withdrawByBatch}
          setWithdrawByBatch={setWithdrawByBatch}
        />
      ))}
    </Box>
  );
};

export default QuantitiesStep;
