import { type ComponentProps, type JSX, useCallback } from 'react';

import { Box, useTheme } from '@mui/material';
import { Checkbox, IconTooltip } from '@terraware/web-components';

import { useFeatureEnabled } from 'src/features';

/**
 * Hands back the explanation to show beside an indicator field, or nothing until the reporting
 * usability improvements are opted into, which leaves the field without an info icon.
 */
export const useIndicatorFieldTooltip = (): ((tooltip: string) => string | undefined) => {
  const enabled = useFeatureEnabled('Reporting Usability Improvements');

  return useCallback((tooltip: string) => (enabled ? tooltip : undefined), [enabled]);
};

type IndicatorCheckboxProps = ComponentProps<typeof Checkbox> & { tooltipTitle?: string };

/**
 * A checkbox and the explanation of what ticking it does.
 *
 * The icon has to stay outside the checkbox's own label, which is a native `<label>` around the
 * input: an icon rendered inside it ticks the box whenever someone clicks it for help, and on a
 * touch screen that tap is the only way to read the tooltip at all. The label keeps its text, so
 * clicking the words still ticks the box.
 */
export const IndicatorCheckbox = ({ tooltipTitle, ...checkboxProps }: IndicatorCheckboxProps): JSX.Element => {
  const theme = useTheme();

  return (
    <Box
      sx={{
        alignItems: 'center',
        display: 'flex',
      }}
    >
      <Checkbox {...checkboxProps} />
      {!!tooltipTitle && (
        // the checkbox's label sits a step down from the top of its row, so the icon follows it
        <Box
          sx={{
            alignItems: 'center',
            display: 'flex',
            marginTop: theme.spacing(1),
          }}
        >
          <IconTooltip title={tooltipTitle} />
        </Box>
      )}
    </Box>
  );
};
