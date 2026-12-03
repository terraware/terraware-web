import React, { type JSX } from 'react';

import { Typography } from '@mui/material';
import { Checkbox } from '@terraware/web-components';

import { useLocalization } from 'src/providers';

import { IndicatorCheckboxLabel, useIndicatorFieldTooltip } from './indicatorFieldTooltips';

type Props = Pick<React.ComponentProps<typeof Checkbox>, 'onChange' | 'value'> & { readOnly: boolean };

export default function IndicatorPublishableCheckbox({ onChange, readOnly, value }: Props): JSX.Element {
  const { strings } = useLocalization();
  const fieldTooltip = useIndicatorFieldTooltip();
  return (
    <Checkbox
      disabled={readOnly}
      id='isPublishable'
      label={
        <IndicatorCheckboxLabel
          label={
            readOnly ? (
              <>
                {strings.PUBLISH_TO_FUNDER_PORTAL}
                <Typography component='span' color='text.secondary' marginLeft={1} variant='body2'>
                  {strings.SET_BY_TERRAFORMATION}
                </Typography>
              </>
            ) : (
              strings.PUBLISH_TO_FUNDER_PORTAL
            )
          }
          tooltipTitle={fieldTooltip(strings.PUBLISH_TO_FUNDER_PORTAL_TOOLTIP)}
        />
      }
      name='isPublishable'
      onChange={onChange}
      value={value}
    />
  );
}
