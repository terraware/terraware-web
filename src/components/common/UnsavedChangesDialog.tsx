import React, { type JSX } from 'react';

import { Confirm } from '@terraware/web-components';

import { useLocalization } from 'src/providers';

type UnsavedChangesDialogProps = {
  onLeave: () => void;
  onStay: () => void;
};

/** Asks whether to leave a page that still has changes nobody has saved. */
const UnsavedChangesDialog = ({ onLeave, onStay }: UnsavedChangesDialogProps): JSX.Element => {
  const { strings } = useLocalization();

  return (
    <Confirm
      closeButtonId='stayOnPage'
      closeButtonText={strings.STAY_ON_PAGE}
      confirmButtonId='leaveWithoutSaving'
      confirmButtonText={strings.LEAVE_WITHOUT_SAVING}
      message={strings.UNSAVED_CHANGES_WARNING}
      onClose={onStay}
      onConfirm={onLeave}
      title={strings.UNSAVED_CHANGES}
    />
  );
};

export default UnsavedChangesDialog;
