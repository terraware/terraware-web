import { type JSX, useCallback, useEffect, useMemo } from 'react';

import { Box, Grid, Typography, useTheme } from '@mui/material';
import { Message } from '@terraware/web-components';

import Metadata from 'src/components/DeliverableView/Metadata';
import DeliverableVariableDetailsInput from 'src/components/DocumentProducer/DeliverableVariableDetailsInput';
import { PhotoWithAttributes } from 'src/components/DocumentProducer/EditImagesModal/PhotoSelector';
import { VariableTableCell } from 'src/components/DocumentProducer/EditableTableModal/helpers';
import VariableStatusBadge from 'src/components/Variables/VariableStatusBadge';
import Card from 'src/components/common/Card';
import WrappedPageForm from 'src/components/common/PageForm';
import useApplicationPortal from 'src/hooks/useApplicationPortal';
import { useProjectVariablesUpdate } from 'src/hooks/useProjectVariablesUpdate';
import useDeliverableVariablesWithValues from 'src/hooks/variables/useDeliverableVariablesWithValues';
import useSpecificVariablesWithValues from 'src/hooks/variables/useSpecificVariablesWithValues';
import strings from 'src/strings';
import { VariableStatusType, VariableWithValues } from 'src/types/documentProducer/Variable';
import { VariableValue, VariableValueImageValue, VariableValueValue } from 'src/types/documentProducer/VariableValue';
import {
  getDependingVariablesStableIdsFromOtherDeliverable,
  variableDependencyMet,
} from 'src/utils/documentProducer/variables';
import useQuery from 'src/utils/useQuery';

import { EditProps } from './types';
import useCompleteDeliverable from './useCompleteDeliverable';
import useIncompleteDeliverable from './useIncompleteDeliverable';

type QuestionBoxProps = {
  addRemovedValue: (value: VariableValueValue) => void;
  hideId?: boolean;
  hideStatusBadge?: boolean;
  index: number;
  pendingVariableValues: Map<number, VariableValueValue[]>;
  projectId: number;
  setCellValues?: (values: VariableTableCell[][]) => void;
  setDeletedImages: (values: VariableValueImageValue[]) => void;
  setImages: (values: VariableValueImageValue[]) => void;
  setNewImages: (values: PhotoWithAttributes[]) => void;
  setValues: (values: VariableValueValue[]) => void;
  setVariableHasError: (variableId: number, value: boolean) => void;
  variable: VariableWithValues;
  validateFields: boolean;
};

const QuestionBox = ({
  addRemovedValue,
  hideId,
  hideStatusBadge,
  index,
  projectId,
  pendingVariableValues,
  setCellValues,
  setDeletedImages,
  setImages,
  setNewImages,
  setValues,
  setVariableHasError,
  variable,
  validateFields,
}: QuestionBoxProps): JSX.Element => {
  const pendingValues: VariableValueValue[] | undefined = useMemo(
    () => pendingVariableValues.get(variable.id),
    [pendingVariableValues, variable.id]
  );

  const firstVariableValue: VariableValue | undefined = (variable?.variableValues || [])[0];
  const firstVariableValueStatus: VariableStatusType | undefined = firstVariableValue?.status;

  return (
    <Box key={index} data-variable-id={variable.id}>
      <Grid
        container
        spacing={2}
        sx={{
          textAlign: 'left',
          marginBottom: '32px',
          padding: 0,
        }}
      >
        <Grid size={12}>
          <Box
            sx={{
              alignItems: 'center',
              display: 'flex',
              justifyContent: 'space-apart',
              width: '100%',
            }}
          >
            <Box
              sx={{
                alignItems: 'start',
                display: 'flex',
                flexGrow: 1,
                justifyContent: 'flex-start',
                flexDirection: 'column',
              }}
            >
              {hideId !== true && (
                <Typography
                  sx={{
                    fontSize: '14px',
                    fontWeight: '400',
                    lineHeight: '20px',
                  }}
                >
                  {`${strings.ID}#: ${variable.stableId}`}
                </Typography>
              )}
              <Typography
                sx={{ fontWeight: '600' }}
              >{`${variable.deliverableQuestion ?? variable.name} ${variable.isRequired ? '*' : ''}`}</Typography>
            </Box>

            <Box
              sx={{
                alignItems: 'center',
                display: 'flex',
                flexGrow: 1,
                justifyContent: 'flex-end',
              }}
            >
              <Box sx={{ marginLeft: '16px' }}>
                {hideStatusBadge !== true && <VariableStatusBadge status={firstVariableValueStatus} />}
              </Box>
            </Box>
          </Box>
        </Grid>

        <Grid size={12}>
          {!!firstVariableValue?.feedback && firstVariableValue?.status === 'Rejected' && (
            <Box
              sx={{
                marginBottom: 2,
              }}
            >
              <Message body={firstVariableValue.feedback} priority='critical' type='page' />
            </Box>
          )}
          <DeliverableVariableDetailsInput
            values={pendingValues || variable.values}
            setCellValues={setCellValues}
            setDeletedImages={setDeletedImages}
            setImages={setImages}
            setNewImages={setNewImages}
            setVariableHasError={setVariableHasError}
            setValues={setValues}
            variable={variable}
            addRemovedValue={addRemovedValue}
            projectId={projectId}
            validateFields={validateFields}
          />
        </Grid>
      </Grid>
    </Box>
  );
};

type QuestionsDeliverableEditViewProps = EditProps & {
  exit: () => void;
};

const QuestionsDeliverableEditForm = (props: QuestionsDeliverableEditViewProps): JSX.Element | null => {
  const theme = useTheme();
  const query = useQuery();
  const { isApplicationPortal } = useApplicationPortal();

  const { deliverable, exit, hideStatusBadge } = props;

  const scrollToVariable = useCallback((variableId: string) => {
    const element = document.querySelector(`[data-variable-id="${variableId}"]`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  const { variablesWithValues } = useDeliverableVariablesWithValues(deliverable.id, deliverable.projectId);

  const dependentVariableStableIds = useMemo(
    () => getDependingVariablesStableIdsFromOtherDeliverable(variablesWithValues),
    [variablesWithValues]
  );

  const { variablesWithValues: dependentVariablesWithValues } = useSpecificVariablesWithValues(
    dependentVariableStableIds,
    deliverable.projectId
  );

  const filteredVariablesWithValues = useMemo(
    () => variablesWithValues.filter((variable) => !variable.internalOnly),
    [variablesWithValues]
  );

  useEffect(() => {
    if (!filteredVariablesWithValues.length) {
      return;
    }

    const timeoutId = setTimeout(() => {
      const scrollToVariableId = query.get('variableId');
      if (scrollToVariableId) {
        scrollToVariable(scrollToVariableId);
      }
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [filteredVariablesWithValues, query, scrollToVariable]);

  const {
    hasVariableError,
    pendingVariableValues,
    setCellValues,
    setDeletedImages,
    setImages,
    setNewImages,
    setRemovedValue,
    setValues,
    setVariableHasError,
    stagedVariableWithValues,
    updateAsync,
    missingFields,
  } = useProjectVariablesUpdate(deliverable.projectId, filteredVariablesWithValues);

  const { complete } = useCompleteDeliverable();
  const { incomplete } = useIncompleteDeliverable();

  const allDependentVariablesWithValues = useMemo(
    () =>
      dependentVariablesWithValues
        ? [...dependentVariablesWithValues, ...stagedVariableWithValues]
        : stagedVariableWithValues,
    [stagedVariableWithValues, dependentVariablesWithValues]
  );

  const handleOnSave = useCallback(async () => {
    // If Questionnaire Deliverable is part of the Application and all fields are completed, mark deliverable as “Completed”
    const submission = isApplicationPortal
      ? missingFields
        ? incomplete(deliverable)
        : complete(deliverable)
      : Promise.resolve();
    const [result] = await Promise.allSettled([updateAsync(), submission]);

    if (result.status === 'fulfilled' && (!result.value.hasChanges || result.value.succeeded)) {
      exit();
    }
  }, [complete, deliverable, exit, incomplete, isApplicationPortal, missingFields, updateAsync]);

  return (
    <WrappedPageForm
      cancelID={'cancelEditQuestionsDeliverable'}
      onCancel={exit}
      onSave={handleOnSave}
      saveID={'saveEditQuestionsDeliverable'}
      saveDisabled={hasVariableError}
    >
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          flexGrow: 1,
        }}
      >
        <Card style={{ display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
          <Metadata {...props} />
          <Box
            sx={{
              borderTop: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
              marginBottom: theme.spacing(4),
              paddingTop: theme.spacing(3),
            }}
          >
            {filteredVariablesWithValues.map((variableWithValues: VariableWithValues, index: number) =>
              variableDependencyMet(variableWithValues, allDependentVariablesWithValues) ? (
                <QuestionBox
                  addRemovedValue={(removedValue: VariableValueValue) =>
                    setRemovedValue(variableWithValues.id, removedValue)
                  }
                  hideStatusBadge={hideStatusBadge}
                  index={index}
                  key={index}
                  pendingVariableValues={pendingVariableValues}
                  projectId={deliverable.projectId}
                  setCellValues={(newValues: VariableTableCell[][]) => setCellValues(variableWithValues.id, newValues)}
                  setDeletedImages={(newValues: VariableValueImageValue[]) =>
                    setDeletedImages(variableWithValues.id, newValues)
                  }
                  setImages={(newValues: VariableValueImageValue[]) => setImages(variableWithValues.id, newValues)}
                  setNewImages={(newValues: PhotoWithAttributes[]) => setNewImages(variableWithValues.id, newValues)}
                  setValues={(newValues: VariableValueValue[]) => setValues(variableWithValues.id, newValues)}
                  setVariableHasError={setVariableHasError}
                  variable={variableWithValues}
                  validateFields={false}
                />
              ) : null
            )}
          </Box>
        </Card>
      </Box>
    </WrappedPageForm>
  );
};

export default QuestionsDeliverableEditForm;
