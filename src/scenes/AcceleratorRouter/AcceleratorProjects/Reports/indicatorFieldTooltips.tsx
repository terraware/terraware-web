import React, { type JSX, type ReactNode, useCallback } from 'react';

import { Box } from '@mui/material';
import { IconTooltip } from '@terraware/web-components';

import { useFeatureEnabled } from 'src/features';

/**
 * Hands back the explanation to show beside an indicator field, or nothing until the reporting
 * usability improvements are opted into, which leaves the field without an info icon.
 */
export const useIndicatorFieldTooltip = (): ((tooltip: string) => string | undefined) => {
  const enabled = useFeatureEnabled('Reporting Usability Improvements');

  return useCallback((tooltip: string) => (enabled ? tooltip : undefined), [enabled]);
};

type IndicatorCheckboxLabelProps = {
  label: ReactNode;
  tooltipTitle?: string;
};

/** A checkbox label, since checkboxes carry their explanation in the label rather than a tooltip prop. */
export const IndicatorCheckboxLabel = ({ label, tooltipTitle }: IndicatorCheckboxLabelProps): JSX.Element => (
  <Box alignItems='center' component='span' display='inline-flex'>
    {label}
    {!!tooltipTitle && <IconTooltip title={tooltipTitle} />}
  </Box>
);
