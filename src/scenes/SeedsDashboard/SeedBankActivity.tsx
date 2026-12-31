import { Alert, Box, Stack, Typography, useTheme } from '@mui/material';
import { IconTooltip } from '@terraware/web-components';
import { DateTime } from 'luxon';

import Card from 'src/components/common/Card';
import BarChart, { type BarChartProps } from 'src/components/common/Chart/BarChart';
import FormattedNumber from 'src/components/common/FormattedNumber';
import { useLocalization } from 'src/providers';
import {
  type GetSeedBankDashboardActivityApiArg,
  useGetSeedBankDashboardActivityQuery,
} from 'src/queries/generated/seedBankDashboard';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';
import { withdrawalPurposes } from 'src/utils/withdrawalPurposes';

const MonthlyChart = ({
  title,
  description,
  unit,
  total,
  ...chartProps
}: BarChartProps & { title: string; description: string; unit: string; total: number }) => {
  const { strings } = useLocalization();
  return (
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Stack direction='row' sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        <Stack direction='row' sx={{ alignItems: 'center' }}>
          <Typography component='h3' sx={{ fontWeight: 600 }}>
            {title}
          </Typography>
          <IconTooltip title={description} disableRightMargin />
        </Stack>
        <Typography variant='body2'>
          {strings.formatString(
            strings.X_COUNT_AND_UNIT,
            <strong>
              <FormattedNumber value={total} />
            </strong>,
            <>{unit}</>
          )}
        </Typography>
      </Stack>
      <Box sx={{ height: 160 }} role='img' aria-label={description}>
        <BarChart {...chartProps} barWidth={0} minHeight='0' />
      </Box>
    </Box>
  );
};

const SeedBankActivity = ({ scope }: { scope: GetSeedBankDashboardActivityApiArg }) => {
  const { strings, activeLocale } = useLocalization();
  const { palette } = useTheme();
  const { format } = useNumberFormatter();
  const { currentData, isError, isFetching } = useGetSeedBankDashboardActivityQuery(scope);
  const months = currentData?.months ?? [];
  const dates = months.map(({ month }) =>
    DateTime.fromISO(month, { locale: activeLocale === 'gx' ? 'fr' : (activeLocale ?? 'en') })
  );
  const labels = dates.map((date) => date.toLocaleString({ month: 'short' }));
  const fullMonths = dates.map((date) => date.toLocaleString({ month: 'long', year: 'numeric' }));
  const collected = months.map(({ accessionsCollected }) => accessionsCollected);
  const withdrawn = months.map(({ seedsWithdrawnByPurpose }) =>
    Object.values(seedsWithdrawnByPurpose).reduce((sum, quantity) => sum + quantity, 0)
  );
  const colors = [
    palette.TwClrBaseGreen500,
    palette.TwClrBaseBlue500,
    palette.TwClrBaseOrange500,
    palette.TwClrBaseGray400,
  ];
  const purposes = withdrawalPurposes(strings)
    .map(({ label, value }, i) => ({
      label,
      color: colors[i],
      values: months.map(({ seedsWithdrawnByPurpose }) => seedsWithdrawnByPurpose[value] || null),
    }))
    .filter(({ values }) => values.some(Boolean));
  const tooltipTitles = (values: number[]) =>
    fullMonths.map((month, index) => strings.formatString(strings.X_COLON_Y, month, format(values[index])).toString());
  const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0);

  return (
    <Stack spacing={2}>
      <Stack direction='row' sx={{ alignItems: 'baseline', flexWrap: 'wrap', columnGap: 1 }}>
        <Typography component='h2' sx={{ fontSize: 20, fontWeight: 600 }}>
          {strings.ACTIVITY}
        </Typography>
        <Typography variant='body2' sx={{ color: palette.TwClrTxtSecondary }}>
          {months.length > 12 ? `${fullMonths[0]} – ${fullMonths.at(-1)}` : strings.IN_THE_LAST_12_MONTHS}
        </Typography>
      </Stack>
      <Card busy={isFetching}>
        {isError && <Alert severity='error'>{strings.GENERIC_ERROR}</Alert>}
        {currentData &&
          (months.length === 0 ? (
            <Typography>{strings.NO_DATA_YET}</Typography>
          ) : (
            <Stack direction={{ xs: 'column', md: 'row' }} sx={{ gap: 3 }}>
              <MonthlyChart
                title={strings.ACCESSIONS_COLLECTED}
                description={strings.ACCESSIONS_COLLECTED_PER_MONTH}
                total={total(collected)}
                unit={strings.ACCESSIONS.toLocaleLowerCase()}
                chartId='seed-bank-accessions-collected'
                chartData={{
                  labels,
                  datasets: [{ color: palette.TwClrBaseBlue500, values: collected.map((value) => value || null) }],
                }}
                customTooltipTitles={fullMonths}
                customTooltipLabel={({ dataIndex }) => format(collected[dataIndex])}
              />
              <Stack sx={{ flex: 1, minWidth: 0, gap: 1 }}>
                <MonthlyChart
                  title={strings.SEEDS_WITHDRAWN}
                  description={strings.SEEDS_WITHDRAWN_PER_MONTH}
                  total={total(withdrawn)}
                  unit={strings.SEEDS.toLocaleLowerCase()}
                  chartId='seed-bank-seeds-withdrawn'
                  chartData={{ labels, datasets: purposes }}
                  customScales={{ x: { stacked: true }, y: { stacked: true, ticks: { precision: 0 } } }}
                  pluginsOptions={{ tooltip: { mode: 'index', intersect: true, displayColors: true } }}
                  customTooltipTitles={tooltipTitles(withdrawn)}
                  customTooltipLabel={({ dataset, parsed }) =>
                    strings.formatString(strings.X_COLON_Y, dataset.label ?? '', format(parsed.y ?? 0)).toString()
                  }
                />
                <Stack direction='row' sx={{ flexWrap: 'wrap', gap: 2 }}>
                  {purposes.map(({ label, color }) => (
                    <Stack key={label} direction='row' sx={{ alignItems: 'center', gap: 0.5 }}>
                      <Box sx={{ bgcolor: color, width: 12, height: 12, borderRadius: 0.5 }} />
                      <Typography variant='body2'>{label}</Typography>
                    </Stack>
                  ))}
                </Stack>
              </Stack>
            </Stack>
          ))}
      </Card>
    </Stack>
  );
};

export default SeedBankActivity;
