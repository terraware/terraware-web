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
  includeHeader?: boolean;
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
    <TfMain style={props.style}>
      {!props.edit ? (
        <>
          <Box display='flex' justifyContent='space-between' alignItems='center' flexWrap='wrap' gap={1.5} mb={2}>
            <TitleDescription title={strings.MY_ACCOUNT} style={{ padding: 0 }} />
            <OptionsMenu
              onOptionItemClick={onOptionItemClick}
              optionItems={[{ label: strings.DELETE_ACCOUNT, value: 'delete-account', type: 'destructive' }]}
            />
          </Box>
          <Tabs
            tabs={[
              {
                id: 'my-account',
                label: strings.MY_ACCOUNT,
                children: (
                  <MyAccountForm
                    {...props}
                    includeHeader={false}
                    showEditAction
                    deleteOpen={deleteOpen}
                    onDeleteCancel={() => setDeleteOpen(false)}
                  />
                ),
              },
            ]}
          />
        </>
      ) : (
        <MyAccountForm {...props} />
      )}
    </TfMain>
  );
};
