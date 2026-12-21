import React, { type JSX } from 'react';

import { Typography } from '@mui/material';

import { useLocalization } from 'src/providers';

import { IndicatorCheckbox, useIndicatorFieldTooltip } from './indicatorFieldTooltips';

type Props = Pick<React.ComponentProps<typeof IndicatorCheckbox>, 'onChange' | 'value'> & { readOnly: boolean };

export default function IndicatorPublishableCheckbox({ onChange, readOnly, value }: Props): JSX.Element {
  const { strings } = useLocalization();
  const fieldTooltip = useIndicatorFieldTooltip();
  return (
    <IndicatorCheckbox
      disabled={readOnly}
      id='isPublishable'
      label={
        readOnly ? (
          <>
            {strings.PUBLISH_TO_FUNDER_PORTAL}
            <Typography
              component='span'
              variant='body2'
              sx={{
                color: 'text.secondary',
                marginLeft: 1,
              }}
            >
              {strings.SET_BY_TERRAFORMATION}
            </Typography>
          </>
        ) : (
          strings.PUBLISH_TO_FUNDER_PORTAL
        )
      }
      name='isPublishable'
      onChange={onChange}
      tooltipTitle={fieldTooltip(strings.PUBLISH_TO_FUNDER_PORTAL_TOOLTIP)}
      value={value}
    />
  );
}
