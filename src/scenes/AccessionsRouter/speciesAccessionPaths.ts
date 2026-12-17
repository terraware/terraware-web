import { generatePath } from 'react-router';

import { APP_PATHS } from 'src/constants';

export const ACCESSIONS_BY_SPECIES_PATH = `${APP_PATHS.ACCESSIONS}?tab=bySpecies`;
export const INCLUDE_USED_UP_PARAM = 'includeUsedUp';

export const speciesAccessionPath = (speciesId: string, accessionId?: string, includeUsedUp?: string | null) => {
  const path = accessionId
    ? generatePath(APP_PATHS.ACCESSION_ITEM_FOR_SPECIES, { speciesId, accessionId })
    : generatePath(APP_PATHS.ACCESSIONS_FOR_SPECIES, { speciesId });
  return includeUsedUp === 'true' || includeUsedUp === 'false'
    ? `${path}?${INCLUDE_USED_UP_PARAM}=${includeUsedUp}`
    : path;
};
