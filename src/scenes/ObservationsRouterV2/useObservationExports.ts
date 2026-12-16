import { useCallback, useMemo } from 'react';

import { getDateDisplayValue } from '@terraware/web-components/utils';
import sanitize from 'sanitize-filename';

import { APP_PATHS } from 'src/constants';
import { useOrganizationSpecies } from 'src/hooks/useOrganizationSpecies';
import { useLocalization, useOrganization } from 'src/providers';
import {
  useLazyExportBiomassPlotsCsvQuery,
  useLazyExportBiomassSpeciesCsvQuery,
  useLazyExportBiomassTreesShrubsCsvQuery,
  useLazyExportObservationGpxQuery,
} from 'src/queries/exports/observations';
import { ObservationResultsPayload, useLazyGetObservationResultsQuery } from 'src/queries/generated/observations';
import { PlantingSitePayload, useLazyGetPlantingSiteQuery } from 'src/queries/generated/plantingSites';
import { getConditionString } from 'src/redux/features/observations/utils';
import { AdHocObservationResults, getPlotStatus } from 'src/types/Observations';
import { MultiPolygon } from 'src/types/Tracking';
import { downloadCsv, makeCsv } from 'src/utils/csv';
import { getShortDate } from 'src/utils/dateFormatter';
import downloadZipFile, { downloadBlob } from 'src/utils/downloadZipFile';
import { useDefaultTimeZone } from 'src/utils/useTimeZoneUtils';

import {
  AdHocPlotCalculationsRow,
  PlotCalculationsRow,
  StratumCalculationsRow,
  getPlotCalculationsRows,
  getStratumCalculationsRows,
  makeAdHocPlotCalculationsCsv,
  makePlotCalculationsCsv,
  makeStratumCalculationsCsv,
} from './biomassCalculationsCsv';
import { makeAdHocObservationsCsv } from './exportAdHocObservations';

const useObservationExports = () => {
  const { activeLocale, strings } = useLocalization();
  const { selectedOrganization } = useOrganization();
  const defaultTimeZone = useDefaultTimeZone().get().id;
  const [getObservationResults] = useLazyGetObservationResultsQuery();
  const [exportBiomassPlots] = useLazyExportBiomassPlotsCsvQuery();
  const [exportBiomassSpecies] = useLazyExportBiomassSpeciesCsvQuery();
  const [exportBiomassTreesShrubs] = useLazyExportBiomassTreesShrubsCsvQuery();
  const [exportObservationGpx] = useLazyExportObservationGpxQuery();
  const [getPlantingSite] = useLazyGetPlantingSiteQuery();

  const { species } = useOrganizationSpecies();

  const scientificNamesById = useMemo(
    () =>
      species.reduce(
        (speciesData, nextSpecies) => {
          speciesData[nextSpecies.id] = nextSpecies.scientificName;
          return speciesData;
        },
        {} as { [id: number]: string }
      ),
    [species]
  );

  const makeObservationCsv = useCallback(
    (observationResults: ObservationResultsPayload, plantingSite: PlantingSitePayload, timezone?: string) => {
      const columnHeaders = [
        {
          key: 'monitoringPlotNumber',
          displayLabel: strings.MONITORING_PLOT,
        },
        {
          key: 'stratumName',
          displayLabel: strings.STRATUM,
        },
        {
          key: 'substratumName',
          displayLabel: strings.SUBSTRATUM,
        },
        {
          key: 'dateObserved',
          displayLabel: strings.DATE_OBSERVED,
        },
        {
          key: 'status',
          displayLabel: strings.STATUS,
        },
        {
          key: 'plotType',
          displayLabel: strings.MONITORING_PLOT_TYPE,
        },
        {
          key: 'southwestLatitude',
          displayLabel: strings.SOUTHWEST_CORNER_LATITUDE,
        },
        {
          key: 'southwestLongitude',
          displayLabel: strings.SOUTHWEST_CORNER_LONGITUDE,
        },
        {
          key: 'northwestLatitude',
          displayLabel: strings.NORTHWEST_CORNER_LATITUDE,
        },
        {
          key: 'northwestLongitude',
          displayLabel: strings.NORTHWEST_CORNER_LONGITUDE,
        },
        {
          key: 'southeastLatitude',
          displayLabel: strings.SOUTHEAST_CORNER_LATITUDE,
        },
        {
          key: 'southeastLongitude',
          displayLabel: strings.SOUTHEAST_CORNER_LONGITUDE,
        },
        {
          key: 'northeastLatitude',
          displayLabel: strings.NORTHEAST_CORNER_LATITUDE,
        },
        {
          key: 'northeastLongitude',
          displayLabel: strings.NORTHEAST_CORNER_LONGITUDE,
        },
        {
          key: 'gpsFieldSouthwestLatitude',
          displayLabel: strings.SOUTHWEST_CORNER_FIELD_LATITUDE,
        },
        {
          key: 'gpsFieldSouthwestLongitude',
          displayLabel: strings.SOUTHWEST_CORNER_FIELD_LONGITUDE,
        },
        {
          key: 'gpsFieldNorthwestLatitude',
          displayLabel: strings.NORTHWEST_CORNER_FIELD_LATITUDE,
        },
        {
          key: 'gpsFieldNorthwestLongitude',
          displayLabel: strings.NORTHWEST_CORNER_FIELD_LONGITUDE,
        },
        {
          key: 'gpsFieldSoutheastLatitude',
          displayLabel: strings.SOUTHEAST_CORNER_FIELD_LATITUDE,
        },
        {
          key: 'gpsFieldSoutheastLongitude',
          displayLabel: strings.SOUTHEAST_CORNER_FIELD_LONGITUDE,
        },
        {
          key: 'gpsFieldNortheastLatitude',
          displayLabel: strings.NORTHEAST_CORNER_FIELD_LATITUDE,
        },
        {
          key: 'gpsFieldNortheastLongitude',
          displayLabel: strings.NORTHEAST_CORNER_FIELD_LONGITUDE,
        },
        {
          key: 'totalPlants',
          displayLabel: strings.TOTAL_PLANTS_OBSERVED,
        },
        {
          key: 'totalExisting',
          displayLabel: strings.PREEXISTING_PLANTS_OBSERVED,
        },
        {
          key: 'totalLive',
          displayLabel: strings.LIVE_PLANTS_OBSERVED,
        },
        {
          key: 'totalDead',
          displayLabel: strings.DEAD_PLANTS_OBSERVED,
        },
        {
          key: 'totalSpecies',
          displayLabel: strings.TOTAL_SPECIES_OBSERVED,
        },
        {
          key: 'plantingDensity',
          displayLabel: strings.PLANT_DENSITY,
        },
        {
          key: 'survivalRate',
          displayLabel: strings.SURVIVAL_RATE,
        },
        {
          key: 'conditions',
          displayLabel: strings.PLOT_CONDITIONS,
        },
        {
          key: 'notes',
          displayLabel: strings.FIELD_NOTES,
        },
        {
          key: 'optionalLatitude',
          displayLabel: strings.OPTIONAL_LATITUDE_OF_PLOT,
        },
        {
          key: 'optionalLongitude',
          displayLabel: strings.OPTIONAL_LONGITUDE_OF_PLOT,
        },
        {
          key: 'currentStratumName',
          displayLabel: strings.STRATUM_CURRENT,
        },
        {
          key: 'currentSubstratumName',
          displayLabel: strings.SUBSTRATUM_CURRENT,
        },
        {
          key: 'detailsLink',
          displayLabel: strings.LINK_TO_PLOT_OBSERVATION_DETAILS,
        },
      ];

      const data = observationResults.strata.flatMap((stratum) =>
        stratum.substrata.flatMap((substratum) =>
          substratum.monitoringPlots.map((monitoringPlot) => {
            const allSpecies = monitoringPlot.unknownSpecies
              ? [...monitoringPlot.species, monitoringPlot.unknownSpecies]
              : monitoringPlot.species;
            const [totalDead, totalExisting, totalLive] =
              allSpecies.length > 0
                ? allSpecies.reduce(
                    (acc, observedSpecies) => [
                      acc[0] + observedSpecies.totalDead,
                      acc[1] + observedSpecies.totalExisting,
                      acc[2] + observedSpecies.totalLive,
                    ],
                    [0, 0, 0]
                  )
                : [undefined, undefined, undefined];
            const totalPlants =
              totalDead !== undefined && totalExisting !== undefined && totalLive !== undefined
                ? totalDead + totalExisting + totalLive
                : undefined;

            const pathPattern = APP_PATHS.OBSERVATION_MONITORING_PLOT_DETAILS_V2;
            const detailsLink = new URL(
              pathPattern
                .replace(':observationId', observationResults.observationId.toString())
                .replace(':stratumName', encodeURIComponent(stratum.name))
                .replace(':monitoringPlotId', monitoringPlot.monitoringPlotId.toString()),
              location.href
            ).toString();

            const dateObserved = monitoringPlot.completedTime
              ? getDateDisplayValue(monitoringPlot.completedTime, timezone)
              : '';

            // Plot polygon has a single ring of coordinates. They're in order SW-SE-NE-NW-SW, with
            // longitude first in each coordinate pair.
            const plotCoordinates: number[][] = monitoringPlot.boundary.coordinates[0];

            const gpsFieldCoordinatesByPosition = monitoringPlot.photos.reduce(
              (acc, photo) => {
                if (photo.type === 'Plot' && photo.position && photo.gpsCoordinates) {
                  acc[photo.position] = photo.gpsCoordinates.coordinates;
                }
                return acc;
              },
              {} as Partial<
                Record<'SouthwestCorner' | 'SoutheastCorner' | 'NortheastCorner' | 'NorthwestCorner', number[]>
              >
            );

            const optionalLatitude =
              monitoringPlot.coordinates.length > 0
                ? monitoringPlot.coordinates[0].gpsCoordinates.coordinates[1]
                : undefined;
            const optionalLongitude =
              monitoringPlot.coordinates.length > 0
                ? monitoringPlot.coordinates[0].gpsCoordinates.coordinates[0]
                : undefined;

            const gpsFieldSouthwest = gpsFieldCoordinatesByPosition.SouthwestCorner;
            const gpsFieldNorthwest = gpsFieldCoordinatesByPosition.NorthwestCorner;
            const gpsFieldSoutheast = gpsFieldCoordinatesByPosition.SoutheastCorner;
            const gpsFieldNortheast = gpsFieldCoordinatesByPosition.NortheastCorner;

            const plotConditions = monitoringPlot.conditions
              .map((condition) => getConditionString(condition))
              .join(', ');

            const currentStratum =
              monitoringPlot.currentStratumId !== undefined
                ? plantingSite.strata?.find((s) => s.id === monitoringPlot.currentStratumId)
                : undefined;
            const currentSubstratum =
              currentStratum !== undefined && monitoringPlot.currentSubstratumId !== undefined
                ? currentStratum.substrata?.find((ss) => ss.id === monitoringPlot.currentSubstratumId)
                : undefined;

            return {
              conditions: plotConditions,
              currentStratumName: currentStratum?.name ?? strings.OUTSIDE_CURRENT_SITE,
              currentSubstratumName: currentSubstratum?.name ?? strings.OUTSIDE_CURRENT_SITE,
              dateObserved,
              detailsLink,
              gpsFieldNortheastLatitude: gpsFieldNortheast?.[1],
              gpsFieldNortheastLongitude: gpsFieldNortheast?.[0],
              gpsFieldNorthwestLatitude: gpsFieldNorthwest?.[1],
              gpsFieldNorthwestLongitude: gpsFieldNorthwest?.[0],
              gpsFieldSoutheastLatitude: gpsFieldSoutheast?.[1],
              gpsFieldSoutheastLongitude: gpsFieldSoutheast?.[0],
              gpsFieldSouthwestLatitude: gpsFieldSouthwest?.[1],
              gpsFieldSouthwestLongitude: gpsFieldSouthwest?.[0],
              northeastLatitude: plotCoordinates[2][1],
              northeastLongitude: plotCoordinates[2][0],
              northwestLatitude: plotCoordinates[3][1],
              northwestLongitude: plotCoordinates[3][0],
              notes: monitoringPlot.notes,
              monitoringPlotNumber: monitoringPlot.monitoringPlotNumber,
              optionalLatitude,
              optionalLongitude,
              plantingDensity: monitoringPlot.plantingDensity,
              plotType: monitoringPlot.isPermanent ? strings.PERMANENT : strings.TEMPORARY,
              southeastLatitude: plotCoordinates[1][1],
              southeastLongitude: plotCoordinates[1][0],
              southwestLatitude: plotCoordinates[0][1],
              southwestLongitude: plotCoordinates[0][0],
              status: getPlotStatus(monitoringPlot.status, strings),
              stratumName: stratum.name,
              substratumName: substratum.name,
              survivalRate: monitoringPlot.survivalRate,
              totalDead,
              totalExisting,
              totalLive,
              totalPlants,
              totalSpecies: monitoringPlot.totalSpecies,
            };
          })
        )
      );

      data.sort((a, b) => b.monitoringPlotNumber - a.monitoringPlotNumber);

      return makeCsv(columnHeaders, data, false);
    },
    [strings]
  );

  const makePlotLocationsCsv = useCallback(
    (observationResults: ObservationResultsPayload): Blob => {
      const columnHeaders = [
        {
          key: 'monitoringPlotNumber',
          displayLabel: strings.MONITORING_PLOT,
        },
        {
          key: 'stratumName',
          displayLabel: strings.STRATUM,
        },
        {
          key: 'substratumName',
          displayLabel: strings.SUBSTRATUM,
        },
        {
          key: 'plotType',
          displayLabel: strings.MONITORING_PLOT_TYPE,
        },
        {
          key: 'southwestLatitude',
          displayLabel: strings.SOUTHWEST_CORNER_LATITUDE,
        },
        {
          key: 'southwestLongitude',
          displayLabel: strings.SOUTHWEST_CORNER_LONGITUDE,
        },
        {
          key: 'northwestLatitude',
          displayLabel: strings.NORTHWEST_CORNER_LATITUDE,
        },
        {
          key: 'northwestLongitude',
          displayLabel: strings.NORTHWEST_CORNER_LONGITUDE,
        },
        {
          key: 'southeastLatitude',
          displayLabel: strings.SOUTHEAST_CORNER_LATITUDE,
        },
        {
          key: 'southeastLongitude',
          displayLabel: strings.SOUTHEAST_CORNER_LONGITUDE,
        },
        {
          key: 'northeastLatitude',
          displayLabel: strings.NORTHEAST_CORNER_LATITUDE,
        },
        {
          key: 'northeastLongitude',
          displayLabel: strings.NORTHEAST_CORNER_LONGITUDE,
        },
      ];

      const data = observationResults.strata.flatMap((stratum) =>
        stratum.substrata.flatMap((substratum) =>
          substratum.monitoringPlots.map((monitoringPlot) => {
            // Plot polygon has a single ring of coordinates. They're in order SW-SE-NE-NW-SW, with
            // longitude first in each coordinate pair.
            const plotCoordinates: number[][] = monitoringPlot.boundary.coordinates[0];

            return {
              monitoringPlotNumber: monitoringPlot.monitoringPlotNumber,
              northeastLatitude: plotCoordinates[2][1],
              northeastLongitude: plotCoordinates[2][0],
              northwestLatitude: plotCoordinates[3][1],
              northwestLongitude: plotCoordinates[3][0],
              plotType: monitoringPlot.isPermanent ? strings.PERMANENT : strings.TEMPORARY,
              southeastLatitude: plotCoordinates[1][1],
              southeastLongitude: plotCoordinates[1][0],
              southwestLatitude: plotCoordinates[0][1],
              southwestLongitude: plotCoordinates[0][0],
              stratumName: stratum.name,
              substratumName: substratum.name,
            };
          })
        )
      );

      data.sort((a, b) => b.monitoringPlotNumber - a.monitoringPlotNumber);

      return makeCsv(columnHeaders, data, false);
    },
    [strings]
  );

  const makePlotSpeciesCsv = useCallback(
    (observationResults: ObservationResultsPayload): Blob => {
      const columnHeaders = [
        {
          key: 'monitoringPlot',
          displayLabel: strings.MONITORING_PLOT,
        },
        {
          key: 'scientificName',
          displayLabel: strings.SPECIES_SCIENTIFIC_NAME,
        },
        {
          key: 'totalPlants',
          displayLabel: strings.TOTAL_PLANTS_OBSERVED,
        },
        {
          key: 'preExistingPlants',
          displayLabel: strings.PREEXISTING_PLANTS_OBSERVED,
        },
        {
          key: 'livePlants',
          displayLabel: strings.LIVE_PLANTS_OBSERVED,
        },
        {
          key: 'deadPlants',
          displayLabel: strings.DEAD_PLANTS_OBSERVED,
        },
      ];

      const data = observationResults.strata.flatMap((stratum) =>
        stratum.substrata.flatMap((substratum) =>
          substratum.monitoringPlots.flatMap((monitoringPlot) => {
            const allSpecies = monitoringPlot.unknownSpecies
              ? [...monitoringPlot.species, monitoringPlot.unknownSpecies]
              : monitoringPlot.species;
            return allSpecies.map((observedSpecies) => {
              let speciesName: string;
              if (observedSpecies.speciesId) {
                speciesName = scientificNamesById[observedSpecies.speciesId];
              } else if (observedSpecies.speciesName) {
                speciesName = strings.formatString(strings.OTHER_VALUE, observedSpecies.speciesName) as string;
              } else {
                speciesName = strings.UNKNOWN;
              }

              return {
                monitoringPlot: monitoringPlot.monitoringPlotNumber,
                scientificName: speciesName,
                totalPlants: observedSpecies.totalDead + observedSpecies.totalExisting + observedSpecies.totalLive,
                preExistingPlants: observedSpecies.totalExisting,
                livePlants: observedSpecies.totalLive,
                deadPlants: observedSpecies.totalDead,
              };
            });
          })
        )
      );

      data.sort((a, b) => b.monitoringPlot - a.monitoringPlot);

      return makeCsv(columnHeaders, data, false);
    },
    [scientificNamesById, strings]
  );

  /** `[Planting site name]-[Observation date]`, which every observation export file starts with. */
  const getFileNamePrefix = useCallback(
    async (observationId: number) => {
      const results = await getObservationResults({ observationId, depth: 'Plant' }, true).unwrap();
      const observationResults = results.observation;
      const siteResults = await getPlantingSite(
        { id: observationResults.plantingSiteId, includeZones: false },
        true
      ).unwrap();
      const site = siteResults.site;

      const completedDate = observationResults.completedTime
        ? getDateDisplayValue(
            observationResults.completedTime,
            site.timeZone ?? selectedOrganization?.timeZone ?? defaultTimeZone
          )
        : undefined;

      return `${site.name}-${completedDate ?? observationResults.startDate}`;
    },
    [defaultTimeZone, getObservationResults, getPlantingSite, selectedOrganization?.timeZone]
  );

  const downloadStratumCalculationsCsv = useCallback(
    async (observationId: number, rows: StratumCalculationsRow[]) => {
      const prefix = await getFileNamePrefix(observationId);
      const fileName = `${prefix}-${strings.STRATUM_LEVEL_CALCULATIONS_FILENAME_SUFFIX}`;
      // The blob goes out as it was built: reading it as text would drop the byte order mark that
      // tells Excel the file is UTF-8.
      downloadBlob(`${sanitize(fileName)}.csv`, makeStratumCalculationsCsv(rows, strings));
    },
    [getFileNamePrefix, strings]
  );

  const downloadPlotCalculationsCsv = useCallback(
    async (observationId: number, rows: PlotCalculationsRow[]) => {
      const prefix = await getFileNamePrefix(observationId);
      const fileName = `${prefix}-${strings.PLOT_LEVEL_CALCULATIONS_FILENAME_SUFFIX}`;
      downloadBlob(`${sanitize(fileName)}.csv`, makePlotCalculationsCsv(rows, strings));
    },
    [getFileNamePrefix, strings]
  );

  const downloadObservationResults = useCallback(
    async (observationId: number) => {
      const results = await getObservationResults({ observationId, depth: 'Plant' }, true).unwrap();
      const observationResults = results.observation;

      const siteResults = await getPlantingSite(
        { id: observationResults.plantingSiteId, includeZones: false },
        true
      ).unwrap();
      const site = siteResults.site;

      const completedDate = observationResults.completedTime
        ? getDateDisplayValue(observationResults.completedTime, site.timeZone ?? selectedOrganization?.timeZone)
        : strings.INCOMPLETE;

      const prefix = `${site.name}-${completedDate}`;
      const dirName = `${prefix}-${strings.OBSERVATION}`;

      return downloadZipFile({
        dirName,
        files: [
          {
            fileName: dirName,
            content: makeObservationCsv(observationResults, site, site.timeZone ?? selectedOrganization?.timeZone),
          },
          {
            fileName: `${prefix}-${strings.SPECIES}`,
            content: makePlotSpeciesCsv(observationResults),
          },
        ],
        suffix: '.csv',
      });
    },
    [
      getObservationResults,
      getPlantingSite,
      makeObservationCsv,
      makePlotSpeciesCsv,
      selectedOrganization?.timeZone,
      strings.INCOMPLETE,
      strings.OBSERVATION,
      strings.SPECIES,
    ]
  );

  const downloadObservationCsv = useCallback(
    async (observationId: number) => {
      const results = await getObservationResults({ observationId, depth: 'Plant' }, true).unwrap();
      const observationResults = results.observation;

      const siteResults = await getPlantingSite(
        { id: observationResults.plantingSiteId, includeZones: false },
        true
      ).unwrap();
      const site = siteResults.site;

      const fileBlob = makePlotLocationsCsv(observationResults);

      const completedDate = observationResults.completedTime
        ? getDateDisplayValue(
            observationResults.completedTime,
            site.timeZone ?? selectedOrganization?.timeZone ?? defaultTimeZone
          )
        : undefined;
      const observationDate = getShortDate(completedDate ?? observationResults.startDate, activeLocale);

      const sanitizedSiteName = sanitize(site.name);
      const fileName = `${sanitizedSiteName}-Plot-Locations-${observationDate}`;

      const fileContent = await fileBlob.text();

      downloadCsv(fileName, fileContent);
    },
    [
      activeLocale,
      defaultTimeZone,
      getObservationResults,
      getPlantingSite,
      makePlotLocationsCsv,
      selectedOrganization?.timeZone,
    ]
  );

  const downloadObservationGpx = useCallback(
    async (observationId: number) => {
      const content = await exportObservationGpx(observationId, true).unwrap();
      const results = await getObservationResults({ observationId, depth: 'Plant' }, true).unwrap();
      const observationResults = results.observation;

      const siteResults = await getPlantingSite(
        { id: observationResults.plantingSiteId, includeZones: false },
        true
      ).unwrap();
      const site = siteResults.site;

      const completedDate = observationResults.completedTime
        ? getDateDisplayValue(
            observationResults.completedTime,
            site.timeZone ?? selectedOrganization?.timeZone ?? defaultTimeZone
          )
        : undefined;
      const observationDate = getShortDate(completedDate ?? observationResults.startDate, activeLocale);

      const sanitizedSiteName = sanitize(site.name);
      const fileName = `${sanitizedSiteName}-Plot-Locations-${observationDate}.gpx`;

      const encodedUri = 'data:application/gpx+xml;charset=utf-8,' + encodeURIComponent(content);

      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', fileName);
      link.click();
    },
    [
      activeLocale,
      defaultTimeZone,
      exportObservationGpx,
      getObservationResults,
      getPlantingSite,
      selectedOrganization?.timeZone,
    ]
  );

  const makeBiomassCsvFiles = useCallback(
    async (observationIds: number[], fileNamePrefix: string) => {
      const [biomassPlots, biomassSpecies, biomassTreesShrubs] = await Promise.all([
        exportBiomassPlots(observationIds, true).unwrap(),
        exportBiomassSpecies(observationIds, true).unwrap(),
        exportBiomassTreesShrubs(observationIds, true).unwrap(),
      ]);

      return [
        { fileName: `${fileNamePrefix}-${strings.PLOT}`, content: biomassPlots },
        { fileName: `${fileNamePrefix}-${strings.SPECIES_CLASSIFICATION}`, content: biomassSpecies },
        { fileName: `${fileNamePrefix}-${strings.TREES_AND_SHRUBS}`, content: biomassTreesShrubs },
      ];
    },
    [
      exportBiomassPlots,
      exportBiomassSpecies,
      exportBiomassTreesShrubs,
      strings.PLOT,
      strings.SPECIES_CLASSIFICATION,
      strings.TREES_AND_SHRUBS,
    ]
  );

  const downloadBiomassObservationDetails = useCallback(
    async (observationId: number) => {
      const results = await getObservationResults({ observationId, depth: 'Plant' }, true).unwrap();
      const observationResults = results.observation;
      const siteResults = await getPlantingSite(
        { id: observationResults.plantingSiteId, includeZones: false },
        true
      ).unwrap();
      const plotNumber = observationResults.adHocPlot?.monitoringPlotNumber;
      const plotNumberPrefix = plotNumber !== undefined ? `${plotNumber}-` : '';
      const fileNamePrefix = `${plotNumberPrefix}${siteResults.site.name}-${observationResults.startDate}-${strings.BIOMASS_OBSERVATION_FILENAME_PREFIX}`;

      const files = await makeBiomassCsvFiles([observationId], fileNamePrefix);

      if (!observationResults.isAdHoc) {
        const timeZone = siteResults.site.timeZone ?? selectedOrganization?.timeZone ?? defaultTimeZone;
        const calculationsPrefix = await getFileNamePrefix(observationId);
        // The archive puts a UTF-8 byte order mark on every .csv entry, so these go in as text:
        // handing over the blobs the builders produce would leave each file with two of them, and
        // the stray one becomes part of the first column's name.
        files.push(
          {
            fileName: `${calculationsPrefix}-${strings.STRATUM_LEVEL_CALCULATIONS_FILENAME_SUFFIX}`,
            content: await makeStratumCalculationsCsv(getStratumCalculationsRows(observationResults), strings).text(),
          },
          {
            fileName: `${calculationsPrefix}-${strings.PLOT_LEVEL_CALCULATIONS_FILENAME_SUFFIX}`,
            content: await makePlotCalculationsCsv(
              getPlotCalculationsRows(observationResults, strings, timeZone),
              strings
            ).text(),
          }
        );
      } else if (observationResults.adHocPlot) {
        const plot = observationResults.adHocPlot;
        const biomass = plot.biomassMeasurements;
        const timeZone = siteResults.site.timeZone ?? selectedOrganization?.timeZone ?? defaultTimeZone;
        files.push({
          fileName: `${fileNamePrefix}-${strings.PLOT_LEVEL_CALCULATIONS_FILENAME_SUFFIX}`,
          content: await makeAdHocPlotCalculationsCsv(
            [
              {
                ...plot.biomassStats,
                monitoringPlotNumber: plot.monitoringPlotNumber,
                plantingSiteName: siteResults.site.name,
                stratumName: plot.stratumName,
                substratumName: plot.substratumName,
                plotDescription: biomass?.description,
                dateObserved: observationResults.completedTime
                  ? getDateDisplayValue(observationResults.completedTime, timeZone)
                  : undefined,
                liveTrees: biomass?.totalLive,
                totalPlants: biomass ? biomass.totalLive + biomass.totalDead : undefined,
                totalSpecies: biomass?.treeSpeciesCount,
              },
            ],
            strings
          ).text(),
        });
      }

      await downloadZipFile({
        dirName: sanitize(fileNamePrefix),
        files,
        suffix: '.csv',
      });
    },
    [
      defaultTimeZone,
      getFileNamePrefix,
      getObservationResults,
      getPlantingSite,
      makeBiomassCsvFiles,
      selectedOrganization?.timeZone,
      strings,
    ]
  );

  const downloadAdHocObservationDetails = useCallback(
    async (observationId: number) => {
      const results = await getObservationResults({ observationId, depth: 'Plant' }, true).unwrap();
      const observationResults = results.observation;
      const adHocPlot = observationResults.adHocPlot;
      if (!adHocPlot) {
        return;
      }

      const siteResults = await getPlantingSite(
        { id: observationResults.plantingSiteId, includeZones: false },
        true
      ).unwrap();
      const site = siteResults.site;

      const content = makeAdHocObservationsCsv(
        [
          {
            ...observationResults,
            adHocPlot,
            boundary: adHocPlot.boundary as unknown as MultiPolygon,
            plantingSiteName: site.name,
            strata: observationResults.strata as AdHocObservationResults['strata'],
            timeZone: site.timeZone ?? selectedOrganization?.timeZone ?? defaultTimeZone,
            totalLive: observationResults.species.reduce(
              (total, observedSpecies) => total + observedSpecies.totalLive,
              0
            ),
            totalPlants: observationResults.totalPlants,
          },
        ],
        { [site.id]: site }
      );

      const fileName = `${adHocPlot.monitoringPlotNumber}-${site.name}-${observationResults.startDate}-${strings.PLANT_MONITORING_OBSERVATION_FILENAME_PREFIX}`;

      downloadCsv(sanitize(fileName), await content.text());
    },
    [
      defaultTimeZone,
      getObservationResults,
      getPlantingSite,
      selectedOrganization?.timeZone,
      strings.PLANT_MONITORING_OBSERVATION_FILENAME_PREFIX,
    ]
  );

  const downloadAdHocObservationsZip = useCallback(
    async ({
      adHocObservationsResults,
      biomassCalculationsRows,
      biomassObservationIds,
      hasFilters = false,
      siteName,
      plantingSitesById,
    }: {
      adHocObservationsResults: AdHocObservationResults[];
      biomassCalculationsRows: AdHocPlotCalculationsRow[];
      biomassObservationIds: number[];
      hasFilters?: boolean;
      siteName: string;
      plantingSitesById: Record<number, PlantingSitePayload>;
    }) => {
      const fileNamePrefix = `${siteName}-${strings.AD_HOC_PLOTS}`;
      const files: { fileName: string; content: Blob | string }[] = [];

      if (adHocObservationsResults.length > 0) {
        files.push({
          fileName: `${siteName}-${strings.AD_HOC_PLANT_MONITORING}`,
          content: makeAdHocObservationsCsv(adHocObservationsResults, plantingSitesById),
        });
      }
      if (biomassObservationIds.length > 0) {
        files.push(...(await makeBiomassCsvFiles(biomassObservationIds, fileNamePrefix)));
      }
      if (biomassCalculationsRows.length > 0) {
        files.push({
          fileName: `${fileNamePrefix}-${strings.PLOT_LEVEL_CALCULATIONS_FILENAME_SUFFIX}`,
          content: makeAdHocPlotCalculationsCsv(biomassCalculationsRows, strings),
        });
      }
      if (files.length === 0) {
        return;
      }

      await downloadZipFile({
        dirName: `${fileNamePrefix}${hasFilters ? '_filtered' : ''}`,
        files,
        suffix: '.csv',
      });
    },
    [makeBiomassCsvFiles, strings]
  );

  return {
    downloadAdHocObservationDetails,
    downloadAdHocObservationsZip,
    downloadObservationResults,
    downloadObservationCsv,
    downloadObservationGpx,
    downloadBiomassObservationDetails,
    downloadPlotCalculationsCsv,
    downloadStratumCalculationsCsv,
  };
};

export default useObservationExports;
