import React, { type JSX } from 'react';

import { Grid } from '@mui/material';

import OverviewItemCard from 'src/components/common/OverviewItemCard';
import { useLocalization } from 'src/providers/hooks';
import { ACCESSION_2_STATES, accessionState, stateName } from 'src/types/Accession';
import { SearchResponseElementWithId } from 'src/types/Search';
import useDeviceInfo from 'src/utils/useDeviceInfo';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';

const summarizeAccessions = (accessions: SearchResponseElementWithId[]) => {
  const statusCounts = new Map<string, number>();
  const seedBanks = new Set<string>();
  const projects = new Set<string>();
  let totalSeeds = 0;
  let totalWithdrawn = 0;

  for (const row of accessions) {
    const state = accessionState(row);
    if (state) {
      statusCounts.set(state, (statusCounts.get(state) ?? 0) + 1);
    }
    totalSeeds += Number(row['estimatedCount(raw)'] ?? 0) || 0;
    totalWithdrawn += Number(row['totalWithdrawnCount(raw)'] ?? 0) || 0;
    if (typeof row.facility_name === 'string' && row.facility_name) {
      seedBanks.add(row.facility_name);
    }
    if (typeof row.project_name === 'string' && row.project_name) {
      projects.add(row.project_name);
    }
  }

  return { statusCounts, seedBanks, projects, totalSeeds, totalWithdrawn };
};

const SpeciesAccessionSummary = ({ accessions }: { accessions: SearchResponseElementWithId[] }): JSX.Element => {
  const { strings } = useLocalization();
  const { isMobile } = useDeviceInfo();
  const numberFormatter = useNumberFormatter();
  const { statusCounts, seedBanks, projects, totalSeeds, totalWithdrawn } = summarizeAccessions(accessions);

  const totals = [
    { label: strings.TOTAL_SEEDS, value: numberFormatter.format(totalSeeds) },
    { label: strings.TOTAL_WITHDRAWN, value: numberFormatter.format(totalWithdrawn) },
    { label: strings.SEED_BANKS, value: Array.from(seedBanks).sort().join(', ') },
    ...(projects.size ? [{ label: strings.PROJECTS, value: Array.from(projects).sort().join(', ') }] : []),
  ];

  return (
    <Grid container columns={60} spacing={3}>
      {ACCESSION_2_STATES.filter((state) => state !== 'Used Up').map((state) => (
        <Grid key={state} size={isMobile ? 60 : 12}>
          <OverviewItemCard
            isEditable={false}
            title={stateName(state)}
            contents={numberFormatter.format(statusCounts.get(state) ?? 0)}
          />
        </Grid>
      ))}
      {totals.map(({ label, value }) => (
        <Grid key={label} size={isMobile ? 60 : 60 / totals.length}>
          <OverviewItemCard isEditable={false} title={label} contents={value} />
        </Grid>
      ))}
    </Grid>
  );
};

export default SpeciesAccessionSummary;
