import { type JSX, useCallback, useEffect, useMemo } from 'react';

import { Box, Typography, useTheme } from '@mui/material';
import { Icon, Tooltip } from '@terraware/web-components';
import { ChartTypeRegistry, TooltipItem } from 'chart.js';

import BarChart from 'src/components/common/Chart/BarChart';
import PieChart from 'src/components/common/Chart/PieChart';
import OverviewItemCard from 'src/components/common/OverviewItemCard';
import { useOrganizationSpecies } from 'src/hooks/useOrganizationSpecies';
import {
  useGetPlantingSiteReportedPlantsQuery,
  useLazyGetPlantingSiteQuery,
  useListPlantingSiteReportedPlantsQuery,
} from 'src/queries/generated/plantingSites';
import strings from 'src/strings';
import { truncate } from 'src/utils/text';
import { useNumberFormatter } from 'src/utils/useNumberFormatter';

const MAX_SPECIES_NAME_LENGTH = 20;

type PlantsReportedPerSpeciesCardProps = {
  newVersion?: boolean;
  plantingSiteId?: number;
  projectId?: number | 'all';
  organizationId?: number;
  stratumId?: number;
};

export default function PlantsReportedPerSpeciesCard({
  newVersion,
  plantingSiteId,
  projectId,
  organizationId,
  stratumId,
}: PlantsReportedPerSpeciesCardProps): JSX.Element | undefined {
  const [getPlantingSite, getPlantingSiteResponse] = useLazyGetPlantingSiteQuery();
  const plantingSite = useMemo(() => getPlantingSiteResponse.data?.site, [getPlantingSiteResponse]);

  useEffect(() => {
    if (plantingSiteId) {
      void getPlantingSite({ id: plantingSiteId, includeZones: false }, true);
    }
  }, [getPlantingSite, plantingSiteId]);

  if (typeof projectId === 'number' && plantingSiteId === undefined) {
    return <RolledUpCard projectId={projectId} organizationId={organizationId} />;
  } else if (plantingSite && !plantingSite?.strata?.length) {
    return (
      <SiteWithoutStrataCard plantingSiteId={plantingSite.id} newVersion={newVersion} organizationId={organizationId} />
    );
  } else if (plantingSite && plantingSite?.strata?.length) {
    return (
      <SiteWithStrataCard
        plantingSiteId={plantingSite.id}
        newVersion={newVersion}
        organizationId={organizationId}
        stratumId={stratumId}
      />
    );
  } else {
    return (
      <ChartData plantingSiteId={plantingSiteId} tooltipTitles={[]} labels={[]} values={[]} newVersion={newVersion} />
    );
  }
}

const calculateSpeciesQuantities = (plantings: { plants: number; scientificName: string }[], newVersion?: boolean) => {
  const speciesQuantities: Record<string, number> = {};
  plantings?.forEach((planting) => {
    const { scientificName, plants } = planting;
    if (newVersion) {
      if (!speciesQuantities[scientificName] && Object.keys(speciesQuantities).length >= 4) {
        const minSpecies = Object.keys(speciesQuantities).reduce((currentMin, sp) => {
          if (sp !== strings.OTHER_SPECIES && speciesQuantities[sp] < speciesQuantities[currentMin]) {
            return sp;
          }
          return currentMin;
        }, Object.keys(speciesQuantities)[0]);

        if (plants > speciesQuantities[minSpecies]) {
          speciesQuantities[scientificName] = plants;
          speciesQuantities[strings.OTHER_SPECIES] = speciesQuantities[strings.OTHER_SPECIES]
            ? speciesQuantities[strings.OTHER_SPECIES] + speciesQuantities[minSpecies]
            : speciesQuantities[minSpecies];
          delete speciesQuantities[minSpecies];
        } else {
          speciesQuantities[strings.OTHER_SPECIES] = speciesQuantities[strings.OTHER_SPECIES]
            ? speciesQuantities[strings.OTHER_SPECIES] + plants
            : plants;
        }
      } else {
        if (!speciesQuantities[scientificName]) {
          speciesQuantities[scientificName] = plants;
        } else {
          speciesQuantities[scientificName] += plants;
        }
      }
    } else {
      if (!speciesQuantities[scientificName]) {
        speciesQuantities[scientificName] = plants;
      } else {
        speciesQuantities[scientificName] += plants;
      }
    }
  });

  return speciesQuantities;
};

const RolledUpCard = ({ projectId, organizationId }: { projectId: number; organizationId?: number }): JSX.Element => {
  const { species: orgSpecies } = useOrganizationSpecies({ organizationId });

  const listReportedPlantsResponse = useListPlantingSiteReportedPlantsQuery({ projectId });
  const reportedPlants = useMemo(() => listReportedPlantsResponse.data?.sites ?? [], [listReportedPlantsResponse]);

  const speciesQuantities = useMemo(() => {
    const transformedPlantings = reportedPlants
      .flatMap((site) => site.species)
      .map((sp) => ({
        plants: sp.totalPlants,
        scientificName: orgSpecies.find((s) => s.id === sp.id)?.scientificName || '',
      }));
    return calculateSpeciesQuantities(transformedPlantings, true);
  }, [reportedPlants, orgSpecies]);

  const labels = useMemo(
    () => Object.keys(speciesQuantities).map((name) => truncate(name, MAX_SPECIES_NAME_LENGTH)),
    [speciesQuantities]
  );
  const values = useMemo(() => Object.values(speciesQuantities), [speciesQuantities]);
  const tooltipTitles = useMemo(() => Object.keys(speciesQuantities), [speciesQuantities]);

  return <ChartData tooltipTitles={tooltipTitles} labels={labels} values={values} newVersion={true} />;
};

const SiteWithoutStrataCard = ({
  plantingSiteId,
  newVersion,
  organizationId,
}: {
  plantingSiteId: number;
  newVersion?: boolean;
  organizationId?: number;
}): JSX.Element => {
  const plantingsResponse = useGetPlantingSiteReportedPlantsQuery(plantingSiteId);
  const speciesPlantings = useMemo(() => plantingsResponse.data?.site?.species ?? [], [plantingsResponse.data?.site]);
  const { species: orgSpecies } = useOrganizationSpecies({ organizationId });

  const speciesQuantities = useMemo(() => {
    const transformedPlantings = speciesPlantings?.map((planting) => ({
      plants: planting.totalPlants,
      scientificName: orgSpecies.find((species) => planting.id === species.id)?.scientificName ?? '',
    }));
    return calculateSpeciesQuantities(transformedPlantings, newVersion);
  }, [speciesPlantings, newVersion, orgSpecies]);

  const labels = useMemo(
    () => Object.keys(speciesQuantities).map((name) => truncate(name, MAX_SPECIES_NAME_LENGTH)),
    [speciesQuantities]
  );
  const values = useMemo(() => Object.values(speciesQuantities), [speciesQuantities]);
  const tooltipTitles = useMemo(() => Object.keys(speciesQuantities), [speciesQuantities]);

  return (
    <ChartData
      plantingSiteId={plantingSiteId}
      tooltipTitles={tooltipTitles}
      labels={labels}
      values={values}
      newVersion={newVersion}
    />
  );
};

const SiteWithStrataCard = ({
  plantingSiteId,
  newVersion,
  organizationId,
  stratumId,
}: {
  plantingSiteId: number;
  newVersion?: boolean;
  organizationId?: number;
  stratumId?: number;
}): JSX.Element => {
  const plantingSiteReportedPlantsResponse = useGetPlantingSiteReportedPlantsQuery(plantingSiteId);
  const plantingSiteReportedPlants = useMemo(
    () => plantingSiteReportedPlantsResponse.data?.site,
    [plantingSiteReportedPlantsResponse]
  );
  const reportedPlants = useMemo(
    () =>
      stratumId === undefined
        ? plantingSiteReportedPlants
        : plantingSiteReportedPlants?.strata.find((stratum) => stratum.id === stratumId),
    [plantingSiteReportedPlants, stratumId]
  );
  const { species: orgSpecies } = useOrganizationSpecies({ organizationId });

  const speciesQuantities = useMemo(() => {
    if (reportedPlants && orgSpecies) {
      const transformedPlantings = reportedPlants.species
        .map((population) => {
          const speciesName = orgSpecies.find((species) => species.id === population.id)?.scientificName ?? '';
          return {
            plants: population.totalPlants,
            scientificName: speciesName,
          };
        })
        .filter((tp) => tp !== undefined);
      return calculateSpeciesQuantities(transformedPlantings, newVersion);
    } else {
      return [];
    }
  }, [reportedPlants, orgSpecies, newVersion]);

  const labels = useMemo(
    () => Object.keys(speciesQuantities).map((name) => truncate(name, MAX_SPECIES_NAME_LENGTH)),
    [speciesQuantities]
  );
  const values = useMemo(() => Object.values(speciesQuantities), [speciesQuantities]);
  const tooltipTitles = useMemo(() => Object.keys(speciesQuantities), [speciesQuantities]);

  return (
    <ChartData
      plantingSiteId={stratumId ?? plantingSiteId}
      tooltipTitles={tooltipTitles}
      labels={labels}
      values={values}
      newVersion={newVersion}
    />
  );
};

type ChartDataProps = {
  plantingSiteId?: number;
  tooltipTitles?: string[];
  labels?: string[];
  values?: number[];
  newVersion?: boolean;
};

const ChartData = ({
  plantingSiteId,
  tooltipTitles,
  labels,
  values,
  newVersion,
}: ChartDataProps): JSX.Element | undefined => {
  const theme = useTheme();
  const numberFormatter = useNumberFormatter();

  const tooltipRenderer = useCallback(
    (tooltipItem: TooltipItem<keyof ChartTypeRegistry>) => {
      const rawValue = tooltipItem.dataset.data[tooltipItem.dataIndex];
      const numValue = typeof rawValue === 'number' ? rawValue : parseFloat(rawValue?.toString() || '0');
      return numberFormatter.format(numValue);
    },
    [numberFormatter]
  );

  const chartData = useMemo(() => {
    return {
      labels: labels ?? [],
      datasets: [
        {
          values: values ?? [],
        },
      ],
    };
  }, [labels, values]);

  if (!chartData) {
    return undefined;
  }

  return newVersion ? (
    <Box>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <Typography
          sx={{
            fontSize: '20px',
            fontWeight: 600,
            marginRight: 1,
          }}
        >
          {strings.PLANTED_SPECIES}
        </Typography>
        <Tooltip title={strings.PLANTED_SPECIES_TOOLTIP}>
          <Box
            sx={{
              display: 'flex',
            }}
          >
            <Icon fillColor={theme.palette.TwClrIcnInfo} name='info' size='small' />
          </Box>
        </Tooltip>
      </Box>
      <Box
        sx={{
          height: '250px',
          marginTop: 3,
          marginBottom: 6,
        }}
      >
        <PieChart
          key={`${plantingSiteId ?? 'project'}_${values?.length}`}
          chartId='plantsBySpecies'
          chartData={chartData}
          customTooltipLabel={tooltipRenderer}
          maxWidth='100%'
          pluginsOptions={{
            emptyDoughnut: {
              color: theme.palette.TwClrBaseGray050,
              width: 100,
              radiusDecrease: 70,
            },
          }}
        />
      </Box>
    </Box>
  ) : (
    <OverviewItemCard
      isEditable={false}
      contents={
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <Typography
            sx={{
              fontSize: '16px',
              fontWeight: 600,
              marginBottom: theme.spacing(5),
            }}
          >
            {strings.REPORTED_PLANTS_PER_SPECIES_CARD_TITLE}
          </Typography>
          <Box>
            <BarChart
              key={`${plantingSiteId}_${values?.length}`}
              elementColor={theme.palette.TwClrBasePurple300}
              chartId='plantsBySpecies'
              chartData={chartData}
              customTooltipLabel={tooltipRenderer}
              customTooltipTitles={tooltipTitles}
              maxWidth='100%'
              minHeight='127px'
              yLimits={!values?.length ? { min: 0, max: 200 } : undefined}
              barWidth={0}
            />
          </Box>
        </Box>
      }
    />
  );
};
