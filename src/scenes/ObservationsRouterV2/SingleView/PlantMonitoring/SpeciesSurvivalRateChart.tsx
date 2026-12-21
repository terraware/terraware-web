import { type JSX, useMemo } from 'react';

import { Box } from '@mui/material';

import BarChart from 'src/components/common/Chart/BarChart';
import ChartMessage from 'src/components/common/Chart/ChartMessage';
import { useLocalization } from 'src/providers';
import { ObservationSpeciesResults } from 'src/types/Observations';

export type SpeciesSurvivalRateChartProps = {
  chartId: string;
  minHeight?: string;
  species?: ObservationSpeciesResults[];
  isTemporary?: boolean;
  isAdHoc?: boolean;
};

export default function SpeciesSurvivalRateChart({
  chartId,
  minHeight,
  species,
  isTemporary,
  isAdHoc,
}: SpeciesSurvivalRateChartProps): JSX.Element {
  type Data = {
    labels: string[];
    values: number[];
  };
  const { strings } = useLocalization();

  const chartData = useMemo(() => {
    const data: Data = { labels: [], values: [] };

    species?.forEach((speciesData) => {
      const { speciesName, speciesScientificName, survivalRate } = speciesData;

      if (survivalRate !== undefined && survivalRate !== null) {
        const label: string = speciesScientificName || speciesName || '';
        const value: number = survivalRate;
        data.labels.push(label);
        data.values.push(value);
      }
    });

    const hideData = isTemporary || data.values.length === 0;

    return {
      labels: hideData ? [] : data.labels,
      datasets: [
        {
          values: hideData ? [] : data.values,
        },
      ],
    };
  }, [species, isTemporary]);

  const hasData = chartData.datasets[0].values.length > 0;

  return (
    <Box
      sx={{
        position: 'relative',
        height: '100%',
      }}
    >
      {(isTemporary || isAdHoc || !hasData) && (
        <ChartMessage
          message={
            isAdHoc
              ? strings.SURVIVAL_RATE_IS_NOT_APPLICABLE_FOR_AD_HOC_PLOTS
              : isTemporary
                ? strings.SURVIVAL_RATE_NOT_CALCULATED_FOR_TEMPORARY_PLOTS
                : strings.DATA_IS_NOT_YET_AVAILABLE
          }
        />
      )}
      <Box>
        <BarChart chartId={chartId} chartData={chartData} barWidth={0} minHeight={minHeight} />
      </Box>
    </Box>
  );
}
