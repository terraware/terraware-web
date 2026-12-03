import React, { type JSX, type ReactNode, useMemo } from 'react';

import { Box } from '@mui/material';
import { IconTooltip } from '@terraware/web-components';

import { useFeatureEnabled } from 'src/features';
import { useLocalization } from 'src/providers';

type IndicatorField =
  | 'active'
  | 'category'
  | 'classId'
  | 'frequency'
  | 'isDecimal'
  | 'isPublishable'
  | 'level'
  | 'primaryDataSource'
  | 'refId';

/**
 * Short explanations of the indicator fields, for the add and edit indicator dialogs. Empty until the
 * reporting usability improvements are opted into, which leaves every field without an info icon.
 */
export const useIndicatorFieldTooltips = (): Partial<Record<IndicatorField, string>> => {
  const { strings } = useLocalization();
  const enabled = useFeatureEnabled('Reporting Usability Improvements');

  return useMemo(
    () =>
      enabled
        ? {
            active: strings.ACTIVE_TOOLTIP,
            category: strings.CATEGORY_TOOLTIP,
            classId: strings.IS_CUMULATIVE_TOOLTIP,
            frequency: strings.FREQUENCY_OF_REPORTING_TOOLTIP,
            isDecimal: strings.IS_DECIMAL_TOOLTIP,
            isPublishable: strings.PUBLISH_TO_FUNDER_PORTAL_TOOLTIP,
            level: strings.INDICATOR_LEVEL_TOOLTIP,
            primaryDataSource: strings.PRIMARY_DATA_SOURCE_TOOLTIP,
            refId: strings.REF_ID_TOOLTIP,
          }
        : {},
    [enabled, strings]
  );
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
