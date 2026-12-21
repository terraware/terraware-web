import { useCallback, useMemo, useState } from 'react';
import { useParams } from 'react-router';

import { Box, useTheme } from '@mui/material';
import { Button, DialogBox, DropdownItem, Icon, MultiSelect, Textfield, Tooltip } from '@terraware/web-components';

import { useGetOneObservationResults } from 'src/hooks/observations';
import { useLocalization } from 'src/providers';
import {
  ObservationPlotUpdateOperationPayload,
  UpdateCompletedObservationPlotApiArg,
  UpdatePlotObservationApiArg,
  useUpdateCompletedObservationPlotMutation,
  useUpdatePlotObservationMutation,
} from 'src/queries/generated/observations';
import { getPlotConditionsOptions } from 'src/redux/features/observations/utils';
import EditQualitativeDataConfirmationModal from 'src/scenes/ObservationsRouterV2/EditQualitativeDataConfirmationModal';
import { PlotCondition } from 'src/types/Observations';
import useForm from 'src/utils/useForm';
import useSnackbar from 'src/utils/useSnackbar';

export type MonitoringPlotQualitativeFormData = {
  conditions: PlotCondition[];
  notes?: string;
  latitude?: string;
  longitude?: string;
};

type EditQualitativeDataModalProps = {
  initialFormData: MonitoringPlotQualitativeFormData;
  open: boolean;
  setOpen: (open: boolean) => void;
};

const EditMonitoringPlotQualitativeDataModal = ({ initialFormData, open, setOpen }: EditQualitativeDataModalProps) => {
  const { activeLocale, strings } = useLocalization();
  const theme = useTheme();
  const snackbar = useSnackbar();
  const params = useParams<{ observationId: string; monitoringPlotId: string }>();
  const observationId = Number(params.observationId);
  const monitoringPlotId = Number(params.monitoringPlotId);

  const { data: observationResultsResponse } = useGetOneObservationResults({ observationId });
  const results = useMemo(() => observationResultsResponse?.observation, [observationResultsResponse?.observation]);
  const monitoringPlot = useMemo(
    () =>
      results?.isAdHoc
        ? results?.adHocPlot
        : results?.strata
            .flatMap((stratum) => stratum.substrata)
            ?.flatMap((substratum) => substratum?.monitoringPlots)
            .find((plot) => plot.monitoringPlotId === monitoringPlotId),
    [monitoringPlotId, results?.adHocPlot, results?.isAdHoc, results?.strata]
  );
  const [update] = useUpdateCompletedObservationPlotMutation();
  const [updateCoordinates] = useUpdatePlotObservationMutation();

  const plotConditionsMap = useMemo(() => {
    const options = getPlotConditionsOptions(activeLocale);
    return new Map(options.map((option) => [option.value, option]));
  }, [activeLocale]);

  const [record, setRecord] = useForm<MonitoringPlotQualitativeFormData>(initialFormData);
  const [showConfirmationModalOpened, setShowConfirmationModalOpened] = useState(false);

  const onAddPlotCondition = useCallback(
    (conditionId: PlotCondition) => {
      setRecord((prev) => {
        const newConditions = prev.conditions ? [...prev.conditions] : [];
        newConditions.push(conditionId);
        return { ...prev, conditions: newConditions };
      });
    },
    [setRecord]
  );

  const onRemovePlotCondition = useCallback(
    (conditionId: string) => {
      setRecord((prev) => {
        const newConditions = prev.conditions ? [...prev.conditions] : [];
        const foundIndex = newConditions.findIndex((cId) => cId === conditionId);
        if (foundIndex !== -1) {
          newConditions.splice(foundIndex, 1);
        }
        return { ...prev, conditions: newConditions };
      });
    },
    [setRecord]
  );

  const valueRender = useCallback((option: DropdownItem) => {
    return option.label;
  }, []);

  const onChangeField = useCallback(
    (value: string, fieldId: string) => {
      setRecord((prev) => {
        if (fieldId.includes('.')) {
          const [parent, child] = fieldId.split('.');
          return {
            ...prev,
            [parent]: {
              ...(prev as any)[parent],
              [child]: value,
            },
          };
        }
        return { ...prev, [fieldId]: value };
      });
    },
    [setRecord]
  );

  const onChangeHandler = useCallback(
    (fieldId: string) => (value: unknown) => {
      onChangeField(value as string, fieldId);
    },
    [onChangeField]
  );

  const saveEditedData = useCallback(() => {
    void (async () => {
      if (monitoringPlot) {
        const updatePayload: UpdateCompletedObservationPlotApiArg = {
          observationId,
          plotId: monitoringPlot.monitoringPlotId,
          updateObservationRequestPayload: {
            updates: [
              {
                type: 'ObservationPlot',
                conditions: record.conditions,
                notes: record.notes,
              } as ObservationPlotUpdateOperationPayload,
            ],
          },
        };

        const trimmedLat = record.latitude?.trim() ?? '';
        const trimmedLng = record.longitude?.trim() ?? '';
        const parsedLat = trimmedLat === '' ? NaN : Number(trimmedLat);
        const parsedLng = trimmedLng === '' ? NaN : Number(trimmedLng);
        const hasCoordinates = Number.isFinite(parsedLat) && Number.isFinite(parsedLng);

        let coordinatesPayload: UpdatePlotObservationApiArg | undefined;
        if (hasCoordinates) {
          coordinatesPayload = {
            observationId,
            plotId: monitoringPlot.monitoringPlotId,
            updatePlotObservationRequestPayload: {
              coordinates: [
                {
                  position: 'SouthwestCorner',
                  gpsCoordinates: {
                    type: 'Point',
                    coordinates: [parsedLng, parsedLat],
                  },
                },
              ],
            },
          };
        }

        try {
          await update(updatePayload).unwrap();
          if (coordinatesPayload) {
            await updateCoordinates(coordinatesPayload).unwrap();
          }
          setShowConfirmationModalOpened(false);
          setOpen(false);
        } catch (e) {
          snackbar.toastError();
          setShowConfirmationModalOpened(false);
          return;
        }
      }
    })();
  }, [
    monitoringPlot,
    observationId,
    record.conditions,
    record.notes,
    record.latitude,
    record.longitude,
    update,
    updateCoordinates,
    setOpen,
    snackbar,
  ]);
  return (
    open && (
      <>
        {showConfirmationModalOpened && (
          <EditQualitativeDataConfirmationModal
            onClose={() => setShowConfirmationModalOpened(false)}
            onSubmit={saveEditedData}
          />
        )}
        {!showConfirmationModalOpened && (
          <DialogBox
            onClose={() => setOpen(false)}
            open={true}
            title={strings.EDIT_OBSERVATION_DATA}
            size='medium'
            middleButtons={[
              <Button
                id='cancelEditData'
                label={strings.CANCEL}
                priority='secondary'
                type='passive'
                onClick={() => setOpen(false)}
                size='medium'
                key='button-1'
              />,
              <Button
                id='saveData'
                label={strings.SAVE}
                onClick={() => setShowConfirmationModalOpened(true)}
                size='medium'
                key='button-2'
              />,
            ]}
            skrim={true}
          >
            <Box sx={{ textAlign: 'left' }}>
              <MultiSelect
                label={strings.PLOT_CONDITIONS}
                fullWidth={true}
                onAdd={onAddPlotCondition}
                onRemove={onRemovePlotCondition}
                options={plotConditionsMap}
                valueRenderer={valueRender}
                selectedOptions={record.conditions || []}
              />

              <Textfield
                type='textarea'
                label={strings.FIELD_NOTES}
                value={record.notes}
                id={'notes'}
                sx={{ paddingTop: '16px' }}
                onChange={onChangeHandler('notes')}
              />

              <Box sx={{ paddingTop: '16px' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, paddingBottom: '8px' }}>
                  <Box>{strings.OPTIONAL_GPS_COORDINATES_OF_PLOT}</Box>
                  <Tooltip title={strings.OPTIONAL_GPS_COORDINATES_OF_PLOT_TOOLTIP}>
                    <Box
                      sx={{
                        display: 'flex',
                      }}
                    >
                      <Icon fillColor={theme.palette.TwClrIcnInfo} name='info' size='small' />
                    </Box>
                  </Tooltip>
                </Box>
                <Box sx={{ display: 'flex', gap: 2 }}>
                  <Textfield
                    type='number'
                    label={strings.LATITUDE}
                    value={record.latitude}
                    id='latitude'
                    onChange={onChangeHandler('latitude')}
                  />
                  <Textfield
                    type='number'
                    label={strings.LONGITUDE}
                    value={record.longitude}
                    id='longitude'
                    onChange={onChangeHandler('longitude')}
                  />
                </Box>
              </Box>
            </Box>
          </DialogBox>
        )}
      </>
    )
  );
};

export default EditMonitoringPlotQualitativeDataModal;
