import { useCallback, useEffect, useState } from 'react';

import { Box, Grid, IconButton, Typography, useTheme } from '@mui/material';
import { Dropdown, DropdownItem, Icon } from '@terraware/web-components';
import TextField from '@terraware/web-components/components/Textfield/Textfield';

import DialogBox from 'src/components/common/DialogBox/DialogBox';
import Button from 'src/components/common/button/Button';
import { useLocalization } from 'src/providers';
import { AcceleratorReportPayload } from 'src/queries/generated/acceleratorReports';
import { AcceleratorReportStatus, AcceleratorReportStatuses } from 'src/types/AcceleratorReport';

interface InternalCommentProps {
  entity: AcceleratorReportPayload;
  update: (internalComment: string, status: AcceleratorReportStatus) => void;
  disabled?: boolean;
  onEditedChange?: (edited: boolean) => void;
  hidden?: boolean;
  /** Holds the save back: the request carries the whole report, so it must not send a stale one. */
  busy?: boolean;
}

function InternalComment({ entity, update, disabled, onEditedChange, hidden, busy }: InternalCommentProps) {
  const { strings } = useLocalization();
  const theme = useTheme();
  const [isDialogOpen, setIsDialogOpen] = useState<boolean>(false);
  const [internalComment, setInternalComment] = useState(entity.internalComment || '');
  const [status, setStatus] = useState<AcceleratorReportStatus>(entity.status || '');

  const openDialog = useCallback(() => {
    setIsDialogOpen(true);
  }, []);

  const dismiss = useCallback(() => {
    setIsDialogOpen(false);
  }, []);

  const cancel = useCallback(() => {
    setInternalComment(entity.internalComment || '');
    setStatus(entity.status);
    setIsDialogOpen(false);
  }, [entity.internalComment, entity.status]);

  const handleUpdate = useCallback(() => {
    update(internalComment, status);
    setIsDialogOpen(false);
  }, [internalComment, status, update]);

  const edited = internalComment !== (entity.internalComment || '') || status !== entity.status;

  useEffect(() => {
    onEditedChange?.(edited);
    return () => onEditedChange?.(false);
  }, [edited, onEditedChange]);

  useEffect(() => {
    if (entity.internalComment) {
      setInternalComment(entity.internalComment);
    }
  }, [entity.internalComment]);

  useEffect(() => {
    setStatus(entity.status);
  }, [entity.status]);

  const setInternalCommentCallback = useCallback((value: any) => {
    setInternalComment(value as string);
  }, []);

  const setStatusCallback = useCallback((value: any) => {
    setStatus(value as AcceleratorReportStatus);
  }, []);

  const dropdownOptions: DropdownItem[] = AcceleratorReportStatuses.filter((_status) => _status !== 'Not Needed').map(
    (_status) => ({
      label: _status,
      value: _status,
    })
  );

  return (
    <>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <strong>{strings.INTERNAL_COMMENTS}</strong>
        {!disabled && (
          <IconButton aria-label={`${strings.EDIT}: ${strings.INTERNAL_COMMENTS}`} onClick={openDialog} size='small'>
            <Icon name='iconEdit' size='small' />
          </IconButton>
        )}
      </Box>
      {entity.internalComment ? (
        <TextField
          display
          id='internalComment'
          label={''}
          onChange={setInternalCommentCallback}
          preserveNewlines
          type='textarea'
          value={entity.internalComment}
        />
      ) : (
        <Typography
          color={theme.palette.TwClrTxtSecondary}
          sx={{
            fontSize: '14px',
            fontStyle: 'italic',
          }}
        >
          {strings.NO_COMMENTS_ADDED}
        </Typography>
      )}
      <DialogBox
        onClose={dismiss}
        open={isDialogOpen && !hidden}
        title={strings.DOCUMENT_STATUS}
        size='large'
        middleButtons={[
          <Button
            id='cancelEditInternalComment'
            label={strings.CANCEL}
            priority='secondary'
            type='passive'
            onClick={cancel}
            key='button-1'
          />,
          <Button
            disabled={busy}
            id='updateInternalComment'
            label={strings.SAVE}
            onClick={handleUpdate}
            key='button-2'
          />,
        ]}
      >
        <Grid
          container
          spacing={3}
          sx={{
            textAlign: 'left',
            padding: 0,
          }}
        >
          <Grid size={12}>
            <TextField
              label={strings.INTERNAL_COMMENTS}
              type='textarea'
              id='internalComment'
              onChange={setInternalCommentCallback}
              value={internalComment}
              preserveNewlines
            />
          </Grid>
          <Grid size={12}>
            <Dropdown
              fullWidth={true}
              label={strings.STATUS}
              onChange={setStatusCallback}
              options={dropdownOptions}
              required
              disabled={entity.status === 'Not Submitted' || entity.status === 'Not Needed'}
              selectedValue={status}
            />
          </Grid>
        </Grid>
      </DialogBox>
    </>
  );
}

export default InternalComment;
