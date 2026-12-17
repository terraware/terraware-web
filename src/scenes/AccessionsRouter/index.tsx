import React from 'react';
import { Route, Routes } from 'react-router';

import { useFeatureEnabled } from 'src/features';
import Accession2CreateView from 'src/scenes/AccessionsRouter/Accession2CreateView';
import Accession2View from 'src/scenes/AccessionsRouter/Accession2View';
import AccessionsView from 'src/scenes/AccessionsRouter/AccessionsView';
import SpeciesAccessionsView from 'src/scenes/AccessionsRouter/SpeciesAccessionsView';

const AccessionsRouter = () => {
  const speciesPageEnabled = useFeatureEnabled('Seed Bank Species Page');

  return (
    <Routes>
      <Route path='/*' element={<AccessionsView />} />
      <Route path='/new' element={<Accession2CreateView />} />
      <Route path='/:accessionId' element={<Accession2View />} />
      {speciesPageEnabled && (
        <>
          <Route path='/species/:speciesId' element={<SpeciesAccessionsView />} />
          <Route path='/species/:speciesId/:accessionId' element={<Accession2View />} />
        </>
      )}
    </Routes>
  );
};

export default AccessionsRouter;
