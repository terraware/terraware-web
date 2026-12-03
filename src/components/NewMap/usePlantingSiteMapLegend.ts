import { useMemo, useState } from 'react';

import { useLocalization } from 'src/providers';

import { MapSingleSelectLegendGroup } from './MapLegend';
import useMapFeatureStyles from './useMapFeatureStyles';

type PlantingSiteMapLayer = 'sites' | 'strata' | 'substrata' | 'exclusions';

const usePlantingSiteMapLegend = (defaultLayer?: PlantingSiteMapLayer, disabled?: boolean, showExclusions = false) => {
  const { strings } = useLocalization();
  const {
    sitesLayerStyle,
    strataLayerStyle: strataLayerStyle,
    substrataLayerStyle: substrataLayerStyle,
    exclusionsLayerStyle,
  } = useMapFeatureStyles();
  const [selectedLayer, setSelectedLayer] = useState<PlantingSiteMapLayer | undefined>(defaultLayer);

  const plantingSiteLegendGroup = useMemo(
    (): MapSingleSelectLegendGroup => ({
      items: [
        {
          id: 'sites',
          label: strings.PLANTING_SITE,
          style: sitesLayerStyle,
        },
        {
          id: 'strata',
          label: strings.STRATA,
          style: strataLayerStyle,
        },
        {
          id: 'substrata',
          label: strings.SUBSTRATA,
          style: substrataLayerStyle,
        },
        ...(showExclusions ? [{ id: 'exclusions', label: strings.EXCLUSION_AREAS, style: exclusionsLayerStyle }] : []),
      ],
      id: 'boundaries',
      title: strings.BOUNDARIES,
      type: 'single-select',
      selectedLayer,
      setSelectedLayer: (id: string | undefined) => setSelectedLayer(id as PlantingSiteMapLayer | undefined),
      disabled,
    }),
    [
      disabled,
      exclusionsLayerStyle,
      selectedLayer,
      showExclusions,
      sitesLayerStyle,
      strings,
      substrataLayerStyle,
      strataLayerStyle,
    ]
  );

  return {
    selectedLayer,
    setSelectedLayer,
    plantingSiteLegendGroup,
  };
};

export default usePlantingSiteMapLegend;
