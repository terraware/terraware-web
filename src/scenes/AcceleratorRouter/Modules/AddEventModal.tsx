import { type JSX, useEffect, useMemo, useState } from 'react';

import { Grid, Typography, useTheme } from '@mui/material';
import { DateTime } from 'luxon';

import DatePicker from 'src/components/common/DatePicker';
import DialogBox from 'src/components/common/DialogBox/DialogBox';
import TextField from 'src/components/common/Textfield/Textfield';
import Button from 'src/components/common/button/Button';
import { useGetModuleProjectsQuery } from 'src/queries/search/projectModules';
import strings from 'src/strings';
import { ModuleEventPartial } from 'src/types/Module';
import useForm from 'src/utils/useForm';

import MultiProjectsEdit from '../FundingEntities/MultiProjectsEdit';

export interface AddEventModalProps {
  onClose: () => void;
  onSave: (eventModule: ModuleEventPartial) => void;
  moduleId: number;
  type: 'One-on-One Session' | 'Workshop' | 'Live Session' | 'Recorded Session';
  moduleName: string;
  eventToEdit?: ModuleEventPartial;
}

export default function AddEventModal(props: AddEventModalProps): JSX.Element {
  const { onClose, onSave, eventToEdit, moduleId } = props;
  const { currentData: moduleProjects } = useGetModuleProjectsQuery({ moduleId });
  const [selectedProjects, setSelectedProjects] = useState<{ projectId: number; dealName?: string }[]>([]);
  const [dateError, setDateError] = useState(false);

  useEffect(() => {
    if (eventToEdit?.projects && eventToEdit.projects.length > 0) {
      setSelectedProjects(
        eventToEdit.projects.map((p) => ({ projectId: Number(p.projectId), dealName: p.projectName }))
      );
    }
  }, [eventToEdit]);

  const theme = useTheme();

  const [record, , onChange, onChangeCallback] = useForm<ModuleEventPartial>(eventToEdit || { id: -1 });

  const save = () => {
    if (record.endTime && record.startTime) {
      const endDateDate = new Date(record.endTime);
      const startDateDate = new Date(record.startTime);
      if (endDateDate < startDateDate) {
        setDateError(true);
        return;
      }
    }

    onSave({
      ...record,
      projects: selectedProjects.map((project) => ({
        projectId: project.projectId,
        projectName: project.dealName || '',
      })),
    });
  };

  const projectOptions = useMemo(
    () =>
      (moduleProjects ?? []).map((project) => ({
        projectId: project.projectId || -1,
        dealName: project.projectName,
      })),
    [moduleProjects]
  );

  return (
    <DialogBox
      onClose={onClose}
      open={true}
      title={strings.EVENT_DETAILS}
      size='large'
      middleButtons={[
        <Button
          id='cancel'
          label={strings.CANCEL}
          type='passive'
          onClick={onClose}
          priority='secondary'
          key='button-1'
        />,
        <Button id='save' onClick={save} label={eventToEdit ? strings.UPDATE : strings.ADD} key='button-2' />,
      ]}
      scrolled
    >
      <Grid
        container
        spacing={2}
        sx={{
          textAlign: 'left',
        }}
      >
        <Grid sx={{ marginTop: theme.spacing(2) }} size={6}>
          <DatePicker
            id='startTime'
            label={strings.START_DATE}
            value={record.startTime}
            onDateChange={(value?: DateTime) => {
              onChange('startTime', value?.toISO());
            }}
            aria-label='date-picker'
            showTime={true}
          />
        </Grid>
        <Grid sx={{ marginTop: theme.spacing(2) }} size={6}>
          <DatePicker
            id='endTime'
            label={strings.END_DATE}
            value={record.endTime}
            onDateChange={(value?: DateTime) => {
              onChange('endTime', value?.toISO());
            }}
            aria-label='date-picker'
            showTime={true}
            errorText={record.endTime && dateError ? strings.INVALID_DATE : ''}
          />
        </Grid>
        <Grid size={12}>
          <TextField
            id='meetingUrl'
            label={strings.MEETING_URL}
            type='text'
            value={record.meetingUrl}
            onChange={onChangeCallback('meetingUrl')}
          />
        </Grid>
        <Grid size={12}>
          <TextField
            id='recordingUrl'
            label={strings.RECORDING_URL}
            type='text'
            value={record.recordingUrl}
            onChange={onChangeCallback('recordingUrl')}
          />
        </Grid>
        <Grid size={12}>
          <TextField
            id='slidesUrl'
            label={strings.SLIDES_URL}
            type='text'
            value={record.slidesUrl}
            onChange={onChangeCallback('slidesUrl')}
          />
        </Grid>
        <Grid size={12}>
          <Typography
            sx={{
              marginTop: 2,
              fontSize: '20px',
              fontWeight: 600,
            }}
          >
            {strings.PROJECTS}
          </Typography>
        </Grid>
        <Grid size={12}>
          <MultiProjectsEdit
            projects={selectedProjects}
            allProjects={projectOptions}
            setProjects={setSelectedProjects}
          />
        </Grid>
      </Grid>
    </DialogBox>
  );
}
