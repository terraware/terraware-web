import React, { type JSX } from 'react';

import { Typography } from '@mui/material';
import { Checkbox } from '@terraware/web-components';

import { useLocalization } from 'src/providers';

type Props = Pick<React.ComponentProps<typeof Checkbox>, 'onChange' | 'value'> & { readOnly: boolean };

export default function IndicatorPublishableCheckbox({ onChange, readOnly, value }: Props): JSX.Element {
  const { strings } = useLocalization();
  return (
    <Checkbox
      disabled={readOnly}
      id='isPublishable'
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
      name='isPublishable'
      onChange={onChange}
      value={value}
    />
  );
}
