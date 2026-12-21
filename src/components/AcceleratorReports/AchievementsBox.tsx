import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Box, Grid, useTheme } from '@mui/material';
import { Button, Textfield } from '@terraware/web-components';

import Link from 'src/components/common/Link';
import Icon from 'src/components/common/icon/Icon';
import { useFeatureEnabled } from 'src/features';
import useBoolean from 'src/hooks/useBoolean';
import { useReviewAcceleratorReportMutation } from 'src/queries/generated/acceleratorReports';
import strings from 'src/strings';
import { isAcceleratorReport } from 'src/types/AcceleratorReport';
import useSnackbar from 'src/utils/useSnackbar';

import EditableReportBox from './EditableReportBox';
import EmptyFieldPlaceholder from './EmptyFieldPlaceholder';
import { ReportBoxProps } from './ReportBox';
import ReportTextField from './ReportTextField';
import { achievementsAsText, textAsAchievements } from './utils';

const textAreaStyles = { textarea: { height: '120px' } };

const Achievement = ({
  achievement,
  setAchievement,
  index,
  includeBorder,
  editing,
  onRemove,
}: {
  achievement: string;
  setAchievement: (achievement: string) => void;
  index: number;
  includeBorder: boolean;
  editing: boolean;
  onRemove: () => void;
}) => {
  const theme = useTheme();

  const setAchievementCallback = useCallback(
    (value: any) => {
      setAchievement(value as string);
    },
    [setAchievement]
  );

  return (
    <>
      <Grid
        size={editing ? 11.5 : 12}
        sx={{
          borderBottom: includeBorder && !editing ? `1px solid ${theme.palette.TwClrBgTertiary}` : '',
          marginBottom: 1,
        }}
      >
        <Textfield
          type='textarea'
          value={achievement}
          id={`achievement-${index}`}
          label={''}
          display={!editing}
          styles={textAreaStyles}
          onChange={setAchievementCallback}
          preserveNewlines
          markdown
        />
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
    </>
  );
};

const AchievementsBox = (props: ReportBoxProps) => {
  const { report, projectId, isConsoleView, onChange, editing, onEditChange, canEdit, funderReportView, printMode } =
    props;
  const [internalEditing, setInternalEditing, setInternalEditingTrue] = useBoolean(false);
  const [achievements, setAchievements] = useState<string[]>(report?.achievements || []);
  const snackbar = useSnackbar();

  const [reviewReport, reviewReportResponse] = useReviewAcceleratorReportMutation();
  const richTextEnabled = useFeatureEnabled('Report Rich Text');

  const isEditing = useMemo(() => editing || internalEditing, [editing, internalEditing]);

  const achievementsText = useMemo(() => achievementsAsText(achievements), [achievements]);

  const onAchievementsTextChange = useCallback(
    (text: string) => {
      const next = textAsAchievements(text);
      setAchievements(next);
      onChange?.(next.filter((s) => !!s));
    },
    [onChange]
  );

  const getNonEmptyAchievements = useCallback(() => {
    return achievements.filter((s) => !!s);
  }, [achievements]);

  useEffect(() => {
    if (!editing) {
      setAchievements(report?.achievements || []);
    }
  }, [editing, report?.achievements]);
  useEffect(() => onEditChange?.(internalEditing), [internalEditing, onEditChange]);

  const addRow = useCallback(() => {
    setAchievements(achievements.concat(''));
  }, [achievements]);

  const firstRendered = useRef(false);

  // the editor opens with a row ready to fill in; a deleted row stays deleted
  useEffect(() => {
    if (!isEditing || richTextEnabled) {
      firstRendered.current = false;
      return;
    }

    if (!firstRendered.current) {
      firstRendered.current = true;

      if (achievements.length === 0) {
        addRow();
      }
    }
  }, [achievements.length, addRow, isEditing, richTextEnabled]);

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
      void reviewReport({
        projectId,
        reportId: report.id,
        reviewAcceleratorReportRequestPayload: {
          review: {
            ...report,
            achievements: getNonEmptyAchievements(),
            challenges: report?.challenges || [],
            status: report?.status || 'Not Submitted',
          },
        },
      });
    }
  }, [report, reviewReport, projectId, getNonEmptyAchievements]);

  const onCancel = useCallback(() => {
    setInternalEditing(false);
    setAchievements(report?.achievements || []);
  }, [report?.achievements, setInternalEditing]);

  const updateAchievement = useCallback(
    (index: number) => (newAchievement: string) => {
      const next = achievements.map((ach, i) => (index === i ? newAchievement : ach));
      setAchievements(next);
      onChange?.(next.filter((s) => !!s));
    },
    [achievements, onChange]
  );

  const deleteAchievement = useCallback(
    (index: number) => () => {
      const next = achievements.filter((_, i) => index !== i);
      setAchievements(next);
      onChange?.(next.filter((s) => !!s));
    },
    [achievements, onChange]
  );

  const isEmpty = (isEditing ? achievements : getNonEmptyAchievements()).length === 0;

  return (
    <EditableReportBox
      anchorId='achievements'
      name={funderReportView ? '' : strings.ACHIEVEMENTS}
      tooltipTitle={strings.ACHIEVEMENTS_TOOLTIP}
      printMode={printMode}
      canEdit={!!canEdit}
      editing={isEditing}
      onEdit={setInternalEditingTrue}
      onCancel={onCancel}
      onSave={onSave}
      isConsoleView={isConsoleView}
    >
      {richTextEnabled ? (
        <Grid
          size={12}
          sx={{
            marginBottom: 1,
          }}
        >
          {isEmpty && !isEditing ? (
            <EmptyFieldPlaceholder text={strings.NO_ACHIEVEMENTS_ADDED} />
          ) : (
            <ReportTextField
              editing={isEditing}
              id='achievements'
              onChange={onAchievementsTextChange}
              value={achievementsText}
            />
          )}
        </Grid>
      ) : (
        <>
          {isEmpty ? (
            <Grid
              size={12}
              sx={{
                marginBottom: 1,
              }}
            >
              <EmptyFieldPlaceholder text={strings.NO_ACHIEVEMENTS_ADDED} />
            </Grid>
          ) : (
            achievements.map((achievement, index) => (
              <Achievement
                achievement={achievement}
                key={`achievement-${index}`}
                index={index}
                includeBorder={index < achievements.length - 1}
                editing={isEditing}
                onRemove={deleteAchievement(index)}
                setAchievement={updateAchievement(index)}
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

export default AchievementsBox;
