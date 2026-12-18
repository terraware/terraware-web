import React from 'react';

import { Link, Typography } from '@mui/material';

import { useLocalization } from 'src/providers';

const SecurityPopupFallback = ({ url }: { url: string }) => {
  const { strings } = useLocalization();

  return (
    <Typography role='alert'>
      {strings.POPUP_BLOCKED} <Link href={url}>{strings.CONTINUE_IN_THIS_TAB}</Link>
    </Typography>
  );
};

export default SecurityPopupFallback;
