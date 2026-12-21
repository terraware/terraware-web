import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  Box,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  useTheme,
} from '@mui/material';
import { Button, Textfield } from '@terraware/web-components';
import { useDeviceInfo } from '@terraware/web-components/utils';

import Link from 'src/components/common/Link';
import Icon from 'src/components/common/icon/Icon';
import { useFeatureEnabled } from 'src/features';
import useBoolean from 'src/hooks/useBoolean';
import { useReviewAcceleratorReportMutation } from 'src/queries/generated/acceleratorReports';
import strings from 'src/strings';
import { ChallengeMitigation, isAcceleratorReport } from 'src/types/AcceleratorReport';
import useSnackbar from 'src/utils/useSnackbar';

import EditableReportBox from './EditableReportBox';
import EmptyFieldPlaceholder from './EmptyFieldPlaceholder';
import { ReportBoxProps } from './ReportBox';

const textAreaStyles = { textarea: { height: '120px' } };

const ChallengeMitigationPlan = ({
  challengeMitigation,
  setChallengeMitigation,
  index,
  includeBorder,
  editing,
  onRemove,
  validateFields,
  funderReportView,
  validate,
}: {
  challengeMitigation: ChallengeMitigation;
  setChallengeMitigation: (challengeMitigation: ChallengeMitigation) => void;
  index: number;
  includeBorder: boolean;
  editing: boolean;
  onRemove: () => void;
  validateFields: boolean;
  funderReportView?: boolean;
  validate?: boolean;
}) => {
  const theme = useTheme();
  const { isMobile } = useDeviceInfo();

  const setChallenge = useCallback(
    (value: any) => setChallengeMitigation({ ...challengeMitigation, challenge: value }),
    [challengeMitigation, setChallengeMitigation]
  );

  const setMitigation = useCallback(
    (value: any) => setChallengeMitigation({ ...challengeMitigation, mitigationPlan: value }),
    [challengeMitigation, setChallengeMitigation]
  );

  return (
    <Grid
      size={12}
      sx={{
        marginBottom: 1,
      }}
    >
      <Grid
        container
        sx={{
          borderBottom: includeBorder && !editing ? `1px solid ${theme.palette.TwClrBgTertiary}` : '',
          marginBottom: 1,
          marginTop: 2,
        }}
      >
        <Grid size={funderReportView && isMobile ? 12 : editing ? 5.75 : 6}>
          <Box
            sx={{
              paddingRight: theme.spacing(2),
              marginBottom: 1,
            }}
          >
            <Textfield
              type='textarea'
              value={challengeMitigation.challenge}
              id={`challenge-${index}`}
              label={''}
              display={!editing}
              styles={textAreaStyles}
              onChange={setChallenge}
              errorText={
                (validateFields || validate) && !challengeMitigation.challenge
                  ? strings.TEXT_REQUIRED_BOTH_FIELDS
                  : undefined
              }
              required
              preserveNewlines
              markdown
            />
          </Box>
        </Grid>
        {funderReportView && isMobile && (
          <Grid size={12}>
            <Typography
              sx={{
                fontWeight: 600,
                marginBottom: 2,
                paddingTop: 1,
                fontSize: funderReportView ? '20px' : '16px',
              }}
            >
              {strings.MITIGATION_PLAN}
            </Typography>
          </Grid>
        )}
        <Grid size={funderReportView && isMobile ? 12 : editing ? 5.75 : 6}>
          <Box
            sx={{
              paddingRight: editing ? 0 : theme.spacing(2),
              marginBottom: 1,
            }}
          >
            <Textfield
              type='textarea'
              value={challengeMitigation.mitigationPlan}
              id={`mitigation-${index}`}
              label={''}
              display={!editing}
              styles={textAreaStyles}
              onChange={setMitigation}
              errorText={
                (validateFields || validate) && !challengeMitigation.mitigationPlan
                  ? strings.TEXT_REQUIRED_BOTH_FIELDS
                  : undefined
              }
              required
              preserveNewlines
              markdown
            />
          </Box>
        </Grid>
        {editing && (
          <Grid
            size={0.5}
            sx={{
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <Link onClick={onRemove} style={{ height: '100%' }}>
              <Box
                sx={{
                  paddingTop: '8px',
                }}
              >
                <Icon name='iconSubtract' size='medium' />
              </Box>
            </Link>
          </Grid>
        )}
      </Grid>
    </Grid>
  );
};

const isIncomplete = (row: ChallengeMitigation): boolean => !!row.challenge !== !!row.mitigationPlan;

const isEmptyRow = (row: ChallengeMitigation): boolean => !row.challenge && !row.mitigationPlan;

const ChallengeMitigationTable = ({
  editing,
  funderReportView,
  onRemove,
  rows,
  setRow,
  showErrors,
}: {
  editing: boolean;
  funderReportView?: boolean;
  onRemove: (index: number) => void;
  rows: ChallengeMitigation[];
  setRow: (index: number, row: ChallengeMitigation) => void;
  showErrors: boolean;
}) => {
  const theme = useTheme();

  const divider = `1px solid ${theme.palette.TwClrBrdrTertiary}`;

  const cellStyle = {
    borderRight: divider,
    verticalAlign: 'top',
    '& .textfield-value:not(.textfield-value--error)': {
      backgroundColor: 'transparent',
      border: 'none',
      borderRadius: 0,
      '&:hover, &:active': { border: 'none' },
    },
  };

  const cellText = (index: number, row: ChallengeMitigation, field: 'challenge' | 'mitigationPlan') => (
    <Textfield
      display={!editing}
      errorText={showErrors && isIncomplete(row) && !row[field] ? strings.CHALLENGE_AND_MITIGATION_REQUIRED : undefined}
      id={`${field}-${index}`}
      label={''}
      markdown
      onChange={(value) => setRow(index, { ...row, [field]: value as string })}
      placeholder={field === 'challenge' ? strings.DESCRIBE_A_CHALLENGE : strings.HOW_ARE_YOU_ADDRESSING_IT}
      preserveNewlines
      styles={textAreaStyles}
      type='textarea'
      value={row[field]}
    />
  );

  return (
    <TableContainer
      sx={{
        border: `1px solid ${theme.palette.TwClrBrdrTertiary}`,
        borderRadius: theme.spacing(1),
        width: '100%',
      }}
    >
      <Table>
        <TableHead sx={{ backgroundColor: theme.palette.TwClrBgSecondary }}>
          <TableRow>
            <TableCell sx={{ borderRight: divider }} width='50%'>
              <Typography
                sx={{
                  fontSize: funderReportView ? '20px' : '16px',
                  fontWeight: 600,
                }}
              >
                {strings.CHALLENGE}
              </Typography>
            </TableCell>
            <TableCell sx={{ borderRight: editing ? divider : undefined }} width='50%'>
              <Typography
                sx={{
                  fontSize: funderReportView ? '20px' : '16px',
                  fontWeight: 600,
                }}
              >
                {strings.MITIGATION_PLAN}
              </Typography>
            </TableCell>
            {editing && <TableCell width='56px' />}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row, index) => (
            <TableRow key={`challenge-mitigation-${index}`}>
              <TableCell sx={cellStyle}>{cellText(index, row, 'challenge')}</TableCell>
              <TableCell sx={{ ...cellStyle, borderRight: editing ? divider : undefined }}>
                {cellText(index, row, 'mitigationPlan')}
              </TableCell>
              {editing && (
                <TableCell sx={{ verticalAlign: 'top' }}>
                  {/* the row waiting to be filled in has nothing to take away */}
                  {index < rows.length - 1 && (
                    <Link onClick={() => onRemove(index)}>
                      <Icon name='iconTrashCan' size='medium' />
                    </Link>
                  )}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
};

const ChallengesMitigationBox = (props: ReportBoxProps) => {
  const {
    report,
    projectId,
    isConsoleView,
    onChange,
    editing,
    onEditChange,
    canEdit,
    funderReportView,
    printMode,
    validate,
  } = props;
  const [internalEditing, setInternalEditing, setInternalEditingTrue] = useBoolean(false);
  const [challengeMitigations, setChallengeMitigations] = useState<ChallengeMitigation[]>(report?.challenges || []);
  const [validateFields, setValidateFields] = useState<boolean>(false);
  const [reviewReport, reviewReportResponse] = useReviewAcceleratorReportMutation();
  const snackbar = useSnackbar();
  const asTable = useFeatureEnabled('Reporting Usability Improvements');

  const isEditing = useMemo(() => editing || internalEditing, [editing, internalEditing]);

  const nonEmptyChallenges = useMemo(() => {
    return challengeMitigations.filter((s) => !!s.challenge || !!s.mitigationPlan);
  }, [challengeMitigations]);

  const areFilteredChallengesDifferent = useMemo(() => {
    return JSON.stringify(nonEmptyChallenges) !== JSON.stringify(report?.challenges ?? []);
  }, [report?.challenges, nonEmptyChallenges]);

  useEffect(() => {
    if (!editing) {
      setChallengeMitigations(report?.challenges || []);
    }
  }, [editing, report?.challenges]);

  useEffect(() => onEditChange?.(internalEditing), [internalEditing, onEditChange]);

  const addRow = useCallback(() => {
    setChallengeMitigations(challengeMitigations.concat({ challenge: '', mitigationPlan: '' }));
  }, [challengeMitigations]);

  useEffect(() => {
    setValidateFields(false);

    if (onChange && areFilteredChallengesDifferent) {
      onChange(nonEmptyChallenges);
    }
  }, [areFilteredChallengesDifferent, nonEmptyChallenges, onChange]);

  const firstRendered = useRef(false);

  // the editor opens with a row ready to fill in; a deleted row stays deleted
  useEffect(() => {
    if (!isEditing) {
      firstRendered.current = false;
      return;
    }

    if (!firstRendered.current) {
      firstRendered.current = true;

      if (challengeMitigations.length === 0) {
        addRow();
      }
    }
  }, [addRow, challengeMitigations.length, isEditing]);

  useEffect(() => {
    if (reviewReportResponse.isError) {
      snackbar.toastError();
    } else if (reviewReportResponse.isSuccess) {
      snackbar.toastSuccess(strings.CHANGES_SAVED);
      setInternalEditing(false);
    }
  }, [snackbar, setInternalEditing, reviewReportResponse.isError, reviewReportResponse.isSuccess]);

  const onSave = useCallback(() => {
    if (isAcceleratorReport(report)) {
      setValidateFields(false);
      if (nonEmptyChallenges.some((c) => !c.challenge || !c.mitigationPlan)) {
        setValidateFields(true);
        return;
      }

      void reviewReport({
        projectId,
        reportId: report.id,
        reviewAcceleratorReportRequestPayload: {
          review: {
            ...report,
            achievements: report?.achievements || [],
            challenges: nonEmptyChallenges,
            status: report?.status || 'Not Submitted',
          },
        },
      });
    }
  }, [report, nonEmptyChallenges, reviewReport, projectId]);

  const onCancel = useCallback(() => {
    setInternalEditing(false);
    setChallengeMitigations(report?.challenges || []);
  }, [report?.challenges, setInternalEditing]);

  const updateChallenge = useCallback(
    (index: number) => (newChal: ChallengeMitigation) => {
      setChallengeMitigations((_challengeMitigations) =>
        _challengeMitigations.map((chal, i) => (index === i ? newChal : chal))
      );
    },
    []
  );

  const deleteChallenge = useCallback(
    (index: number) => () => {
      setChallengeMitigations((_challengeMitigations) => _challengeMitigations.filter((_, i) => index !== i));
    },
    []
  );

  const isEmpty = (isEditing ? challengeMitigations : nonEmptyChallenges).length === 0;

  const tableRows = useMemo(() => {
    if (!isEditing) {
      return nonEmptyChallenges;
    }

    const last = challengeMitigations[challengeMitigations.length - 1];

    return last === undefined || !isEmptyRow(last)
      ? [...challengeMitigations, { challenge: '', mitigationPlan: '' }]
      : challengeMitigations;
  }, [challengeMitigations, isEditing, nonEmptyChallenges]);

  const setTableRow = useCallback(
    (index: number, row: ChallengeMitigation) =>
      setChallengeMitigations((rows) =>
        index < rows.length ? rows.map((existing, i) => (i === index ? row : existing)) : [...rows, row]
      ),
    []
  );

  const removeTableRow = useCallback(
    (index: number) => setChallengeMitigations((rows) => rows.filter((_, i) => i !== index)),
    []
  );

  return (
    <EditableReportBox
      anchorId='challenges'
      name={strings.CHALLENGES_AND_MITIGATION_PLAN}
      tooltipTitle={strings.CHALLENGES_AND_MITIGATION_PLAN_TOOLTIP}
      printMode={printMode}
      canEdit={!!canEdit}
      editing={isEditing}
      onEdit={setInternalEditingTrue}
      onCancel={onCancel}
      onSave={onSave}
      isConsoleView={isConsoleView}
    >
      {asTable ? (
        isEditing || !isEmpty ? (
          <ChallengeMitigationTable
            editing={isEditing}
            funderReportView={funderReportView}
            onRemove={removeTableRow}
            rows={tableRows}
            setRow={setTableRow}
            showErrors={validateFields || !!validate}
          />
        ) : (
          <Grid
            size={12}
            sx={{
              marginBottom: 1,
            }}
          >
            <EmptyFieldPlaceholder text={strings.NO_CHALLENGES_AND_MITIGATION_PLANS_ADDED} />
          </Grid>
        )
      ) : (
        <>
          {!isEmpty && (
            <Box
              sx={{
                width: '100%',
              }}
            >
              <Grid
                container
                sx={{
                  marginBottom: 1,
                }}
              >
                <Grid size={6}>
                  <Typography
                    sx={{
                      fontWeight: 600,
                      fontSize: funderReportView ? '20px' : '16px',
                    }}
                  >
                    {strings.CHALLENGE}
                  </Typography>
                </Grid>
                <Grid size={6}>
                  <Typography
                    sx={{
                      fontWeight: 600,
                      fontSize: funderReportView ? '20px' : '16px',
                    }}
                  >
                    {strings.MITIGATION_PLAN}
                  </Typography>
                </Grid>
              </Grid>
            </Box>
          )}
          {isEmpty ? (
            <Grid
              size={12}
              sx={{
                marginBottom: 1,
              }}
            >
              <EmptyFieldPlaceholder text={strings.NO_CHALLENGES_AND_MITIGATION_PLANS_ADDED} />
            </Grid>
          ) : (
            challengeMitigations?.map((challenge, index) => (
              <ChallengeMitigationPlan
                challengeMitigation={challenge}
                key={`challenge-mitigation-${index}`}
                index={index}
                includeBorder={index < challengeMitigations.length - 1}
                editing={isEditing}
                onRemove={deleteChallenge(index)}
                setChallengeMitigation={updateChallenge(index)}
                validateFields={validateFields}
                funderReportView={funderReportView}
                validate={validate}
              />
            ))
          )}
          {isEditing && (
            <Button
              onClick={addRow}
              icon={'iconAdd'}
              type='productive'
              priority='ghost'
              size='medium'
              label={strings.EDITABLE_TABLE_ADD_ROW}
            />
          )}
        </>
      )}
    </EditableReportBox>
  );
};

export default ChallengesMitigationBox;
