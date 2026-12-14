import React, { CSSProperties, type JSX, useState } from 'react';

import { Box } from '@mui/material';
import { DropdownItem, Tabs } from '@terraware/web-components';

import OptionsMenu from 'src/components/common/OptionsMenu';
import TfMain from 'src/components/common/TfMain';
import TitleDescription from 'src/components/common/TitleDescription';
import { useLocalization, useUser } from 'src/providers';
import { Organization } from 'src/types/Organization';

import MyAccountForm, { MyAccountFormProps } from './MyAccountForm';

type MyAccountProps = {
  className?: string;
  edit: boolean;
  hasNav?: boolean;
  organizations?: Organization[];
};

type MyAccountContentProps = MyAccountFormProps & { style?: CSSProperties };

export default function MyAccountPage(props: MyAccountProps): JSX.Element | null {
  const { user, reloadUser } = useUser();

  if (!user) {
    return null;
  }

  return <MyAccountContent user={{ ...user }} reloadUser={reloadUser} {...props} />;
}

const MyAccountContent = (props: MyAccountContentProps): JSX.Element => {
  const { strings } = useLocalization();
  const [deleteOpen, setDeleteOpen] = useState(false);

  const onOptionItemClick = (item: DropdownItem) => {
    if (item.value === 'delete-account') {
      setDeleteOpen(true);
    }
  };

  return (
    <TfMain style={props.hasNav === false ? { ...props.style, paddingTop: '96px' } : props.style}>
      <Box display='flex' justifyContent='space-between' alignItems='center' flexWrap='wrap' gap={1.5} mb={2}>
        <TitleDescription title={strings.MY_ACCOUNT} style={{ padding: 0 }} />
        <OptionsMenu
          key={props.edit ? 'edit' : 'view'}
          sx={{ visibility: props.edit ? 'hidden' : 'visible' }}
          onOptionItemClick={onOptionItemClick}
          optionItems={[{ label: strings.DELETE_ACCOUNT, value: 'delete-account', type: 'destructive' }]}
        />
      </Box>
      <Tabs
        tabs={[
          {
            id: 'general',
            label: strings.GENERAL,
            children: (
              <MyAccountForm
                key={props.edit ? 'edit' : 'view'}
                {...props}
                inlineActions
                deleteOpen={!props.edit && deleteOpen}
                onDeleteCancel={() => setDeleteOpen(false)}
              />
            ),
          },
        ]}
      />
    </TfMain>
  );
};
