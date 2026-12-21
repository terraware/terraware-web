import { useCallback, useEffect, useMemo, useState } from 'react';

import { Box, useTheme } from '@mui/material';
import { Checkbox, Icon, Tooltip } from '@terraware/web-components';

import { APP_PATHS } from 'src/constants';
import usePlantingSite from 'src/hooks/usePlantingSite';
import { useSyncNavigate } from 'src/hooks/useSyncNavigate';
import { useLocalization } from 'src/providers';
import { UpdatePlantingSiteApiArg, useUpdatePlantingSiteMutation } from 'src/queries/generated/plantingSites';
import { useAssignT0TempSiteDataMutation } from 'src/queries/generated/t0';
import { PlotsWithObservationsSearchResult } from 'src/scenes/SurvivalRateSettings/types';
import { AssignSiteT0TempData, SpeciesPlot, StratumT0Data } from 'src/types/Tracking';
import useForm from 'src/utils/useForm';
import useSnackbar from 'src/utils/useSnackbar';

import { SurvivalRateFormRegistration } from './EditSurvivalRateSettings';
import SpeciesDensityWarningMessage from './SpeciesDensityWarningMessage';
import StratumT0EditBox from './StratumT0EditBox';

const normalizeStrata = (strata?: StratumT0Data[]): string =>
  JSON.stringify(
    (strata ?? [])
      .map((stratum) => ({
        stratumId: stratum.stratumId,
        densityData: (stratum.densityData ?? [])
          .map((d) => ({ speciesId: d.speciesId, density: d.density ?? null, plotDensity: d.plotDensity ?? null }))
          .sort((a, b) => a.speciesId - b.speciesId),
      }))
      .sort((a, b) => a.stratumId - b.stratumId)
  );

type EditTemporaryPlotsTabProps = {
  plantingSiteId: number;
  temporaryPlotsWithObservations?: PlotsWithObservationsSearchResult[];
  withdrawnSpeciesPlots?: SpeciesPlot[];
  strata?: StratumT0Data[];
  alreadyIncluding?: boolean;
  onRegister: (registration: SurvivalRateFormRegistration) => void;
};

const EditTemporaryPlotsTab = ({
  plantingSiteId,
  temporaryPlotsWithObservations,
  withdrawnSpeciesPlots,
  strata,
  alreadyIncluding,
  onRegister,
}: EditTemporaryPlotsTabProps) => {
  const { strings } = useLocalization();
  const [isTemporaryPlotsChecked, setIsTemporaryPlotsChecked] = useState(false);
  const [showSpeciesDensityWarningMessage, setShowSpeciesDensityWarningMessage] = useState(false);
  const navigate = useSyncNavigate();
  const snackbar = useSnackbar();
  const theme = useTheme();

  const [updatePlantingSite] = useUpdatePlantingSiteMutation();
  const [updateT0, updateT0Result] = useAssignT0TempSiteDataMutation();
  const { plantingSite } = usePlantingSite(plantingSiteId);

  const [record, setRecord] = useForm<AssignSiteT0TempData>({
    plantingSiteId,
    strata: strata ?? [],
  });

  useEffect(() => {
    if (alreadyIncluding) {
      setIsTemporaryPlotsChecked(true);
    }
  }, [alreadyIncluding]);

  useEffect(() => {
    if (strata) {
      setRecord({ plantingSiteId, strata });
    }
  }, [plantingSiteId, setRecord, strata]);

  const isDirty = useMemo(
    () =>
      normalizeStrata(record.strata) !== normalizeStrata(strata ?? []) ||
      isTemporaryPlotsChecked !== !!alreadyIncluding,
    [record.strata, strata, isTemporaryPlotsChecked, alreadyIncluding]
  );

  const goToViewSettings = useCallback(() => {
    navigate(APP_PATHS.SURVIVAL_RATE_SETTINGS_V2.replace(':plantingSiteId', plantingSiteId.toString()));
  }, [navigate, plantingSiteId]);

  const updatePlantingSiteSetting = useCallback(() => {
    if (alreadyIncluding !== isTemporaryPlotsChecked) {
      const payload: UpdatePlantingSiteApiArg = {
        id: plantingSiteId,
        updatePlantingSiteRequestPayload: {
          ...plantingSite,
          name: plantingSite?.name || '',
          survivalRateIncludesTempPlots: isTemporaryPlotsChecked,
        },
      };
      void updatePlantingSite(payload);
    }
  }, [alreadyIncluding, isTemporaryPlotsChecked, plantingSite, plantingSiteId, updatePlantingSite]);

  const strataWithObservations = useMemo(() => {
    if (!temporaryPlotsWithObservations) {
      return {};
    }
    return temporaryPlotsWithObservations.reduce(
      (acc, plot) => {
        const stratumId = plot.substratum_stratum_id;
        if (!stratumId) {
          return acc;
        }
        if (!acc[stratumId]) {
          acc[stratumId] = [];
        }
        acc[stratumId].push(plot);
        return acc;
      },
      {} as Record<string, PlotsWithObservationsSearchResult[]>
    );
  }, [temporaryPlotsWithObservations]);

  const saveSettings = useCallback(() => {
    if (Object.entries(strataWithObservations).length === 0) {
      goToViewSettings();
      return;
    }
    let shouldShowWarning = false;

    Object.entries(strataWithObservations).forEach(([stratumId, plots]) => {
      const plotIds = plots.map((plot) => plot.id.toString());
      const withdrawnSpeciesOfStratum = withdrawnSpeciesPlots?.filter((wsp) =>
        plotIds.includes(wsp.monitoringPlotId.toString())
      );

      const speciesMap = new Map<number, { density?: number; speciesId: number }>();
      withdrawnSpeciesOfStratum?.forEach((plot) => {
        plot.species.forEach((wdSpecies) => {
          if (!speciesMap.has(wdSpecies.speciesId)) {
            speciesMap.set(wdSpecies.speciesId, wdSpecies);
          }
        });
      });
      const allWithdrawnSpeciesForStratum = Array.from(speciesMap.values());

      allWithdrawnSpeciesForStratum.forEach((spec) => {
        const correspondingStratum = (record.strata || []).find(
          (_stratum) => _stratum.stratumId.toString() === stratumId.toString()
        );
        const correspondingSpecies = correspondingStratum?.densityData.find(
          (denData) => denData.speciesId.toString() === spec.speciesId.toString()
        );
        if (!correspondingSpecies) {
          shouldShowWarning = true;
        }
      });
    });

    (record.strata || []).forEach((stratum) => {
      stratum.densityData.forEach((denData) => {
        if (denData.density === undefined || denData.density === null) {
          shouldShowWarning = true;
        }
      });
    });

    if (isTemporaryPlotsChecked && shouldShowWarning) {
      setShowSpeciesDensityWarningMessage(true);
      return;
    }

    updatePlantingSiteSetting();
    if (record.strata && record.strata.length > 0) {
      void updateT0(record);
    } else {
      goToViewSettings();
    }
  }, [
    updateT0,
    goToViewSettings,
    isTemporaryPlotsChecked,
    record,
    updatePlantingSiteSetting,
    withdrawnSpeciesPlots,
    strataWithObservations,
  ]);

  const onChangeTemporaryPlotsCheck = useCallback(
    (value: boolean) => {
      setIsTemporaryPlotsChecked(value);
    },
    [setIsTemporaryPlotsChecked]
  );

  useEffect(() => {
    if (updateT0Result.isSuccess) {
      goToViewSettings();
    }
    if (updateT0Result.isError) {
      snackbar.toastError();
    }
  }, [goToViewSettings, updateT0Result, snackbar]);

  useEffect(() => {
    onRegister({ isDirty, saving: updateT0Result.isLoading, save: saveSettings });
  }, [onRegister, isDirty, updateT0Result.isLoading, saveSettings]);

  const cancelWarningHandler = useCallback(() => {
    setShowSpeciesDensityWarningMessage(false);
  }, []);

  const saveWithDefaultDensity = useCallback(() => {
    updatePlantingSiteSetting();
    if (record.strata && record.strata.length > 0) {
      void updateT0(record);
    } else {
      goToViewSettings();
    }
  }, [updateT0, goToViewSettings, record, updatePlantingSiteSetting]);

  if (Object.entries(strataWithObservations).length === 0) {
    return (
      <Box
        sx={{
          padding: theme.spacing(2),
        }}
      >
        {strings.NO_TEMPORARY_PLOTS_WITHIN_STRATA}
      </Box>
    );
  }

  return (
    <>
      {showSpeciesDensityWarningMessage && (
        <SpeciesDensityWarningMessage onClose={cancelWarningHandler} onSave={saveWithDefaultDensity} type='temporary' />
      )}
      <Box
        sx={{
          paddingTop: 1.5,

          '& .MuiFormControlLabel-label': {
            fontWeight: 500,
          },
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <Checkbox
            id={'temporaryPlotsCheck'}
            name={'temporaryPlotsCheck'}
            label={strings.USE_TEMPORARY_PLOTS_IN_SURVIVAL_RATE}
            value={isTemporaryPlotsChecked}
            onChange={onChangeTemporaryPlotsCheck}
          />
          <Box
            sx={{
              marginTop: 1,
              paddingLeft: 1,
            }}
          >
            <Tooltip title={strings.USE_TEMPORARY_PLOTS_IN_SURVIVAL_RATE_TOOLTIP}>
              <Box
                sx={{
                  display: 'flex',
                }}
              >
                <Icon fillColor={theme.palette.TwClrIcnInfo} name='info' size='small' />
              </Box>
            </Tooltip>
          </Box>
        </Box>

        {isTemporaryPlotsChecked &&
          Object.entries(strataWithObservations).map(([stratumId, plots]) => {
            const plotIds = plots.map((plot) => plot.id.toString());
            const filteredWithdrawnSpecies = withdrawnSpeciesPlots?.filter((wsp) =>
              plotIds.includes(wsp.monitoringPlotId.toString())
            );
            return (
              <StratumT0EditBox
                key={stratumId}
                plotsWithObservations={plots}
                withdrawnSpeciesPlot={filteredWithdrawnSpecies}
                stratumData={strata?.find((_stratum) => _stratum.stratumId.toString() === stratumId.toString())}
                record={record}
                setRecord={setRecord}
              />
            );
          })}
      </Box>
    </>
  );
};

export default EditTemporaryPlotsTab;
