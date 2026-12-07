import React from 'react';
import { Route, Routes } from 'react-router';

import { useOrganization } from 'src/providers';
import MyAccountPage from 'src/scenes/MyAccountRouter/MyAccountPage';

import AccountSecurityPage from './AccountSecurityPage';

interface Props {
  className?: string;
  hasNav?: boolean;
}

const MyAccountRouter = ({ className, hasNav }: Props) => {
  const { organizations } = useOrganization();

  return (
    <Routes>
      <Route path='/security' element={<AccountSecurityPage />} />
      <Route
        path={'/edit'}
        element={
          <MyAccountPage
            includeHeader={true}
            className={className}
            edit={true}
            hasNav={hasNav}
            organizations={organizations}
          />
        }
      />
      <Route
        path={'/*'}
        element={
          <MyAccountPage
            includeHeader={true}
            className={className}
            edit={false}
            hasNav={hasNav}
            organizations={organizations}
          />
        }
      />
    </Routes>
  );
};

export default MyAccountRouter;
