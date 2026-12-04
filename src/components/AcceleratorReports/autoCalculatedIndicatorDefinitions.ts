import { useCallback } from 'react';

import { useFeatureEnabled } from 'src/features';
import { useLocalization } from 'src/providers';
import { ProjectAutoCalculatedIndicatorPayload } from 'src/queries/generated/indicators';
import { ILocalizedStrings } from 'src/strings';

export type AutoCalculatedIndicatorId = ProjectAutoCalculatedIndicatorPayload['indicator'];

const DEFINITION_KEYS: Record<AutoCalculatedIndicatorId, keyof ILocalizedStrings> = {
  'Seeds Collected': 'SEEDS_COLLECTED_DEFINITION',
  Seedlings: 'SEEDLINGS_DEFINITION',
  'Trees Planted': 'TREES_PLANTED_DEFINITION',
  'Species Planted': 'SPECIES_PLANTED_DEFINITION',
  'Hectares Planted': 'HECTARES_PLANTED_DEFINITION',
  'Survival Rate': 'SURVIVAL_RATE_DEFINITION',
};

/**
 * Hands back the definition to show for an auto-calculated indicator: one that says what Terraware
 * counts and over what period, or the server's own wording until the reporting usability
 * improvements are opted into. An indicator this application doesn't know keeps the server's text.
 */
export const useAutoCalculatedIndicatorDefinition = (): ((
  indicator: string | undefined,
  serverDefinition: string | undefined
) => string | undefined) => {
  const enabled = useFeatureEnabled('Reporting Usability Improvements');
  const { strings } = useLocalization();

  return useCallback(
    (indicator, serverDefinition) => {
      const key = enabled ? DEFINITION_KEYS[indicator as AutoCalculatedIndicatorId] : undefined;
      return key ? strings[key] : serverDefinition;
    },
    [enabled, strings]
  );
};
