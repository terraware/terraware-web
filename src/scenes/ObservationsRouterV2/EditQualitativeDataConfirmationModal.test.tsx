import React from 'react';

import { rstest } from '@rstest/core';
import { screen } from '@testing-library/react';

import strings from 'src/strings';
import { renderWithProviders } from 'src/test-utils';

import EditQualitativeDataConfirmationModal from './EditQualitativeDataConfirmationModal';

describe('EditQualitativeDataConfirmationModal', () => {
  it('explains the impact of saving and lets the user cancel', async () => {
    const onClose = rstest.fn();
    const onSubmit = rstest.fn();
    const { user } = renderWithProviders(
      <EditQualitativeDataConfirmationModal onClose={onClose} onSubmit={onSubmit} />
    );

    expect(screen.getByText(strings.SAVE_OBSERVATION_DATA)).toBeInTheDocument();
    expect(screen.getByText(strings.SAVE_OBSERVATION_DATA_DESCRIPTION)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: strings.CANCEL }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits the changes when the user continues', async () => {
    const onClose = rstest.fn();
    const onSubmit = rstest.fn();
    const { user } = renderWithProviders(
      <EditQualitativeDataConfirmationModal onClose={onClose} onSubmit={onSubmit} />
    );

    await user.click(screen.getByRole('button', { name: strings.CONTINUE }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });
});
