import React, { CSSProperties, type JSX, useState } from 'react';
import { Navigate, matchPath, useLocation, useSearchParams } from 'react-router';

import { Box } from '@mui/material';
import { DropdownItem, Tabs } from '@terraware/web-components';

import OptionsMenu from 'src/components/common/OptionsMenu';
import TfMain from 'src/components/common/TfMain';
import TitleDescription from 'src/components/common/TitleDescription';
import { APP_PATHS } from 'src/constants';
import { useFeatureEnabled } from 'src/features';
import { useLocalization, useUser } from 'src/providers';
import { Organization } from 'src/types/Organization';

import AccountSecurityPage from './AccountSecurityPage';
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
  const { pathname, search } = useLocation();
  const [params, setParams] = useSearchParams();
  const enabled = useFeatureEnabled('Account Security');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const activeTab = enabled && params.get('tab') === 'security' ? 'security' : 'my-account';
  const onChangeTab = (tab: string) => {
    setDeleteOpen(false);
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (tab === 'security') {
        next.set('tab', tab);
      } else {
        next.delete('tab');
        next.delete('securityReauthentication');
      }
      return next;
    });
  };

  const onOptionItemClick = (item: DropdownItem) => {
    if (item.value === 'delete-account') {
      setDeleteOpen(true);
    }
  };

  if (matchPath(APP_PATHS.MY_ACCOUNT_SECURITY, pathname)) {
    const next = new URLSearchParams(search);
    next.set('tab', 'security');
    const accountPath = props.user.userType === 'Funder' ? APP_PATHS.SETTINGS : APP_PATHS.MY_ACCOUNT;
    return <Navigate to={{ pathname: accountPath, search: next.toString() }} replace />;
  }

  return (
    <TfMain style={props.style}>
      {!props.edit ? (
        <>
          <Box display='flex' justifyContent='space-between' alignItems='center' flexWrap='wrap' gap={1.5} mb={2}>
            <TitleDescription title={strings.MY_ACCOUNT} style={{ padding: 0 }} />
            {activeTab === 'my-account' && (
              <OptionsMenu
                onOptionItemClick={onOptionItemClick}
                optionItems={[{ label: strings.DELETE_ACCOUNT, value: 'delete-account', type: 'destructive' }]}
              />
            )}
          </Box>
          <Tabs
            activeTab={activeTab}
            onChangeTab={onChangeTab}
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
              ...(enabled
                ? [{ id: 'security', label: strings.SECURITY, children: <AccountSecurityPage hasNav={props.hasNav} /> }]
                : []),
            ]}
          />
        </>
      ) : (
        <MyAccountForm {...props} />
      )}
    </TfMain>
  );
};
